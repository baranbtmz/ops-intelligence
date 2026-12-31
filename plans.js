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
"cards": {
  "tr": {
    "site": {
      "starter": {"for": "Yeni başlayan işletmeler için", "items": ["<span class=\"price-strong\">İstediğiniz {stores} Mağaza veya Pazaryeri</span> (Shopify, Trendyol, Amazon, Etsy, Hepsiburada vb.)", "Ayda {analyses} canlı analiz", "Gelir ve gider görünümü + Müşteri takibi", "Temel işletme özeti &amp; günlük AI özeti", "Tek çalışma alanı"]},
      "growth": {"for": "Büyümeye odaklanan işletmeler için", "items": ["Starter özelliklerinin tümü", "<span class=\"price-strong\">{stores} Mağaza / Pazaryeri</span> (Shopify, Trendyol, Amazon, Etsy, Hepsiburada) ve aylık {analyses} canlı analiz", "<span class=\"price-hl\">Kanal Kârlılık Arbitrajı:</span> aynı ürünün hangi pazaryerinde daha kârlı olduğunu görün", "<span class=\"price-hl\">İndirim &amp; Komisyon Başabaş Simülatörü</span> + kanal stopaj profilleri", "<span class=\"price-hl\">AI Finans Koçu &amp; Müşteri Kampanya Stüdyosu</span>", "<span class=\"price-strong\">30 günlük AI gelir tahmini</span> + <span class=\"price-hl\">Arkadaş davet bonusu (%20 / +15 analiz)</span>"]},
      "scale": {"for": "Daha kapsamlı operasyonlar için", "items": ["Growth özelliklerinin tümü", "<span class=\"price-hl\">{stores} mağaza / pazaryerine kadar</span> çoklu ülke ve konsolide şirket yönetimi", "<span class=\"price-hl\">Muhasebeci / Ekip Salt-Okunur Erişimi</span> (mali müşavire tek tık davet)", "<span class=\"price-strong\">İade &amp; Kargo Zararı Radarı</span> + Yüksek hacimli analiz ({analyses}/ay)", "<span class=\"price-hl\">AI Reklam Bütçesi, Kanal Dağılımı &amp; ROAS Koçu</span>", "<span class=\"price-strong\">Otomasyon Kurucusu, Sektör Kıyaslama</span> &amp; öncelikli canlı destek"]}
    },
    "app": {
      "free": {"name": "Standart", "items": ["Örnek çalışma alanı", "Temel gelir & gider takibi", "OPS Asistanı", "{stores} mağaza · Ayda {analyses} analiz"]},
      "starter": {"name": "Starter", "items": ["{stores} mağaza bağlantısı", "Canlı AI özeti", "Aylık {analyses} mağaza analizi"]},
      "growth": {"name": "Growth", "items": ["{stores} mağaza / pazaryeri · Aylık {analyses} analiz", "AI Finans Koçu & Nakit Akışı Denetimi", "AI Fiyatlandırma & Başabaş ROAS Simülatörü", "AI Müşteri Kampanya Stüdyosu (HTML Taslak + Mail)", "30 Günlük Tahmin, AI Rapor Özeti & Davet Bonusu"]},
      "scale": {"name": "Scale", "items": ["{stores} mağaza / pazaryerine kadar çoklu şirket", "Yüksek hacimli analiz ({analyses} analiz / ay)", "AI Reklam Bütçesi, Kanal & ROAS Koçu", "AI Anomali, Kâr Erimesi & Risk Radarı", "Kişiselleştirilebilir Çalışma Alanı + Katkı Ödülleri", "Öncelikli canlı destek & özel onboarding"]}
    },
    "marketplaces": {
      "starter": {"for": "Tek pazaryeri ile başlayan satıcılar için", "items": ["{stores} Pazaryeri bağlantısı (Trendyol, Amazon, Etsy, Hepsiburada veya WooCommerce)", "Gelir, komisyon, kargo ve gider görünümü", "Günlük AI yönetici özeti + Müşteri takibi", "Aylık {analyses} canlı mağaza analizi"]},
      "growth": {"for": "Çoklu kanal büyümesine odaklanan markalar için", "items": ["{stores} Pazaryeri bağlantısı ve aylık {analyses} canlı analiz", "Kanal Kârlılık Arbitrajı (aynı ürün hangi pazaryerinde daha kârlı)", "İndirim & Komisyon Başabaş Simülatörü + Stopaj profilleri", "AI Finans Koçu & Müşteri Kampanya Stüdyosu", "30 günlük AI tahminleme & arkadaş davet bonusu"]},
      "scale": {"for": "Yüksek hacimli ve çok markalı ekipler için", "items": ["{stores} Pazaryerine kadar çoklu şirket & ülke yönetimi", "Muhasebeci & ekip salt-okunur erişim linki", "İade & Kargo Zararı Radarı + {analyses} canlı analiz / ay", "AI Reklam Bütçesi, Kanal Dağılımı & ROAS Koçu", "Otomasyon kurucusu, sektör kıyaslama & öncelikli destek"]}
    },
    "shopify": {
      "free": {"items": ["{stores} mağaza", "Ayda {analyses} analiz", "Örnek çalışma alanı", "Temel kontrol"]},
      "starter": {"items": ["{stores} mağaza veya pazaryeri", "Ayda {analyses} analiz", "Günlük özet", "PDF rapor"]},
      "growth": {"items": ["{stores} mağaza veya pazaryeri", "Ayda {analyses} analiz", "Kanal karşılaştırması", "Başabaş simülatörü", "Finans koçu", "30 günlük tahmin"]},
      "scale": {"items": ["{stores} mağazaya kadar", "Ayda {analyses} analiz", "Mali müşavir daveti", "İade radarı", "Reklam koçu", "Sektör kıyası"]}
    }
  },
  "en": {
    "site": {
      "starter": {"for": "For businesses getting started", "items": ["<span class=\"price-strong\">Any {stores} Store or Marketplace</span> (Shopify, Amazon, Etsy, Trendyol, WooCommerce)", "{analyses} live analyses / mo", "Income and expense overview + Customer tracking", "Basic business overview &amp; daily AI brief", "One workspace"]},
      "growth": {"for": "For businesses focused on growth", "items": ["Everything in Starter", "<span class=\"price-strong\">{stores} Stores / Marketplaces</span> (Shopify, Amazon, Etsy, Trendyol &amp; WooCommerce) + {analyses} live analyses / mo", "<span class=\"price-hl\">Channel Profit Arbitrage:</span> compare where each SKU earns higher net margin", "<span class=\"price-hl\">Discount &amp; Fee Break-Even Simulator</span> + custom fee profiles", "<span class=\"price-hl\">AI Finance Coach &amp; Customer Campaign Studio</span>", "<span class=\"price-strong\">30-day AI forecast</span> + <span class=\"price-hl\">Friend Referral Rewards (20% off / +15 analyses)</span>"]},
      "scale": {"for": "For more complex operations", "items": ["Everything in Growth", "<span class=\"price-hl\">Up to {stores} stores &amp; marketplaces</span> across multiple countries &amp; brands", "<span class=\"price-hl\">Read-Only Accountant &amp; Team Invite</span> (share tax &amp; profit reports safely)", "<span class=\"price-strong\">Return &amp; Shipping Bleed Radar</span> + High-volume analytics ({analyses}/mo)", "<span class=\"price-hl\">AI Ad Budget, Channel Split &amp; ROAS Coach</span>", "<span class=\"price-strong\">If-Then Automations, Peer Benchmarks</span> &amp; priority support"]}
    },
    "app": {
      "free": {"name": "Standard", "items": ["Sample workspace", "Basic income & expense tracking", "OPS Assistant", "{stores} store · {analyses} analysis / month"]},
      "starter": {"name": "Starter", "items": ["{stores} store connection", "Live AI brief", "{analyses} store analyses / month"]},
      "growth": {"name": "Growth", "items": ["{stores} stores / marketplaces · {analyses} analyses / mo", "AI Finance Coach & Cashflow Audit", "AI Pricing & Break-Even ROAS Simulator", "AI Campaign Studio (HTML Drafts + Email App)", "30-day AI Forecast, Report Summary & Referrals"]},
      "scale": {"name": "Scale", "items": ["Up to {stores} stores & marketplaces across brands", "High-volume analytics ({analyses} analyses / mo)", "AI Ad Budget, Channel & ROAS Coach", "AI Anomaly & Margin Risk Radar", "Customizable Workspace + Co-Build Rewards", "Priority support & onboarding help"]}
    },
    "marketplaces": {
      "starter": {"for": "For sellers starting on a single marketplace", "items": ["{stores} Marketplace connection (Amazon, Etsy, Trendyol, Hepsiburada, WooCommerce)", "Revenue, fee, shipping & net margin breakdown", "Daily AI executive brief + Customer tracking", "{analyses} live store analyses / month"]},
      "growth": {"for": "For multi-channel e-commerce brands", "items": ["{stores} Marketplace connections + {analyses} live analyses / month", "Channel Profit Arbitrage across marketplaces", "Discount & Fee Break-Even Simulator", "AI Finance Coach & Customer Campaign Studio", "30-day AI forecast & referral rewards"]},
      "scale": {"for": "For multi-company & high-volume operations", "items": ["Up to {stores} marketplace stores across countries", "Read-only Accountant & Team access invites", "Return & Shipping Bleed Radar + {analyses} analyses / month", "AI Ad Budget, Channel Split & ROAS Coach", "If-Then Automations, Peer Benchmarks & Priority Support"]}
    },
    "shopify": {
      "free": {"items": ["{stores} store", "{analyses} analysis a month", "Sample workspace", "Basic check"]},
      "starter": {"items": ["{stores} store or marketplace", "{analyses} analyses a month", "Daily brief", "PDF report"]},
      "growth": {"items": ["{stores} stores or marketplaces", "{analyses} analyses a month", "Channel comparison", "Break-even simulator", "Finance coach", "30-day forecast"]},
      "scale": {"items": ["Up to {stores} stores", "{analyses} analyses a month", "Accountant invite", "Returns radar", "Ad coach", "Benchmarks"]}
    }
  },
  "de": {
    "site": {
      "starter": {"for": "Für den Einstieg", "items": ["<span class=\"price-strong\">{stores} beliebiger Shop oder Marktplatz</span> (Shopify, Amazon, Etsy, Trendyol, WooCommerce)", "{analyses} Live-Analysen / Mon.", "Einnahmen- und Ausgabenübersicht + Kundenübersicht", "Grundlegender Geschäftsüberblick", "Ein Arbeitsbereich"]},
      "growth": {"for": "Für wachstumsorientierte Unternehmen", "items": ["Alle Starter-Funktionen", "<span class=\"price-strong\">{stores} Shops / Marktplätze</span> (Shopify, Amazon, Etsy, Trendyol &amp; WooCommerce) + {analyses} Live-Analysen / Mon.", "<span class=\"price-hl\">Kanal-Gewinnarbitrage:</span> Netto-Marge pro SKU über alle Kanäle vergleichen", "<span class=\"price-hl\">Rabatt- &amp; Gebühren-Break-Even-Simulator</span>", "<span class=\"price-hl\">KI-Finanzcoach &amp; KI-Kampagnenstudio</span>", "<span class=\"price-strong\">KI-30-Tage-Prognose</span> + <span class=\"price-hl\">Freunde-werben-Bonus (20 % / +15 Analysen)</span>"]},
      "scale": {"for": "Für komplexere Abläufe", "items": ["Alle Growth-Funktionen", "<span class=\"price-hl\">Bis zu {stores} Shops &amp; Marktplätze</span> über mehrere Länder hinweg", "<span class=\"price-hl\">Steuerberater- &amp; Team-Zugang (Leserecht)</span> per Einladungslink", "<span class=\"price-strong\">Retouren- &amp; Versandverlust-Radar</span> + {analyses} Analysen / Monat", "<span class=\"price-hl\">KI-Werbebudget-, Kanal- &amp; ROAS-Coach</span>", "<span class=\"price-strong\">Wenn-Dann-Automation, Branchen-Benchmark</span> &amp; bevorzugter Support"]}
    },
    "app": {
      "free": {"name": "Standard", "items": ["Beispiel-Arbeitsbereich", "Basis-Einnahmen & Ausgaben", "OPS-Assistent", "{stores} Shop · {analyses} Analyse / Monat"]},
      "starter": {"name": "Starter", "items": ["{stores} Shop-Verbindung", "Live KI-Briefing", "{analyses} Analysen / Monat"]},
      "growth": {"name": "Growth", "items": ["{stores} Shops / Marktplätze · {analyses} Analysen / Monat", "KI-Finanzcoach & Cashflow-Prüfung", "KI-Preis- & Break-Even-ROAS-Simulator", "KI-Kampagnenstudio (HTML & E-Mail)", "30-Tage-Prognose, Summary & Empfehlungsbonus"]},
      "scale": {"name": "Scale", "items": ["Bis zu {stores} Shops & Marktplätze", "Hohes Kontingent ({analyses} Analysen / Monat)", "KI-Werbebudget- & ROAS-Coach", "KI-Anomalie- & Risikoradar", "Anpassbarer Arbeitsbereich + Mitentwickler-Boni", "Bevorzugter Support & Onboarding"]}
    },
    "marketplaces": {
      "starter": {"for": "Für den Start auf einem Marktplatz", "items": ["{stores} Marktplatz-Verbindung (Amazon, Etsy, Trendyol, WooCommerce)", "Einnahmen-, Gebühren- & Netto-Margenübersicht", "Tägliches KI-Briefing + Kundenübersicht", "{analyses} Live-Analysen / Monat"]},
      "growth": {"for": "Für wachsende Mehrkanal-Marken", "items": ["{stores} Marktplätze + {analyses} Live-Analysen / Monat", "Kanal-Gewinnarbitrage über Marktplätze", "Rabatt- & Gebühren-Break-Even-Simulator", "KI-Finanzcoach & Kampagnenstudio", "30-Tage-Prognose & Empfehlungsbonus"]},
      "scale": {"for": "Für komplexe Operationen", "items": ["Bis zu {stores} Marktplätze über Länder hinweg", "Steuerberater- & Team-Leserecht", "Retouren- & Versandverlust-Radar + {analyses} Analysen / Mon.", "KI-Werbebudget- & ROAS-Coach", "Automation, Branchen-Benchmark & bevorzugter Support"]}
    },
    "shopify": {
      "free": {"items": ["{stores} Shop", "{analyses} Analyse im Monat", "Beispielbereich", "Basis-Check"]},
      "starter": {"items": ["{stores} Shop oder Marktplatz", "{analyses} Analysen im Monat", "Tagesbriefing", "PDF-Bericht"]},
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
