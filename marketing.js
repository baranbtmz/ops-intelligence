(() => {
  const ICONS = {
    coach: '<svg viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>',
    roas: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M15 9.5c0-1.1-1.3-2-3-2s-3 .9-3 2 1.3 2 3 2 3 .9 3 2-1.3 2-3 2-3-.9-3-2"/></svg>',
    campaign: '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    report: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    forecast: '<svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M7 15l4-4 4 3 5-6"/></svg>',
    radar: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    sync: '<svg viewBox="0 0 24 24"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    sku: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    check: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>',
  };

  const copy = {
    tr: {
      mpEyebrow: 'GEÇERLİ PAZARYERLERİ & MAĞAZA KANALLARI',
      mpHead: 'Hangi platformlarda geçerli?',
      mpSub: 'OPS Intelligence; sipariş, ürün görseli, stok hızı ve gerçek net kâr hesabını tek kokpitte birleştirmek için önde gelen e-ticaret altyapılarıyla doğrudan çalışır.',
      mpCta: 'Mağazanı Bağla →',
      mpExtraLbl: 'Entegre Reklam & Sabah Özeti Kanalları:',
      mpCards: [
        ['Shopify', '#15803d', 'Tek Tık OAuth', 'Siparişler, ürün görselleri, varyant COGS ve iade verileri'],
        ['Trendyol', '#ea580c', 'Seller API', 'Sipariş paketleri, onaylı ürünler, görseller ve iade oranları'],
        ['Amazon', '#b45309', 'SP-API (EU/TR · NA · FE)', 'LWA ile Amazon siparişleri, kalemleri ve katalog listeleri'],
        ['Etsy', '#c2410c', 'Open API v3', 'Etsy mağaza fişleri (receipts), kargo bedeli ve aktif listeler'],
        ['Hepsiburada', '#9a3412', 'Merchant API', 'OMS siparişleri, teslim edilen paketler ve güncel stok/fiyat'],
        ['WooCommerce', '#6d28d9', 'REST API v3', 'WordPress mağazalarının sipariş, ürün ve müşteri verileri'],
      ],
      navCompare: 'Karşılaştır',
      navTrust: 'Güven & Senaryolar',
      navBlog: 'Blog',
      blogTag: 'REHBERLER & KÂRLILIK BLOGU',
      blogHead: 'E-ticarette net kâr ve büyüme rehberleri.',
      blogSub: 'Başabaş ROAS formülleri, Trendyol %1 stopaj analizi, Etsy komisyon hesabı ve vergi kasası yönetimini adım adım inceleyin.',
      blogAllBtn: 'Tüm Yazıları Gör (6 Rehber) →',
      blogReadMore: 'Rehberi Oku →',
      blogPosts: [
        ['Reklam & ROAS', '4 dk', 'Başabaş ROAS (Break-Even ROAS) Nasıl Hesaplanır?', 'Reklam panelinizde yüksek görünen ROAS rakamının COGS, KDV ve iade sonrası neden zarar ettirebileceğini formülle görün.', 'blog.html#basabas-roas'],
        ['Pazaryerleri', '5 dk', 'Trendyol & Hepsiburada’da %1 Stopaj ve Net Kâr Hesabı', 'Kategori komisyonu, desi kargo baremi ve %1 e-ticaret stopajını düşerek gerçek birim net kârınızı doğru hesaplayın.', 'blog.html#trendyol-stopaj-kar'],
        ['Strateji & Vergi', '4 dk', 'Çoklu Pazaryeri Kanal Arbitrajı ve Vergi Kasası Modeli', 'Shopify, Amazon, Etsy ve Trendyol’da hangi SKU hangi kanalda daha fazla net kâr bırakıyor?', 'blog.html#coklu-pazaryeri-kokpit'],
      ],
      featuresTag: 'OPS MODÜL EKOSİSTEMİ',
      featuresHead: 'Her birim ekonomisi kararı tek panelde.',
      featuresSub: 'Sipariş verisinden vergi rezervine, reklam ROAS analizinden AI aksiyon planına kadar tüm canlı modüller aynı çalışma alanında.',
      now: 'CANLI MODÜL',
      planned: 'CANLI BAĞLANTI',
      features: [
        ['AI Finans Koçu & İşlem Kaydı', 'Doğal dilde gelir-gider ekleyin, marj denetimi ve nakit akışı başabaş analizi çalıştırın.', 1, 'coach'],
        ['AI Fiyatlandırma & ROAS Simülatörü', 'Birim maliyet, kargo ve reklam yüküne göre ideal fiyat ve minimum ROAS eşiğini hesaplayın.', 1, 'roas'],
        ['AI Müşteri & Kampanya Stüdyosu', 'Tek tıkla VIP, tekrar alım ve geri kazanım segmentleri için hazır SMS + e-posta üretin.', 1, 'campaign'],
        ['AI Rapor Özeti, PDF & Excel', 'Çoklu dövizli PDF ve Excel raporlarının yanı sıra tek tıkla yönetici özeti paylaşın.', 1, 'report'],
        ['AI 30 Günlük Tahmin & Aksiyon Planı', 'Haftalık 3 öncelikli görev ve aylık büyüme kaldıraçlarını gerçek verinizden çıkarın.', 1, 'forecast'],
        ['AI Reklam Bütçesi & Risk Radarı', 'Meta, Google, TikTok bütçe dağılımını optimize edin; kâr erimesi risklerini erken görün.', 1, 'radar'],
        ['Çoklu Mağaza & Pazaryeri Sync', 'Shopify, Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce sipariş ve stoklarını birleştirin.', 1, 'sync'],
        ['SKU Net Kâr & Sabah Özeti', 'COGS, kargo ve komisyonu düşerek gerçek net kârı görün; her sabah E-posta, Telegram veya Slack özeti alın.', 1, 'sku'],
      ],
      calcTag: 'HIZLI SİMÜLASYON',
      calcHead: 'Kâr marjınızı anında test edin.',
      calcSub: 'Temel gelir ve maliyet kalemlerinizi girerek yaklaşık net kâr görün. Detaylı KDV, kargo ve başabaş ROAS hesabı için tam hesaplayıcıları açabilirsiniz.',
      calcFullBtn: 'Başabaş ROAS & Vergi Hesaplayıcıları →',
      revenue: 'Toplam gelir',
      product: 'Ürün maliyeti',
      ads: 'Reklam gideri',
      other: 'Diğer giderler',
      profit: 'Tahmini net kâr',
      margin: 'Tahmini kâr marjı',
      calcNote: 'Formül: gelir − ürün maliyeti − reklam gideri − diğer giderler. Hesaplama tarayıcı içinde anlık yapılır; kaydedilmez ve resmi muhasebe raporu yerine geçmez.',
      compareTag: 'KONUMLANDIRMA & KARŞILAŞTIRMA',
      compareHead: 'Çoklu pazaryeri operasyonları için doğru mimari.',
      compareSub: 'Aşağıdaki özet, platformların kamuya açık ürün odaklarını ve çoklu pazaryeri + AI kârlılık ihtiyacına göre konumlanmasını özetler.',
      compareCols: ['Platform', 'Temel odak', 'Kimin için en uygun?'],
      compareBadge: 'ÇOKLU KANAL + AI',
      compare: [
        ['OPS Intelligence', 'Çoklu pazaryeri gerçek net kârı, Meta/Google/TikTok ROAS, Vergi Kasası ve AI Finans Koçu', 'Shopify, Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce verilerini tek kârlılık kokpitinde yönetmek isteyen markalar için.'],
        ['Shopify Analytics', 'Mağaza içi temel satış, ziyaretçi ve sipariş panoları', 'Yalnızca tek bir Shopify mağazasının ham satış ve trafik verisini izlemek için.'],
        ['Triple Whale', 'Büyük bütçeli reklam ilişkilendirme (attribution) ve piksel takibi', 'Genellikle yalnızca Shopify ve yüksek aylık reklam harcamasına sahip büyük ABD ekipleri için.'],
        ['Polar Analytics', 'Özel veri ambarı ve çok kaynaklı kurumsal BI bağlayıcıları', 'Kendi veri analisti ekibine sahip, özel BI boru hattı kuran büyük ölçekli şirketler için.'],
      ],
      sources: 'Kamuya açık ürün kaynakları',
      trustTag: 'GÜVEN MİMARİSİ & SENARYOLAR',
      trustHead: 'Veri güvenliği standart, net kâr ölçülebilir.',
      trustSub: 'Sahte yıldızlar veya kurgusal müşteri isimleri yerine mimari güvenlik taahhütlerimiz ve platform üzerinde çalışan somut kâr senaryoları.',
      trustPillars: [
        ['shield', 'Salt-Okunur (Read-Only) Yetki', 'Resmi Shopify OAuth ve pazaryeri API bağlantıları yalnızca sipariş, ürün ve stok okuma yetkisiyle çalışır; mağazanızda asla değişiklik yapmaz.'],
        ['lock', 'AES-256 Şifreli İzole Altyapı', 'API anahtarları ve mağaza token’ları şifreli kasada saklanır. Verileriniz reklam hedeflemesi için kullanılmaz ve üçüncü taraflarla paylaşılmaz.'],
        ['check', 'KVKK / GDPR & 14 Gün Güvence', 'İstediğiniz anda mağaza bağlantısını kesebilir veya hesabınızı kalıcı olarak silebilirsiniz. Tüm planlar şeffaf fiyatlıdır ve 14 gün güvence içerir.'],
      ],
      scenarioLabel: 'OPERASYON SENARYOSU',
      scenariosHead: 'Ölçülebilir Çoklu Kanal Kullanım Senaryoları',
      scenarios: [
        ['Shopify + Trendyol · Kozmetik & Bakım', '+%12,4 Kanal Marj Arbitrajı', 'Aynı SKU’nun komisyon, kargo ve iade kesintileri düştükten sonraki net kârı iki kanal arasında otomatik kıyaslanır; reklam bütçesi daha kârlı kanala yönlendirilir.'],
        ['Amazon EU + Shopify + Meta Ads', 'Zarar Eden Kampanyaları Durdurma', 'Varyant bazlı iade oranı ve gerçek CPA aynı ekranda birleştiğinde başabaş ROAS sınırının altında kalan kampanyalar aynı gün AI Risk Radarı tarafından işaretlenir.'],
        ['Etsy + WooCommerce + Çoklu Döviz', 'Otomatik Kur & Vergi Kasası', 'USD, EUR ve TRY satışlar güncel kurdan konsolide edilir; aylık tahmini vergi matrahı ve kenara ayrılması gereken nakit rezervi otomatik hesaplanır.'],
      ],
    },
    en: {
      mpEyebrow: 'SUPPORTED MARKETPLACES & PLATFORMS',
      mpHead: 'Which marketplaces work with OPS?',
      mpSub: 'OPS Intelligence connects directly with leading commerce ecosystems to unify orders, product photos, stock velocity, and true net profit.',
      mpCta: 'Connect Your Store →',
      mpExtraLbl: 'Integrated Ad & Morning Digest Channels:',
      mpCards: [
        ['Shopify', '#15803d', '1-Click OAuth', 'Orders, product photos, variant COGS & fulfillment timelines'],
        ['Trendyol', '#ea580c', 'Seller API', 'Order packages, approved catalog photos & return tracking'],
        ['Amazon', '#b45309', 'SP-API (EU/TR · NA · FE)', 'Amazon orders, order items & catalog feeds via LWA OAuth'],
        ['Etsy', '#c2410c', 'Open API v3', 'Shop receipts, shipping revenue & active listing photos'],
        ['Hepsiburada', '#9a3412', 'Merchant API', 'OMS orders, delivered packages & real-time stock feeds'],
        ['WooCommerce', '#6d28d9', 'REST API v3', 'WordPress store orders, SKUs & customer metrics'],
      ],
      navCompare: 'Compare',
      navTrust: 'Trust & Cases',
      navBlog: 'Blog',
      blogTag: 'GUIDES & PROFITABILITY BLOG',
      blogHead: 'Playbooks for true e-commerce net profit.',
      blogSub: 'Step-by-step formulas on Break-Even ROAS, marketplace fee breakdowns, channel arbitrage, and cashflow tax vaults.',
      blogAllBtn: 'Read All Guides (6) →',
      blogReadMore: 'Read Guide →',
      blogPosts: [
        ['Ads & ROAS', '4 min', 'How to Calculate Break-Even ROAS Without Losing Margin', 'Why a seemingly strong ad ROAS still drains cash once COGS, shipping, payment fees, and returns are deducted.', 'blog.html#basabas-roas'],
        ['Marketplaces', '5 min', 'Marketplace Fee Slabs, Shipping Tiers & 1% Withholding Tax', 'Model category commissions, shipping brackets, and return costs accurately before discounting any SKU.', 'blog.html#trendyol-stopaj-kar'],
        ['Strategy & Tax', '4 min', 'Multi-Marketplace Arbitrage & Weekly Tax Vaults', 'Compare Shopify, Amazon, and Etsy net profit per SKU and ring-fence VAT & tax cash automatically.', 'blog.html#coklu-pazaryeri-kokpit'],
      ],
      featuresTag: 'OPS MODULE SUITE',
      featuresHead: 'Every unit-economics lever in one cockpit.',
      featuresSub: 'From live order sync to tax reserve projections, ad ROAS thresholds, and AI founder digests — every live module works together.',
      now: 'LIVE MODULE',
      planned: 'LIVE SYNC',
      features: [
        ['AI Finance Coach & Ledger', 'Log entries in plain language and run automated margin, expense, and cashflow audits.', 1, 'coach'],
        ['AI Pricing & ROAS Simulator', 'Calculate unit profit margin, suggested pricing, and break-even ROAS before scaling ads.', 1, 'roas'],
        ['AI Customer & Campaign Studio', 'Generate tailored VIP, 2nd-order, and win-back SMS + email campaigns in one click.', 1, 'campaign'],
        ['AI Summary, PDF & Excel Reports', 'Export multi-currency PDF/Excel files plus a ready-to-share AI executive narrative.', 1, 'report'],
        ['AI 30-Day Forecast & Action Plan', 'Get prioritized weekly founder tasks and concrete 30-day growth levers.', 1, 'forecast'],
        ['AI Ad Budget & Risk Radar', 'Optimize Meta/Google/TikTok budget splits and catch margin erosion signals early.', 1, 'radar'],
        ['Multi-Marketplace Live Sync', 'Sync Shopify, Amazon SP-API, Etsy v3, Trendyol, Hepsiburada & WooCommerce orders and photos together.', 1, 'sync'],
        ['SKU Net Profit & Morning Digest', 'Track true net profit after COGS, fees & ads, with daily Email, Telegram or Slack digests.', 1, 'sku'],
      ],
      calcTag: 'QUICK SIMULATION',
      calcHead: 'Stress-test your margin in seconds.',
      calcSub: 'Enter revenue and basic costs for an instant profit readout. Need VAT, return rate, and Break-Even ROAS? Open the full interactive calculators.',
      calcFullBtn: 'Open Break-Even ROAS & Tax Calculators →',
      revenue: 'Total revenue',
      product: 'Product costs (COGS)',
      ads: 'Advertising spend',
      other: 'Other expenses',
      profit: 'Estimated net profit',
      margin: 'Estimated net margin',
      calcNote: 'Formula: revenue − product costs − advertising − other expenses. Calculated locally in your browser; excludes tax unless modeled in the full tax calculator.',
      compareTag: 'POSITIONING & COMPARISON',
      compareHead: 'Built specifically for multi-channel net profit.',
      compareSub: 'A transparent overview based on public product focus areas and how teams combine marketplaces with AI unit economics.',
      compareCols: ['Platform', 'Primary focus', 'Best fit for'],
      compareBadge: 'MULTI-CHANNEL + AI',
      compare: [
        ['OPS Intelligence', 'Multi-marketplace net profit, Meta/Google/TikTok ROAS, Tax Vault & AI Finance Coach', 'E-commerce brands unifying Shopify, Amazon, Etsy, Trendyol, Hepsiburada & WooCommerce inside one net-profit cockpit.'],
        ['Shopify Analytics', 'Native single-store sales, visitor and checkout dashboards', 'Reviewing native traffic and sales inside a single Shopify store.'],
        ['Triple Whale', 'Enterprise ad attribution and pixel modeling', 'High-spend Shopify-only marketing teams with large paid social budgets.'],
        ['Polar Analytics', 'Custom BI warehouse and multi-source reporting', 'Larger enterprises with dedicated analysts building custom data pipelines.'],
      ],
      sources: 'Public product documentation',
      trustTag: 'SECURITY ARCHITECTURE & USE CASES',
      trustHead: 'Enterprise-grade trust. Measurable profit.',
      trustSub: 'Instead of fictional star ratings or made-up testimonials, explore our security guarantees and concrete multi-channel workflows.',
      trustPillars: [
        ['shield', 'Read-Only Store Permissions', 'Official OAuth and marketplace API integrations only request read-only access for orders, catalog, and inventory — never modifying live listings or themes.'],
        ['lock', 'AES-256 Encrypted Isolation', 'All store tokens and ad credentials live in encrypted vaults. Your merchant data is never sold or used for cross-account ad targeting.'],
        ['check', 'GDPR Compliant & 14-Day Guarantee', 'Disconnect any channel or permanently delete workspace data anytime. Transparent pricing backed by a 14-day refund guarantee.'],
      ],
      scenarioLabel: 'WORKFLOW SCENARIO',
      scenariosHead: 'Concrete Multi-Marketplace Scenarios',
      scenarios: [
        ['Shopify + Marketplace · Beauty DTC', '+12.4% Channel Margin Arbitrage', 'Compare net margin per SKU after commissions, shipping, and returns across channels, then shift ad spend toward the higher-margin storefront.'],
        ['Amazon EU + Shopify + Meta Ads', 'Stop Unprofitable Campaigns Early', 'Combine variant-level return rates with live ad CPA so campaigns dipping below break-even ROAS are flagged immediately by Risk Radar.'],
        ['Etsy + WooCommerce · Multi-Currency', 'Unified FX & Monthly Tax Reserve', 'Consolidate USD, EUR, and TRY orders automatically and calculate monthly tax vault set-aside targets without manual spreadsheets.'],
      ],
    },
    de: {
      mpEyebrow: 'UNTERSTÜTZTE MARKTPLÄTZE & PLATTFORMEN',
      mpHead: 'Welche Plattformen werden unterstützt?',
      mpSub: 'OPS Intelligence verbindet sich direkt mit führenden E-Commerce-Systemen für Bestellungen, Produktfotos, Bestand & echten Nettogewinn.',
      mpCta: 'Shop jetzt verbinden →',
      mpExtraLbl: 'Integrierte Werbe- & Berichts-Kanäle:',
      mpCards: [
        ['Shopify', '#15803d', '1-Klick OAuth', 'Bestellungen, Produktfotos, Varianten-COGS & Versandstatus'],
        ['Trendyol', '#ea580c', 'Seller API', 'Bestellpakete, freigegebene Produktfotos & Retourenanalyse'],
        ['Amazon', '#b45309', 'SP-API (EU/TR · NA · FE)', 'Amazon-Bestellungen & Listings per LWA OAuth Token'],
        ['Etsy', '#c2410c', 'Open API v3', 'Shop-Belege (Receipts), Versandkosten & aktive Produktbilder'],
        ['Hepsiburada', '#9a3412', 'Merchant API', 'OMS-Bestellungen, Lieferpakete & Live-Lagerbestand'],
        ['WooCommerce', '#6d28d9', 'REST API v3', 'WordPress-Shop-Bestellungen, SKUs & Kundendaten'],
      ],
      navCompare: 'Vergleich',
      navTrust: 'Sicherheit & Praxis',
      navBlog: 'Blog',
      blogTag: 'GUIDES & RENTABILITÄTS-BLOG',
      blogHead: 'Praxisleitfäden für echten E-Commerce-Nettogewinn.',
      blogSub: 'Klare Formeln für Break-Even-ROAS, Marktplatzgebühren, Kanal-Arbitrage und automatische Steuerrücklagen.',
      blogAllBtn: 'Alle 6 Leitfäden lesen →',
      blogReadMore: 'Beitrag lesen →',
      blogPosts: [
        ['Ads & ROAS', '4 Min.', 'Break-Even-ROAS exakt berechnen', 'Warum ein hoher ROAS im Werbekonto nach COGS, Versand und Retouren trotzdem Geld verlieren kann.', 'blog.html#basabas-roas'],
        ['Marktplätze', '5 Min.', 'Marktplatz-Marge: Versandstufen & Gebühren im Blick', 'Provisionen, Versandgewichte und Retourenkosten pro Artikel korrekt kalkulieren.', 'blog.html#trendyol-stopaj-kar'],
        ['Strategie & Steuer', '4 Min.', 'Multi-Kanal-Arbitrage & Steuerrücklagen-System', 'Shopify, Amazon und Etsy pro SKU vergleichen und MwSt.-Zahllasten sauber zurücklegen.', 'blog.html#coklu-pazaryeri-kokpit'],
      ],
      featuresTag: 'OPS MODUL-SUITE',
      featuresHead: 'Jede Marge und Kennzahl in einem Cockpit.',
      featuresSub: 'Vom Bestellsync über Steuerrücklagen bis zu Break-Even-ROAS und KI-Berichten arbeiten alle Live-Module Hand in Hand.',
      now: 'LIVE-MODUL',
      planned: 'LIVE-SYNC',
      features: [
        ['KI-Finanzcoach & Buchhaltung', 'Erfassen Sie Buchungen sprachlich und prüfen Sie Margen sowie Cashflow-Schwellen.', 1, 'coach'],
        ['KI-Preis- & ROAS-Simulator', 'Berechnen Sie Stückmarge, optimalen Preis und Break-Even-ROAS vor der Skalierung.', 1, 'roas'],
        ['KI-Kunden- & Kampagnenstudio', 'Erstellen Sie sofort SMS- & E-Mail-Kampagnen für VIP-, Wiederkauf- und Rückgewinnungssegmente.', 1, 'campaign'],
        ['KI-Summary, PDF- & Excel-Berichte', 'Exportieren Sie PDF/Excel inklusive fertiger Management-Zusammenfassung.', 1, 'report'],
        ['KI-30-Tage-Prognose & Aktionsplan', 'Erhalten Sie priorisierte Wochenaufgaben und konkrete Wachstumshebel.', 1, 'forecast'],
        ['KI-Werbebudget & Risikoradar', 'Verteilen Sie Budgets optimal auf Meta, Google & TikTok und erkennen Sie Risiken früh.', 1, 'radar'],
        ['Multi-Marktplatz Live-Sync', 'Verbinden Sie Shopify, Amazon SP-API, Etsy v3, Trendyol, Hepsiburada & WooCommerce in einem Panel.', 1, 'sync'],
        ['SKU-Nettogewinn & Morgenbericht', 'Echter Gewinn nach COGS, Gebühren & Werbung — täglich per E-Mail, Telegram oder Slack.', 1, 'sku'],
      ],
      calcTag: 'SCHNELLRECHNER',
      calcHead: 'Testen Sie Ihre Gewinnmarge sofort.',
      calcSub: 'Geben Sie Umsatz und Kosten für eine schnelle Vorschau ein. Für MwSt., Retouren und Break-Even-ROAS nutzen Sie den vollständigen Rechner.',
      calcFullBtn: 'Break-Even-ROAS & Steuerrechner öffnen →',
      revenue: 'Gesamtumsatz',
      product: 'Produktkosten (COGS)',
      ads: 'Werbekosten',
      other: 'Sonstige Ausgaben',
      profit: 'Geschätzter Nettogewinn',
      margin: 'Geschätzte Gewinnmarge',
      calcNote: 'Formel: Umsatz − Produktkosten − Werbung − sonstige Ausgaben. Berechnung erfolgt lokal im Browser und ersetzt keine Steuerberatung.',
      compareTag: 'POSITIONIERUNG & VERGLEICH',
      compareHead: 'Gebaut für echten Multi-Channel-Gewinn.',
      compareSub: 'Eine klare Übersicht basierend auf den öffentlichen Schwerpunkten der jeweiligen Plattformen.',
      compareCols: ['Plattform', 'Schwerpunkt', 'Optimal geeignet für'],
      compareBadge: 'MULTI-CHANNEL + KI',
      compare: [
        ['OPS Intelligence', 'Multi-Marktplatz-Nettogewinn, Meta/Google/TikTok ROAS, Steuerrücklagen & KI-Coach', 'E-Commerce-Marken, die Shopify, Amazon, Etsy, Trendyol, Hepsiburada & WooCommerce in einem Cockpit bündeln.'],
        ['Shopify Analytics', 'Native Shopdaten für einzelne Shopify-Shops', 'Auswertung von Umsatz und Besuchern innerhalb eines einzelnen Shopify-Shops.'],
        ['Triple Whale', 'Enterprise-Werbeattribution & Pixel-Tracking', 'Große Shopify-Teams mit hohen bezahlten Social-Media-Budgets.'],
        ['Polar Analytics', 'Individuelle BI-Datenpipelines', 'Größere Unternehmen mit eigenem Datenanalysten-Team.'],
      ],
      sources: 'Öffentliche Produktdokumentation',
      trustTag: 'SICHERHEITSARCHITEKTUR & PRAXIS',
      trustHead: 'Verifizierbare Sicherheit statt Scheinzahlen.',
      trustSub: 'Statt fiktiver Sternebewertungen finden Sie hier unsere konkreten Sicherheitsgarantien und realen Multi-Channel-Abläufe.',
      trustPillars: [
        ['shield', 'Reiner Lesezugriff (Read-Only)', 'Offizielle OAuth- und Marktplatz-APIs lesen ausschließlich Bestell-, Produkt- und Bestandsdaten — ohne Ihren Live-Shop jemals zu verändern.'],
        ['lock', 'AES-256-Verschlüsselung', 'Alle API-Schlüssel und Shop-Token liegen verschlüsselt vor. Ihre Händlerdaten werden weder verkauft noch für Drittwerbung genutzt.'],
        ['check', 'DSGVO-konform & 14-Tage-Garantie', 'Trennen Sie Shops jederzeit mit einem Klick. Alle Tarife sind transparent und beinhalten eine 14-tägige Geld-zurück-Garantie.'],
      ],
      scenarioLabel: 'PRAXISSZENARIO',
      scenariosHead: 'Messbare Multi-Marktplatz-Szenarien',
      scenarios: [
        ['Shopify + Marktplatz · Beauty-Marke', '+12,4 % Kanal-Margenarbitrage', 'Nettomargen pro SKU nach Gebühren, Versand und Retouren vergleichen und Werbebudgets gezielt in den profitableren Kanal lenken.'],
        ['Amazon EU + Shopify + Meta Ads', 'Verlustkampagnen früh stoppen', 'Varianten-Retourenquote mit Live-CPA kombinieren, damit Kampagnen unter dem Break-Even-ROAS sofort vom Risikoradar markiert werden.'],
        ['Etsy + WooCommerce · Mehrwährung', 'Automatische Währung & Steuerrücklage', 'USD-, EUR- und TRY-Bestellungen automatisch konsolidieren und monatliche Steuerrücklagen präzise planen.'],
      ],
    },
  };

  const pick = () => copy[localStorage.getItem('ops-language')] || copy.tr;
  const nav = document.querySelector('.navlinks');
  const compareLink = document.createElement('a');
  const trustLink = document.createElement('a');
  const blogLink = document.createElement('a');
  compareLink.href = '#compare';
  trustLink.href = '#trust';
  blogLink.href = 'blog.html';
  const moreMenu = document.querySelector('.nav-more-menu');
  if (moreMenu) {
    moreMenu.append(compareLink, trustLink);
    if (!moreMenu.querySelector('a[href="blog.html"]')) moreMenu.append(blogLink);
  } else if (nav) {
    const pricingLink = nav.querySelector('a[href="#pricing"]');
    if (pricingLink) {
      nav.insertBefore(compareLink, pricingLink);
      nav.insertBefore(trustLink, pricingLink);
      nav.insertBefore(blogLink, pricingLink);
    } else {
      nav.append(compareLink, trustLink, blogLink);
    }
  }

  const root = document.createElement('div');
  document.querySelector('#pricing')?.before(root);

  const mpRoot = document.createElement('section');
  mpRoot.id = 'pazaryerleri';
  mpRoot.className = 'mk-mp-wrap';
  const marqueeEl = document.querySelector('.strip');
  if (marqueeEl) marqueeEl.after(mpRoot);
  else document.querySelector('#ozellikler')?.before(mpRoot);

  const style = document.createElement('style');
  style.textContent = `
    .mk-wrap{padding:92px 6%;max-width:1380px;margin:auto}
    .mk-mp-wrap{padding:76px 6% 36px;max-width:1380px;margin:auto}
    .mk-mp-head{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;flex-wrap:wrap}
    .mk-mp-wrap h2{font:400 clamp(38px,4.2vw,56px)/1.06 'Instrument Serif',Georgia,serif;letter-spacing:-.035em;margin:10px 0 8px}
    .mk-mp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:28px}
    .mk-mp-card{background:#fff;border:1px solid #e6dfd2;border-radius:16px;padding:22px;transition:transform .2s,box-shadow .2s,border-color .2s;display:grid;gap:8px}
    .mk-mp-card:hover{transform:translateY(-3px);box-shadow:0 14px 32px rgba(68,53,27,.08);border-color:#d4ac5c}
    .mk-mp-top{display:flex;justify-content:space-between;align-items:center;gap:10px}
    .mk-mp-name{font-size:18px;font-weight:700;color:#171510;display:flex;align-items:center;gap:8px}
    .mk-mp-dot{width:10px;height:10px;border-radius:50%}
    .mk-mp-badge{font-size:11px;font-weight:700;padding:4px 10px;border-radius:99px;background:#eef8f0;color:#166534;border:1px solid #ccebd4}
    .mk-mp-card p{margin:0;font-size:13.5px;line-height:1.58;color:#6f6659}
    .mk-mp-foot{margin-top:18px;background:#171510;color:#f5efe4;border-radius:14px;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;font-size:13px}
    .mk-mp-pills{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .mk-mp-pills span{background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.15);padding:4px 10px;border-radius:99px;font-size:12px;color:#f4d482;font-weight:600}
    .mk-wrap h2{font:400 clamp(40px,4.5vw,60px)/1.08 'Instrument Serif',Georgia,serif;letter-spacing:-.035em;margin:14px 0}
    .mk-sub{color:#756c60;line-height:1.7;max-width:700px}
    .mk-features{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:36px}
    .mk-feature{border:1px solid #e7e0d4;background:#fff;border-radius:16px;padding:24px;display:flex;flex-direction:column;transition:transform .2s,box-shadow .2s,border-color .2s}
    .mk-feature-top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:18px}
    .mk-feature h3{font-size:16.5px;margin:0 0 8px;color:#171510}
    .mk-feature p{font-size:13.5px;line-height:1.62;color:#756d61;margin:0}
    .mk-status{font-size:10px;letter-spacing:.9px;font-weight:700;color:#8c631c;background:#f7efe0;border:1px solid #ead8b5;padding:4px 9px;border-radius:99px}
    .mk-calc{background:linear-gradient(155deg,#1a1711 0%,#12100c 100%);color:white;border-radius:20px;padding:44px;display:grid;grid-template-columns:1fr 1fr;gap:42px;margin:76px 0 0;border:1px solid #352d1f;box-shadow:0 24px 60px rgba(20,17,11,.16)}
    .mk-calc h2{color:white}
    .mk-calc .mk-sub{color:#c6bbab;margin-bottom:22px}
    .mk-calc-cta{display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:99px;background:rgba(232,184,75,.14);border:1px solid rgba(232,184,75,.38);color:#f3cb6c;font-size:13px;font-weight:700;text-decoration:none}
    .mk-calc-cta:hover{background:#e8b84b;color:#171510}
    .mk-form{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .mk-form label{display:block;color:#d4c8b5;font-size:13px}
    .mk-form input{display:block;width:100%;background:#fff;color:#171510;border:0;border-radius:9px;padding:12px;margin-top:7px;font:inherit}
    .mk-result{grid-column:1/-1;border-top:1px solid rgba(255,255,255,.14);padding-top:18px;display:flex;justify-content:space-between;gap:15px}
    .mk-result strong{display:block;font-size:26px;color:#e8bd68;margin-top:4px}
    .mk-disclaimer{grid-column:1/-1;color:#aea495;font-size:12px;line-height:1.6;margin:0}
    .mk-compare-wrap{overflow-x:auto;border:1px solid #e7e0d4;border-radius:16px;margin-top:30px;box-shadow:0 12px 30px rgba(33,26,14,.04)}
    .mk-table{width:100%;min-width:680px;border-collapse:collapse;text-align:left;background:white}
    .mk-table th,.mk-table td{padding:18px 20px;border-bottom:1px solid #eee8df;vertical-align:top;line-height:1.6}
    .mk-table th{font-size:11.5px;text-transform:uppercase;letter-spacing:1px;color:#8b7b63;background:#f8f6f1}
    .mk-table td:first-child{font-weight:700;width:21%}
    .mk-table td{font-size:14px;color:#3c362c}
    .mk-table tr.is-ops{background:#fcf9f1}
    .mk-ops-pill{display:inline-block;margin-top:6px;font-size:10px;letter-spacing:.8px;font-weight:700;padding:3px 8px;border-radius:99px;background:#171510;color:#e8b84b}
    .mk-sources{font-size:13px;color:#7c6d59;margin-top:14px}
    .mk-sources a{color:#966d29;text-decoration:underline;margin-right:16px}
    .mk-trust-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:28px}
    .mk-trust-card{background:#171510;color:#f5efe4;border:1px solid #352d1f;border-radius:16px;padding:24px}
    .mk-trust-card .trust-ico{background:rgba(232,184,75,.12);border-color:rgba(232,184,75,.35);margin-bottom:16px}
    .mk-trust-card h3{font-size:17px;margin:0 0 8px;color:#fff}
    .mk-trust-card p{font-size:13.5px;line-height:1.62;color:#beb4a3;margin:0}
    .mk-scenarios-title{font-size:13px;letter-spacing:1.2px;text-transform:uppercase;color:#9e732b;font-weight:700;margin:38px 0 14px}
    .mk-scenarios{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
    .mk-scenario{border:1px solid #e7e0d4;background:#fff;border-radius:16px;padding:24px;display:flex;flex-direction:column;gap:10px}
    .mk-scenario-tag{font-size:10.5px;letter-spacing:1px;font-weight:700;color:#8b7b63}
    .mk-scenario h3{font-size:17px;margin:0;color:#171510}
    .mk-scenario .mk-delta{display:inline-block;align-self:flex-start;padding:4px 10px;border-radius:99px;background:#eef8f0;color:#166534;font-size:12px;font-weight:700}
    .mk-scenario p{font-size:13.5px;line-height:1.62;color:#756d61;margin:0}
    .mk-scenario small{margin-top:auto;font-size:12px;color:#9a8f7e;font-weight:600}
    .mk-blog-head{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;flex-wrap:wrap}
    .mk-blog-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:28px}
    .mk-blog-card{border:1px solid #e7e0d4;background:#fff;border-radius:16px;padding:24px;display:flex;flex-direction:column;gap:10px;text-decoration:none;color:inherit;transition:transform .2s,box-shadow .2s,border-color .2s}
    .mk-blog-card:hover{transform:translateY(-3px);box-shadow:0 14px 32px rgba(68,53,27,.08);border-color:#d4ac5c}
    .mk-blog-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px;font-weight:700;color:#8c631c;text-transform:uppercase;letter-spacing:.08em}
    .mk-blog-meta span.time{color:#8e8476;text-transform:none;letter-spacing:0}
    .mk-blog-card h3{font-size:17.5px;line-height:1.3;margin:0;color:#171510}
    .mk-blog-card p{font-size:13.5px;line-height:1.62;color:#756d61;margin:0}
    .mk-blog-more{margin-top:auto;padding-top:10px;font-size:13px;font-weight:700;color:#9a702a}
    @media(max-width:1050px){.navlinks{display:none}}
    @media(max-width:900px){.mk-mp-grid,.mk-features,.mk-trust-grid,.mk-scenarios,.mk-blog-grid{grid-template-columns:repeat(2,1fr)}.mk-calc{grid-template-columns:1fr;gap:22px}}
    @media(max-width:600px){.mk-mp-wrap{padding:52px 20px 24px}.mk-wrap{padding:65px 20px}.mk-mp-grid,.mk-features,.mk-trust-grid,.mk-scenarios,.mk-blog-grid,.mk-form{grid-template-columns:1fr}.mk-calc{padding:25px}.mk-result,.mk-disclaimer{grid-column:auto}}
  `;
  document.head.append(style);

  const values = { revenue: '10000', product: '3500', ads: '1500', other: '1000' };

  function render() {
    const c = pick();
    compareLink.textContent = c.navCompare;
    trustLink.textContent = c.navTrust;
    blogLink.textContent = c.navBlog;

    if (mpRoot && c.mpCards) {
      mpRoot.innerHTML = `
        <div class="mk-mp-head">
          <div>
            <div class="eyebrow">${c.mpEyebrow}</div>
            <h2>${c.mpHead}</h2>
            <p class="mk-sub" style="margin:0">${c.mpSub}</p>
          </div>
          <a class="btn black" href="app.html?auth=register">${c.mpCta}</a>
        </div>
        <div class="mk-mp-grid">
          ${c.mpCards.map((m) => `
            <article class="mk-mp-card">
              <div class="mk-mp-top">
                <span class="mk-mp-name"><i class="mk-mp-dot" style="background:${m[1]}"></i>${m[0]}</span>
                <span class="mk-mp-badge">${m[2]}</span>
              </div>
              <p>${m[3]}</p>
            </article>
          `).join('')}
        </div>
        <div class="mk-mp-foot">
          <span>${c.mpExtraLbl}</span>
          <div class="mk-mp-pills"><span>Meta Ads</span><span>Google Ads</span><span>TikTok Ads</span><span>Email</span><span>Telegram</span><span>Slack</span></div>
        </div>
      `;
    }

    root.innerHTML = `
      <section class="mk-wrap" id="more-features">
        <div class="eyebrow">${c.featuresTag}</div>
        <h2>${c.featuresHead}</h2>
        <p class="mk-sub">${c.featuresSub}</p>
        <div class="mk-features">
          ${c.features.map((f) => `
            <article class="mk-feature">
              <div class="mk-feature-top">
                <span class="mk-ico">${ICONS[f[3]] || ICONS.coach}</span>
                <span class="mk-status">${f[2] ? c.now : c.planned}</span>
              </div>
              <h3>${f[0]}</h3>
              <p>${f[1]}</p>
            </article>
          `).join('')}
        </div>
        <div class="mk-calc">
          <div>
            <div class="eyebrow">${c.calcTag}</div>
            <h2>${c.calcHead}</h2>
            <p class="mk-sub">${c.calcSub}</p>
            <a class="mk-calc-cta" href="calculators.html">${c.calcFullBtn}</a>
          </div>
          <div class="mk-form">
            ${['revenue', 'product', 'ads', 'other'].map((key) => `
              <label>${c[key]} <span class="mk-currency"></span>
                <input type="number" min="0" step="any" inputmode="decimal" data-calc="${key}" value="${values[key]}">
              </label>
            `).join('')}
            <div class="mk-result">
              <div>${c.profit}<strong id="mk-profit">—</strong></div>
              <div>${c.margin}<strong id="mk-margin">—</strong></div>
            </div>
            <p class="mk-disclaimer">${c.calcNote}</p>
          </div>
        </div>
      </section>

      <section class="mk-wrap" id="compare">
        <div class="eyebrow">${c.compareTag}</div>
        <h2>${c.compareHead}</h2>
        <p class="mk-sub">${c.compareSub}</p>
        <div class="mk-compare-wrap">
          <table class="mk-table">
            <thead>
              <tr>${c.compareCols.map((v) => `<th scope="col">${v}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${c.compare.map((r, idx) => `
                <tr class="${idx === 0 ? 'is-ops' : ''}">
                  <td>${r[0]}${idx === 0 ? `<br><span class="mk-ops-pill">${c.compareBadge}</span>` : ''}</td>
                  <td>${r[1]}</td>
                  <td>${r[2]}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="mk-sources">${c.sources}:
          <a href="https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports" target="_blank" rel="noopener">Shopify</a>
          <a href="https://www.triplewhale.com/blog/ecommerce-dashboard" target="_blank" rel="noopener">Triple Whale</a>
          <a href="https://www.polaranalytics.com/post/advanced-flexible-bi-for-ecommerce-brands" target="_blank" rel="noopener">Polar Analytics</a>
        </div>
      </section>

      <section class="mk-wrap" id="trust">
        <div class="eyebrow">${c.trustTag}</div>
        <h2>${c.trustHead}</h2>
        <p class="mk-sub">${c.trustSub}</p>
        <div class="mk-trust-grid">
          ${c.trustPillars.map((p) => `
            <article class="mk-trust-card">
              <div class="trust-ico">${ICONS[p[0]] || ICONS.shield}</div>
              <h3>${p[1]}</h3>
              <p>${p[2]}</p>
            </article>
          `).join('')}
        </div>
        <div class="mk-scenarios-title">${c.scenariosHead}</div>
        <div class="mk-scenarios">
          ${c.scenarios.map((s) => `
            <article class="mk-scenario">
              <span class="mk-scenario-tag">${c.scenarioLabel}</span>
              <h3>${s[0]}</h3>
              <span class="mk-delta">${s[1]}</span>
              <p>${s[2]}</p>
            </article>
          `).join('')}
        </div>
      </section>

      <section class="mk-wrap" id="blog">
        <div class="mk-blog-head">
          <div>
            <div class="eyebrow">${c.blogTag}</div>
            <h2>${c.blogHead}</h2>
            <p class="mk-sub" style="margin:0">${c.blogSub}</p>
          </div>
          <a class="btn outline" href="blog.html">${c.blogAllBtn}</a>
        </div>
        <div class="mk-blog-grid">
          ${c.blogPosts.map((b) => `
            <a class="mk-blog-card" href="${b[4]}">
              <div class="mk-blog-meta">
                <span>${b[0]}</span>
                <span class="time">${b[1]}</span>
              </div>
              <h3>${b[2]}</h3>
              <p>${b[3]}</p>
              <span class="mk-blog-more">${c.blogReadMore}</span>
            </a>
          `).join('')}
        </div>
      </section>
    `;

    root.querySelectorAll('[data-calc]').forEach((el) => {
      el.addEventListener('input', () => {
        values[el.dataset.calc] = el.value;
        calculate();
      });
    });
    calculate();
  }

  function calculate() {
    const currency = window.opsFx?.currency() || 'TRY';
    root.querySelectorAll('.mk-currency').forEach((x) => { x.textContent = `(${currency})`; });
    const invalid = Object.values(values).some((v) => v !== '' && (!Number.isFinite(Number(v)) || Number(v) < 0));
    if (invalid) {
      root.querySelector('#mk-profit').textContent = '—';
      root.querySelector('#mk-margin').textContent = '—';
      return;
    }
    const n = (k) => Number(values[k]) || 0;
    const revenue = n('revenue');
    const profit = revenue - n('product') - n('ads') - n('other');
    const lang = localStorage.getItem('ops-language') || 'tr';
    const locale = ({ tr: 'tr-TR', en: 'en-US', de: 'de-DE' })[lang] || 'tr-TR';
    root.querySelector('#mk-profit').textContent = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(profit);
    root.querySelector('#mk-margin').textContent = revenue > 0
      ? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(profit / revenue)
      : '—';
  }

  render();
  document.addEventListener('ops-language-change', render);
  document.addEventListener('ops-fx-change', calculate);
})();
