// The one place for package prices, store limits, monthly analyses and package texts. The site, the marketplace page, the app and
// (through plans.py) the server and the page inside Shopify Admin all read it. Change a number here and nowhere else.
// Shopify App Pricing and the Stripe prices are set in their own dashboards and must be changed together with this file.
// Between "OPS_PLANS =" and the closing "};" this must stay plain JSON, because Python reads it.
window.OPS_PLANS = {
"currency": "USD",
"plans": {
  "free": {"name": "Free", "price": 0, "max_stores": 1, "analyses": 1, "max_orders": 100, "ai": false, "pdf": false, "meta": false},
  "starter": {"name": "Starter", "price": 19, "max_stores": 1, "analyses": 10, "max_orders": 1000, "ai": true, "pdf": true, "meta": true},
  "growth": {"name": "Growth", "price": 49, "max_stores": 3, "analyses": 50, "max_orders": 5000, "ai": true, "pdf": true, "meta": true, "forecast": true, "pricing_sim": true, "retention_ai": true, "cashflow_ai": true, "channel_arbitrage": true},
  "scale": {"name": "Scale", "price": 99, "max_stores": 10, "analyses": 500, "max_orders": 50000, "ai": true, "pdf": true, "meta": true, "forecast": true, "pricing_sim": true, "retention_ai": true, "cashflow_ai": true, "ad_roas_ai": true, "risk_radar": true, "multi_store": true, "channel_arbitrage": true, "team_access": true, "priority_support": true},
  "pro": {"name": "Pro", "price": 79, "max_stores": 3, "analyses": 100, "max_orders": 10000, "ai": true, "pdf": true, "meta": true, "legacy": true}
},
"costs": {"analysis": 1, "marketplace": 1, "upload": 1, "shopify_check": 1},
"compare": [
  {"from": "free", "tr": "Örnek çalışma alanı", "en": "Sample workspace", "de": "Beispiel-Arbeitsbereich"},
  {"from": "free", "tr": "Mağazanın son 30 günlük satış, sipariş ve iade özeti", "en": "Your store’s last 30 days: sales, orders and refunds", "de": "Letzte 30 Tage Ihres Shops: Umsatz, Bestellungen, Erstattungen"},
  {"from": "free", "tr": "OPS Asistanı", "en": "OPS Assistant", "de": "OPS-Assistent"},
  {"from": "starter", "feature": "history", "tr": "Bütün dönem ve dönem karşılaştırması", "en": "The full period and period comparison", "de": "Gesamter Zeitraum mit Vergleich"},
  {"from": "starter", "feature": "profit", "tr": "Kâr, ürün ve müşteri dökümü", "en": "Profit, product and customer breakdown", "de": "Gewinn-, Produkt- und Kundenübersicht"},
  {"from": "starter", "feature": "records", "tr": "Gelir, gider, maliyet ve not kaydı", "en": "Adding income, costs and notes", "de": "Einnahmen, Kosten und Notizen erfassen"},
  {"from": "starter", "feature": "stock", "tr": "Stok ve sipariş önerileri", "en": "Stock and reorder advice", "de": "Bestands- und Bestellberatung"},
  {"from": "starter", "feature": "tax", "tr": "Vergi kasası", "en": "Tax vault", "de": "Steuertresor"},
  {"from": "starter", "feature": "ask", "tr": "Kendi rakamlarınla yanıt veren OPS’a Sor", "en": "Ask OPS, answered from your own figures", "de": "OPS fragen, mit Ihren eigenen Zahlen"},
  {"from": "starter", "feature": "ai_brief", "tr": "AI özeti ve haftalık plan", "en": "AI summary and weekly plan", "de": "KI-Zusammenfassung und Wochenplan"},
  {"from": "starter", "feature": "daily_mail", "tr": "Günlük özet e-postası", "en": "Daily summary e-mail", "de": "Tägliche Zusammenfassung per E-Mail"},
  {"from": "starter", "feature": "pdf", "tr": "PDF rapor", "en": "PDF report", "de": "PDF-Bericht"},
  {"from": "starter", "feature": "layout", "tr": "Kişiselleştirilebilir çalışma alanı", "en": "Customizable workspace", "de": "Anpassbarer Arbeitsbereich"},
  {"from": "growth", "feature": "channels", "tr": "Kanal kârlılığı karşılaştırması", "en": "Channel profit comparison", "de": "Gewinnvergleich der Kanäle"},
  {"from": "growth", "feature": "simulator", "tr": "İndirim, komisyon ve başabaş simülatörü", "en": "Discount, fee and break-even simulator", "de": "Rabatt-, Gebühren- und Break-even-Simulator"},
  {"from": "growth", "feature": "finance_coach", "tr": "AI Finans Koçu ve nakit akışı denetimi", "en": "AI Finance Coach and cash flow audit", "de": "KI-Finanzcoach und Cashflow-Prüfung"},
  {"from": "growth", "feature": "campaigns", "tr": "AI Müşteri Kampanya Stüdyosu", "en": "AI Customer Campaign Studio", "de": "KI-Kampagnenstudio"},
  {"from": "growth", "feature": "forecast", "tr": "30 günlük tahmin", "en": "30-day forecast", "de": "30-Tage-Prognose"},
  {"from": "growth", "tr": "Arkadaş davet bonusu (%20 veya +15 analiz)", "en": "Referral reward (20% off or +15 analyses)", "de": "Empfehlungsbonus (20 % oder +15 Analysen)"},
  {"from": "scale", "tr": "Çok ülkeli, birleşik şirket görünümü", "en": "Several countries and brands in one view", "de": "Mehrere Länder und Marken in einer Ansicht"},
  {"from": "scale", "tr": "Mali müşavir ve ekip için salt okunur erişim", "en": "Read-only access for accountant and team", "de": "Lesezugang für Steuerberater und Team"},
  {"from": "scale", "feature": "risk_radar", "tr": "İade, kargo zararı ve risk radarı", "en": "Returns, shipping loss and risk radar", "de": "Retouren-, Versandverlust- und Risikoradar"},
  {"from": "scale", "feature": "ad_coach", "tr": "AI Reklam Bütçesi, Kanal ve ROAS Koçu", "en": "AI ad budget, channel and ROAS coach", "de": "KI-Werbebudget-, Kanal- und ROAS-Coach"},
  {"from": "scale", "feature": "automations", "tr": "Otomasyonlar", "en": "Automations", "de": "Automationen"},
  {"from": "scale", "feature": "benchmark", "tr": "Sektör kıyası", "en": "Peer benchmark", "de": "Branchenvergleich"},
  {"from": "scale", "tr": "Öncelikli destek ve kurulum yardımı", "en": "Priority support and onboarding help", "de": "Bevorzugter Support und Einrichtungshilfe"}
],
"cards": {
  "tr": {
    "site": {
      "free": {"name": "Standart", "for": "Ücretsiz tanışmak için", "items": ["{stores} mağaza veya pazaryeri", "Ayda {analyses} analiz", "Mağazanın son 30 günlük satış özeti", "OPS Asistanı", "Örnek çalışma alanı"]},
      "starter": {"for": "Yeni başlayan işletmeler için", "items": ["<span class=\"price-strong\">İstediğiniz {stores} Mağaza veya Pazaryeri</span> (Shopify, Trendyol, Amazon, Etsy, Hepsiburada vb.)", "Ayda {analyses} canlı analiz", "Bütün dönem: kâr, ürün ve müşteri dökümü", "Stok önerileri ve vergi kasası", "Günlük özet, kendi rakamlarınla yanıtlar ve PDF rapor"]},
      "growth": {"for": "Büyümeye odaklanan işletmeler için", "items": ["Starter özelliklerinin tümü", "<span class=\"price-strong\">{stores} Mağaza / Pazaryeri</span> (Shopify, Trendyol, Amazon, Etsy, Hepsiburada) ve aylık {analyses} canlı analiz", "<span class=\"price-hl\">Kanal Kârlılık Arbitrajı:</span> aynı ürünün hangi pazaryerinde daha kârlı olduğunu görün", "<span class=\"price-hl\">İndirim &amp; Komisyon Başabaş Simülatörü</span> + kanal stopaj profilleri", "<span class=\"price-hl\">AI Finans Koçu &amp; Müşteri Kampanya Stüdyosu</span>", "<span class=\"price-strong\">30 günlük AI gelir tahmini</span> + <span class=\"price-hl\">Arkadaş davet bonusu (%20 / +15 analiz)</span>"]},
      "scale": {"for": "Daha kapsamlı operasyonlar için", "items": ["Growth özelliklerinin tümü", "<span class=\"price-hl\">{stores} mağaza / pazaryerine kadar</span> çoklu ülke ve konsolide şirket yönetimi", "<span class=\"price-hl\">Muhasebeci / Ekip Salt-Okunur Erişimi</span> (mali müşavire tek tık davet)", "<span class=\"price-strong\">İade &amp; Kargo Zararı Radarı</span> + Yüksek hacimli analiz ({analyses}/ay)", "<span class=\"price-hl\">AI Reklam Bütçesi, Kanal Dağılımı &amp; ROAS Koçu</span>", "<span class=\"price-strong\">Otomasyon Kurucusu, Sektör Kıyaslama</span> &amp; öncelikli canlı destek"]}
    },
    "app": {
      "free": {"name": "Standart", "items": ["{stores} mağaza", "Ayda {analyses} analiz", "Son 30 günün satış özeti", "OPS Asistanı", "Örnek çalışma alanı"]},
      "starter": {"name": "Starter", "items": ["{stores} mağaza", "Ayda {analyses} analiz", "Kâr, ürün ve müşteri dökümü", "Stok önerileri ve vergi kasası", "Günlük özet ve PDF rapor"]},
      "growth": {"name": "Growth", "items": ["{stores} mağaza veya pazaryeri", "Ayda {analyses} analiz", "AI Finans Koçu", "Fiyat ve başabaş simülatörü", "30 günlük tahmin"]},
      "scale": {"name": "Scale", "items": ["{stores} mağaza veya pazaryeri", "Ayda {analyses} analiz", "Reklam ve ROAS koçu", "Risk ve iade radarı", "Öncelikli destek"]}
    },
    "marketplaces": {
      "free": {"name": "Standart", "for": "Ücretsiz tanışmak için", "items": ["{stores} mağaza veya pazaryeri", "Ayda {analyses} analiz", "Mağazanın son 30 günlük satış özeti", "OPS Asistanı", "Örnek çalışma alanı"]},
      "starter": {"for": "Tek pazaryeri ile başlayan satıcılar için", "items": ["{stores} Pazaryeri bağlantısı (Trendyol, Amazon, Etsy, Hepsiburada veya WooCommerce)", "Gelir, komisyon, kargo ve gider görünümü", "Günlük AI yönetici özeti + Müşteri takibi", "Aylık {analyses} canlı mağaza analizi"]},
      "growth": {"for": "Çoklu kanal büyümesine odaklanan markalar için", "items": ["{stores} Pazaryeri bağlantısı ve aylık {analyses} canlı analiz", "Kanal Kârlılık Arbitrajı (aynı ürün hangi pazaryerinde daha kârlı)", "İndirim & Komisyon Başabaş Simülatörü + Stopaj profilleri", "AI Finans Koçu & Müşteri Kampanya Stüdyosu", "30 günlük AI tahminleme & arkadaş davet bonusu"]},
      "scale": {"for": "Yüksek hacimli ve çok markalı ekipler için", "items": ["{stores} Pazaryerine kadar çoklu şirket & ülke yönetimi", "Muhasebeci & ekip salt-okunur erişim linki", "İade & Kargo Zararı Radarı + {analyses} canlı analiz / ay", "AI Reklam Bütçesi, Kanal Dağılımı & ROAS Koçu", "Otomasyon kurucusu, sektör kıyaslama & öncelikli destek"]}
    },
    "shopify": {
      "free": {"items": ["{stores} mağaza", "Ayda {analyses} analiz", "Son 30 günün satış özeti", "Örnek çalışma alanı"]},
      "starter": {"items": ["{stores} mağaza veya pazaryeri", "Ayda {analyses} analiz", "Kâr ve ürün dökümü", "Günlük özet", "PDF rapor"]},
      "growth": {"items": ["{stores} mağaza veya pazaryeri", "Ayda {analyses} analiz", "Kanal karşılaştırması", "Başabaş simülatörü", "Finans koçu", "30 günlük tahmin"]},
      "scale": {"items": ["{stores} mağazaya kadar", "Ayda {analyses} analiz", "Mali müşavir daveti", "İade radarı", "Reklam koçu", "Sektör kıyası"]}
    }
  },
  "en": {
    "site": {
      "free": {"name": "Standard", "for": "To get to know OPS for free", "items": ["{stores} store or marketplace", "{analyses} analysis a month", "A sales summary of your last 30 days", "OPS Assistant", "Sample workspace"]},
      "starter": {"for": "For businesses getting started", "items": ["<span class=\"price-strong\">Any {stores} Store or Marketplace</span> (Shopify, Amazon, Etsy, Trendyol, WooCommerce)", "{analyses} live analyses / mo", "The full period: profit, products and customers", "Stock advice and tax vault", "Daily brief, answers from your own figures and PDF report"]},
      "growth": {"for": "For businesses focused on growth", "items": ["Everything in Starter", "<span class=\"price-strong\">{stores} Stores / Marketplaces</span> (Shopify, Amazon, Etsy, Trendyol &amp; WooCommerce) + {analyses} live analyses / mo", "<span class=\"price-hl\">Channel Profit Arbitrage:</span> compare where each SKU earns higher net margin", "<span class=\"price-hl\">Discount &amp; Fee Break-Even Simulator</span> + custom fee profiles", "<span class=\"price-hl\">AI Finance Coach &amp; Customer Campaign Studio</span>", "<span class=\"price-strong\">30-day AI forecast</span> + <span class=\"price-hl\">Friend Referral Rewards (20% off / +15 analyses)</span>"]},
      "scale": {"for": "For more complex operations", "items": ["Everything in Growth", "<span class=\"price-hl\">Up to {stores} stores &amp; marketplaces</span> across multiple countries &amp; brands", "<span class=\"price-hl\">Read-Only Accountant &amp; Team Invite</span> (share tax &amp; profit reports safely)", "<span class=\"price-strong\">Return &amp; Shipping Bleed Radar</span> + High-volume analytics ({analyses}/mo)", "<span class=\"price-hl\">AI Ad Budget, Channel Split &amp; ROAS Coach</span>", "<span class=\"price-strong\">If-Then Automations, Peer Benchmarks</span> &amp; priority support"]}
    },
    "app": {
      "free": {"name": "Standard", "items": ["{stores} store", "{analyses} analysis a month", "Sales summary of the last 30 days", "OPS Assistant", "Sample workspace"]},
      "starter": {"name": "Starter", "items": ["{stores} store", "{analyses} analyses a month", "Profit, product and customer breakdown", "Stock advice and tax vault", "Daily brief and PDF report"]},
      "growth": {"name": "Growth", "items": ["{stores} stores or marketplaces", "{analyses} analyses a month", "AI Finance Coach", "Price and break-even simulator", "30-day forecast"]},
      "scale": {"name": "Scale", "items": ["{stores} stores or marketplaces", "{analyses} analyses a month", "Ad and ROAS coach", "Risk and returns radar", "Priority support"]}
    },
    "marketplaces": {
      "free": {"name": "Standard", "for": "To get to know OPS for free", "items": ["{stores} store or marketplace", "{analyses} analysis a month", "A sales summary of your last 30 days", "OPS Assistant", "Sample workspace"]},
      "starter": {"for": "For sellers starting on a single marketplace", "items": ["{stores} Marketplace connection (Amazon, Etsy, Trendyol, Hepsiburada, WooCommerce)", "Revenue, fee, shipping & net margin breakdown", "Daily AI executive brief + Customer tracking", "{analyses} live store analyses / month"]},
      "growth": {"for": "For multi-channel e-commerce brands", "items": ["{stores} Marketplace connections + {analyses} live analyses / month", "Channel Profit Arbitrage across marketplaces", "Discount & Fee Break-Even Simulator", "AI Finance Coach & Customer Campaign Studio", "30-day AI forecast & referral rewards"]},
      "scale": {"for": "For multi-company & high-volume operations", "items": ["Up to {stores} marketplace stores across countries", "Read-only Accountant & Team access invites", "Return & Shipping Bleed Radar + {analyses} analyses / month", "AI Ad Budget, Channel Split & ROAS Coach", "If-Then Automations, Peer Benchmarks & Priority Support"]}
    },
    "shopify": {
      "free": {"items": ["{stores} store", "{analyses} analysis a month", "Sales summary of the last 30 days", "Sample workspace"]},
      "starter": {"items": ["{stores} store or marketplace", "{analyses} analyses a month", "Profit and product breakdown", "Daily brief", "PDF report"]},
      "growth": {"items": ["{stores} stores or marketplaces", "{analyses} analyses a month", "Channel comparison", "Break-even simulator", "Finance coach", "30-day forecast"]},
      "scale": {"items": ["Up to {stores} stores", "{analyses} analyses a month", "Accountant invite", "Returns radar", "Ad coach", "Benchmarks"]}
    }
  },
  "de": {
    "site": {
      "free": {"name": "Standard", "for": "Zum kostenlosen Kennenlernen", "items": ["{stores} Shop oder Marktplatz", "{analyses} Analyse im Monat", "Umsatzübersicht der letzten 30 Tage", "OPS-Assistent", "Beispiel-Arbeitsbereich"]},
      "starter": {"for": "Für den Einstieg", "items": ["<span class=\"price-strong\">{stores} beliebiger Shop oder Marktplatz</span> (Shopify, Amazon, Etsy, Trendyol, WooCommerce)", "{analyses} Live-Analysen / Mon.", "Gesamter Zeitraum: Gewinn, Produkte und Kunden", "Bestandsberatung und Steuertresor", "Tagesbriefing, Antworten mit Ihren Zahlen und PDF-Bericht"]},
      "growth": {"for": "Für wachstumsorientierte Unternehmen", "items": ["Alle Starter-Funktionen", "<span class=\"price-strong\">{stores} Shops / Marktplätze</span> (Shopify, Amazon, Etsy, Trendyol &amp; WooCommerce) + {analyses} Live-Analysen / Mon.", "<span class=\"price-hl\">Kanal-Gewinnarbitrage:</span> Netto-Marge pro SKU über alle Kanäle vergleichen", "<span class=\"price-hl\">Rabatt- &amp; Gebühren-Break-Even-Simulator</span>", "<span class=\"price-hl\">KI-Finanzcoach &amp; KI-Kampagnenstudio</span>", "<span class=\"price-strong\">KI-30-Tage-Prognose</span> + <span class=\"price-hl\">Freunde-werben-Bonus (20 % / +15 Analysen)</span>"]},
      "scale": {"for": "Für komplexere Abläufe", "items": ["Alle Growth-Funktionen", "<span class=\"price-hl\">Bis zu {stores} Shops &amp; Marktplätze</span> über mehrere Länder hinweg", "<span class=\"price-hl\">Steuerberater- &amp; Team-Zugang (Leserecht)</span> per Einladungslink", "<span class=\"price-strong\">Retouren- &amp; Versandverlust-Radar</span> + {analyses} Analysen / Monat", "<span class=\"price-hl\">KI-Werbebudget-, Kanal- &amp; ROAS-Coach</span>", "<span class=\"price-strong\">Wenn-Dann-Automation, Branchen-Benchmark</span> &amp; bevorzugter Support"]}
    },
    "app": {
      "free": {"name": "Standard", "items": ["{stores} Shop", "{analyses} Analyse im Monat", "Umsatz der letzten 30 Tage", "OPS-Assistent", "Beispiel-Arbeitsbereich"]},
      "starter": {"name": "Starter", "items": ["{stores} Shop", "{analyses} Analysen im Monat", "Gewinn-, Produkt- und Kundenübersicht", "Bestandsberatung und Steuertresor", "Tagesbriefing und PDF-Bericht"]},
      "growth": {"name": "Growth", "items": ["{stores} Shops oder Marktplätze", "{analyses} Analysen im Monat", "KI-Finanzcoach", "Preis- und Break-even-Simulator", "30-Tage-Prognose"]},
      "scale": {"name": "Scale", "items": ["{stores} Shops oder Marktplätze", "{analyses} Analysen im Monat", "Werbe- und ROAS-Coach", "Risiko- und Retouren-Radar", "Bevorzugter Support"]}
    },
    "marketplaces": {
      "free": {"name": "Standard", "for": "Zum kostenlosen Kennenlernen", "items": ["{stores} Shop oder Marktplatz", "{analyses} Analyse im Monat", "Umsatzübersicht der letzten 30 Tage", "OPS-Assistent", "Beispiel-Arbeitsbereich"]},
      "starter": {"for": "Für den Start auf einem Marktplatz", "items": ["{stores} Marktplatz-Verbindung (Amazon, Etsy, Trendyol, WooCommerce)", "Einnahmen-, Gebühren- & Netto-Margenübersicht", "Tägliches KI-Briefing + Kundenübersicht", "{analyses} Live-Analysen / Monat"]},
      "growth": {"for": "Für wachsende Mehrkanal-Marken", "items": ["{stores} Marktplätze + {analyses} Live-Analysen / Monat", "Kanal-Gewinnarbitrage über Marktplätze", "Rabatt- & Gebühren-Break-Even-Simulator", "KI-Finanzcoach & Kampagnenstudio", "30-Tage-Prognose & Empfehlungsbonus"]},
      "scale": {"for": "Für komplexe Operationen", "items": ["Bis zu {stores} Marktplätze über Länder hinweg", "Steuerberater- & Team-Leserecht", "Retouren- & Versandverlust-Radar + {analyses} Analysen / Mon.", "KI-Werbebudget- & ROAS-Coach", "Automation, Branchen-Benchmark & bevorzugter Support"]}
    },
    "shopify": {
      "free": {"items": ["{stores} Shop", "{analyses} Analyse im Monat", "Umsatz der letzten 30 Tage", "Beispielbereich"]},
      "starter": {"items": ["{stores} Shop oder Marktplatz", "{analyses} Analysen im Monat", "Gewinn- und Produktübersicht", "Tagesbriefing", "PDF-Bericht"]},
      "growth": {"items": ["{stores} Shops oder Marktplätze", "{analyses} Analysen im Monat", "Kanalvergleich", "Break-even-Simulator", "Finanzcoach", "30-Tage-Prognose"]},
      "scale": {"items": ["Bis zu {stores} Shops", "{analyses} Analysen im Monat", "Steuerberater-Zugang", "Retouren-Radar", "Werbecoach", "Branchenvergleich"]}
    }
  }
}
};
// The cards of one surface: site, app, marketplaces or shopify. Numbers come from the package itself.
window.opsPlanCards = (surface, lang) => {
  const all = window.OPS_PLANS, cards = (all.cards[lang] || all.cards.en)[surface];
  return Object.keys(cards).map((key) => {
    const p = all.plans[key], fill = (s) => s.replace('{stores}', p.max_stores).replace('{analyses}', p.analyses);
    return { key, name: cards[key].name || p.name, price: p.price, for: cards[key].for || '', items: cards[key].items.map(fill) };
  });
};
// Every feature side by side. A row belongs to its first package and to all larger ones.
window.opsPlanTable = (lang) => {
  const all = window.OPS_PLANS, l = all.cards[lang] ? lang : 'en', keys = ['free', 'starter', 'growth', 'scale'];
  const t = { tr: ['Bütün özellikleri karşılaştır', 'Özellik', 'Mağaza', 'Aylık analiz', 'Var', 'Yok', 'Aylık fiyat'], en: ['Compare every feature', 'Feature', 'Stores', 'Analyses a month', 'Included', 'Not included', 'Price a month'], de: ['Alle Funktionen vergleichen', 'Funktion', 'Shops', 'Analysen im Monat', 'Enthalten', 'Nicht enthalten', 'Preis im Monat'] }[l];
  const names = Object.fromEntries(window.opsPlanCards('app', l).map((c) => [c.key, c.name]));
  const row = (label, cell) => `<tr><th scope="row">${label}</th>${keys.map((k, i) => `<td>${cell(all.plans[k], i)}</td>`).join('')}</tr>`;
  return `<details class="plan-compare"><summary>${t[0]}</summary><table><thead><tr><th scope="col">${t[1]}</th>${keys.map((k) => `<th scope="col">${names[k]}</th>`).join('')}</tr></thead><tbody>
    ${row(t[6], (p) => `$${p.price}`)}${row(t[2], (p) => p.max_stores)}${row(t[3], (p) => p.analyses)}
    ${all.compare.map((f) => row(f[l], (p, i) => (i >= keys.indexOf(f.from) ? `<span class="yes" role="img" aria-label="${t[4]}">✓</span>` : `<span class="no" role="img" aria-label="${t[5]}">–</span>`))).join('')}</tbody></table></details>`;
};
window.opsPlanTableCss = `.plan-compare{margin-top:22px}.plan-compare summary{min-height:44px;display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:600;font-size:15px}.plan-compare summary::after{content:'';width:8px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg)}.plan-compare[open] summary::after{transform:translateY(2px) rotate(225deg)}
.plan-compare table{width:100%;border-collapse:collapse;font-size:14.5px;line-height:1.4;font-variant-numeric:tabular-nums}.plan-compare :is(th,td){padding:11px 6px;border-top:1px solid var(--od-line,#e4ddd2);text-align:center;font-weight:500}.plan-compare thead th{border-top:0;font-weight:650}.plan-compare tr>:first-child{text-align:left;padding-left:0;width:42%;font-weight:400;overflow-wrap:anywhere}.plan-compare .yes{font-weight:700;color:var(--od-accent-text,#8a6420)}.plan-compare .no{color:var(--ops-muted,#6b6355)}
@media(max-width:480px){.plan-compare table{font-size:13px}.plan-compare :is(th,td){padding:10px 2px}.plan-compare tr>:first-child{width:36%}}`;
