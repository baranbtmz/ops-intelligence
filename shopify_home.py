"""The two pages Shopify Admin shows inside its own frame: the short opening screen and the OPS home.

main.py decides who may see them and with which data; this file only turns that into HTML. The look, the 3D building
and the mind map are the product's own files (ops-design.css, ops-design.js, visual-3d.js), served from here so that the
page and its drawings always come from the same release.
"""
import hashlib
import json
import os
from html import escape

_ROOT = os.path.dirname(os.path.abspath(__file__))
ASSETS = {
    "design-system.css": "text/css", "ops-design.css": "text/css", "shopify-home.css": "text/css",
    "ops-design.js": "text/javascript", "visual-3d.js": "text/javascript", "shopify-home.js": "text/javascript",
    "ops-logo-dark.png": "image/png",
}


def asset_path(name: str) -> str:
    return os.path.join(_ROOT, name)


def _version(name: str) -> str:
    with open(asset_path(name), "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:12]


VERSIONS = {name: _version(name) for name in ASSETS}


def asset_url(name: str) -> str:
    return f"/shopify/app/static/{name}?v={VERSIONS[name]}"


def pick_lang(raw: str) -> str:
    raw = str(raw or "").lower()
    return "tr" if raw.startswith("tr") else ("de" if raw.startswith("de") else "en")


# key: (Turkish, English, German)
TEXTS = {
    "openFullBtn": ("Tam çalışma alanını aç", "Open full workspace", "Arbeitsbereich öffnen"),
    "quickCheckBtn": ("Hızlı mağaza kontrolü", "Quick store check", "Schneller Shop-Check"),
    "language": ("Dil", "Language", "Sprache"),
    "heroTitle": ("Mağazanda bugün.", "Your store today.", "Ihr Shop heute."),
    "heroLoading": ("Mağaza verilerin hazırlanıyor.", "Getting your store figures ready.", "Ihre Shopdaten werden vorbereitet."),
    "heroLive": ("Satıştan geriye ne kaldığını, nereye gittiğini ve sıradaki işini burada görürsün.", "See what is left from your sales, where the rest goes and what to do next.", "Sehen Sie, was vom Umsatz bleibt, wohin der Rest geht und was als Nächstes ansteht."),
    "heroEmpty": ("Mağazanda henüz sipariş yok. İlk siparişle birlikte binanın ışıkları yanmaya başlar.", "Your store has no orders yet. The first order starts lighting up the building.", "Ihr Shop hat noch keine Bestellungen. Mit der ersten Bestellung gehen die Lichter an."),
    "heroError": ("Mağaza verileri şu an alınamadı. Ekranda eksik olan rakamlar sıfır değil, bilinmiyor.", "Store figures could not be read right now. Missing figures are unknown, not zero.", "Die Shopdaten sind gerade nicht abrufbar. Fehlende Werte sind unbekannt, nicht null."),
    "retry": ("Yeniden dene", "Try again", "Erneut versuchen"),
    "seeSample": ("Örnek mağazayı gez", "Explore a sample store", "Beispielshop ansehen"),
    "nextHead": ("Sıradaki adımlar", "What to do next", "Nächste Schritte"),
    "nextEmpty": ("Veri geldikçe önerilen adımlar burada görünür.", "Suggested steps appear here once there is data.", "Empfohlene Schritte erscheinen hier, sobald Daten vorliegen."),
    "allActions": ("Aksiyon merkezini aç", "Open Action Center", "Aktionszentrum öffnen"),
    "kRevenue": ("Satış", "Sales", "Umsatz"),
    "kProfit": ("Katkı kârı", "Contribution profit", "Deckungsbeitrag"),
    "kMargin": ("Kâr marjı", "Profit margin", "Marge"),
    "kOrders": ("Sipariş", "Orders", "Bestellungen"),
    "vsPrevious": ("önceki döneme göre", "vs previous period", "ggü. Vorperiode"),
    "points": ("puan", "pts", "Pkt."),
    "noData": ("Veri yok", "No data", "Keine Daten"),
    "kpiNote": ("Kaynak: Shopify siparişleri. Para birimi: {cur}. Kâr; ürün maliyeti, kargo, ödeme kesintisi ve bilinen reklam giderinden sonra kalandır, sabit giderler dahil değildir.", "Source: Shopify orders. Currency: {cur}. Profit is after product cost, shipping, payment fees and known ad spend; fixed costs are not included.", "Quelle: Shopify-Bestellungen. Währung: {cur}. Gewinn nach Produktkosten, Versand, Zahlungsgebühren und bekannten Werbekosten, ohne Fixkosten."),
    "modHead": ("Nereye bakmak istersin?", "Where would you like to look?", "Was möchten Sie ansehen?"),
    "modSub": ("Seçtiğin bölüm Shopify içinde açılır.", "The part you pick opens inside Shopify.", "Der gewählte Bereich öffnet sich in Shopify."),
    "m1Title": ("Ürün Kârı ve Stok Radarı", "SKU Profit & Stock Radar", "Produktgewinn & Bestandsradar"),
    "m1Desc": ("Ürün görselleri, birim maliyet, kanal kesintileri, ürün başına kalan kâr ve yeniden sipariş tarihleri.", "Product photos, unit cost, channel fees, what each product leaves and when to reorder.", "Produktfotos, Stückkosten, Gebühren, Gewinn je Produkt und Nachbestelltermine."),
    "m2Title": ("Finans Koçu ve Simülatörler", "Finance Coach & Simulators", "Finanzcoach & Simulatoren"),
    "m2Desc": ("İndirim ve reklamda başabaş hesabı, haftalık aksiyon planı ve 30 günlük satış tahmini.", "Break-even for discounts and ads, a weekly action plan and a 30-day sales forecast.", "Break-even für Rabatte und Werbung, Wochenplan und 30-Tage-Prognose."),
    "m3Title": ("Pazaryeri Karşılaştırması", "Marketplace Comparison", "Marktplatz-Vergleich"),
    "m3Desc": ("Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce’i bağla, hangi kanalın ne bıraktığını gör.", "Connect Amazon, Etsy, Trendyol, Hepsiburada and WooCommerce and see what each channel leaves.", "Amazon, Etsy, Trendyol, Hepsiburada und WooCommerce verbinden und Margen vergleichen."),
    "m4Title": ("Reklam Getirisi ve Vergi Kasası", "Ad Return & Tax Vault", "Werbeertrag & Steuertresor"),
    "m4Desc": ("Meta, Google ve TikTok harcamanın ne getirdiğini izle, vergi payını kenara ayır.", "See what Meta, Google and TikTok spend brings back and set tax aside.", "Ertrag von Meta-, Google- und TikTok-Ausgaben sehen und Steuern zurücklegen."),
    "m5Title": ("Raporlar ve Ekip Erişimi", "Reports & Team Access", "Berichte & Teamzugang"),
    "m5Desc": ("PDF ve Excel raporu indir, mali müşavirini yalnızca okuma izniyle davet et.", "Download PDF and Excel reports and invite your accountant with read-only access.", "PDF- und Excel-Berichte laden und Steuerberater mit Leserechten einladen."),
    "m6Title": ("Sektör Kıyası ve Şablonlar", "Peer Benchmarks & Templates", "Branchenvergleich & Vorlagen"),
    "m6Desc": ("İsteğe bağlı sektör kıyası, panel düzenin ve +15 ek analiz.", "Opt-in peer comparison, your own dashboard layout and +15 bonus analyses.", "Freiwilliger Branchenvergleich, eigenes Layout und +15 Bonus-Analysen."),
    "connHead": ("Mağaza bağlantısı", "Store connection", "Shop-Verbindung"),
    "connSub": ("Son sipariş ve ürünleri buradan kontrol edebilirsin.", "Check your latest orders and products right here.", "Prüfen Sie hier aktuelle Bestellungen und Produkte."),
    "connPill": ("Bağlı", "Connected", "Verbunden"),
    "rowDomain": ("Mağaza", "Store", "Shop"),
    "rowPerms": ("Okuyabildiği veriler", "Data it can read", "Lesbare Daten"),
    "read_orders": ("Siparişler", "Orders", "Bestellungen"), "read_products": ("Ürünler", "Products", "Produkte"),
    "read_inventory": ("Stok", "Inventory", "Bestand"), "read_fulfillments": ("Gönderim", "Fulfillment", "Versand"),
    "read_locations": ("Konumlar", "Locations", "Standorte"), "read_customers": ("Müşteriler", "Customers", "Kunden"),
    "analyzeBtn": ("Shopify verisini analiz et", "Analyze Shopify data", "Shopify-Daten analysieren"),
    "reinstallBtn": ("İzinleri yenile", "Refresh permissions", "Rechte erneuern"),
    "resTitle": ("Henüz kontrol yapılmadı", "No check yet", "Noch kein Check"),
    "resCopy": ("Kontrol, son siparişleri ve ürünleri okur ve sonucu burada gösterir.", "The check reads recent orders and products and shows the result here.", "Der Check liest aktuelle Bestellungen und Produkte und zeigt das Ergebnis hier."),
    "lastCheck": ("Son kontrolde sağlık puanı", "Health score at the last check", "Gesundheitswert beim letzten Check"),
    "checking": ("Shopify verileri okunuyor", "Reading your Shopify data", "Shopify-Daten werden gelesen"),
    "checkingCopy": ("Siparişler, ürünler, stok ve gönderimler kontrol ediliyor. Bu bir dakika sürebilir.", "Checking orders, products, stock and shipping. This can take a minute.", "Bestellungen, Produkte, Bestand und Versand werden geprüft. Das kann eine Minute dauern."),
    "health": ("Sağlık puanı", "Health score", "Gesundheitswert"),
    "aov": ("Ortalama sepet", "Average order", "Ø Bestellwert"),
    "products": ("Ürün", "Products", "Produkte"),
    "critical": ("Stoğu kritik ürün", "Products low on stock", "Produkte mit kritischem Bestand"),
    "openProducts": ("Ürünleri aç", "Open products", "Produkte öffnen"),
    "checkDone": ("Kontrol tamamlandı", "Check complete", "Check abgeschlossen"),
    "checkFailed": ("Kontrol tamamlanamadı", "The check could not be completed", "Der Check wurde nicht abgeschlossen"),
    "checkFailedCopy": ("Shopify izinleri yakın zamanda değiştiyse izinleri yenile ve yeniden dene.", "If Shopify permissions changed recently, refresh them and try again.", "Falls sich Shopify-Rechte geändert haben, erneuern Sie sie und versuchen Sie es erneut."),
    "timeout": ("Yanıt beklenenden uzun sürdü.", "The answer took longer than expected.", "Die Antwort hat zu lange gedauert."),
    "billHead": ("Plan ve faturalama", "Plan and billing", "Tarif und Abrechnung"),
    "billSub": ("Plan değişikliği, onay ve iptal Shopify App Pricing üzerinden yapılır.", "Plan changes, approvals and cancellations are handled through Shopify App Pricing.", "Tarifwechsel, Freigaben und Kündigungen laufen über Shopify App Pricing."),
    "usage": ("Bu ay kullanılan analiz", "Analyses used this month", "Analysen in diesem Monat"),
    "activeTag": ("Aktif", "Active", "Aktiv"),
    "planFreeCopy": ("1 mağaza, örnek çalışma alanı ve temel kontrol.", "1 store, sample workspace and a basic check.", "1 Shop, Beispielbereich und Basis-Check."),
    "planStarterCopy": ("1 mağaza veya pazaryeri, günlük özet, PDF ve ayda 10 analiz.", "1 store or marketplace, daily brief, PDF and 10 analyses a month.", "1 Shop oder Marktplatz, Tagesbriefing, PDF und 10 Analysen im Monat."),
    "planGrowthCopy": ("3 mağaza veya pazaryeri, 50 analiz, kanal karşılaştırması, başabaş simülatörü, finans koçu ve 30 günlük tahmin.", "3 stores or marketplaces, 50 analyses, channel comparison, break-even simulator, finance coach and 30-day forecast.", "3 Shops oder Marktplätze, 50 Analysen, Kanalvergleich, Break-even-Simulator, Finanzcoach und 30-Tage-Prognose."),
    "planScaleCopy": ("10 mağazaya kadar, 500 analiz, mali müşavir daveti, iade radarı, reklam koçu ve sektör kıyası.", "Up to 10 stores, 500 analyses, accountant invite, returns radar, ad coach and benchmarks.", "Bis zu 10 Shops, 500 Analysen, Steuerberater-Zugang, Retouren-Radar, Werbecoach und Branchenvergleich."),
    "btnStarter": ("Starter’ı Shopify’da gör", "View Starter in Shopify", "Starter in Shopify ansehen"),
    "btnGrowth": ("Growth’u Shopify’da gör", "View Growth in Shopify", "Growth in Shopify ansehen"),
    "btnScale": ("Scale’i Shopify’da gör", "View Scale in Shopify", "Scale in Shopify ansehen"),
    "billFoot": ("Güncel fiyatı onaylamadan önce Shopify’da görürsün.", "You see the current price in Shopify before you approve.", "Den aktuellen Preis sehen Sie in Shopify vor der Freigabe."),
    "billOpening": ("Shopify plan sayfası açılıyor", "Opening the Shopify plan page", "Shopify-Tarifseite wird geöffnet"),
    "billFailed": ("Plan sayfası açılamadı.", "The plan page could not be opened.", "Die Tarifseite konnte nicht geöffnet werden."),
    "billDeclined": ("Plan onaylanmadı veya iptal edildi. Dilediğinde yeniden bir plan seçebilirsin.", "The plan was declined or cancelled in Shopify. You can choose a plan again whenever you want.", "Der Tarif wurde abgelehnt oder abgebrochen. Sie können jederzeit neu wählen."),
    "billApproved": ("Planın Shopify üzerinden onaylandı ve aktif.", "Your plan is approved and active through Shopify.", "Ihr Tarif ist über Shopify freigegeben und aktiv."),
}
_COL = {"tr": 0, "en": 1, "de": 2}

BOOT_TEXTS = {
    "tr": {"title": "Çalışma alanın açılıyor", "wait": "Shopify oturumun doğrulanıyor…", "slow": "Bu kez biraz uzun sürüyor. Bekleyebilir veya yeniden deneyebilirsin.", "retry": "Yeniden dene", "admin": "Shopify Admin’den aç", "outside": "Devam etmek için uygulamayı Shopify Admin’den aç.", "fail": "Bağlantı kurulamadı. Lütfen yeniden dene."},
    "en": {"title": "Opening your workspace", "wait": "Verifying your Shopify session…", "slow": "This is taking longer than usual. You can wait or try again.", "retry": "Try again", "admin": "Open from Shopify Admin", "outside": "Open this app from Shopify Admin to continue.", "fail": "The connection could not be made. Please try again."},
    "de": {"title": "Ihr Arbeitsbereich wird geöffnet", "wait": "Ihre Shopify-Sitzung wird geprüft…", "slow": "Das dauert länger als üblich. Sie können warten oder es erneut versuchen.", "retry": "Erneut versuchen", "admin": "Aus Shopify Admin öffnen", "outside": "Öffnen Sie die App im Shopify Admin, um fortzufahren.", "fail": "Die Verbindung ist fehlgeschlagen. Bitte erneut versuchen."},
}


def _json(value) -> str:
    """JSON that cannot close the script tag it is written into."""
    return json.dumps(value, ensure_ascii=False).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def _head(api_key: str, title: str, lang: str, styles) -> str:
    links = "".join(f'<link rel="stylesheet" href="{asset_url(s)}">' for s in styles)
    return f"""<!doctype html>
<html lang="{lang}" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="shopify-api-key" content="{escape(api_key)}">
  <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{title}</title>
  <link rel="icon" type="image/png" href="/assets/ops-pwa-192.png">
  <link rel="preload" href="/assets/fonts/dm-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/newsreader-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  {links}
</head>"""


def _logo() -> str:
    return f'<span class="sh-logo" role="img" aria-label="OPS Intelligence" style="background-image:url({asset_url("ops-logo-dark.png")})"></span>'


def render_bootstrap(shop: str, api_key: str, locale: str) -> str:
    """Public shell: never discloses account data and never mints a login from a shop name."""
    lang = pick_lang(locale)
    t = BOOT_TEXTS[lang]
    return _head(api_key, "OPS Intelligence", lang, ("design-system.css", "ops-design.css", "shopify-home.css")) + f"""
<body class="exp2-active sh-boot"><main>
  {_logo()}
  <svg class="sh-boot-tower" viewBox="0 0 120 132" aria-hidden="true">{"".join(f'<g transform="translate(0 {96 - i * 22})"><polygon class="l" points="60,30 14,12 14,-6 60,12"/><polygon class="r" points="60,30 106,12 106,-6 60,12"/>' + "".join(f'<polygon class="w" style="--d:{i * 3 + w}" points="{68 + w * 12},{22.5 - w * 4.7} {75 + w * 12},{19.8 - w * 4.7} {75 + w * 12},{12.8 - w * 4.7} {68 + w * 12},{15.5 - w * 4.7}"/>' for w in range(3)) + '</g>' for i in range(4))}<polygon class="t" points="60,42 14,24 60,6 106,24"/></svg>
  <h1 class="exp2-h1">{t["title"]}</h1>
  <p id="status" role="status">{t["wait"]}</p>
  <div class="sh-row" id="boot-actions" hidden><button type="button" class="exp2-btn exp2-btn-primary" id="boot-retry">{t["retry"]}</button><a class="exp2-btn" href="https://admin.shopify.com" target="_top">{t["admin"]}</a></div>
</main>
<script>
(function () {{
  var T = {_json(t)}, shop = {_json(shop)}, status = document.getElementById('status'), actions = document.getElementById('boot-actions'), run = 0;
  // An opening that keeps landing back here must stop and say so instead of reloading for ever.
  function tries(add) {{
    try {{
      var now = Date.now(), list = JSON.parse(sessionStorage.getItem('ops-boot') || '[]').filter(function (x) {{ return now - x < 60000; }});
      if (add) {{ list.push(now); sessionStorage.setItem('ops-boot', JSON.stringify(list)); }}
      return list.length;
    }} catch (e) {{ return 0; }}
  }}
  function say(text) {{ status.textContent = text; actions.hidden = false; }}
  async function connect() {{
    var mine = ++run, stop = new AbortController();
    actions.hidden = true; status.textContent = T.wait;
    var slow = setTimeout(function () {{ if (mine === run) say(T.slow); }}, 9000), end = setTimeout(function () {{ stop.abort(); }}, 45000);
    try {{
      for (var i = 0; i < 40 && !(window.shopify && shopify.idToken); i++) await new Promise(function (r) {{ setTimeout(r, 150); }});
      if (!(window.shopify && shopify.idToken)) throw new Error(T.outside);
      var token = await Promise.race([shopify.idToken(), new Promise(function (_, no) {{ setTimeout(function () {{ no(new Error(T.fail)); }}, 15000); }})]);
      var r = await fetch('/shopify/app/bootstrap', {{ method: 'POST', signal: stop.signal, headers: {{ Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }}, body: JSON.stringify({{ shop: shop }}) }});
      var d = await r.json().catch(function () {{ return {{}}; }});
      if (mine !== run) return;
      if (!r.ok || !d.url) throw new Error(typeof d.detail === 'string' ? d.detail : T.fail);
      var sp = new URLSearchParams(location.search);
      var back = (sp.has('charge_id') || sp.has('plan_handle') || sp.get('billing_return') === '1') ? '&billing_return=1' : '';
      var loc = sp.get('locale') ? '&locale=' + encodeURIComponent(sp.get('locale')) : '';
      tries(true);
      window.location.replace(d.url + back + loc);
    }} catch (e) {{
      if (mine === run) {{ run++; say(e && e.name !== 'AbortError' && e.name !== 'TypeError' && e.message ? e.message : T.fail); }}
    }} finally {{ clearTimeout(slow); clearTimeout(end); }}
  }}
  document.getElementById('boot-retry').onclick = function () {{ try {{ sessionStorage.removeItem('ops-boot'); }} catch (e) {{}} connect(); }};
  if (tries(false) >= 4) say(T.fail); else connect();
}})();
</script></body></html>"""


_MODULES = (
    ("sku-profit", "product", "products", "m1"), ("insights", "simulator", "future", "m2"), ("connections", "market", "market", "m3"),
    ("ads", "marketing", "marketing", "m4"), ("reports", "reports", "reports", "m5"), ("cobuild", "community", "customers", "m6"),
)


def render_home(*, shop: str, api_key: str, app_token: str, install_url: str, launch_url: str, lang: str, plan_key: str,
                used: int, limit: int, scope: str, billing: str = "", last_score=None) -> str:
    """`lang` is the admin's language. `billing` is "", "declined" or "approved" (coming back from Shopify's plan page)."""
    col = _COL[lang]

    def t(key):  # written in the right language at once, switched in the browser afterwards
        return f'data-t="{key}">{escape(TEXTS[key][col], quote=False)}'

    def plan(key, title):
        on = plan_key == key
        tag = f'<span class="exp2-pill positive" {t("activeTag")}</span>' if on else ""
        body = '<strong class="sh-price">$0</strong>' if key == "free" else ""
        button = "" if key == "free" else f'<button type="button" class="exp2-btn exp2-btn-sm" onclick="startBilling(\'{key}\')" {t("btn" + title)}</button>'
        return f'<li class="sh-plan{" on" if on else ""}"><div class="sh-plan-top"><b>{title}</b>{tag}</div>{body}<p {t("plan" + title + "Copy")}</p>{button}</li>'

    granted = {s.strip().replace("write_", "read_") for s in str(scope or "").split(",")}
    scopes = "".join(f'<span class="exp2-pill" {t(s)}</span>' for s in ("read_orders", "read_products", "read_inventory", "read_fulfillments", "read_locations", "read_customers") if s in granted)
    modules = "".join(
        f'<button type="button" class="sh-mod" data-fam="{fam}" onclick="openOpsDashboard(\'{section}\')"><span class="od-badge" data-icon="{icon}"></span>'
        f'<span class="od-grow"><b {t(key + "Title")}</b><small {t(key + "Desc")}</small></span><span data-icon="chevron"></span></button>'
        for section, icon, fam, key in _MODULES)
    notice = f'<p class="sh-notice {billing}" role="status" {t("billApproved" if billing == "approved" else "billDeclined")}</p>' if billing in ("approved", "declined") else ""
    share = min(100, round(used / max(limit, 1) * 100))
    options = "".join(f'<option value="{code}"{" selected" if code == lang else ""}>{name}</option>' for code, name in (("en", "English"), ("tr", "Türkçe"), ("de", "Deutsch")))
    state = {
        "shop": shop, "appToken": app_token, "installUrl": install_url, "launchUrl": launch_url, "lang": lang, "lastScore": last_score,
        "texts": {code: {k: v[i] for k, v in TEXTS.items()} for code, i in _COL.items()},
    }
    return _head(api_key, "OPS Intelligence", lang, ("design-system.css", "ops-design.css", "shopify-home.css")) + f"""
<body class="exp2-active sh-home">
  <main id="overview">
    <header class="sh-bar">
      {_logo()}
      <span class="sh-store" title="{escape(shop)}"><i></i><span>{escape(shop)}</span></span>
      <label class="sh-lang"><span class="sh-vh" {t("language")}</span><select id="embLang" class="exp2-select">{options}</select></label>
      <button type="button" class="exp2-btn exp2-btn-sm" onclick="openOpsDashboard()" {t("openFullBtn")}</button>
    </header>
    {notice}
    <section class="od-hero">
      <div class="od-hero-main">
        <h1 class="exp2-h1" {t("heroTitle")}</h1>
        <p class="exp2-subtitle" id="sh-status" role="status" {t("heroLoading")}</p>
        <div class="sh-row">
          <button type="button" class="exp2-btn exp2-btn-primary" onclick="openOpsDashboard()" {t("openFullBtn")}</button>
          <button type="button" class="exp2-btn" onclick="runAnalysis()" {t("quickCheckBtn")}</button>
          <button type="button" class="exp2-btn" id="sh-retry" hidden {t("retry")}</button>
          <a class="exp2-btn" id="sh-sample" hidden href="https://opsintelligence.org/app.html?demo=1" target="_blank" rel="noopener" {t("seeSample")}</a>
        </div>
      </div>
      <div class="od-hero-next"><h2 class="exp2-h3" {t("nextHead")}</h2><div id="sh-next"><div class="sh-wait"></div><div class="sh-wait"></div><div class="sh-wait"></div></div>
        <button type="button" class="exp2-btn exp2-btn-tertiary" onclick="openOpsDashboard('actions')" {t("allActions")}</button></div>
    </section>
    <div class="od-kpis" id="sh-kpis" aria-busy="true"></div>
    <p class="od-note" id="sh-kpi-note" hidden></p>
    <div class="stats" hidden></div>
    <section class="sh-block">
      <h2 class="exp2-h2" {t("modHead")}</h2><p class="sh-sub" {t("modSub")}</p>
      <div class="sh-mods">{modules}</div>
    </section>
    <div class="sh-two">
      <section class="sh-block" id="sync-card">
        <div class="sh-head"><h2 class="exp2-h2" {t("connHead")}</h2><span class="exp2-pill positive" {t("connPill")}</span></div>
        <p class="sh-sub" {t("connSub")}</p>
        <dl class="sh-facts"><div><dt {t("rowDomain")}</dt><dd>{escape(shop)}</dd></div><div><dt {t("rowPerms")}</dt><dd class="sh-row">{scopes}</dd></div></dl>
        <div class="sh-row"><button type="button" class="exp2-btn exp2-btn-primary" id="sh-check" onclick="runAnalysis()" {t("analyzeBtn")}</button>
          <button type="button" class="exp2-btn" onclick="reinstallPermissions()" {t("reinstallBtn")}</button></div>
        <div id="result" class="sh-result" aria-live="polite"></div>
      </section>
      <section class="sh-block" id="plans">
        <h2 class="exp2-h2" {t("billHead")}</h2><p class="sh-sub" {t("billSub")}</p>
        <div class="sh-usage"><span {t("usage")}</span><b>{used}/{limit}</b><i><u style="width:{share}%"></u></i></div>
        <ul class="sh-plans">{plan("free", "Free")}{plan("starter", "Starter")}{plan("growth", "Growth")}{plan("scale", "Scale")}</ul>
        <p class="od-note" id="sh-bill-note" role="status" {t("billFoot")}</p>
      </section>
    </div>
  </main>
  <script>
    window.OPS_SHOPIFY = {_json(state)};
    // Every module opens inside the Shopify frame, never over it.
    function openOpsDashboard(section) {{
      const u = new URL(window.OPS_SHOPIFY.launchUrl, window.location.origin);
      if (section) u.searchParams.set('section', section);
      u.searchParams.set('embedded', '1');
      u.searchParams.set('lang', document.documentElement.lang);
      window.location.assign(u.toString());
    }}
    function readApiError(data, fallback) {{
      if (!data) return fallback;
      if (typeof data.detail === 'string') return data.detail;
      if (data.detail && typeof data.detail.message === 'string') return data.detail.message;
      if (typeof data.message === 'string') return data.message;
      return fallback;
    }}
  </script>
  <script src="{asset_url("shopify-home.js")}"></script>
  <script src="{asset_url("ops-design.js")}"></script>
  <script src="{asset_url("visual-3d.js")}"></script>
  <script>window.OPS_SHOPIFY_START();</script>
</body>
</html>"""
