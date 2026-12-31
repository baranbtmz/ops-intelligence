"""
OPS Intelligence V2.0 — COO Engine (Daily Brief, Action Center, Business Memory, OPS Momentum)
& Extended Founder OPS HQ (Tenant Segmentation, Task Registry, Risks, Scenarios, Review Export).
Preserve existing architecture: Enhance, do not replace.
"""
from __future__ import annotations

import base64
import calendar
from concurrent.futures import Future
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import os
import logging
import re
import uuid
import secrets
from typing import Any, Dict, Iterable, Iterator, List, Optional
from zoneinfo import ZoneInfo

import analytics_ie_engine
import ask_ops_answers
import decision_effect
import read_pool
from commerce_model import fmt_num, fmt_sum, order_count

logger = logging.getLogger(__name__)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class DurablePersistenceError(RuntimeError):
    """Raised when a configured database handle fails during a durable read or write."""


# In-memory tenant-isolated fallback stores (used ONLY when db is None / unconfigured)
_MEM_ACTIONS: Dict[str, List[Dict[str, Any]]] = {}
_MEM_MEMORY: Dict[str, List[Dict[str, Any]]] = {}
_MEM_GOALS: Dict[str, List[Dict[str, Any]]] = {}
_MEM_CONVERSATIONS: Dict[str, List[Dict[str, Any]]] = {}
_MEM_TIMELINE: Dict[str, List[Dict[str, Any]]] = {}
_MEM_PREFS: Dict[str, Dict[str, Any]] = {}
_MEM_MEMORY_HISTORY: Dict[str, List[Dict[str, Any]]] = {}
_MEM_AUTO_LEARN: Dict[str, bool] = {}
_MEM_CIRCLE_EVENTS: List[Dict[str, Any]] = []
_MEM_MISSION_CLAIMS: Dict[str, Dict[str, Any]] = {}
_MEM_MISSION_APPEALS: List[Dict[str, Any]] = []
_MEM_BLOCKED_AUTHORS: Dict[str, set] = {}
_MEM_JOURNAL: Dict[str, List[Dict[str, Any]]] = {}


_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_SECRET_RE = re.compile(r"(shpat_[A-Za-z0-9_-]{8,}|sk_(live|test)_[A-Za-z0-9_-]{8,}|eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]+|Bearer\s+[A-Za-z0-9._-]{12,})")


def contains_pii_or_secret(text: str) -> bool:
    s = str(text or "")
    return bool(_EMAIL_RE.search(s) or _SECRET_RE.search(s))


def _tenant_id(email: str, base: str) -> str:
    """Stable per-tenant id for built-in records.

    ids are global primary keys, so a fixed id ("act-brief-profit") would make two merchants share one row.
    """
    return f"{base}-{hashlib.sha256((email or '').lower().strip().encode()).hexdigest()[:12]}"


# Display-only keys that travel with a record in API responses but are not columns.
# Anything else that has no column must fail loudly, not vanish.
_TRANSIENT_KEYS: Dict[str, set] = {
    "ops_actions": {"reactivated_from_snooze", "idempotent_replay", "persistence", "measurement"},
    "ops_business_memory": {
        "fact_key", "approval_status", "source_label", "source_friendly", "benefit_summary", "affects_recommendations", "auto_learned",
    },
}


def _metrics_entry(row: Dict[str, Any], key: str) -> Optional[Dict[str, Any]]:
    metrics = row.get("related_metrics")
    return next((m for m in metrics if isinstance(m, dict) and m.get("key") == key), None) if isinstance(metrics, list) else None


def _set_metrics_entry(row: Dict[str, Any], key: str, entry: Optional[Dict[str, Any]]) -> None:
    kept = [m for m in (row.get("related_metrics") or []) if not (isinstance(m, dict) and m.get("key") == key)] if isinstance(row.get("related_metrics"), list) else []
    if entry is not None:
        kept.append({"key": key, **entry})
    row["related_metrics"] = kept


def _to_db_row(table: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    row = {k: v for k, v in payload.items() if k not in _TRANSIENT_KEYS.get(table, set())}
    if table == "ops_actions" and "target_page" in row:
        # ops_actions has no target_page column in any migration; keep it in the related_metrics JSON.
        target = str(row.pop("target_page") or "")
        _set_metrics_entry(row, "target_page", {"value": target} if target else None)
    return row


def _from_db_row(table: str, row: Dict[str, Any]) -> Dict[str, Any]:
    out = dict(row)
    if table == "ops_actions":
        out["target_page"] = str((_metrics_entry(out, "target_page") or {}).get("value") or "insights")
        measurement = _metrics_entry(out, "measurement")
        if measurement:
            out["measurement"] = measurement
    return out


# Rows already on their way for this request, per (table, email). Each is used once; later reads go to the database.
_read_ahead: ContextVar[Dict[tuple, Future]] = ContextVar("ops_read_ahead", default={})
STATE_TABLES = ("ops_actions", "ops_business_memory", "ops_momentum_goals")
BUNDLE_TABLES = STATE_TABLES + ("ops_notification_prefs", "ops_growth_timeline", "ops_conversations", "ops_journal_notes")


@contextmanager
def read_ahead(db: Any, email: str, tables: Iterable[str]) -> Iterator[None]:
    """Start the reads a screen needs together instead of one after another. Only for work that reads each table
    before it writes to it: the rows are the ones stored when the request arrived."""
    ahead = {} if db is None or not email else {(t, email): read_pool.submit(_select_rows, db, t, email) for t in tables}
    token = _read_ahead.set(ahead)
    try:
        yield
    finally:
        _read_ahead.reset(token)


def _safe_db_select(db: Any, table: str, email: str) -> Optional[List[Dict[str, Any]]]:
    """None means "no database configured". A configured database that fails raises: showing stale or
    default rows as if they were saved data would be a lie the merchant cannot detect."""
    if db is None or not email:
        return None
    ahead = _read_ahead.get().pop((table, email), None)
    if ahead is not None:
        return ahead.result()
    return _select_rows(db, table, email)


def _select_rows(db: Any, table: str, email: str) -> List[Dict[str, Any]]:
    try:
        res = db.table(table).select("*").eq("user_email", email).execute()
    except Exception as exc:
        raise DurablePersistenceError(f"Durable read failed for {table}: {exc}") from exc
    return [_from_db_row(table, r) for r in (res.data or [])]


def _safe_db_upsert(db: Any, table: str, payload: Dict[str, Any]) -> None:
    """Write one tenant row. The update is filtered by owner, so an id that belongs to another tenant
    can only end in a primary-key conflict, never in an overwrite."""
    if db is None:
        return
    row = _to_db_row(table, payload)
    try:
        if "id" not in row:  # one row per user (ops_notification_prefs, ops_circle_profiles)
            db.table(table).upsert(row, on_conflict="user_email").execute()
            return
        hit = db.table(table).update(row).eq("id", row["id"]).eq("user_email", row["user_email"]).execute()
        if not hit.data:
            db.table(table).insert(row).execute()
    except Exception as exc:
        raise DurablePersistenceError(f"Durable write failed for {table}: {exc}") from exc


def _seed_rows(db: Any, table: str, email: str, rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Insert built-in starter rows once. Two concurrent first visits use the same tenant ids, so the
    loser of the race hits the primary key and simply reads the winner's rows."""
    try:
        for r in rows:
            db.table(table).insert(_to_db_row(table, r)).execute()
        return rows
    except Exception as exc:
        stored = _safe_db_select(db, table, email)
        if not stored:
            raise DurablePersistenceError(f"Durable write failed for {table}: {exc}") from exc
        return stored


def _safe_db_delete(db: Any, table: str, email: str, row_id: str) -> None:
    if db is None:
        return
    try:
        db.table(table).delete().eq("user_email", email).eq("id", row_id).execute()
    except Exception as exc:
        raise DurablePersistenceError(f"Durable delete failed for {table}: {exc}") from exc


# Small per-account documents (ops_user_state, migration 007). Until that migration is applied the state
# stays in process memory, as it always did, instead of failing the request.
_MEM_STATE: Dict[tuple, Any] = {}


def _table_missing(exc: Exception) -> bool:
    text = str(exc)
    return getattr(exc, "code", "") in ("PGRST205", "42P01") or "PGRST205" in text or "42P01" in text or "no such table" in text


def state_get(db: Any, email: str, key: str, default: Any = None) -> Any:
    clean = (email or "").lower().strip()
    fallback = {} if default is None else default
    if db is not None:
        try:
            rows = db.table("ops_user_state").select("value_json").eq("user_email", clean).eq("state_key", key).limit(1).execute().data
            return rows[0]["value_json"] if rows else fallback
        except Exception as exc:
            if not _table_missing(exc):
                raise DurablePersistenceError(f"Durable read failed for ops_user_state: {exc}") from exc
    return json.loads(json.dumps(_MEM_STATE.get((clean, key), fallback)))


def state_put(db: Any, email: str, key: str, value: Any) -> bool:
    """True when the value is stored durably, False when it only lives in this process."""
    clean = (email or "").lower().strip()
    if db is not None:
        try:
            db.table("ops_user_state").upsert(
                {"user_email": clean, "state_key": key, "value_json": value, "updated_at": _now_iso()}, on_conflict="user_email,state_key",
            ).execute()
            return True
        except Exception as exc:
            if not _table_missing(exc):
                raise DurablePersistenceError(f"Durable write failed for ops_user_state: {exc}") from exc
    _MEM_STATE[(clean, key)] = value
    return False


def classify_account_segment(user_row: Dict[str, Any]) -> str:
    """Separate real accounts, test accounts, and demo/review accounts without inventing labels."""
    email = str(user_row.get("email") or "").strip().lower()
    name = str(user_row.get("name") or "").strip().lower()
    stores = user_row.get("stores") if isinstance(user_row.get("stores"), list) else []
    # Stores installed from the Shopify App Store sign in with a generated address on this domain. They are customers.
    installed = re.fullmatch(r"shopify-([a-z0-9-]+)\.myshopify\.com@ops\.local", email)
    if installed:
        return "test" if installed.group(1) == "ops-intelligence" else "real"
    if (
        email.endswith(".local")
        or email.endswith("@example.com")
        or email.endswith(".test")
        or email.startswith("reviewer")
        or "reviewer" in name
    ):
        return "test"
    if any(isinstance(s, dict) and s.get("status") == "connected" for s in stores):
        return "real"
    if "demo" in email or "sample" in email:
        return "demo"
    return "real"


def compute_action_priority_score(
    impact: float,
    urgency: float,
    confidence: float,
    ease: float,
) -> float:
    return round(
        0.35 * float(impact)
        + 0.25 * float(urgency)
        + 0.25 * float(confidence)
        + 0.15 * float(ease),
        1,
    )


def _lang_pick(lang: str, tr: str, en: str, de: str) -> str:
    l = (lang or "en").strip().lower()
    return tr if l == "tr" else (de if l == "de" else en)


def _stock_brief(lp: Dict[str, Any], crit_stock: int, lang: str) -> Dict[str, Any]:
    """The shelf in the daily brief: what sells and runs low, apart from what stands at 0 without a sale."""
    pick = lambda tr, en, de: _lang_pick(lang, tr, en, de)
    watch = lp.get("stock_watch") or {}
    sold_out = int(lp.get("out_of_stock_skus") or 0)
    if not watch:  # figures from before the split
        never_sold = int((lp.get("pnl") or {}).get("orders") or 0) == 0
        watch = {"low": 0 if never_sold else max(0, crit_stock - sold_out), "out_selling": 0 if never_sold else min(crit_stock, sold_out), "out_idle": crit_stock if never_sold else 0,
                 "revenue_share_pct": analytics_ie_engine.revenue_share_pct([x for x in lp.get("skus") or [] if x.get("reorder_status") in ("critical", "out_of_stock")], lp.get("skus") or [])}
    low, out, idle = int(watch.get("low") or 0), int(watch.get("out_selling") or 0), int(watch.get("out_idle") or 0)
    variants = int(lp.get("sku_count") or 0) > int(lp.get("product_count") or lp.get("sku_count") or 0)  # Shopify keeps stock per variant

    def count(n: int, dative: bool = False) -> str:
        if variants:
            return pick(f"{n} varyant", f"{n} variant{'' if n == 1 else 's'}", f"{n} Variante{'' if n == 1 else 'n'}")
        return pick(f"{n} ürün", f"{n} product{'' if n == 1 else 's'}", f"{n} Produkt" + ("" if n == 1 else "en" if dative else "e"))

    base = {"id": "brief-stock", "category": pick("Stok Riski", "Inventory Risk", "Bestandsrisiko"), "source": "live_sync", "target_page": "inventory", "as_of": lp.get("freshness_at")}
    if low + out == 0:  # nothing that sells is short: no sales pace, so no order advice
        one = idle == 1
        return {
            **base, "confidence": "High",
            "action_title": pick(f"{count(idle)}ün stok adedini kontrol et" if not variants else f"{count(idle)}ın stok adedini kontrol et", f"Check the stock of {count(idle)}", f"Bestand von {count(idle, True)} prüfen"),
            "impact_text": pick("Shopify’da stokları 0 görünüyor", "Shopify shows 0 in stock", "Shopify zeigt 0 auf Lager"),
            "title": pick(f"{count(idle)}{'ın' if variants else 'ün'} stoğu 0 görünüyor", f"{count(idle)} {'shows' if one else 'show'} 0 in stock", f"{count(idle)} {'zeigt' if one else 'zeigen'} Bestand 0"),
            "what_happened": pick(f"Shopify’da {count(idle)}{'ın' if variants else 'ün'} stok adedi 0. Henüz satışı olmadığı için ne kadar sipariş gerektiği hesaplanamıyor.", f"Shopify shows 0 in stock for {count(idle)}. There are no sales yet, so how much to order cannot be worked out.", f"Shopify zeigt für {count(idle)} den Bestand 0. Ohne Verkäufe lässt sich keine Bestellmenge berechnen."),
            "why_it_matters": pick("Stoğu 0 görünen ürün, mağaza ayarına göre satın alınamayabilir.", "Depending on your store settings, a product with 0 in stock may not be for sale.", "Je nach Shop-Einstellung ist ein Produkt mit Bestand 0 nicht kaufbar."),
            "next_action": pick("Elinde ürün varsa adedi Shopify’da gir.", "If you do have them, enter the quantity in Shopify.", "Falls vorhanden, tragen Sie die Menge in Shopify ein."),
        }

    days = round(float(lp.get("sales_window_days") or 0))
    share = watch.get("revenue_share_pct")
    weak = int(watch.get("weak_history") or 0)
    n = low + out
    if not out:
        action = pick(f"{count(n)} tükenmeden siparişi değerlendir", f"Consider reordering {count(n)} before {'it runs' if n == 1 else 'they run'} out", f"Nachbestellung für {count(n)} rechtzeitig prüfen")
        title = pick(f"{count(n)} için 14 günden az stok kaldı", f"{count(n)} {'has' if n == 1 else 'have'} less than 14 days of stock", f"{count(n)} {'reicht' if n == 1 else 'reichen'} keine 14 Tage mehr")
        what = pick(f"Son satış hızıyla {count(n)} 14 günden önce bitebilir.", f"At the recent sales pace, {count(n)} may run out within 14 days.", f"Beim letzten Absatz {'könnte' if n == 1 else 'könnten'} {count(n)} in 14 Tagen ausgehen.")
    else:
        action = pick(f"Satılan {count(n)} için siparişi değerlendir", f"Consider reordering {count(n)} that sell{'s' if n == 1 else ''}", f"Nachbestellung für {count(n)} prüfen")
        title = pick(f"Satılan {count(out)} tükendi", f"{count(out)} that sell{'s' if out == 1 else ''} {'is' if out == 1 else 'are'} out of stock", f"{count(out)} mit Verkäufen {'ist' if out == 1 else 'sind'} ausverkauft")
        what = pick(f"Satışı olan {count(out)} stokta kalmadı.", f"{count(out)} with sales {'has' if out == 1 else 'have'} no stock left.", f"{count(out)} mit Verkäufen {'hat' if out == 1 else 'haben'} keinen Bestand mehr.")
        if low:
            what += pick(f" {count(low)} de 14 günden önce bitebilir.", f" {count(low)} more may run out within 14 days.", f" {count(low)} {'könnte' if low == 1 else 'könnten'} in 14 Tagen ausgehen.")
    if weak:
        what += pick(" Az sipariş olduğu için bu kaba bir tahmin; adet önermek için yeterli geçmiş yok.", " With so few orders this is a rough estimate; there is not enough history to suggest a quantity.", " Bei so wenigen Bestellungen ist das eine grobe Schätzung; für eine Mengenempfehlung fehlt der Verlauf.") if weak == n else pick(f" {weak} tanesinde sipariş az, oradaki tahmin kaba.", f" For {weak} of them there are few orders, so that estimate is rough.", f" Bei {weak} davon gibt es wenige Bestellungen, dort ist die Schätzung grob.")
    if idle:
        what += pick(f" Hiç satışı olmayan {count(idle)} de 0 stokta görünüyor.", f" {count(idle)} without any sale also {'shows' if idle == 1 else 'show'} 0 in stock.", f" {count(idle)} ohne Verkäufe {'steht' if idle == 1 else 'stehen'} ebenfalls auf 0.")
    pct = None if share is None else fmt_num(share, lang, 0)
    return {
        **base, "confidence": "High" if not weak else ("Low" if weak == n else "Medium"), "products": watch.get("rows") or [],
        "action_title": action, "title": title, "what_happened": what,
        "impact_text": "" if pct is None else (pick(f"Son {days} günde ürün satışlarının %{pct} kadarı bunlardan geldi", f"They made {pct}% of product sales in the last {days} days", f"Sie brachten {pct} % des Produktumsatzes der letzten {days} Tage") if days else pick(f"Ürün satışlarının %{pct} kadarı bunlardan geldi", f"They made {pct}% of product sales", f"Sie brachten {pct} % des Produktumsatzes")),
        "why_it_matters": pick("Stoku biten ürün satış getirmez, ona harcanan reklam parası da boşa gider.", "A product that is out of stock brings no sales, and the ad money behind it is wasted.", "Ein ausverkauftes Produkt bringt keinen Umsatz, und das Werbegeld dafür ist verloren."),
        "next_action": pick("Ürünü seç, tedarik süreni yaz; ne zaman ve kaç adet gerektiğini gör.", "Pick the product and enter your delivery time to see when and how many to order.", "Produkt wählen und Lieferzeit eingeben, um Zeitpunkt und Menge zu sehen."),
    }


def _order_time_brief(due: Dict[str, Any], lp: Dict[str, Any], lang: str) -> Dict[str, Any]:
    """Products that look fine by the two-week line but not by their own supplier's delivery time."""
    pick = lambda tr, en, de: _lang_pick(lang, tr, en, de)
    n, top = int(due["count"]), due["rows"][0]
    left, lead, qty = fmt_num(top["days_of_stock_left"], lang, 0), fmt_num(top["delivery_days"], lang, 0), fmt_num(top["suggested_reorder_qty"], lang)
    return {
        "id": "brief-order-time", "category": pick("Stok Riski", "Inventory Risk", "Bestandsrisiko"), "source": "live_sync", "target_page": "inventory", "as_of": lp.get("freshness_at"), "confidence": "Medium",
        "action_title": pick(f"{top['title']} için şimdi {qty} adet sipariş ver", f"Order {qty} of {top['title']} now", f"Jetzt {qty} Stück {top['title']} bestellen"),
        "impact_text": pick(f"Teslimat {lead} gün sürüyor", f"Delivery takes {lead} days", f"Die Lieferung dauert {lead} Tage"),
        "title": pick(f"{n} {'üründe' if n == 1 else 'ürün için'} sipariş zamanı geldi", f"{n} {'product needs' if n == 1 else 'products need'} ordering now", f"{n} {'Produkt muss' if n == 1 else 'Produkte müssen'} jetzt bestellt werden"),
        "what_happened": pick(f"{top['title']} stokta yaklaşık {left} gün yeter, tedarikçin {lead} günde getiriyor.", f"{top['title']} lasts about {left} days and your supplier needs {lead} days.", f"{top['title']} reicht etwa {left} Tage, Ihr Lieferant braucht {lead} Tage."),
        "why_it_matters": pick("Güvenlik payı da hesaba katıldığında daha fazla beklemek, mal gelmeden stokun bitmesi demek olabilir.", "With a safety reserve counted in, waiting longer may mean running out before the goods arrive.", "Mit Sicherheitsreserve gerechnet kann längeres Warten bedeuten, dass der Bestand vor der Lieferung ausgeht."),
        "next_action": pick("Stok sayfasındaki sipariş planını aç.", "Open the purchase plan on the Stock page.", "Öffnen Sie den Bestellplan auf der Bestandsseite."),
    }


def _sales_brief(lp: Dict[str, Any], pnl: Dict[str, Any], cur: str, lang: str) -> Dict[str, Any]:
    """The first line of the summary when the profit is not known: sales only, and never a profit of zero."""
    pick = lambda tr, en, de: _lang_pick(lang, tr, en, de)
    days, sales, orders = lp.get("plan_window_days"), fmt_sum(pnl.get("net_sales"), lang), order_count(pnl, lang)
    back, best = float(pnl.get("refunded_amount") or 0), lp.get("top_product") or {}
    told = pick(f"{orders} siparişten {sales} {cur} net satış geldi", f"{orders} orders brought {sales} {cur} in net sales", f"{orders} Bestellungen brachten {sales} {cur} Nettoumsatz")
    if back > 0:
        told += pick(f"; {fmt_sum(back, lang)} {cur} iade edildi", f"; {fmt_sum(back, lang)} {cur} was refunded", f"; {fmt_sum(back, lang)} {cur} wurden erstattet")
    span = pick(f"Son {days} günde ", f"In the last {days} days, ", f"In den letzten {days} Tagen: ") if days else ""
    return {
        "id": "brief-sales",
        "category": pick("Satış", "Sales", "Umsatz"),
        "title": pick(f"Net satış: {sales} {cur}", f"Net sales: {sales} {cur}", f"Nettoumsatz: {sales} {cur}"),
        "what_happened": f"{span}{told}.",
        "why_it_matters": (pick(f"En çok satan ürünün {best['title']}, {best['units']} adet.", f"Your best seller is {best['title']}, {best['units']} sold.", f"Ihr Bestseller ist {best['title']}, {best['units']} verkauft.") if best.get("title") else "")
        if days else pick("Kâr bu dönem için hesaplanamıyor, bu yüzden gösterilmiyor.", "Profit cannot be worked out for this period, so it is not shown.", "Der Gewinn lässt sich für diesen Zeitraum nicht berechnen und wird deshalb nicht gezeigt."),
        "next_action": "",
        "confidence": "High",
        "source": "live_sync",
        "target_page": "finance",
    }


def build_daily_brief(
    email: str,
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
    shopify_stores: Optional[List[Dict[str, Any]]] = None,
    lang: str = "tr",
) -> Dict[str, Any]:
    """Deterministic Daily Brief grounded strictly in verified signals (no fabricated improvements)."""
    lp = live_profit or {}
    connected = bool(lp.get("connected"))
    pnl = lp.get("pnl") or {}
    freshness = lp.get("freshness_at") or _now_iso()
    stores = shopify_stores or []
    needs_reauth = any(bool(s.get("needs_reauth")) for s in stores)

    items: List[Dict[str, Any]] = []
    if needs_reauth and not lp.get("plan_window_days"):  # the package shows no customers, so their permission is no news
        items.append({
            "id": "brief-reauth",
            "category": _lang_pick(lang, "Veri Güvenilirliği", "Data Trust", "Datenzuverlässigkeit"),
            "title": _lang_pick(lang, "Shopify müşteri yetkilendirmesi yenilenmeli", "Shopify customer authorization requires renewal", "Shopify-Kundenberechtigung erneuern"),
            "what_happened": _lang_pick(lang, "Bağlı mağazada read_customers / Protected Customer Data erişimi eksik veya süresi dolmuş.", "Connected store read_customers / Protected Customer Data access is missing or expired.", "Für den Shop fehlt die Berechtigung read_customers."),
            "why_it_matters": _lang_pick(lang, "Tekrar satın alma oranı ve müşteri LTV değerleri doğrulanamıyor.", "Repeat purchase rates and customer LTV cohorts cannot be verified until reauthorized.", "Wiederkaufraten und Kunden-LTV bleiben sonst gesperrt."),
            "next_action": _lang_pick(lang, "Ayarlar › Mağaza Bağlantıları üzerinden Shopify ile yeniden bağlanın.", "Reconnect Shopify inside Settings › Store Connections.", "Shopify unter Einstellungen › Shop-Verbindungen neu verbinden."),
            "confidence": "High",
            "source": "live_sync",
            "target_page": "connections",
        })

    if connected:
        margin_pct = pnl.get("net_margin_pct")
        net_profit = pnl.get("net_profit")
        est_skus = int(lp.get("estimated_sku_count") or 0)
        crit_stock = int(lp.get("critical_stock_skus") or 0)
        cur = lp.get("currency", "USD")
        profit_txt, sales_txt = fmt_sum(net_profit, lang), fmt_sum(pnl.get("net_sales"), lang)
        margin_txt = "–" if margin_pct is None else fmt_num(margin_pct, lang, 1)
        items.append(_sales_brief(lp, pnl, cur, lang) if net_profit is None else {
            "id": "brief-profit",
            "category": _lang_pick(lang, "Kârlılık", "Profitability", "Rentabilität"),
            "title": _lang_pick(
                lang,
                f"Katkı kârı: {profit_txt} {cur} · Marj %{margin_txt}",
                f"Contribution profit: {profit_txt} {cur} · {margin_txt}% Margin",
                f"Deckungsbeitrag: {profit_txt} {cur} · {margin_txt}% Marge",
            ),
            "what_happened": _lang_pick(
                lang,
                f"{order_count(pnl, lang)} siparişten {sales_txt} {cur} net satış ve {profit_txt} {cur} katkı kârı hesaplandı.",
                f"Calculated {sales_txt} {cur} net sales and {profit_txt} {cur} profit across {order_count(pnl, lang)} synced orders.",
                f"{sales_txt} {cur} Nettoumsatz und {profit_txt} {cur} Gewinn aus {order_count(pnl, lang)} Bestellungen berechnet.",
            ),
            "why_it_matters": _lang_pick(lang, "Ürün maliyeti, kargo ve ödeme kesintileri düşülmüştür.", "Product cost, shipping, discounts, refunds and payment fees are already taken out.", "Produktkosten, Versand, Rabatte, Retouren und Zahlungsgebühren sind bereits abgezogen."),
            "action_title": _lang_pick(
                lang,
                f"{est_skus} ürünün gerçek maliyetini gir" if est_skus > 0 else "En kârlı ürünlerin reklamını koru",
                f"Enter the real cost of {est_skus} {'product' if est_skus == 1 else 'products'}" if est_skus > 0 else "Protect ads on your best earners",
                f"Echte Kosten für {est_skus} {'Produkt' if est_skus == 1 else 'Produkte'} eintragen" if est_skus > 0 else "Werbung für die besten Produkte halten",
            ),
            "impact_text": _lang_pick(lang, "Kâr hesabın daha güvenilir olur", "Your profit figure becomes more reliable", "Ihre Gewinnrechnung wird verlässlicher") if est_skus > 0 else "",
            "next_action": _lang_pick(
                lang,
                f"{est_skus} ürünün maliyeti tahmini. Gerçek maliyeti Analizler › Ürün Kârlılığı ekranına gir." if est_skus > 0 else "En kârlı ürünlerinde reklam bütçesini koru.",
                f"{est_skus} {'product uses' if est_skus == 1 else 'products use'} an estimated cost. Enter the real one under Insights › Product Profitability." if est_skus > 0 else "Keep the ad budget on your most profitable products.",
                f"{est_skus} {'Produkt nutzt' if est_skus == 1 else 'Produkte nutzen'} geschätzte Kosten. Tragen Sie die echten unter Analysen › Produktrentabilität ein." if est_skus > 0 else "Werbebudget für die profitabelsten Produkte halten.",
            ),
            "confidence": "High" if est_skus == 0 else "Medium",
            "source": "live_sync",
            "target_page": "sku-profit",
        })
        if crit_stock > 0:
            items.append(_stock_brief(lp, crit_stock, lang))
        if int(((lp.get("stock_watch") or {}).get("order_now") or {}).get("count") or 0):
            items.append(_order_time_brief(lp["stock_watch"]["order_now"], lp, lang))
    else:
        items.append({
            "id": "brief-unconnected",
            "category": _lang_pick(lang, "Kurulum", "Setup", "Einrichtung"),
            "title": _lang_pick(lang, "Henüz canlı mağaza verisi senkronize edilmedi", "No live store data synchronized yet", "Noch keine Live-Shop-Daten synchronisiert"),
            "what_happened": _lang_pick(lang, "Şu an defterdeki manuel kayıtlar üzerinden özet gösteriliyor.", "Overview currently relies on manual ledger inputs only.", "Die Übersicht stützt sich aktuell auf manuelle Buchungen."),
            "why_it_matters": _lang_pick(lang, "Gerçek kârını ve müşterilerinin geri dönüşünü görmek için mağaza siparişlerin gerekir.", "Your store orders are needed to show real profit and how customers come back.", "Für echten Gewinn und Kundentreue werden Ihre Shop-Bestellungen gebraucht."),
            "next_action": _lang_pick(lang, "Ayarlar › Mağaza Bağlantıları ekranından mağazanı bağla.", "Connect your store under Settings › Store Connections.", "Verbinden Sie Ihren Shop unter Einstellungen › Shop-Verbindungen."),
            "confidence": "High",
            "source": "unavailable",
            "target_page": "connections",
        })

    tx_calc = (tax_summary or {}).get("calculations") or {}
    if (tx_calc.get("estimated_tax_due") or 0) > 0 and (tx_calc.get("reserve_gap") or 0) > 0:
        tcur = ((tax_summary or {}).get("profile") or {}).get("currency", "")
        tsaved = fmt_num(((tax_summary or {}).get("profile") or {}).get("reserve_saved", 0), lang)
        tgap, tdue = fmt_num(tx_calc["reserve_gap"], lang), fmt_num(tx_calc["estimated_tax_due"], lang)
        items.append({
            "id": "brief-tax",
            "category": _lang_pick(lang, "Vergi & Kasa", "Tax & Cash", "Steuern & Liquidität"),
            "action_title": _lang_pick(lang, f"Vergi kasasına {tgap} {tcur} ayır", f"Set aside {tgap} {tcur} for tax", f"{tgap} {tcur} für Steuern zurücklegen"),
            "impact_text": _lang_pick(lang, "Tahmini vergin tamamen karşılanır", "Your estimated tax is fully covered", "Die geschätzte Steuer ist voll gedeckt"),
            "title": _lang_pick(lang, f"Vergi kasasında {tgap} {tcur} açık", f"Tax Vault shortfall of {tgap} {tcur}", f"Steuerrücklage-Lücke von {tgap} {tcur}"),
            "what_happened": _lang_pick(
                lang,
                f"Tahmini vergi hedefi {tdue} {tcur}, ayrılan rezerv ise {tsaved} {tcur}.",
                f"Estimated tax target is {tdue} {tcur} with {tsaved} {tcur} currently reserved.",
                f"Geschätztes Steuerziel {tdue} {tcur}, aktuell reserviert {tsaved} {tcur}.",
            ),
            "why_it_matters": _lang_pick(lang, "Tahsil edilen cironun tamamı harcanabilir kâr değildir.", "Collected revenue includes tax obligations that are not spendable profit.", "Nicht jeder vereinnahmte Umsatz ist frei verfügbarer Gewinn."),
            "next_action": _lang_pick(lang, "Analizler › Vergi Kasası ekranından bu tutarı ayır.", "Set this amount aside under Insights › Tax Vault.", "Legen Sie den Betrag unter Analysen › Steuertresor zurück."),
            "confidence": "Medium",
            "source": "estimated",
            "target_page": "tax",
        })

    return {
        "generated_at": _now_iso(),
        "data_freshness": freshness,
        "connected": connected,
        "headline": (
            _lang_pick(lang, "Günlük Operasyon Özeti hazır.", "Your daily operations summary is ready.", "Ihr tägliches Betriebs-Briefing ist bereit.")
            if connected
            else _lang_pick(lang, "Canlı mağaza bağlantısı bekleniyor (Manuel Mod).", "Awaiting live store connection (Manual Mode).", "Warte auf Live-Shop-Verbindung (Manueller Modus).")
        ),
        "items": items[:5],
    }


def _default_actions(email: str, brief: Dict[str, Any], lang: str = "tr") -> List[Dict[str, Any]]:
    actions = []
    for idx, b in enumerate(i for i in brief.get("items") or [] if i["id"] != "brief-sales"):  # a report of sales asks for nothing
        impact = 90 if idx == 0 else 78
        urgency = 85 if b.get("id") in ("brief-reauth", "brief-stock", "brief-order-time") else 68
        conf = 90 if b["confidence"] == "High" else 70
        ease = 80
        actions.append({
            "id": _tenant_id(email, f"act-{b['id']}"),
            "category": b["category"],
            "title": b.get("action_title") or b["title"],
            "description": b["what_happened"],
            "evidence_text": b["why_it_matters"],
            "suggested_action": b["next_action"],
            "impact_score": impact,
            "urgency_score": urgency,
            "confidence_score": conf,
            "ease_score": ease,
            "priority_score": compute_action_priority_score(impact, urgency, conf, ease),
            "status": "New",
            "estimated_impact": b.get("impact_text") or _lang_pick(lang, "Veri doğrulandıktan sonra ölçülür", "Measured after verification", "Wird nach Verifizierung gemessen"),
            "actual_outcome": "",
            "target_page": b.get("target_page", "overview"),
            "updated_at": _now_iso(),
        })
    return actions


def get_coo_v2_state(
    db: Any,
    email: str,
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
    shopify_stores: Optional[List[Dict[str, Any]]] = None,
    lang: str = "tr",
    learn: bool = True,
) -> Dict[str, Any]:
    brief = build_daily_brief(email, live_profit=live_profit, tax_summary=tax_summary, shopify_stores=shopify_stores, lang=lang)

    # Actions (read durably from DB first when configured)
    db_actions = _safe_db_select(db, "ops_actions", email)
    if db_actions is not None:
        if db_actions:
            existing_actions = db_actions
        else:
            existing_actions = [{**a, "user_email": email} for a in _default_actions(email, brief, lang=lang)]
            existing_actions = _seed_rows(db, "ops_actions", email, existing_actions)
        _MEM_ACTIONS[email] = existing_actions
    else:
        existing_actions = _MEM_ACTIONS.get(email)

    if existing_actions is None:
        actions = _default_actions(email, brief, lang=lang)
        _MEM_ACTIONS[email] = actions
    else:
        custom_or_modified = [a for a in existing_actions if not str(a.get("id", "")).startswith("act-brief-") or a.get("status") != "New"]
        modified_ids = {a.get("id") for a in custom_or_modified}
        fresh_defaults = [a for a in _default_actions(email, brief, lang=lang) if a.get("id") not in modified_ids]
        actions = custom_or_modified + fresh_defaults
        _MEM_ACTIONS[email] = actions

    _reactivate_expired_snoozes(email, actions, db=db)

    # Living Business Memory (BM-001: read durably, unify, sync safe observations if opted in)
    db_mem = _safe_db_select(db, "ops_business_memory", email)
    if db_mem is not None:
        raw_mem = sorted(db_mem, key=lambda x: str(x.get("updated_at") or ""), reverse=True)
        _MEM_MEMORY[email] = raw_mem
    else:
        raw_mem = _MEM_MEMORY.get(email)
        if raw_mem is None:
            raw_mem = [{
                "id": _tenant_id(email, "mem-brand-core"),
                "user_email": email,
                "category": "business_profile",
                "title": _lang_pick(lang, "Fiyat & Konumlandırma İlkesi", "Pricing & Margin Guardrail", "Preis- & Margenrichtlinie"),
                "value_text": _lang_pick(lang, "Kâr odaklı büyüme: indirim kararları başabaş birim katkı marjı kontrol edilerek alınır.", "Profit-first growth: discount promotions require break-even unit margin verification.", "Gewinnorientiertes Wachstum: Rabatte erfordern Break-even-Prüfung."),
                # A suggestion from OPS, not something the merchant told us, so it waits for approval.
                "provenance": "inferred",
                "confidence": "medium",
                "tags": ["status:pending_review", "source:starter"],
                "updated_at": _now_iso(),
            }]
            _MEM_MEMORY[email] = raw_mem

    auto_learn_on = is_auto_learn_enabled(db, email, raw_mem=raw_mem)
    # One store of several is not what OPS learns about the business, so a single-store view stores nothing (`learn=False`).
    if auto_learn_on and learn:
        raw_mem = sync_living_memory_from_context(
            db,
            email,
            raw_mem=raw_mem,
            live_profit=live_profit,
            tax_summary=tax_summary,
            actions=actions,
            lang=lang,
        )

    living_mem_bundle = build_living_memory_overview(email, raw_mem, auto_learn_on, lang, db=db)
    memory = living_mem_bundle["visible_records"]

    # OPS Momentum Goals (read durably from DB first when configured)
    db_goals = _safe_db_select(db, "ops_momentum_goals", email)
    if db_goals is not None:
        if db_goals:
            goals = db_goals
        else:
            goals = [
                {"id": _tenant_id(email, "mom-1"), "user_email": email, "title": _lang_pick(lang, "Mağaza veya reklam veri akışını bağla", "Connect live store or ad data stream", "Live-Shop oder Werbedaten verbinden"), "status": "completed" if brief["connected"] else "active", "evidence_type": "observed" if brief["connected"] else "self_reported", "updated_at": _now_iso()},
                {"id": _tenant_id(email, "mom-2"), "user_email": email, "title": _lang_pick(lang, "Vergi kasası hedefini gözden geçir", "Review Tax Vault reserve target", "Steuerrücklageziel prüfen"), "status": "active", "evidence_type": "self_reported", "updated_at": _now_iso()},
                {"id": _tenant_id(email, "mom-3"), "user_email": email, "title": _lang_pick(lang, "Ürün birim maliyetlerini doğrula", "Verify product unit costs", "Produkt-Stückkosten verifizieren"), "status": "active", "evidence_type": "self_reported", "updated_at": _now_iso()},
            ]
            goals = _seed_rows(db, "ops_momentum_goals", email, goals)
        _MEM_GOALS[email] = goals
    else:
        goals = _MEM_GOALS.get(email)
        if goals is None:
            goals = [
                {"id": "mom-1", "title": _lang_pick(lang, "Mağaza veya reklam veri akışını bağla", "Connect live store or ad data stream", "Live-Shop oder Werbedaten verbinden"), "status": "completed" if brief["connected"] else "active", "evidence_type": "observed" if brief["connected"] else "self_reported"},
                {"id": "mom-2", "title": _lang_pick(lang, "Vergi kasası hedefini gözden geçir", "Review Tax Vault reserve target", "Steuerrücklageziel prüfen"), "status": "active", "evidence_type": "self_reported"},
                {"id": "mom-3", "title": _lang_pick(lang, "Ürün birim maliyetlerini doğrula", "Verify product unit costs", "Produkt-Stückkosten verifizieren"), "status": "active", "evidence_type": "self_reported"},
            ]
            _MEM_GOALS[email] = goals

    if brief["connected"]:
        # OPS can see the store connection itself, so this goal completes from data, not from a click.
        for i, g in enumerate(goals):
            if g.get("id") in (_tenant_id(email, "mom-1"), "mom-1") and (g.get("status"), g.get("evidence_type")) == ("active", "self_reported"):
                goals[i] = {**g, "user_email": email, "status": "completed", "evidence_type": "observed", "measurement_source": "live_sync", "updated_at": _now_iso()}
                _safe_db_upsert(db, "ops_momentum_goals", goals[i])

    # A step that was finished before Monday belongs to its own week; an open step stays until it is done.
    zone = _store_zone(live_profit)
    today = datetime.now(zone).date()
    monday = (today - timedelta(days=today.weekday())).isoformat()
    earlier = [g for g in goals if g.get("status") == "completed" and "" < _day_in(g.get("updated_at"), zone) < monday]
    goals = [g for g in goals if g not in earlier]
    eligible = [g for g in goals if g.get("status") in ("active", "completed")]
    completed = [g for g in eligible if g.get("status") == "completed"]
    verified_eligible = [g for g in eligible if g.get("evidence_type") in ("observed", "verified")]
    verified_completed = [g for g in verified_eligible if g.get("status") == "completed"]
    progress_pct = round((len(completed) / len(eligible)) * 100, 1) if eligible else None
    verified_progress_pct = round((len(verified_completed) / len(verified_eligible)) * 100, 1) if verified_eligible else None

    return {
        "philosophy": "Understand. Act. Grow.",
        "persistence": "durable" if db is not None else "memory_fallback",
        "daily_brief": brief,
        "actions": sorted(actions, key=lambda x: float(x.get("priority_score") or 0), reverse=True),
        "memory": list(memory),
        "living_memory": living_mem_bundle,
        "momentum": {
            "weekly_objectives_total": len(eligible),
            "weekly_objectives_completed": len(completed),
            "progress_pct": progress_pct,
            "verified_objectives_total": len(verified_eligible),
            "verified_objectives_completed": len(verified_completed),
            "verified_progress_pct": verified_progress_pct,
            "self_reported_completed": sum(1 for g in completed if g.get("evidence_type") == "self_reported"),
            "goals": list(goals),
            "week_start": monday,
            "earlier_goals": sorted(earlier, key=lambda g: str(g.get("updated_at")), reverse=True),
            "attribution_note": _lang_pick(lang, "Ölçülen ilerleme ile OPS aksiyonuna bağlı nedensel etki ayrı takip edilir.", "Observed progress is tracked separately from causal attribution.", "Beobachteter Fortschritt wird getrennt von Kausalitätsbehauptungen geführt."),
        },
    }


ALLOWED_ACTION_STATUSES = {"New", "Reviewing", "Accepted", "In Progress", "Completed", "Measuring", "Verified", "Dismissed", "Snoozed"}
# Sources OPS can measure by itself. A client may pick which one to use, but the figures always come from
# the server; nothing a browser sends can turn a claim into a verified result.
AUTHORITATIVE_MEASUREMENT_SOURCES = {"live_sync", "ledger_audit"}
ALLOWED_ACTION_TRANSITIONS: Dict[str, set] = {
    "New": {"New", "Reviewing", "Accepted", "In Progress", "Dismissed", "Snoozed"},
    "Reviewing": {"New", "Reviewing", "Accepted", "In Progress", "Dismissed", "Snoozed"},
    "Accepted": {"Accepted", "Reviewing", "In Progress", "Completed", "Dismissed", "Snoozed"},
    "In Progress": {"In Progress", "Completed", "Measuring", "Dismissed", "Snoozed"},
    "Completed": {"Completed", "Measuring", "Verified", "In Progress", "Dismissed"},
    "Measuring": {"Measuring", "Verified", "Completed", "Dismissed"},
    "Verified": {"Verified", "Measuring"},
    "Dismissed": {"Dismissed", "New", "Reviewing"},
    "Snoozed": {"Snoozed", "New", "Reviewing", "Accepted", "In Progress", "Dismissed"},
}


def _parse_snooze_dt(val: str) -> Optional[datetime]:
    raw = str(val or "").strip()
    if not raw:
        return None
    try:
        if len(raw) == 10 and raw[4] == "-" and raw[7] == "-":
            return datetime.fromisoformat(raw + "T00:00:00+00:00")
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        return None


def _store_zone(live_profit: Optional[Dict[str, Any]]) -> Any:
    try:
        return ZoneInfo(str((live_profit or {}).get("time_zone") or "UTC"))
    except Exception:
        return timezone.utc


def _day_in(moment: Any, zone: Any) -> str:
    """The calendar day of a stored moment in that time zone; empty when it was not stored."""
    dt = _parse_snooze_dt(str(moment or ""))
    return dt.astimezone(zone).date().isoformat() if dt else ""


def _reactivate_expired_snoozes(email: str, actions: List[Dict[str, Any]], *, db: Any = None) -> None:
    now_utc = datetime.now(timezone.utc)
    changed = False
    for a in actions:
        if a.get("status") == "Snoozed" and a.get("snoozed_until"):
            until_dt = _parse_snooze_dt(a.get("snoozed_until", ""))
            if until_dt is not None and until_dt <= now_utc:
                a["status"] = "New"
                a["reactivated_from_snooze"] = True
                a["snoozed_until"] = ""
                a["updated_at"] = _now_iso()
                a["user_email"] = email
                changed = True
                if db is not None:
                    _safe_db_upsert(db, "ops_actions", a)
    if changed:
        _MEM_ACTIONS[email] = actions


_BASELINE_STATUSES = {"Accepted", "In Progress", "Completed", "Measuring"}

_LIVE_METRICS = ("net_profit", "net_margin_pct", "net_sales", "orders")
_LEDGER_METRICS = ("balance", "income", "expense")


class MeasurementUnavailable(ValueError):
    """OPS has no data of its own to verify an outcome with."""


def snapshot_measurable_metrics(context: Optional[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    """Figures OPS can read itself right now, per source. A source without data is left out, never zero-filled."""
    ctx = context or {}
    out: Dict[str, Dict[str, Any]] = {}
    lp = ctx.get("live_profit") or {}
    pnl = lp.get("pnl") or {}
    if lp.get("connected") and pnl.get("net_sales") is not None and int(pnl.get("orders") or 0) > 0:
        out["live_sync"] = {"currency": str(lp.get("currency") or ""), **({"sample": True} if lp.get("demo") else {}), **{k: pnl.get(k) for k in _LIVE_METRICS if pnl.get(k) is not None}}
    ledger = ctx.get("ledger_items") or []
    currencies = {str(x.get("currency") or "") for x in ledger}
    if ledger and len(currencies) == 1:  # mixed currencies cannot be added up
        inc = round(sum(float(x.get("amount") or 0) for x in ledger if x.get("type") == "income"), 2)
        exp = round(sum(float(x.get("amount") or 0) for x in ledger if x.get("type") == "expense"), 2)
        out["ledger_audit"] = {"currency": currencies.pop(), "balance": round(inc - exp, 2), "income": inc, "expense": exp}
    return out


def _capture_baseline(row: Dict[str, Any], context: Optional[Dict[str, Any]]) -> None:
    """Keep the first figures seen for each source, so later progress is compared with the real start."""
    snap = snapshot_measurable_metrics(context)
    if not snap:
        return
    entry = dict(_metrics_entry(row, "baseline") or {"at": _now_iso(), "sources": {}})
    entry.pop("key", None)
    sources = dict(entry.get("sources") or {})
    for name, metrics in snap.items():
        sources.setdefault(name, {**metrics, "at": _now_iso()})
    entry["sources"] = sources
    _set_metrics_entry(row, "baseline", entry)


def _fmt_measure(metric: str, before: float, after: float, currency: str, lang: str) -> str:
    names = {
        "net_profit": ("Katkı kârı", "Contribution profit", "Deckungsbeitrag"),
        "net_margin_pct": ("Marj", "Margin", "Marge"),
        "net_sales": ("Net satış", "Net sales", "Nettoumsatz"),
        "orders": ("Sipariş", "Orders", "Bestellungen"),
        "balance": ("Defter bakiyesi", "Ledger balance", "Buchungssaldo"),
        "income": ("Gelir", "Income", "Einnahmen"),
        "expense": ("Gider", "Expenses", "Ausgaben"),
    }
    label = _lang_pick(lang, *names[metric])
    diff = after - before
    sign = "+" if diff > 0 else ""
    if metric == "net_margin_pct":
        return f"{label} {fmt_num(before, lang, 1)}% → {fmt_num(after, lang, 1)}% ({sign}{fmt_num(diff, lang, 1)} {_lang_pick(lang, 'puan', 'pp', 'Pp.')})"
    unit = "" if metric == "orders" else f" {currency}"
    return f"{label} {fmt_num(before, lang, 0)} → {fmt_num(after, lang, 0)}{unit} ({sign}{fmt_num(diff, lang, 0)})"


_MONTH_NAMES = {
    "tr": ("Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"),
    "en": ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"),
    "de": ("Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"),
}


def _day_words(iso: str, lang: str) -> str:
    y, m, d = (int(x) for x in iso.split("-"))
    name = _MONTH_NAMES.get(lang, _MONTH_NAMES["en"])[m - 1]
    return f"{d}. {name} {y}" if lang == "de" else f"{d} {name} {y}"


def _sales_effect(row: Dict[str, Any], baseline: Dict[str, Any], live_profit: Dict[str, Any]) -> Dict[str, Any]:
    """Equal whole weeks of sales before and after the day the work was done, not the growing total of the period."""
    done = (_metrics_entry(row, "done") or {}).get("at") or (row.get("updated_at") if row.get("status") in ("Completed", "Measuring") else None) or baseline.get("at")
    return decision_effect.compare(_day_in(done, _store_zone(live_profit)), (live_profit.get("demand_forecast") or {}).get("daily_actuals") or [])


def _effect_text(e: Dict[str, Any], currency: str, lang: str) -> str:
    n, b, a = e["days"], e["before"], e["after"]
    up = (e["change_pct"] or 0) > 0
    pct = fmt_num(abs(e["change_pct"] or 0), lang, 1)
    sales = f"{fmt_num(b['sales'], lang, 0)} → {fmt_num(a['sales'], lang, 0)} {currency}".strip()
    if e["clear"] and e["change_pct"] is not None:
        verdict = _lang_pick(lang, f"Satış %{pct} {'arttı' if up else 'azaldı'}, bu fark günlük iniş çıkıştan büyük. Tek sebebi bu iş olmayabilir.",
                             f"Sales went {'up' if up else 'down'} {pct}%, more than ordinary ups and downs. This work may not be the only cause.",
                             f"Der Umsatz {'stieg' if up else 'sank'} um {pct} %, mehr als die üblichen Schwankungen. Diese Arbeit ist vielleicht nicht die einzige Ursache.")
    else:
        verdict = _lang_pick(lang, "Fark günlük iniş çıkıştan büyük değil, bir sonuç çıkarma.", "The difference is no larger than ordinary ups and downs, so do not read a result into it.",
                             "Der Unterschied ist nicht größer als die üblichen Schwankungen, ein Ergebnis lässt sich nicht ablesen.")
    return _lang_pick(lang, f"Önceki ve sonraki {n} gün: satış {sales}, sipariş {b['orders']} → {a['orders']}. ", f"{n} days before and after: sales {sales}, orders {b['orders']} → {a['orders']}. ",
                      f"{n} Tage davor und danach: Umsatz {sales}, Bestellungen {b['orders']} → {a['orders']}. ") + verdict


def measure_action_outcome(row: Dict[str, Any], source: str, context: Optional[Dict[str, Any]], *, lang: str = "tr") -> Dict[str, Any]:
    """What changed around the day the work was done. Raises when it cannot be measured, or not yet.

    The totals of the period grow by themselves, so they are never a result: only sales over equal whole weeks can be."""
    if source not in AUTHORITATIVE_MEASUREMENT_SOURCES:
        raise MeasurementUnavailable(_lang_pick(
            lang,
            "Doğrulama için ölçüm kaynağı olarak canlı mağazayı veya gelir-gider defterini seçin. Kendi beyanınız 'Tamamlandı' olarak kalır.",
            "Choose the live store or the ledger as measurement source to verify. A self-reported result stays 'Completed'.",
            "Wählen Sie Live-Shop oder Kontobuch als Messquelle. Eine Selbstauskunft bleibt 'Abgeschlossen'.",
        ))
    current = snapshot_measurable_metrics(context).get(source)
    if not current:
        raise MeasurementUnavailable(_lang_pick(
            lang,
            "Bu kaynakta ölçülebilir veri yok. Mağazayı bağlayın veya deftere tek para biriminde kayıt girin.",
            "This source has no measurable data yet. Connect the store or add ledger entries in one currency.",
            "Diese Quelle enthält noch keine messbaren Daten. Verbinden Sie den Shop oder erfassen Sie Buchungen in einer Währung.",
        ))
    baseline = ((_metrics_entry(row, "baseline") or {}).get("sources") or {}).get(source)
    if not baseline:
        raise MeasurementUnavailable(_lang_pick(
            lang,
            "Bu aksiyon için başlangıç ölçümü yok. Aksiyonu 'Ölçülüyor' durumuna alın; OPS bugünkü değerleri başlangıç olarak kaydeder.",
            "This action has no baseline. Move it to 'Measuring' and OPS will store today's figures as the baseline.",
            "Für diese Aktion fehlt ein Ausgangswert. Setzen Sie sie auf 'Messung'; OPS speichert die heutigen Werte als Basis.",
        ))
    if baseline.get("currency") != current.get("currency"):
        raise MeasurementUnavailable(_lang_pick(
            lang,
            "Para birimi başlangıçtan bu yana değişti; değerler karşılaştırılamaz.",
            "The currency changed since the baseline, so the figures cannot be compared.",
            "Die Währung hat sich seit dem Ausgangswert geändert; ein Vergleich ist nicht möglich.",
        ))
    metrics = _LIVE_METRICS if source == "live_sync" else _LEDGER_METRICS
    changes = [
        {"metric": m, "before": float(baseline[m]), "after": float(current[m]), "delta": round(float(current[m]) - float(baseline[m]), 2)}
        for m in metrics
        if baseline.get(m) is not None and current.get(m) is not None
    ]
    started = _parse_snooze_dt(str(baseline.get("at") or "")) or datetime.now(timezone.utc)
    days = max(0, (datetime.now(timezone.utc) - started).days)
    period = _lang_pick(lang, f"{days} gün", f"{days} day(s)", f"{days} Tag(e)") if days else _lang_pick(lang, "aynı gün", "same day", "gleicher Tag")
    sample = bool((context or {}).get("live_profit", {}).get("demo"))
    lp = (context or {}).get("live_profit") or {}
    effect = _sales_effect(row, baseline, lp) if source == "live_sync" else {"status": "no_data"}
    if effect["status"] == "too_early" and not sample:
        day = _day_words(effect["ready_on"], lang)
        raise MeasurementUnavailable(_lang_pick(
            lang,
            f"Sonuç {day} günü ölçülebilir. Bitirdiğin günün öncesinden ve sonrasından en az yedişer gün gerekiyor. O güne kadar 'Tamamlandı' olarak kalır.",
            f"The result can be measured from {day}. It takes at least seven days before and after the day you finished. Until then it stays 'Completed'.",
            f"Das Ergebnis ist ab {day} messbar. Nötig sind mindestens sieben Tage vor und nach dem Abschluss. Bis dahin bleibt es 'Abgeschlossen'.",
        ))
    if effect["status"] == "no_before" and not sample:
        raise MeasurementUnavailable(_lang_pick(
            lang,
            "Bu işi bitirmeden önceki günlerin satışı okunamıyor, bu yüzden sonucu ölçülemiyor. 'Tamamlandı' olarak kalır.",
            "Sales from the days before you finished this cannot be read, so the result cannot be measured. It stays 'Completed'.",
            "Der Umsatz der Tage vor dem Abschluss ist nicht lesbar, daher ist das Ergebnis nicht messbar. Es bleibt 'Abgeschlossen'.",
        ))
    measured = effect["status"] == "ok"
    result = "totals_only"
    if measured:
        result = "unclear" if not effect["clear"] or effect["change_pct"] is None else ("improved" if effect["change_pct"] > 0 else "declined")
    totals_note = (_lang_pick(lang, "Dönem toplamı: ", "Period totals: ", "Summen des Zeitraums: ") if source == "live_sync"
                   else _lang_pick(lang, "Defterindeki değişim: ", "Change in your ledger: ", "Änderung im Kontobuch: "))
    text = (_lang_pick(lang, "Örnek veri: ", "Sample data: ", "Beispieldaten: ") if sample else "") + (_effect_text(effect, str(current.get("currency") or ""), lang) if measured else totals_note + " · ".join([_fmt_measure(c["metric"], c["before"], c["after"], str(current.get("currency") or ""), lang) for c in changes] + [period]))
    return {
        "source": source,
        "is_sample": sample,
        "at": _now_iso(),
        "days_elapsed": days,
        "result": result,
        "effect": effect if measured else None,
        "changes": changes,
        "currency": current.get("currency") or "",
        "text": text[:400],
        "causal_attribution": "observed_only",
    }


def _validate_action_transition(current_status: str, new_status: str, lang: str = "en") -> None:
    if new_status not in ALLOWED_ACTION_STATUSES:
        raise ValueError("Invalid action status")
    if new_status not in ALLOWED_ACTION_TRANSITIONS.get(current_status, ALLOWED_ACTION_STATUSES):
        raise ValueError(_lang_pick(
            lang,
            "Bu aksiyon şu anki durumundan oraya geçemez. Önce başlat, sonra tamamlandı olarak işaretle.",
            f"Transition from '{current_status}' to '{new_status}' is not allowed. Start the action first, then mark it done.",
            "Diese Aktion kann nicht direkt dorthin wechseln. Starten Sie sie zuerst und markieren Sie sie dann als erledigt.",
        ))


def _apply_action_evidence(
    row: Dict[str, Any], cur_status: str, new_status: str, source: str, outcome: str, context: Optional[Dict[str, Any]], *, lang: str = "tr",
) -> None:
    if new_status in _BASELINE_STATUSES:
        _capture_baseline(row, context)
    finished = ("Completed", "Measuring", "Verified")
    if new_status in ("Completed", "Measuring") and (cur_status not in finished or not _metrics_entry(row, "done")):
        # The day the work was done. Saving a note later must not move it.
        _set_metrics_entry(row, "done", {"at": str(row.get("updated_at") or _now_iso()) if cur_status in finished else _now_iso()})
    if new_status == "Verified":
        if cur_status == "Verified":
            return
        if not outcome.strip():
            raise ValueError(_lang_pick(lang, "Doğrulamadan önce gözlemlediğiniz sonucu yazın.", "Describe the observed outcome before verifying.", "Beschreiben Sie vor der Verifizierung das beobachtete Ergebnis."))
        measurement = measure_action_outcome(row, source, context, lang=lang)
        _set_metrics_entry(row, "measurement", measurement)
        row["measurement"] = measurement
        row["measurement_source"] = source
        row["verified_measurement"] = measurement["text"]
        row["evidence_type"] = "sample" if measurement["is_sample"] else "verified"
        row["verified_at"] = measurement["at"]
        return
    # Leaving Verified (or never reaching it) must not keep a verified badge around.
    row["evidence_type"] = "self_reported"
    row["verified_measurement"] = ""
    row["verified_at"] = None
    row["measurement_source"] = source if source in AUTHORITATIVE_MEASUREMENT_SOURCES else "self_reported"


def update_coo_action(
    email: str,
    action_id: str,
    new_status: str,
    actual_outcome: str = "",
    *,
    measurement_source: str = "self_reported",
    snoozed_until: str = "",
    dismissal_reason: str = "",
    context: Optional[Dict[str, Any]] = None,
    lang: str = "tr",
    db: Any = None,
) -> Dict[str, Any]:
    if new_status not in ALLOWED_ACTION_STATUSES:
        raise ValueError("Invalid action status")
    rows = _safe_db_select(db, "ops_actions", email)
    bucket = list(rows) if rows is not None else _MEM_ACTIONS.setdefault(email, [])
    idx = next((i for i, a in enumerate(bucket) if a["id"] == action_id), None)
    if idx is None:
        raise KeyError("Action not found")
    a = dict(bucket[idx])  # change a copy: a refused or failed update must leave no trace in memory
    cur_status = str(a.get("status") or "New")
    _validate_action_transition(cur_status, new_status, lang)
    outcome = (actual_outcome or a.get("actual_outcome") or "")[:300]
    _apply_action_evidence(a, cur_status, new_status, (measurement_source or "self_reported").strip(), outcome, context, lang=lang)
    a["status"] = new_status
    a["actual_outcome"] = outcome
    if new_status == "Snoozed":
        a["snoozed_until"] = (snoozed_until or (datetime.now(timezone.utc) + timedelta(days=7)).date().isoformat())[:40]
    elif new_status in ("New", "Reviewing", "Accepted", "In Progress", "Completed", "Measuring"):
        a["snoozed_until"] = ""
    if new_status == "Dismissed" and (dismissal_reason or actual_outcome):
        a["dismissal_reason"] = (dismissal_reason or actual_outcome)[:200]
    a["updated_at"] = _now_iso()
    a["user_email"] = email
    _safe_db_upsert(db, "ops_actions", a)
    bucket[idx] = a
    _MEM_ACTIONS[email] = bucket
    return a


def _parse_tags(raw: Any) -> List[str]:
    if isinstance(raw, list):
        return [str(t) for t in raw]
    if isinstance(raw, str):
        try:
            v = json.loads(raw)
            return [str(t) for t in v] if isinstance(v, list) else []
        except Exception:
            return []
    return []


def _tag_get(tags: List[str], prefix: str, default: str = "") -> str:
    pfx = prefix + ":"
    for t in tags:
        if t.startswith(pfx):
            return t[len(pfx):]
    return default


def _tag_set(tags: List[str], prefix: str, val: str) -> List[str]:
    pfx = prefix + ":"
    out = [t for t in tags if not t.startswith(pfx)]
    out.append(f"{pfx}{val}")
    return out


def _record_memory_change(db: Any, email: str, action: str, item: Dict[str, Any]) -> None:
    entry = {
        "action": action,
        "memory_id": str(item.get("id") or ""),
        "title": str(item.get("title") or ""),
        "value_text": str(item.get("value_text") or ""),
        "at": _now_iso(),
    }
    if db is not None:
        try:
            if action == "deleted":  # what the merchant removed must not live on in the history
                db.table("ops_memory_history").delete().eq("user_email", email).eq("memory_id", entry["memory_id"]).execute()
            db.table("ops_memory_history").insert({"id": f"mh-{secrets.token_hex(8)}", "user_email": email, **entry}).execute()
            return
        except Exception as exc:
            # The memory itself is already saved; a missing line in its history must not report that save as failed.
            logger.warning("Memory history not stored: %s", type(exc).__name__)
            if not _table_missing(exc):
                return
    hist = _MEM_MEMORY_HISTORY.setdefault(email, [])
    if action == "deleted":
        hist[:] = [h for h in hist if h["memory_id"] != entry["memory_id"]]
    hist.insert(0, entry)
    del hist[40:]


def memory_history(db: Any, email: str, limit: int = 12) -> List[Dict[str, Any]]:
    if db is not None:
        try:
            rows = db.table("ops_memory_history").select("*").eq("user_email", email).order("at", desc=True).limit(limit).execute().data or []
            return [{k: r.get(k) for k in ("action", "memory_id", "title", "value_text", "at")} for r in rows]
        except Exception as exc:
            if not _table_missing(exc):
                raise DurablePersistenceError(f"Durable read failed for ops_memory_history: {exc}") from exc
    return list(_MEM_MEMORY_HISTORY.get(email, []))[:limit]


_MEM_USAGE_SLOTS: Dict[str, List[float]] = {}


def take_usage_slots(db: Any, limits: List[tuple], window_s: int = 3600) -> bool:
    """Take one slot in every (key, cap) bucket, or none when any of them is full.

    The slot is written before it is counted, so of two requests that arrive together at least one sees both:
    a ceiling can be reached a little early, never passed."""
    now = datetime.now(timezone.utc)
    if db is not None:
        since = (now - timedelta(seconds=window_s)).isoformat()
        rows = [{"id": f"us-{secrets.token_hex(10)}", "bucket": hashlib.sha256(key.encode()).hexdigest()[:32], "used_at": now.isoformat()} for key, _ in limits]
        try:
            slots = db.table("ops_usage_slots")
            for row in rows:
                slots.insert(row).execute()
            full = False
            for row, (_, cap) in zip(rows, limits):
                used = db.table("ops_usage_slots").select("id").eq("bucket", row["bucket"]).gte("used_at", since).limit(cap + 1).execute().data or []
                full = full or len(used) > cap
            if full:  # a refused request does not use up the ceiling
                for row in rows:
                    db.table("ops_usage_slots").delete().eq("id", row["id"]).execute()
            elif secrets.randbelow(50) == 0:
                db.table("ops_usage_slots").delete().lt("used_at", (now - timedelta(days=1)).isoformat()).execute()
            return not full
        except Exception as exc:  # the database is away: this process still keeps its own count
            logger.warning("Usage slots fall back to process memory: %s", type(exc).__name__)
    t = now.timestamp()
    if len(_MEM_USAGE_SLOTS) > 5000:
        for key in [k for k, v in _MEM_USAGE_SLOTS.items() if not v or t - v[-1] >= window_s]:
            _MEM_USAGE_SLOTS.pop(key, None)
    recent = {key: [x for x in _MEM_USAGE_SLOTS.get(key, []) if t - x < window_s] for key, _ in limits}
    if any(len(recent[key]) >= cap for key, cap in limits):
        return False
    for key, _ in limits:
        _MEM_USAGE_SLOTS[key] = recent[key] + [t]
    return True


_REMINDER_LABELS = {
    "none": ("Hatırlatıcı", "Reminder", "Erinnerung"),
    "daily": ("Günlük hatırlatıcı", "Daily reminder", "Tägliche Erinnerung"),
    "weekly": ("Haftalık hatırlatıcı", "Weekly reminder", "Wöchentliche Erinnerung"),
    "monthly": ("Aylık hatırlatıcı", "Monthly reminder", "Monatliche Erinnerung"),
}
# What a record does today, no more: nothing in here changes a calculation by itself.
_MEMORY_BENEFITS = {
    "financial_targets": ("Kâr sınırın karar verirken elinin altında olur. Hesapları kendiliğinden değiştirmez.", "Keeps your profit limit at hand when you decide. It changes no calculation by itself.", "Hält Ihre Gewinngrenze bei Entscheidungen bereit. Berechnungen ändert sie nicht von selbst."),
    "supplier_lead_times": ("Teslim süreni not olarak saklar. Sipariş önerileri Stok ekranındaki tedarikçi listeni kullanır.", "Keeps your lead time as a note. Order advice uses the supplier list on the Stock screen.", "Merkt sich Ihre Lieferzeit. Bestellvorschläge nutzen die Lieferantenliste unter Bestand."),
    "verified_outcomes": ("Ölçülmüş sonuçları saklar, sonraki kararında bakabilirsin.", "Keeps measured results for your next decision.", "Bewahrt gemessene Ergebnisse für die nächste Entscheidung."),
    "decision_history": ("Geçmiş kararlarını tarihiyle bir arada tutar.", "Keeps your past decisions together with their dates.", "Hält frühere Entscheidungen mit Datum zusammen."),
}
_MEMORY_BENEFIT_DEFAULT = ("İşletmenle ilgili bilgiyi tek yerde, tarihiyle saklar.", "Keeps what matters about your business in one place, with its date.", "Bewahrt Wichtiges über Ihr Geschäft an einem Ort, mit Datum.")
# Where an approved record is shown.
_MEMORY_SURFACES = (("OPS'a Sor yanıtının kaynakları", "Sources of an Ask OPS answer", "Quellen einer Ask-OPS-Antwort"), ("İşletme Günlüğü", "Business Journal", "Business Journal"))
_MEMORY_SOURCES = {
    "merchant_provided": ("Bunu sen söyledin", "You told OPS", "Von Ihnen mitgeteilt"),
    "observed": ("Verinde görüldü", "Seen in your data", "In Ihren Daten gesehen"),
    "inferred": ("OPS verinden çıkardı", "OPS worked this out from your data", "Von OPS aus Ihren Daten abgeleitet"),
}


def _decorate_memory_record(row: Dict[str, Any], lang: str = "tr") -> Dict[str, Any]:
    tags = _parse_tags(row.get("tags"))
    prov = row.get("provenance") or "merchant_provided"
    default_status = "pending_review" if ("auto_learned" in tags and prov in ("observed", "inferred")) else "approved"
    approval_status = _tag_get(tags, "status", default_status)
    cat = str(row.get("category") or "business_profile")
    return {
        **row,
        "tags": tags,
        "fact_key": _tag_get(tags, "fact_key", ""),
        "approval_status": approval_status,
        "source_label": _tag_get(tags, "source", "auto" if "auto_learned" in tags else "manual"),
        "source_friendly": _lang_pick(lang, *_MEMORY_SOURCES.get(prov, _MEMORY_SOURCES["inferred"])),
        "benefit_summary": _lang_pick(lang, *_MEMORY_BENEFITS.get(cat, _MEMORY_BENEFIT_DEFAULT)),
        "affects_recommendations": [_lang_pick(lang, *where) for where in _MEMORY_SURFACES],
        "auto_learned": "auto_learned" in tags,
    }


def is_auto_learn_enabled(db: Any, email: str, *, raw_mem: Optional[List[Dict[str, Any]]] = None) -> bool:
    # The stored row decides. A per-process cache would let another worker keep learning after an opt-out.
    if db is None and email in _MEM_AUTO_LEARN:
        return bool(_MEM_AUTO_LEARN[email])
    rows = raw_mem if raw_mem is not None else (_safe_db_select(db, "ops_business_memory", email) if db is not None else _MEM_MEMORY.get(email, []))
    for r in (rows or []):
        tags = _parse_tags(r.get("tags"))
        if "sys:auto_learn" in tags:
            return str(r.get("value_text") or "").strip().lower() != "disabled"
    return True


def set_auto_learn_enabled(db: Any, email: str, enabled: bool) -> Dict[str, Any]:
    pref_id = _tenant_id(email, "mem-pref-autolearn")
    rows = _safe_db_select(db, "ops_business_memory", email) if db is not None else list(_MEM_MEMORY.get(email, []))
    for r in (rows or []):
        if "sys:auto_learn" in _parse_tags(r.get("tags")):
            pref_id = r["id"]
            break
    item = {
        "id": pref_id,
        "user_email": email,
        "category": "communication_preferences",
        "title": "OPS Living Memory Auto-Learn",
        "value_text": "enabled" if enabled else "disabled",
        "provenance": "merchant_provided",
        "confidence": "high",
        "tags": ["sys:auto_learn", "status:system"],
        "updated_at": _now_iso(),
    }
    if db is not None:
        _safe_db_upsert(db, "ops_business_memory", item)
    _MEM_AUTO_LEARN[email] = bool(enabled)
    mem_list = _MEM_MEMORY.setdefault(email, [])
    mem_list[:] = [m for m in mem_list if m.get("id") != pref_id]
    mem_list.insert(0, item)
    _record_memory_change(db, email, "auto_learn_on" if enabled else "auto_learn_off", item)
    return {"auto_learn_enabled": bool(enabled), "updated_at": item["updated_at"]}


MARGIN_REVIEW_POINTS = 5.0  # a change of this many points is a new statement the merchant has not seen


def margin_evidence(live_profit: Dict[str, Any]) -> Dict[str, Any]:
    """What the contribution margin rests on. `basis`: "measured", "estimated" or "unknown" when the statement does not say."""
    pnl = live_profit.get("pnl") or {}
    if "cogs_estimated" not in pnl:
        return {"basis": "unknown", "confidence": "low" if live_profit.get("estimated_sku_count") else "medium", "parts": []}
    checks = (("costs", pnl.get("cogs_estimated")), ("restock", pnl.get("restock_unknown_orders")), ("shipping", (pnl.get("shipping_assumed") or 0) + (pnl.get("shipping_unknown_orders") or 0)), ("fees", pnl.get("fees_assumed")))
    parts = [key for key, amount in checks if float(amount or 0) > 0]
    return {"basis": "estimated" if parts else "measured", "confidence": "low" if {"costs", "restock"} & set(parts) else "medium" if parts else "high", "parts": parts}


_MARGIN_PARTS = {
    "costs": ("ürün maliyeti", "product costs", "Warenkosten"),
    "restock": ("iade edilen ürünlerin stoğa dönüşü", "whether refunded goods came back", "der Rücklauf erstatteter Ware"),
    "shipping": ("kargo maliyeti", "shipping costs", "Versandkosten"),
    "fees": ("ödeme komisyonu", "payment fees", "Zahlungsgebühren"),
}


def _needs_new_review(tags: List[str], cand: Dict[str, Any], same_text: bool) -> bool:
    """An approval holds for what the merchant saw. Small moves keep it; another basis or a clear change asks again."""
    basis, seen = _tag_get(tags, "basis", ""), _tag_get(tags, "measure", "")
    if not basis:
        return "measure" in cand or not same_text  # stored before OPS kept what an approval was based on
    if basis != cand.get("basis", ""):
        return True
    if "measure" not in cand:
        return not same_text
    try:
        return abs(float(cand["measure"]) - float(seen)) >= MARGIN_REVIEW_POINTS
    except ValueError:
        return True


def sync_living_memory_from_context(
    db: Any,
    email: str,
    *,
    raw_mem: Optional[List[Dict[str, Any]]] = None,
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
    actions: Optional[List[Dict[str, Any]]] = None,
    lang: str = "tr",
) -> List[Dict[str, Any]]:
    """Derive safe, deduplicated, PII-free observations when auto_learn is enabled."""
    rows = list(raw_mem if raw_mem is not None else (_MEM_MEMORY.get(email) or []))
    if not is_auto_learn_enabled(db, email, raw_mem=rows):
        return rows

    by_fact: Dict[str, Dict[str, Any]] = {}
    for r in rows:
        dec = _decorate_memory_record(r)
        if dec["fact_key"]:
            by_fact[dec["fact_key"]] = dec

    candidates: List[Dict[str, str]] = []
    lp = live_profit or {}
    pnl = lp.get("pnl") or {}
    if lp.get("connected") and pnl.get("net_sales") is not None:
        cur = str(lp.get("currency") or "TRY")
        margin = pnl.get("net_margin_pct")
        sales = float(pnl.get("net_sales") or 0)
        if sales > 0 and margin is not None:
            proof = margin_evidence(lp)
            sure = proof["basis"] == "measured"
            why = [_lang_pick(lang, *_MARGIN_PARTS[p]) for p in proof["parts"]]
            candidates.append({
                "confidence": proof["confidence"],
                "basis": f"{proof['basis']}-{cur}",
                "measure": round(float(margin), 1),
                "fact_key": "obs_store_margin_baseline",
                "category": "financial_targets",
                "provenance": "observed",
                "source": "live_store",
                "title": _lang_pick(lang, "Mağaza katkı marjı", "Store contribution margin", "Deckungsbeitragsmarge des Shops") if sure
                else _lang_pick(lang, "Tahmini katkı marjı", "Estimated contribution margin", "Geschätzte Deckungsbeitragsmarge"),
                "value_text": _lang_pick(
                    lang,
                    f"Bağlı mağazada katkı marjı %{fmt_num(margin, lang, 1)} ({fmt_sum(sales, lang)} {cur} ciro üzerinden).",
                    f"Connected store contribution margin is {fmt_num(margin, lang, 1)}% across {fmt_sum(sales, lang)} {cur}.",
                    f"Beobachtete Deckungsbeitragsmarge liegt bei {fmt_num(margin, lang, 1)}% über {fmt_sum(sales, lang)} {cur}.",
                ) + (" " + _lang_pick(lang, f"Kesin değil, tahmin içeren kısım: {', '.join(why)}.", f"Not final, it contains estimates for: {', '.join(why)}.", f"Nicht endgültig, geschätzt sind: {', '.join(why)}.") if why else ""),
            })

    tx = tax_summary or {}
    tx_prof = tx.get("profile") or {}
    tx_calc = tx.get("calculations") or {}
    if tx_prof and tx_calc and float(tx_calc.get("estimated_tax_due") or 0) > 0 and tx_calc.get("reserve_progress_pct") is not None:
        juris = str(tx_prof.get("country") or "TR")
        res_pct = tx_calc.get("reserve_progress_pct")
        candidates.append({
            "fact_key": "obs_tax_reserve_posture",
            "basis": juris,
            "measure": round(float(res_pct), 1),
            "category": "operational_constraints",
            "provenance": "inferred",
            "source": "tax_vault",
            "title": _lang_pick(lang, "Vergi bölgesi ve kasa karşılama durumu", "Tax jurisdiction & reserve posture", "Steuerregion & Rücklagenstatus"),
            "value_text": _lang_pick(
                lang,
                f"Seçili bölge {juris}; vergi kasası karşılama oranı %{fmt_num(res_pct, lang, 0)}.",
                f"Jurisdiction {juris}; Tax Vault reserve covers {fmt_num(res_pct, lang, 0)}% of target.",
                f"Steuerregion {juris}; Rücklage deckt {fmt_num(res_pct, lang, 0)}%.",
            ),
        })

    for act in (actions or [])[:5]:
        # Only a clear change that OPS measured itself is an outcome worth remembering.
        measured = act.get("measurement") or _metrics_entry(act, "measurement") or {}
        if act.get("status") == "Verified" and measured.get("effect") and measured.get("result") in ("improved", "declined"):
            aid = str(act.get("id") or "")
            if aid:
                candidates.append({
                    "fact_key": f"obs_verified_action_{aid}",
                    "category": "verified_outcomes",
                    "provenance": "observed",
                    "source": "action_center",
                    "title": str(act.get("title") or "Verified Outcome")[:120],
                    "value_text": str(measured.get("text") or "")[:500],
                })

    for cand in candidates:
        fk = cand["fact_key"]
        if contains_pii_or_secret(cand["title"]) or contains_pii_or_secret(cand["value_text"]):
            continue
        existing = by_fact.get(fk)
        if existing:
            if existing["approval_status"] == "rejected" or existing.get("provenance") == "merchant_provided":
                continue  # the owner said no, or wrote the correct value: data never overrules that
            same_text = existing.get("value_text") == cand["value_text"]
            confidence = cand.get("confidence") or ("medium" if cand["provenance"] == "inferred" else "high")
            if existing["approval_status"] == "approved":
                if not _needs_new_review(existing["tags"], cand, same_text):
                    continue  # the approved wording stays as the merchant saw it
            elif same_text and existing.get("confidence") == confidence:
                continue
            tags = _tag_set(list(existing["tags"]), "status", "pending_review")
            tags = _tag_set(tags, "source", cand["source"])
            for key in ("basis", "measure"):
                if key in cand:
                    tags = _tag_set(tags, key, str(cand[key]))
            updated = {
                **{k: v for k, v in existing.items() if k not in ("fact_key", "approval_status", "source_label", "auto_learned")},
                "title": cand["title"],
                "value_text": cand["value_text"],
                "confidence": confidence,
                "tags": tags,
                "updated_at": _now_iso(),
            }
            if db is not None:
                _safe_db_upsert(db, "ops_business_memory", updated)
            rows = [updated if r.get("id") == updated["id"] else r for r in rows]
            _record_memory_change(db, email, "updated_from_data", updated)
        else:
            new_row = {
                "id": f"mem-auto-{secrets.token_hex(5)}",
                "user_email": email,
                "category": cand["category"],
                "title": cand["title"],
                "value_text": cand["value_text"],
                "provenance": cand["provenance"],
                "confidence": cand.get("confidence") or ("medium" if cand["provenance"] == "inferred" else "high"),
                "tags": ["auto_learned", f"fact_key:{fk}", f"source:{cand['source']}", "status:pending_review", *(f"{key}:{cand[key]}" for key in ("basis", "measure") if key in cand)],
                "updated_at": _now_iso(),
            }
            if db is not None:
                _safe_db_upsert(db, "ops_business_memory", new_row)
            rows.insert(0, new_row)
            _record_memory_change(db, email, "learned_suggestion", new_row)

    _MEM_MEMORY[email] = rows
    return rows


def build_living_memory_overview(email: str, raw_mem: List[Dict[str, Any]], auto_learn_on: bool, lang: str = "tr", *, db: Any = None) -> Dict[str, Any]:
    visible: List[Dict[str, Any]] = []
    for r in raw_mem:
        tags = _parse_tags(r.get("tags"))
        if "sys:auto_learn" in tags:
            continue
        dec = _decorate_memory_record(r, lang)
        if dec["approval_status"] == "rejected":
            continue
        visible.append(dec)
    pending = [m for m in visible if m["approval_status"] == "pending_review"]
    approved = [m for m in visible if m["approval_status"] == "approved"]
    impact_changes = [
        {
            "rule": m.get("title"),
            "next_adjustment": ", ".join(m["affects_recommendations"]),
        }
        for m in approved[:6]
    ]
    return {
        "auto_learn_enabled": bool(auto_learn_on),
        "visible_records": visible,
        "pending_suggestions": pending,
        "learned_facts": approved,
        "impact_changes": impact_changes,
        "approved_count": len(approved),
        "pending_count": len(pending),
        "shared_count": sum(1 for m in visible if m.get("provenance") == "merchant_provided"),
        "observed_count": sum(1 for m in visible if m.get("provenance") in ("observed", "inferred")),
        "recent_changes": memory_history(db, email),
    }


def upsert_coo_memory(email: str, category: str, title: str, value_text: str, provenance: str = "merchant_provided", *, db: Any = None, fact_key: str = "") -> Dict[str, Any]:
    if contains_pii_or_secret(title) or contains_pii_or_secret(value_text):
        raise ValueError("Müşteri kişisel verisi, e-posta veya gizli anahtar hafızaya kaydedilemez.")
    rows_existing = _safe_db_select(db, "ops_business_memory", email) if db is not None else _MEM_MEMORY.get(email, [])
    clean_title = (title or "").strip()[:120]
    clean_val = (value_text or "").strip()[:1000]
    clean_cat = (category or "business_profile").strip()[:48]
    # Deduplicate by normalized title+category or fact_key
    match_row = None
    for r in (rows_existing or []):
        if "sys:auto_learn" in _parse_tags(r.get("tags")):
            continue
        if (fact_key and _tag_get(_parse_tags(r.get("tags")), "fact_key") == fact_key) or (
            str(r.get("title") or "").strip().lower() == clean_title.lower() and r.get("category") == clean_cat
        ):
            match_row = r
            break

    prov = provenance if provenance in ("merchant_provided", "observed", "inferred") else "merchant_provided"
    tags = _tag_set(_parse_tags(match_row.get("tags")) if match_row else [], "status", "approved")
    tags = _tag_set(tags, "source", "manual" if prov == "merchant_provided" else "sync")
    if fact_key:
        tags = _tag_set(tags, "fact_key", fact_key)
    item = {
        "id": match_row["id"] if match_row else f"mem-{secrets.token_hex(6)}",
        "user_email": email,
        "category": clean_cat,
        "title": clean_title,
        "value_text": clean_val,
        "provenance": prov,
        "confidence": "high" if prov == "merchant_provided" else "medium",
        "tags": tags,
        "updated_at": _now_iso(),
    }
    if db is not None:
        _safe_db_upsert(db, "ops_business_memory", item)
    rows = _MEM_MEMORY.setdefault(email, [])
    rows[:] = [r for r in rows if r.get("id") != item["id"]]
    rows.insert(0, item)
    _record_memory_change(db, email, "updated" if match_row else "saved", item)
    return _decorate_memory_record(item)


def decide_coo_memory(email: str, memory_id: str, decision: str, *, title: str = "", value_text: str = "", db: Any = None) -> Dict[str, Any]:
    dec = (decision or "").strip().lower()
    if dec not in ("approve", "reject", "edit"):
        raise ValueError("Unsupported memory decision.")
    if (title and contains_pii_or_secret(title)) or (value_text and contains_pii_or_secret(value_text)):
        raise ValueError("Müşteri kişisel verisi veya gizli anahtar hafızaya kaydedilemez.")
    rows = _safe_db_select(db, "ops_business_memory", email) if db is not None else list(_MEM_MEMORY.get(email, []))
    target = next((r for r in (rows or []) if r.get("id") == memory_id and r.get("user_email", email) == email), None)
    if not target:
        raise KeyError("Memory record not found")
    tags = _parse_tags(target.get("tags"))
    new_status = "rejected" if dec == "reject" else "approved"
    tags = _tag_set(tags, "status", new_status)
    updated = {
        "id": target["id"],
        "user_email": email,
        "category": target.get("category") or "business_profile",
        "title": (title or target.get("title") or "")[:120],
        "value_text": (value_text or target.get("value_text") or "")[:1000],
        "provenance": "merchant_provided" if dec == "edit" else (target.get("provenance") or "observed"),
        # Approving says "use this", not "the figure is exact"; only the merchant's own words are taken as they are.
        "confidence": "high" if dec == "edit" else (target.get("confidence") or "medium"),
        "tags": tags,
        "updated_at": _now_iso(),
    }
    if db is not None:
        _safe_db_upsert(db, "ops_business_memory", updated)
    mem_list = _MEM_MEMORY.setdefault(email, [])
    mem_list[:] = [updated if r.get("id") == memory_id else r for r in mem_list]
    _record_memory_change(db, email, dec, updated)
    return _decorate_memory_record(updated)


def delete_coo_memory(email: str, memory_id: str, *, db: Any = None) -> None:
    rows = _safe_db_select(db, "ops_business_memory", email) if db is not None else list(_MEM_MEMORY.get(email, []))
    old = next((r for r in rows or [] if r.get("id") == memory_id and r.get("user_email", email) == email), None)
    tags = _parse_tags((old or {}).get("tags"))
    if old and "auto_learned" in tags and _tag_get(tags, "fact_key", ""):
        # Only the marker "do not learn this again" stays; what was learned is erased.
        kept = {**{k: old.get(k) for k in ("id", "category", "provenance", "confidence")}, "user_email": email, "title": "Removed record", "value_text": "",
                "tags": _tag_set(tags, "status", "rejected"), "updated_at": _now_iso()}
        if db is not None:
            _safe_db_upsert(db, "ops_business_memory", kept)
        _MEM_MEMORY[email] = [kept if m.get("id") == memory_id else m for m in _MEM_MEMORY.get(email, [])]
    else:
        if db is not None:
            _safe_db_delete(db, "ops_business_memory", email, memory_id)
        if email in _MEM_MEMORY:
            _MEM_MEMORY[email] = [m for m in _MEM_MEMORY[email] if m.get("id") != memory_id]
    _record_memory_change(db, email, "deleted", {"id": memory_id, "title": "Removed record", "value_text": ""})


def update_momentum_goal(email: str, goal_id: Optional[str], title: str = "", status: str = "active", evidence_type: str = "self_reported", *, measurement_source: str = "manual", db: Any = None) -> Dict[str, Any]:
    """Goals are free text, so OPS cannot measure them: everything a merchant sends is self-reported.
    Only the server marks a goal "observed" (see the store-connection goal in get_coo_v2_state)."""
    if evidence_type == "verified":
        raise ValueError("Hedefler elle doğrulanmış işaretlenemez; doğrulama yalnızca OPS'in ölçtüğü veriden gelir.")
    rows_db = _safe_db_select(db, "ops_momentum_goals", email)
    rows = list(rows_db) if rows_db is not None else _MEM_GOALS.setdefault(email, [])
    idx = next((i for i, g in enumerate(rows) if g["id"] == goal_id), None) if goal_id else None
    if goal_id and idx is None and not title:
        raise KeyError("Goal not found")
    if idx is not None:
        g = dict(rows[idx])
        if status in ("active", "completed", "archived") and status != g.get("status"):
            g["status"] = status
            g["evidence_type"] = "self_reported"
            g["measurement_source"] = "manual"
        if title:
            g["title"] = title[:160]
        g["user_email"] = email
        g["updated_at"] = _now_iso()
        _safe_db_upsert(db, "ops_momentum_goals", g)
        rows[idx] = g
        _MEM_GOALS[email] = rows
        return g
    item = {
        "id": f"mom-{secrets.token_hex(8)}",
        "user_email": email,
        "title": (title or "Yeni operasyon hedefi")[:160],
        "status": status if status in ("active", "completed") else "active",
        "evidence_type": "self_reported",
        "measurement_source": "manual",
        "updated_at": _now_iso(),
    }
    _safe_db_upsert(db, "ops_momentum_goals", item)
    rows.append(item)
    _MEM_GOALS[email] = rows
    return item


# ─────────────────────────────────────────────
# FOUNDER OPS HQ V2 EXTENDED SNAPSHOT
# ─────────────────────────────────────────────

DEFAULT_HQ_TASKS: List[Dict[str, Any]] = [
    {"task_id": "P0-1", "priority": "P0", "requirement": "OPS Trust Layer: Canonical metric provenance & missing-vs-zero semantics", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-trust-layer.js", "main.py", "data_layer.py", "profit_digest.py"]},
    {"task_id": "P0-2", "priority": "P0", "requirement": "Tax Vault: Never show 100% when reserve=0 or due=0; fix US LLC calendar & FX prefill", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["main.py", "ads-tax.js", "analytics_ie_engine.py"]},
    {"task_id": "P0-3", "priority": "P0", "requirement": "Connection Health: Reflect expired Shopify read_customers / needs_reauth accurately (<100%)", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["main.py", "data_layer.py", "account-connect.js"]},
    {"task_id": "P0-4", "priority": "P0", "requirement": "Durable account-level persistence for ledger, conversations, timeline, memory & actions", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["main.py", "ops_hq_v2.py", "migrations/001_v2_trust_ledger_and_ops_hq.sql", "migrations/002_ops_experience_2_0.sql"]},
    {"task_id": "EXP-200", "priority": "P0", "requirement": "OPS Experience 2.0: Complete AI-first Business Operating Platform transformation (7-item nav, progressive disclosure, #FAF7F2/#141310/#C9963A design system)", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["design-system.css", "ops-exp2.js", "app.html", "ops_hq_v2.py", "analytics_ie_engine.py", "main.py"]},
    {"task_id": "UX-201", "priority": "P0", "requirement": "Overview: Editorial hero, Ask OPS bar, 3 quick prompts, Daily Brief summary, 4 key metrics, Next Best Actions & Momentum", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "ops_hq_v2.py"]},
    {"task_id": "UX-202", "priority": "P0", "requirement": "Daily Brief: Executive summary, period changes, urgent alerts, priorities & real verified schedule", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "ops_hq_v2.py"]},
    {"task_id": "UX-203", "priority": "P0", "requirement": "Ask OPS: Conversational history, deterministic inline metrics, findings, top 3 actions, data sources & follow-up chips", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "ops_hq_v2.py", "main.py"]},
    {"task_id": "UX-204", "priority": "P0", "requirement": "Action Center: Normalized priority formula (0.35*I + 0.25*U + 0.25*C + 0.15*E), lifecycle statuses & filters", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "ops_hq_v2.py"]},
    {"task_id": "UX-205", "priority": "P0", "requirement": "Action Detail: Evidence, importance, outcome measurement plan, dismissal reason & completion vs verification separation", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "ops_hq_v2.py"]},
    {"task_id": "UX-206", "priority": "P0", "requirement": "OPS Momentum: Weekly goal progress, verified milestones & trend chart without fake streaks or confetti", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "ops_hq_v2.py"]},
    {"task_id": "UX-207", "priority": "P1", "requirement": "Growth Timeline: Historical decisions, milestones, before/after metrics & OPS growth narrative", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "ops_hq_v2.py"]},
    {"task_id": "UX-208", "priority": "P0", "requirement": "Business Memory: Tenant-isolated knowledge records with provenance, confidence, export & deletion", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "ops_hq_v2.py"]},
    {"task_id": "UX-209", "priority": "P1", "requirement": "Financial Intelligence: Revenue, ledger/expenses, margins & OPS deterministic interpretation", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "analytics_ie_engine.py"]},
    {"task_id": "UX-210", "priority": "P1", "requirement": "Product Intelligence: SKU-level unit economics, COGS entry & ABC Product Priorities", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "analytics_ie_engine.py"]},
    {"task_id": "UX-211", "priority": "P1", "requirement": "Inventory Intelligence: Safety Stock (Inventory Protection), Smart Restock (ROP) & Smart Order Quantity (EOQ)", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "analytics_ie_engine.py"]},
    {"task_id": "UX-212", "priority": "P1", "requirement": "Customer Intelligence: Descriptive RFM Customer Loyalty, cohorts & Protected Data restriction state", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "analytics_ie_engine.py"]},
    {"task_id": "UX-213", "priority": "P1", "requirement": "Marketing Intelligence: Multi-channel ad spend & ROAS towers without clutter", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "analytics_ie_engine.py"]},
    {"task_id": "UX-214", "priority": "P1", "requirement": "Market Intelligence: Sector benchmarks (k-anonymity) & Pricing Opportunities caveats", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "analytics_ie_engine.py"]},
    {"task_id": "UX-215", "priority": "P1", "requirement": "Sales Forecasting: Walk-forward backtest MAE/RMSE/WAPE & insufficient-history protection", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "analytics_ie_engine.py"]},
    {"task_id": "UX-216", "priority": "P1", "requirement": "Scenario Simulator: Interactive price/discount/COGS What-if & Break-even threshold calculator", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "analytics_ie_engine.py"]},
    {"task_id": "UX-217", "priority": "P0", "requirement": "Tax and Cash Planning: Geometric Tax Vault reserve bar, jurisdiction, tax year & caveats", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "analytics_ie_engine.py"]},
    {"task_id": "UX-218", "priority": "P1", "requirement": "Reports: Executive PDF, Excel & CSV exports localized in TR/EN/DE", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "report.js"]},
    {"task_id": "UX-219", "priority": "P0", "requirement": "Store Connections: Shopify-first connection health, reauth recovery & secondary marketplace connectors", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "account-connect.js"]},
    {"task_id": "UX-220", "priority": "P0", "requirement": "Onboarding: 6-step guided first-value flow collapsible once completed", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-exp2.js", "ops_hq_v2.py"]},
    # ── OPS Business Mind (Independent Core Product Strategy Track — Does not block Experience 2.2) ──
    {"task_id": "BM-001", "strategy_track": "OPS Business Mind", "phase": "Phase 0-1", "priority": "P0", "requirement": "Unified Shared Business Context & Business Memory Hub linking all modules as single personalization/assumption source", "implementation_status": "Planned", "review_status": "Planned", "founder_approval_status": "Pending", "modified_files": []},
    {"task_id": "BM-002", "strategy_track": "OPS Business Mind", "phase": "Phase 2", "priority": "P1", "requirement": "OPS Business Mind Map: 7-domain living mind map (Finans, Ürünler, Müşteriler, Pazarlama, Operasyon, Gelecek, Ekonomi) extending visual-3d.js stage without removing existing modes", "implementation_status": "Planned", "review_status": "Planned", "founder_approval_status": "Pending", "modified_files": []},
    {"task_id": "BM-003", "strategy_track": "OPS Business Mind", "phase": "Phase 3", "priority": "P1", "requirement": "Macro & Operating Scenario Engine: inflation, FX rate, ad budget, unit cost, volume & price multi-variable sensitivity", "implementation_status": "Planned", "review_status": "Planned", "founder_approval_status": "Pending", "modified_files": []},
    {"task_id": "BM-004", "strategy_track": "OPS Business Mind", "phase": "Phase 4", "priority": "P1", "requirement": "Multi-Horizon Projections (Month-End, Quarter-End, Year-End) with Optimistic/Base/Pessimistic bands, explicit assumptions, confidence intervals & source provenance", "implementation_status": "Planned", "review_status": "Planned", "founder_approval_status": "Pending", "modified_files": []},
    {"task_id": "BM-005", "strategy_track": "OPS Business Mind", "phase": "Phase 5", "priority": "P1", "requirement": "Continuous Forecast-vs-Actual Calibration loop feeding accuracy telemetry back into Business Memory and OPS HQ", "implementation_status": "Planned", "review_status": "Planned", "founder_approval_status": "Pending", "modified_files": []},
    {"task_id": "BM-006", "strategy_track": "OPS Business Mind", "phase": "Phase 5", "priority": "P1", "requirement": "Full-Context AI Decision Partner (Ask OPS, Daily Brief, Action Center, .opsbot) + core product messaging (Your business. Your decisions. Your future. All in sight.)", "implementation_status": "Planned", "review_status": "Planned", "founder_approval_status": "Pending", "modified_files": []},
    {"task_id": "BM-007", "strategy_track": "OPS Business Mind", "phase": "Cross-Phase", "priority": "P0", "requirement": "Non-regression, legacy preservation, tenant isolation & no-fabricated-forecast acceptance test suite for all Business Mind phases", "implementation_status": "Planned", "review_status": "Planned", "founder_approval_status": "Pending", "modified_files": []},
    # ── Experience 2.3 Extended Capabilities (3D Fix, OPS Quick Note, OPS Business Journal) ──
    {"task_id": "EXP23-3D", "strategy_track": "Experience 2.3", "phase": "Bölüm 9", "priority": "P0", "requirement": "3D Business Stage Z-index/transform/pointer-events overlap fix, keyboard/touch/reduced-motion & close/reset controls across all 5 visual modes", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["visual-3d.js"]},
    {"task_id": "EXP23-QN", "strategy_track": "Experience 2.3", "phase": "Bölüm 10", "priority": "P1", "requirement": "OPS Quick Note hot-corner & mobile drawer with draft autosave, target_date separation (past/future), reminders, pinning, search & non-overlap with OPS Assistant", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["quick-note.js", "design-system.css", "ops-exp2.js", "main.py", "ops_hq_v2.py"]},
    {"task_id": "EXP23-BJ", "strategy_track": "Experience 2.3", "phase": "Bölüm 11-12", "priority": "P0", "requirement": "OPS Business Journal (daily/weekly/monthly calendar with gold note dots, recurring reminders in Daily Brief, decision-vs-outcome comparison, opt-in AI context & durable tenant-isolated Postgres/SQLite storage)", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["migrations/005_ops_journal_and_quick_notes.sql", "quick-note.js", "ops-exp2.js", "ops_hq_v2.py", "main.py"]},
    # ── Experience 2.4 Intelligent Workspace (#15, #18, #19, #20, Mobile Sync, CI) ──
    {"task_id": "EXP24-DEMO", "strategy_track": "Experience 2.4", "phase": "#20 Live Demo", "priority": "P0", "requirement": "12-month isolated synthetic Shopify demo workspace powered by real deterministic engines, switchable from homepage & workspace with reset", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops_demo.py", "main.py", "index.html", "auth-gate.js", "ops-exp2.js"]},
    {"task_id": "EXP24-MEM", "strategy_track": "Experience 2.4", "phase": "#18 Living Memory", "priority": "P0", "requirement": "Automatic Living Business Memory answering what OPS learned, how it helps, and what changes next without jargon + Automated Weekly Progress Report", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops_hq_v2.py", "ops-exp2.js"]},
    {"task_id": "EXP24-UI", "strategy_track": "Experience 2.4", "phase": "#15 Visual UX", "priority": "P1", "requirement": "3D alignment & height balance, slim Quick Note, natural OPS Assistant phrasing, Action Center button workflow, 4-group Insights explorer & deduplicated pins", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["visual-3d.js", "quick-note.js", "widget.js", "ops-exp2.js", "design-system.css"]},
    {"task_id": "EXP24-SYNC", "strategy_track": "Experience 2.4", "phase": "Mobile PWA Sync", "priority": "P0", "requirement": "SW cache alignment (ops-pwa-v6-exp24), cross-device preference/pins/journal sync, session-isolated cache cleanup & visualViewport keyboard handling", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["sw.js", "app.html", "ops_hq_v2.py", "main.py", "ops-exp2.js", "quick-note.js"]},
    {"task_id": "EXP24-CIRCLE", "strategy_track": "Experience 2.4", "phase": "#19 Circle 2.0", "priority": "P1", "requirement": "Independent founder community with Feed/Following/Explore/Sectors/Profiles/Weekly Challenges, opt-in competition, default hidden financials & demo-only samples", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["migrations/006_ops_circle_social_and_sync.sql", "ops_hq_v2.py", "main.py", "co-build.js", "ops-exp2.js"]},
    {"task_id": "EXP24-CI", "strategy_track": "Experience 2.4", "phase": "CI & Auth", "priority": "P0", "requirement": "Include all test suites and CI test-only JWT_SECRET without relaxing production JWT validation", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": [".github/workflows/ops-qa.yml", "test_experience_2_4.py"]},
]

OPS_BUSINESS_MIND_STRATEGY: Dict[str, Any] = {
    "strategy_id": "STRAT-BM-001",
    "name": "OPS Business Mind — Core Product Vision",
    "status": "Planned (Independent from Experience 2.2)",
    "tagline": "Your business. Your decisions. Your future. All in sight.",
    "philosophy": "Understand. Act. Grow.",
    "plan_doc": "docs/OPS_BUSINESS_MIND_PLAN.md",
    "domains": ["Finans", "Ürünler", "Müşteriler", "Pazarlama", "Operasyon", "Gelecek", "Ekonomi"],
    "phases": [
        {"phase": "Phase 1", "tasks": ["BM-001"], "focus": "Unified Business Context & Memory Center"},
        {"phase": "Phase 2", "tasks": ["BM-002"], "focus": "7-Node Interactive OPS Business Mind Map"},
        {"phase": "Phase 3", "tasks": ["BM-003"], "focus": "Inflation, FX, Cost, Budget, Volume & Price Scenario Engine"},
        {"phase": "Phase 4", "tasks": ["BM-004"], "focus": "EOM / EOQ / EOY Projections & Optimistic/Base/Pessimistic Bands"},
        {"phase": "Phase 5", "tasks": ["BM-005", "BM-006", "BM-007"], "focus": "Forecast Accuracy Calibration, Full-Context AI COO & Regression Gates"},
    ],
}

DEFAULT_RISKS: List[Dict[str, Any]] = [
    {"id": "R-001", "category": "Compliance", "description": "Shopify App Store başvurusu 2 Ocak 2027'ye kadar durduruldu; yeni başvuru doğrulanmış eşitleme ve dürüst boş ekranlar istiyor", "probability": 3, "impact": 5},
    {"id": "R-002", "category": "Security", "description": "Bir müşterinin verisinin başka bir müşteriye görünmesi", "probability": 1, "impact": 5},
    {"id": "R-003", "category": "Competition", "description": "Shopify'ın kendi yardımcısı ve raporları temel ölçümleri ücretsiz sunuyor", "probability": 4, "impact": 4},
    {"id": "R-004", "category": "Trust", "description": "Uydurma ya da sıfırla doldurulmuş göstergelerin güveni zedelemesi", "probability": 2, "impact": 5},
    {"id": "R-005", "category": "Conversion", "description": "Karmaşık ekranların yeni kullanıcının ilk faydayı görmesini geciktirmesi", "probability": 2, "impact": 4},
]


ALLOWED_FUNNEL_EVENTS = {
    "homepage_visit",
    "homepage_to_register_click",
    "demo_interaction",
    "pricing_view",
    "auth_register_view",
    "register_completed",
}
_MEM_FUNNEL_SESSIONS: Dict[str, set] = {k: set() for k in ALLOWED_FUNNEL_EVENTS}


def record_funnel_event(event_name: str, session_id: str) -> Dict[str, Any]:
    ev = str(event_name or "").strip().lower()
    if ev not in ALLOWED_FUNNEL_EVENTS:
        raise ValueError(f"Unsupported funnel event: {ev}")
    sid = re.sub(r"[^a-zA-Z0-9_-]", "", str(session_id or "anon"))[:48] or "anon"
    bucket = _MEM_FUNNEL_SESSIONS.setdefault(ev, set())
    if len(bucket) < 50_000:
        bucket.add(sid)
    return {"recorded": True, "event": ev, "unique_sessions": len(bucket)}


def _safe_rate(num: Optional[int], den: Optional[int]) -> Optional[float]:
    if num is None or den is None or den <= 0:
        return None
    return round((float(num) / float(den)) * 100.0, 1)


def build_conversion_funnel_metrics(real_metrics: Dict[str, Any]) -> Dict[str, Any]:
    site = real_metrics.get("site_funnel") or {}  # stored counts (ops_hq_founder.read_funnel); memory only stands in without a table
    counts = site.get("counts") or {ev: len(_MEM_FUNNEL_SESSIONS.get(ev, ())) for ev in ALLOWED_FUNNEL_EVENTS}
    hv, reg_clicks, demo_int = counts["homepage_visit"], counts["homepage_to_register_click"], counts["demo_interaction"]
    pr_views, auth_views, reg_done = counts["pricing_view"], counts["auth_register_view"], counts["register_completed"]

    real_acct = real_metrics.get("real_accounts")
    conn_stores = real_metrics.get("connected_shopify_stores")
    paid_acct = real_metrics.get("paid_accounts")
    analysis_acct = real_metrics.get("accounts_with_analysis")

    return {
        "durable": bool(site.get("durable")),
        "days": site.get("days"),
        "since": site.get("since"),
        "counts": {
            "homepage_visit": hv,
            "homepage_to_register_click": reg_clicks,
            "demo_interaction": demo_int,
            "pricing_view": pr_views,
            "auth_register_view": auth_views,
            "register_completed": reg_done,
            "real_accounts": real_acct,
            "connected_shopify_stores": conn_stores,
            "accounts_with_analysis": analysis_acct,
            "paid_accounts": paid_acct,
        },
        "rates_pct": {
            "homepage_to_register": _safe_rate(reg_clicks, hv),
            "demo_interaction": _safe_rate(demo_int, hv),
            "pricing_view": _safe_rate(pr_views, hv),
            "register_completion": _safe_rate(reg_done, auth_views),
            "store_connection": _safe_rate(conn_stores, real_acct),
            "first_verified_analysis": _safe_rate(analysis_acct, real_acct),
            "paid_conversion": _safe_rate(paid_acct, real_acct),
        },
        "data_integrity": "Rates return null (unavailable) when denominator is 0; test & demo accounts are excluded from account conversion metrics.",
    }


def record_circle_telemetry(event_type: str, user_email: str, *, task_id: str = "", credits: int = 0, meta: Optional[Dict[str, Any]] = None) -> None:
    _MEM_CIRCLE_EVENTS.insert(0, {
        "event": event_type,
        "user_hash": secrets.token_hex(3) if not user_email else _member_code(user_email),
        "task_id": task_id,
        "credits": int(credits or 0),
        "meta": meta or {},
        "at": _now_iso(),
    })
    if len(_MEM_CIRCLE_EVENTS) > 2000:
        del _MEM_CIRCLE_EVENTS[2000:]


def toggle_author_block(db: Any, email: str, target_handle: str, block: bool = True) -> List[str]:
    blocked = set(get_blocked_authors(db, email))
    clean_t = (target_handle or "").lower().strip()[:80]
    if clean_t:
        (blocked.add if block else blocked.discard)(clean_t)
        state_put(db, email, "blocked_authors", sorted(blocked))
    return sorted(blocked)


def get_blocked_authors(db: Any, email: str) -> List[str]:
    return list(state_get(db, email, "blocked_authors", []))


def build_circle_hq_telemetry(real_metrics: Dict[str, Any]) -> Dict[str, Any]:
    stored = real_metrics.get("circle") or {}

    def count(key: str, *events: str) -> int:
        """The database is the record; the event log of this process only stands in when no database answered."""
        return int(stored[key]) if key in stored else sum(1 for e in _MEM_CIRCLE_EVENTS if e.get("event") in events)

    users = {e.get("user_hash") for e in _MEM_CIRCLE_EVENTS if e.get("user_hash")}
    claimed = count("claimed", "mission_claimed")
    submitted = count("submitted", "mission_submitted")
    approved = count("approved", "mission_approved", "peer_approved")
    appealed = count("appealed", "mission_appealed")
    qa_answers = count("answers", "qa_answered")
    qa_accepted = count("accepted", "qa_accepted")
    reports = count("reports", "moderation_report")
    credits_granted = int(stored["credits"]) if "credits" in stored else sum(int(e.get("credits") or 0) for e in _MEM_CIRCLE_EVENTS)
    helpful_rate = _safe_rate(qa_accepted, qa_answers)
    completion_rate = _safe_rate(submitted, claimed)
    return {
        "active_contributors": stored.get("contributors", len(users) if users else real_metrics.get("circle_active_contributors")),
        "helpful_answer_rate_pct": helpful_rate,
        "missions_claimed": claimed,
        "missions_submitted": submitted,
        "missions_approved": approved,
        "missions_appealed": appealed,
        "mission_completion_rate_pct": completion_rate,
        "reward_credits_granted": credits_granted,
        "estimated_reward_cost_usd": round(credits_granted * 0.02, 2) if credits_granted else None,
        "cohort_opt_in_count": real_metrics.get("circle_opt_in_count"),
        "d7_retention_pct": real_metrics.get("d7_retention_pct"),
        "d30_retention_pct": real_metrics.get("d30_retention_pct"),
        "open_moderation_reports": reports,
        "note": "Gerçek ölçüm bulunmayan kalemler dürüst biçimde null (Veri yok) döner; yapay aktivite üretilmez.",
    }


HQ_STATE_OWNER = "ops-hq@system.internal"  # decisions belong to the HQ, not to whoever is signed in


def build_ops_hq_v2_snapshot(real_metrics: Dict[str, Any], *, db: Any = None) -> Dict[str, Any]:
    tasks = []
    overrides = state_get(db, HQ_STATE_OWNER, "hq_task_overrides", {})
    for t in DEFAULT_HQ_TASKS:
        ov = overrides.get(t["task_id"], {})
        merged = {**t, **ov}
        tasks.append(merged)

    import ops_hq_records  # it builds on this module
    arpus = [19, 29, 49, 79, 99]
    counts = [10, 25, 50, 100, 250, 500, 1000]
    scenarios = [{"customers": c, "mrr": {f"plan_{a}": c * a for a in arpus}} for c in counts]

    return {
        "generated_at": _now_iso(),
        "real_metrics": real_metrics,
        "conversion_funnel": build_conversion_funnel_metrics(real_metrics),
        "circle_telemetry": build_circle_hq_telemetry(real_metrics),
        "business_mind_strategy": OPS_BUSINESS_MIND_STRATEGY,
        "modules": [
            "Executive Overview", "Product Roadmap", "Technical Audit", "Shopify Compliance",
            "AI & Memory", "Market & Competitor Intel", "Financial Scenarios", "Growth Campaigns",
            "Risk Register", "AI Review Center", "Quality Control",
        ],
        "qa_summary": {
            "total_runs": len(_MEM_QA_RUNS),
            "open_defects": sum(1 for d in _MEM_QA_DEFECTS if d.get("status") == "open"),
            "latest_run": _MEM_QA_RUNS[0] if _MEM_QA_RUNS else None,
        },
        "tasks": tasks,
        "risks": ops_hq_records.risks(db),
        "competitors": real_metrics.get("competitors") or [],
        "campaigns": ops_hq_records.campaigns(db),
        "financial_scenarios": {"note": "Modeling scenarios only — not guaranteed income", "matrix": scenarios},
    }


def approve_hq_task(task_id: str, actor_role: str, status: str, feedback: str = "", *, db: Any = None) -> Dict[str, Any]:
    if status == "Approved" and actor_role != "founder":
        raise PermissionError("Implementation agent cannot self-approve final release.")
    if task_id not in {t["task_id"] for t in DEFAULT_HQ_TASKS}:
        raise KeyError("Unknown HQ task")
    overrides = state_get(db, HQ_STATE_OWNER, "hq_task_overrides", {})
    cur = dict(overrides.get(task_id) or {})
    if status:
        cur["implementation_status"] = status
        if status == "Approved":
            cur["founder_approval_status"] = "Approved"
            cur["review_status"] = "Approved"
    if feedback:
        cur["reviewer_feedback"] = feedback[:400]
    cur["updated_at"] = _now_iso()
    state_put(db, HQ_STATE_OWNER, "hq_task_overrides", {**overrides, task_id: cur})
    return {"task_id": task_id, **cur}


def export_hq_review_markdown(snapshot: Dict[str, Any]) -> str:
    rm = snapshot.get("real_metrics") or {}
    lines = [
        "# OPS Experience 2.0 — Independent Review Package (ChatGPT & Founder)",
        f"- Generated At: {snapshot.get('generated_at')}",
        f"- Real Accounts: {rm.get('real_accounts', 'unavailable')} · Test Accounts: {rm.get('test_accounts', 'unavailable')} · Connected Stores: {rm.get('connected_shopify_stores', 'unavailable')}",
        "",
        "## Task Registry (EXP-200 & UX-201 .. UX-220)",
    ]
    for t in snapshot.get("tasks") or []:
        lines.append(f"- **{t['task_id']}** [{t['priority']}] {t['requirement']} — Impl: `{t['implementation_status']}` | Review: `{t['review_status']}` | Founder: `{t['founder_approval_status']}`")
    return "\n".join(lines)


# ─────────────────────────────────────────────
# OPS EXPERIENCE 2.0 CONVERSATIONAL ASK OPS, TIMELINE, PREFS & BUNDLE
# ─────────────────────────────────────────────

def get_notification_prefs(db: Any, email: str) -> Dict[str, Any]:
    rows = _safe_db_select(db, "ops_notification_prefs", email)
    base = dict(rows[0]) if rows else dict(_MEM_PREFS.setdefault(email, {
        "user_email": email,
        "brief_frequency": "daily",
        "timezone_name": "Europe/Istanbul",
        "motivation_tone": "analytical_supportive",
        "onboarding_step": 1,
        "onboarding_completed": False,
        "pinned_modules_json": ["stage3d", "financial", "tax", "marketing"],
        "preferred_language": "tr",
        "preferred_theme": "system",
        "hot_corner_enabled": True,
        "updated_at": _now_iso(),
    }))
    if not isinstance(base.get("pinned_modules_json"), list) or not base.get("pinned_modules_json"):
        base["pinned_modules_json"] = ["stage3d", "financial", "tax", "marketing"]
    base.setdefault("preferred_language", "tr")
    base.setdefault("preferred_theme", "system")
    if "hot_corner_enabled" not in base:
        base["hot_corner_enabled"] = True
    return base


# "My OPS": how one account wants its own screens. Layout and wording only; no figure is ever stored here.
MY_OPS_KEY = "my_ops"
MY_OPS_SECTIONS = ["kpis", "city", "parts", "week", "loop"]
MY_OPS_KPIS = ["revenue", "profit", "margin", "orders", "basket", "tax_reserve"]
MY_OPS_BRIEF = ["week", "totals", "dates"]
MY_OPS_TOPICS = ["profit", "stock", "ads", "tax", "channels"]  # what the bell may speak about
MY_OPS_FOCUS = ["profit", "stock", "cash", "customers", "growth"]


def _known(values: Any, allowed: List[str]) -> List[str]:
    return [v for v in dict.fromkeys(str(x) for x in values) if v in allowed] if isinstance(values, list) else []


def clean_my_ops(raw: Any) -> Dict[str, Any]:
    """A complete, valid layout from whatever is stored. Unknown parts are dropped; a part added to the product later appears at the end."""
    raw = raw if isinstance(raw, dict) else {}
    order = _known(raw.get("sections"), MY_OPS_SECTIONS)
    focus = str(raw.get("focus") or "")
    return {
        "sections": order + [s for s in MY_OPS_SECTIONS if s not in order],
        "hidden": _known(raw.get("hidden"), MY_OPS_SECTIONS),
        "kpis": _known(raw.get("kpis"), MY_OPS_KPIS)[:4] or MY_OPS_KPIS[:4],
        "brief_hidden": _known(raw.get("brief_hidden"), MY_OPS_BRIEF),
        "focus": focus if focus in MY_OPS_FOCUS else "",
        "muted": _known(raw.get("muted"), MY_OPS_TOPICS),
        "logo": raw["logo"] if re.fullmatch(r"[0-9a-f]{16}", str(raw.get("logo") or "")) else "",  # which picture; the picture itself is kept apart
        "name": " ".join("".join(c if c.isprintable() else " " for c in str(raw.get("name") or "")).split())[:40],
        "rev": int(raw["rev"]) if isinstance(raw.get("rev"), int) else 0,
    }


def get_my_ops(db: Any, email: str) -> Optional[Dict[str, Any]]:
    """None when the saved layout could not be read: the screen then keeps what it has and never overwrites it with defaults."""
    try:
        return clean_my_ops(state_get(db, email, MY_OPS_KEY))
    except DurablePersistenceError:
        return None


def update_my_ops(db: Any, email: str, patch: Dict[str, Any]) -> Dict[str, Any]:
    """Only the named fields change, so two devices editing different things do not undo each other. "reset" restores the layout and keeps who the business is: name, logo, focus and topics."""
    cur = clean_my_ops(state_get(db, email, MY_OPS_KEY))
    if patch.get("reset") is True:
        cur = {**clean_my_ops({}), **{k: cur[k] for k in ("name", "logo", "focus", "muted", "rev")}}
    new = clean_my_ops({**cur, **{k: patch[k] for k in ("sections", "hidden", "kpis", "brief_hidden", "focus", "name", "muted") if k in patch}, "rev": cur["rev"] + 1})
    state_put(db, email, MY_OPS_KEY, new)
    return new


# The owner's own logo. The browser sends it already drawn small; nothing but a real picture is kept.
LOGO_KEY = "my_logo"
LOGO_MAX = 100_000
_LOGO_KINDS = {"image/png": b"\x89PNG\r\n\x1a\n", "image/jpeg": b"\xff\xd8\xff", "image/webp": b"RIFF"}


def save_logo(db: Any, email: str, data: str) -> Dict[str, Any]:
    kind, _, body = str(data or "").partition(";base64,")
    kind = kind.removeprefix("data:")
    try:
        raw = base64.b64decode(body, validate=True)
    except ValueError:
        raw = b""
    if kind not in _LOGO_KINDS or not raw.startswith(_LOGO_KINDS[kind]) or (kind == "image/webp" and raw[8:12] != b"WEBP"):
        raise ValueError("logo_type")
    if len(raw) > LOGO_MAX:
        raise ValueError("logo_size")
    mark = hashlib.sha256(raw).hexdigest()[:16]
    state_put(db, email, LOGO_KEY, {"mark": mark, "data": f"data:{kind};base64,{base64.b64encode(raw).decode()}"})
    return _point_to_logo(db, email, mark)


def remove_logo(db: Any, email: str) -> Dict[str, Any]:
    state_put(db, email, LOGO_KEY, {})
    return _point_to_logo(db, email, "")


def get_logo(db: Any, email: str) -> Dict[str, str]:
    kept = state_get(db, email, LOGO_KEY)
    return {"mark": str(kept.get("mark") or ""), "data": str(kept.get("data") or "")}


def _point_to_logo(db: Any, email: str, mark: str) -> Dict[str, Any]:
    cur = clean_my_ops(state_get(db, email, MY_OPS_KEY))
    new = clean_my_ops({**cur, "logo": mark, "rev": cur["rev"] + 1})
    state_put(db, email, MY_OPS_KEY, new)
    return new


# Plans the owner saved. Only the owner's own choices are kept: opening one works it out again on that day's figures.
SCENARIOS_KEY = "scenarios"
MAX_SCENARIOS = 20


def list_scenarios(db: Any, email: str) -> List[Dict[str, Any]]:
    items = state_get(db, email, SCENARIOS_KEY).get("items")
    return [x for x in items if isinstance(x, dict) and x.get("id")] if isinstance(items, list) else []


def save_scenario(db: Any, email: str, *, scenario_id: str, name: str, sku_key: str, title: str, plan: Dict[str, Any], seen: Dict[str, Any]) -> Dict[str, Any]:
    items = list_scenarios(db, email)
    old = next((x for x in items if x["id"] == scenario_id), None) if scenario_id else None
    if scenario_id and old is None:
        raise KeyError("Scenario not found")
    if old is None and len(items) >= MAX_SCENARIOS:
        raise ValueError("scenario_limit")
    clean_name = " ".join("".join(c if c.isprintable() else " " for c in str(name or "")).split())[:60]
    item = {
        "id": old["id"] if old else "sc_" + uuid.uuid4().hex[:12], "name": clean_name or str(title or sku_key)[:60], "sku_key": sku_key, "title": str(title or "")[:160],
        "plan": plan, "seen": seen, "created_at": old["created_at"] if old else _now_iso(), "updated_at": _now_iso(),
    }
    state_put(db, email, SCENARIOS_KEY, {"items": [item] + [x for x in items if x is not old]})
    return item


def delete_scenario(db: Any, email: str, scenario_id: str) -> None:
    items = list_scenarios(db, email)
    kept = [x for x in items if x["id"] != scenario_id]
    if len(kept) == len(items):
        raise KeyError("Scenario not found")
    state_put(db, email, SCENARIOS_KEY, {"items": kept})


# Rent, salaries, subscriptions: costs that come back whether or not anything is sold.
FIXED_COSTS_KEY = "fixed_costs"
MAX_FIXED_COSTS = 40


def list_fixed_costs(db: Any, email: str) -> List[Dict[str, Any]]:
    items = state_get(db, email, FIXED_COSTS_KEY).get("items")
    return [x for x in items if isinstance(x, dict) and x.get("id")] if isinstance(items, list) else []


def save_fixed_cost(db: Any, email: str, *, name: str, amount: Any, every: str, currency: str, cost_id: str = "") -> Dict[str, Any]:
    clean_name = " ".join("".join(c if c.isprintable() else " " for c in str(name or "")).split())[:60]
    try:
        value = float(amount)
    except (TypeError, ValueError):
        raise ValueError("amount must be a number")
    if not clean_name or not 0 < value <= 1e10 or every not in analytics_ie_engine.FIXED_COST_YEARLY or not re.fullmatch(r"[A-Z]{3}", currency or ""):
        raise ValueError("name, amount, period and currency are needed")
    items = list_fixed_costs(db, email)
    if cost_id and not any(x["id"] == cost_id for x in items):
        raise KeyError("Fixed cost not found")
    if not cost_id and len(items) >= MAX_FIXED_COSTS:
        raise ValueError("fixed_cost_limit")
    item = {"id": cost_id or "fc_" + uuid.uuid4().hex[:12], "name": clean_name, "amount": round(value, 2), "every": every, "currency": currency, "updated_at": _now_iso()}
    state_put(db, email, FIXED_COSTS_KEY, {"items": [item if x["id"] == cost_id else x for x in items] if cost_id else items + [item]})
    return item


def delete_fixed_cost(db: Any, email: str, cost_id: str) -> None:
    items = list_fixed_costs(db, email)
    kept = [x for x in items if x["id"] != cost_id]
    if len(kept) == len(items):
        raise KeyError("Fixed cost not found")
    state_put(db, email, FIXED_COSTS_KEY, {"items": kept})


def update_notification_prefs(db: Any, email: str, updates: Dict[str, Any]) -> Dict[str, Any]:
    cur = dict(get_notification_prefs(db, email))
    for k in ("brief_frequency", "timezone_name", "motivation_tone", "preferred_language", "preferred_theme"):
        if k in updates and isinstance(updates[k], str) and updates[k].strip():
            cur[k] = updates[k].strip()[:64]
    if "onboarding_step" in updates and updates["onboarding_step"] is not None:
        try:
            cur["onboarding_step"] = max(1, min(6, int(updates["onboarding_step"])))
        except Exception:
            pass
    if "onboarding_completed" in updates and updates["onboarding_completed"] is not None:
        cur["onboarding_completed"] = bool(updates["onboarding_completed"])
    if "hot_corner_enabled" in updates and updates["hot_corner_enabled"] is not None:
        cur["hot_corner_enabled"] = bool(updates["hot_corner_enabled"])
    if "pinned_modules_json" in updates and isinstance(updates["pinned_modules_json"], list):
        deduped: List[str] = []
        canon_map = {"ads": "marketing", "sku-profit": "product"}
        for raw in updates["pinned_modules_json"]:
            cid = canon_map.get(str(raw).strip(), str(raw).strip())
            if cid and cid not in deduped:
                deduped.append(cid)
        if deduped:
            cur["pinned_modules_json"] = deduped[:8]
    cur["user_email"] = email
    cur["updated_at"] = _now_iso()
    _MEM_PREFS[email] = cur
    _safe_db_upsert(db, "ops_notification_prefs", cur)
    return cur


def upsert_action_item_extended(
    db: Any,
    email: str,
    payload: Dict[str, Any],
    *,
    context: Optional[Dict[str, Any]] = None,
    lang: str = "tr",
) -> Dict[str, Any]:
    client_req_id = str(payload.get("client_request_id") or "").strip()[:80]
    db_rows = _safe_db_select(db, "ops_actions", email) if db is not None else None
    rows = list(db_rows) if db_rows is not None else _MEM_ACTIONS.setdefault(email, [])

    # Server-side idempotency guard: never insert a duplicate action for the same client_request_id
    if client_req_id:
        idem_hit = next((r for r in rows if r.get("client_request_id") == client_req_id), None)
        if idem_hit:
            return {**idem_hit, "idempotent_replay": True}

    # A client id only selects one of this tenant's own rows; new rows always get a server id.
    existing = next((r for r in rows if r.get("id") == str(payload.get("id") or "")), None)
    aid = existing["id"] if existing else f"act-{secrets.token_hex(8)}"
    impact, urgency, conf, ease = (
        max(0.0, min(100.0, float(payload[k] if payload.get(k) is not None else (existing or {}).get(k, default))))
        for k, default in (("impact_score", 80), ("urgency_score", 70), ("confidence_score", 80), ("ease_score", 75))
    )
    status = str(payload.get("status") or "New")
    cur_status = str((existing or {}).get("status") or "New")
    _validate_action_transition(cur_status, status, lang)
    outcome = str(payload.get("actual_outcome") or (existing or {}).get("actual_outcome") or "")[:300]
    rec = dict(existing or {})
    rec.update({
        "id": aid,
        "user_email": email,
        "category": str(payload.get("category") or rec.get("category") or "Profit")[:60],
        "title": str(payload.get("title") or rec.get("title") or "Operational Action")[:180],
        "description": str(payload.get("description") or rec.get("description") or "")[:600],
        "evidence_text": str(payload.get("evidence_text") or rec.get("evidence_text") or "")[:600],
        "suggested_action": str(payload.get("suggested_action") or rec.get("suggested_action") or "")[:600],
        "impact_score": impact,
        "urgency_score": urgency,
        "confidence_score": conf,
        "ease_score": ease,
        "priority_score": compute_action_priority_score(impact, urgency, conf, ease),
        "status": status,
        "owner": str(payload.get("owner") or rec.get("owner") or "Founder")[:64],
        "due_date": str(payload.get("due_date") or rec.get("due_date") or "")[:32],
        "estimated_impact": str(payload.get("estimated_impact") or rec.get("estimated_impact") or "Measured after verification")[:200],
        "actual_outcome": outcome,
        "measurement_plan": str(payload.get("measurement_plan") or rec.get("measurement_plan") or "Compare 14-day post-action margin vs baseline")[:300],
        "dismissal_reason": str(payload.get("dismissal_reason") or rec.get("dismissal_reason") or "")[:200],
        "snoozed_until": str(payload.get("snoozed_until") or rec.get("snoozed_until") or "")[:40],
        "target_page": str(payload.get("target_page") or rec.get("target_page") or "insights")[:48],
        "client_request_id": client_req_id or rec.get("client_request_id") or "",
        "updated_at": _now_iso(),
    })
    _apply_action_evidence(rec, cur_status, status, str(payload.get("measurement_source") or "self_reported"), outcome, context, lang=lang)
    try:
        _safe_db_upsert(db, "ops_actions", rec)
    except DurablePersistenceError:
        # A double click can race past the check above; the unique index stops it and the first row wins.
        winner = next((r for r in (_safe_db_select(db, "ops_actions", email) or []) if client_req_id and r.get("client_request_id") == client_req_id), None)
        if winner is None:
            raise
        return {**winner, "idempotent_replay": True}
    if not existing:
        rows.insert(0, rec)
    else:
        for idx, item in enumerate(rows):
            if item.get("id") == aid:
                rows[idx] = rec
                break
    _MEM_ACTIONS[email] = rows
    return {**rec, "idempotent_replay": False, "persistence": "durable" if db is not None else "memory_fallback"}


def list_conversations(db: Any, email: str) -> List[Dict[str, Any]]:
    rows = _safe_db_select(db, "ops_conversations", email)
    if rows is None:
        return list(_MEM_CONVERSATIONS.get(email, []))
    return sorted(rows, key=lambda r: str(r.get("updated_at") or ""), reverse=True)


def run_ask_ops_turn(
    db: Any,
    *,
    email: str,
    question: str,
    conversation_id: Optional[str] = None,
    period_days: int = 30,
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
    ads_summary: Optional[Dict[str, Any]] = None,
    ledger_items: Optional[List[Dict[str, Any]]] = None,
    shopify_stores: Optional[List[Dict[str, Any]]] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    l = (lang or "en").strip().lower()
    if l not in ("tr", "en", "de"):
        l = "en"

    def pick(tr: str, en: str, de: str) -> str:
        return tr if l == "tr" else (de if l == "de" else en)

    lp = live_profit or {}
    pnl = lp.get("pnl") or {}
    raw_source = str(lp.get("data_source") or "").strip().lower()
    connected = bool(lp.get("connected"))
    is_demo_or_sample = bool(lp.get("demo")) or raw_source in ("demo", "sample", "synthetic")
    is_live_sync = bool(connected and not is_demo_or_sample and raw_source in ("", "live", "live_sync"))
    metric_source = "live" if is_live_sync else ("demo" if is_demo_or_sample else ("manual" if (ledger_items or []) else "unavailable"))
    ledger = ledger_items or []
    stores = shopify_stores or []
    needs_reauth = any(bool(s.get("needs_reauth")) for s in stores)
    tx_calc = (tax_summary or {}).get("calculations") or {}
    tx_prof = (tax_summary or {}).get("profile") or {}
    ads = ads_summary or {}
    cur = str(lp.get("currency") or tx_prof.get("currency") or "TRY")
    db_mem_rows = _safe_db_select(db, "ops_business_memory", email) if db is not None else None
    memory_items = [r for r in (db_mem_rows if db_mem_rows is not None else _MEM_MEMORY.get(email, []))
                    if "sys:auto_learn" not in _parse_tags(r.get("tags")) and _decorate_memory_record(r)["approval_status"] == "approved"]

    q_lower = (question or "").replace("İ", "i").replace("\u0307", "").lower()
    net_sales = pnl.get("net_sales")
    net_profit = pnl.get("net_profit")
    margin_pct = pnl.get("net_margin_pct")
    orders_said = order_count(pnl, lang)
    ad_spend, roas = analytics_ie_engine.ads_totals(ads)
    est_skus = int(lp.get("estimated_sku_count") or 0)
    crit_skus = int(lp.get("critical_stock_skus") or 0)
    summed, manual_cur, _ = analytics_ie_engine.ledger_one_currency(ledger, cur)
    if not (is_live_sync or (is_demo_or_sample and bool(net_sales))) and summed:
        cur = manual_cur
    manual_inc = round(sum(float(x.get("amount") or 0) for x in summed if x.get("type") == "income"), 2)
    manual_exp = round(sum(float(x.get("amount") or 0) for x in summed if x.get("type") == "expense"), 2)

    missing_inputs: List[str] = []
    if not is_live_sync:
        missing_inputs.append("shopify_live_orders")
    if needs_reauth:
        missing_inputs.append("shopify_read_customers")
    if est_skus > 0:
        missing_inputs.append("exact_sku_cogs")
    if ad_spend <= 0:
        missing_inputs.append("ad_channel_spend")
    if not ledger:
        missing_inputs.append("manual_ledger_entries")

    store_figs = is_live_sync or (is_demo_or_sample and bool(net_sales))
    fig_source = "live" if is_live_sync else "demo"
    inline_metrics = [
        {
            "label": pick("Katkı kârı", "Contribution profit", "Deckungsbeitrag"),
            "value": f"{fmt_sum(net_profit if store_figs else (manual_inc - manual_exp), lang)} {cur}" if (store_figs or ledger) else pick("Veri yok", "Unavailable", "Keine Daten"),
            "source": fig_source if store_figs else ("manual" if ledger else ("demo" if is_demo_or_sample else "unavailable")),
        },
        {
            "label": pick("Gelir / Ciro", "Revenue", "Umsatz"),
            "value": f"{fmt_sum(net_sales if store_figs else manual_inc, lang)} {cur}" if (store_figs or ledger) else pick("Veri yok", "Unavailable", "Keine Daten"),
            "source": fig_source if store_figs else ("manual" if ledger else ("demo" if is_demo_or_sample else "unavailable")),
        },
        {
            "label": pick("Kâr Marjı", "Profit Margin", "Gewinnmarge"),
            "value": (f"{fmt_num(margin_pct, lang, 1)}%" if l == "en" else f"%{fmt_num(margin_pct, lang, 1)}") if (store_figs and margin_pct is not None) else pick("Veri yok", "Unavailable", "Keine Daten"),
            "source": fig_source if (store_figs and margin_pct is not None) else "unavailable",
        },
        {
            "label": pick("Reklam Harcaması", "Ad Spend", "Werbeausgaben"),
            "value": f"{fmt_sum(ad_spend, lang)} {cur}" + (f" ({fmt_num(roas, lang, 2)}x ROAS)" if roas is not None else "") if ad_spend > 0 else pick("Kayıt yok", "Not tracked", "Nicht erfasst"),
            "source": fig_source if (store_figs and ads.get("channels")) else ("manual" if ad_spend > 0 else "unavailable"),
        },
    ]

    findings = []
    if is_live_sync:
        findings.append(pick(
            f"Senkronize edilen {orders_said} siparişten {fmt_sum(net_sales, lang)} {cur} net satış ve {fmt_sum(net_profit, lang)} {cur} katkı kârı ölçüldü.",
            f"Measured {fmt_sum(net_sales, lang)} {cur} net sales and {fmt_sum(net_profit, lang)} {cur} profit across {orders_said} synced orders.",
            f"Über {orders_said} Live-Bestellungen wurden {fmt_sum(net_sales, lang)} {cur} Nettoumsatz und {fmt_sum(net_profit, lang)} {cur} Gewinn gemessen.",
        ))
        if est_skus > 0:
            findings.append(pick(
                f"{est_skus} ürün tahmini maliyet kullanıyor — gerçek maliyeti girince marj netleşir.",
                f"{est_skus} {'product still uses' if est_skus == 1 else 'products still use'} an estimated cost. Enter the real one for an exact profit.",
                f"{est_skus} {'Produkt nutzt' if est_skus == 1 else 'Produkte nutzen'} noch geschätzte Kosten. Mit den echten wird der Gewinn genau.",
            ))
        if crit_skus > 0:
            findings.append(pick(
                f"{crit_skus} üründe 14 gün altı stok riski tespit edildi.",
                f"{crit_skus} product(s) sit below 14 days of projected stock cover.",
                f"{crit_skus} Produkt(e) haben weniger als 14 Tage Reichweite.",
            ))
    elif is_demo_or_sample:
        findings.append(pick(
            "Bu yanıt örnek mağazanın verisiyle hazırlandı. Kendi mağazanı bağladığında aynı soruyu kendi rakamlarınla yanıtlarım.",
            "This answer uses the sample store's data. Connect your own store and I will answer with your figures.",
            "Diese Antwort nutzt die Daten des Beispiel-Shops. Mit Ihrem eigenen Shop antworte ich mit Ihren Zahlen.",
        ))
    else:
        findings.append(pick(
            f"Bağlı mağaza yok. Yanıt, defterindeki {len(ledger)} kayda ve İşletme Hafızandaki {len(memory_items)} bilgiye dayanıyor.",
            f"No store is connected. The answer rests on {len(ledger)} ledger record(s) and {len(memory_items)} Business Memory entry(s).",
            f"Kein Shop verbunden. Die Antwort beruht auf {len(ledger)} manuellen Buchungen und {len(memory_items)} Speicher-Einträgen.",
        ))

    if needs_reauth:
        findings.append(pick(
            "Müşteri koruma izni yenilenmeli — müşteri segment analizleri güvenli biçimde gizlendi.",
            "Shopify customer data authorization needs renewal — customer cohort breakdowns are cleanly withheld.",
            "Die Kunden-Berechtigung muss erneuert werden — Kundensegmente bleiben sicher verborgen.",
        ))

    computed = ask_ops_answers.answer_from_figures(
        q_lower, live_profit=lp if (is_live_sync or is_demo_or_sample) else {}, tax_summary=tax_summary or {},
        ads_summary=ads, lang=l, currency=cur, pick=pick,
    )
    if computed:
        headline, summary = computed
        if is_demo_or_sample:
            summary += " " + pick("(Örnek mağaza verisi.)", "(Sample store data.)", "(Beispieldaten.)")
    elif "indirim" in q_lower or "discount" in q_lower or "rabatt" in q_lower or "fiyat" in q_lower or "price" in q_lower:
        headline = pick(
            "İndirim kararı öncesinde birim katkı kârı eşiği kontrol edilmeli.",
            "Check unit contribution break-even lift before running a discount.",
            "Prüfen Sie die Break-even-Absatzsteigerung vor jedem Rabatt.",
        )
        summary = pick(
            "Örneğin %40 katkı marjlı bir üründe %20 indirim yaparsanız, aynı toplam kârı korumak için satış adedinizin %100 artması gerekir. Analizler › Senaryo Simülatörü ile kendi SKU rakamlarınızı doğrulayabilirsiniz.",
            "On a 40% contribution margin SKU, a 20% price cut halves unit contribution and requires +100% unit volume just to keep total contribution flat. Verify your exact SKU threshold inside Insights › What-if Simulator.",
            "Bei 40% Deckungsbeitrag halbiert ein 20%-Rabatt den Stückbeitrag und erfordert +100% Absatzmenge für gleichen Gesamtgewinn.",
        )
    elif "stok" in q_lower or "reorder" in q_lower or "stock" in q_lower or "bestand" in q_lower:
        headline = pick(
            "Stok kararları Smart Restock (ROP) ve güvenlik stoğuna dayanır.",
            "Restock decisions follow Smart Restock (ROP) and Inventory Protection math.",
            "Nachbestellungen basieren auf Smart Restock (Meldebestand) und Sicherheitsbestand.",
        )
        summary = pick(
            f"Şu anda {crit_skus} ürün kritik stokta görünüyor." if (is_live_sync or is_demo_or_sample) else "Canlı envanter akışı olmadan hangi ürünün tükeneceğini tahmin etmiyorum; Ayarlar › Mağaza Bağlantıları ekranından mağazanı bağla.",
            f"Detected {crit_skus} SKU(s) with low or no stock at the current sales pace." if (is_live_sync or is_demo_or_sample) else "I will not guess SKU stockouts without synced inventory levels. Connect Shopify in Settings › Store Connections first.",
            f"Aktuell nähern sich {crit_skus} SKUs der kritischen Bestandsgrenze." if (is_live_sync or is_demo_or_sample) else "Ohne synchronisierte Bestände rate ich keine Nachbestellungen. Verbinden Sie zuerst Shopify.",
        )
    elif not is_live_sync and not is_demo_or_sample and not ledger:
        headline = pick(
            "Henüz doğrulanmış mağaza veya defter verisi bağlı değil",
            "No live store or financial ledger connected yet",
            "Noch kein Live-Shop oder Kontobuch verbunden",
        )
        summary = pick(
            "Size gerçek bir yönetici özeti sunabilmem için Shopify mağazanızı bağlamanız veya ilk gelir/gider kaydınızı girmeniz gerekir. Eksik verileri tahmini sayılarla doldurmuyorum.",
            "Connect your Shopify store or add your first ledger entry so OPS can analyze real figures. OPS never fabricates metrics when store data is absent.",
            "Verbinden Sie Ihren Shop oder erfassen Sie einen Eintrag, damit OPS echte Zahlen auswerten kann.",
        )
    else:
        headline = pick(
            "Örnek Demo İşletmesi Analizi Hazır" if is_demo_or_sample else ("Güncel İşletme Özeti Hazır" if is_live_sync else "Manuel Defter Özeti Hazır"),
            "Sample Demo Store Snapshot Analyzed" if is_demo_or_sample else ("Live Business Summary Ready" if is_live_sync else "Manual Ledger Summary Ready"),
            "Demo-Shop-Analyse bereit" if is_demo_or_sample else ("Live-Geschäftsübersicht bereit" if is_live_sync else "Manuelle Buchungsübersicht bereit"),
        )
        summary = pick(
            "Tüm değerlendirmeler gerçek hesaplama motorumuz ve izin verdiğiniz İşletme Hafızası kurallarıyla üretildi; eksik maliyetler asla sıfır veya uydurma kazanç gibi gösterilmez.",
            "Every figure below uses OPS deterministic accounting & IE calculations alongside your approved Business Memory — missing inputs are never backfilled as fake numbers.",
            "Alle Werte basieren auf berechneten Kennzahlen und Ihrem freigegebenen Business Memory — fehlende Daten werden niemals geschönt.",
        )

    rec_actions = [
        {
            "title": pick("Ürün maliyetlerini ve marjları kontrol et", "Check product costs and margins", "Stückkosten und Margen prüfen"),
            "category": "Profit",
            "suggested_action": pick("Analizler › Ürün Kârlılığı ekranında eksik maliyetleri tamamla.", "Fill in the missing unit costs under Insights › Product Profitability.", "Fehlende Stückkosten unter Analysen › Produktrentabilität ergänzen."),
            "target_page": "insights:product",
        },
        {
            "title": pick("Vergi kasası rezerv hedefini gözden geçir", "Verify Tax Vault reserve gap", "Tax-Vault-Steuerrücklage prüfen"),
            "category": "Risk",
            "suggested_action": pick("Analizler › Vergi Kasası ekranında vergi bilgilerini kontrol et.", "Check your tax details under Insights › Tax Vault.", "Steuerangaben unter Analysen › Steuertresor prüfen."),
            "target_page": "insights:tax",
        },
    ]

    evidence = ask_ops_answers.evidence_from_figures(
        q_lower, live_profit=lp if (is_live_sync or is_demo_or_sample) else {}, tax_summary=tax_summary or {},
        ads_summary=ads, lang=l, currency=cur, pick=pick,
    ) if computed else None
    if evidence:
        # Lead with the step that belongs to this question; keep a general check only while it still applies.
        about_profit = evidence["intent"] in ("profit", "products", "discount", "change")
        still_open = [a for a, on in zip(rec_actions, (about_profit and est_skus > 0, evidence["intent"] == "profit" and float(tx_calc.get("reserve_gap") or 0) > 0)) if on and a["target_page"] != evidence["action"]["target_page"]]
        rec_actions = [evidence["action"], *still_open[:1]]

    sources = [
        {
            "name": "Shopify",
            "status": pick("Canlı Bağlı", "Live", "Live") if is_live_sync else (pick("Örnek Demo Verisi", "Sample Demo", "Demo-Daten") if is_demo_or_sample else pick("Bağlı Değil", "Not connected", "Nicht verbunden")),
            "detail": pick("Sipariş ve ürün akışı", "Orders & product catalog", "Bestellungen & Produkte"),
        },
        {"name": pick("Gelir-Gider & Vergi", "Ledger & Tax", "Buchung & Steuer"), "status": pick(f"{len(ledger)} kayıt", f"{len(ledger)} entries", f"{len(ledger)} Einträge") if ledger else pick("Boş", "Empty", "Leer"), "detail": pick("Kayıtlı finans hareketleri", "Account-persisted entries", "Gespeicherte Buchungen")},
        {"name": pick("İşletme Hafızası", "Business Memory", "Business Memory"), "status": pick(f"{len(memory_items)} kural", f"{len(memory_items)} rules", f"{len(memory_items)} Regeln"), "detail": pick("Kurucu bağlamı", "Founder constraints & goals", "Unternehmenskontext")},
    ]

    follow_ups: List[str] = []
    if not is_live_sync and not is_demo_or_sample:
        follow_ups.append(pick("Shopify mağazamı bağlayınca hangi metrikler açılır?", "Which metrics unlock once I connect my Shopify store?", "Welche Kennzahlen werden nach der Shopify-Verbindung sichtbar?"))
        follow_ups.append(pick("Mevcut gelir-gider defterime göre vergi kasası açığım nedir?", "Based on my manual ledger, what is my Tax Vault gap?", "Wie hoch ist meine Steuerlücke laut Buchhaltung?"))
    else:
        if crit_skus > 0:
            follow_ups.append(pick(f"Stoku azalan {crit_skus} üründen hangisini önce sipariş etmeliyim?", f"Which of my {crit_skus} low-stock products should I reorder first?" if crit_skus > 1 else "When should I reorder my low-stock product?", f"Welches der {crit_skus} knappen Produkte sollte ich zuerst nachbestellen?" if crit_skus > 1 else "Wann sollte ich das knappe Produkt nachbestellen?"))
        if est_skus > 0:
            follow_ups.append(pick(f"Maliyeti tahmini olan {est_skus} ürün kâr marjımı nasıl etkiliyor?", f"How do the {est_skus} estimated product costs affect my margin?" if est_skus > 1 else "How does the estimated product cost affect my margin?", f"Wie beeinflussen {est_skus} geschätzte Produktkosten meine Marge?" if est_skus > 1 else "Wie beeinflussen geschätzte Produktkosten meine Marge?"))
        if ad_spend <= 0:
            follow_ups.append(pick("Reklam harcamam kendini çıkarıyor mu?", "How does tracking ad spend sharpen my true break-even ROAS?", "Wie verbessert Werbeausgaben-Tracking meinen Break-even-ROAS?"))
    if needs_reauth:
        follow_ups.append(pick("Müşteri verisi izni yenilendiğinde hangi müşteri analizleri açılır?", "What customer retention insights unlock after renewing customer permissions?", "Welche Kundenanalysen werden nach Erneuerung der Berechtigung aktiv?"))

    # Opt-in Journal Context ONLY (private allow_ai_context=False notes NEVER enter AI context)
    permitted_notes: List[Dict[str, Any]] = []
    try:
        all_j = list_journal_notes(db, email, limit=100)
        permitted_notes = [n for n in all_j if bool(n.get("allow_ai_context"))]
    except Exception:
        permitted_notes = []
    if permitted_notes and any(k in q_lower for k in ("not", "günlük", "journal", "karar", "hatırlat", "note", "decision", "reminder", "notiz")):
        summary += " " + pick(
            f"İzin verdiğiniz {len(permitted_notes)} günlük kaydı bağlama eklendi; en güncel kayıt: '{permitted_notes[0].get('title') or permitted_notes[0].get('target_date')}' ({permitted_notes[0].get('target_date')}).",
            f"Included {len(permitted_notes)} AI-permitted Business Journal note(s); latest: '{permitted_notes[0].get('title') or permitted_notes[0].get('target_date')}' ({permitted_notes[0].get('target_date')}).",
            f"{len(permitted_notes)} freigegebene Journal-Einträge einbezogen; aktuellster: '{permitted_notes[0].get('title') or permitted_notes[0].get('target_date')}'.",
        )
    sources.append({
        "name": pick("İşletme Günlüğü (İzinli)", "Business Journal (Opt-In)", "Business Journal (Opt-In)"),
        "status": pick(f"{len(permitted_notes)} izinli", f"{len(permitted_notes)} permitted", f"{len(permitted_notes)} erlaubt") if permitted_notes else pick("Özel (Varsayılan kapalı)", "Private by default", "Standardmäßig privat"),
        "detail": pick("Yalnızca sizin izin verdiğiniz notlar", "Only notes explicitly enabled for AI context", "Nur explizit freigegebene Notizen"),
    })
    if evidence:
        # Point to what has not been answered yet, not back to the question just asked.
        follow_ups += [
            pick("Kârım neden değişti?", "Why did my profit change?", "Warum hat sich mein Gewinn verändert?"),
            pick("Reklam harcamam kendini çıkarıyor mu?", "Is my ad spend paying for itself?", "Rechnet sich meine Werbung?"),
            pick("Vergi için yeterince para ayırdım mı?", "Have I set enough aside for tax?", "Habe ich genug für Steuern zurückgelegt?"),
        ]
        follow_ups = [f for f in dict.fromkeys(follow_ups) if ask_ops_answers.detect_intent(f.lower()) != evidence["intent"]]
    if len(follow_ups) < 3:
        follow_ups.append(pick("%15 indirim başabaş adetimi nasıl etkiler?", "How would a 15% discount affect break-even volume?", "Wie beeinflusst ein 15%-Rabatt den Break-even?"))
    follow_ups = follow_ups[:3]

    fallback_label = (
        pick("Canlı Mağaza Verisi", "Live Store Data", "Live-Shop-Daten")
        if is_live_sync
        else (
            pick("Örnek mağaza (demo)", "Sample store (demo)", "Beispiel-Shop (Demo)")
            if is_demo_or_sample
            else (
                pick("Manuel Defter Verisi", "Manual Ledger Data", "Manuelle Buchungen")
                if ledger
                else pick("Mağaza bağlı değil", "No store connected", "Kein Shop verbunden")
            )
        )
    )
    grounding = {
        "analysis_mode": "deterministic_only",
        "advisor_badge": fallback_label,
        "data_mode": "live_grounded" if is_live_sync else ("sample_non_live" if is_demo_or_sample else ("manual_fallback" if ledger else "unavailable_fallback")),
        "live_connected": is_live_sync,
        "is_demo": is_demo_or_sample,
        "used_fallback": not is_live_sync,
        "fallback_label": fallback_label,
        "missing_inputs": missing_inputs,
        "metric_source": metric_source,
        "sources": [s["name"] for s in sources],
    }

    convs = list_conversations(db, email)
    conv = next((c for c in convs if c.get("id") == conversation_id), None) if conversation_id else None
    if not conv:
        conv = {
            "id": f"conv-{secrets.token_hex(5)}",
            "user_email": email,
            "title": (question or "Ask OPS").strip()[:64],
            "messages": [],
            "created_at": _now_iso(),
            "updated_at": _now_iso(),
        }
        convs.insert(0, conv)
    conv["messages"].append({"role": "user", "text": question.strip(), "ts": _now_iso()})
    assistant_msg = {
        "role": "assistant",
        "analysis_mode": "deterministic_only",
        "grounding": grounding,
        "headline": headline,
        "summary": summary,
        "inline_metrics": inline_metrics,
        "findings": findings,
        "evidence": evidence,
        "recommended_actions": rec_actions,
        "sources": sources,
        "follow_ups": follow_ups,
        "ts": _now_iso(),
    }
    conv["messages"].append(assistant_msg)
    conv["updated_at"] = _now_iso()
    _MEM_CONVERSATIONS[email] = convs
    _safe_db_upsert(db, "ops_conversations", conv)
    return {
        "conversation": conv,
        "reply": assistant_msg,
        "analysis_mode": assistant_msg["analysis_mode"],
        "grounding": assistant_msg["grounding"],
    }


def list_growth_timeline(db: Any, email: str, live_profit: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
    rows = _safe_db_select(db, "ops_growth_timeline", email)
    existing = rows if rows is not None else _MEM_TIMELINE.get(email)
    if existing:
        return sorted(existing, key=lambda x: str(x.get("event_date") or ""), reverse=True)
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    connected = bool((live_profit or {}).get("connected"))
    seed = [{
        "id": _tenant_id(email, "tl-baseline"),
        "user_email": email,
        "event_type": "baseline",
        "title": "OPS Operating Baseline Initialized",
        "summary": "Live connected store detected" if connected else "Workspace initialized awaiting first live or manual data baseline.",
        "evidence_text": f"Source: {'Shopify live sync' if connected else 'Account initialization'}",
        "metric_before": "",
        "metric_after": "",
        "verification_status": "observed" if connected else "self_reported",
        "causal_attribution": "observed_only",
        "event_date": today,
        "created_at": _now_iso(),
        "updated_at": _now_iso(),
    }]
    if db is not None:
        return _seed_rows(db, "ops_growth_timeline", email, seed)
    _MEM_TIMELINE[email] = seed
    return list(seed)


def add_growth_timeline_entry(db: Any, email: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    """Merchant-written milestone. Always self-reported: the before/after text is the merchant's own."""
    rec = {
        "id": f"tl-{secrets.token_hex(8)}",
        "user_email": email,
        "event_type": str(payload.get("event_type") or "decision")[:32],
        "title": str(payload.get("title") or "Strategic Decision")[:160],
        "summary": str(payload.get("summary") or "")[:600],
        "evidence_text": str(payload.get("evidence_text") or "Merchant logged")[:400],
        "metric_before": str(payload.get("metric_before") or "")[:64],
        "metric_after": str(payload.get("metric_after") or "")[:64],
        "verification_status": "self_reported",
        "causal_attribution": "observed_only",
        "event_date": str(payload.get("event_date") or datetime.now(timezone.utc).strftime("%Y-%m-%d"))[:32],
        "created_at": _now_iso(),
        "updated_at": _now_iso(),
    }
    _safe_db_upsert(db, "ops_growth_timeline", rec)
    if db is None:
        _MEM_TIMELINE.setdefault(email, []).insert(0, rec)
    return rec


def delete_growth_timeline_entry(db: Any, email: str, entry_id: str) -> None:
    _safe_db_delete(db, "ops_growth_timeline", email, entry_id)
    if email in _MEM_TIMELINE:
        _MEM_TIMELINE[email] = [x for x in _MEM_TIMELINE[email] if x.get("id") != entry_id]


def build_experience_2_bundle(
    db: Any,
    *,
    email: str,
    user_name: str = "",
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
    ads_summary: Optional[Dict[str, Any]] = None,
    ledger_items: Optional[List[Dict[str, Any]]] = None,
    shopify_stores: Optional[List[Dict[str, Any]]] = None,
    upcoming_tax_dates: Optional[List[Dict[str, Any]]] = None,
    lang: str = "en",
    learn: bool = True,
) -> Dict[str, Any]:
    """Unified Experience 2.0 payload powering Overview, Daily Brief, Momentum, Timeline & Onboarding."""
    base = get_coo_v2_state(db, email, live_profit=live_profit, tax_summary=tax_summary, shopify_stores=shopify_stores, lang=lang, learn=learn)
    prefs = get_notification_prefs(db, email)
    lp = live_profit or {}
    pnl = lp.get("pnl") or {}
    connected = bool(lp.get("connected"))
    ledger = ledger_items or []
    stores = shopify_stores or []
    needs_reauth = any(bool(s.get("needs_reauth")) for s in stores)
    tx_prof = (tax_summary or {}).get("profile") or {}
    tx_calc = (tax_summary or {}).get("calculations") or {}
    cur = str(lp.get("currency") or tx_prof.get("currency") or "TRY")
    display_name = (user_name or email.split("@")[0] or "Founder").strip().split(" ")[0]

    summed, left_out = ledger, 0
    if not connected and ledger:
        summed, cur, left_out = analytics_ie_engine.ledger_one_currency(ledger, cur)
    manual_inc = round(sum(float(x.get("amount") or 0) for x in summed if x.get("type") == "income"), 2)
    manual_exp = round(sum(float(x.get("amount") or 0) for x in summed if x.get("type") == "expense"), 2)

    # Upcoming verified events ONLY from real sources (never invented team meetings!)
    upcoming_events: List[Dict[str, Any]] = []
    for d in (upcoming_tax_dates or [])[:3]:
        if isinstance(d, dict) and d.get("title"):
            upcoming_events.append({"date": d.get("date") or d.get("due_date") or "", "title": d["title"], "category": _lang_pick(lang, "Vergi takvimi", "Tax calendar", "Steuerkalender"), "verified": True})
    for a in base["actions"]:
        if a.get("due_date") and a.get("status") not in ("Completed", "Verified", "Dismissed"):
            upcoming_events.append({"date": a["due_date"], "title": a["title"], "category": _lang_pick(lang, "Aksiyon bitiş tarihi", "Action due", "Aktion fällig"), "verified": True})

    # 6-step Onboarding state (UX-220)
    steps = [
        {"step": 1, "key": "connect_store", "done": bool(stores and any(s.get("status") == "connected" for s in stores))},
        {"step": 2, "key": "sync_data", "done": connected},
        {"step": 3, "key": "complete_costs", "done": bool(connected and int(lp.get("estimated_sku_count") or 0) == 0) or len(ledger) > 0},
        {"step": 4, "key": "define_goals", "done": len(base["momentum"]["goals"]) > 0},
        {"step": 5, "key": "first_insight", "done": bool(base["daily_brief"]["items"])},
        {"step": 6, "key": "accept_action", "done": any(a.get("status") in ("Accepted", "In Progress", "Completed", "Verified") for a in base["actions"])},
    ]

    timeline = list_growth_timeline(db, email, live_profit=live_profit)
    convs = list_conversations(db, email)
    journal_notes = list_journal_notes(db, email, limit=250)
    open_reminders = get_journal_due_reminders(journal_notes)
    due_reminders = get_journal_due_reminders(journal_notes, ref_date=_today_yyyy_mm_dd(prefs.get("timezone_name")))
    decision_comparisons = compare_journal_decisions_with_outcomes(journal_notes, live_profit=live_profit, tax_summary=tax_summary)
    for rem in open_reminders[:4]:
        upcoming_events.append({
            "date": str(rem.get("reminder_at") or rem.get("target_date") or "").replace("T", " ")[:16],
            "title": rem.get("title") or (rem.get("body") or "")[:64] or "Reminder",
            "category": _lang_pick(lang, *_REMINDER_LABELS.get(rem.get("recurrence") or "none", _REMINDER_LABELS["none"])),
            "note_id": rem.get("id"),
            "verified": True,
        })
    upcoming_events.sort(key=lambda e: str(e["date"]) or "9999")
    brief_block = dict(base["daily_brief"])
    brief_block["due_reminders"] = due_reminders[:6]
    if due_reminders:
        top_rem = due_reminders[0]
        brief_items = list(brief_block.get("items") or [])
        brief_items.insert(0, {
            "domain": "journal",
            "severity": "medium",
            "title": _lang_pick(
                lang,
                f"Hatırlatıcı ({top_rem.get('target_date')}): {top_rem.get('title') or (top_rem.get('body') or '')[:48]}",
                f"Reminder ({top_rem.get('target_date')}): {top_rem.get('title') or (top_rem.get('body') or '')[:48]}",
                f"Erinnerung ({top_rem.get('target_date')}): {top_rem.get('title') or (top_rem.get('body') or '')[:48]}",
            ),
            "metric_value": top_rem.get("target_time") or top_rem.get("target_date") or "",
            "next_action": _lang_pick(lang, "İşletme Günlüğünden tamamla veya aksiyona dönüştür.", "Complete or promote inside Business Journal.", "Im Business Journal abschließen."),
            "note_id": top_rem.get("id"),
            "source": "journal_reminder",
        })
        brief_block["items"] = brief_items[:6]

    bm_bundle: Dict[str, Any] = {}
    try:
        import analytics_ie_engine as ie
        bm_bundle = ie.compute_business_mind_nodes(
            live_profit={"connected": connected, "currency": cur, "revenue": pnl.get("net_sales"), "net_profit": pnl.get("net_profit"), "profit_margin": pnl.get("net_margin_pct"), "orders_count": pnl.get("orders"), "ltv_summary": lp.get("ltv_summary")},
            tax_summary=tax_summary,
            living_memory=base.get("living_memory"),
            lang=lang,
        )
    except Exception:
        bm_bundle = {}

    is_demo = bool(lp.get("demo"))
    prev = lp.get("previous_pnl") or {}
    cur_period = lp.get("current_period_pnl") or pnl
    rev_cur = pnl.get("net_sales") if connected else (manual_inc if ledger else None)
    prof_cur = pnl.get("net_profit") if connected else (round(manual_inc - manual_exp, 2) if ledger else None)
    has_prev = bool(connected and prev and prev.get("net_sales"))
    rev_cmp, prof_cmp, margin_cmp = cur_period.get("net_sales"), cur_period.get("net_profit"), cur_period.get("net_margin_pct")
    rev_delta = round(((float(rev_cmp or 0) - float(prev.get("net_sales") or 0)) / max(1.0, float(prev.get("net_sales") or 1))) * 100, 1) if has_prev and rev_cmp is not None else None
    prof_delta = round(((float(prof_cmp or 0) - float(prev.get("net_profit") or 0)) / max(1.0, abs(float(prev.get("net_profit") or 1)))) * 100, 1) if has_prev and prof_cmp is not None and prev.get("net_profit") is not None else None
    margin_delta = round(float(margin_cmp or 0) - float(prev.get("net_margin_pct") or 0), 1) if has_prev and margin_cmp is not None and prev.get("net_margin_pct") is not None else None
    monthly_series = list((lp.get("demand_forecast") or {}).get("monthly_series") or [])

    return {
        "philosophy": "Understand. Act. Grow.",
        "tagline": "Your business. Your decisions. Your future. All in sight.",
        "user": {"name": display_name, "email": email, "is_demo": is_demo},
        "is_demo": is_demo,
        "monthly_series": monthly_series,
        "currency": cur,
        "connected": connected,
        "needs_reauth": needs_reauth,
        "kpis": {
            "revenue": rev_cur,
            "net_profit": prof_cur,
            "margin_pct": pnl.get("net_margin_pct") if connected else (round(((manual_inc - manual_exp) / manual_inc) * 100, 1) if manual_inc > 0 else None),
            "orders": pnl.get("orders") if connected else None,
            "gift_card_orders": pnl.get("gift_card_orders") if connected else None,
            "total_orders": pnl.get("total_orders", pnl.get("orders")) if connected else None,  # with refunded and cancelled ones, as the store counts
            "cash_reserve": tx_prof.get("reserve_saved") if tx_prof else None,
            "tax_gap": tx_calc.get("reserve_gap") if tx_calc else None,
            "tax_currency": tx_prof.get("currency") or cur,
            "profit_basis": pnl.get("profit_basis", "contribution") if connected else "ledger",
            "records_left_out": left_out,
            "source": "demo" if is_demo else ("live" if connected else ("manual" if ledger else "unavailable")),
            "period_comparison_available": has_prev,
            "revenue_delta_pct": rev_delta,
            "profit_delta_pct": prof_delta,
            "margin_delta_pp": margin_delta,
            "monthly_series": monthly_series,
        },
        "daily_brief": brief_block,
        "actions": base["actions"],
        "memory": base["memory"],
        "living_memory": base.get("living_memory"),
        "business_mind": bm_bundle,
        "journal": {
            "notes": journal_notes,
            "due_reminders": due_reminders,
            "decision_comparisons": decision_comparisons,
            "count": len(journal_notes),
        },
        "momentum": base["momentum"],
        "timeline": timeline,
        "conversations": convs,
        "upcoming_events": upcoming_events,
        "preferences": {**prefs, "my_ops": get_my_ops(db, email)},
        "onboarding": {
            "steps": steps,
            "completed_count": sum(1 for s in steps if s["done"]),
            "total_steps": len(steps),
            "all_done": all(s["done"] for s in steps),
        },
    }


# ─────────────────────────────────────────────
# OPS HQ QUALITY CONTROL (PLAYWRIGHT & CI QA)
# ─────────────────────────────────────────────

_MEM_QA_RUNS: List[Dict[str, Any]] = []
_MEM_QA_DEFECTS: List[Dict[str, Any]] = []


def _sanitize_qa_text(val: Any) -> str:
    import re
    s = str(val or "")
    s = re.sub(r"Bearer\s+[A-Za-z0-9\-_\.=]+", "Bearer [REDACTED]", s, flags=re.IGNORECASE)
    s = re.sub(r"eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+", "[JWT_REDACTED]", s)
    s = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[EMAIL_REDACTED]", s)
    return s[:600]


def record_qa_run_and_defects(db: Any, payload: Dict[str, Any]) -> Dict[str, Any]:
    run_id = str(payload.get("run_id") or f"qa-{secrets.token_hex(6)}")
    defects_in = payload.get("defects") if isinstance(payload.get("defects"), list) else []
    sanitized_defects = []
    for idx, d in enumerate(defects_in[:100]):
        if not isinstance(d, dict):
            continue
        rec = {
            "id": str(d.get("id") or f"def-{secrets.token_hex(5)}"),
            "run_id": run_id,
            "defect_key": _sanitize_qa_text(d.get("defect_key") or f"{d.get('category','qa')}::{idx}")[:80],
            "category": _sanitize_qa_text(d.get("category") or "functional")[:40],
            "severity": str(d.get("severity") or "medium").lower()[:20],
            "title": _sanitize_qa_text(d.get("title") or "QA Defect")[:180],
            "detail": _sanitize_qa_text(d.get("detail") or ""),
            "screen_id": _sanitize_qa_text(d.get("screen_id") or "")[:32],
            "github_issue_url": str(d.get("github_issue_url") or "")[:300],
            "status": "open",
            "created_at": _now_iso(),
            "updated_at": _now_iso(),
        }
        sanitized_defects.append(rec)
        existing = next((x for x in _MEM_QA_DEFECTS if x.get("defect_key") == rec["defect_key"] and x.get("status") == "open"), None)
        if existing:
            existing["updated_at"] = _now_iso()
            existing["detail"] = rec["detail"]
            existing["run_id"] = run_id
            if rec["github_issue_url"]:
                existing["github_issue_url"] = rec["github_issue_url"]
        else:
            _MEM_QA_DEFECTS.insert(0, rec)
            if db is not None:
                try:
                    db.table("ops_qa_defects").upsert(rec).execute()
                except Exception:
                    pass

    raw_summary = payload.get("summary") if isinstance(payload.get("summary"), dict) else {}
    run_rec = {
        "id": run_id,
        "run_source": _sanitize_qa_text(payload.get("run_source") or "github_actions")[:40],
        "commit_sha": _sanitize_qa_text(payload.get("commit_sha") or "")[:40],
        "target_url": _sanitize_qa_text(payload.get("target_url") or "")[:200],
        "status": "failed" if sanitized_defects or payload.get("status") == "failed" else "passed",
        "summary": raw_summary,
        "defects": sanitized_defects,
        "screenshots": [_sanitize_qa_text(s.get("name") or s)[:160] if isinstance(s, dict) else _sanitize_qa_text(s)[:160] for s in (payload.get("screenshots") or [])[:60]],
        "created_at": _now_iso(),
    }
    _MEM_QA_RUNS.insert(0, run_rec)
    if len(_MEM_QA_RUNS) > 30:
        _MEM_QA_RUNS[:] = _MEM_QA_RUNS[:30]
    if db is not None:
        try:
            db.table("ops_qa_runs").upsert(run_rec).execute()
        except Exception:
            pass
    return run_rec


def list_qa_overview(db: Any) -> Dict[str, Any]:
    if db is not None:
        try:
            r_res = db.table("ops_qa_runs").select("*").order("created_at", desc=True).limit(15).execute()
            if r_res.data:
                _MEM_QA_RUNS[:] = list(r_res.data)
            d_res = db.table("ops_qa_defects").select("*").order("updated_at", desc=True).limit(100).execute()
            if d_res.data:
                _MEM_QA_DEFECTS[:] = list(d_res.data)
        except Exception:
            pass
    return {
        "runs": list(_MEM_QA_RUNS[:15]),
        "defects": list(_MEM_QA_DEFECTS[:100]),
        "open_defects_count": sum(1 for d in _MEM_QA_DEFECTS if d.get("status") == "open"),
    }


def update_qa_defect_status(db: Any, defect_id: str, new_status: str) -> Dict[str, Any]:
    if new_status not in ("open", "resolved", "ignored"):
        raise ValueError("Invalid defect status")
    now = _now_iso()
    for d in _MEM_QA_DEFECTS:
        if d.get("id") == defect_id:
            d["status"] = new_status
            d["updated_at"] = now
            if db is not None:
                try:
                    db.table("ops_qa_defects").update({"status": new_status, "updated_at": now}).eq("id", defect_id).execute()
                except Exception:
                    pass
            return d
    raise KeyError("Defect not found")


# ─────────────────────────────────────────────
# OPS QUICK NOTE & OPS BUSINESS JOURNAL
# ─────────────────────────────────────────────

JOURNAL_CATEGORIES = {"general", "decision", "finance", "product", "marketing", "inventory", "tax", "reminder"}
JOURNAL_RECURRENCES = {"none", "daily", "weekly", "monthly"}
_DATE_YYYY_MM_DD = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _today_yyyy_mm_dd(tz_name: Optional[str] = "Europe/Istanbul") -> str:
    """Today where the merchant is: with UTC, notes written after midnight in Istanbul landed on yesterday."""
    try:
        zone: Any = ZoneInfo(str(tz_name or "Europe/Istanbul"))
    except Exception:
        zone = timezone.utc
    return datetime.now(zone).strftime("%Y-%m-%d")


def _next_occurrence(day: str, recurrence: str) -> str:
    d = datetime.strptime(day, "%Y-%m-%d").date()
    if recurrence != "monthly":
        return (d + timedelta(days=1 if recurrence == "daily" else 7)).isoformat()
    year, month = d.year + d.month // 12, d.month % 12 + 1
    last = calendar.monthrange(year, month)[1]
    # A month-end reminder stays at month end (31 Jan, 28 Feb, 31 Mar); any other keeps its day.
    is_month_end = d.day == calendar.monthrange(d.year, d.month)[1]
    return d.replace(year=year, month=month, day=last if is_month_end else min(d.day, last)).isoformat()


def _normalize_target_date(raw: Optional[str]) -> str:
    s = str(raw or "").strip()[:10]
    if s and _DATE_YYYY_MM_DD.match(s):
        return s
    return _today_yyyy_mm_dd()


def list_journal_notes(
    db: Any,
    email: str,
    *,
    date_from: str = "",
    date_to: str = "",
    category: str = "",
    q: str = "",
    limit: int = 250,
    ) -> List[Dict[str, Any]]:
    clean_email = (email or "").lower().strip()
    if db is not None:
        rows = _safe_db_select(db, "ops_journal_notes", clean_email)
        items = list(rows) if rows is not None else []
        if rows is not None:
            _MEM_JOURNAL[clean_email] = list(items)
    else:
        items = list(_MEM_JOURNAL.get(clean_email, []))

    df = (date_from or "").strip()[:10]
    dt = (date_to or "").strip()[:10]
    cat = (category or "").strip().lower()
    kw = (q or "").strip().lower()
    out: List[Dict[str, Any]] = []
    for n in items:
        if (n.get("user_email") or clean_email).lower().strip() != clean_email:
            continue
        td = str(n.get("target_date") or "")[:10]
        if df and td < df:
            continue
        if dt and td > dt:
            continue
        if cat and cat != "all" and str(n.get("category") or "").lower() != cat:
            continue
        if kw:
            hay = " ".join([
                str(n.get("title") or ""),
                str(n.get("body") or ""),
                str(n.get("linked_entity_label") or ""),
                str(n.get("category") or ""),
            ]).lower()
            if kw not in hay:
                continue
        out.append(n)
    out.sort(key=lambda x: (1 if x.get("pinned") else 0, str(x.get("target_date") or ""), str(x.get("created_at") or "")), reverse=True)
    return out[: max(1, min(int(limit or 250), 5000))]


def upsert_journal_note(db: Any, email: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    clean_email = (email or "").lower().strip()
    rows = list_journal_notes(db, clean_email, limit=500)
    note_id = str(payload.get("id") or "").strip()[:64]
    cid = str(payload.get("client_request_id") or "").strip()[:80]
    if not note_id and cid:
        for ex in rows:
            if ex.get("client_request_id") == cid:
                return ex

    existing = None
    if note_id:
        existing = next((r for r in rows if r.get("id") == note_id and r.get("user_email", clean_email) == clean_email), None)
        if existing is None:
            raise KeyError("Journal note not found")

    title = str(payload.get("title") if payload.get("title") is not None else (existing.get("title") if existing else "")).strip()[:160]
    body = str(payload.get("body") if payload.get("body") is not None else (existing.get("body") if existing else "")).strip()[:4000]
    if not title and not body:
        raise ValueError("Not başlığı veya içeriği gereklidir.")

    cat = str(payload.get("category") if payload.get("category") is not None else (existing.get("category") if existing else "general")).strip().lower()
    if cat not in JOURNAL_CATEGORIES:
        cat = "general"
    rec = str(payload.get("recurrence") if payload.get("recurrence") is not None else (existing.get("recurrence") if existing else "none")).strip().lower()
    if rec not in JOURNAL_RECURRENCES:
        rec = "none"

    target_date = _normalize_target_date(payload.get("target_date") if payload.get("target_date") is not None else (existing.get("target_date") if existing else None))
    target_time = str(payload.get("target_time") if payload.get("target_time") is not None else (existing.get("target_time") if existing else "")).strip()[:16]
    tz_name = str(payload.get("timezone_name") if payload.get("timezone_name") is not None else (existing.get("timezone_name") if existing else "Europe/Istanbul")).strip()[:64] or "Europe/Istanbul"
    reminder_at = str(payload.get("reminder_at") if payload.get("reminder_at") is not None else (existing.get("reminder_at") if existing else "")).strip()[:32]
    if cat == "reminder" and not reminder_at:
        reminder_at = f"{target_date}T{target_time or '09:00'}"

    now_iso = _now_iso()
    item = {
        "id": existing["id"] if existing else f"jrn-{secrets.token_hex(6)}",
        "user_email": clean_email,
        "title": title or body.splitlines()[0][:60],
        "body": body,
        "category": cat,
        "target_date": target_date,
        "target_time": target_time,
        "timezone_name": tz_name,
        "reminder_at": reminder_at,
        "recurrence": rec,
        "reminder_completed": bool(payload.get("reminder_completed")) if "reminder_completed" in payload else bool(existing.get("reminder_completed") if existing else False),
        "pinned": bool(payload.get("pinned")) if "pinned" in payload else bool(existing.get("pinned") if existing else False),
        "allow_ai_context": bool(payload.get("allow_ai_context")) if "allow_ai_context" in payload else bool(existing.get("allow_ai_context") if existing else False),
        "linked_entity_type": str(payload.get("linked_entity_type") if payload.get("linked_entity_type") is not None else (existing.get("linked_entity_type") if existing else "")).strip()[:32],
        "linked_entity_id": str(payload.get("linked_entity_id") if payload.get("linked_entity_id") is not None else (existing.get("linked_entity_id") if existing else "")).strip()[:80],
        "linked_entity_label": str(payload.get("linked_entity_label") if payload.get("linked_entity_label") is not None else (existing.get("linked_entity_label") if existing else "")).strip()[:120],
        "converted_action_id": str(existing.get("converted_action_id") or "") if existing else "",
        "converted_memory_id": str(existing.get("converted_memory_id") or "") if existing else "",
        "client_request_id": cid or (str(existing.get("client_request_id") or "") if existing else ""),
        "created_at": str(existing.get("created_at") or now_iso) if existing else now_iso,
        "updated_at": now_iso,
    }
    if db is not None:
        _safe_db_upsert(db, "ops_journal_notes", item)
    mem_rows = _MEM_JOURNAL.setdefault(clean_email, [])
    mem_rows[:] = [r for r in mem_rows if r.get("id") != item["id"]]
    mem_rows.insert(0, item)
    return item


def delete_journal_note(db: Any, email: str, note_id: str) -> None:
    clean_email = (email or "").lower().strip()
    rows = list_journal_notes(db, clean_email, limit=500)
    if not any(r.get("id") == note_id for r in rows):
        raise KeyError("Journal note not found")
    if db is not None:
        _safe_db_delete(db, "ops_journal_notes", clean_email, note_id)
    if clean_email in _MEM_JOURNAL:
        _MEM_JOURNAL[clean_email] = [n for n in _MEM_JOURNAL[clean_email] if n.get("id") != note_id]


def complete_journal_reminder(db: Any, email: str, note_id: str, completed: bool = True) -> Dict[str, Any]:
    clean_email = (email or "").lower().strip()
    rows = list_journal_notes(db, clean_email, limit=500)
    target = next((r for r in rows if r.get("id") == note_id), None)
    if not target:
        raise KeyError("Journal note not found")
    rec = str(target.get("recurrence") or "none").lower()
    next_occ = ""
    patch: Dict[str, Any] = {"id": note_id, "reminder_completed": bool(completed)}
    if completed and rec in ("daily", "weekly", "monthly"):
        # Move past today: finishing a reminder that was three days late must not leave the next one overdue too.
        today = _today_yyyy_mm_dd(target.get("timezone_name"))
        next_occ = _next_occurrence(_normalize_target_date(target.get("target_date")), rec)
        while next_occ <= today:
            next_occ = _next_occurrence(next_occ, rec)
        patch["target_date"] = next_occ
        patch["reminder_at"] = f"{next_occ}T{target.get('target_time') or '09:00'}"
        patch["reminder_completed"] = False
    updated = upsert_journal_note(db, clean_email, patch)
    if next_occ:
        updated = {**updated, "next_occurrence_date": next_occ}
    return updated


def promote_journal_note(db: Any, email: str, note_id: str, target: str = "action") -> Dict[str, Any]:
    clean_email = (email or "").lower().strip()
    tgt = (target or "action").strip().lower()
    if tgt not in ("action", "memory"):
        raise ValueError("Promote target must be 'action' or 'memory'.")
    rows = list_journal_notes(db, clean_email, limit=500)
    note = next((r for r in rows if r.get("id") == note_id), None)
    if not note:
        raise KeyError("Journal note not found")

    if tgt == "action":
        act = upsert_action_item_extended(
            db,
            clean_email,
            {
                "title": note.get("title") or (note.get("body") or "")[:90],
                "category": "Profit" if note.get("category") in ("finance", "product", "decision") else "Risk",
                "description": (note.get("body") or "")[:500],
                "suggested_action": f"Journal note ({note.get('target_date')}): {note.get('title')}",
                "due_date": note.get("target_date") or "",
                "target_page": "insights",
            },
        )
        note["converted_action_id"] = act["id"]
        note["updated_at"] = _now_iso()
        if db is not None:
            _safe_db_upsert(db, "ops_journal_notes", note)
        return {"note": note, "action": act}

    # Explicit user conversion into Living Memory (requires non-PII check inside upsert_coo_memory)
    mem = upsert_coo_memory(
        clean_email,
        "decision_history" if note.get("category") == "decision" else "business_profile",
        note.get("title") or "Journal Entry",
        (note.get("body") or note.get("title") or "")[:900],
        provenance="merchant_provided",
        db=db,
    )
    note["converted_memory_id"] = mem["id"]
    note["allow_ai_context"] = True
    note["updated_at"] = _now_iso()
    if db is not None:
        _safe_db_upsert(db, "ops_journal_notes", note)
    return {"note": note, "memory": mem}


def get_journal_due_reminders(notes: List[Dict[str, Any]], *, ref_date: str = "") -> List[Dict[str, Any]]:
    rems = [
        n
        for n in (notes or [])
        if not n.get("reminder_completed") and (bool(n.get("reminder_at")) or n.get("category") == "reminder")
        and (not ref_date or str(n.get("target_date") or "") <= ref_date)
    ]
    rems.sort(key=lambda x: (str(x.get("target_date") or "9999-99-99"), str(x.get("target_time") or "23:59")))
    return rems


def compare_journal_decisions_with_outcomes(
    notes: List[Dict[str, Any]],
    *,
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    today = _today_yyyy_mm_dd()
    lp = live_profit or {}
    pnl = lp.get("pnl") or {}
    cur = str(lp.get("currency") or "TRY")
    out: List[Dict[str, Any]] = []
    kinds = ("decision", "finance", "marketing", "product")
    daily = (lp.get("demand_forecast") or {}).get("daily_actuals") or [] if lp.get("connected") else []
    days = {n.get("id"): str(n.get("target_date") or "")[:10] for n in notes or [] if n.get("category") in kinds}
    for n in (notes or []):
        if n.get("category") not in kinds:
            continue
        td = str(n.get("target_date") or "")[:10]
        if td and td <= today:
            out.append({
                "note_id": n.get("id"),
                "decision_title": n.get("title"),
                "decision_date": td,
                "category": n.get("category"),
                "linked_entity": n.get("linked_entity_label") or "",
                "effect": decision_effect.compare(td, daily, [d for i, d in days.items() if i != n.get("id")]) if daily else None,
                "realized_snapshot": {
                    "connected": bool(lp.get("connected")),
                    "currency": cur,
                    "revenue": pnl.get("net_sales") if lp.get("connected") else None,
                    "net_profit": pnl.get("net_profit") if lp.get("connected") else None,
                    "margin_pct": pnl.get("net_margin_pct") if lp.get("connected") else None,
                },
            })
    return out[:15]




# ─────────────────────────────────────────────
# OPS CIRCLE (ISSUE #19) lives in ops_circle.py. Older callers keep their import path.
# ─────────────────────────────────────────────

def _member_code(email: str) -> str:
    """Keyed with the server's secret: with a plain hash, anyone who knows an address could work out who a member is.
    Stored names stay when that secret is replaced; only names not stored yet change."""
    return hmac.new(os.environ.get("JWT_SECRET", "").encode(), f"ops-circle:{(email or '').lower().strip()}".encode(), hashlib.sha256).hexdigest()[:8]


def __getattr__(name: str) -> Any:
    if "circle" in name.lower() and not name.startswith("__"):
        import ops_circle
        return getattr(ops_circle, name)
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
