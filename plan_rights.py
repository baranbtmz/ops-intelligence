"""What each package opens, decided on the server. Approved by the owner on 2026-12-31.

- `NEEDS` names the smallest package per function, `ROUTES` the addresses that belong to it. Everything not named here is open to all.
- Never behind a package: reading, downloading and deleting one's own records, privacy, security, language and appearance.
- Accounts that already paid when the rules began keep what they had for as long as they stay on that package (`begin`).
- The Standard package sees its own store's real sales, orders and refunds of the last 30 days. Profit, products and customers are not
  sent to it at all (`basic_view`), so nothing on the screen has to hide them."""
from __future__ import annotations

from datetime import datetime, timedelta
import logging
import re
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo

import pandas as pd

import ops_hq_v2

logger = logging.getLogger("ops")
ORDER = ("free", "starter", "growth", "scale")
WINDOW_DAYS = 30
NEEDS = {
    "history": "starter", "profit": "starter", "records": "starter", "layout": "starter", "stock": "starter", "tax": "starter",
    "daily_mail": "starter", "pdf": "starter", "ask": "starter", "ai_brief": "starter",
    "finance_coach": "growth", "simulator": "growth", "campaigns": "growth", "forecast": "growth", "channels": "growth",
    "ad_coach": "scale", "risk_radar": "scale", "automations": "scale", "benchmark": "scale",
}
INSIGHTS = {"financial": "profit", "product": "profit", "customer": "profit", "inventory": "stock", "tax": "tax", "forecasting": "forecast", "simulator": "simulator", "market": "benchmark"}
AI_MODES = {
    "parse_entry": "records", "overview_brief": "ai_brief", "action_plan": "ai_brief", "report_narrative": "ai_brief",
    "finance_audit": "finance_coach", "cashflow_guard": "finance_coach", "pricing_optimizer": "simulator",
    "customer_outreach": "campaigns", "cohort_campaign": "campaigns", "forecast": "forecast", "ad_roas_coach": "ad_coach", "risk_radar": "risk_radar",
}
ROUTES = [(m, re.compile(p + "$"), f) for m, p, f in [
    ("POST", r"/ledger/items|/profit/(config|sku|sku/bulk|channel-profile)|/ads/entry|/finance/scan-invoice", "records"),
    ("POST", r"/exp2/(fixed-costs|actions|timeline)|/v2/coo/(memory|memory/sync|memory/auto-learn|memory/[^/]+/decision|actions/[^/]+|momentum|journal|journal/[^/]+/(complete-reminder|promote))|/cobuild/ai-memory", "records"),
    ("POST", r"/exp2/supply/[^/]+", "stock"),
    ("POST", r"/tax/(preview|scenarios|profile)", "tax"),
    ("GET", r"/exp2/(profit-statement|order-report)", "profit"),
    ("POST", r"/exp2/(plan|scenarios)|/v2/coo/scenario", "simulator"),
    ("POST", r"/cobuild/automations(/evaluate|/[^/]+/toggle)?", "automations"),
    ("GET", r"/cobuild/benchmark|/v2/circle/compare", "benchmark"),
    ("POST", r"/cobuild/benchmark/consent", "benchmark"),
    ("POST", r"/exp2/ask|/ai/ask", "ask"),
    ("POST", r"/(report|analysis)/pdf", "pdf"),
    ("POST", r"/digest/send-now", "daily_mail"),
    ("PUT", r"/exp2/logo", "layout"),
]]
KEPT_KEY, BEGUN_KEY, SYSTEM = "plan_kept", "plan_rules_begun", "system@ops.internal"


def level(plan: str) -> int:
    """`pro` is an old package that sits where Growth is today."""
    plan = "growth" if plan == "pro" else str(plan or "").lower()
    return ORDER.index(plan) if plan in ORDER else 0


def begin(db: Any) -> int:
    """Once, when the rules first run: remember which accounts were already paying, and for what. Safe to run again."""
    if ops_hq_v2.state_get(db, SYSTEM, BEGUN_KEY).get("at"):
        return 0
    paying = [r for r in db.table("users").select("email,plan").execute().data or [] if str(r.get("plan") or "free").lower() not in ("", "free")]
    for r in paying:
        ops_hq_v2.state_put(db, r["email"], KEPT_KEY, {"plan": str(r["plan"]).lower()})
    ops_hq_v2.state_put(db, SYSTEM, BEGUN_KEY, {"at": datetime.utcnow().isoformat() + "Z", "accounts": len(paying)})
    return len(paying)


class Rights:
    def __init__(self, plan: str, kept: bool = False, known: bool = True):
        self.plan, self.kept, self.known = plan, kept, known

    def has(self, feature: str) -> bool:
        return self.kept or not self.known or level(self.plan) >= ORDER.index(NEEDS[feature])

    def public(self) -> Dict[str, Any]:
        """For the screens: only what is closed, and which package opens it."""
        return {"plan": self.plan, "closed": {f: p for f, p in NEEDS.items() if not self.has(f)}, "window_days": None if self.has("history") else WINDOW_DAYS}


OPEN = Rights("scale")


def of(db: Any, email: str) -> Rights:
    """Read on every use, so a new package counts at once. An account that cannot be read is not limited: the figures are its own."""
    try:
        rows = db.table("users").select("plan").eq("email", email).limit(1).execute().data or []
        if not rows or "plan" not in rows[0]:
            return Rights("free", known=False)
        plan = str(rows[0].get("plan") or "free").lower()
        if level(plan) in (0, len(ORDER) - 1):
            return Rights(plan)
        return Rights(plan, kept=ops_hq_v2.state_get(db, email, KEPT_KEY).get("plan") == plan)
    except Exception as exc:
        logger.warning("Plan rights could not be read: %s", type(exc).__name__)
        return Rights("free", known=False)


def feature_of(method: str, path: str) -> Optional[str]:
    if method == "GET" and path.startswith("/exp2/insights/"):
        return INSIGHTS.get(path.rsplit("/", 1)[1].strip().lower())
    return next((f for m, p, f in ROUTES if m == method and p.match(path)), None)


_NAMES = {
    "history": ("Bütün dönem", "The full period", "Der gesamte Zeitraum"), "profit": ("Kâr, ürün ve müşteri dökümü", "The profit, product and customer breakdown", "Die Gewinn-, Produkt- und Kundenübersicht"),
    "records": ("Kayıt ekleme", "Adding records", "Das Erfassen von Einträgen"), "layout": ("Paneli kişiselleştirme", "Arranging your workspace", "Das Anpassen des Arbeitsbereichs"),
    "stock": ("Stok ve sipariş önerisi", "Stock and order advice", "Die Bestands- und Bestellberatung"), "tax": ("Vergi kasası", "The tax vault", "Der Steuertresor"),
    "daily_mail": ("Günlük özet e-postası", "The daily summary e-mail", "Die tägliche Zusammenfassung per E-Mail"), "pdf": ("PDF rapor", "The PDF report", "Der PDF-Bericht"),
    "ask": ("Mağazana özel cevaplar", "Answers about your own store", "Antworten zu Ihrem Shop"), "ai_brief": ("Yapay zekâ özeti", "The AI summary", "Die KI-Zusammenfassung"),
    "finance_coach": ("Finans koçu", "The finance coach", "Der Finanzcoach"), "simulator": ("Fiyat ve başabaş simülatörü", "The price and break-even simulator", "Der Preis- und Break-even-Simulator"),
    "campaigns": ("Kampanya stüdyosu", "The campaign studio", "Das Kampagnenstudio"), "forecast": ("30 günlük tahmin", "The 30-day forecast", "Die 30-Tage-Prognose"),
    "channels": ("Kanal kârlılığı karşılaştırması", "The channel profit comparison", "Der Gewinnvergleich der Kanäle"), "ad_coach": ("Reklam ve ROAS koçu", "The ad and ROAS coach", "Der Werbe- und ROAS-Coach"),
    "risk_radar": ("Risk radarı", "The risk radar", "Der Risikoradar"), "automations": ("Otomasyonlar", "Automations", "Automationen"), "benchmark": ("Sektör kıyası", "The peer benchmark", "Der Branchenvergleich"),
}


def refusal(feature: str, lang: str) -> Dict[str, Any]:
    plan = NEEDS[feature].capitalize()
    tr, en, de = _NAMES[feature]
    text = {
        "tr": f"{tr} {plan} paketiyle açılır. Kayıtların olduğu gibi duruyor.",
        "de": f"{de} ist ab dem Tarif {plan} verfügbar. Ihre Daten bleiben unverändert.",
    }.get(lang, f"{en} comes with the {plan} plan. Your records stay as they are.")
    return {"detail": text, "code": "plan_required", "feature": feature, "plan": NEEDS[feature]}


def recent_orders(orders: Optional[pd.DataFrame], time_zone: str) -> Optional[pd.DataFrame]:
    """Today and the 29 days before it, by the store's own calendar."""
    if orders is None or orders.empty or "created_at" not in orders.columns:
        return orders
    try:
        zone = ZoneInfo(time_zone or "UTC")
    except (KeyError, ValueError):
        zone = ZoneInfo("UTC")
    first = datetime.now(zone).date() - timedelta(days=WINDOW_DAYS - 1)
    days = pd.to_datetime(orders["created_at"], utc=True, errors="coerce").dt.tz_convert(zone).dt.date
    return orders[[d is not pd.NaT and d >= first for d in days]]


_PNL = ("total_orders", "orders", "refunded_orders", "gift_card_orders", "gross_revenue", "refunded_amount", "net_sales", "sales_tax", "gift_card_sales")


def basic_view(lp: Dict[str, Any]) -> Dict[str, Any]:
    """The Standard package's figures. A list of what goes out, not of what is removed: something new stays private by itself."""
    pnl = lp.get("pnl") or {}
    out: Dict[str, Any] = {k: lp.get(k) for k in (
        "shop_domain", "currency", "time_zone", "data_notes", "connected", "data_source", "freshness_at", "customers_auth_ok", "customers_auth_error",
        "shopify_read", "connected_channels", "sync_error", "sync_errors", "estimated_sku_count", "cost_item_count", "catalogue_products") if k in lp}
    out["plan_window_days"] = WINDOW_DAYS
    if not lp.get("connected"):
        return {**out, "pnl": {}, "skus": [], "customers": []}
    sold: List[Dict[str, Any]] = sorted((s for s in lp.get("skus") or [] if (s.get("units_sold") or 0) > 0), key=lambda s: -s["units_sold"])
    actuals = (lp.get("demand_forecast") or {}).get("daily_actuals") or []
    return {
        **out,
        "sales_window_days": WINDOW_DAYS,
        "pnl": {**{k: pnl.get(k) for k in _PNL}, "net_profit": None, "net_margin_pct": None, "ad_spend": None, "profit_basis": pnl.get("profit_basis")},
        "top_product": {"title": sold[0].get("title"), "units": sold[0].get("units_sold")} if sold else None,
        "skus": [], "sku_count": lp.get("sku_count"), "product_count": lp.get("product_count"), "customers": [], "cohorts": [], "transactions": [], "return_bleed_skus": [],
        "channel_breakdown": [], "store_breakdown": [], "channel_arbitrage": [], "channel_profiles": {}, "config": lp.get("config") or {},
        "ltv_summary": {"total_unique_customers": None, "data_available": False, "customers_auth_ok": False, "repeat_rate_pct": None, "avg_ltv": None},
        "customer_insights": {"available": False, "reason": "plan"},
        "demand_forecast": {"status": "plan", "horizons": [], "sku_demand": [], "monthly_series": [], "daily_actuals": [{k: d.get(k) for k in ("date", "revenue", "orders") if k in d} for d in actuals][-WINDOW_DAYS:]},
    }
