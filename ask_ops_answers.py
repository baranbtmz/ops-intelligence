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
    ("ads", ("reklam", "roas", "kampanya", "meta", "google", "tiktok", "ad spend", "ads", "campaign", "werbe", "anzeigen")),
    ("tax", ("vergi", "kdv", "rezerv", "tax", "vat", "reserve", "steuer", "rücklage")),
    ("customers", ("müşteri", "sadakat", "tekrar al", "customer", "loyal", "retention", "ltv", "kunde", "treue")),
    ("products", ("ürün", "sku", "zarar eden", "en kârlı", "product", "losing", "best seller", "produkt")),
    ("change", ("neden", "düştü", "arttı", "değişti", "geçen ay", "why", "drop", "fell", "change", "last month", "warum", "gesunken", "gestiegen")),
    ("profit", ("kâr", "kar ", "karım", "marj", "ciro", "gelir", "nakit", "özet", "durum", "profit", "margin", "revenue", "cash", "summary", "how is my", "gewinn", "marge", "umsatz", "überblick")),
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


def _discount(c: _Ctx) -> Optional[Answer]:
    sold = [s for s in c.skus if _unit_contribution(s) is not None and float(s.get("price") or 0) > 0]
    if not sold:
        return None
    s = next((x for x in sold if str(x.get("title") or "").lower() in c.q or (len(str(x.get("sku") or "")) > 2 and str(x["sku"]).lower() in c.q)), None)
    s = s or max(sold, key=lambda x: float(x.get("gross_revenue") or 0))
    m = re.search(r"%\s*(\d{1,2})|(\d{1,2})\s*%", c.q)
    pct = int(next(g for g in m.groups() if g)) if m else 15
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
            f"Birim katkı {n(contrib, 2)} {cur} seviyesinden {n(after, 2)} {cur} seviyesine iner. Aynı toplam kâr için {int(s['units_sold'])} adet yerine yaklaşık {n(int(s['units_sold']) * contrib / after)} adet satmanız gerekir. Talebin bu kadar artacağını veriden bilemiyorum; önce küçük bir testle ölçün.",
            f"Unit contribution falls from {n(contrib, 2)} to {n(after, 2)} {cur}. To keep the same total you need about {n(int(s['units_sold']) * contrib / after)} units instead of {int(s['units_sold'])}. The data cannot tell whether demand will rise that much, so measure it with a small test first.",
            f"Der Stückbeitrag sinkt von {n(contrib, 2)} auf {n(after, 2)} {cur}. Für denselben Gewinn brauchen Sie etwa {n(int(s['units_sold']) * contrib / after)} statt {int(s['units_sold'])} Stück. Ob die Nachfrage so stark steigt, zeigen die Daten nicht; testen Sie zuerst klein.",
        ),
    )


def _stock(c: _Ctx) -> Optional[Answer]:
    if not c.skus:
        return None
    low = [s for s in c.skus if s.get("reorder_status") in ("critical", "out_of_stock")]
    if not low:
        if int(c.lp.get("critical_stock_skus") or 0):
            return None
        return (
            c.pick("Şu an kritik stokta ürün yok.", "No product is at critical stock right now.", "Derzeit ist kein Bestand kritisch."),
            c.pick(f"{len(c.skus)} üründe mevcut satış hızıyla en az 14 günlük stok var.", f"All {len(c.skus)} products have at least 14 days of cover at the current sales pace.", f"Alle {len(c.skus)} Produkte reichen beim aktuellen Absatz mindestens 14 Tage."),
        )
    low.sort(key=lambda s: float(s.get("net_profit") or 0), reverse=True)

    def line(s: Dict[str, Any]) -> str:
        qty = int(s.get("suggested_reorder_qty") or 0)
        days = s.get("days_of_stock_left")
        left = c.pick("stok bitti", "out of stock", "ausverkauft") if s.get("reorder_status") == "out_of_stock" else (
            c.pick(f"{c.n(days)} gün kaldı", f"{c.n(days)} days left", f"noch {c.n(days)} Tage") if days is not None else "")
        return f"{s.get('title')} ({left}" + (c.pick(f", öneri {qty} adet", f", suggest {qty} units", f", Vorschlag {qty} Stück") if qty else "") + ")"

    return (
        c.pick(f"Önce {low[0].get('title')} için sipariş verin.", f"Reorder {low[0].get('title')} first.", f"Bestellen Sie zuerst {low[0].get('title')} nach."),
        c.pick("Kârınıza katkısına göre sıraladım: ", "Ranked by what each earns you: ", "Nach Gewinnbeitrag sortiert: ") + "; ".join(line(s) for s in low[:3]) + ". "
        + c.pick("Öneri, son satış hızıyla 30 günlük ihtiyaca göredir.", "Quantities cover 30 days at the recent sales pace.", "Die Mengen decken 30 Tage beim aktuellen Absatz."),
    )


def _ads(c: _Ctx) -> Optional[Answer]:
    spend, roas = ie.ads_totals(c.ads)
    if spend <= 0 or roas is None:
        return None
    before_ads = (float(c.pnl.get("net_profit") or 0) + float(c.pnl.get("ad_spend") or 0)) / c.sales
    if before_ads <= 0:
        return None
    be, n = 1 / before_ads, c.n
    chans = [x for x in c.ads.get("channels") or [] if float(x.get("spend") or 0) > 0 and x.get("roas") is not None]
    chans.sort(key=lambda x: float(x["roas"]))
    weak = chans[0] if chans and float(chans[0]["roas"]) < be else None
    good = roas >= be
    return (
        c.pick(f"Reklamlarınız {'kâr ettiriyor' if good else 'şu an zarar ettiriyor'}: ROAS {n(roas, 2)}, başabaş {n(be, 2)}.", f"Your ads {'are paying off' if good else 'are losing money'}: ROAS {n(roas, 2)} against a break-even of {n(be, 2)}.", f"Ihre Werbung {'rechnet sich' if good else 'macht Verlust'}: ROAS {n(roas, 2)}, Break-even {n(be, 2)}."),
        c.pick(
            f"Reklam öncesi katkı marjınız %{n(before_ads * 100, 1)}, bu yüzden harcanan her 1 {c.cur} en az {n(be, 2)} {c.cur} satış getirmeli. Kayıtlı harcama {n(spend)} {c.cur}.",
            f"Your margin before ads is {n(before_ads * 100, 1)}%, so every 1 {c.cur} spent must bring at least {n(be, 2)} {c.cur} in sales. Recorded spend is {n(spend)} {c.cur}.",
            f"Ihre Marge vor Werbung beträgt {n(before_ads * 100, 1)}%, daher muss jeder {c.cur} mindestens {n(be, 2)} {c.cur} Umsatz bringen. Erfasste Ausgaben: {n(spend)} {c.cur}.",
        ) + (c.pick(f" En zayıf kanal {str(weak['channel']).title()} (ROAS {n(weak['roas'], 2)}); önce oradaki bütçeyi gözden geçirin.", f" The weakest channel is {str(weak['channel']).title()} (ROAS {n(weak['roas'], 2)}); review that budget first.", f" Schwächster Kanal ist {str(weak['channel']).title()} (ROAS {n(weak['roas'], 2)}); prüfen Sie dieses Budget zuerst.") if weak else ""),
    )


def _tax(c: _Ctx) -> Optional[Answer]:
    calc, prof = c.tax.get("calculations") or {}, c.tax.get("profile") or {}
    due, saved = float(calc.get("estimated_tax_due") or 0), float(prof.get("reserve_saved") or 0)
    if due <= 0:
        return None
    gap, cur = max(0.0, due - saved), prof.get("currency") or c.cur
    tail = c.pick("Bu bir planlama tahminidir; beyan için mali müşavirinize danışın.", "This is a planning estimate; confirm filings with your accountant.", "Dies ist eine Planungsschätzung; klären Sie Meldungen mit Ihrer Steuerberatung.")
    if gap <= 0:
        return (c.pick("Vergi kasanız tahmini yükümlülüğü karşılıyor.", "Your tax reserve covers the estimated bill.", "Ihre Steuerrücklage deckt die geschätzte Last."),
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
        c.pick(f"Müşterilerinizin %{c.n(rate, 1)} kadarı tekrar alışveriş yapmış.", f"{c.n(rate, 1)}% of your customers have bought again.", f"{c.n(rate, 1)}% Ihrer Kunden haben erneut gekauft."),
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
        c.pick(f"En çok kazandıran ürününüz {best['title']}.", f"Your top earner is {best['title']}.", f"Am meisten verdienen Sie mit {best['title']}."),
        c.pick(f"{int(best['units_sold'])} adet satıştan {c.n(best['net_profit'])} {c.cur} bıraktı (marj %{c.n(best.get('net_margin_pct'), 1)}, reklam gideri hariç).", f"{int(best['units_sold'])} units left {c.n(best['net_profit'])} {c.cur} ({c.n(best.get('net_margin_pct'), 1)}% margin, before ad spend).", f"{int(best['units_sold'])} Stück brachten {c.n(best['net_profit'])} {c.cur} ({c.n(best.get('net_margin_pct'), 1)}% Marge, vor Werbung).") + tail,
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
            f"Son 7 günün ortalamasına ({c.n(f['projected_daily_avg'])} {c.cur}/gün) dayanır. Aynı yöntem {f['days_available']} günlük geçmişte denendiğinde günlük tahminler ortalama %{c.n(err)} saptı. Kampanya, sezon ve kur etkisi dahil değildir.",
            f"It rests on the last 7 days ({c.n(f['projected_daily_avg'])} {c.cur} a day). Tested on {f['days_available']} past days, the daily figures were off by {c.n(err)}% on average. Campaigns, season and exchange rates are not included.",
            f"Basis sind die letzten 7 Tage ({c.n(f['projected_daily_avg'])} {c.cur} pro Tag). Im Rücktest über {f['days_available']} Tage lag die Tagesabweichung im Schnitt bei {c.n(err)}%. Kampagnen, Saison und Wechselkurse sind nicht enthalten.",
        ),
    )


def _change(c: _Ctx) -> Optional[Answer]:
    cur, prev = c.lp.get("current_period_pnl") or c.pnl, c.lp.get("previous_pnl") or {}
    if not prev.get("net_sales") or cur.get("net_sales") is None:
        return None
    ds = (float(cur["net_sales"]) / float(prev["net_sales"]) - 1) * 100
    if cur.get("net_profit") is None or prev.get("net_profit") is None:
        return (
            c.pick(f"Önceki döneme göre ciro %{c.n(ds, 1)} değişti.", f"Revenue changed by {c.n(ds, 1)}% against the previous period.", f"Der Umsatz änderte sich um {c.n(ds, 1)}% zur Vorperiode."),
            c.pick("Net kâr değişimi hesaplanamıyor, çünkü reklam hesabı harcamayı gün gün değil tek toplam olarak veriyor.", "The change in net profit cannot be calculated because the ad account reports one total, not spend by day.", "Die Änderung des Nettogewinns ist nicht berechenbar, weil das Werbekonto nur eine Gesamtsumme und keine Tageswerte liefert."),
        )
    dp = float(cur["net_profit"]) - float(prev["net_profit"])
    margin = c.pick("", "", "")
    if cur.get("net_margin_pct") is not None and prev.get("net_margin_pct") is not None:
        a, b = c.n(prev["net_margin_pct"], 1), c.n(cur["net_margin_pct"], 1)
        margin = c.pick(f" Marj %{a} seviyesinden %{b} seviyesine geldi.", f" Margin went from {a}% to {b}%.", f" Die Marge ging von {a}% auf {b}%.")
    aov = ""
    if cur.get("orders") and prev.get("orders"):
        a0, a1 = float(prev["net_sales"]) / prev["orders"], float(cur["net_sales"]) / cur["orders"]
        aov = c.pick(f" Sipariş sayısı {prev['orders']} → {cur['orders']}, ortalama sepet {c.n(a0)} → {c.n(a1)} {c.cur}.", f" Orders {prev['orders']} → {cur['orders']}, average basket {c.n(a0)} → {c.n(a1)} {c.cur}.", f" Bestellungen {prev['orders']} → {cur['orders']}, Warenkorb {c.n(a0)} → {c.n(a1)} {c.cur}.")
    sign = "+" if dp >= 0 else ""
    return (
        c.pick(f"Önceki döneme göre net kâr {sign}{c.n(dp)} {c.cur} değişti.", f"Net profit changed by {sign}{c.n(dp)} {c.cur} against the previous period.", f"Der Nettogewinn änderte sich um {sign}{c.n(dp)} {c.cur} zur Vorperiode."),
        c.pick(f"Ciro %{c.n(ds, 1)} değişti.", f"Revenue changed by {c.n(ds, 1)}%.", f"Der Umsatz änderte sich um {c.n(ds, 1)}%.") + aov + margin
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
        c.pick(f"{c.n(c.sales)} {c.cur} cirodan {c.n(p['net_profit'])} {c.cur} net kâr kaldı (marj %{c.n(margin, 1)}).", f"{c.n(p['net_profit'])} {c.cur} net profit from {c.n(c.sales)} {c.cur} revenue ({c.n(margin, 1)}% margin).", f"{c.n(p['net_profit'])} {c.cur} Nettogewinn aus {c.n(c.sales)} {c.cur} Umsatz ({c.n(margin, 1)}% Marge)."),
        (detail + (c.pick(f" {est} ürünün maliyeti tahmini; gerçek maliyeti girince marj kesinleşir.", f" {est} product(s) use an estimated cost; entering the real cost firms up the margin.", f" Bei {est} Produkt(en) sind die Kosten geschätzt; echte Kosten machen die Marge genauer.") if est else "")).strip()
        or c.pick("Gider dağılımı bu kaynakta yok.", "This source has no cost breakdown.", "Diese Quelle enthält keine Kostenaufteilung."),
    )


_HANDLERS: Dict[str, Callable[[_Ctx], Optional[Answer]]] = {
    "forecast": _forecast, "discount": _discount, "stock": _stock, "ads": _ads, "tax": _tax,
    "customers": _customers, "products": _products, "change": _change, "profit": _profit,
}
