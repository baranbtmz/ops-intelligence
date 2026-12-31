"""Tax planning estimates: one engine for the API, the daily brief and the tax screen.

Each country has one tariff per year in TARIFFS. A year without a published tariff is calculated with the latest
published one and says so (`tariff_status`). Estimates for cash planning, not a filing.

Official sources, read on 2026-12-30:
TR  GVK Genel Tebliği 332 (Resmî Gazete 31.12.2025), GVK mük. 20, KVK 32. The 2027 tariff is not published yet.
DE  § 32a EStG (from 2026), § 35 EStG, § 23 KStG, §§ 11 and 16 GewStG, §§ 3 and 4 SolzG, § 19 UStG.
    A 2027 reform bill (BT-Drs. 21/8235) is not enacted, so § 32a in its 2026 version stays the law.
UK  gov.uk: income tax, self-employed National Insurance and corporation tax rates 2026 to 2027.
US  Rev. Proc. 2025-32 (2026) and 2026-35 (2027); SSA wage base 184,500 (2026) and 192,300 (91 FR 2026-21796);
    IRS self-employment tax and Topic 560 (additional Medicare tax).
"""
from datetime import date, timedelta
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple

Brackets = Sequence[Tuple[Optional[float], float]]
_US_RATES = (.10, .12, .22, .24, .32, .35, .37)


def _us_brackets(*limits: float) -> Brackets:
    return tuple(zip((*limits, None), _US_RATES))


TARIFFS: Dict[str, Dict[int, Dict[str, Any]]] = {
    "TR": {2026: {
        "brackets": ((190_000, .15), (400_000, .20), (1_000_000, .27), (5_300_000, .35), (None, .40)),
        "young_founder_exemption": 400_000.0, "corporate_rate": .25,
    }},
    "DE": {2026: {
        "allowance": 12_348.0, "corporate_rate": .15, "soli_rate": .055, "soli_free": 20_350.0,
        "trade_rate": .035, "trade_allowance": 24_500.0, "vat_previous": 25_000.0, "vat_current": 100_000.0,
    }},
    "UK": {2026: {
        "brackets": ((37_700, .20), (125_140, .40), (None, .45)), "class4": ((12_570, .0), (50_270, .06), (None, .02)), "allowance": 12_570.0,
    }},
    "US": {
        2026: {
            "single": _us_brackets(12_400, 50_400, 105_700, 201_775, 256_225, 640_600), "deduction_single": 16_100.0,
            "joint": _us_brackets(24_800, 100_800, 211_400, 403_550, 512_450, 768_700), "deduction_joint": 32_200.0, "wage_base": 184_500.0,
        },
        2027: {
            "single": _us_brackets(12_800, 52_025, 109_125, 208_325, 264_550, 661_375), "deduction_single": 16_600.0,
            "joint": _us_brackets(25_600, 104_050, 218_250, 416_650, 529_100, 793_650), "deduction_joint": 33_200.0, "wage_base": 192_300.0,
        },
    },
}
# Set by law, not indexed each year.
US_ADDITIONAL_MEDICARE_FROM = {"single": 200_000.0, "joint": 250_000.0}
# The municipality sets the multiplier (§ 16 GewStG, at least 280%). 400% is an assumption until the merchant enters theirs.
DE_ASSUMED_MULTIPLIER = 400.0
DE_MIN_MULTIPLIER, DE_MAX_MULTIPLIER = 280.0, 900.0

BUSINESS_TYPES = ("sole", "ltd", "ecommerce_micro", "llc_single", "llc_multi", "c_corp", "s_corp")
_US_ONLY = ("llc_single", "llc_multi", "c_corp", "s_corp")
_CURRENCY = {"TR": "TRY", "DE": "EUR", "UK": "GBP", "US": "USD"}


def currency_of(country: str) -> str:
    return _CURRENCY[country]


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


def tax_year_for(country: str, today: Optional[date] = None) -> int:
    """The tax year running today. The UK year starts on 6 April."""
    today = today or date.today()
    return today.year - 1 if country == "UK" and today < date(today.year, 4, 6) else today.year


def tariff(country: str, year: int) -> Tuple[int, Dict[str, Any]]:
    """The tariff of that year, or the closest published one."""
    years = TARIFFS[country]
    known = [y for y in years if y <= year]
    used = max(known) if known else min(years)
    return used, years[used]


def _uk_corporation_tax(profit: float) -> float:
    if profit <= 50_000:
        return profit * .19
    return profit * .25 - max(0.0, 250_000 - profit) * 3 / 200


def _us_sole(net: float, t: Dict[str, Any], status: str) -> Tuple[float, List[Tuple[str, float]]]:
    base = net * .9235
    se_tax = min(base, t["wage_base"]) * .124 + base * .029 if base >= 400 else 0.0
    taxable = max(0.0, net - se_tax / 2 - t[f"deduction_{status}"])
    extra = max(0.0, base - US_ADDITIONAL_MEDICARE_FROM[status]) * .009
    return taxable, [("income_tax", progressive_tax(taxable, t[status])), ("self_employment_tax", se_tax), ("additional_medicare", extra)]


def german_income_tax(taxable: float) -> float:
    """§ 32a EStG in the version that applies from 2026, in whole euros."""
    x = float(int(taxable))
    if x <= 12_348:
        return 0.0
    if x <= 17_799:
        y = (x - 12_348) / 10_000
        return float(int((914.51 * y + 1_400) * y))
    if x <= 69_878:
        z = (x - 17_799) / 10_000
        return float(int((173.10 * z + 2_397) * z + 1_034.87))
    return float(int(.42 * x - 11_135.63 if x <= 277_825 else .45 * x - 19_470.38))


def _german_tax(net: float, company: bool, multiplier: float, t: Dict[str, Any]) -> List[Tuple[str, float]]:
    trade_income = max(0.0, net // 100 * 100 - (0.0 if company else t["trade_allowance"]))
    base_amount = trade_income * t["trade_rate"]
    trade_tax = base_amount * multiplier / 100
    if company:
        corporate = net * t["corporate_rate"]
        return [("corporate_tax", corporate), ("solidarity_surcharge", corporate * t["soli_rate"]), ("trade_tax", trade_tax)]
    income = german_income_tax(net)
    income -= min(income, trade_tax, base_amount * 4)  # § 35 EStG: trade tax is credited against income tax
    soli = min(income * t["soli_rate"], max(0.0, income - t["soli_free"]) * .119)
    return [("income_tax", income), ("solidarity_surcharge", soli), ("trade_tax", trade_tax)]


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
        "Genç girişimci istisnası üç yıl sürer ve şarta bağlıdır: işe başlarken 29 yaşını doldurmamış olmak, ilk kez mükellef olmak ve işin başında fiilen bulunmak gibi. KDV yükümlülüğünü kaldırmaz.",
        "The young entrepreneur exemption lasts three years and has conditions, such as being under 29 when you start, being registered for tax for the first time and running the business yourself. It does not remove VAT duties.",
        "Die Jungunternehmer-Befreiung gilt drei Jahre und ist an Bedingungen geknüpft, etwa unter 29 Jahre bei Beginn, erstmalige Steuerpflicht und eigene Geschäftsführung. Die USt-Pflicht bleibt.")],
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
        "Schedule C: standart indirim sonrası federal dilimler, %15,3 Self-Employment vergisi ve yüksek kazançta %0,9 ek Medicare hesaba katılır. Eyalet vergisi, QBI indirimi ve başka gelirler dahil değildir.",
        "Schedule C: federal brackets after the standard deduction, 15.3% self-employment tax and the 0.9% additional Medicare tax on high earnings. State tax, the QBI deduction and other income are not included.",
        "Schedule C: Bundestarif nach Standardabzug, 15,3 % Self-Employment Tax und 0,9 % Zusatz-Medicare bei hohem Gewinn. State Tax, QBI-Abzug und andere Einkünfte sind nicht enthalten."), (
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
    "Bu hesaplama {year} oranlarıyla nakit planlaması için yapılmış bir tahmindir. Beyan için mali müşavirinizin hesabı geçerlidir.",
    "This is a planning estimate at {year} rates. Your accountant's calculation counts for filings.",
    "Dies ist eine Planungsschätzung mit den Sätzen für {year}. Für Erklärungen gilt die Berechnung Ihrer Steuerberatung.",
)
_CARRIED_OVER = (
    "{want} vergi tarifesi henüz yayımlanmadı ya da OPS'a eklenmedi. Hesap {used} oranlarıyla yapıldı.",
    "The {want} tariff is not published yet or not yet in OPS. This estimate uses {used} rates.",
    "Der Tarif für {want} ist noch nicht veröffentlicht oder noch nicht in OPS. Die Schätzung nutzt die Sätze für {used}.",
)
_CONFIRM_YOUNG_FOUNDER = (
    "Genç girişimci istisnası hesaba katılmadı, çünkü şartları sağladığınızı henüz onaylamadınız. Onaylarsanız kazancın ilk {limit} TL'si istisna sayılır.",
    "The young entrepreneur exemption is not applied because you have not confirmed that you meet the conditions. Once confirmed, the first TRY {limit} of profit is exempt.",
    "Die Jungunternehmer-Befreiung ist nicht berücksichtigt, weil Sie die Voraussetzungen noch nicht bestätigt haben. Danach sind die ersten {limit} TRY Gewinn steuerfrei.",
)
_CURRENCY_MISMATCH = (
    "Kayıtlı tutarlar {have} cinsinden, seçili ülkenin vergisi ise {need} ile hesaplanır. Cironuzu ve giderinizi {need} olarak yeniden girin.",
    "Your saved amounts are in {have}, but tax for this country is calculated in {need}. Please enter sales and costs again in {need}.",
    "Ihre gespeicherten Beträge sind in {have}, die Steuer dieses Landes wird in {need} berechnet. Bitte Umsatz und Kosten in {need} neu eingeben.",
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


def _thousands(value: float, lang: str) -> str:
    text = f"{value:,.0f}"
    return text if lang == "en" else text.replace(",", ".")


def _german_notes(company: bool, vat_exempt: bool, multiplier: float, assumed: bool, t: Dict[str, Any], lang: str) -> List[str]:
    pct, free = f"{multiplier:.0f}", _thousands(t["trade_allowance"], lang)
    if company:
        notes = [(
            f"GmbH ve UG kârının tamamı üzerinden %15 kurumlar vergisi, bunun %5,5'i kadar dayanışma payı ve ticaret vergisi (Gewerbesteuer) öder. Şirketler için {free} euroluk ticaret vergisi istisnası yoktur.",
            f"A GmbH or UG pays 15% corporate tax on all profit, a 5.5% surcharge on that tax, and trade tax. The €{free} trade-tax allowance does not apply to companies.",
            f"GmbH und UG zahlen 15 % Körperschaftsteuer auf den gesamten Gewinn, darauf 5,5 % Solidaritätszuschlag, dazu Gewerbesteuer. Der Freibetrag von {free} € gilt nicht für Kapitalgesellschaften.")]
    else:
        notes = [(
            f"Gelir vergisi § 32a tarifesiyle, bekâr ve başka geliri olmayan biri için hesaplanır. Ticaret vergisi {free} euroyu aşan kazançtan alınır ve büyük bölümü gelir vergisinden düşülür (§ 35).",
            f"Income tax follows the § 32a tariff for a single person with no other income. Trade tax applies above €{free} of profit and is largely credited against income tax (§ 35).",
            f"Die Einkommensteuer folgt dem Tarif des § 32a für Alleinstehende ohne weitere Einkünfte. Gewerbesteuer fällt ab {free} € an und wird großteils angerechnet (§ 35).")]
    if assumed:
        notes.append((
            f"Ticaret vergisi çarpanını (Hebesatz) belediyeniz belirler. Siz girene kadar %{pct} varsayılır.",
            f"Your municipality sets the trade-tax multiplier (Hebesatz). {pct}% is assumed until you enter yours.",
            f"Den Hebesatz bestimmt Ihre Gemeinde. Bis zu Ihrer Eingabe werden {pct} % angenommen."))
    if vat_exempt:
        before, current = _thousands(t["vat_previous"], lang), _thousands(t["vat_current"], lang)
        notes.append((
            f"Kleinunternehmer (§ 19 UStG) yalnızca KDV istisnasıdır, gelir vergisini kaldırmaz. Geçen yılın cirosu {before} euroyu, bu yılınki {current} euroyu aşmamalıdır.",
            f"Kleinunternehmer status (§ 19 UStG) is a VAT exemption only; income tax still applies. Sales must not exceed €{before} last year and €{current} this year.",
            f"Die Kleinunternehmerregelung (§ 19 UStG) befreit nur von der Umsatzsteuer, nicht von der Einkommensteuer. Umsatzgrenzen: {before} € im Vorjahr, {current} € im laufenden Jahr."))
    return [_pick(lang, n) for n in (*notes, _DE_VAT_NOTE)]


def _guidance(country: str, btype: str, effective_pct: float, lang: str) -> List[str]:
    pct = f"{effective_pct:.0f}"
    notes = [_pick(lang, t) for t in _GUIDANCE[(country, btype if (country, btype) in _GUIDANCE else "sole")]]
    if country == "TR" and effective_pct > 0:
        notes.insert(0, _pick(lang, (
            f"Kârın yaklaşık yüzde {pct} kadarını vergi kasasına ayırmanız nakit sıkışmasını önler.",
            f"Setting aside about {pct}% of profit in your tax reserve avoids a cash squeeze.",
            f"Legen Sie rund {pct} % des Gewinns zurück, um Liquiditätsengpässe zu vermeiden.")))
    return notes


def _number(value: Any) -> float:
    try:
        return max(0.0, float(value or 0.0))
    except (TypeError, ValueError):
        return 0.0


def compute_tax_summary(profile: Dict[str, Any], lang: str = "tr", today: Optional[date] = None) -> Dict[str, Any]:
    country, btype = normalize_profile(profile)
    rev, exp, saved = (_number(profile.get(k)) for k in ("revenue_ytd", "expenses_ytd", "reserve_saved"))
    net = max(0.0, rev - exp)
    year = int(_number(profile.get("tax_year"))) or tax_year_for(country, today)
    used_year, t = tariff(country, year)
    confirmed = bool(profile.get("young_founder_confirmed"))
    status = "joint" if str(profile.get("filing_status") or "").lower() == "joint" else "single"
    entered = _number(profile.get("trade_tax_multiplier"))
    multiplier = min(DE_MAX_MULTIPLIER, max(DE_MIN_MULTIPLIER, entered)) if entered else DE_ASSUMED_MULTIPLIER
    limit, taxable, vat, notes = 0.0, net, None, []
    basis = "estimate"

    if country == "TR":
        if btype == "ltd":
            parts = [("corporate_tax", net * t["corporate_rate"])]
        else:
            if btype == "ecommerce_micro" and confirmed:
                limit = t["young_founder_exemption"]
            elif btype == "ecommerce_micro":
                notes.append(_pick(lang, _CONFIRM_YOUNG_FOUNDER).format(limit=_thousands(t["young_founder_exemption"], lang)))
            taxable = max(0.0, net - limit)
            parts = [("income_tax", progressive_tax(taxable, t["brackets"]))]
    elif country == "DE":
        company = btype == "ltd"
        limit = 0.0 if company else t["allowance"]
        taxable = max(0.0, net - limit)
        parts = _german_tax(net, company, multiplier, t)
        if btype == "ecommerce_micro":
            vat = {"limit": t["vat_current"], "previous_year_limit": t["vat_previous"], "sales": round(rev, 2), "remaining": round(max(0.0, t["vat_current"] - rev), 2)}
    elif country == "UK":
        if btype == "ltd":
            parts = [("corporate_tax", _uk_corporation_tax(net))]
        else:
            limit = max(0.0, t["allowance"] - max(0.0, net - 100_000) / 2)
            taxable = max(0.0, net - limit)
            parts = [("income_tax", progressive_tax(taxable, t["brackets"])), ("national_insurance", progressive_tax(net, t["class4"]))]
    elif btype in ("sole", "ecommerce_micro"):
        limit = t[f"deduction_{status}"]
        taxable, parts = _us_sole(net, t, status)
    elif btype == "c_corp":
        parts = [("corporate_tax", net * .21)]
    else:  # taxed at the owners, whose situation is not known here
        basis = "suggested_reserve"
        parts = [("suggested_reserve", net * {"s_corp": .21, "llc_multi": .22}.get(btype, .20))]

    currency = _CURRENCY[country]
    have = str(profile.get("currency") or currency).upper()
    mismatch = have != currency and (rev > 0 or exp > 0)
    due = None if mismatch else round(sum(v for _, v in parts), 2)
    effective_pct = None if mismatch else (round(due / net * 100, 1) if net > 0 else 0.0)
    if mismatch:
        notes.append(_pick(lang, _CURRENCY_MISMATCH).format(have=have, need=currency))
        reserve_status = "currency_mismatch"
    else:
        reserve_status = "no_tax_due" if due <= 0 else ("funded" if saved >= due else ("partial" if saved > 0 else "empty"))
    if used_year != year:
        notes.append(_pick(lang, _CARRIED_OVER).format(want=year, used=used_year))
    if country == "DE":
        notes += _german_notes(btype == "ltd", btype == "ecommerce_micro", multiplier, not entered, t, lang)
    else:
        notes += _guidance(country, btype, effective_pct or 0.0, lang)
    return {
        "profile": {
            "country": country,
            "business_type": btype,
            "revenue_ytd": round(rev, 2),
            "expenses_ytd": round(exp, 2),
            "reserve_saved": round(saved, 2),
            "currency": have if mismatch else currency,
            "young_founder_confirmed": confirmed,
            "filing_status": status,
            "trade_tax_multiplier": multiplier if entered else None,
        },
        "calculations": {
            "tax_year": year,
            "tariff_year": used_year,
            "tariff_status": "official" if used_year == year else "carried_over",
            "basis": basis,
            "breakdown": [] if mismatch else [{"key": k, "amount": round(v, 2)} for k, v in parts],
            "assumed_trade_tax_multiplier": multiplier if country == "DE" and not entered else None,
            "vat_threshold": vat,
            "net_profit": round(net, 2),
            "exemption_limit": limit,
            "remaining_until_taxable": round(max(0.0, limit - net), 2),
            "taxable_profit": round(taxable, 2),
            "effective_rate_pct": effective_pct,
            "estimated_tax_due": due,
            "reserve_gap": None if mismatch else round(max(0.0, due - saved), 2),
            "reserve_progress_pct": round(min(100.0, saved / due * 100), 1) if due else None,
            "reserve_progress_status": reserve_status,
        },
        "upcoming_dates": upcoming_tax_dates(country, btype, lang, today),
        "guidance_notes": notes,
        "disclaimer": _pick(lang, _DISCLAIMER).format(year=used_year),
    }


MIN_SCENARIO_DAYS = 30  # fewer days say nothing about a year, and fewer days left leave nothing to plan
# Costs from abroad are assumed to be in the currency most suppliers of that country's shops bill in.
_SUPPLIER_CURRENCY = {"TR": "USD", "DE": "USD", "UK": "USD", "US": "EUR"}


def _year_bounds(country: str, year: int) -> Tuple[date, date]:
    return (date(year, 4, 6), date(year + 1, 4, 5)) if country == "UK" else (date(year, 1, 1), date(year, 12, 31))


def _pct(value: Any, low: float, high: float) -> float:
    try:
        number = float(value or 0.0)
    except (TypeError, ValueError):
        return 0.0
    return min(high, max(low, number)) if number == number else 0.0


def compute_tax_scenarios(profile: Dict[str, Any], changes: Dict[str, Any], today: Optional[date] = None, rate: Optional[Callable[[str, str, date], Optional[float]]] = None) -> Dict[str, Any]:
    """The reserve a year would need under the reader's own assumptions.

    The entered figures are fact, everything after them is assumption: the days left run at the pace so far, changed by
    the given percentages. A year that is over, or nearly, is taken as the pattern for the next one."""
    today = today or date.today()
    country, _ = normalize_profile(profile)
    currency = currency_of(country)
    year = int(_number(profile.get("tax_year"))) or tax_year_for(country, today)
    first, last = _year_bounds(country, year)
    sales, costs = _number(profile.get("revenue_ytd")), _number(profile.get("expenses_ytd"))
    given = {
        "sales_change_pct": _pct(changes.get("sales_change_pct"), -90, 300), "cost_change_pct": _pct(changes.get("cost_change_pct"), -50, 300),
        "fx_change_pct": _pct(changes.get("fx_change_pct"), -50, 300), "foreign_cost_share_pct": _pct(changes.get("foreign_cost_share_pct"), 0, 100),
    }
    out: Dict[str, Any] = {"available": False, "currency": currency, "tax_year": year, "changes": given}
    if sales <= 0 and costs <= 0:
        return {**out, "reason": "no_figures"}
    days, elapsed = (last - first).days + 1, (min(today, last) - first).days + 1
    if elapsed < MIN_SCENARIO_DAYS:
        return {**out, "reason": "too_early", "from": (first + timedelta(days=MIN_SCENARIO_DAYS - 1)).isoformat()}
    left = days - elapsed
    whole_year = left < MIN_SCENARIO_DAYS
    # Nothing of the next year has happened, so none of it is fact.
    fact_sales, fact_costs, factor = (0.0, 0.0, days / elapsed) if whole_year else (sales, costs, left / elapsed)
    target = year + 1 if whole_year else year
    volume = 1 + given["sales_change_pct"] / 100  # costs move with what is sold
    price = (1 + given["cost_change_pct"] / 100) * (1 + given["foreign_cost_share_pct"] / 100 * given["fx_change_pct"] / 100)

    # Money set aside for one year is owed for that year; it cannot cover the next one as well.
    def case(key: str, s: float, c: float, for_year: int) -> Dict[str, Any]:
        calc = compute_tax_summary({**profile, "currency": None, "revenue_ytd": s, "expenses_ytd": c, "tax_year": for_year,
                                    "reserve_saved": profile.get("reserve_saved") if for_year == year else 0}, "en", today)["calculations"]
        return {"key": key, "sales": round(s, 2), "costs": round(c, 2), "profit": round(s - c, 2), "tax": calc["estimated_tax_due"], "reserve_gap": calc["reserve_gap"],
                "tariff_year": calc["tariff_year"], "tariff_status": calc["tariff_status"], "basis": calc["basis"]}

    pair = _SUPPLIER_CURRENCY[country]
    now, before = (rate(pair, currency, today), rate(pair, currency, today - timedelta(days=365))) if rate else (None, None)
    return {
        **out, "available": True, "mode": "next_year" if whole_year else "year_end", "target_year": target, "days_elapsed": elapsed, "days_left": 0 if whole_year else left,
        "cases": [
            case("entered", sales, costs, year),
            case("same_pace", fact_sales + sales * factor, fact_costs + costs * factor, target),
            case("changed", fact_sales + sales * factor * volume, fact_costs + costs * factor * volume * price, target),
        ],
        "fx": {"pair": f"{pair}/{currency}", "rate": round(now, 4), "change_12m_pct": round((now / before - 1) * 100, 1), "source": "ECB"} if now and before else None,
    }
