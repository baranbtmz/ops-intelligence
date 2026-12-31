"""Answers for the workspace AI buttons computed from the store's own figures.

Used in the demo (which may not call a paid AI service) and when the AI service is down. Every number
here comes from the profit engine; what cannot be computed is said to be missing. The result shapes are
the ones the AI prompts in main.workspace_ai_action ask for, so the page renders both the same way."""
import re
from typing import Any, Dict, List, Optional

import analytics_ie_engine
from commerce_model import fmt_num

_SYM = {"TRY": "₺", "USD": "$", "EUR": "€", "GBP": "£"}


def store_figures(lp: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """The verified numbers an answer may use. Empty when no store data is connected."""
    if not lp or not lp.get("connected"):
        return {}
    pnl = lp.get("pnl") or {}
    days = float(lp.get("sales_window_days") or 30)
    skus = [s for s in lp.get("skus") or [] if isinstance(s, dict)]
    demand = {s.get("sku_key"): s for s in (lp.get("demand_forecast") or {}).get("sku_demand") or []}
    low = []
    for s in skus:
        cover = (demand.get(s.get("sku_key")) or {}).get("stock_coverage_days")
        if s.get("inventory") is not None and cover is not None and float(cover) <= 14:
            low.append({"title": s.get("title"), "stock": int(s["inventory"]), "days_left": float(cover),
                        "buy": int((demand.get(s.get("sku_key")) or {}).get("recommended_buy_qty") or 0)})
    priced = [s for s in skus if s.get("price") and s.get("unit_cost") is not None and s.get("cost_source") != "estimated"]
    ltv = lp.get("ltv_summary") or {}
    sales, contribution = float(pnl.get("net_sales") or 0), analytics_ie_engine.profit_before_ads(pnl)  # what sales leave before advertising
    known = pnl.get("net_profit") is not None
    profit = float(pnl["net_profit"]) if known else contribution
    spend = float(pnl.get("ad_spend") or 0)
    h30 = next((h for h in (lp.get("demand_forecast") or {}).get("horizons") or [] if h.get("days") == 30), None)
    return {
        "currency": lp.get("currency") or "TRY", "window_days": round(days), "orders": int(pnl.get("orders") or 0),
        "net_sales": sales, "net_profit": profit, "after_ads": known, "margin_pct": round(profit / sales * 100, 1) if sales > 0 else None,
        "ad_spend": spend, "ad_roas": pnl.get("channel_roas") if spend > 0 else None,
        "break_even_roas": round(sales / contribution, 2) if contribution > 0 and sales > 0 else None,
        "monthly_profit": profit * 30 / max(days, 30), "monthly_contribution": contribution * 30 / max(days, 30),
        "monthly_ad_spend": spend * 30 / max(days, 30), "forecast_30d": h30,
        "low_stock": sorted(low, key=lambda x: x["days_left"]),
        "missing_costs": [s.get("title") for s in skus if s.get("cost_source") == "estimated" or s.get("unit_cost") is None],
        "return_loss": float(lp.get("total_return_bleed") or 0),
        "best_product": max(priced, key=lambda s: float(s.get("net_after_bleed") or 0)).get("title") if priced else None,
        "repeat_rate_pct": ltv.get("repeat_rate_pct") if ltv.get("data_available") else None,
        "avg_ltv": ltv.get("avg_ltv") if ltv.get("data_available") else None,
        "channels": [{"name": str(c.get("channel") or "").capitalize(), "sales": float(c.get("gross_revenue") or 0),
                      "margin_pct": c.get("net_margin_pct")} for c in lp.get("channel_breakdown") or []],
    }


def parse_entry(text: str, default_currency: str, lang: str) -> Dict[str, Any]:
    m = re.search(r"\d[\d.,\s]*\d|\d", text or "")
    if not m:
        return {}
    raw = re.sub(r"\s", "", m.group(0))
    if re.search(r"[.,]\d{1,2}$", raw):
        raw = re.sub(r"[.,]", "", raw[:-3] if raw[-3] in ".," else raw[:-2]) + "." + re.split(r"[.,]", raw)[-1]
    else:
        raw = re.sub(r"[.,]", "", raw)
    low = text.lower()
    cur = next((c for c, rx in (("USD", r"\$|\busd\b|dolar|dollar"), ("EUR", r"€|\beur\b|euro"), ("TRY", r"₺|\btl\b|\btry\b|lira"))
                if re.search(rx, low)), default_currency if default_currency in _SYM else "TRY")
    income = bool(re.search(r"satış|satis|gelir|tahsil|ödeme aldı|kazan|\bsales?\b|income|revenue|received|einnahme|verkauf|umsatz", low))
    desc = re.sub(r"(?i)[₺$€]|(?<!\w)(tl|try|usd|eur|euro|dolar|dollars?|lira)(?!\w)", " ", text.replace(m.group(0), " "))
    desc = " ".join(desc.split()).strip(" -:,.") or {"en": "Entry", "de": "Buchung"}.get(lang, "Kayıt")
    return {"description": desc[:60], "type": "income" if income else "expense", "amount": float(raw), "currency": cur}


def answer(mode: str, fig: Dict[str, Any], payload: Dict[str, Any], lang: str) -> Optional[Dict[str, Any]]:
    """The answer for one button, or None when there is no data to base it on."""
    lang = lang if lang in ("tr", "en", "de") else "tr"
    t = lambda tr, en, de: {"tr": tr, "en": en, "de": de}[lang]  # noqa: E731
    num = lambda v, d=None: fmt_num(v, lang, d)  # noqa: E731
    one = lambda v: num(v, 0 if float(v) == int(float(v)) else 1)  # noqa: E731
    pct = lambda v: t(f"%{one(v)}", f"{one(v)}%", f"{one(v)} %")  # noqa: E731
    cur = (fig or {}).get("currency") or str(payload.get("currency") or "TRY")
    def money(v: float) -> str:
        return ("-" if v < 0 else "") + _SYM.get(cur, cur + " ") + num(abs(v), 0 if abs(v) >= 100 else 2)

    if mode == "parse_entry":
        return parse_entry(str(payload.get("text") or ""), str(payload.get("default_currency") or "TRY"), lang) or None

    if mode == "pricing_optimizer":
        try:
            price, cogs, other = (float(payload.get(k) or 0) for k in ("unit_price", "cogs", "shipping_and_ads"))
        except (TypeError, ValueError):
            return None
        if price <= 0:
            return None
        unit, margin = price - cogs - other, (price - cogs - other) / price * 100
        gross = price - cogs
        target = (cogs + other) / 0.70
        enough = margin >= 30
        return {
            "headline": t(f"Bu ürün satış başına {money(unit)} bırakıyor.", f"This product leaves {money(unit)} per sale.", f"Dieses Produkt bringt {money(unit)} pro Verkauf."),
            "unit_margin_pct": pct(round(margin, 1)),
            "break_even_roas": f"{num(price / gross, 2)}×" if gross > 0 else t("Ulaşılamaz", "Not reachable", "Nicht erreichbar"),
            "recommended_price": t(f"{money(price)} (koru)", f"{money(price)} (keep)", f"{money(price)} (halten)") if enough else money(target),
            "bundle_idea": t(f"İki adet tek kargoda giderse ek satış {money(gross)} brüt katkı bırakır.", f"A second unit in the same parcel adds {money(gross)} gross contribution.", f"Eine zweite Einheit im selben Paket bringt {money(gross)} Bruttobeitrag."),
            "tips": [
                t("Marj zaten %30'un üzerinde; fiyat yerine satış adedini büyüt.", "Margin is already above 30%; grow volume rather than price.", "Die Marge liegt schon über 30 %; steigere die Menge statt des Preises.") if enough else
                t(f"%30 marj için fiyat yaklaşık {money(target)} olmalı.", f"A 30% margin needs a price of about {money(target)}.", f"Für 30 % Marge braucht es einen Preis von etwa {money(target)}."),
                t("Fiyat değişikliğini önce tek kanalda ve kısa süreyle dene.", "Test a price change on one channel for a short period first.", "Teste eine Preisänderung zuerst kurz in einem Kanal."),
            ],
        }

    if mode == "customer_outreach":
        name = str(payload.get("name") or "").strip()
        digits = re.sub(r"\D", "", str(payload.get("orders") or ""))
        orders = int(digits) if digits else 0
        kind = "loyal" if orders >= 3 else "growing" if orders == 2 else "new"
        hi = t(f"Merhaba {name},", f"Hi {name},", f"Hallo {name},").replace(" ,", ",")
        return {
            "segment": {"loyal": t("Sadık müşteri", "Loyal customer", "Stammkunde"), "growing": t("Gelişen müşteri", "Growing customer", "Wachsender Kunde"), "new": t("Yeni müşteri", "New customer", "Neukunde")}[kind],
            "churn_risk": {"loyal": t("Düşük", "Low", "Niedrig"), "growing": t("Orta", "Medium", "Mittel"), "new": t("Belirsiz (tek sipariş)", "Unknown (one order)", "Unklar (eine Bestellung)")}[kind],
            "next_action": {"loyal": t("İndirim yerine erken erişimle teşekkür et.", "Thank them with early access, not a discount.", "Danke mit frühem Zugang statt Rabatt."),
                            "growing": t("Son aldığını tamamlayan bir ürün öner.", "Suggest a product that complements the last order.", "Empfiehl ein ergänzendes Produkt."),
                            "new": t("Ürünün nasıl gittiğini sor, sonra ikinci siparişi öner.", "Ask how the product is going, then suggest a second order.", "Frage nach der Zufriedenheit, schlage dann eine zweite Bestellung vor.")}[kind],
            "message": hi + "\n\n" + {
                "loyal": t(f"Bizden {orders} kez alışveriş yaptın, teşekkür ederiz. Yeni ürünümüzü herkesten önce görmek ister misin?", f"You have ordered from us {orders} times. Thank you! Would you like to see our new product before everyone else?", f"Du hast schon {orders} Mal bei uns bestellt. Danke! Möchtest du unser neues Produkt vor allen anderen sehen?"),
                "growing": t("Yeniden bizi seçtiğin için teşekkürler. Son siparişini tamamlayacak bir önerimiz var, bakmak ister misin?", "Thank you for coming back. We have a suggestion that goes well with your last order. Would you like to see it?", "Danke, dass du wiedergekommen bist. Wir haben einen Vorschlag, der zu deiner letzten Bestellung passt. Möchtest du ihn sehen?"),
                "new": t("İlk siparişin için teşekkürler. Ürün beklediğin gibi çıktı mı? Bir sorunun olursa bu mesaja yanıt vermen yeterli.", "Thank you for your first order. Is the product what you expected? Just reply to this message if you have a question.", "Danke für deine erste Bestellung. Entspricht das Produkt deinen Erwartungen? Antworte einfach auf diese Nachricht, wenn du Fragen hast."),
            }[kind],
        }

    if mode == "cohort_campaign":
        rows = payload.get("customers") if isinstance(payload.get("customers"), list) else []
        seg = str(payload.get("segment") or "").strip()
        hook = t("Erken erişim", "Early access", "Früher Zugang")
        body = t("Merhaba,\n\nBizi tercih ettiğin için teşekkür ederiz. Yeni ürünlerimizi herkesten önce görebilmen için sana erken erişim açtık.\n\nBakmak istersen bu mesaja yanıt vermen yeterli.",
                 "Hi,\n\nThank you for choosing us. We have opened early access so you can see our new products first.\n\nJust reply to this message if you would like to take a look.",
                 "Hallo,\n\ndanke, dass du dich für uns entschieden hast. Du kannst unsere neuen Produkte jetzt vor allen anderen sehen.\n\nAntworte einfach auf diese Nachricht.")
        return {"segment_name": seg + (t(f" · {len(rows)} müşteri", f" · {len(rows)} customers", f" · {len(rows)} Kunden") if rows else ""),
                "offer_hook": hook, "subject": t("Yeni ürünleri ilk sen gör", "See our new products first", "Sieh unsere neuen Produkte zuerst"),
                "sms_copy": t("Yeni ürünlerimize erken erişimin açıldı. İlk sen görmek ister misin?", "Early access to our new products is open for you. Want a first look?", "Dein früher Zugang zu neuen Produkten ist offen. Möchtest du zuerst schauen?"),
                "email_copy": body}

    if not fig or not fig.get("net_sales"):
        return None

    days, margin, profit = fig["window_days"], fig["margin_pct"], fig["net_profit"]
    span = t(f"Son {days} günde", f"In the last {days} days", f"In den letzten {days} Tagen")
    be, roas = fig.get("break_even_roas"), fig.get("ad_roas")
    f30 = fig.get("forecast_30d") or {}

    # (priority, signal, protection/action, effect, effort) from what the data shows
    found: List[tuple] = []
    for p in fig["low_stock"][:2]:
        gone = p["stock"] <= 0
        found.append((
            t(f"{p['title']} stokta kalmadı.", f"{p['title']} is out of stock.", f"{p['title']} ist ausverkauft.") if gone else
            t(f"{p['title']} yaklaşık {one(p['days_left'])} gün içinde tükeniyor ({p['stock']} adet kaldı).", f"{p['title']} runs out in about {one(p['days_left'])} days ({p['stock']} left).", f"{p['title']} ist in etwa {one(p['days_left'])} Tagen ausverkauft ({p['stock']} übrig)."),
            t(f"{p['title']} için {p['buy']} adet sipariş ver", f"Reorder {p['buy']} units of {p['title']}", f"{p['buy']} Stück {p['title']} nachbestellen") if p["buy"] > 0 else
            t(f"{p['title']} stokunu kontrol et; adet önermek için satış geçmişi az", f"Check the stock of {p['title']}; too few sales to suggest a quantity", f"Bestand von {p['title']} prüfen; für eine Menge fehlen Verkäufe"),
            t("Stok bitince satış da durur.", "Sales stop when stock runs out.", "Ohne Bestand kein Verkauf."), t("Düşük efor", "Low effort", "Wenig Aufwand")))
    if roas is not None and be is not None and float(roas) < be:
        found.insert(0, (
            t(f"Reklam ROAS'ı {num(roas, 2)}×, başabaş noktası {num(be, 2)}×.", f"Ad ROAS is {num(roas, 2)}×, break-even is {num(be, 2)}×.", f"Werbe-ROAS {num(roas, 2)}×, Break-even {num(be, 2)}×."),
            t("En zayıf kampanyanın bütçesini azalt", "Cut the budget of the weakest campaign", "Budget der schwächsten Kampagne senken"),
            t("Reklam şu anda getirdiğinden fazlasına mal oluyor.", "Ads currently cost more than they bring in.", "Werbung kostet derzeit mehr, als sie bringt."), t("Düşük efor", "Low effort", "Wenig Aufwand")))
    if fig["missing_costs"]:
        n = len(fig["missing_costs"])
        found.append((
            t(f"{n} ürünün maliyeti tahmini: {fig['missing_costs'][0]}.", f"{n} product costs are estimates: {fig['missing_costs'][0]}.", f"{n} Produktkosten sind geschätzt: {fig['missing_costs'][0]}."),
            t(f"{fig['missing_costs'][0]} için gerçek maliyeti gir", f"Enter the real cost of {fig['missing_costs'][0]}", f"Echte Kosten für {fig['missing_costs'][0]} eintragen"),
            t("Katkı kârı rakamı daha güvenilir olur.", "Makes the contribution profit figure more reliable.", "Macht den Deckungsbeitrag verlässlicher."), t("5 dakika", "5 minutes", "5 Minuten")))
    if fig["return_loss"] > 0:
        found.append((
            t(f"İadeler {money(fig['return_loss'])} kargo kaybı yarattı.", f"Returns cost {money(fig['return_loss'])} in shipping.", f"Retouren kosteten {money(fig['return_loss'])} Versand."),
            t("En çok iade edilen ürünün açıklamasını gözden geçir", "Review the page of the most returned product", "Seite des meistretournierten Produkts prüfen"),
            t("Yanlış beklentiden doğan iadeleri azaltır.", "Reduces returns caused by wrong expectations.", "Weniger Retouren durch falsche Erwartungen."), t("Orta efor", "Medium effort", "Mittlerer Aufwand")))
    if fig["repeat_rate_pct"] is not None:
        found.append((
            t(f"Müşterilerin {pct(fig['repeat_rate_pct'])} kadarı yeniden alışveriş yapıyor.", f"{pct(fig['repeat_rate_pct'])} of customers buy again.", f"{pct(fig['repeat_rate_pct'])} der Kunden kaufen erneut."),
            t("Tek sipariş veren müşterilere kısa bir teşekkür mesajı gönder", "Send one-time buyers a short thank-you message", "Einmalkäufern eine kurze Dankesnachricht senden"),
            t("İkinci sipariş, yeni müşteri bulmaktan ucuzdur.", "A second order costs less than a new customer.", "Eine zweite Bestellung kostet weniger als ein Neukunde."), t("Orta efor", "Medium effort", "Mittlerer Aufwand")))
    if fig["best_product"]:
        found.append((
            t(f"En çok kâr bırakan ürün {fig['best_product']}.", f"{fig['best_product']} earns the most profit.", f"{fig['best_product']} bringt den meisten Gewinn."),
            t(f"{fig['best_product']} ürününü mağazada öne çıkar", f"Feature {fig['best_product']} in the store", f"{fig['best_product']} im Shop hervorheben"),
            t("Aynı ziyaretçiden daha fazla kâr sağlar.", "More profit from the same visitors.", "Mehr Gewinn mit denselben Besuchern."), t("Düşük efor", "Low effort", "Wenig Aufwand")))
    signals, actions = [f[0] for f in found[:3]], [f[1] for f in found[:3]]
    before = ("", "", "") if fig["after_ads"] else (" (reklam öncesi)", " (before ads)", " (vor Werbung)")
    summary = t(f"{span} {money(fig['net_sales'])} net satış ve {money(profit)} katkı kârı{before[0]} var; marj {pct(margin)}.",
                f"{span} net sales were {money(fig['net_sales'])} and contribution profit {money(profit)}{before[1]}, a {pct(margin)} margin.",
                f"{span} betrug der Nettoumsatz {money(fig['net_sales'])} und der Deckungsbeitrag {money(profit)}{before[2]}, Marge {pct(margin)}.")

    if mode == "overview_brief":
        return {"title": actions[0] if actions else summary, "summary": summary + (" " + signals[0] if signals else ""), "priority": actions[0] if actions else ""}
    if mode == "action_plan":
        return {"focus_theme": signals[0] if signals else summary,
                "metric_target": t(f"Katkı marjı: {pct(margin)}", f"Contribution margin: {pct(margin)}", f"Deckungsbeitragsmarge: {pct(margin)}"),
                "tasks": [{"title": f[1], "impact": f[0] + " " + f[2], "effort": f[3]} for f in found[:3]]}
    if mode == "finance_audit":
        # Same scale as the "Kâr Sağlığı" ring in charts.js, so both screens show one score.
        return {"headline": summary, "score": max(0, min(98, round(57 + margin * 0.8))), "risks": signals[:2], "savings": [f"{f[1]}. {f[2]}" for f in found[:2]], "action": actions[0] if actions else ""}
    if mode == "cashflow_guard":
        room = fig["monthly_contribution"]
        return {"headline": t(f"Reklam öncesi ayda ortalama {money(room)} kalıyor.", f"On average {money(room)} a month is left before ads.", f"Vor Werbung bleiben im Schnitt {money(room)} pro Monat."),
                "health_label": t("Kârlı", "Profitable", "Profitabel") if profit > 0 else t("Zararda", "Losing money", "Verlust"),
                "break_even_note": t(f"Reklam harcaman ayda ortalama {money(fig['monthly_ad_spend'])}; bu tutar {money(room)} seviyesine çıkarsa kâr sıfırlanır.",
                                     f"You spend {money(fig['monthly_ad_spend'])} a month on ads on average; at {money(room)} profit would be zero.",
                                     f"Du gibst im Schnitt {money(fig['monthly_ad_spend'])} pro Monat für Werbung aus; bei {money(room)} wäre der Gewinn null."),
                "safe_ad_spend": t(f"Ayda en çok {money(max(0, room / 2))}", f"At most {money(max(0, room / 2))} a month", f"Höchstens {money(max(0, room / 2))} pro Monat"),
                "reserve_actions": actions}
    if mode == "forecast":
        if f30.get("projected_revenue"):
            head = t(f"Önümüzdeki 30 gün için tahmin: {money(f30['projected_revenue'])} ciro", f"Next 30 days: {money(f30['projected_revenue'])} revenue forecast", f"Prognose für 30 Tage: {money(f30['projected_revenue'])} Umsatz")
            kept = f30.get("projected_net_profit")
            span = f"{money(f30['revenue_low'])} – {money(f30['revenue_high'])}"
            note = t(f"Beklenen aralık {span}, yaklaşık {f30.get('projected_orders')} sipariş. " + (f"Katkı kârı yaklaşık {money(kept)}. " if kept is not None else "Katkı kârı bilinmiyor. ") + "Geçmiş satışlara dayanır, garanti değildir.",
                     f"Expected range {span}, about {f30.get('projected_orders')} orders. " + (f"Contribution profit about {money(kept)}. " if kept is not None else "Contribution profit is unknown. ") + "Based on past sales, not guaranteed.",
                     f"Erwartete Spanne {span}, etwa {f30.get('projected_orders')} Bestellungen. " + (f"Deckungsbeitrag etwa {money(kept)}. " if kept is not None else "Deckungsbeitrag unbekannt. ") + "Basiert auf bisherigen Verkäufen, keine Garantie.")
        else:
            head, note = t("Tahmin için henüz yeterli satış yok.", "Not enough sales for a forecast yet.", "Noch nicht genug Verkäufe für eine Prognose."), summary
        return {"headline": head, "projected_note": note, "levers": actions}
    if mode == "ad_roas_coach":
        total = sum(c["sales"] for c in fig["channels"]) or 1
        if roas is None:
            head = t("Bağlı reklam harcaması yok; başabaş noktan hazır.", "No ad spend is connected; your break-even is ready.", "Keine Werbeausgaben verbunden; dein Break-even steht fest.")
        elif be is not None and float(roas) >= be:
            head = t(f"Reklamların kârlı: ROAS {num(roas, 2)}×, başabaş {num(be, 2)}×.", f"Your ads are profitable: ROAS {num(roas, 2)}×, break-even {num(be, 2)}×.", f"Deine Werbung ist profitabel: ROAS {num(roas, 2)}×, Break-even {num(be, 2)}×.")
        else:
            head = found[0][0]
        return {"headline": head, "target_roas": f"{num(be, 2)}×+" if be else "",
                "split": [{"channel": c["name"], "share": pct(round(c["sales"] / total * 100)), "goal": t(f"Satış payı · katkı marjı {pct(c['margin_pct'] or 0)}", f"Share of sales · contribution margin {pct(c['margin_pct'] or 0)}", f"Umsatzanteil · Deckungsbeitragsmarge {pct(c['margin_pct'] or 0)}")} for c in fig["channels"][:3]],
                "creative_angles": [found[-1][1], t("Aynı ürünü iki farklı görselle dene, kazananı bir hafta sonra seç.", "Test the same product with two visuals and pick the winner after a week.", "Teste dasselbe Produkt mit zwei Motiven und wähle nach einer Woche.")]}
    if mode == "risk_radar":
        urgent = bool(fig["low_stock"]) or profit <= 0 or (roas is not None and be is not None and float(roas) < be)
        return {"risk_level": t("Yüksek", "High", "Hoch") if urgent else t("Düşük", "Low", "Niedrig"), "headline": signals[0] if signals else summary, "signals": signals, "protections": actions}
    if mode == "report_narrative":
        return {"headline": t(f"{days} günlük işletme özeti", f"{days}-day business summary", f"Zusammenfassung über {days} Tage"), "executive_summary": summary, "highlights": signals}
    return None
