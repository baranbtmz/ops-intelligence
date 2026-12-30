"""Tax planning estimates: one engine for the API, the daily brief and the tax screen.

Income tax is progressive: each slice of profit is taxed at its own rate. The figures are those of TAX_YEAR and
must be reviewed when a new year's tariff is published. Estimates for cash planning, not a filing.

Sources: TR GVK 332 Seri No. Tebliğ (31.12.2025) and GVK mük. 20; US Rev. Proc. 2025-32 and SSA wage base;
UK Budget 2025 Annex A (2026/27); DE § 11 GewStG, § 19 UStG.
"""
from datetime import date
from typing import Any, Dict, List, Optional, Sequence, Tuple

TAX_YEAR = 2026
Brackets = Sequence[Tuple[Optional[float], float]]

TR_BRACKETS: Brackets = ((190_000, .15), (400_000, .20), (1_000_000, .27), (5_300_000, .35), (None, .40))
TR_YOUNG_FOUNDER_EXEMPTION = 400_000.0
US_BRACKETS: Brackets = ((12_400, .10), (50_400, .12), (105_700, .22), (201_775, .24), (256_225, .32), (640_600, .35), (None, .37))
US_STANDARD_DEDUCTION = 16_100.0
US_SOCIAL_SECURITY_BASE = 184_500.0
UK_BRACKETS: Brackets = ((37_700, .20), (125_140, .40), (None, .45))
UK_CLASS4: Brackets = ((12_570, .0), (50_270, .06), (None, .02))
UK_ALLOWANCE = 12_570.0

BUSINESS_TYPES = ("sole", "ltd", "ecommerce_micro", "llc_single", "llc_multi", "c_corp", "s_corp")
_US_ONLY = ("llc_single", "llc_multi", "c_corp", "s_corp")
_CURRENCY = {"TR": "TRY", "DE": "EUR", "UK": "GBP", "US": "USD"}


def _pick(lang: str, texts: Tuple[str, str, str]) -> str:
    return texts[{"tr": 0, "de": 2}.get((lang or "").lower()[:2], 1)]


def progressive_tax(amount: float, brackets: Brackets) -> float:
    tax, lower = 0.0, 0.0
    for upper, rate in brackets:
        if amount <= lower:
            break
        top = amount if upper is None else min(amount, upper)
        tax += (top - lower) * rate
        lower = upper if upper is not None else amount
    return tax


def _uk_corporation_tax(profit: float) -> float:
    if profit <= 50_000:
        return profit * .19
    return profit * .25 - max(0.0, 250_000 - profit) * 3 / 200


def _us_sole(net: float) -> Tuple[float, float]:
    base = net * .9235
    se_tax = min(base, US_SOCIAL_SECURITY_BASE) * .124 + base * .029 if base >= 400 else 0.0
    taxable = max(0.0, net - se_tax / 2 - US_STANDARD_DEDUCTION)
    return taxable, progressive_tax(taxable, US_BRACKETS) + se_tax


def normalize_profile(profile: Dict[str, Any]) -> Tuple[str, str]:
    country = str(profile.get("country") or "TR").upper()
    country = country if country in _CURRENCY else "TR"
    btype = str(profile.get("business_type") or "sole").lower()
    btype = btype if btype in BUSINESS_TYPES else "sole"
    if country == "US" and btype == "ltd":
        btype = "llc_single"
    elif country != "US" and btype in _US_ONLY:
        btype = "ltd"
    return country, btype


_LEDGER_NOTE = (
    "Reklam faturalarınızı (Meta/Google) ve kargo/tedarikçi giderlerinizi düzenli deftere işleyerek vergi matrahını düşürün.",
    "Record ad invoices (Meta/Google), shipping and supplier costs regularly so that deductible expenses lower your tax base.",
    "Erfassen Sie Werberechnungen (Meta/Google), Versand- und Lieferantenkosten laufend, damit sie die Bemessungsgrundlage senken.",
)
_GUIDANCE: Dict[Tuple[str, str], List[Tuple[str, str, str]]] = {
    ("TR", "ecommerce_micro"): [_LEDGER_NOTE, (
        "Genç Girişimci istisnası: 2026'da kazancın 400.000 TL'ye kadarı istisna, aşan kısım tarifeye göre vergilenir. Şartlarını ve KDV yükümlülüğünü müşavirinizle doğrulayın.",
        "Young Entrepreneur exemption: in 2026 the first TRY 400,000 of profit is exempt and the rest is taxed by bracket. Check eligibility and VAT duties with your accountant.",
        "Jungunternehmer-Befreiung: 2026 sind die ersten 400.000 TRY Gewinn steuerfrei, der Rest wird nach Tarif besteuert. Voraussetzungen und USt mit dem Steuerberater prüfen.")],
    ("TR", "ltd"): [_LEDGER_NOTE, (
        "Limited/A.Ş. şirketlerde %25 Kurumlar Vergisi + aylık KDV (%20) mahsuplaşması uygulanır.",
        "Limited and joint-stock companies pay 25% corporate tax, plus monthly VAT (20%) after input VAT.",
        "Kapitalgesellschaften zahlen 25 % Körperschaftsteuer, dazu monatlich USt (20 %) nach Vorsteuerabzug.")],
    ("TR", "sole"): [_LEDGER_NOTE, (
        "Şahıs işletmesinde artan oranlı gelir vergisi (dilimler: %15-%40) + aylık KDV ve 3 aylık geçici vergi geçerlidir.",
        "Sole traders pay progressive income tax (15% to 40% by bracket), monthly VAT and quarterly advance tax.",
        "Einzelunternehmen zahlen progressive Einkommensteuer (15 % bis 40 %), monatlich USt und vierteljährliche Vorauszahlungen.")],
    ("UK", "ltd"): [(
        "UK Limited: £50.000 kâra kadar %19, £250.000 üzerinde %25 Corporation Tax; arada marjinal indirim uygulanır.",
        "UK Ltd: Corporation Tax is 19% up to £50,000 profit and 25% above £250,000, with marginal relief in between.",
        "UK Ltd: 19 % Corporation Tax bis £50.000 Gewinn, 25 % über £250.000, dazwischen Marginal Relief."), (
        "£90.000 ciro eşiği geçildiğinde UK VAT kaydı zorunludur; Companies House ve CT600 tarihlerini izleyin.",
        "VAT registration is mandatory above £90,000 turnover; track Companies House and CT600 dates.",
        "Ab £90.000 Umsatz ist die VAT-Registrierung Pflicht; Companies-House- und CT600-Fristen beachten.")],
    ("UK", "sole"): [(
        "£12.570 Personal Allowance üzerindeki kazanca Income Tax (%20/%40/%45) ve Class 4 NIC (%6/%2) uygulanır.",
        "Profit above the £12,570 Personal Allowance is subject to Income Tax (20/40/45%) and Class 4 NIC (6/2%).",
        "Gewinn über dem Personal Allowance von £12.570 unterliegt Income Tax (20/40/45 %) und Class 4 NIC (6/2 %)."), (
        "31 Ocak ve 31 Temmuz Payment on Account tarihleri için düzenli nakit rezervi ayırın.",
        "Set cash aside for the 31 January and 31 July payments on account.",
        "Legen Sie Liquidität für die Vorauszahlungen am 31. Januar und 31. Juli zurück.")],
    ("US", "c_corp"): [(
        "US C-Corporation: net kurum kârı üzerinden sabit %21 federal kurumlar vergisi (Form 1120) uygulanır.",
        "US C-Corporation: a flat 21% federal corporate tax applies to net profit (Form 1120).",
        "US C-Corporation: 21 % Bundes-Körperschaftsteuer auf den Nettogewinn (Form 1120)."), (
        "Eyalet Franchise Tax (ör. Delaware) ve kâr dağıtımı stopajlarını CPA ile planlayın.",
        "Plan state franchise tax (e.g. Delaware) and dividend withholding with your CPA.",
        "Planen Sie State Franchise Tax (z. B. Delaware) und Quellensteuer auf Dividenden mit Ihrem CPA.")],
    ("US", "llc_single"): [(
        "Tek ortaklı LLC: yabancı ortaklıysa 15 Nisan'da Form 5472 + Pro-Forma 1120 beyanı zorunludur (gecikmede $25.000 ceza riski).",
        "Single-member LLC: if foreign-owned, Form 5472 with a pro-forma 1120 is due on 15 April ($25,000 penalty risk if missed).",
        "Single-Member LLC: bei ausländischem Inhaber sind Form 5472 und Pro-Forma 1120 bis 15. April fällig (sonst droht eine Strafe von $25.000)."), (
        "Kazanç ortağın ikamet ettiği ülkede vergilendirilebilir. Buradaki %20 bir vergi oranı değil, önerilen nakit rezervidir.",
        "Profit may be taxed where the owner lives. The 20% used here is a suggested cash reserve, not a tax rate.",
        "Der Gewinn kann im Wohnsitzland des Inhabers besteuert werden. Die 20 % sind eine empfohlene Rücklage, kein Steuersatz."), (
        "Eyalet Annual Report ve Sales Tax nexus eşiklerini (çoğu eyalette $100.000 satış) izleyin.",
        "Track the state annual report and sales tax nexus thresholds ($100,000 of sales in most states).",
        "Beachten Sie State Annual Report und Sales-Tax-Nexus-Schwellen (meist $100.000 Umsatz).")],
    ("US", "llc_multi"): [(
        "Çok ortaklı LLC: 15 Mart'ta Form 1065 ve ortaklara Schedule K-1; ABD bağlantılı gelirde Form 8804/8805 stopajını kontrol edin.",
        "Multi-member LLC: Form 1065 and Schedule K-1 are due 15 March; check Form 8804/8805 withholding on US-connected income.",
        "Multi-Member LLC: Form 1065 und Schedule K-1 bis 15. März; Form 8804/8805 bei US-Einkünften prüfen."), (
        "%22 önerilen nakit rezervidir; gerçek oran ortakların durumuna bağlıdır.",
        "22% is a suggested cash reserve; the real rate depends on each partner.",
        "22 % sind eine empfohlene Rücklage; der echte Satz hängt von den Gesellschaftern ab.")],
    ("US", "s_corp"): [(
        "S-Corporation (Form 1120-S, 15 Mart): makul maaş ve kâr dağıtımı dengesi CPA ile belirlenir.",
        "S-Corporation (Form 1120-S, 15 March): agree reasonable salary versus distributions with your CPA.",
        "S-Corporation (Form 1120-S, 15. März): angemessenes Gehalt und Ausschüttungen mit dem CPA abstimmen."), (
        "%21 önerilen nakit rezervidir; gerçek oran ortağın gelir dilimine bağlıdır.",
        "21% is a suggested cash reserve; the real rate depends on the owner's bracket.",
        "21 % sind eine empfohlene Rücklage; der echte Satz hängt von der Steuerstufe des Inhabers ab.")],
    ("US", "sole"): [(
        "Schedule C: $16.100 standart indirim sonrası federal dilimler ve %15,3 Self-Employment vergisi hesaba katılır; eyalet vergisi dahil değildir.",
        "Schedule C: federal brackets after the $16,100 standard deduction plus 15.3% self-employment tax. State tax is not included.",
        "Schedule C: Bundestarif nach $16.100 Standardabzug plus 15,3 % Self-Employment Tax. State Tax ist nicht enthalten."), (
        "IRS üç aylık tahmini ödeme tarihleri (15 Ocak, Nisan, Haziran, Eylül) için her tahsilattan pay ayırın.",
        "Set a share of every payment aside for the IRS quarterly dates (15 January, April, June, September).",
        "Legen Sie von jeder Einnahme einen Teil für die IRS-Termine zurück (15. Januar, April, Juni, September).")],
}
_DE_VAT_NOTE = (
    "Meta/Google reklam faturalarında Reverse-Charge (USt-IdNr.) ve Vorsteuer indirimini muhasebecinizle doğrulayın.",
    "Check reverse charge (VAT ID) and input VAT on Meta/Google ad invoices with your accountant.",
    "Prüfen Sie Reverse-Charge (USt-IdNr.) und Vorsteuerabzug bei Meta-/Google-Rechnungen mit Ihrem Steuerberater.",
)
_DISCLAIMER = (
    f"Bu hesaplamalar {TAX_YEAR} oranlarıyla nakit planlama ve vergi kasası birikimi amaçlı tahmini rehberdir; resmi beyan için Mali Müşavir / Muhasebeci / CPA onayı esas alınmalıdır.",
    f"These figures use {TAX_YEAR} rates and are planning estimates for your tax reserve; confirm filings with a certified accountant / CPA.",
    f"Diese Werte beruhen auf den Sätzen für {TAX_YEAR} und dienen der Rücklagenplanung; maßgeblich ist die Prüfung durch Ihren Steuerberater.",
)

_KINDS = {
    "monthly": ("Aylık", "Monthly", "Monatlich"),
    "quarterly": ("Üç Aylık", "Quarterly", "Vierteljährlich"),
    "monthly_or_quarterly": ("Aylık / Üç Aylık", "Monthly / quarterly", "Monatlich / vierteljährlich"),
    "advance": ("Üç Aylık Peşin", "Quarterly advance", "Vierteljährliche Vorauszahlung"),
    "yearly": ("Yıllık", "Yearly", "Jährlich"),
    "half_year": ("Yılda iki kez", "Twice a year", "Halbjährlich"),
    "state": ("Eyalet, yıllık", "State, yearly", "Bundesstaat, jährlich"),
    "conditional": ("Yalnızca ABD mukimi veya ECI varsa", "Only for US residents or US-connected income", "Nur bei US-Ansässigkeit oder US-Einkünften"),
}
_Q_IRS = [(1, 15), (4, 15), (6, 15), (9, 15)]
_Q_VAT_UK = [(2, 7), (5, 7), (8, 7), (11, 7)]


def _same(text: str) -> Tuple[str, str, str]:
    return (text, text, text)


def upcoming_tax_dates(country: str, business_type: str = "sole", lang: str = "tr", today: Optional[date] = None) -> List[Dict[str, Any]]:
    country, btype = normalize_profile({"country": country, "business_type": business_type})
    today = today or date.today()
    entries: List[Tuple[Any, Tuple[str, str, str], str]]
    if country == "DE":
        entries = [
            (10, _same("Umsatzsteuer-Voranmeldung (USt)"), "monthly_or_quarterly"),
            ([(3, 10), (6, 10), (9, 10), (12, 10)], _same("Einkommensteuer / Körperschaftsteuer"), "advance"),
            ([(7, 31)], ("Yıllık vergi beyanı (ESt / KSt)", "Annual tax return (ESt / KSt)", "Jahressteuererklärung (ESt / KSt)"), "yearly"),
        ]
    elif country == "UK":
        entries = [(_Q_VAT_UK, _same("HMRC VAT Return"), "quarterly")] + ([
            ([(10, 1)], _same("Corporation Tax Payment (9 months + 1 day after year end)"), "yearly"),
            ([(12, 31)], _same("Companies House Confirmation & CT600 Filing"), "yearly"),
        ] if btype == "ltd" else [([(1, 31), (7, 31)], _same("HMRC Self Assessment / Payment on Account"), "half_year")])
    elif country == "US":
        entries = {
            "llc_single": [
                ([(4, 15)], _same("IRS Form 5472 + Pro-Forma 1120 (foreign-owned LLC)"), "yearly"),
                ([(6, 1)], _same("State Annual Report & Registered Agent Renewal"), "state"),
                (_Q_IRS, _same("IRS 1040-ES Estimated Tax"), "conditional"),
            ],
            "llc_multi": [
                ([(3, 15)], _same("IRS Form 1065 & Schedule K-1"), "yearly"),
                (_Q_IRS, _same("IRS Quarterly Estimated Tax"), "quarterly"),
                ([(6, 1)], _same("State Annual Report & Franchise Fee"), "state"),
            ],
            "s_corp": [
                ([(3, 15)], _same("IRS Form 1120-S & Schedule K-1"), "yearly"),
                (_Q_IRS, _same("IRS Quarterly Estimated Tax"), "quarterly"),
                ([(6, 1)], _same("State Annual Report & Franchise Fee"), "state"),
            ],
            "c_corp": [
                ([(4, 15)], _same("IRS Form 1120 Corporate Income Tax Return"), "yearly"),
                ([(4, 15), (6, 15), (9, 15), (12, 15)], _same("IRS Corporate Quarterly Estimated Tax"), "quarterly"),
                ([(3, 1)], _same("State Franchise Tax & Annual Report"), "state"),
            ],
        }.get(btype, [
            (_Q_IRS, _same("IRS Quarterly Estimated Tax (1040-ES)"), "quarterly"),
            ([(4, 15)], _same("Annual Federal Tax Filing (Form 1040, Schedule C)"), "yearly"),
        ])
    else:
        entries = [
            (26, ("Muhtasar ve Prim Hizmet Beyannamesi (Stopaj)", "Withholding & payroll return (Muhtasar)", "Lohn- und Quellensteueranmeldung (Muhtasar)"), "monthly"),
            (28, ("KDV Beyannamesi & Ödemesi", "VAT return & payment (KDV)", "USt-Erklärung & Zahlung (KDV)"), "monthly"),
            ([(2, 17), (5, 17), (8, 17), (11, 17)], ("Geçici Vergi Beyannamesi & Ödemesi", "Advance tax return & payment (Geçici Vergi)", "Steuervorauszahlung (Geçici Vergi)"), "quarterly"),
            ([(4, 30)], ("Yıllık Kurumlar Vergisi Beyanı", "Annual corporate tax return", "Jährliche Körperschaftsteuererklärung"), "yearly") if btype == "ltd"
            else ([(3, 31)], ("Yıllık Gelir Vergisi Beyanı", "Annual income tax return", "Jährliche Einkommensteuererklärung"), "yearly"),
        ]
    out = []
    for when, title, kind in entries:
        pairs = [(m, when) for m in range(1, 13)] if isinstance(when, int) else when
        due = min(d for y in (today.year, today.year + 1) for d in (date(y, m, dd) for m, dd in pairs) if d >= today)
        out.append({"title": _pick(lang, title), "kind": _pick(lang, _KINDS[kind]), "due_date": due.isoformat(), "days_left": (due - today).days})
    return sorted(out, key=lambda x: x["days_left"])


def _guidance(country: str, btype: str, limit: float, effective_pct: float, lang: str) -> List[str]:
    pct = f"{effective_pct:.0f}"
    if country == "DE":
        threshold = f"{limit:,.0f}" if lang == "en" else f"{limit:,.0f}".replace(",", ".")
        return [_pick(lang, (
            f"€{threshold} referans eşiği (Kleinunternehmer / Gewerbesteuer) izleniyor; oran sabit bir planlama varsayımıdır.",
            f"Tracking the €{threshold} reference threshold (Kleinunternehmer / trade tax); the rate is a flat planning assumption.",
            f"Referenzschwelle €{threshold} (Kleinunternehmer / Gewerbesteuer); der Satz ist eine pauschale Planungsannahme.")), _pick(lang, _DE_VAT_NOTE)]
    notes = [_pick(lang, t) for t in _GUIDANCE[(country, btype if (country, btype) in _GUIDANCE else "sole")]]
    if country == "TR" and effective_pct > 0:
        notes.insert(0, _pick(lang, (
            f"Net kârın yaklaşık yüzde {pct} kadarını vergi kasasına ayırmanız nakit sıkışmasını önler.",
            f"Setting aside about {pct}% of net profit in your tax reserve avoids a cash squeeze.",
            f"Legen Sie rund {pct} % des Nettogewinns zurück, um Liquiditätsengpässe zu vermeiden.")))
    return notes


def compute_tax_summary(profile: Dict[str, Any], lang: str = "tr") -> Dict[str, Any]:
    country, btype = normalize_profile(profile)
    rev, exp, saved = (max(0.0, float(profile.get(k) or 0.0)) for k in ("revenue_ytd", "expenses_ytd", "reserve_saved"))
    net = max(0.0, rev - exp)
    limit = 0.0
    taxable = net

    if country == "TR":
        if btype == "ltd":
            tax = net * .25
        else:
            limit = TR_YOUNG_FOUNDER_EXEMPTION if btype == "ecommerce_micro" else 0.0
            taxable = max(0.0, net - limit)
            tax = progressive_tax(taxable, TR_BRACKETS)
    elif country == "DE":
        limit = 25_000.0 if btype == "ecommerce_micro" else 24_500.0
        taxable = max(0.0, (rev if btype == "ecommerce_micro" else net) - limit)
        tax = taxable * {"ecommerce_micro": .19, "ltd": .30}.get(btype, .24)
    elif country == "UK":
        if btype == "ltd":
            tax = _uk_corporation_tax(net)
        else:
            limit = max(0.0, UK_ALLOWANCE - max(0.0, net - 100_000) / 2)
            taxable = max(0.0, net - limit)
            tax = progressive_tax(taxable, UK_BRACKETS) + progressive_tax(net, UK_CLASS4)
    elif btype == "sole" or btype == "ecommerce_micro":
        limit = US_STANDARD_DEDUCTION
        taxable, tax = _us_sole(net)
    else:
        tax = net * {"c_corp": .21, "s_corp": .21, "llc_multi": .22}.get(btype, .20)

    due = round(tax, 2)
    gap = round(max(0.0, due - saved), 2)
    effective_pct = round(due / net * 100, 1) if net > 0 else 0.0
    measured = rev if (country == "DE" and btype == "ecommerce_micro") else net
    return {
        "profile": {
            "country": country,
            "business_type": btype,
            "revenue_ytd": round(rev, 2),
            "expenses_ytd": round(exp, 2),
            "reserve_saved": round(saved, 2),
            "currency": str(profile.get("currency") or _CURRENCY[country]).upper(),
        },
        "calculations": {
            "tax_year": TAX_YEAR,
            "net_profit": round(net, 2),
            "exemption_limit": limit,
            "remaining_until_taxable": round(max(0.0, limit - measured), 2),
            "taxable_profit": round(taxable, 2),
            "effective_rate_pct": effective_pct,
            "estimated_tax_due": due,
            "reserve_gap": gap,
            "reserve_progress_pct": round(min(100.0, saved / due * 100), 1) if due > 0 else None,
            "reserve_progress_status": "no_tax_due" if due <= 0 else ("funded" if saved >= due else ("partial" if saved > 0 else "empty")),
        },
        "upcoming_dates": upcoming_tax_dates(country, btype, lang),
        "guidance_notes": _guidance(country, btype, limit, effective_pct, lang),
        "disclaimer": _pick(lang, _DISCLAIMER),
    }
