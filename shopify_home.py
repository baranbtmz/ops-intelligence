"""The two pages Shopify Admin shows inside its own frame: the short opening screen and the OPS home.

main.py decides who may see them and with which data; this file only turns that into HTML. The look, the 3D building
and the mind map are the product's own files (ops-design.css, ops-design.js, visual-3d.js), served from here so that the
page and its drawings always come from the same release.
"""
import hashlib
import json
import os
from html import escape

import plans

_ROOT = os.path.dirname(os.path.abspath(__file__))
ASSETS = {
    "design-system.css": "text/css", "ops-design.css": "text/css", "shopify-home.css": "text/css",
    "ops-design.js": "text/javascript", "visual-3d.js": "text/javascript", "shopify-home.js": "text/javascript", "web-handover.js": "text/javascript",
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
    "linkHead": ("Ortak çalışma alanı", "Shared workspace", "Gemeinsamer Arbeitsbereich"),
    "linkSub": ("Başka bir mağazanda OPS kullanıyorsan bu mağazayı o çalışma alanına ekle. Mağaza limiti, analiz hakkı ve raporlar ortak olur.", "Already using OPS for another store? Add this store to that workspace. Store limit, analyses and reports are then shared.", "Nutzen Sie OPS schon für einen anderen Shop? Fügen Sie diesen Shop dort hinzu. Shop-Limit, Analysen und Berichte gelten dann gemeinsam."),
    "linkWhere": ("Kodu diğer çalışma alanında, Ayarlar içindeki mağaza bağlantılarından oluşturursun.", "Create the code in the other workspace, under store connections in Settings.", "Den Code erstellen Sie im anderen Arbeitsbereich unter Einstellungen, Shop-Verbindungen."),
    "linkCode": ("Bağlantı kodu", "Link code", "Verknüpfungscode"),
    "linkCheck": ("Kodu kontrol et", "Check code", "Code prüfen"),
    "linkChecking": ("Kod kontrol ediliyor…", "Checking the code…", "Code wird geprüft…"),
    "linkFound": ("Bu mağaza {name} çalışma alanına eklenecek", "This store will join the workspace {name}", "Dieser Shop kommt in den Arbeitsbereich {name}"),
    "linkStores": ("Oradaki mağazalar: {list}", "Stores already there: {list}", "Shops dort: {list}"),
    "linkRoom": ("{n}/{m} mağaza hakkı kullanılıyor.", "{n} of {m} stores in use.", "{n} von {m} Shops belegt."),
    "linkWarn": ("Bu mağazanın Shopify yönetiminde OPS’u açabilen herkes o çalışma alanının tamamını görür. Bu mağazanın eski notları ve hedefleri kendi alanında kalır, ayırırsan geri gelir.", "Anyone who can open OPS in this store’s admin will see that whole workspace. This store’s earlier notes and goals stay in its own space and come back if you take it out.", "Wer OPS im Admin dieses Shops öffnen kann, sieht den ganzen Arbeitsbereich. Bisherige Notizen und Ziele dieses Shops bleiben in seinem eigenen Bereich und kehren zurück, wenn Sie ihn lösen."),
    "linkConfirm": ("Evet, mağazayı ekle", "Yes, add this store", "Ja, Shop hinzufügen"),
    "linkCancel": ("Vazgeç", "Cancel", "Abbrechen"),
    "linkMoving": ("Shopify izni doğrulanıyor ve mağaza ekleniyor…", "Confirming with Shopify and adding the store…", "Shopify-Berechtigung wird bestätigt, Shop wird hinzugefügt…"),
    "linkOn": ("Bu mağaza {name} çalışma alanına bağlı. Paket, mağaza limiti ve analiz hakkı ortaktır.", "This store is part of the workspace {name}. Plan, store limit and analyses are shared.", "Dieser Shop gehört zum Arbeitsbereich {name}. Tarif, Shop-Limit und Analysen gelten gemeinsam."),
    "linkHolds": ("Bu mağaza {name} çalışma alanında. Yeni bir mağaza eklemek için Ayarlar içindeki mağaza bağlantılarından kod oluştur.", "This store is in the workspace {name}. To add another store, create a code under store connections in Settings.", "Dieser Shop ist im Arbeitsbereich {name}. Für einen weiteren Shop erstellen Sie unter Einstellungen, Shop-Verbindungen einen Code."),
    "linkOut": ("Mağazayı ayır", "Take this store out", "Shop lösen"),
    "linkOutAsk": ("Mağaza kendi çalışma alanına döner. Ortak paket ve analiz hakkı bu mağaza için sona erer.", "The store goes back to its own workspace. The shared plan and analyses end for this store.", "Der Shop kehrt in seinen eigenen Arbeitsbereich zurück. Gemeinsamer Tarif und Analysen enden für diesen Shop."),
    "linkOutYes": ("Evet, ayır", "Yes, take it out", "Ja, lösen"),
    "linkOuting": ("Mağaza ayrılıyor…", "Taking the store out…", "Shop wird gelöst…"),
    "linkFailed": ("Şu an tamamlanamadı. Hiçbir şey değişmedi, yeniden dene.", "This could not be completed. Nothing was changed; please try again.", "Das hat nicht geklappt. Es wurde nichts geändert, bitte erneut versuchen."),
    "openWebBtn": ("OPS’u tam ekranda aç ↗", "Open OPS in full screen ↗", "OPS im Vollbild öffnen ↗"),
    "openFullBtn": ("Tam çalışma alanını aç", "Open full workspace", "Arbeitsbereich öffnen"),
    "quickCheckBtn": ("Hızlı mağaza kontrolü", "Quick store check", "Schneller Shop-Check"),
    "language": ("Dil", "Language", "Sprache"),
    "heroTitle": ("Mağazanda bugün.", "Your store today.", "Ihr Shop heute."),
    "heroLoading": ("Mağaza verilerin hazırlanıyor.", "Getting your store figures ready.", "Ihre Shopdaten werden vorbereitet."),
    "heroLive": ("Satıştan geriye ne kaldığını, nereye gittiğini ve sıradaki işini burada görürsün.", "See what is left from your sales, where the rest goes and what to do next.", "Sehen Sie, was vom Umsatz bleibt, wohin der Rest geht und was als Nächstes ansteht."),
    "heroEmpty": ("Ürünlerin geldi, henüz sipariş yok. İlk siparişle birlikte satıştan sana ne kaldığını burada görürsün.", "Your products are in, but there are no orders yet. From the first order on, you see here what each sale leaves you.", "Ihre Produkte sind da, Bestellungen noch nicht. Ab der ersten Bestellung sehen Sie hier, was Ihnen vom Umsatz bleibt."),
    "heroError": ("Mağaza verileri şu an alınamadı. Ekranda eksik olan rakamlar sıfır değil, bilinmiyor.", "Store figures could not be read right now. Missing figures are unknown, not zero.", "Die Shopdaten sind gerade nicht abrufbar. Fehlende Werte sind unbekannt, nicht null."),
    "retry": ("Yeniden dene", "Try again", "Erneut versuchen"),
    "seeSample": ("Örnek mağazayı gez", "Explore a sample store", "Beispielshop ansehen"),
    "nextHead": ("Sıradaki adımlar", "What to do next", "Nächste Schritte"),
    "nextEmpty": ("Veri geldikçe önerilen adımlar burada görünür.", "Suggested steps appear here once there is data.", "Empfohlene Schritte erscheinen hier, sobald Daten vorliegen."),
    "allActions": ("Aksiyon merkezini aç", "Open Action Center", "Aktionszentrum öffnen"),
    "kRevenue": ("Satış", "Sales", "Umsatz"),
    "kProfit": ("Katkı kârı", "Contribution profit", "Deckungsbeitrag"),
    "kMargin": ("Kâr marjı", "Profit margin", "Marge"),
    "kOrders": ("Sipariş", "Orders", "Bestellungen"), "notRefunded": ("Toplam. İade edilmemiş", "Total. Not refunded", "Gesamt. Nicht erstattet"),
    "vsPrevious": ("önceki döneme göre", "vs previous period", "ggü. Vorperiode"),
    "points": ("puan", "pts", "Pkt."),
    "noData": ("Veri yok", "No data", "Keine Daten"),
    "opensWith": ("Bu paketle açılır", "Opens with this plan", "Ab diesem Tarif"),
    "kpiNoteMonth": ("Kaynak: Shopify siparişleri, son 30 gün. Para birimi: {cur}. Bütün dönem ve kâr hesabı Starter ile açılır.", "Source: Shopify orders, last 30 days. Currency: {cur}. The full period and the profit figures open with Starter.", "Quelle: Shopify-Bestellungen, letzte 30 Tage. Währung: {cur}. Der gesamte Zeitraum und die Gewinnzahlen öffnen sich mit Starter."),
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
    "connSub": ("OPS mağazandan yalnızca aşağıdakileri okur, hiçbir şeyi değiştirmez.", "OPS only reads the items below. It changes nothing in your store.", "OPS liest nur die folgenden Daten und ändert nichts in Ihrem Shop."),
    "connPill": ("Bağlı", "Connected", "Verbunden"),
    "read_orders": ("Siparişler", "Orders", "Bestellungen"), "read_products": ("Ürünler", "Products", "Produkte"),
    "read_inventory": ("Stok", "Inventory", "Bestand"), "read_fulfillments": ("Gönderim", "Fulfillment", "Versand"),
    "read_locations": ("Konumlar", "Locations", "Standorte"), "read_customers": ("Müşteriler", "Customers", "Kunden"),
    "analyzeBtn": ("Shopify verisini analiz et", "Analyze Shopify data", "Shopify-Daten analysieren"),
    "reinstallBtn": ("İzinleri yenile", "Refresh permissions", "Rechte erneuern"),
    "resTitle": ("Henüz kontrol yapılmadı", "No check yet", "Noch kein Check"),
    "resCopy": ("Sipariş, ürün, stok ve gönderimleri okur, önemli olanı tek özette toplar. Yaklaşık bir dakika sürer.", "Reads orders, products, stock and shipping and sums up what matters. Takes about a minute.", "Liest Bestellungen, Produkte, Bestand und Versand und fasst das Wichtige zusammen. Dauert etwa eine Minute."),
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
    "usage": ("Bu ay {n}/{m} kullanıldı. Hakkın her ayın 1’inde yenilenir.", "{n} of {m} used this month. Renews on the 1st of each month.", "{n} von {m} diesen Monat genutzt. Erneuert sich am 1. jedes Monats."),
    "activeTag": ("Mevcut planın", "Your plan", "Ihr Tarif"),
    "btnStarter": ("Starter’ı Shopify’da gör", "View Starter in Shopify", "Starter in Shopify ansehen"),
    "btnGrowth": ("Growth’u Shopify’da gör", "View Growth in Shopify", "Growth in Shopify ansehen"),
    "btnScale": ("Scale’i Shopify’da gör", "View Scale in Shopify", "Scale in Shopify ansehen"),
    "billFoot": ("Güncel fiyatı onaylamadan önce Shopify’da görürsün.", "You see the current price in Shopify before you approve.", "Den aktuellen Preis sehen Sie in Shopify vor der Freigabe."),
    "billOpening": ("Shopify plan sayfası açılıyor", "Opening the Shopify plan page", "Shopify-Tarifseite wird geöffnet"),
    "billFailed": ("Plan sayfası açılamadı.", "The plan page could not be opened.", "Die Tarifseite konnte nicht geöffnet werden."),
    "billDeclined": ("Şu an ücretsiz Standard paketindesin. Dilediğinde başka bir plan seçebilirsin.", "You are on the free Standard plan now. You can choose another plan whenever you want.", "Sie nutzen jetzt den kostenlosen Standard-Tarif. Sie können jederzeit einen anderen Tarif wählen."),
    "billApproved": ("Planın Shopify üzerinden onaylandı ve aktif.", "Your plan is approved and active through Shopify.", "Ihr Tarif ist über Shopify freigegeben und aktiv."),
    "pathHead": ("Kâr hesabın ne kadar hazır", "How ready your profit figure is", "So weit ist Ihre Gewinnrechnung"),
    "pStore": ("Mağaza bağlı", "Store connected", "Shop verbunden"),
    "pProducts": ("{n} ürün okundu", "{n} products read", "{n} Produkte gelesen"),
    "pCosts": ("Gerçek maliyet: {n}/{m}", "Real costs: {n} of {m}", "Echte Kosten: {n} von {m}"),
    "pOrders": ("{n} sipariş", "{n} orders", "{n} Bestellungen"),
    "pFirst": ("İlk sipariş bekleniyor", "Waiting for the first order", "Erste Bestellung steht aus"),
    "readAt": ("Son okuma: {t}", "Last read: {t}", "Zuletzt gelesen: {t}"),
    "fOrders": ("Satış ve kâr hesabı", "Sales and profit", "Umsatz und Gewinn"),
    "fProducts": ("Ürün başına kâr", "Profit per product", "Gewinn je Produkt"),
    "fInventory": ("Yeniden sipariş zamanı", "When to reorder", "Wann nachbestellen"),
    "fFulfill": ("Siparişlerin gönderim durumu", "Shipping status of orders", "Versandstatus der Bestellungen"),
    "fLocations": ("Stok tuttuğun yerler", "Where you keep stock", "Ihre Lagerorte"),
    "fCustomers": ("Geri gelen müşteriler", "Returning customers", "Wiederkehrende Kunden"),
    "canRead": ("Okunabiliyor", "Can be read", "Lesbar"),
    "notAllowed": ("İzin verilmedi", "Not allowed", "Nicht freigegeben"),
    "stockOut": ("{n} ürün 0 adet", "{n} at zero", "{n} mit Bestand 0"),
    "stockLow": ("{n} ürün azalıyor", "{n} running low", "{n} knapp"),
    "stockBoth": ("{n} ürüne bak", "{n} to check", "{n} prüfen"),
    "stockUnknown": ("{n} ürün takipsiz", "{n} not tracked", "{n} nicht erfasst"),
    "stockFine": ("Eksik görünmüyor", "Nothing missing", "Nichts fehlt"),
    "checkHead": ("Hızlı kontrol", "Quick check", "Schnellcheck"),
    "checkedAt": ("Son kontrol: {t}", "Last check: {t}", "Letzter Check: {t}"),
    "noScore": ("Sağlık puanı ilk siparişten sonra", "Health score after the first order", "Gesundheitswert nach der ersten Bestellung"),
    "noScoreCopy": ("Sipariş olmadan verilecek puan yanıltıcı olurdu.", "A score without orders would be misleading.", "Ein Wert ohne Bestellungen wäre irreführend."),
    "cost": ("Bu kontrol {c} analiz hakkı kullanır. Bu ay {n} hakkın var.", "This check uses {c} of your analyses. You have {n} left this month.", "Dieser Check nutzt {c} Analyse. Sie haben diesen Monat noch {n}."),
    "costOut": ("Paketinin bu ayki hakları bitti. Kontrol yine çalışır, ama yapay zekâ olmadan ve sayılmadan.", "Your plan's analyses for this month are used. The check still runs, without AI and without being counted.", "Die Analysen Ihres Tarifs sind für diesen Monat genutzt. Der Check läuft weiter, ohne KI und ohne Zählung."),
    "left": ("analiz hakkın kaldı", "analyses left", "Analysen übrig"),
    "manage": ("Planı Shopify’da yönet", "Manage plan in Shopify", "Tarif in Shopify verwalten"),
    "plusStarter": ("Starter’daki her şey", "Everything in Starter", "Alles aus Starter"),
    "plusGrowth": ("Growth’taki her şey", "Everything in Growth", "Alles aus Growth"),
    "planFreeFor": ("Denemek için", "To try it out", "Zum Ausprobieren"),
    "planStarterFor": ("Tek mağaza için", "For one store", "Für einen Shop"),
    "planGrowthFor": ("Büyüyen mağaza için", "For a growing store", "Für wachsende Shops"),
    "planScaleFor": ("Birden çok kanal ve ekip için", "For several channels and a team", "Für mehrere Kanäle und Teams"),
}
# What each plan holds, as shown on its card: (Turkish, English, German), from the package catalogue
PLAN_ITEMS = {key: tuple(zip(*(plans.card_items("shopify", key, lang) for lang in ("tr", "en", "de")))) for key in ("free", "starter", "growth", "scale")}
for _plan, _items in PLAN_ITEMS.items():
    TEXTS.update({f"{_plan}{_i}": _v for _i, _v in enumerate(_items)})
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


_SOURCES = (
    ("orders", "financial", "finance", "read_orders", "fOrders"), ("products", "product", "products", "read_products", "fProducts"), ("inventory", "inventory", "inventory", "read_inventory", "fInventory"),
    ("fulfillments", "refresh", "future", "read_fulfillments", "fFulfill"), ("locations", "building", "market", "read_locations", "fLocations"), ("customers", "customer", "customers", "read_customers", "fCustomers"),
)


def render_home(*, shop: str, api_key: str, app_token: str, install_url: str, launch_url: str, lang: str, plan_key: str,
                used: int, limit: int, scope: str, billing: str = "", last_score=None, last_check_at: str = "", link: dict | None = None) -> str:
    """`lang` is the admin's language. `billing` is "", "declined" or "approved" (coming back from Shopify's plan page).
    `link` says how this store stands to its workspace: {"state": "alone" | "linked" | "holds", "name", "stores"}."""
    col = _COL[lang]

    def t(key):  # written in the right language at once, switched in the browser afterwards
        return f'data-t="{key}">{escape(TEXTS[key][col], quote=False)}'

    def plan(key, title):
        on = plan_key == key
        tag = f'<span class="exp2-pill positive" {t("activeTag")}</span>' if on else f'<small {t("plan" + title + "For")}</small>'
        plus = {"growth": "plusStarter", "scale": "plusGrowth"}.get(key)
        rows = "".join(f'<li><span data-icon="check"></span><span {t(k)}</span></li>' for k in ([plus] if plus else []) + [f"{key}{i}" for i in range(len(PLAN_ITEMS[key]))])
        if key == "free":
            foot = '<strong class="sh-price">$0</strong>'
        else:
            foot = f'<button type="button" class="exp2-btn{" exp2-btn-primary" if on else ""}" onclick="startBilling(\'{key}\')" {t("manage" if on else "btn" + title)}</button>'
        return f'<li class="sh-plan{" on" if on else ""}"><div class="sh-plan-top"><b>{title}</b>{tag}</div><ul>{rows}</ul>{foot}</li>'

    granted = {s.strip().replace("write_", "read_") for s in str(scope or "").split(",")}

    def source(name, icon, fam, scope_name, use):
        ok = scope_name in granted
        return (f'<li class="sh-src{"" if ok else " off"}" data-fam="{fam}"><span class="od-badge" data-icon="{icon}"></span><span class="od-grow"><b {t(scope_name)}</b><small {t(use)}</small></span>'
                f'<strong id="sh-src-{name}" {t("canRead" if ok else "notAllowed")}</strong></li>')

    sources = "".join(source(*x) for x in _SOURCES)
    modules = "".join(
        f'<button type="button" class="sh-mod" data-fam="{fam}" onclick="openOpsDashboard(\'{section}\')"><span class="od-badge" data-icon="{icon}"></span>'
        f'<span class="od-grow"><b {t(key + "Title")}</b><small {t(key + "Desc")}</small></span><span data-icon="chevron"></span></button>'
        for section, icon, fam, key in _MODULES)
    notice = f'<p class="sh-notice {billing}" role="status" {t("billApproved" if billing == "approved" else "billDeclined")}</p>' if billing in ("approved", "declined") else ""
    share = min(100, round(used / max(limit, 1) * 100))
    options = "".join(f'<option value="{code}"{" selected" if code == lang else ""}>{name}</option>' for code, name in (("en", "English"), ("tr", "Türkçe"), ("de", "Deutsch")))
    join = f"""
    <section class="sh-block" id="sh-link-card">
      <h2 class="exp2-h2" {t("linkHead")}</h2>
      <div id="sh-link" aria-live="polite"></div>
    </section>""" if link else ""
    state = {
        "link": link, "shop": shop, "appToken": app_token, "installUrl": install_url, "launchUrl": launch_url, "lang": lang, "lastScore": last_score, "lastCheckAt": last_check_at, "used": used, "limit": limit, "checkCost": plans.COSTS["shopify_check"],
        "texts": {code: {k: v[i] for k, v in TEXTS.items()} for code, i in _COL.items()},
    }
    return _head(api_key, "OPS Intelligence", lang, ("design-system.css", "ops-design.css", "shopify-home.css")) + f"""
<body class="exp2-active sh-home">
  <main id="overview">
    <header class="sh-bar">
      {_logo()}
      <span class="sh-store" title="{escape(shop)}"><i></i><span>{escape(shop)}</span></span>
      <label class="sh-lang"><span class="sh-vh" {t("language")}</span><select id="embLang" class="exp2-select">{options}</select></label>
    </header>
    {notice}
    <section class="od-hero">
      <div class="od-hero-main">
        <h1 class="exp2-h1" {t("heroTitle")}</h1>
        <p class="exp2-subtitle" id="sh-status" role="status" {t("heroLoading")}</p>
        <div class="sh-row">
          <button type="button" class="exp2-btn exp2-btn-primary" onclick="openOpsDashboard()" {t("openFullBtn")}</button>
          <button type="button" class="exp2-btn" onclick="runAnalysis()" {t("quickCheckBtn")}</button>
          <button type="button" class="exp2-btn exp2-btn-tertiary" id="sh-web" onclick="opsOpenWeb({{ shop: window.OPS_SHOPIFY.shop }})" {t("openWebBtn")}</button>
          <button type="button" class="exp2-btn" id="sh-retry" hidden {t("retry")}</button>
          <a class="exp2-btn exp2-btn-tertiary" id="sh-sample" href="https://opsintelligence.org/app.html?demo=1&amp;lang={lang}" target="_blank" rel="noopener" {t("seeSample")}</a>
        </div>
        <p class="od-note" data-check-cost></p>
        <div class="sh-path" id="sh-path" hidden></div>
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
    <section class="sh-block sh-store-block" id="sync-card">
      <div class="sh-store-main">
        <div class="sh-head"><h2 class="exp2-h2" {t("connHead")}</h2><span class="exp2-pill positive" {t("connPill")}</span></div>
        <p class="sh-sub" {t("connSub")}</p>
        <ul class="sh-srcs">{sources}</ul>
        <div class="sh-store-foot"><span class="sh-store-id"><b>{escape(shop)}</b><small id="sh-read-at"></small></span>
          <button type="button" class="exp2-btn exp2-btn-sm" onclick="reinstallPermissions()" {t("reinstallBtn")}</button></div>
      </div>
      <div class="sh-check">
        <h3 class="exp2-h3" {t("checkHead")}</h3>
        <div id="result" aria-live="polite"></div>
        <button type="button" class="exp2-btn exp2-btn-primary" id="sh-check" onclick="runAnalysis()" {t("analyzeBtn")}</button>
        <p class="od-note" data-check-cost></p>
      </div>
    </section>
    <section class="sh-block" id="plans">
      <div class="sh-bill-head"><div><h2 class="exp2-h2" {t("billHead")}</h2><p class="sh-sub" {t("billSub")}</p></div>
        <div class="sh-usage"><p><b id="sh-left"></b> <span {t("left")}</span></p><i><u style="width:{share}%"></u></i><small id="sh-used"></small></div></div>
      <ul class="sh-plans">{plan("free", "Free")}{plan("starter", "Starter")}{plan("growth", "Growth")}{plan("scale", "Scale")}</ul>
      <p class="od-note" id="sh-bill-note" role="status" {t("billFoot")}</p>
    </section>{join}
  </main>
  <script>
    window.OPS_SHOPIFY = {_json(state)};
    // Every module opens inside the Shopify frame, never over it.
    function openOpsDashboard(section) {{
      const u = new URL(window.OPS_SHOPIFY.launchUrl, window.location.origin);
      if (section) u.searchParams.set('section', section);
      u.searchParams.set('embedded', '1');
      u.searchParams.set('lang', document.documentElement.lang);
      window.OPS_LEAVING = true;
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
  <script src="{asset_url("web-handover.js")}"></script>
  <script src="{asset_url("shopify-home.js")}"></script>
  <script src="{asset_url("ops-design.js")}"></script>
  <script src="{asset_url("visual-3d.js")}"></script>
  <script>window.OPS_SHOPIFY_START();</script>
</body>
</html>"""
