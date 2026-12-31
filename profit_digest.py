"""
OPS Intelligence — SKU Profitability (COGS), Multi-Channel Ads (Google & TikTok),
Customer LTV / Cohort Engine, and Daily Net Profit & ROAS Digest.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
import math
import pandas as pd
import requests as req_lib
import ad_daily
import customer_insights
import fx_rates
import order_report
import supply_plan
from analytics_ie_engine import forecast_demand, order_advice
from commerce_model import fmt_num, order_count
from data_layer import kept_units
from fastapi import HTTPException


DEFAULT_PROFIT_CONFIG = {
    "default_cogs_pct": 35.0,
    "shipping_per_order": 0.0,
    "gateway_fee_pct": 2.9,
    "gateway_fee_fixed": 0.30,
    "currency": "USD",
}

DEFAULT_CHANNEL_FEE_PROFILES: Dict[str, Dict[str, float]] = {
    "shopify":     {"commission_pct": 2.9,  "withholding_pct": 0.0, "fixed_fee": 0.30, "shipping_per_order": 0.0},
    "trendyol":    {"commission_pct": 21.0, "withholding_pct": 1.0, "fixed_fee": 8.50, "shipping_per_order": 85.0},
    "hepsiburada": {"commission_pct": 18.0, "withholding_pct": 1.0, "fixed_fee": 6.00, "shipping_per_order": 85.0},
    "amazon":      {"commission_pct": 15.0, "withholding_pct": 0.0, "fixed_fee": 0.00, "shipping_per_order": 4.50},
    "etsy":        {"commission_pct": 9.5,  "withholding_pct": 0.0, "fixed_fee": 0.45, "shipping_per_order": 0.0},
    "woocommerce": {"commission_pct": 2.9,  "withholding_pct": 0.0, "fixed_fee": 0.30, "shipping_per_order": 0.0},
}


def _safe_float(val: Any, default: float = 0.0) -> float:
    try:
        num = float(val)
        return num if math.isfinite(num) else default
    except (TypeError, ValueError):
        return default


def _order_ref(order: Dict[str, Any]) -> str:
    # Shopify order names already start with "#"; other channels send a bare number.
    return "#" + str(order.get("order_number") or order.get("order_id") or "").lstrip("#")


def extract_store_profit_defaults(
    sku_configs: List[Dict[str, Any]],
) -> tuple[Dict[str, Any], Dict[str, Dict[str, Any]]]:
    defaults = dict(DEFAULT_PROFIT_CONFIG)
    sku_map: Dict[str, Dict[str, Any]] = {}
    for row in sku_configs or []:
        key = str(row.get("sku_key") or "").strip()
        if not key or key.startswith("__CH_PROFILE__") or key.startswith("__TEAM__"):
            continue
        if key == "__STORE_DEFAULTS__":
            defaults["default_cogs_pct"] = max(0.0, min(100.0, _safe_float(row.get("default_cogs_pct"), 35.0)))
            defaults["shipping_per_order"] = max(0.0, _safe_float(row.get("shipping_per_order"), 0.0))
            defaults["gateway_fee_pct"] = max(0.0, min(30.0, _safe_float(row.get("gateway_fee_pct"), 2.9)))
            defaults["gateway_fee_fixed"] = max(0.0, _safe_float(row.get("gateway_fee_fixed"), 0.30))
            cur = str(row.get("currency") or "USD").strip().upper()[:6]
            if cur:
                defaults["currency"] = cur
        else:
            sku_map[key] = {
                "unit_cost": max(0.0, _safe_float(row.get("unit_cost"), 0.0)),
                "product_title": str(row.get("product_title") or key)[:160],
            }
    return defaults, sku_map


def extract_channel_fee_profiles(
    sku_configs: List[Dict[str, Any]],
    defaults: Dict[str, Any],
) -> Dict[str, Dict[str, Any]]:
    profiles: Dict[str, Dict[str, Any]] = {}
    for ch, base in DEFAULT_CHANNEL_FEE_PROFILES.items():
        if ch in ("shopify", "woocommerce"):
            profiles[ch] = {
                "channel": ch,
                "commission_pct": defaults["gateway_fee_pct"],
                "withholding_pct": 0.0,
                "fixed_fee": defaults["gateway_fee_fixed"],
                "shipping_per_order": defaults["shipping_per_order"],
                "customized": False,
            }
        else:
            profiles[ch] = {"channel": ch, **base, "customized": False}

    for row in sku_configs or []:
        key = str(row.get("sku_key") or "").strip()
        if not key.startswith("__CH_PROFILE__"):
            continue
        ch = key[len("__CH_PROFILE__"):].strip().lower()
        if ch not in profiles:
            continue
        profiles[ch] = {
            "channel": ch,
            "commission_pct": max(0.0, min(50.0, _safe_float(row.get("gateway_fee_pct"), profiles[ch]["commission_pct"]))),
            "withholding_pct": max(0.0, min(15.0, _safe_float(row.get("default_cogs_pct"), profiles[ch]["withholding_pct"]))),
            "fixed_fee": max(0.0, _safe_float(row.get("gateway_fee_fixed"), profiles[ch]["fixed_fee"])),
            "shipping_per_order": max(0.0, _safe_float(row.get("shipping_per_order"), profiles[ch]["shipping_per_order"])),
            "customized": True,
        }
    return profiles


COMPARISON_DAYS = 28  # four whole weeks, so both periods hold the same weekdays


def _iso_day(value: Any) -> Any:
    try:
        return datetime.strptime(str(value or "")[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def _build_history(day_totals: Dict[Any, Dict[str, float]], first_day: Any, today: Any, ads_between: Any, ads_known: Any) -> Dict[str, Any]:
    """Daily, monthly and period-over-period series from dated orders.

    A day without orders is an observed zero. Today is left out of daily figures because it is not over.
    Net profit stays unknown (None) for a period whose ad spend is not known by day; profit before ads is given."""
    out: Dict[str, Any] = {"daily_actuals": [], "monthly_series": [], "current_period_pnl": None, "previous_pnl": None}
    if not day_totals or first_day is None:
        return out
    yesterday = today - timedelta(days=1)
    day = max(first_day, today - timedelta(days=90))
    while day <= yesterday:
        t = day_totals.get(day) or {}
        out["daily_actuals"].append({"date": day.isoformat(), "revenue": round(t.get("revenue", 0.0), 2), "orders": int(t.get("orders", 0)), "kept": round(t.get("net", 0.0), 2)})  # kept: before ads
        day += timedelta(days=1)

    def _period(start: Any, end: Any) -> Dict[str, Any]:
        rows = [v for d, v in day_totals.items() if start <= d <= end]
        revenue = sum(r["revenue"] for r in rows)
        before_ads = sum(r["net"] for r in rows)
        net = before_ads - ads_between(start, end) if ads_known(start, end) else None
        return {
            "start": start.isoformat(), "end": end.isoformat(), "orders": int(sum(r["orders"] for r in rows)),
            "net_sales": round(revenue, 2), "net_profit": round(net, 2) if net is not None else None,
            "profit_before_ads": round(before_ads, 2),
            "net_margin_pct": round(net / revenue * 100.0, 1) if revenue > 0 and net is not None else None,
        }

    y, m = today.year, today.month
    months = []
    while len(months) < 12 and (y, m) >= (first_day.year, first_day.month):
        months.append((y, m))
        y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    for y, m in reversed(months):
        start = datetime(y, m, 1).date()
        end = (datetime(y + (m == 12), m % 12 + 1, 1) - timedelta(days=1)).date()
        p = _period(max(start, first_day), min(end, today))
        out["monthly_series"].append({
            "month": f"{y}-{m:02d}", "revenue": p["net_sales"], "net_profit": p["net_profit"], "orders": p["orders"],
            "partial": start < first_day or end > today,
        })

    prev_start = today - timedelta(days=2 * COMPARISON_DAYS)
    if first_day <= prev_start:
        out["previous_pnl"] = _period(prev_start, today - timedelta(days=COMPARISON_DAYS + 1))
        out["current_period_pnl"] = _period(today - timedelta(days=COMPARISON_DAYS), yesterday)
    return out


_HOME_FEES = ("trendyol", "hepsiburada", "amazon", "etsy")
_NOTES = {
    "sales_tax": (
        "Müşterilerin ödediği {amount} {cur} satış vergisi satış ve kâra dahil değil; bu para vergi dairesine aittir. Shopify’daki “Toplam satış” rakamı vergiyi içerir.",
        "The {amount} {cur} of sales tax your customers paid is not in sales or profit; it belongs to the tax office. “Total sales” in Shopify includes it.",
        "Die {amount} {cur} Umsatzsteuer Ihrer Kunden sind nicht in Umsatz und Gewinn enthalten; sie gehören dem Finanzamt. Shopifys „Gesamtumsatz“ enthält sie."),
    "sales_tax_unknown": (
        "{channel} siparişlerinde satış vergisi (KDV) ayrı gelmiyor. Bu siparişlerin satış ve kârı vergi içeriyor olabilir.",
        "{channel} orders do not state sales tax (VAT) separately. Sales and profit of these orders may include it.",
        "{channel}-Bestellungen weisen die Umsatzsteuer nicht aus. Umsatz und Gewinn daraus können sie enthalten."),
    "gift_cards": (
        "Satılan {amount} {cur} tutarındaki hediye kartları satış ve kâra dahil değil. Kart harcandığında o sipariş satış sayılır.",
        "Gift cards sold for {amount} {cur} are not in sales or profit. When a card is spent, that order counts as a sale.",
        "Verkaufte Geschenkgutscheine über {amount} {cur} sind nicht in Umsatz und Gewinn enthalten. Wird ein Gutschein eingelöst, zählt diese Bestellung als Umsatz."),
    "shipping_income": (
        "Satışların {amount} {cur} kadarı müşterilerin ödediği kargo ücretidir. Shopify bu tutarı “Net satış” içinde değil, ayrı gösterir.",
        "{amount} {cur} of sales is shipping your customers paid. Shopify shows it separately, not in “Net sales”.",
        "{amount} {cur} des Umsatzes sind Versandkosten, die Ihre Kunden bezahlt haben. Shopify zeigt sie getrennt, nicht im „Nettoumsatz“."),
    "shipping_assumed": (
        "Kargo maliyetinin {amount} {cur} kadarı tahmindir: müşterinin ödediği ücret maliyet sayıldı. Sipariş başına gerçek maliyetinizi kâr ayarlarında girerseniz o kullanılır.",
        "{amount} {cur} of the shipping cost is an estimate: what the customer paid was taken as your cost. Enter your real cost per order in the profit settings to use that instead.",
        "{amount} {cur} der Versandkosten sind geschätzt: Angesetzt wurde, was der Kunde bezahlt hat. Tragen Sie Ihre echten Kosten je Bestellung in den Gewinneinstellungen ein, dann zählen diese."),
    "refund_cost_lost": (
        "İade edilen {count} ürün stoğa geri dönmedi. {amount} {cur} maliyeti giderlerde duruyor.",
        "{count} refunded units did not go back into stock. Their cost of {amount} {cur} stays in your costs.",
        "{count} erstattete Einheiten kamen nicht ins Lager zurück. Ihre Kosten von {amount} {cur} bleiben in den Ausgaben."),
    "refund_restock_unknown": (
        "{count} iadeli siparişte ürünün stoğa dönüp dönmediği okunamadı. Ürün maliyeti giderlerde bırakıldı, gerçek kâr daha yüksek olabilir.",
        "For {count} refunded orders it could not be read whether the goods went back into stock. Their cost was left in, so the real profit may be higher.",
        "Bei {count} erstatteten Bestellungen war nicht lesbar, ob die Ware ins Lager zurückkam. Ihre Kosten blieben in den Ausgaben, der echte Gewinn kann höher sein."),
    "fees_assumed": (
        "Ödeme komisyonunun {amount} {cur} kadarı tahmindir: Shopify {count} siparişte gerçek kesintiyi bildirmedi, kâr ayarlarındaki oran kullanıldı.",
        "{amount} {cur} of the payment fees is an estimate: Shopify stated no actual fee for {count} orders, so the rate in the profit settings was used.",
        "{amount} {cur} der Zahlungsgebühren sind geschätzt: Shopify nannte für {count} Bestellungen keine tatsächliche Gebühr, daher gilt der Satz aus den Gewinneinstellungen."),
    "suppliers_unread": (
        "Tedarikçi bilgilerin şu anda okunamadı. Önerilen adetler teslim süresini içermiyor.",
        "Your supplier details could not be read right now. Suggested quantities leave out the delivery time.",
        "Ihre Lieferantendaten sind gerade nicht lesbar. Die Mengenvorschläge enthalten keine Lieferzeit.",
    ),
    "sixty_days": (
        "Shopify şu an yalnız son 60 günün siparişlerini veriyor. Daha eski satışlar bu rakamlarda yok.",
        "Shopify currently shares only the last 60 days of orders. Older sales are not in these figures.",
        "Shopify gibt derzeit nur Bestellungen der letzten 60 Tage frei. Ältere Verkäufe fehlen in diesen Zahlen."),
    "orders_cut": (
        "Mağazada okunan son {count} siparişten daha fazlası var. Rakamlar yalnız okunan siparişleri kapsar.",
        "Your store has more orders than the latest {count} that were read. The figures cover only those.",
        "Ihr Shop hat mehr als die zuletzt gelesenen {count} Bestellungen. Die Zahlen decken nur diese ab."),
    "order_lines_cut": (
        "50’den fazla farklı ürün içeren siparişlerin yalnız ilk 50 satırı okundu. Ürün bazındaki rakamlar eksik olabilir.",
        "Of orders with more than 50 different products only the first 50 lines were read. Product figures may be incomplete.",
        "Bei Bestellungen mit über 50 Artikeln wurden nur die ersten 50 Zeilen gelesen. Produktzahlen können unvollständig sein."),
    "products_cut": (
        "Ürün listesi tamamen okunamadı (ürün başına 50 varyant sınırı). Okunmayan varyantların stoku burada yok.",
        "The product list was not read in full (limit of 50 variants per product). Stock of the missing variants is not shown.",
        "Die Produktliste wurde nicht vollständig gelesen (Grenze: 50 Varianten je Produkt). Bestand der fehlenden Varianten fehlt hier."),
    "customers_cut": (
        "Mağazada okunan son {count} müşteriden daha fazlası var. Müşteri sayıları yalnız okunanları kapsar.",
        "Your store has more customers than the latest {count} that were read. Customer counts cover only those.",
        "Ihr Shop hat mehr als die zuletzt gelesenen {count} Kunden. Die Kundenzahlen decken nur diese ab."),
    "store_customers_unread": (
        "{channel} mağazasının müşteri kayıtları okunamadı. Müşteri rakamları bu mağazanın müşterilerini eksik gösterebilir.",
        "Customer records of {channel} could not be read. Customer figures may miss that store's customers.",
        "Die Kundendaten von {channel} waren nicht lesbar. In den Kundenzahlen können Kunden dieses Shops fehlen."),
    "ads_all_stores": (
        "Reklam harcaman mağazalara ayrılmıyor. Bu mağazanın reklam sonrası kârından bütün mağazaların reklam harcaması düşüldü.",
        "Your ad spend is not split by store. The profit after ads shown for this store has the ad spend of all your stores taken off.",
        "Ihre Werbeausgaben sind nicht nach Shops getrennt. Vom Gewinn nach Werbung dieses Shops sind die Ausgaben aller Shops abgezogen."),
    "orders_converted": (
        "{channel} siparişleri {have} cinsinden. Her sipariş kendi gününün referans kuruyla {need} olarak hesaba katıldı.",
        "{channel} orders are in {have}. Each one is counted in {need} at the reference rate of its own day.",
        "{channel}-Bestellungen sind in {have}. Jede zählt in {need} zum Referenzkurs ihres Tages."),
    "orders_left_out": (
        "{count} {channel} siparişi {have} cinsinden ve kur alınamadı. Bu siparişler aşağıdaki toplamların dışında.",
        "{count} {channel} orders are in {have} and no exchange rate was available. They are not in the totals below.",
        "{count} {channel}-Bestellungen sind in {have}, ein Kurs fehlte. Sie sind in den Summen unten nicht enthalten."),
    "ads_converted": (
        "{have} cinsinden reklam harcaması, harcandığı günün referans kuruyla {need} olarak hesaba katıldı.",
        "Ad spend in {have} is counted in {need} at the reference rate of the day it was spent.",
        "Werbeausgaben in {have} zählen in {need} zum Referenzkurs des jeweiligen Tages."),
    "ads_without_rate": (
        "Reklam harcamasının bir kısmı {have} cinsinden ve kur alınamadı. Bu yüzden reklam sonrası kâr şu an hesaplanmıyor.",
        "Part of the ad spend is in {have} and no exchange rate was available, so profit after ads is not calculated right now.",
        "Ein Teil der Werbeausgaben ist in {have}, ein Kurs fehlte. Der Gewinn nach Werbung wird deshalb gerade nicht berechnet."),
    "zones_differ": (
        "{channel} hesabı günü {ad}, mağazanız {shop} saatine göre kapatıyor. Tek günlük kârda küçük kaymalar olabilir.",
        "Your {channel} account closes its day in {ad} time, your store in {shop} time. Profit for a single day can be slightly off.",
        "Ihr {channel}-Konto schließt den Tag nach {ad}, Ihr Shop nach {shop}. Der Gewinn eines einzelnen Tages kann leicht abweichen."),
    "currency_setting": (
        "Kâr ayarlarında {have} seçili, mağazanız ise {need} ile satıyor. Tutarlar {need} olarak hesaplanır; girdiğiniz maliyetlerin de {need} olduğundan emin olun.",
        "Your profit settings say {have}, but your store sells in {need}. Amounts are calculated in {need}; make sure the costs you entered are in {need} too.",
        "In den Gewinneinstellungen steht {have}, Ihr Shop verkauft aber in {need}. Gerechnet wird in {need}; bitte prüfen Sie, dass auch Ihre Kosten in {need} eingetragen sind."),
}


def data_note(code: str, **values: Any) -> Dict[str, str]:
    return {"code": code, **{lang: text.format(**values) for lang, text in zip(("tr", "en", "de"), _NOTES[code])}}


def _ads_in(currency: str, rows: List[Dict[str, Any]], today: Any, fx: fx_rates.Rate, notes: List[Dict[str, str]]) -> tuple[List[Dict[str, Any]], bool]:
    """Ad rows in the store's currency, and whether spend is missing because it has no rate."""
    out, converted, missing = [], set(), set()
    for r in rows:
        have = str(r.get("currency") or currency).strip().upper()
        spent = _safe_float(r.get("spend"), 0.0)
        if have == currency or (spent <= 0 and _safe_float(r.get("revenue"), 0.0) <= 0):
            out.append(r)
            continue
        factor = fx(have, currency, _iso_day(r.get("period_date")) or today)
        if factor is None:
            missing.add(have)
            continue
        converted.add(have)
        out.append({**r, "currency": currency, "spend": spent * factor, "revenue": _safe_float(r.get("revenue"), 0.0) * factor})
    if converted:
        notes.append(data_note("ads_converted", have=", ".join(sorted(converted)), need=currency))
    if missing:
        notes.append(data_note("ads_without_rate", have=", ".join(sorted(missing))))
    return out, bool(missing)


MIN_ORDERS_FOR_PACE = 3


def _units_by_day(rec: Dict[str, Any], first_day: Any, today: Any, sold_out: bool) -> tuple:
    """(units sold on each full day of the last 90, days left out, whether it also sold before that). A product new to the shop starts at its first sale.
    Days after the last sale of a product that is sold out now say nothing about demand, so they are left out."""
    sold = {d: max(0, v[0]) for d, v in (rec.get("recent_sales") or {}).items() if d < today.isoformat()}
    older = int(rec["units_sold"] or 0) > sum(v[0] for v in (rec.get("recent_sales") or {}).values())
    if not sold or first_day is None:
        return [], 0, older
    day = max(first_day, today - timedelta(days=90))
    if not older:
        day = max(day, datetime.strptime(min(sold), "%Y-%m-%d").date())
    end, last = today, datetime.strptime(max(sold), "%Y-%m-%d").date() + timedelta(days=1)
    if sold_out and (today - last).days >= 3:
        end = last
    return [sold.get((day + timedelta(days=i)).isoformat(), 0) for i in range(max(0, (end - day).days))], (today - end).days, older


MIN_DAYS_FOR_PACE = 14.0  # the same two weeks the sales forecast asks for


def _stock_watch(skus: List[Dict[str, Any]]) -> Dict[str, Any]:
    """What needs a look on the shelf, over the whole catalogue: running low, sold out while selling, at zero without a sale, not tracked."""
    low = [s for s in skus if s["reorder_status"] == "critical"]
    out = [s for s in skus if s["reorder_status"] == "out_of_stock" and s["units_sold"] > 0]
    urgent = sorted(out + low, key=lambda s: (s["days_of_stock_left"] or 0, -s["gross_revenue"]))
    total = sum(s["gross_revenue"] for s in skus)
    keep = ("sku_key", "sku", "title", "image_url", "inventory", "days_of_stock_left", "suggested_reorder_qty", "delivery_days", "pace_basis", "orders_with_product", "units_sold")
    return {
        "low": len(low), "out_selling": len(out),
        "out_idle": sum(1 for s in skus if s["reorder_status"] == "out_of_stock" and s["units_sold"] <= 0),
        "unknown": sum(1 for s in skus if s["reorder_status"] == "unknown" and s["stock_basis"] == "stocked"),
        "stocked": sum(1 for s in skus if s["stock_basis"] == "stocked"),
        "weak_history": sum(1 for s in urgent if s["pace_basis"] != "ok"),
        "revenue_share_pct": round(sum(s["gross_revenue"] for s in urgent) / total * 100, 1) if urgent and total > 0 else None,
        "rows": [{k: s[k] for k in keep} for s in urgent[:3]],
        "order_now": _order_now(skus),
    }


def _order_now(skus: List[Dict[str, Any]]) -> Dict[str, Any]:
    """More than two weeks of stock, but not enough to wait: the supplier needs longer than what is left above the reserve."""
    due = [s for s in skus if s["reorder_status"] in ("warning", "healthy") and s["supply"] and s["supply"]["order_in_days"] == 0 and s["supply"]["order_qty"] > 0]
    due.sort(key=lambda s: (s["days_of_stock_left"] - s["delivery_days"], -s["gross_revenue"]))
    return {"count": len(due), "rows": [{k: s[k] for k in ("sku_key", "title", "days_of_stock_left", "delivery_days", "suggested_reorder_qty")} for s in due[:3]]}


def compute_live_profit_and_cohorts(
    orders_df: Optional[pd.DataFrame],
    products_df: Optional[pd.DataFrame],
    sku_configs: List[Dict[str, Any]],
    ad_rows: List[Dict[str, Any]],
    shop_domain: str = "",
    raw_customers: Optional[List[Dict[str, Any]]] = None,
    customers_auth_ok: bool = True,
    ad_daily_state: Optional[Dict[str, Dict[str, Any]]] = None,
    currency: str = "",
    time_zone: str = "",
    channel_currencies: Optional[Dict[str, str]] = None,
    notes: Optional[List[Dict[str, str]]] = None,
    fx: fx_rates.Rate = fx_rates.rate,
    supply: Optional[Dict[str, Any]] = None,
    order_rows: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Orders arrive in `currency`; ad spend is converted here, day by day. Days are the store's own days.

    A list given as `order_rows` is filled with what every order added to the totals (see order_report.py)."""
    defaults, manual_sku_costs = extract_store_profit_defaults(sku_configs)
    channel_profiles = extract_channel_fee_profiles(sku_configs, defaults)
    default_cogs_ratio = defaults["default_cogs_pct"] / 100.0
    ship_default = defaults["shipping_per_order"]
    data_notes = list(notes or [])
    configured = any(str(r.get("sku_key") or "") == "__STORE_DEFAULTS__" for r in sku_configs or [])
    if currency and configured and defaults["currency"] != currency:
        data_notes.append(data_note("currency_setting", have=defaults["currency"], need=currency))
    currency = currency or defaults["currency"]
    defaults["currency"] = currency
    zone = ad_daily.zone(time_zone)

    # Build catalog cost / inventory / price / photo map from Shopify products_df
    catalog: Dict[str, Dict[str, Any]] = {}
    catalog_by_title: Dict[str, Dict[str, Any]] = {}
    shared_skus: set = set()  # one SKU code on several variants of a store: the code alone does not name one of them

    def _sku_key(sku_raw: str, var_id: str, title: str) -> str:
        if sku_raw and var_id and sku_raw in shared_skus:
            return f"{sku_raw[:80]}#{var_id}"[:120]
        return (sku_raw or (f"var_{var_id}" if var_id else title))[:120]

    if products_df is not None and not products_df.empty:
        for p in products_df.to_dict("records"):
            sku_raw = str(p.get("sku") or "").strip()
            var_id = str(p.get("variant_id") or p.get("product_id") or "").strip()
            title = str(p.get("title") or "Product").strip()
            if p.get("sku_shared") == True and sku_raw:  # noqa: E712 (numpy bool, or NaN when a source does not say)
                shared_skus.add(sku_raw)
            key = _sku_key(sku_raw, var_id, title)
            p_cost = p.get("cost")
            has_shopify_cost = p_cost is not None and not (isinstance(p_cost, float) and math.isnan(p_cost)) and _safe_float(p_cost, -1.0) >= 0
            entry = {
                "sku_key": key,
                "sku": sku_raw or "-",
                "title": title[:140],
                "category": str(p.get("category") or "Genel")[:60],
                "price": round(_safe_float(p.get("price"), 0.0), 2),
                "shopify_cost": round(_safe_float(p_cost, 0.0), 2) if has_shopify_cost else None,
                "inventory": None if p.get("inventory_known") == False else int(_safe_float(p.get("inventory"), 0)),
                "product_id": str(p.get("product_id") or key),
                "image_url": str(p.get("image_url") or ""),
                "stock_basis": "gift_card" if p.get("gift_card") == True else ("not_on_sale" if p.get("on_sale") == False else "stocked"),  # noqa: E712 (numpy bools)
            }
            catalog[key] = entry
            if title:
                catalog_by_title.setdefault(title.lower(), entry)

    today = datetime.now(zone).date()
    for ch, ch_cur in (channel_currencies or {}).items():
        prof = channel_profiles.get(ch)
        factor = fx(ch_cur, currency, today) if prof and not prof["customized"] and ch in _HOME_FEES else None
        if factor:  # the standard fees of a marketplace are in its own currency
            prof.update({k: round(prof[k] * factor, 2) for k in ("fixed_fee", "shipping_per_order")})
    yesterday = today - timedelta(days=1)

    gross_rev = 0.0
    refunded_amt = 0.0
    total_cogs = 0.0
    total_shipping = 0.0
    total_gateway = 0.0
    active_orders_count = 0
    refunded_orders_count = 0

    y_gross = 0.0
    y_refunds = 0.0
    y_cogs = 0.0
    y_ship = 0.0
    y_gw = 0.0
    y_orders = 0
    gift_only = 0  # orders that hold nothing but gift cards: an order, but no sale yet
    refunded_by_day: Dict[Any, int] = {}  # fully refunded or cancelled orders by the day they came in

    sku_stats: Dict[str, Dict[str, Any]] = {}
    channel_stats: Dict[tuple, Dict[str, Any]] = {}  # by (channel, store)
    sku_channel_stats: Dict[str, Dict[str, Dict[str, Any]]] = {}
    return_bleed_by_sku: Dict[str, Dict[str, Any]] = {}
    customer_orders: Dict[str, List[Dict[str, Any]]] = {}
    sales_tax, tax_unknown = 0.0, set()
    gift_cards, shipping_income, shipping_assumed, shipping_unknown = 0.0, None, 0.0, 0
    transactions: List[Dict[str, Any]] = []
    customer_rows: List[Dict[str, Any]] = []

    def _customer(o: Dict[str, Any]) -> tuple[str, str, str]:
        """(key, label, Shopify id). The id is the same person after a new e-mail address; an order without either has no key."""
        label, cid = str(o.get("customer_email") or "").strip(), str(o.get("customer_id") or "").strip()
        cid = "" if cid.lower() in ("nan", "none") else cid
        if cid:
            return f"id:{cid}", label, cid
        return ("" if not label or label.lower().endswith("@unknown.local") else label.lower()), label, ""

    def _channel_bucket(ch_key: str, store_key: str) -> Dict[str, Any]:
        return channel_stats.setdefault((ch_key, store_key), {
            "orders": 0,
            "refunded_orders": 0,
            "gross_revenue": 0.0,
            "refunded_amount": 0.0,
            "total_cogs": 0.0,
            "total_shipping": 0.0,
            "total_fees": 0.0,
            "total_withholding": 0.0,
        })

    def _resolve_unit_cost(sku_key: str, unit_price: float) -> tuple[float, str]:
        if sku_key in manual_sku_costs:
            return manual_sku_costs[sku_key]["unit_cost"], "manual"
        if "#" in sku_key and sku_key.rsplit("#", 1)[0] in manual_sku_costs:
            return manual_sku_costs[sku_key.rsplit("#", 1)[0]]["unit_cost"], "manual"  # entered for the code before it was told apart
        cat_item = catalog.get(sku_key)
        if cat_item and cat_item.get("shopify_cost") is not None:
            return float(cat_item["shopify_cost"]), "shopify"
        return round(max(0.0, unit_price) * default_cogs_ratio, 2), "estimated"

    def _sku_record(it: Dict[str, Any], fallback: str) -> tuple[Dict[str, Any], float, str]:
        """The product of an order line, its unit cost and where that cost comes from."""
        s_raw, title = str(it.get("sku") or "").strip(), str(it.get("title") or fallback or "Product").strip()
        u_price = max(0.0, _safe_float(it.get("price"), 0.0))
        s_key = _sku_key(s_raw, str(it.get("variant_id") or "").strip(), title)
        unit_cost, cost_src = _resolve_unit_cost(s_key, u_price)
        cat_match = catalog.get(s_key) or catalog_by_title.get(title.lower()) or {}
        rec = sku_stats.setdefault(s_key, {
            "sku_key": s_key,
            "sku": s_raw or (cat_match.get("sku") or "-"),
            "title": (cat_match.get("title") or title)[:140],
            "category": cat_match.get("category") or "Genel",
            "image_url": cat_match.get("image_url") or "",
            "price": round(u_price or cat_match.get("price", 0.0), 2),
            "unit_cost": round(unit_cost, 2),
            "cost_source": cost_src,
            "shopify_cost": cat_match.get("shopify_cost"),
            "inventory": cat_match.get("inventory"),  # sold but no longer in the catalogue: unknown, not zero
            "product_id": cat_match.get("product_id") or str(it.get("product_id") or s_key),
            "units_sold": 0,
            "gross_revenue": 0.0,
            "total_cogs": 0.0,
            "shipping_alloc": 0.0,
            "gateway_alloc": 0.0,
        })
        return rec, unit_cost, cost_src

    def _gone(it: Dict[str, Any], back: int) -> int:
        """Of the units given back, those whose cost is lost. Not known counts as lost, so profit is never too high for it."""
        lost = it.get("not_restocked")
        return min(back, max(0, int(_safe_float(lost, 0.0)))) if lost is not None else back

    lost_units, lost_cost, restock_unknown = 0, 0.0, 0
    cogs_estimated = 0.0  # part of total_cogs that rests on the default rate, not on a real cost
    fees_stated, fees_assumed, fees_assumed_orders = 0.0, 0.0, 0

    sales_window_days = 30.0
    first_order_day = None
    day_totals: Dict[Any, Dict[str, float]] = {}
    if orders_df is not None and not orders_df.empty:
        if "created_at" in orders_df.columns:
            valid_dts = pd.to_datetime(orders_df["created_at"], utc=True, errors="coerce").dropna()
            if len(valid_dts) >= 2:
                # Up to now, not up to the last order: quiet days since then count, and two orders an hour apart are no daily pace.
                span = (max(pd.Timestamp.now(tz="UTC"), valid_dts.max()) - valid_dts.min()).total_seconds() / 86400.0
                # The full span of the orders summed below. Capping it (it was 90) divides a year of sales by
                # three months and inflates every daily rate, stock-cover and forecast figure.
                sales_window_days = max(1.0, round(span, 1))
                first_order_day = valid_dts.min().tz_convert(zone).date()
        # Sort newest first for transactions
        sorted_df = orders_df.sort_values("created_at", ascending=False) if "created_at" in orders_df.columns else orders_df
        for o in sorted_df.to_dict("records"):
            fin_st = str(o.get("financial_status") or "").lower()
            ful_st = str(o.get("fulfillment_status") or "").lower()
            order_total = max(0.0, _safe_float(o.get("total_price"), 0.0))
            o_ch = str(o.get("channel") or "shopify").strip().lower() or "shopify"
            ch_prof = channel_profiles.get(o_ch) or {
                "commission_pct": defaults["gateway_fee_pct"],
                "withholding_pct": 0.0,
                "fixed_fee": defaults["gateway_fee_fixed"],
                "shipping_per_order": ship_default,
            }
            ch_bucket = _channel_bucket(o_ch, o["store_key"] if isinstance(o.get("store_key"), str) else "")
            created_raw = o.get("created_at")
            order_has_date = hasattr(created_raw, "to_pydatetime") and not pd.isna(created_raw)
            if order_has_date:
                order_dt = created_raw.to_pydatetime()
                if order_dt.tzinfo is None:
                    order_dt = order_dt.replace(tzinfo=timezone.utc)
                order_dt = order_dt.astimezone(zone)
            else:
                order_dt = datetime.now(zone)
            order_date_str = order_dt.strftime("%d.%m.%Y")
            is_yesterday = order_dt.date() == yesterday

            explicit_ship = _safe_float(o.get("shipping_cost"), 0.0)
            all_lines = o.get("line_items") if isinstance(o.get("line_items"), list) else []
            line_items = [it for it in all_lines if it.get("gift_card") is not True]
            shipped = not all_lines or any(it.get("requires_shipping") is not False for it in line_items)
            # What the merchant entered beats what the buyer paid: the platforms send the price of shipping, never its cost.
            profile_ship = _safe_float(ch_prof.get("shipping_per_order"), 0.0) or ship_default
            entered_ship = profile_ship if ch_prof.get("customized") or o_ch not in _HOME_FEES else 0.0
            order_ship_base = (entered_ship if shipped else 0.0) or explicit_ship or (profile_ship if shipped else 0.0)
            ship_is_assumed = order_ship_base > 0 and order_ship_base == explicit_ship and not (entered_ship > 0 and shipped)

            is_refunded = fin_st in ("refunded", "voided") or ful_st in ("cancelled", "returned")
            # Tax collected for the state is neither a sale nor a profit; the payment fee is still charged on all that was paid.
            paid_total, taxed = order_total, o.get("total_tax")
            if taxed is None or pd.isna(taxed):
                order_tax = 0.0
                if order_total > 0:
                    tax_unknown.add(o_ch)
            else:
                order_tax = min(order_total, max(0.0, _safe_float(taxed, 0.0)))
            tax_left = o.get("current_tax")
            tax_left = order_tax if tax_left is None or pd.isna(tax_left) else min(order_tax, max(0.0, _safe_float(tax_left, 0.0)))
            order_total -= order_tax
            gift_sold = min(order_total, max(0.0, _safe_float(o.get("gift_card_sales"), 0.0)))
            order_total -= gift_sold  # a debt to the buyer until the card is spent
            goods_paid = paid_total - gift_sold
            line_ex_tax = order_total / goods_paid if goods_paid > 0 and order_tax > 0 and o.get("taxes_included") == True else 1.0  # noqa: E712 (numpy bool)
            row = None
            if order_rows is not None:
                row = order_report.start(o, ref=_order_ref(o), day=order_dt.date().isoformat() if order_has_date else None, channel=o_ch, currency=currency, paid=paid_total, tax_known=paid_total <= 0 or not (taxed is None or pd.isna(taxed)))
                order_rows.append(row)
            person = _customer(o)
            refund_paid = max(0.0, _safe_float(o.get("refunded_amount"), 0.0))
            comm_rate = _safe_float(ch_prof.get("commission_pct"), defaults["gateway_fee_pct"]) / 100.0
            fixed_f = _safe_float(ch_prof.get("fixed_fee"), defaults["gateway_fee_fixed"])
            by_card = max(0.0, paid_total - max(0.0, _safe_float(o.get("gift_card_paid"), 0.0)))  # a gift card had its fee when it was sold
            stated_fee = o.get("payment_fee") if o_ch == "shopify" else None
            stated_fee = None if stated_fee is None or pd.isna(stated_fee) else max(0.0, _safe_float(stated_fee, 0.0))
            if is_refunded and order_has_date:  # no sale, but an order Shopify counts for this customer
                customer_rows.append({"key": person[0], "day": order_dt.date(), "sales": 0.0, "kept": 0.0, "sold": False})
                refunded_by_day[order_dt.date()] = refunded_by_day.get(order_dt.date(), 0) + 1
            if is_refunded:
                if row is not None:
                    row.update(state="refunded", gross=order_total, refund=order_total)
                refunded_amt += order_total
                refunded_orders_count += 1
                ch_bucket["refunded_orders"] += 1
                ch_bucket["refunded_amount"] += order_total
                wasted_ship = round(order_ship_base * 2.0, 2) if order_ship_base > 0 else 0.0
                if all_lines:
                    per_item_ship = wasted_ship / max(1, len(line_items))
                    for it in line_items:
                        qty = max(1, int(_safe_float(it.get("quantity"), 1)))
                        s_raw = str(it.get("sku") or "").strip()
                        v_raw = str(it.get("variant_id") or "").strip()
                        title = str(it.get("title") or o.get("product_title") or "Product").strip()
                        s_key = _sku_key(s_raw, v_raw, title)
                        u_price = max(0.0, _safe_float(it.get("price"), 0.0))
                        rb = return_bleed_by_sku.setdefault(s_key, {"refunded_units": 0, "refunded_amount": 0.0, "wasted_shipping": 0.0, "title": title[:140], "sku": s_raw or "-"})
                        rb["refunded_units"] += qty
                        rb["refunded_amount"] += (u_price * qty) or (order_total / max(1, len(line_items)))
                        rb["wasted_shipping"] += per_item_ship
                else:
                    title = str(o.get("product_title") or "Genel Sipariş").strip()
                    rb = return_bleed_by_sku.setdefault(title[:120], {"refunded_units": 0, "refunded_amount": 0.0, "wasted_shipping": 0.0, "title": title[:140], "sku": "-"})
                    rb["refunded_units"] += 1
                    rb["refunded_amount"] += order_total
                    rb["wasted_shipping"] += wasted_ship
                gone_cost = 0.0
                for it in line_items:
                    if it.get("not_restocked"):  # paid back, but the goods are gone: a real cost without a sale
                        rec, unit_cost, cost_src = _sku_record(it, str(o.get("product_title") or ""))
                        n = _gone(it, max(1, int(_safe_float(it.get("quantity"), 1))))
                        rec["total_cogs"] += unit_cost * n
                        gone_cost += unit_cost * n
                        cogs_estimated += unit_cost * n if cost_src == "estimated" else 0.0
                        lost_units += n
                kept_fee = round(by_card * comm_rate + fixed_f, 2) if o_ch == "shopify" and refund_paid > 0 and by_card > 0 else 0.0
                if stated_fee is not None:
                    kept_fee = stated_fee
                    fees_stated += stated_fee
                    if row is not None:
                        row["fees_basis"] = "stated"
                elif kept_fee > 0:
                    if row is not None:
                        row["fees_basis"] = "assumed"
                    fees_assumed += kept_fee
                    fees_assumed_orders += 1
                if gone_cost > 0 or kept_fee > 0:
                    lost_cost += gone_cost
                    total_cogs += gone_cost
                    total_gateway += kept_fee
                    ch_bucket["total_cogs"] += gone_cost
                    ch_bucket["total_fees"] += kept_fee
                    if row is not None:
                        row.update(cogs=gone_cost, fees=kept_fee, lost_units=sum(_gone(it, kept_units({"quantity": it.get("quantity")})) for it in line_items if it.get("not_restocked")))
                    if order_has_date:
                        day_totals.setdefault(order_dt.date(), {"orders": 0, "revenue": 0.0, "net": 0.0})["net"] -= gone_cost + kept_fee
                        customer_rows[-1]["kept"] = -gone_cost - kept_fee
                    if is_yesterday:
                        y_cogs += gone_cost
                        y_gw += kept_fee
                if is_yesterday:
                    y_refunds += order_total
                if len(transactions) < 35:
                    transactions.append({
                        "description": f"İade / İptal ({o_ch.title()}) · {_order_ref(o)}",
                        "type": "expense",
                        "amount": round(order_total, 2),
                        "currency": currency,
                        "date": order_date_str,
                        "source": o_ch,
                    })
                continue

            # A partly refunded order still shipped, so its costs stay; only the money returned leaves the sales.
            gift_back = min(gift_sold, refund_paid, max(0.0, _safe_float(o.get("gift_card_refunded"), 0.0)))
            gift_cards += gift_sold - gift_back
            partial_refund = min(order_total, max(0.0, refund_paid - (order_tax - tax_left) - gift_back))
            sales_tax += tax_left if refund_paid > 0 else order_tax
            if partial_refund > 0:
                refunded_amt += partial_refund
                ch_bucket["refunded_amount"] += partial_refund
                order_total -= partial_refund
            active_orders_count += 1
            gift_only += int(bool(all_lines) and not line_items)
            gross_rev += order_total
            order_ship = order_ship_base
            paid_ship = o.get("shipping_income")  # after refunds, inside order_total
            ship_paid = 0.0
            if paid_ship is not None and not pd.isna(paid_ship):
                ship_paid = min(order_total, max(0.0, _safe_float(paid_ship, 0.0)) * line_ex_tax)
                shipping_income = (shipping_income or 0.0) + ship_paid
            if ship_is_assumed:
                shipping_assumed += order_ship
            shipping_unknown += int(shipped and order_ship <= 0)
            withhold_rate = _safe_float(ch_prof.get("withholding_pct"), 0.0) / 100.0
            fixed_f = fixed_f if order_total + gift_sold > 0 and by_card > 0 else 0.0
            order_withholding = round(order_total * withhold_rate, 2)
            # Shopify keeps the card fee of the sale when money is paid back; a marketplace takes its commission off again.
            fee_base = by_card if o_ch == "shopify" else max(0.0, paid_total - refund_paid)
            order_gw = round((fee_base * comm_rate) + fixed_f + order_withholding, 2)
            if stated_fee is not None:
                order_gw = round(stated_fee + order_withholding, 2)
                fees_stated += stated_fee
                if row is not None:
                    row["fees_basis"] = "stated"
            elif o_ch == "shopify" and order_gw > 0:
                if row is not None:
                    row["fees_basis"] = "assumed"
                fees_assumed += order_gw
                fees_assumed_orders += 1
            total_shipping += order_ship
            total_gateway += order_gw

            ch_bucket["orders"] += 1
            ch_bucket["gross_revenue"] += order_total
            ch_bucket["total_shipping"] += order_ship
            ch_bucket["total_fees"] += order_gw
            ch_bucket["total_withholding"] += order_withholding

            order_cogs = 0.0
            cost_guessed = not all_lines and order_total > 0
            # Products carry the shipping the buyer did not cover, and no fee for a gift card in the same order.
            goods_ship = max(0.0, order_ship - ship_paid)
            goods_gw = order_gw * order_total / (order_total + gift_sold) if gift_sold > 0 else order_gw
            if all_lines:
                item_grosses = []
                unknown_here = False
                for it in line_items:
                    ordered = max(1, int(_safe_float(it.get("quantity"), 1)))
                    qty = kept_units(it)  # what the buyer kept; refunded units are no sale
                    u_price = max(0.0, _safe_float(it.get("price"), 0.0))
                    disc = max(0.0, _safe_float(it.get("total_discount"), 0.0))
                    l_paid = max(0.0, (u_price * ordered) - disc) * line_ex_tax
                    back = ordered - qty if refund_paid > 0 else 0  # without money back it was taken off the order before it left
                    gone = _gone(it, back)
                    unknown_here = unknown_here or (back > 0 and it.get("not_restocked") is None)
                    item_grosses.append((it, qty, u_price, l_paid * qty / ordered, back, gone, l_paid * back / ordered))
                restock_unknown += int(unknown_here)
                if row is not None:
                    row.update(returned_units=sum(x[4] for x in item_grosses), lost_units=None if unknown_here else sum(x[5] for x in item_grosses))
                sum_l_gross = sum(x[3] for x in item_grosses) or order_total or 1.0
                for it, qty, u_price, l_gross, back, gone, l_back in item_grosses:
                    s_raw = str(it.get("sku") or "").strip()
                    title = str(it.get("title") or o.get("product_title") or "Product").strip()
                    rec, unit_cost, cost_src = _sku_record(it, str(o.get("product_title") or ""))
                    s_key, cat_match = rec["sku_key"], catalog.get(rec["sku_key"]) or catalog_by_title.get(title.lower()) or {}
                    l_cogs = unit_cost * (qty + gone)
                    cost_guessed = cost_guessed or (cost_src == "estimated" and l_cogs > 0)
                    share = l_gross / sum_l_gross
                    l_ship = goods_ship * share
                    l_gw = goods_gw * share
                    order_cogs += l_cogs
                    cogs_estimated += l_cogs if cost_src == "estimated" else 0.0
                    if gone and it.get("not_restocked") is not None:
                        lost_units += gone
                        lost_cost += unit_cost * gone
                    if back:
                        rb = return_bleed_by_sku.setdefault(s_key, {"refunded_units": 0, "refunded_amount": 0.0, "wasted_shipping": 0.0, "title": title[:140], "sku": s_raw or "-"})
                        rb["refunded_units"] += back
                        rb["refunded_amount"] += l_back
                    if qty <= 0:
                        rec["total_cogs"] += l_cogs
                        continue

                    rec.setdefault("order_refs", set()).add(str(o.get("order_id") or o.get("id") or f"{order_dt.isoformat()}"))
                    rec["units_sold"] += qty
                    rec["gross_revenue"] += l_gross
                    rec["total_cogs"] += l_cogs
                    rec["shipping_alloc"] += l_ship
                    rec["gateway_alloc"] += l_gw
                    if (today - order_dt.date()).days <= 90:
                        day = rec.setdefault("recent_sales", {}).setdefault(order_dt.date().isoformat(), [0, 0.0])
                        day[0] += qty
                        day[1] = round(day[1] + l_gross - l_cogs - l_ship - l_gw, 2)

                    arb_key = (s_raw or title).strip().lower()[:120]
                    arb_ch = sku_channel_stats.setdefault(arb_key, {}).setdefault(o_ch, {
                        "sku_key": s_key,
                        "sku": s_raw or (cat_match.get("sku") or "-"),
                        "title": (cat_match.get("title") or title)[:140],
                        "image_url": cat_match.get("image_url") or "",
                        "channel": o_ch,
                        "units_sold": 0,
                        "gross_revenue": 0.0,
                        "total_cogs": 0.0,
                        "total_fees": 0.0,
                        "unit_cost": round(unit_cost, 2),
                    })
                    arb_ch["units_sold"] += qty
                    arb_ch["gross_revenue"] += l_gross
                    arb_ch["total_cogs"] += l_cogs
                    arb_ch["total_fees"] += (l_ship + l_gw)
            else:
                order_cogs = round(order_total * default_cogs_ratio, 2)
                cogs_estimated += order_cogs

            if order_has_date:
                day = day_totals.setdefault(order_dt.date(), {"orders": 0, "revenue": 0.0, "net": 0.0})
                day["orders"] += 1
                day["revenue"] += order_total
                day["net"] += order_total - order_cogs - order_ship - order_gw

            total_cogs += order_cogs
            ch_bucket["total_cogs"] += order_cogs
            if row is not None:
                row.update(
                    state="partly_refunded" if partial_refund > 0 else "sold", gross=order_total + partial_refund, refund=partial_refund,
                    tax=tax_left if refund_paid > 0 else order_tax, gift_cards=gift_sold - gift_back,
                    cogs=order_cogs, shipping=order_ship, fees=order_gw, cost_guessed=cost_guessed,
                    shipping_basis="none" if not shipped and order_ship <= 0 else "unknown" if order_ship <= 0 else "assumed" if ship_is_assumed else "entered",
                )
            if is_yesterday:
                y_orders += 1
                y_gross += order_total
                y_cogs += order_cogs
                y_ship += order_ship
                y_gw += order_gw

            if len(transactions) < 35 and (line_items or not all_lines):
                prod_lbl = str(o.get("product_title") or o.get("product_titles") or "").strip()
                desc = f"{o_ch.title()} Sipariş {_order_ref(o)}" + (f" · {prod_lbl[:32]}" if prod_lbl else "")
                transactions.append({
                    "description": desc,
                    "type": "income",
                    "amount": round(order_total, 2),
                    "currency": currency,
                    "date": order_date_str,
                    "source": o_ch,
                })

            if order_has_date:
                customer_rows.append({"key": person[0], "day": order_dt.date(), "sales": order_total, "kept": order_total - order_cogs - order_ship - order_gw, "sold": True})
            cust_key = person[0] or f"anon_{o.get('order_id')}"
            customer_orders.setdefault(cust_key, []).append({
                "dt": order_dt,
                "amount": order_total,
                "is_anon": not person[0],
                "display_name": person[1] or cust_key,
                "customer_id": person[2],
            })

    if lost_cost > 0:
        data_notes.append(data_note("refund_cost_lost", count=lost_units, amount=f"{lost_cost:,.2f}", cur=currency))
    if restock_unknown:
        data_notes.append(data_note("refund_restock_unknown", count=restock_unknown))
    if fees_assumed > 0:
        data_notes.append(data_note("fees_assumed", count=fees_assumed_orders, amount=f"{fees_assumed:,.2f}", cur=currency))
    if sales_tax > 0:
        data_notes.append(data_note("sales_tax", amount=f"{sales_tax:,.2f}", cur=currency))
    if gift_cards > 0:
        data_notes.append(data_note("gift_cards", amount=f"{gift_cards:,.2f}", cur=currency))
    if shipping_income:
        data_notes.append(data_note("shipping_income", amount=f"{shipping_income:,.2f}", cur=currency))
    if shipping_assumed > 0:
        data_notes.append(data_note("shipping_assumed", amount=f"{shipping_assumed:,.2f}", cur=currency))
    if tax_unknown:
        data_notes.append(data_note("sales_tax_unknown", channel=", ".join(sorted(c.title() for c in tax_unknown))))

    # A synced campaign row is one total for a whole period. Daily totals replace it where the channel has them.
    ad_daily_state = ad_daily_state or {}
    spend_rows = [r for r in ad_rows or [] if not (str(r.get("source") or "").endswith("_live") and str(r.get("channel") or "") in ad_daily_state)]
    undated = any(str(r.get("source") or "").endswith("_live") and _safe_float(r.get("spend"), 0.0) > 0 for r in spend_rows)
    period_rows = [r for r in spend_rows if _safe_float(r.get("spend"), 0.0) > 0]
    spend_rows, ads_without_rate = _ads_in(currency, spend_rows + ad_daily.rows(ad_daily_state), today, fx, data_notes)
    for ch, state in ad_daily_state.items():
        if time_zone and state.get("time_zone") and datetime.now(zone).utcoffset() != datetime.now(ad_daily.zone(state["time_zone"])).utcoffset():
            data_notes.append(data_note("zones_differ", channel=ch.title(), ad=state["time_zone"], shop=time_zone))

    def _ads_known(start: Any, end: Any) -> bool:
        return not undated and not ads_without_rate and all(ad_daily.covers(s, start, end, yesterday) for s in ad_daily_state.values())

    # Match costs to sales: spend from before the first synced order belongs to revenue that is not in this P&L.
    def _ads_between(start: Any, end: Any, field: str = "spend") -> float:
        total = 0.0
        for r in spend_rows:
            ad_day = _iso_day(r.get("period_date"))
            if ad_day is None and start != first_order_day:
                continue
            if ad_day is not None and ((start and ad_day < start) or (end and ad_day > end)):
                continue
            total += _safe_float(r.get(field), 0.0)
        return round(total, 2)

    ad_spend = None if ads_without_rate else _ads_between(first_order_day, None)
    ad_revenue = None if ads_without_rate else _ads_between(first_order_day, None, "revenue")
    history = _build_history(
        day_totals, first_order_day, today, _ads_between,
        ads_known=_ads_known,
    )
    for d in history["daily_actuals"]:
        if refunded_by_day.get(_iso_day(d["date"])):
            d["total_orders"] = d["orders"] + refunded_by_day[_iso_day(d["date"])]

    # Include catalog SKUs with 0 sales so merchant can set their unit costs too
    for s_key, cat_item in catalog.items():
        if s_key not in sku_stats:
            u_cost, cost_src = _resolve_unit_cost(s_key, cat_item["price"])
            sku_stats[s_key] = {
                "sku_key": s_key,
                "sku": cat_item["sku"],
                "title": cat_item["title"],
                "category": cat_item.get("category") or "Genel",
                "image_url": cat_item.get("image_url") or "",
                "price": cat_item["price"],
                "unit_cost": round(u_cost, 2),
                "cost_source": cost_src,
                "shopify_cost": cat_item.get("shopify_cost"),
                "inventory": cat_item["inventory"],
                "product_id": cat_item["product_id"],
                "units_sold": 0,
                "gross_revenue": 0.0,
                "total_cogs": 0.0,
                "shipping_alloc": 0.0,
                "gateway_alloc": 0.0,
            }

    # Add ad campaign expenses to recent ledger feed
    for ad in (ad_rows or [])[:15]:
        sp = _safe_float(ad.get("spend"), 0.0)
        if sp > 0:
            transactions.append({
                "description": f"Reklam ({str(ad.get('channel') or 'ad').upper()}) · {str(ad.get('campaign_name') or '')[:32]}",
                "type": "expense",
                "amount": round(sp, 2),
                "currency": str(ad.get("currency") or currency)[:6],
                "date": (_iso_day(ad.get("period_date")) or today).strftime("%d.%m.%Y"),
                "source": "ads",
            })

    sku_list: List[Dict[str, Any]] = []
    return_bleed_skus: List[Dict[str, Any]] = []
    total_return_bleed = 0.0
    for rec in sku_stats.values():
        g_rev = round(rec["gross_revenue"], 2)
        c_tot = round(rec["total_cogs"], 2)
        sh_tot = round(rec["shipping_alloc"], 2)
        gw_tot = round(rec["gateway_alloc"], 2)
        net_p = round(g_rev - c_tot - sh_tot - gw_tot, 2)
        margin_pct = round((net_p / g_rev) * 100.0, 1) if g_rev > 0 else (
            round(((rec["price"] - rec["unit_cost"]) / rec["price"]) * 100.0, 1) if rec["price"] > 0 else 0.0
        )
        status = "losing" if (g_rev > 0 and net_p < 0) else ("low_margin" if margin_pct < 15.0 else "profitable")
        unit_profit = round(rec["price"] - rec["unit_cost"], 2)
        units_sold = int(rec["units_sold"] or 0)
        inv_qty = None if rec["inventory"] is None else int(rec["inventory"])  # None: Shopify does not track it

        rb_info = return_bleed_by_sku.get(rec["sku_key"]) or return_bleed_by_sku.get(rec["title"], {})
        ref_units = int(rb_info.get("refunded_units") or 0)
        ref_amt = round(_safe_float(rb_info.get("refunded_amount"), 0.0), 2)
        wasted_ship = round(_safe_float(rb_info.get("wasted_shipping"), 0.0), 2)
        ret_rate = round((ref_units / max(1, units_sold + ref_units)) * 100.0, 1) if ref_units > 0 else 0.0
        net_after_bleed = round(net_p - wasted_ship, 2)
        total_return_bleed += wasted_ship

        daily_vel = units_sold / sales_window_days if units_sold > 0 else 0.0
        orders_with = len(rec.get("order_refs") or ())
        # Under three orders or two weeks there is a rough pace but no basis for an order quantity.
        pace_basis = "no_sales" if units_sold <= 0 else ("ok" if orders_with >= MIN_ORDERS_FOR_PACE and sales_window_days >= MIN_DAYS_FOR_PACE else "insufficient_history")
        # A gift card never runs out and a draft or archived product is not sold: neither can be "out of stock".
        # A line typed into an order by hand is not on any shelf either.
        in_catalogue = catalog.get(rec["sku_key"])
        stock_basis = in_catalogue["stock_basis"] if in_catalogue else "not_in_catalogue"
        no_shelf = stock_basis in ("gift_card", "not_on_sale")
        demand = None
        if pace_basis == "ok":
            units_by_day, cut, older = _units_by_day(rec, first_order_day, today, sold_out=not no_shelf and inv_qty is not None and inv_qty <= 0)
            if not older or sum(1 for u in units_by_day if u) >= MIN_ORDERS_FOR_PACE:
                demand = forecast_demand(units_by_day, 30)
                if demand["daily"] is not None:
                    daily_vel, demand["sold_out_days_left_out"] = demand["daily"], cut
                else:
                    pace_basis, demand = "insufficient_history", None  # new to the shop: two weeks are not over yet
            # else: a slow seller; its average over the whole history says more than one sale in three months
        days_left = round(max(0, inv_qty) / daily_vel, 1) if daily_vel > 0 and inv_qty is not None and not no_shelf else None
        if no_shelf:
            reorder_st = "not_needed"
        elif inv_qty is None:
            reorder_st = "unknown"
        elif inv_qty <= 0:
            reorder_st = "out_of_stock"
        elif days_left is not None and days_left <= 14.0:
            reorder_st = "critical"
        elif days_left is not None and days_left <= 30.0:
            reorder_st = "warning"
        else:
            reorder_st = "healthy"
        suggested_reorder = max(0, math.ceil(daily_vel * 30.0 - inv_qty - 1e-9)) if pace_basis == "ok" and inv_qty is not None and not no_shelf else 0
        # With a supplier the quantity covers the delivery time and a reserve as well; without one it is 30 days of sales.
        order_rules = supply_plan.rules_for(supply, rec["sku_key"], currency, today) if pace_basis == "ok" and daily_vel > 0 and inv_qty is not None and not no_shelf else None
        if order_rules:
            advice = order_advice(daily=daily_vel, day_sd=(demand or {}).get("day_sd") or 0.0, on_hand=inv_qty, unit_cost=rec["unit_cost"] or None, **order_rules["advice"])
            order_rules = {**advice, "supplier": order_rules["supplier"], "on_order_late": order_rules["on_order_late"]}
            suggested_reorder = advice["order_qty"]
        sku_entry = {
            "sku_key": rec["sku_key"],
            "sku": rec["sku"],
            "title": rec["title"],
            "category": rec.get("category") or "Genel",
            "image_url": rec.get("image_url") or "",
            "price": rec["price"],
            "unit_cost": rec["unit_cost"],
            "unit_profit": unit_profit,
            "shopify_cost": rec.get("shopify_cost"),
            "cost_source": rec["cost_source"],
            "inventory": inv_qty,
            "product_id": rec.get("product_id") or rec["sku_key"],
            "units_sold": units_sold,
            "orders_with_product": orders_with,
            "pace_basis": pace_basis,
            "supply": order_rules,
            "delivery_days": order_rules["lead_days"] if order_rules else None,
            "demand": demand and {k: round(v, 4) if isinstance(v, float) else v for k, v in demand.items()},
            "refunded_units": ref_units,
            "refunded_amount": ref_amt,
            "wasted_shipping": wasted_ship,
            "return_rate_pct": ret_rate,
            "net_after_bleed": net_after_bleed,
            "daily_velocity": round(daily_vel, 4),
            "days_of_stock_left": days_left,
            "reorder_status": reorder_st,
            "stock_basis": stock_basis,
            "suggested_reorder_qty": suggested_reorder,
            "recent_sales": rec.get("recent_sales") or {},  # {day: [units, kept before ads]}, last 90 days
            "gross_revenue": g_rev,
            "total_cogs": c_tot,
            "shipping_alloc": sh_tot,
            "gateway_alloc": gw_tot,
            "net_profit": net_p,
            "net_margin_pct": margin_pct,
            "status": status,
        }
        sku_list.append(sku_entry)
        if ref_units > 0 or status == "losing":
            return_bleed_skus.append(sku_entry)
    sku_list.sort(key=lambda x: (x["gross_revenue"], x["units_sold"], x["price"]), reverse=True)
    return_bleed_skus.sort(key=lambda x: (x["return_rate_pct"], x["wasted_shipping"], -x["net_profit"]), reverse=True)

    # Channel breakdown summary
    def _bucket_figures(cb: Dict[str, Any]) -> Dict[str, Any]:
        cg = round(cb["gross_revenue"], 2)
        cc = round(cb["total_cogs"], 2)
        cs = round(cb["total_shipping"], 2)
        cf = round(cb["total_fees"], 2)
        cnet = round(cg - cc - cs - cf, 2)
        tot_ord_cnt = cb["orders"] + cb["refunded_orders"]
        return {
            "orders": cb["orders"],
            "total_orders": tot_ord_cnt,
            "refunded_orders": cb["refunded_orders"],
            "return_rate_pct": round((cb["refunded_orders"] / max(1, tot_ord_cnt)) * 100.0, 1) if cb["refunded_orders"] > 0 else 0.0,
            "gross_revenue": cg,
            "refunded_amount": round(cb["refunded_amount"], 2),
            "total_cogs": cc,
            "total_shipping": cs,
            "total_fees": cf,
            "total_withholding": round(cb["total_withholding"], 2),
            "net_profit": cnet,
            "net_margin_pct": round((cnet / cg) * 100.0, 1) if cg > 0 else 0.0,
            "avg_order_value": round(cg / max(1, cb["orders"]), 2) if cb["orders"] > 0 else 0.0,
        }

    by_channel: Dict[str, Dict[str, Any]] = {}
    for (ch_key, _), cb in channel_stats.items():
        whole = by_channel.setdefault(ch_key, dict.fromkeys(cb, 0))
        for k, v in cb.items():
            whole[k] += v
    channel_breakdown: List[Dict[str, Any]] = [{"channel": ch_key, **_bucket_figures(cb)} for ch_key, cb in by_channel.items()]
    store_breakdown = [{"key": store_key, "channel": ch_key, **_bucket_figures(cb)} for (ch_key, store_key), cb in channel_stats.items() if store_key]
    channel_breakdown.sort(key=lambda x: (x["net_profit"], x["gross_revenue"]), reverse=True)

    # Multi-Channel SKU Arbitrage ("Aynı SKU hangi kanalda daha kârlı?")
    channel_arbitrage: List[Dict[str, Any]] = []
    for _, ch_map in sku_channel_stats.items():
        if len(ch_map) >= 2:
            per_ch = []
            sample = None
            for ch_name, row in ch_map.items():
                sample = sample or row
                rev = round(row["gross_revenue"], 2)
                cogs = round(row["total_cogs"], 2)
                fees = round(row["total_fees"], 2)
                net = round(rev - cogs - fees, 2)
                marg = round((net / rev) * 100.0, 1) if rev > 0 else 0.0
                units = max(1, int(row["units_sold"]))
                per_ch.append({
                    "channel": ch_name,
                    "units_sold": units,
                    "avg_price": round(rev / units, 2),
                    "gross_revenue": rev,
                    "net_profit": net,
                    "unit_profit": round(net / units, 2),
                    "net_margin_pct": marg,
                    "simulated": False,
                })
            per_ch.sort(key=lambda x: x["net_margin_pct"], reverse=True)
            best = per_ch[0]
            worst = per_ch[-1]
            gap = round(best["net_margin_pct"] - worst["net_margin_pct"], 1)
            worst_prof = channel_profiles.get(worst["channel"]) or {}
            fee_drag = (_safe_float(worst_prof.get("commission_pct"), 0.0) + _safe_float(worst_prof.get("withholding_pct"), 0.0)) / 100.0
            keep_ratio = max(0.25, 1.0 - fee_drag)
            needed_extra_rev = max(0.0, best["unit_profit"] - worst["unit_profit"]) / keep_ratio
            hike_pct = round((needed_extra_rev / max(1.0, worst["avg_price"])) * 100.0, 1) if needed_extra_rev > 0 else 0.0
            channel_arbitrage.append({
                "sku_key": sample["sku_key"],
                "sku": sample["sku"],
                "title": sample["title"],
                "image_url": sample["image_url"],
                "mode": "live_multi",
                "channels": per_ch,
                "best_channel": best["channel"],
                "worst_channel": worst["channel"],
                "margin_gap_pct": gap,
                "suggested_price_hike_pct": hike_pct,
                "advice": (
                    f"{best['channel'].title()} katkı marjı (%{best['net_margin_pct']}), "
                    f"{worst['channel'].title()} marjından (%{worst['net_margin_pct']}) +{gap} puan yüksek."
                    + (f" {worst['channel'].title()} fiyatını %{hike_pct} artırmak birim kârı eşitler." if hike_pct >= 1.0 else "")
                ),
            })

    # If fewer than 3 live multi-channel SKUs exist, add simulated cross-channel benchmarks for top SKUs
    if len(channel_arbitrage) < 3 and sku_list:
        existing_keys = {a["sku_key"] for a in channel_arbitrage}
        active_or_default_chs = [c["channel"] for c in channel_breakdown] or ["shopify"]
        bench_chs = list(dict.fromkeys(active_or_default_chs + ["shopify", "trendyol", "amazon", "etsy"]))[:4]
        for s in sku_list:
            if len(channel_arbitrage) >= 5:
                break
            if s["sku_key"] in existing_keys or s["price"] <= 0:
                continue
            per_ch = []
            for ch_name in bench_chs:
                prof = channel_profiles.get(ch_name) or {}
                c_pct = _safe_float(prof.get("commission_pct"), 0.0) / 100.0
                w_pct = _safe_float(prof.get("withholding_pct"), 0.0) / 100.0
                fix_f = _safe_float(prof.get("fixed_fee"), 0.0)
                sh_f = _safe_float(prof.get("shipping_per_order"), 0.0)
                est_fee = round((s["price"] * (c_pct + w_pct)) + fix_f + sh_f, 2)
                est_net = round(s["price"] - s["unit_cost"] - est_fee, 2)
                est_marg = round((est_net / s["price"]) * 100.0, 1)
                per_ch.append({
                    "channel": ch_name,
                    "units_sold": s["units_sold"] if ch_name in active_or_default_chs else 0,
                    "avg_price": s["price"],
                    "gross_revenue": s["gross_revenue"] if ch_name in active_or_default_chs else s["price"],
                    "net_profit": est_net,
                    "unit_profit": est_net,
                    "net_margin_pct": est_marg,
                    "simulated": ch_name not in active_or_default_chs,
                })
            per_ch.sort(key=lambda x: x["net_margin_pct"], reverse=True)
            best, worst = per_ch[0], per_ch[-1]
            gap = round(best["net_margin_pct"] - worst["net_margin_pct"], 1)
            worst_prof = channel_profiles.get(worst["channel"]) or {}
            fee_drag = (_safe_float(worst_prof.get("commission_pct"), 0.0) + _safe_float(worst_prof.get("withholding_pct"), 0.0)) / 100.0
            keep_ratio = max(0.25, 1.0 - fee_drag)
            needed_extra = max(0.0, best["unit_profit"] - worst["unit_profit"]) / keep_ratio
            hike_pct = round((needed_extra / max(1.0, worst["avg_price"])) * 100.0, 1) if needed_extra > 0 else 0.0
            channel_arbitrage.append({
                "sku_key": s["sku_key"],
                "sku": s["sku"],
                "title": s["title"],
                "image_url": s["image_url"],
                "mode": "simulated_cross",
                "channels": per_ch,
                "best_channel": best["channel"],
                "worst_channel": worst["channel"],
                "margin_gap_pct": gap,
                "suggested_price_hike_pct": hike_pct,
                "advice": (
                    f"Aynı fiyatta {best['channel'].title()} (%{best['net_margin_pct']} marj) vs "
                    f"{worst['channel'].title()} (%{worst['net_margin_pct']} marj) — {gap} puan fark."
                    + (f" {worst['channel'].title()} fiyatını +%{hike_pct} yukarı konumlayın." if hike_pct >= 1.0 else "")
                ),
            })
    channel_arbitrage.sort(key=lambda x: (0 if x["mode"] == "live_multi" else 1, -x["margin_gap_pct"]))

    # Customer list + LTV & Cohort Retention Matrix
    customers_list: List[Dict[str, Any]] = []
    cohort_buckets: Dict[str, Dict[str, Any]] = {}
    for cust_key, c_ords in customer_orders.items():
        c_ords.sort(key=lambda x: x["dt"])
        cnt = len(c_ords)
        spent = round(sum(x["amount"] for x in c_ords), 2)
        first_dt = c_ords[0]["dt"]
        last_dt = c_ords[-1]["dt"]
        seg = "Sadık müşteri" if cnt >= 3 else ("Aktif" if cnt == 2 else "Yeni müşteri")
        display_name = "Misafir Müşteri" if c_ords[0]["is_anon"] else (c_ords[0].get("display_name") or cust_key)
        if not c_ords[0]["is_anon"]:
            customers_list.append({
                "_id": c_ords[0]["customer_id"],
                "email": display_name,
                "orders": cnt,
                "total_spent": spent,
                "aov": round(spent / cnt, 2) if cnt else 0.0,
                "first_order": first_dt.strftime("%Y-%m-%d"),
                "last_order": last_dt.strftime("%Y-%m-%d"),
                "segment": seg,
            })

            c_month = first_dt.strftime("%Y-%m")
            bucket = cohort_buckets.setdefault(c_month, {
                "cohort_month": c_month,
                "customers": 0,
                "repeat_customers": 0,
                "m0_rev": 0.0,
                "m1_rev": 0.0,
                "m2_rev": 0.0,
                "total_rev": 0.0,
            })
            bucket["customers"] += 1
            if cnt >= 2:
                bucket["repeat_customers"] += 1
            for ord_item in c_ords:
                months_diff = (ord_item["dt"].year - first_dt.year) * 12 + (ord_item["dt"].month - first_dt.month)
                amt = ord_item["amount"]
                bucket["total_rev"] += amt
                if months_diff <= 0:
                    bucket["m0_rev"] += amt
                elif months_diff == 1:
                    bucket["m1_rev"] += amt
                else:
                    bucket["m2_rev"] += amt

    if raw_customers:
        known_emails = {str(c.get("email") or "").strip().lower() for c in customers_list}
        for rc in raw_customers:
            if not isinstance(rc, dict):
                continue
            rc_id = str(rc.get("id") or "").strip()
            rc_email = str(rc.get("email") or "").strip()
            rc_name = str(rc.get("display_name") or "").strip()
            rc_label = rc_email or (
                f"{rc_name} (#{rc_id})" if rc_name and rc_id else (rc_name or (f"Shopify Customer #{rc_id}" if rc_id else ""))
            )
            if not rc_label:
                continue
            id_tag = f"(#{rc_id})" if rc_id else ""
            id_fallback = f"shopify customer #{rc_id}".lower() if rc_id else ""
            matched = next(
                (
                    c for c in customers_list
                    if (rc_id and c.get("_id") == rc_id)
                    or str(c.get("email") or "").strip().lower() == rc_label.lower()
                    or (rc_email and str(c.get("email") or "").strip().lower() == rc_email.lower())
                    or (id_tag and id_tag.lower() in str(c.get("email") or "").lower())
                    or (id_fallback and str(c.get("email") or "").strip().lower() == id_fallback)
                ),
                None,
            )
            if matched is not None:
                if rc_email or rc_name:
                    matched["email"] = rc_label
                ever = int(_safe_float(rc.get("orders_count"), 0))
                if ever > matched["orders"]:  # orders from before the period that can be read
                    spent = round(max(matched["total_spent"], _safe_float(rc.get("total_spent"), 0.0)), 2)
                    matched.update(orders=ever, total_spent=spent, aov=round(spent / ever, 2), segment="Sadık müşteri" if ever >= 3 else "Aktif")
                continue
            cnt = max(0, int(_safe_float(rc.get("orders_count"), 0)))
            spent = round(max(0.0, _safe_float(rc.get("total_spent"), 0.0)), 2)
            seg = "Sadık müşteri" if cnt >= 3 else ("Aktif" if cnt == 2 else "Yeni müşteri")
            created_s = str(rc.get("created_at") or "")[:10]
            customers_list.append({
                "email": rc_label,
                "orders": cnt,
                "total_spent": spent,
                "aov": round(spent / cnt, 2) if cnt else 0.0,
                "first_order": created_s,
                "last_order": created_s,
                "segment": seg,
            })
            # No cohort for them: the day they registered is not the day they bought, and their orders cannot be read.
            known_emails.add(rc_label.lower())

    customers_list.sort(key=lambda x: (x["total_spent"], x["orders"]), reverse=True)
    for c in customers_list:
        c.pop("_id", None)
    buyers = [c for c in customers_list if c["orders"] > 0]  # someone who only registered cannot "come back"
    insights = customer_insights.build(
        customer_rows, today=today, history_start=first_order_day, ads_known=lambda a, b: _ads_known(a, b), ads_between=lambda a, b: _ads_between(a, b),
        lifetime={f"id:{c['id']}": int(_safe_float(c.get("orders_count"), 0)) for c in raw_customers or [] if isinstance(c, dict) and c.get("id")},
    ) if customers_auth_ok else {"available": False, "reason": "no_permission"}
    cohorts_list: List[Dict[str, Any]] = []
    for c_month in sorted(cohort_buckets.keys(), reverse=True)[:8]:
        b = cohort_buckets[c_month]
        cust_n = max(1, b["customers"])
        cohorts_list.append({
            "cohort_month": c_month,
            "customers": b["customers"],
            "repeat_customers": b["repeat_customers"],
            "repeat_rate_pct": round((b["repeat_customers"] / cust_n) * 100.0, 1),
            "m0_rev": round(b["m0_rev"], 2),
            "m1_rev": round(b["m1_rev"], 2),
            "m2_rev": round(b["m2_rev"], 2),
            "total_rev": round(b["total_rev"], 2),
            "avg_ltv": round(b["total_rev"] / cust_n, 2),
        })

    net_sales = round(gross_rev, 2)
    profit_before_ads = round(net_sales - total_cogs - total_shipping - total_gateway, 2)
    # A contribution profit: rent, salaries, software and tax are not in it.
    net_profit = None if ad_spend is None else round(profit_before_ads - ad_spend, 2)
    net_margin_pct = None if net_profit is None else (round((net_profit / net_sales) * 100.0, 1) if net_sales > 0 else 0.0)
    # Marketing efficiency ratio: all sales over ad spend. ROAS counts only the sales the ad platform reports.
    mer = None if ad_spend is None else (round(net_sales / ad_spend, 2) if ad_spend > 0 else None)
    channel_roas = None if ad_spend is None else (round(ad_revenue / ad_spend, 2) if ad_spend > 0 else None)

    # A typed-in or period row does not say what was spent yesterday, so one such row makes yesterday unknown.
    y_before_ads = round(y_gross - y_cogs - y_ship - y_gw, 2)
    y_known = not period_rows and _ads_known(yesterday, yesterday)
    y_ads = _ads_between(yesterday, yesterday) if y_known else None
    y_ad_revenue = _ads_between(yesterday, yesterday, "revenue") if y_known else 0.0

    # A cost is worth asking for when it changes a profit: sold, or on sale. Never for a gift card.
    cost_items = [s for s in sku_list if s["stock_basis"] != "gift_card" and (s["units_sold"] > 0 or s["stock_basis"] == "stocked")]
    estimated_sku_count = sum(1 for s in cost_items if s["cost_source"] == "estimated")
    critical_stock_skus = sum(1 for s in sku_list if s["reorder_status"] in ("critical", "out_of_stock"))
    out_of_stock_skus = sum(1 for s in sku_list if s["reorder_status"] == "out_of_stock")

    # Demand-Based Sales & Inventory Forecast
    momentum_pct = 0.0
    peak_day_label = ""  # unknown until there are orders
    peak_day_orders = 0
    if orders_df is not None and not orders_df.empty and "created_at" in orders_df.columns:
        valid_ts = pd.to_datetime(orders_df["created_at"], utc=True, errors="coerce").dropna().sort_values().dt.tz_convert(zone)
        if len(valid_ts) >= 4:
            mid = len(valid_ts) // 2
            first_span = max(1.0, (valid_ts.iloc[mid - 1] - valid_ts.iloc[0]).total_seconds() / 86400.0)
            second_span = max(1.0, (valid_ts.iloc[-1] - valid_ts.iloc[mid]).total_seconds() / 86400.0)
            rate_1 = mid / first_span
            rate_2 = (len(valid_ts) - mid) / second_span
            if rate_1 > 0:
                raw_mom = ((rate_2 - rate_1) / rate_1) * 100.0
                momentum_pct = round(max(-35.0, min(60.0, raw_mom)), 1)
        if len(valid_ts) >= 1:
            day_names = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]
            counts = valid_ts.dt.weekday.value_counts()
            if not counts.empty:
                top_wd = int(counts.index[0])
                peak_day_label = day_names[top_wd] if 0 <= top_wd < 7 else ""
                peak_day_orders = int(counts.iloc[0])

    daily_rev_rate = (net_sales / sales_window_days) if sales_window_days > 0 else 0.0
    daily_ord_rate = (active_orders_count / sales_window_days) if sales_window_days > 0 else 0.0
    margin_ratio = None if net_profit is None else ((net_profit / net_sales) if net_sales > 0 else 0.0)

    actuals = history["daily_actuals"]

    def _horizon(days: int) -> Dict[str, Any]:
        rev, ords = (forecast_demand([d[k] for d in actuals], days) for k in ("revenue", "orders"))
        proj_rev = round(rev["expected"], 2)
        proj_ord = int(round(ords["expected"] or 0))
        proj_profit = None if margin_ratio is None else round(proj_rev * margin_ratio, 2)
        return {
            "days": days,
            "projected_orders": proj_ord,
            "projected_revenue": proj_rev,
            "revenue_low": round(rev["low"], 2),
            "revenue_high": round(rev["high"], 2),
            "projected_net_profit": proj_profit,
        }

    sku_demand: List[Dict[str, Any]] = []
    for s in sku_list[:35]:
        vel, demand = _safe_float(s.get("daily_velocity"), 0.0), s.get("demand") or {}
        f_30_units = round(vel * 30.0, 1)
        inv, enough = s.get("inventory"), s["pace_basis"] != "insufficient_history"
        gap_qty = s["suggested_reorder_qty"]  # the same advice on every screen
        f_30_rev = round(f_30_units * _safe_float(s.get("price"), 0.0), 2)
        days_cov = s["days_of_stock_left"]
        sku_demand.append({
            "sku_key": s["sku_key"],
            "sku": s["sku"],
            "title": s["title"],
            "image_url": s["image_url"],
            "inventory": inv,
            "daily_velocity": round(vel, 4),
            "pace_basis": s["pace_basis"],
            "forecast_30d_units": f_30_units if enough else None,
            "forecast_30d_revenue": f_30_rev if enough else None,
            "forecast_30d_low": demand.get("low"),
            "forecast_30d_high": demand.get("high"),
            "forecast_method": demand.get("method"),
            "forecast_confidence": demand.get("confidence"),
            "forecast_error_pct": demand.get("error_pct"),
            "forecast_tested_weeks": demand.get("tested_weeks") or 0,
            "sold_out_days_left_out": demand.get("sold_out_days_left_out") or 0,
            "stock_coverage_days": days_cov,
            "recommended_buy_qty": gap_qty,
        })
    sku_demand.sort(key=lambda x: (x["recommended_buy_qty"], x["forecast_30d_revenue"] or 0), reverse=True)

    outlook = forecast_demand([d["revenue"] for d in actuals], 30)
    confidence = {"high": "yüksek", "medium": "orta"}.get(outlook["confidence"], "başlangıç")
    forecastable = active_orders_count >= MIN_ORDERS_FOR_PACE and sales_window_days >= MIN_DAYS_FOR_PACE and outlook["expected"] is not None
    demand_forecast = {
        "momentum_pct": momentum_pct,
        "confidence": confidence,
        "peak_weekday": peak_day_label,
        "peak_weekday_orders": peak_day_orders,
        "daily_avg_revenue": round(daily_rev_rate, 2),
        "daily_avg_orders": round(daily_ord_rate, 2),
        "status": "ok" if forecastable else "insufficient_history",
        "method": outlook["method"],
        "tested_weeks": outlook["tested_weeks"],
        "error_pct": outlook["error_pct"],
        "baseline_error_pct": outlook["baseline_error_pct"],
        "horizons": [_horizon(30), _horizon(60), _horizon(90)] if forecastable else [],
        "sku_demand": sku_demand[:20],
        "daily_actuals": history["daily_actuals"],
        "monthly_series": history["monthly_series"],
    }

    return {
        "shop_domain": shop_domain,
        "currency": currency,
        "time_zone": time_zone or "UTC",
        "data_notes": data_notes,
        "sales_window_days": sales_window_days,
        "config": defaults,
        "channel_profiles": channel_profiles,
        "channel_breakdown": channel_breakdown,
        "store_breakdown": store_breakdown,  # before ads: ad spend is not known per store
        "channel_arbitrage": channel_arbitrage[:15],
        "total_return_bleed": round(total_return_bleed, 2),
        "return_bleed_skus": return_bleed_skus[:20],
        "demand_forecast": demand_forecast,
        "pnl": {
            "total_orders": active_orders_count + refunded_orders_count,  # what the store itself counts
            "orders": active_orders_count,  # those that count as a sale: not fully refunded or cancelled
            "refunded_orders": refunded_orders_count,
            "gift_card_orders": gift_only,
            "gross_revenue": round(gross_rev + refunded_amt, 2),
            "refunded_amount": round(refunded_amt, 2),
            "net_sales": net_sales,
            "sales_tax": round(sales_tax, 2) if not tax_unknown else None,  # collected, in neither sales nor profit
            "shipping_income": None if shipping_income is None else round(shipping_income, 2),  # part of net_sales, None: not stated
            "gift_card_sales": round(gift_cards, 2),  # in neither sales nor profit
            "total_cogs": round(total_cogs, 2),
            "cogs_estimated": round(cogs_estimated, 2),
            "cogs_lost": round(lost_cost, 2),  # part of total_cogs: refunded goods that did not come back
            "restock_unknown_orders": restock_unknown,
            "total_shipping": round(total_shipping, 2),
            "shipping_assumed": round(shipping_assumed, 2),  # part of total_shipping that is only what buyers paid
            "shipping_unknown_orders": shipping_unknown,
            "total_gateway": round(total_gateway, 2),
            "fees_stated": round(fees_stated, 2),
            "fees_assumed": round(fees_assumed, 2),
            "ad_spend": ad_spend,
            "ad_revenue": ad_revenue,
            "net_profit": net_profit,
            "net_margin_pct": net_margin_pct,
            "profit_before_ads": profit_before_ads,
            "profit_basis": "contribution",
            "mer": mer,
            "blended_roas": mer,
            "channel_roas": channel_roas,
            "ads_start": first_order_day.isoformat() if first_order_day else None,
        },
        "current_period_pnl": history["current_period_pnl"],
        "previous_pnl": history["previous_pnl"],
        "yesterday_pnl": {
            "date": yesterday.isoformat(),
            "orders": y_orders,
            "total_orders": y_orders + refunded_by_day.get(yesterday, 0),
            "net_sales": round(y_gross, 2),
            "refunded_amount": round(y_refunds, 2),
            "total_cogs": round(y_cogs, 2),
            "shipping_and_fees": round(y_ship + y_gw, 2),
            "profit_before_ads": y_before_ads,
            "ad_spend": y_ads,
            "net_profit": round(y_before_ads - y_ads, 2) if y_ads is not None else None,
            "roas": round(y_ad_revenue / y_ads, 2) if y_ads else None,
        },
        "skus": sku_list[:100],
        "sku_count": len(sku_list),  # `skus` is cut at 100; counts and shares below cover all of them
        "product_count": len({s["product_id"] for s in sku_list}),
        "stock_watch": _stock_watch(sku_list),
        "estimated_sku_count": estimated_sku_count,
        "cost_item_count": len(cost_items),
        "catalogue_products": len({c["product_id"] for c in catalog.values()}) if catalog else None,
        "critical_stock_skus": critical_stock_skus,
        "out_of_stock_skus": out_of_stock_skus,
        "customers": customers_list[:60],
        "cohorts": cohorts_list,
        "ltv_summary": {
            "total_unique_customers": len(customers_list),
            "data_available": bool(customers_list and customers_auth_ok),
            "customers_auth_ok": bool(customers_auth_ok),
            "repeat_rate_pct": round(sum(1 for c in buyers if c["orders"] >= 2) / len(buyers) * 100.0, 1) if (buyers and customers_auth_ok) else None,
            "avg_ltv": round(sum(c["total_spent"] for c in buyers) / len(buyers), 2) if (buyers and customers_auth_ok) else None,
        },
        "customer_insights": insights,
        "transactions": transactions[:40],
    }


def _roas_note(pnl: Dict[str, Any]) -> str:
    """ROAS is ad revenue over ad spend; without spend there is none to show."""
    return f" · Reklam ROAS: {fmt_num(pnl.get('channel_roas'), 'tr', 2)}x" if _safe_float(pnl.get("ad_spend"), 0.0) > 0 else ""


def _yesterday_line(y: Dict[str, Any], cur: str) -> tuple[str, float, str]:
    """Label, amount and side note for yesterday. Without a daily ad figure the profit is named as before ads."""
    sales = f"Ciro: {fmt_num(y.get('net_sales'), 'tr')} {cur}"
    if y.get("net_profit") is not None:
        return "Dünkü katkı kârı", _safe_float(y.get("net_profit"), 0.0), sales
    return "Dünkü reklam öncesi kâr", _safe_float(y.get("profit_before_ads"), 0.0), f"{sales} · Günlük reklam tutarı bilinmiyor"


def build_daily_digest_html(
    user_name: str,
    shop_domain: str,
    pnl: Dict[str, Any],
    yesterday_pnl: Dict[str, Any],
    top_skus: List[Dict[str, Any]],
    currency: str = "USD",
    window_days: Optional[int] = None,
) -> str:
    cur = currency or "USD"
    y_label, y_profit, y_note = _yesterday_line(yesterday_pnl, cur)
    y_color = "#1b5e20" if y_profit >= 0 else "#9e2a2b"
    known = pnl.get("net_profit") is not None  # spend in a currency without a rate leaves only the figure before ads
    n_profit = _safe_float(pnl.get("net_profit") if known else pnl.get("profit_before_ads"), 0.0)
    n_color = "#1b5e20" if n_profit >= 0 else "#9e2a2b"
    window = f"son {int(window_days)} günlük" if window_days else "dönemlik"

    sku_rows = ""
    for s in (top_skus or [])[:3]:
        sp_color = "#1b5e20" if _safe_float(s.get("net_profit"), 0.0) >= 0 else "#9e2a2b"
        sku_rows += (
            f"<tr><td style='padding:8px;border-bottom:1px solid #eee'>{s.get('title','')[:45]}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #eee'>{s.get('units_sold',0)}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #eee;color:{sp_color};font-weight:700'>"
            f"{fmt_num(s.get('net_profit'), 'tr')} {cur} (%{fmt_num(s.get('net_margin_pct'), 'tr', 1)})</td></tr>"
        )
    if not sku_rows:
        sku_rows = "<tr><td colspan='3' style='padding:8px;color:#786f60'>Henüz SKU satış verisi yok.</td></tr>"

    first = (user_name or "Merhaba").split()[0]
    shop_lbl = shop_domain or "OPS Çalışma Alanı"
    return f"""
    <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e4ddd2;border-radius:12px;overflow:hidden">
      <div style="background:#171510;padding:24px 28px;color:#ffffff">
        <div style="font-size:22px;font-weight:700;letter-spacing:-0.02em">OPS<span style="color:#c9963a">.</span> Intelligence</div>
        <div style="font-size:12px;color:#d6c7a8;margin-top:4px">Günlük Katkı kârı &amp; ROAS Özeti · {shop_lbl}</div>
      </div>
      <div style="padding:26px 28px">
        <p style="margin:0 0 14px;font-size:15px;color:#171510">Merhaba {first},</p>
        <p style="margin:0 0 18px;font-size:13.5px;color:#62594b"><strong>{yesterday_pnl.get('date','')}</strong> günü ve {window} mağaza net kârlılık özetiniz:</p>
        <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:20px">
          <div style="flex:1;min-width:220px;background:#fbf9f4;border:1px solid #e4ddd2;border-radius:10px;padding:14px">
            <div style="font-size:11px;font-weight:700;color:#786f60;text-transform:uppercase">{y_label} ({order_count(yesterday_pnl, 'tr')} sipariş)</div>
            <div style="font-size:24px;font-weight:800;color:{y_color};margin-top:4px">{fmt_num(y_profit, 'tr')} {cur}</div>
            <div style="font-size:12px;color:#62594b;margin-top:6px">{y_note}</div>
          </div>
          <div style="flex:1;min-width:220px;background:#fbf9f4;border:1px solid #e4ddd2;border-radius:10px;padding:14px">
            <div style="font-size:11px;font-weight:700;color:#786f60;text-transform:uppercase">Dönem katkı kârı ({'ürün, kargo, ödeme ve reklam' if known else 'ürün, kargo ve ödeme'} giderlerinden sonra)</div>
            <div style="font-size:24px;font-weight:800;color:{n_color};margin-top:4px">{fmt_num(n_profit, 'tr')} {cur}</div>
            <div style="font-size:12px;color:#62594b;margin-top:6px">{"Katkı marjı: %" + fmt_num(pnl.get('net_margin_pct'), 'tr', 1) + _roas_note(pnl) if known else "Reklam harcamasının kuru alınamadı"} · Kira, maaş ve vergi hariç</div>
          </div>
        </div>
        <h3 style="margin:0 0 8px;font-size:14px;color:#171510">Öne Çıkan SKU Kârlılığı</h3>
        <table style="width:100%;border-collapse:collapse;font-size:12.5px">
          <thead><tr style="background:#f5efe2;text-align:left"><th style="padding:8px">Ürün / SKU</th><th style="padding:8px">Adet</th><th style="padding:8px">Katkı kârı</th></tr></thead>
          <tbody>{sku_rows}</tbody>
        </table>
        <div style="margin-top:24px;text-align:center">
          <a href="https://opsintelligence.org/app.html" style="display:inline-block;padding:12px 26px;background:#171510;color:#ffffff;text-decoration:none;border-radius:999px;font-size:13.5px;font-weight:700">Paneli Aç &amp; Detayları Gör →</a>
        </div>
      </div>
    </div>
    """


def fetch_tiktok_ads_insights(advertiser_id: str, access_token: str, days: int = 30) -> List[Dict[str, Any]]:
    adv_id = advertiser_id.strip()
    tok = access_token.strip()
    if not adv_id or len(tok) < 10:
        raise HTTPException(status_code=400, detail="Geçerli bir TikTok Advertiser ID ve Access Token girin.")
    end_dt = datetime.now(timezone.utc).date()
    start_dt = end_dt - timedelta(days=max(1, min(int(days or 30), 365)))
    resp = req_lib.get(
        "https://business-api.tiktok.com/open_api/v1.3/report/integrated/get/",
        headers={"Access-Token": tok},
        params={
            "advertiser_id": adv_id,
            "report_type": "BASIC",
            "dimensions": '["campaign_id"]',
            "data_level": "AUCTION_CAMPAIGN",
            "metrics": '["campaign_name","spend","impressions","clicks","cpc","ctr","total_complete_payment_rate","complete_payment","value_per_complete_payment"]',
            "start_date": start_dt.isoformat(),
            "end_date": end_dt.isoformat(),
            "page_size": 50,
        },
        timeout=15,
    )
    if resp.status_code != 200:
        raise HTTPException(status_code=400 if resp.status_code < 500 else 502, detail="TikTok Ads API bağlantısı doğrulanamadı.")
    body = resp.json() or {}
    if int(body.get("code", -1)) != 0:
        raise HTTPException(status_code=400, detail=f"TikTok API: {body.get('message') or 'Bilinmeyen hata'}")
    items = ((body.get("data") or {}).get("list") or [])
    rows: List[Dict[str, Any]] = []
    for item in items:
        m = item.get("metrics") or {}
        d = item.get("dimensions") or {}
        sp = round(_safe_float(m.get("spend"), 0.0), 2)
        cl = int(_safe_float(m.get("clicks"), 0))
        im = int(_safe_float(m.get("impressions"), 0))
        conv = _safe_float(m.get("complete_payment"), 0.0)
        val_per = _safe_float(m.get("value_per_complete_payment"), 0.0)
        rv = round(conv * val_per, 2)
        rows.append({
            "campaign_name": str(m.get("campaign_name") or f"TikTok #{d.get('campaign_id','')}")[:120],
            "spend": sp,
            "revenue": rv,
            "clicks": cl,
            "impressions": im,
            "cpc": round(_safe_float(m.get("cpc"), sp / cl if cl > 0 else 0.0), 2),
            "ctr": round(_safe_float(m.get("ctr"), (cl / im) * 100.0 if im > 0 else 0.0), 2),
        })
    return rows


def fetch_google_ads_insights(customer_id: str, access_token: str, developer_token: str, days: int = 30) -> List[Dict[str, Any]]:
    cid = "".join(ch for ch in customer_id if ch.isdigit())
    tok = access_token.strip()
    dev = developer_token.strip()
    if not cid or len(tok) < 12 or not dev:
        raise HTTPException(status_code=400, detail="Google Ads Customer ID, OAuth Access Token ve Developer Token gereklidir.")
    days_clamped = max(1, min(int(days or 30), 365))
    query = (
        f"SELECT campaign.id, campaign.name, metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions_value "
        f"FROM campaign WHERE segments.date DURING LAST_{'7' if days_clamped <= 7 else ('30' if days_clamped <= 30 else '90')}_DAYS"
    )
    resp = req_lib.post(
        f"https://googleads.googleapis.com/{ad_daily.GOOGLE_ADS_VERSION}/customers/{cid}/googleAds:searchStream",
        headers={
            "Authorization": f"Bearer {tok}",
            "developer-token": dev,
            "Content-Type": "application/json",
        },
        json={"query": query},
        timeout=15,
    )
    if resp.status_code != 200:
        err_msg = "Google Ads API doğrulanamadı."
        try:
            err_msg = (((resp.json() or [{}])[0].get("error") or {}).get("message")) or err_msg
        except Exception:
            pass
        raise HTTPException(status_code=400 if resp.status_code < 500 else 502, detail=f"Google Ads API: {err_msg}")
    chunks = resp.json() if isinstance(resp.json(), list) else [resp.json()]
    rows: List[Dict[str, Any]] = []
    for chunk in chunks:
        for res in (chunk.get("results") or []):
            camp = res.get("campaign") or {}
            met = res.get("metrics") or {}
            sp = round(_safe_float(met.get("costMicros"), 0.0) / 1_000_000.0, 2)
            cl = int(_safe_float(met.get("clicks"), 0))
            im = int(_safe_float(met.get("impressions"), 0))
            rv = round(_safe_float(met.get("conversionsValue"), 0.0), 2)
            rows.append({
                "campaign_name": str(camp.get("name") or f"Google #{camp.get('id','')}")[:120],
                "spend": sp,
                "revenue": rv,
                "clicks": cl,
                "impressions": im,
                "cpc": round(sp / cl if cl > 0 else 0.0, 2),
                "ctr": round((cl / im) * 100.0 if im > 0 else 0.0, 2),
            })
    return rows


def build_daily_digest_text(
    shop_domain: str,
    pnl: Dict[str, Any],
    yesterday_pnl: Dict[str, Any],
    top_skus: List[Dict[str, Any]],
    currency: str = "USD",
    window_days: Optional[int] = None,
) -> str:
    cur = currency or "USD"
    shop_lbl = shop_domain or "OPS Çalışma Alanı"
    y_label, y_profit, y_note = _yesterday_line(yesterday_pnl, cur)
    known = pnl.get("net_profit") is not None
    period = (f"Son {int(window_days)} günün katkı kârı" if window_days else "Dönem katkı kârı") + ("" if known else ", reklam öncesi")
    margin = f" (%{fmt_num(pnl.get('net_margin_pct'), 'tr', 1)} marj){_roas_note(pnl)}" if known else ""
    lines = [
        f"OPS Intelligence · Günlük Katkı kârı & ROAS Özeti ({shop_lbl})",
        f"Tarih: {yesterday_pnl.get('date','')}",
        f"Dünkü sipariş: {order_count(yesterday_pnl, 'tr')} | {y_note}",
        f"{y_label}: {fmt_num(y_profit, 'tr')} {cur}",
        f"{period}: {fmt_num(pnl.get('net_profit') if known else pnl.get('profit_before_ads'), 'tr')} {cur}{margin}",
    ]
    crit = [s for s in (top_skus or []) if s.get("reorder_status") in ("critical", "out_of_stock")][:3]
    if crit:
        lines.append("Kritik Stok Uyarıları:")
        for c in crit:
            dl = c.get("days_of_stock_left")
            qty = int(c.get("suggested_reorder_qty") or 0)
            dl_txt = "Tükendi" if (c.get("inventory") or 0) <= 0 else f"yaklaşık {fmt_num(dl, 'tr')} gün kaldı"
            lines.append(f"- {c.get('title','')[:36]} ({dl_txt}, " + (f"önerilen: +{qty})" if qty else "sipariş miktarı için yeterli satış geçmişi yok)"))
    return "\n".join(lines)


def send_telegram_message(bot_token: str, chat_id: str, text: str) -> bool:
    tok = (bot_token or "").strip()
    cid = (chat_id or "").strip()
    if not tok or not cid or not text:
        return False
    try:
        r = req_lib.post(
            f"https://api.telegram.org/bot{tok}/sendMessage",
            json={"chat_id": cid, "text": text, "disable_web_page_preview": True},
            timeout=10,
        )
        return r.status_code == 200 and bool((r.json() or {}).get("ok"))
    except Exception:
        return False


def send_slack_message(webhook_url: str, text: str) -> bool:
    url = (webhook_url or "").strip()
    if not url.startswith("https://hooks.slack.com/") or not text:
        return False
    try:
        r = req_lib.post(url, json={"text": text}, timeout=10)
        return 200 <= r.status_code < 300
    except Exception:
        return False

