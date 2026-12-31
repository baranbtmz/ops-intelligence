"""Ask OPS answers computed from the merchant's own figures.

Each answer returns None when the figures it needs are missing, so the caller can say what is missing
instead of filling the gap with a general statement."""
from __future__ import annotations

import re
from typing import Any, Callable, Dict, List, Optional, Tuple

import analytics_ie_engine as ie
from commerce_model import _num

Answer = Tuple[str, str]

INTENTS: List[Tuple[str, Tuple[str, ...]]] = [
    ("forecast", ("tahmin", "gelecek ay", "yıl sonu", "projeksiyon", "forecast", "next month", "year end", "year-end", "projection", "prognose", "nächsten monat", "jahresende")),
    ("discount", ("indirim", "fiyat", "discount", "price", "pricing", "rabatt", "preis")),
    ("stock", ("stok", "tüken", "sipariş ver", "reorder", "restock", "stock", "inventory", "bestand", "nachbestell")),
    ("ads", ("reklam", "roas", "kampanya", "meta", "google", "tiktok", "ad spend", "ads", "campaign", "werbe", "werbung", "anzeigen")),
    ("tax", ("vergi", "kdv", "rezerv", "tax", "vat", "reserve", "steuer", "rücklage")),
    ("customers", ("müşteri", "sadakat", "tekrar al", "customer", "loyal", "retention", "ltv", "kunde", "treue")),
    ("products", ("ürün", "sku", "zarar eden", "en kârlı", "product", "losing", "best seller", "produkt")),
    ("change", ("neden", "düştü", "arttı", "değişti", "geçen ay", "why", "drop", "fell", "change", "last month", "warum", "gesunken", "gestiegen")),
    ("profit", ("kâr", "kar ", "karım", "marj", "ciro", "gelir", "nakit", "özet", "durum", "profit", "margin", "revenue", "cash", "summary", "how is my", "gewinn", "marge", "umsatz", "nettogewinn", "rentab", "überblick")),
]


def detect_intent(question_lower: str) -> Optional[str]:
    padded = f" {question_lower} "
    for name, words in INTENTS:
        # Match at the start of a word: suffixes are normal in Turkish and German, but "meta" is not "metal".
        if any(re.search(r"(?<!\w)" + re.escape(w), padded) for w in words):
            return name
    return None


def answer_from_figures(
    question_lower: str,
    *,
    live_profit: Dict[str, Any],
    tax_summary: Dict[str, Any],
    ads_summary: Dict[str, Any],
    lang: str,
    currency: str,
    pick: Callable[[str, str, str], str],
) -> Optional[Answer]:
    intent = detect_intent(question_lower)
    pnl = live_profit.get("pnl") or {}
    sales = float(pnl.get("net_sales") or 0)
    if intent != "tax" and sales <= 0:
        return None
    skus = [s for s in live_profit.get("skus") or [] if isinstance(s, dict)]
    ctx = _Ctx(question_lower, live_profit, pnl, sales, skus, tax_summary, ads_summary, currency, pick,
               lambda v, d=0: _num(v, lang, d))
    handler = _HANDLERS.get(intent or "")
    return handler(ctx) if handler else None


class _Ctx:
    def __init__(self, q, lp, pnl, sales, skus, tax, ads, cur, pick, n):
        self.q, self.lp, self.pnl, self.sales, self.skus = q, lp, pnl, sales, skus
        self.tax, self.ads, self.cur, self.pick, self.n = tax, ads, cur, pick, n


def _unit_contribution(s: Dict[str, Any]) -> Optional[float]:
    units = float(s.get("units_sold") or 0)
    return float(s["net_profit"]) / units if units > 0 and s.get("net_profit") is not None else None


def _discount_pick(c: _Ctx) -> Optional[Tuple[Dict[str, Any], int]]:
    sold = [s for s in c.skus if _unit_contribution(s) is not None and float(s.get("price") or 0) > 0]
    if not sold:
        return None
    s = next((x for x in sold if str(x.get("title") or "").lower() in c.q or (len(str(x.get("sku") or "")) > 2 and str(x["sku"]).lower() in c.q)), None)
    s = s or max(sold, key=lambda x: float(x.get("gross_revenue") or 0))
    m = re.search(r"%\s*(\d{1,2})|(\d{1,2})\s*%", c.q)
    return s, int(next(g for g in m.groups() if g)) if m else 15


def _discount_case(c: _Ctx) -> Optional[Tuple[str, int, float, float]]:
    """Product, percentage, contribution today and contribution after the discount."""
    found = _discount_pick(c)
    if not found:
        return None
    s, pct = found
    contrib = _unit_contribution(s)
    return s.get("title") or s.get("sku"), pct, contrib, contrib - float(s["price"]) * pct / 100.0


def _discount(c: _Ctx) -> Optional[Answer]:
    found = _discount_pick(c)
    if not found:
        return None
    s, pct = found
    price, contrib = float(s["price"]), _unit_contribution(s)
    after = contrib - price * pct / 100.0
    name, n, cur = s.get("title") or s.get("sku"), c.n, c.cur
    if after <= 0:
        return (
            c.pick(f"%{pct} indirim {name} ürününü zararına satar.", f"A {pct}% discount sells {name} at a loss.", f"{pct}% Rabatt verkauft {name} mit Verlust."),
            c.pick(
                f"Birim katkı şu an {n(contrib, 2)} {cur}. {n(price, 2)} {cur} fiyattan %{pct} düşünce birim başına {n(after, 2)} {cur} kalır; satış adedi ne kadar artarsa artsın kâr getirmez. En fazla %{n(max(0, contrib / price * 100 - 1))} indirim zararın üstünde kalır.",
                f"Unit contribution is {n(contrib, 2)} {cur} today. {pct}% off a {n(price, 2)} {cur} price leaves {n(after, 2)} {cur} per unit, so extra volume cannot make it profitable. Anything up to {n(max(0, contrib / price * 100 - 1))}% stays above break-even.",
                f"Der Stückbeitrag beträgt {n(contrib, 2)} {cur}. Nach {pct}% Rabatt auf {n(price, 2)} {cur} bleiben {n(after, 2)} {cur}; mehr Absatz hilft dann nicht. Bis {n(max(0, contrib / price * 100 - 1))}% bleibt es über dem Break-even.",
            ),
        )
    lift = (contrib / after - 1) * 100
    return (
        c.pick(f"%{pct} indirim için {name} satışının en az %{n(lift)} artması gerekir.", f"A {pct}% discount needs at least {n(lift)}% more units of {name}.", f"{pct}% Rabatt braucht mindestens {n(lift)}% mehr Absatz bei {name}."),
        c.pick(
            f"Birim katkı {n(contrib, 2)} {cur} seviyesinden {n(after, 2)} {cur} seviyesine iner. Aynı toplam kâr için {n(int(s['units_sold']))} adet yerine yaklaşık {n(int(s['units_sold']) * contrib / after)} adet satman gerekir. Talebin bu kadar artacağını veriden bilemiyorum; önce küçük bir testle ölç.",
            f"Unit contribution falls from {n(contrib, 2)} to {n(after, 2)} {cur}. To keep the same total you need about {n(int(s['units_sold']) * contrib / after)} units instead of {n(int(s['units_sold']))}. The data cannot tell whether demand will rise that much, so measure it with a small test first.",
            f"Der Stückbeitrag sinkt von {n(contrib, 2)} auf {n(after, 2)} {cur}. Für denselben Gewinn brauchen Sie etwa {n(int(s['units_sold']) * contrib / after)} statt {int(s['units_sold'])} Stück. Ob die Nachfrage so stark steigt, zeigen die Daten nicht; testen Sie zuerst klein.",
        ),
    )


def _no_quantity(c: _Ctx) -> str:
    return c.pick("Kaç adet gerektiğini hesaplamak için henüz yeterli satış geçmişi yok.", "There is not enough sales history yet to work out how many you need.", "Für eine Bestellmenge gibt es noch nicht genug Verkäufe.")


def _stock(c: _Ctx) -> Optional[Answer]:
    if not c.skus:
        return None
    low = [s for s in c.skus if s.get("reorder_status") in ("critical", "out_of_stock")]
    if not low:
        if int(c.lp.get("critical_stock_skus") or 0):
            return None
        known = sum(1 for s in c.skus if s.get("days_of_stock_left") is not None)
        return (
            c.pick("Şu an kritik stokta ürün yok.", "No product is at critical stock right now.", "Derzeit ist kein Bestand kritisch."),
            c.pick(f"Satışı ve stok adedi bilinen {known} üründe mevcut hızla en az 14 günlük stok var.", f"The {known} products with sales and a known stock have at least 14 days of cover at the current pace.", f"Die {known} Produkte mit Verkäufen und bekanntem Bestand reichen beim aktuellen Absatz mindestens 14 Tage.") if known else
            c.pick("Satış hızı bilinen ürün henüz yok.", "No product has a known sales pace yet.", "Noch hat kein Produkt ein bekanntes Verkaufstempo."),
        )
    low.sort(key=lambda s: float(s.get("net_profit") or 0), reverse=True)

    def line(s: Dict[str, Any]) -> str:
        qty = int(s.get("suggested_reorder_qty") or 0)
        days = s.get("days_of_stock_left")
        left = c.pick("stok bitti", "out of stock", "ausverkauft") if s.get("reorder_status") == "out_of_stock" else (
            c.pick(f"{c.n(days)} gün kaldı", f"{c.n(days)} days left", f"noch {c.n(days)} Tage") if days is not None else "")
        return f"{s.get('title')} ({left}" + (c.pick(f", öneri {qty} adet", f", suggest {qty} units", f", Vorschlag {qty} Stück") if qty else "") + ")"

    return (
        c.pick(f"Önce {low[0].get('title')} için sipariş ver.", f"Reorder {low[0].get('title')} first.", f"Bestellen Sie zuerst {low[0].get('title')} nach."),
        c.pick("Kârına katkısına göre sıraladım: ", "Ranked by what each earns you: ", "Nach Gewinnbeitrag sortiert: ") + "; ".join(line(s) for s in low[:3]) + ". "
        + ((c.pick("Öneri, son satış hızıyla 30 günlük ihtiyaca göredir.", "Quantities cover 30 days at the recent sales pace.", "Die Mengen decken 30 Tage beim aktuellen Absatz.") if not any(s.get("supply") for s in low[:3])
           else c.pick("Tedarikçisi seçili ürünlerde öneri teslim süresini, bir yedek payı ve sonraki 30 günü kapsar; diğerlerinde 30 günlük satışı.", "Where a supplier is set, quantities cover the delivery time, a reserve and the next 30 days; elsewhere 30 days of sales.", "Mit hinterlegtem Lieferanten decken die Mengen Lieferzeit, Reserve und die nächsten 30 Tage, sonst 30 Verkaufstage.")) if any(int(s.get("suggested_reorder_qty") or 0) for s in low[:3]) else _no_quantity(c)),
    )


def _ads(c: _Ctx) -> Optional[Answer]:
    spend, roas = ie.ads_totals(c.ads)
    if spend <= 0 or roas is None:
        return None
    before_ads = ie.profit_before_ads(c.pnl) / c.sales
    if before_ads <= 0:
        return None
    be, n = 1 / before_ads, c.n
    chans = [x for x in c.ads.get("channels") or [] if float(x.get("spend") or 0) > 0 and x.get("roas") is not None]
    chans.sort(key=lambda x: float(x["roas"]))
    weak = chans[0] if chans and float(chans[0]["roas"]) < be else None
    good = roas >= be
    return (
        c.pick(f"Reklamların {'kâr ettiriyor' if good else 'şu an zarar ettiriyor'}: ROAS {n(roas, 2)}, başabaş {n(be, 2)}.", f"Your ads {'are paying off' if good else 'are losing money'}: ROAS {n(roas, 2)} against a break-even of {n(be, 2)}.", f"Ihre Werbung {'rechnet sich' if good else 'macht Verlust'}: ROAS {n(roas, 2)}, Break-even {n(be, 2)}."),
        c.pick(
            f"Reklam öncesi katkı marjın %{n(before_ads * 100, 1)}, bu yüzden harcanan her 1 {c.cur} en az {n(be, 2)} {c.cur} satış getirmeli. Kayıtlı harcama {n(spend)} {c.cur}.",
            f"Your margin before ads is {n(before_ads * 100, 1)}%, so every 1 {c.cur} spent must bring at least {n(be, 2)} {c.cur} in sales. Recorded spend is {n(spend)} {c.cur}.",
            f"Ihre Marge vor Werbung beträgt {n(before_ads * 100, 1)}%, daher muss jeder {c.cur} mindestens {n(be, 2)} {c.cur} Umsatz bringen. Erfasste Ausgaben: {n(spend)} {c.cur}.",
        ) + (c.pick(f" En zayıf kanal {_channel(weak['channel'])} (ROAS {n(weak['roas'], 2)}); önce oradaki bütçeyi gözden geçir.", f" The weakest channel is {_channel(weak['channel'])} (ROAS {n(weak['roas'], 2)}); review that budget first.", f" Schwächster Kanal ist {_channel(weak['channel'])} (ROAS {n(weak['roas'], 2)}); prüfen Sie dieses Budget zuerst.") if weak else ""),
    )


def _tax(c: _Ctx) -> Optional[Answer]:
    calc, prof = c.tax.get("calculations") or {}, c.tax.get("profile") or {}
    due, saved = float(calc.get("estimated_tax_due") or 0), float(prof.get("reserve_saved") or 0)
    if due <= 0:
        return None
    gap, cur = max(0.0, due - saved), prof.get("currency") or c.cur
    tail = c.pick("Bu bir planlama tahminidir; beyan için mali müşavirine danış.", "This is a planning estimate; confirm filings with your accountant.", "Dies ist eine Planungsschätzung; klären Sie Meldungen mit Ihrer Steuerberatung.")
    if gap <= 0:
        return (c.pick("Vergi kasan tahmini yükümlülüğü karşılıyor.", "Your tax reserve covers the estimated bill.", "Ihre Steuerrücklage deckt die geschätzte Last."),
                c.pick(f"Tahmini vergi {c.n(due)} {cur}, ayrılan {c.n(saved)} {cur}. ", f"Estimated tax is {c.n(due)} {cur} and you have set aside {c.n(saved)} {cur}. ", f"Geschätzte Steuer {c.n(due)} {cur}, zurückgelegt {c.n(saved)} {cur}. ") + tail)
    return (
        c.pick(f"Vergi kasasında {c.n(gap)} {cur} eksik var.", f"Your tax reserve is {c.n(gap)} {cur} short.", f"In der Steuerrücklage fehlen {c.n(gap)} {cur}."),
        c.pick(f"Tahmini vergi {c.n(due)} {cur}, ayrılan {c.n(saved)} {cur} (%{c.n(saved / due * 100)}). ", f"Estimated tax is {c.n(due)} {cur}; {c.n(saved)} {cur} is set aside ({c.n(saved / due * 100)}%). ", f"Geschätzte Steuer {c.n(due)} {cur}, zurückgelegt {c.n(saved)} {cur} ({c.n(saved / due * 100)}%). ") + tail,
    )


def _customers(c: _Ctx) -> Optional[Answer]:
    ltv = c.lp.get("ltv_summary") or {}
    if c.lp.get("customers_auth_ok") is False or not ltv.get("data_available"):
        return None
    total, rate, avg = int(ltv.get("total_unique_customers") or 0), ltv.get("repeat_rate_pct"), ltv.get("avg_ltv")
    if not total or rate is None:
        return None
    top = [x for x in c.lp.get("customers") or [] if float(x.get("total_spent") or 0) > 0]
    share = sum(float(x["total_spent"]) for x in top[:10]) / (float(avg or 0) * total) * 100 if avg else 0
    return (
        c.pick(f"Müşterilerinin %{c.n(rate, 1)} kadarı tekrar alışveriş yapmış.", f"{c.n(rate, 1)}% of your customers have bought again.", f"{c.n(rate, 1)}% Ihrer Kunden haben erneut gekauft."),
        c.pick(
            f"{total} müşterinin ortalama toplam harcaması {c.n(avg)} {c.cur}. En çok harcayan 10 müşteri bu toplamın %{c.n(share)} kadarını oluşturuyor. Bu oranlar geçmiş alışverişi anlatır, kimin ayrılacağını tahmin etmez.",
            f"Across {total} customers the average total spend is {c.n(avg)} {c.cur}. The top 10 account for {c.n(share)}% of it. These figures describe past purchases and do not predict who will leave.",
            f"Über {total} Kunden liegt die durchschnittliche Gesamtausgabe bei {c.n(avg)} {c.cur}. Die Top 10 machen {c.n(share)}% aus. Das beschreibt vergangene Käufe und sagt keine Abwanderung voraus.",
        ),
    )


def _products(c: _Ctx) -> Optional[Answer]:
    sold = [s for s in c.skus if float(s.get("units_sold") or 0) > 0 and s.get("net_profit") is not None]
    if not sold:
        return None
    sold.sort(key=lambda s: float(s["net_profit"]), reverse=True)
    best, worst = sold[0], sold[-1]
    losing = [s for s in sold if float(s["net_profit"]) < 0]
    tail = c.pick(f" {len(losing)} ürün zararına satılıyor; en kötüsü {worst['title']} ({c.n(worst['net_profit'])} {c.cur}).", f" {len(losing)} product(s) sell at a loss; the worst is {worst['title']} ({c.n(worst['net_profit'])} {c.cur}).", f" {len(losing)} Produkt(e) machen Verlust; am schlechtesten {worst['title']} ({c.n(worst['net_profit'])} {c.cur}).") if losing else (
        c.pick(f" En zayıf ürün {worst['title']} (marj %{c.n(worst.get('net_margin_pct'), 1)}).", f" The weakest is {worst['title']} ({c.n(worst.get('net_margin_pct'), 1)}% margin).", f" Am schwächsten ist {worst['title']} ({c.n(worst.get('net_margin_pct'), 1)}% Marge).") if len(sold) > 1 else "")
    return (
        c.pick(f"En çok kazandıran ürünün {best['title']}.", f"Your top earner is {best['title']}.", f"Am meisten verdienen Sie mit {best['title']}."),
        c.pick(f"{c.n(best['units_sold'])} adet satıştan {c.n(best['net_profit'])} {c.cur} bıraktı (marj %{c.n(best.get('net_margin_pct'), 1)}, reklam gideri hariç).", f"{c.n(best['units_sold'])} units left {c.n(best['net_profit'])} {c.cur} ({c.n(best.get('net_margin_pct'), 1)}% margin, before ad spend).", f"{int(best['units_sold'])} Stück brachten {c.n(best['net_profit'])} {c.cur} ({c.n(best.get('net_margin_pct'), 1)}% Marge, vor Werbung).") + tail,
    )


def _forecast(c: _Ctx) -> Optional[Answer]:
    daily = [float(d.get("revenue") or 0) for d in (c.lp.get("demand_forecast") or {}).get("daily_actuals") or []]
    f = ie.forecast_sales_outlook(daily, horizon_days=30)
    if f.get("status") != "validated":
        return (
            c.pick("Tahmin için henüz yeterli satış geçmişi yok.", "There is not enough sales history for a forecast yet.", "Für eine Prognose fehlt noch Verkaufshistorie."),
            c.pick(f"En az 14 günlük kayıt gerekiyor, şu an {f.get('days_available', 0)} gün var. Bu yüzden rakam vermiyorum.", f"At least 14 days are needed and {f.get('days_available', 0)} are available, so I am not giving a figure.", f"Nötig sind 14 Tage, vorhanden sind {f.get('days_available', 0)}. Daher nenne ich keine Zahl."),
        )
    err = (f.get("validation_metrics") or {}).get("wape")
    return (
        c.pick(f"Önümüzdeki 30 gün için ciro beklentisi yaklaşık {c.n(f['projected_horizon_total'])} {c.cur}.", f"Expected revenue for the next 30 days is about {c.n(f['projected_horizon_total'])} {c.cur}.", f"Erwarteter Umsatz der nächsten 30 Tage: etwa {c.n(f['projected_horizon_total'])} {c.cur}."),
        c.pick(
            f"Beklenen aralık {c.n(f['projected_low'])} ile {c.n(f['projected_high'])} {c.cur}. Günde ortalama {c.n(f['projected_daily_avg'])} {c.cur} satışa dayanır. Aynı yöntem {f['days_available']} günlük geçmişte denendiğinde günlük tahminler ortalama %{c.n(err)} saptı. Kampanya, sezon ve kur etkisi dahil değildir.",
            f"The expected range is {c.n(f['projected_low'])} to {c.n(f['projected_high'])} {c.cur}. It rests on {c.n(f['projected_daily_avg'])} {c.cur} a day. Tested on {f['days_available']} past days, the daily figures were off by {c.n(err)}% on average. Campaigns, season and exchange rates are not included.",
            f"Die erwartete Spanne reicht von {c.n(f['projected_low'])} bis {c.n(f['projected_high'])} {c.cur}. Basis sind {c.n(f['projected_daily_avg'])} {c.cur} pro Tag. Im Rücktest über {f['days_available']} Tage lag die Tagesabweichung im Schnitt bei {c.n(err)}%. Kampagnen, Saison und Wechselkurse sind nicht enthalten.",
        ),
    )


def _change(c: _Ctx) -> Optional[Answer]:
    cur, prev = c.lp.get("current_period_pnl") or c.pnl, c.lp.get("previous_pnl") or {}
    if not prev.get("net_sales") or cur.get("net_sales") is None:
        return None
    ds = (float(cur["net_sales"]) / float(prev["net_sales"]) - 1) * 100
    if cur.get("net_profit") is None or prev.get("net_profit") is None:
        return (
            c.pick(f"Ciro önceki döneme göre %{c.n(abs(ds), 1)} {'arttı' if ds >= 0 else 'azaldı'}.", f"Revenue changed by {c.n(ds, 1)}% against the previous period.", f"Der Umsatz änderte sich um {c.n(ds, 1)}% zur Vorperiode."),
            c.pick("Katkı kârı değişimi hesaplanamıyor, çünkü bu dönemin günlük reklam harcaması henüz alınmadı.", "The change in contribution profit cannot be calculated because daily ad spend for this period has not arrived yet.", "Die Änderung des Deckungsbeitrags ist nicht berechenbar, weil die täglichen Werbekosten für diesen Zeitraum noch fehlen."),
        )
    dp = float(cur["net_profit"]) - float(prev["net_profit"])
    margin = c.pick("", "", "")
    if cur.get("net_margin_pct") is not None and prev.get("net_margin_pct") is not None:
        a, b = c.n(prev["net_margin_pct"], 1), c.n(cur["net_margin_pct"], 1)
        margin = c.pick(f" Marj %{a} seviyesinden %{b} seviyesine geldi.", f" Margin went from {a}% to {b}%.", f" Die Marge ging von {a}% auf {b}%.")
    aov = ""
    if cur.get("orders") and prev.get("orders"):
        a0, a1 = float(prev["net_sales"]) / prev["orders"], float(cur["net_sales"]) / cur["orders"]
        aov = c.pick(f" Sipariş sayısı {prev['orders']} → {cur['orders']}, ortalama sepet {c.n(a0)} {c.cur} → {c.n(a1)} {c.cur}.", f" Orders {prev['orders']} → {cur['orders']}, average basket {c.n(a0)} {c.cur} → {c.n(a1)} {c.cur}.", f" Bestellungen {prev['orders']} → {cur['orders']}, Warenkorb {c.n(a0)} {c.cur} → {c.n(a1)} {c.cur}.")
    return (
        c.pick(f"Katkı kârın önceki döneme göre {c.n(abs(dp))} {c.cur} {'arttı' if dp >= 0 else 'azaldı'}.", f"Contribution profit {'rose' if dp >= 0 else 'fell'} by {c.n(abs(dp))} {c.cur} against the previous period.", f"Der Deckungsbeitrag ist gegenüber der Vorperiode um {c.n(abs(dp))} {c.cur} {'gestiegen' if dp >= 0 else 'gesunken'}."),
        c.pick(f"Ciro %{c.n(abs(ds), 1)} {'arttı' if ds >= 0 else 'azaldı'}.", f"Revenue {'rose' if ds >= 0 else 'fell'} by {c.n(abs(ds), 1)}%.", f"Der Umsatz ist um {c.n(abs(ds), 1)}% {'gestiegen' if ds >= 0 else 'gesunken'}.") + aov + margin
        + c.pick(" Bunlar ölçülen farklardır, tek başına nedeni kanıtlamaz.", " These are measured differences and do not prove a cause on their own.", " Das sind gemessene Unterschiede und belegen allein keine Ursache."),
    )


def _profit(c: _Ctx) -> Optional[Answer]:
    p = c.pnl
    if p.get("net_profit") is None:
        return None
    costs = [(c.pick("ürün maliyeti", "product cost", "Warenkosten"), p.get("total_cogs")), (c.pick("kargo", "shipping", "Versand"), p.get("total_shipping")),
             (c.pick("ödeme ve komisyon", "payment fees", "Gebühren"), p.get("total_gateway")), (c.pick("reklam", "ads", "Werbung"), p.get("ad_spend"))]
    costs = sorted([(k, float(v)) for k, v in costs if v], key=lambda x: -x[1])
    margin = p.get("net_margin_pct")
    est = int(c.lp.get("estimated_sku_count") or 0)
    detail = (c.pick("En büyük giderler: ", "Largest costs: ", "Größte Kosten: ") + ", ".join(f"{k} {c.n(v)} {c.cur}" for k, v in costs[:3]) + ".") if costs else ""
    return (
        c.pick(f"{c.n(c.sales)} {c.cur} cirodan {c.n(p['net_profit'])} {c.cur} katkı kârı kaldı (marj %{c.n(margin, 1)}).", f"{c.n(p['net_profit'])} {c.cur} contribution profit from {c.n(c.sales)} {c.cur} revenue ({c.n(margin, 1)}% margin).", f"{c.n(p['net_profit'])} {c.cur} Deckungsbeitrag aus {c.n(c.sales)} {c.cur} Umsatz ({c.n(margin, 1)}% Marge)."),
        (detail + (c.pick(f" {est} ürünün maliyeti tahmini; gerçek maliyeti girince marj daha güvenilir olur.", f" {est} product(s) use an estimated cost; entering the real cost firms up the margin.", f" Bei {est} Produkt(en) sind die Kosten geschätzt; echte Kosten machen die Marge genauer.") if est else "")).strip()
        or c.pick("Gider dağılımı bu kaynakta yok.", "This source has no cost breakdown.", "Diese Quelle enthält keine Kostenaufteilung."),
    )


_HANDLERS: Dict[str, Callable[[_Ctx], Optional[Answer]]] = {
    "forecast": _forecast, "discount": _discount, "stock": _stock, "ads": _ads, "tax": _tax,
    "customers": _customers, "products": _products, "change": _change, "profit": _profit,
}


# ── Evidence: the figures behind an answer, ready to be drawn ──

def evidence_from_figures(
    question_lower: str,
    *,
    live_profit: Dict[str, Any],
    tax_summary: Dict[str, Any],
    ads_summary: Dict[str, Any],
    lang: str,
    currency: str,
    pick: Callable[[str, str, str], str],
) -> Optional[Dict[str, Any]]:
    """What the answer means for the business, one drawing of it, and the step that follows.

    Every number is one the answer already used; a part whose figures are missing is left out."""
    intent = detect_intent(question_lower)
    build = _EVIDENCE.get(intent or "")
    pnl = live_profit.get("pnl") or {}
    if not build:
        return None
    ctx = _Ctx(question_lower, live_profit, pnl, float(pnl.get("net_sales") or 0),
               [s for s in live_profit.get("skus") or [] if isinstance(s, dict)], tax_summary, ads_summary, currency, pick,
               lambda v, d=0: _num(v, lang, d))
    out = build(ctx)
    if not out:
        return None
    days = live_profit.get("sales_window_days")
    out.update(intent=intent, period_days=int(days) if days and intent != "tax" else None, as_of=live_profit.get("freshness_at"))
    return out


def _channel(name: Any) -> str:
    return {"tiktok": "TikTok", "youtube": "YouTube", "linkedin": "LinkedIn"}.get(str(name or "").lower(), str(name or "").title())


def _row(label: Any, value: Any, text: str, tone: str = "") -> Dict[str, Any]:
    return {"label": str(label or ""), "value": round(float(value), 4), "text": text, "tone": tone}


def _act(title: str, category: str, step: str, page: str) -> Dict[str, Any]:
    return {"title": title, "category": category, "suggested_action": step, "target_page": page}


def _pct(c: _Ctx, v: Any, d: int = 0) -> str:
    return c.pick(f"%{c.n(v, d)}", f"{c.n(v, d)}%", f"{c.n(v, d)}%")


def _ev_stock(c: _Ctx) -> Optional[Dict[str, Any]]:
    low = [s for s in c.skus if s.get("reorder_status") in ("critical", "out_of_stock")]
    shown = low or [s for s in c.skus if s.get("days_of_stock_left") is not None]
    if not shown:
        return None
    shown = sorted(shown, key=lambda s: float(s.get("days_of_stock_left") or 0))[:5]
    share = ie.low_stock_share(c.lp, low) if low else None
    rows = [_row(s.get("title") or s.get("sku"), min(60.0, float(s.get("days_of_stock_left") or 0)),
                 c.pick("stok bitti", "out of stock", "ausverkauft") if s.get("reorder_status") == "out_of_stock" else c.pick(f"{c.n(s.get('days_of_stock_left'))} gün", f"{c.n(s.get('days_of_stock_left'))} days", f"{c.n(s.get('days_of_stock_left'))} Tage"),
                 "bad" if s in low else "good") for s in shown]
    first = max(low, key=lambda s: float(s.get("net_profit") or 0)) if low else None
    qty = int((first or {}).get("suggested_reorder_qty") or 0)
    return {
        "effect": c.pick(f"Bu dönemde ürün satışlarının {_pct(c, share)} kadarı bunlardan geldi. Tükenirlerse bu satış durur.", f"They made {_pct(c, share)} of product sales in this period. That stops when they run out.", f"Sie brachten {_pct(c, share)} des Produktumsatzes in diesem Zeitraum. Ohne Bestand fällt er weg.") if share is not None else "",
        "chart": {"title": c.pick("Stokun kaç gün yeter?", "How many days will stock last?", "Wie viele Tage reicht der Bestand?"), "rows": rows,
                  "mark": {"value": 14, "text": c.pick("14 gün: güvenli sınır", "14 days: safe line", "14 Tage: sichere Grenze")}},
        "action": _act(
            c.pick(f"{first.get('title')} için {qty} adet sipariş ver" if qty else f"{first.get('title')} için sipariş ver", f"Order {qty} units of {first.get('title')}" if qty else f"Reorder {first.get('title')}", f"{qty} Stück {first.get('title')} bestellen" if qty else f"{first.get('title')} nachbestellen"),
            "Inventory", (c.pick("Miktar, son satış hızıyla 30 günlük ihtiyacı karşılar.", "The quantity covers 30 days at the recent sales pace.", "Die Menge deckt 30 Tage beim aktuellen Absatz.") if qty else _no_quantity(c)), "inventory",
        ) if first else _act(c.pick("Stok sırasını kontrol et", "Check the stock order", "Bestandsreihenfolge prüfen"), "Inventory", c.pick("Hangi ürünün önce biteceğini Stok ekranında gör.", "See which product runs out first on the Inventory screen.", "Sehen Sie unter Bestand, was zuerst ausgeht."), "inventory"),
    }


def _ev_ads(c: _Ctx) -> Optional[Dict[str, Any]]:
    chans = [x for x in c.ads.get("channels") or [] if float(x.get("spend") or 0) > 0 and x.get("roas") is not None]
    spend, roas = ie.ads_totals(c.ads)
    if not chans or roas is None or c.sales <= 0 or c.pnl.get("net_profit") is None:
        return None
    before_ads = (float(c.pnl["net_profit"]) + float(c.pnl.get("ad_spend") or 0)) / c.sales
    if before_ads <= 0:
        return None
    be = 1 / before_ads
    left = spend * roas * before_ads - spend
    chans = sorted(chans, key=lambda x: float(x["roas"]), reverse=True)[:5]
    weak = chans[-1] if float(chans[-1]["roas"]) < be else None
    name = lambda x: _channel(x.get("channel"))
    return {
        "effect": c.pick(f"Reklamdan gelen satış, kendi masrafı ve reklam parası düşünce {c.n(abs(left))} {c.cur} {'bırakıyor' if left >= 0 else 'götürüyor'}.", f"After product costs and the ad money itself, ad sales {'leave' if left >= 0 else 'cost you'} {c.n(abs(left))} {c.cur}.", f"Nach Warenkosten und Werbegeld {'bleiben' if left >= 0 else 'fehlen'} {c.n(abs(left))} {c.cur}."),
        "chart": {"title": c.pick(f"Reklama verilen her 1 {c.cur} kaç satış getirdi?", f"Sales from every 1 {c.cur} of ad spend", f"Umsatz je 1 {c.cur} Werbung"),
                  "rows": [_row(name(x), x["roas"], f"{c.n(x['roas'], 2)} {c.cur}", "good" if float(x["roas"]) >= be else "bad") for x in chans],
                  "mark": {"value": round(be, 4), "text": c.pick(f"{c.n(be, 2)} {c.cur} altında reklam zarar eder", f"Below {c.n(be, 2)} {c.cur} the ad loses money", f"Unter {c.n(be, 2)} {c.cur} macht die Werbung Verlust")}},
        "action": _act(c.pick(f"{name(weak)} bütçesini azalt", f"Lower the {name(weak)} budget", f"{name(weak)}-Budget senken"), "Marketing", c.pick(f"Verilen her 1 {c.cur}, {c.n(weak['roas'], 2)} {c.cur} satış getiriyor. Zarar etmemek için {c.n(be, 2)} {c.cur} gerekiyor.", f"Every 1 {c.cur} brings {c.n(weak['roas'], 2)} {c.cur} in sales. Break-even needs {c.n(be, 2)} {c.cur}.", f"Je 1 {c.cur} kommen {c.n(weak['roas'], 2)} {c.cur} Umsatz. Nötig sind {c.n(be, 2)} {c.cur}."), "ads")
        if weak else _act(c.pick("Reklam kanallarını karşılaştır", "Compare your ad channels", "Werbekanäle vergleichen"), "Marketing", c.pick(f"En verimli kanal {name(chans[0])}. Bütçeyi artırmadan önce sonucu küçük bir tutarla dene.", f"{name(chans[0])} is the most efficient. Test a small increase before raising the budget.", f"{name(chans[0])} ist am effizientesten. Testen Sie zuerst eine kleine Erhöhung."), "ads"),
    }


def _ev_tax(c: _Ctx) -> Optional[Dict[str, Any]]:
    calc, prof = c.tax.get("calculations") or {}, c.tax.get("profile") or {}
    due, saved = float(calc.get("estimated_tax_due") or 0), float(prof.get("reserve_saved") or 0)
    if due <= 0:
        return None
    gap, cur = max(0.0, due - saved), prof.get("currency") or c.cur
    return {
        "effect": c.pick("Bu tutar hesabında görünse de harcanabilir kâr değil.", "It sits in your account, but it is not profit you can spend.", "Der Betrag liegt auf dem Konto, ist aber kein freier Gewinn.") if gap else "",
        "chart": {"title": c.pick("Tahmini vergi ve ayırdığın para", "Estimated tax and what you set aside", "Geschätzte Steuer und Rücklage"),
                  "rows": [_row(c.pick("Tahmini vergi", "Estimated tax", "Geschätzte Steuer"), due, f"{c.n(due)} {cur}", "mute"), _row(c.pick("Ayırdığın", "Set aside", "Zurückgelegt"), saved, f"{c.n(saved)} {cur}", "good")]},
        "action": _act(c.pick(f"Vergi kasasına {c.n(gap)} {cur} ayır", f"Set aside {c.n(gap)} {cur} for tax", f"{c.n(gap)} {cur} für Steuern zurücklegen"), "Risk", c.pick("Ödeme tarihinden önce bu tutarı ayrı tut.", "Keep it apart before the payment date.", "Vor dem Zahlungstermin getrennt halten."), "tax")
        if gap else _act(c.pick("Vergi takvimini kontrol et", "Check your tax calendar", "Steuertermine prüfen"), "Risk", c.pick("Yaklaşan ödeme tarihlerini Vergi Kasası ekranında gör.", "See upcoming dates on the Tax Vault screen.", "Termine unter Steuertresor ansehen."), "tax"),
    }


def _ev_products(c: _Ctx) -> Optional[Dict[str, Any]]:
    sold = sorted([s for s in c.skus if float(s.get("units_sold") or 0) > 0 and s.get("net_profit") is not None], key=lambda s: float(s["net_profit"]), reverse=True)
    if not sold:
        return None
    worst, gain = sold[-1], sum(float(s["net_profit"]) for s in sold if float(s["net_profit"]) > 0)
    losing = float(worst["net_profit"]) < 0
    shown = sold if len(sold) <= 6 else [*sold[:5], worst]
    share = float(sold[0]["net_profit"]) / gain * 100 if gain > 0 and float(sold[0]["net_profit"]) > 0 else None
    return {
        "effect": c.pick(f"{sold[0]['title']} tek başına ürün kârının {_pct(c, share)} kadarını getiriyor.", f"{sold[0]['title']} alone brings in {_pct(c, share)} of product profit.", f"{sold[0]['title']} allein bringt {_pct(c, share)} des Produktgewinns.") if share is not None else "",
        "chart": {"title": c.pick("Reklam hariç ürün kârı", "Product profit before ads", "Produktgewinn vor Werbung"), "rows": [_row(s["title"], s["net_profit"], f"{c.n(s['net_profit'])} {c.cur}", "good" if float(s["net_profit"]) >= 0 else "bad") for s in shown]},
        "action": _act(c.pick(f"{worst['title']} fiyatını ve maliyetini gözden geçir", f"Review the price and cost of {worst['title']}", f"Preis und Kosten von {worst['title']} prüfen"), "Pricing", c.pick("Zararına satılıyor." if losing else f"En düşük kârı bırakan ürün: {c.n(worst['net_profit'])} {c.cur}.", "It sells at a loss." if losing else f"It earns the least: {c.n(worst['net_profit'])} {c.cur}.", "Es wird mit Verlust verkauft." if losing else f"Es bringt am wenigsten: {c.n(worst['net_profit'])} {c.cur}."), "sku-profit"),
    }


def _ev_profit(c: _Ctx) -> Optional[Dict[str, Any]]:
    p = c.pnl
    if p.get("net_profit") is None or c.sales <= 0:
        return None
    costs = sorted([(k, float(v), page) for k, v, page in (
        (c.pick("Ürün maliyeti", "Product cost", "Warenkosten"), p.get("total_cogs"), "sku-profit"), (c.pick("Kargo", "Shipping", "Versand"), p.get("total_shipping"), "sku-profit"),
        (c.pick("Ödeme komisyonu", "Payment fees", "Gebühren"), p.get("total_gateway"), "sku-profit"), (c.pick("Reklam", "Ads", "Werbung"), p.get("ad_spend"), "ads")) if v], key=lambda x: -x[1])
    net = float(p["net_profit"])
    rows = [_row(c.pick("Sana kalan", "What you keep", "Bleibt Ihnen"), net, f"{c.n(net)} {c.cur}", "good" if net >= 0 else "bad")] + [_row(k, v, f"{c.n(v)} {c.cur}", "mute") for k, v, _ in costs]
    big = costs[0] if costs else None
    return {
        "effect": c.pick(f"100 {c.cur} satıştan sana, kira, maaş ve vergiden önce, {c.n(net / c.sales * 100, 1)} {c.cur} kalıyor.", f"Out of every 100 {c.cur} in sales you keep {c.n(net / c.sales * 100, 1)} {c.cur}, before rent, salaries and tax.", f"Von je 100 {c.cur} Umsatz bleiben {c.n(net / c.sales * 100, 1)} {c.cur}, vor Miete, Gehältern und Steuern."),
        "chart": {"title": c.pick("Satışın nereye gitti?", "Where did your sales go?", "Wohin ging der Umsatz?"), "rows": rows},
        "action": _act(c.pick(f"En büyük gideri incele: {big[0].lower()}", f"Look into your largest cost: {big[0].lower()}", f"Größten Kostenblock prüfen: {big[0]}"), "Profit", c.pick(f"Satışın {_pct(c, big[1] / c.sales * 100)} kadarını alıyor.", f"It takes {_pct(c, big[1] / c.sales * 100)} of sales.", f"Er nimmt {_pct(c, big[1] / c.sales * 100)} des Umsatzes."), big[2])
        if big else _act(c.pick("Giderlerini gir", "Add your costs", "Kosten erfassen"), "Profit", c.pick("Gider dağılımı bilinmiyor.", "The cost breakdown is unknown.", "Die Kostenaufteilung ist unbekannt."), "finance"),
    }


def _ev_change(c: _Ctx) -> Optional[Dict[str, Any]]:
    cur, prev = c.lp.get("current_period_pnl") or c.pnl, c.lp.get("previous_pnl") or {}
    if not prev.get("net_sales") or cur.get("net_sales") is None:
        return None
    before, now = c.pick("önceki dönem", "previous period", "Vorperiode"), c.pick("bu dönem", "this period", "diese Periode")
    rows = []
    for label, key in ((c.pick("Satış", "Sales", "Umsatz"), "net_sales"), (c.pick("Katkı kârı", "Contribution profit", "Deckungsbeitrag"), "net_profit")):
        if cur.get(key) is not None and prev.get(key) is not None:
            rows += [_row(f"{label}, {before}", prev[key], f"{c.n(prev[key])} {c.cur}", "mute"), _row(f"{label}, {now}", cur[key], f"{c.n(cur[key])} {c.cur}", "good" if float(cur[key]) >= float(prev[key]) else "bad")]
    return {
        "effect": "", "chart": {"title": c.pick("İki eşit dönem yan yana", "Two equal periods side by side", "Zwei gleich lange Zeiträume"), "rows": rows},
        "action": _act(c.pick("Değişimin kaynağını ürünlerde ara", "Look for the cause in your products", "Ursache bei den Produkten suchen"), "Profit", c.pick("Hangi ürünün satışı değişti, Ürün Kârlılığı ekranında gör.", "See which product moved on the Product Profitability screen.", "Sehen Sie unter Produktrentabilität, welches Produkt sich bewegt hat."), "sku-profit"),
    }


def _ev_customers(c: _Ctx) -> Optional[Dict[str, Any]]:
    ltv = c.lp.get("ltv_summary") or {}
    total, rate = int(ltv.get("total_unique_customers") or 0), ltv.get("repeat_rate_pct")
    if c.lp.get("customers_auth_ok") is False or not ltv.get("data_available") or not total or rate is None:
        return None
    back = round(total * float(rate) / 100)
    return {
        "effect": c.pick(f"{c.n(total - back)} müşteri ikinci siparişini henüz vermedi.", f"{c.n(total - back)} customers have not placed a second order yet.", f"{c.n(total - back)} Kunden haben noch nicht erneut bestellt."),
        "chart": {"title": c.pick("Kim geri döndü?", "Who came back?", "Wer kam zurück?"), "rows": [_row(c.pick("Tekrar alan", "Bought again", "Erneut gekauft"), back, c.n(back), "good"), _row(c.pick("Bir kez alan", "Bought once", "Einmal gekauft"), total - back, c.n(total - back), "mute")]},
        "action": _act(c.pick("Bir kez alanlara ikinci sipariş teklifi hazırla", "Prepare a second-order offer for one-time buyers", "Angebot für die zweite Bestellung vorbereiten"), "Customers", c.pick("Küçük bir grupla dene, sonucu ölç.", "Try it with a small group and measure it.", "Mit einer kleinen Gruppe testen und messen."), "customers"),
    }


def _ev_forecast(c: _Ctx) -> Optional[Dict[str, Any]]:
    daily = [float(d.get("revenue") or 0) for d in (c.lp.get("demand_forecast") or {}).get("daily_actuals") or []]
    f = ie.forecast_sales_outlook(daily, horizon_days=30)
    if f.get("status") != "validated" or len(daily) < 30:
        return None
    last, nxt = sum(daily[-30:]), float(f["projected_horizon_total"])
    return {
        "effect": "",
        "chart": {"title": c.pick("Son 30 gün ve beklenen 30 gün", "Last 30 days and the expected 30", "Letzte 30 und erwartete 30 Tage"), "rows": [_row(c.pick("Gerçekleşen", "Actual", "Ist"), last, f"{c.n(last)} {c.cur}", "mute"), _row(c.pick("Beklenen (tahmin)", "Expected (estimate)", "Erwartet (Schätzung)"), nxt, f"{c.n(nxt)} {c.cur}", "est")]},
        "action": _act(c.pick("Stokunu bu beklentiyle karşılaştır", "Compare your stock with this outlook", "Bestand mit der Erwartung abgleichen"), "Inventory", c.pick("Bir tahmindir, kesin satış değildir.", "It is an estimate, not a certain sale.", "Es ist eine Schätzung, kein sicherer Umsatz."), "inventory"),
    }


def _ev_discount(c: _Ctx) -> Optional[Dict[str, Any]]:
    pick = _discount_case(c)
    if not pick:
        return None
    name, pct, contrib, after = pick
    return {
        "effect": c.pick(f"Her satışta {c.n(contrib - after, 2)} {c.cur} daha az kazanırsın.", f"You earn {c.n(contrib - after, 2)} {c.cur} less on every sale.", f"Sie verdienen je Verkauf {c.n(contrib - after, 2)} {c.cur} weniger."),
        "chart": {"title": c.pick(f"{name}: bir satıştan kalan", f"{name}: what one sale leaves", f"{name}: Beitrag je Verkauf"), "rows": [_row(c.pick("Bugün", "Today", "Heute"), contrib, f"{c.n(contrib, 2)} {c.cur}", "mute"), _row(c.pick(f"%{pct} indirimle", f"With {pct}% off", f"Mit {pct}% Rabatt"), after, f"{c.n(after, 2)} {c.cur}", "good" if after > 0 else "bad")]},
        "action": _act(c.pick("İndirimi simülatörde dene", "Try the discount in the simulator", "Rabatt im Simulator testen"), "Pricing", c.pick("Kendi fiyat ve maliyetinle sonucu önceden gör.", "See the result first with your own price and cost.", "Ergebnis vorab mit eigenen Werten ansehen."), "simulator"),
    }


_EVIDENCE: Dict[str, Callable[[_Ctx], Optional[Dict[str, Any]]]] = {
    "stock": _ev_stock, "ads": _ev_ads, "tax": _ev_tax, "products": _ev_products, "profit": _ev_profit,
    "change": _ev_change, "customers": _ev_customers, "forecast": _ev_forecast, "discount": _ev_discount,
}
