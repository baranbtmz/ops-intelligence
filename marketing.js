/* Home page behaviour: language, currency, the story beside the 3D scene, the product tabs and the content sections.
 * Sample figures come from home-model.js only. The 3D scene (home-scene.js) loads after the page is readable.
 */
(() => {
  const copy = {
    tr: {
      mpHead: 'Hangi platformlarda geçerli?',
      mpSub: 'OPS Intelligence; sipariş, ürün görseli, stok hızı ve gerçek net kâr hesabını tek kokpitte birleştirmek için önde gelen e-ticaret altyapılarıyla doğrudan çalışır.',
      mpCta: 'Mağazanı Bağla',
      mpExtraLbl: 'Entegre Reklam & Sabah Özeti Kanalları:',
      mpCards: [
        ['Shopify', '#15803d', 'Tek Tık OAuth', 'Siparişler, ürün görselleri, varyant maliyeti ve iade verileri'],
        ['Trendyol', '#ea580c', 'Seller API', 'Sipariş paketleri, onaylı ürünler, görseller ve iade oranları'],
        ['Amazon', '#b45309', 'SP-API (EU/TR · NA · FE)', 'LWA ile Amazon siparişleri, kalemleri ve katalog listeleri'],
        ['Etsy', '#c2410c', 'Open API v3', 'Etsy mağaza fişleri (receipts), kargo bedeli ve aktif listeler'],
        ['Hepsiburada', '#9a3412', 'Merchant API', 'OMS siparişleri, teslim edilen paketler ve güncel stok/fiyat'],
        ['WooCommerce', '#6d28d9', 'REST API v3', 'WordPress mağazalarının sipariş, ürün ve müşteri verileri'],
      ],
      navCompare: 'Karşılaştır',
      navTrust: 'Güven & Senaryolar',
      navBlog: 'Blog',
      blogHead: 'E-ticarette net kâr ve büyüme rehberleri.',
      blogSub: 'Başabaş ROAS formülleri, Trendyol %1 stopaj analizi, Etsy komisyon hesabı ve vergi kasası yönetimini adım adım inceleyin.',
      blogAllBtn: 'Tüm Yazıları Gör (6 Rehber)',
      blogReadMore: 'Rehberi Oku',
      blogPosts: [
        ['Reklam & ROAS', '4 dk', 'Başabaş ROAS (Break-Even ROAS) Nasıl Hesaplanır?', 'Reklam panelinizde yüksek görünen ROAS rakamının COGS, KDV ve iade sonrası neden zarar ettirebileceğini formülle görün.', 'blog.html#basabas-roas'],
        ['Pazaryerleri', '5 dk', 'Trendyol & Hepsiburada’da %1 Stopaj ve Net Kâr Hesabı', 'Kategori komisyonu, desi kargo baremi ve %1 e-ticaret stopajını düşerek gerçek birim net kârınızı doğru hesaplayın.', 'blog.html#trendyol-stopaj-kar'],
        ['Strateji & Vergi', '4 dk', 'Çoklu Pazaryeri Kanal Arbitrajı ve Vergi Kasası Modeli', 'Shopify, Amazon, Etsy ve Trendyol’da hangi SKU hangi kanalda daha fazla net kâr bırakıyor?', 'blog.html#coklu-pazaryeri-kokpit'],
      ],
      featuresHead: 'Bir mağazanın her sorusu için bir araç.',
      featuresSub: 'Sipariş verisinden vergi rezervine, reklam ROAS analizinden AI aksiyon planına kadar tüm canlı modüller aynı çalışma alanında.',
      features: [
        ['AI Finans Koçu & İşlem Kaydı', 'Doğal dilde gelir-gider ekleyin, marj denetimi ve nakit akışı başabaş analizi çalıştırın.', 'ask'],
        ['AI Fiyatlandırma & ROAS Simülatörü', 'Birim maliyet, kargo ve reklam yüküne göre ideal fiyat ve minimum ROAS eşiğini hesaplayın.', 'simulator'],
        ['AI Müşteri & Kampanya Stüdyosu', 'Tek tıkla VIP, tekrar alım ve geri kazanım segmentleri için hazır SMS + e-posta üretin.', 'customer'],
        ['AI Rapor Özeti, PDF & Excel', 'Çoklu dövizli PDF ve Excel raporlarının yanı sıra tek tıkla yönetici özeti paylaşın.', 'reports'],
        ['AI 30 Günlük Tahmin & Aksiyon Planı', 'Haftalık 3 öncelikli görev ve aylık büyüme kaldıraçlarını gerçek verinizden çıkarın.', 'forecasting'],
        ['AI Reklam Bütçesi & Risk Radarı', 'Meta, Google, TikTok bütçe dağılımını optimize edin; kâr erimesi risklerini erken görün.', 'marketing'],
        ['Çoklu Mağaza & Pazaryeri Sync', 'Shopify, Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce sipariş ve stoklarını birleştirin.', 'community'],
        ['SKU Net Kâr & Sabah Özeti', 'Ürün maliyeti, kargo ve komisyonu düşerek gerçek net kârı görün; her sabah E-posta, Telegram veya Slack özeti alın.', 'product'],
      ],
      calcHead: 'Kendi rakamlarınızla deneyin.',
      calcSub: 'Temel gelir ve maliyet kalemlerinizi girerek yaklaşık net kâr görün. Detaylı KDV, kargo ve başabaş ROAS hesabı için tam hesaplayıcıları açabilirsiniz.',
      calcFullBtn: 'Başabaş ROAS & Vergi Hesaplayıcıları',
      revenue: 'Toplam gelir',
      product: 'Ürün maliyeti',
      ads: 'Reklam gideri',
      other: 'Diğer giderler',
      profit: 'Tahmini net kâr',
      margin: 'Tahmini kâr marjı',
      calcNote: 'Formül: gelir − ürün maliyeti − reklam gideri − diğer giderler. Hesaplama tarayıcı içinde anlık yapılır; kaydedilmez ve resmi muhasebe raporu yerine geçmez.',
      compareHead: 'OPS diğerlerinden nerede ayrılıyor?',
      compareSub: 'Aşağıdaki özet, platformların kamuya açık ürün odaklarını ve çoklu pazaryeri + AI kârlılık ihtiyacına göre konumlanmasını özetler.',
      compareCols: ['Platform', 'Temel odak', 'Kimin için en uygun?'],
      compareBadge: 'Çoklu kanal ve yapay zekâ',
      compare: [
        ['OPS Intelligence', 'Çoklu pazaryeri gerçek net kârı, Meta/Google/TikTok ROAS, Vergi Kasası ve AI Finans Koçu', 'Shopify, Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce verilerini tek kârlılık kokpitinde yönetmek isteyen markalar için.'],
        ['Shopify Analytics', 'Mağaza içi temel satış, ziyaretçi ve sipariş panoları', 'Yalnızca tek bir Shopify mağazasının ham satış ve trafik verisini izlemek için.'],
        ['Triple Whale', 'Büyük bütçeli reklam ilişkilendirme (attribution) ve piksel takibi', 'Genellikle yalnızca Shopify ve yüksek aylık reklam harcamasına sahip büyük ABD ekipleri için.'],
        ['Polar Analytics', 'Özel veri ambarı ve çok kaynaklı kurumsal BI bağlayıcıları', 'Kendi veri analisti ekibine sahip, özel BI boru hattı kuran büyük ölçekli şirketler için.'],
      ],
      sources: 'Kamuya açık ürün kaynakları',
      trustHead: 'Verileriniz sizde kalır.',
      trustSub: 'Bağlanmadan önce neye izin verdiğinizi bilin.',
      trustPillars: [
        ['shield', 'Shopify’da yalnızca okur', 'Resmi Shopify bağlantısı sipariş, ürün, stok, kargo ve müşteri verisini okuma izni ister. Yazma izni istemediği için mağazanızda hiçbir şeyi değiştiremez.'],
        ['lock', 'Şifreli aktarım ve depolama', 'Bağlantılar TLS ile, veritabanı ve yedekler diskte şifreli tutulur. Verileriniz satılmaz ve reklam hedeflemesi için kullanılmaz.'],
        ['check', 'Çıkış sizin elinizde', 'Mağaza bağlantısını istediğiniz an kesebilir, KVKK ve GDPR kapsamında verilerinizin silinmesini isteyebilirsiniz. Ödemeden sonraki 14 gün içinde iade talep edebilirsiniz.'],
      ],
      scenarioLabel: 'Örnek akış',
      scenariosHead: 'OPS günlük işte nasıl kullanılır?',
      scenarios: [
        ['Shopify + Trendyol · Kozmetik & Bakım', 'Aynı ürün hangi kanalda daha kârlı?', 'Aynı SKU’nun komisyon, kargo ve iade kesintileri düştükten sonraki net kârı iki kanal arasında otomatik kıyaslanır; reklam bütçesi daha kârlı kanala yönlendirilir.'],
        ['Amazon EU + Shopify + Meta Ads', 'Zarar Eden Kampanyaları Durdurma', 'Varyant bazlı iade oranı ve gerçek CPA aynı ekranda birleştiğinde başabaş ROAS sınırının altında kalan kampanyalar aynı gün AI Risk Radarı tarafından işaretlenir.'],
        ['Etsy + WooCommerce + Çoklu Döviz', 'Otomatik Kur & Vergi Kasası', 'USD, EUR ve TRY satışlar güncel kurdan konsolide edilir; aylık tahmini vergi matrahı ve kenara ayrılması gereken nakit rezervi otomatik hesaplanır.'],
      ],
    },
    en: {
      mpHead: 'Which marketplaces work with OPS?',
      mpSub: 'OPS Intelligence connects directly with leading commerce ecosystems to unify orders, product photos, stock velocity, and true net profit.',
      mpCta: 'Connect Your Store',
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
      blogHead: 'Playbooks for true e-commerce net profit.',
      blogSub: 'Step-by-step formulas on Break-Even ROAS, marketplace fee breakdowns, channel arbitrage, and cashflow tax vaults.',
      blogAllBtn: 'Read All Guides (6)',
      blogReadMore: 'Read Guide',
      blogPosts: [
        ['Ads & ROAS', '4 min', 'How to Calculate Break-Even ROAS Without Losing Margin', 'Why a seemingly strong ad ROAS still drains cash once COGS, shipping, payment fees, and returns are deducted.', 'blog.html#basabas-roas'],
        ['Marketplaces', '5 min', 'Marketplace Fee Slabs, Shipping Tiers & 1% Withholding Tax', 'Model category commissions, shipping brackets, and return costs accurately before discounting any SKU.', 'blog.html#trendyol-stopaj-kar'],
        ['Strategy & Tax', '4 min', 'Multi-Marketplace Arbitrage & Weekly Tax Vaults', 'Compare Shopify, Amazon, and Etsy net profit per SKU and ring-fence VAT & tax cash automatically.', 'blog.html#coklu-pazaryeri-kokpit'],
      ],
      featuresHead: 'A tool for every question a store has.',
      featuresSub: 'From live order sync to tax reserve projections, ad ROAS thresholds, and AI founder digests, every live module works together.',
      features: [
        ['AI Finance Coach & Ledger', 'Log entries in plain language and run automated margin, expense, and cashflow audits.', 'ask'],
        ['AI Pricing & ROAS Simulator', 'Calculate unit profit margin, suggested pricing, and break-even ROAS before scaling ads.', 'simulator'],
        ['AI Customer & Campaign Studio', 'Generate tailored VIP, 2nd-order, and win-back SMS + email campaigns in one click.', 'customer'],
        ['AI Summary, PDF & Excel Reports', 'Export multi-currency PDF/Excel files plus a ready-to-share AI executive narrative.', 'reports'],
        ['AI 30-Day Forecast & Action Plan', 'Get prioritized weekly founder tasks and concrete 30-day growth levers.', 'forecasting'],
        ['AI Ad Budget & Risk Radar', 'Optimize Meta/Google/TikTok budget splits and catch margin erosion signals early.', 'marketing'],
        ['Multi-Marketplace Live Sync', 'Sync Shopify, Amazon SP-API, Etsy v3, Trendyol, Hepsiburada & WooCommerce orders and photos together.', 'community'],
        ['SKU Net Profit & Morning Digest', 'Track true net profit after COGS, fees & ads, with daily Email, Telegram or Slack digests.', 'product'],
      ],
      calcHead: 'Try it with your own numbers.',
      calcSub: 'Enter revenue and basic costs for an instant profit readout. Need VAT, return rate, and Break-Even ROAS? Open the full interactive calculators.',
      calcFullBtn: 'Open Break-Even ROAS & Tax Calculators',
      revenue: 'Total revenue',
      product: 'Product costs (COGS)',
      ads: 'Advertising spend',
      other: 'Other expenses',
      profit: 'Estimated net profit',
      margin: 'Estimated net margin',
      calcNote: 'Formula: revenue − product costs − advertising − other expenses. Calculated locally in your browser; excludes tax unless modeled in the full tax calculator.',
      compareHead: 'Where OPS differs from the others.',
      compareSub: 'A transparent overview based on public product focus areas and how teams combine marketplaces with AI unit economics.',
      compareCols: ['Platform', 'Primary focus', 'Best fit for'],
      compareBadge: 'Multi-channel and AI',
      compare: [
        ['OPS Intelligence', 'Multi-marketplace net profit, Meta/Google/TikTok ROAS, Tax Vault & AI Finance Coach', 'E-commerce brands unifying Shopify, Amazon, Etsy, Trendyol, Hepsiburada & WooCommerce inside one net-profit cockpit.'],
        ['Shopify Analytics', 'Native single-store sales, visitor and checkout dashboards', 'Reviewing native traffic and sales inside a single Shopify store.'],
        ['Triple Whale', 'Enterprise ad attribution and pixel modeling', 'High-spend Shopify-only marketing teams with large paid social budgets.'],
        ['Polar Analytics', 'Custom BI warehouse and multi-source reporting', 'Larger enterprises with dedicated analysts building custom data pipelines.'],
      ],
      sources: 'Public product documentation',
      trustHead: 'Your data stays yours.',
      trustSub: 'Know what you are allowing before you connect.',
      trustPillars: [
        ['shield', 'Read-only on Shopify', 'The official Shopify connection asks to read orders, products, stock, fulfilment and customers. It never asks for write access, so it cannot change your store.'],
        ['lock', 'Encrypted in transit and at rest', 'Connections use TLS; the database and its backups are encrypted on disk. Your data is never sold or used for ad targeting.'],
        ['check', 'Leaving is up to you', 'Disconnect a store at any time and ask for your data to be deleted under GDPR and KVKK. You can request a refund within 14 days of payment.'],
      ],
      scenarioLabel: 'Sample workflow',
      scenariosHead: 'How OPS fits into daily work',
      scenarios: [
        ['Shopify + Marketplace · Beauty DTC', 'Which channel earns more on the same product?', 'Compare net margin per SKU after commissions, shipping, and returns across channels, then shift ad spend toward the higher-margin storefront.'],
        ['Amazon EU + Shopify + Meta Ads', 'Stop Unprofitable Campaigns Early', 'Combine variant-level return rates with live ad CPA so campaigns dipping below break-even ROAS are flagged immediately by Risk Radar.'],
        ['Etsy + WooCommerce · Multi-Currency', 'Unified FX & Monthly Tax Reserve', 'Consolidate USD, EUR, and TRY orders automatically and calculate monthly tax vault set-aside targets without manual spreadsheets.'],
      ],
    },
    de: {
      mpHead: 'Welche Plattformen werden unterstützt?',
      mpSub: 'OPS Intelligence verbindet sich direkt mit führenden E-Commerce-Systemen für Bestellungen, Produktfotos, Bestand & echten Nettogewinn.',
      mpCta: 'Shop jetzt verbinden',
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
      blogHead: 'Praxisleitfäden für echten E-Commerce-Nettogewinn.',
      blogSub: 'Klare Formeln für Break-Even-ROAS, Marktplatzgebühren, Kanal-Arbitrage und automatische Steuerrücklagen.',
      blogAllBtn: 'Alle 6 Leitfäden lesen',
      blogReadMore: 'Beitrag lesen',
      blogPosts: [
        ['Ads & ROAS', '4 Min.', 'Break-Even-ROAS exakt berechnen', 'Warum ein hoher ROAS im Werbekonto nach COGS, Versand und Retouren trotzdem Geld verlieren kann.', 'blog.html#basabas-roas'],
        ['Marktplätze', '5 Min.', 'Marktplatz-Marge: Versandstufen & Gebühren im Blick', 'Provisionen, Versandgewichte und Retourenkosten pro Artikel korrekt kalkulieren.', 'blog.html#trendyol-stopaj-kar'],
        ['Strategie & Steuer', '4 Min.', 'Multi-Kanal-Arbitrage & Steuerrücklagen-System', 'Shopify, Amazon und Etsy pro SKU vergleichen und MwSt.-Zahllasten sauber zurücklegen.', 'blog.html#coklu-pazaryeri-kokpit'],
      ],
      featuresHead: 'Ein Werkzeug für jede Frage Ihres Shops.',
      featuresSub: 'Vom Bestellsync über Steuerrücklagen bis zu Break-Even-ROAS und KI-Berichten arbeiten alle Live-Module Hand in Hand.',
      features: [
        ['KI-Finanzcoach & Buchhaltung', 'Erfassen Sie Buchungen sprachlich und prüfen Sie Margen sowie Cashflow-Schwellen.', 'ask'],
        ['KI-Preis- & ROAS-Simulator', 'Berechnen Sie Stückmarge, optimalen Preis und Break-Even-ROAS vor der Skalierung.', 'simulator'],
        ['KI-Kunden- & Kampagnenstudio', 'Erstellen Sie sofort SMS- & E-Mail-Kampagnen für VIP-, Wiederkauf- und Rückgewinnungssegmente.', 'customer'],
        ['KI-Summary, PDF- & Excel-Berichte', 'Exportieren Sie PDF/Excel inklusive fertiger Management-Zusammenfassung.', 'reports'],
        ['KI-30-Tage-Prognose & Aktionsplan', 'Erhalten Sie priorisierte Wochenaufgaben und konkrete Wachstumshebel.', 'forecasting'],
        ['KI-Werbebudget & Risikoradar', 'Verteilen Sie Budgets optimal auf Meta, Google & TikTok und erkennen Sie Risiken früh.', 'marketing'],
        ['Multi-Marktplatz Live-Sync', 'Verbinden Sie Shopify, Amazon SP-API, Etsy v3, Trendyol, Hepsiburada & WooCommerce in einem Panel.', 'community'],
        ['SKU-Nettogewinn & Morgenbericht', 'Echter Gewinn nach COGS, Gebühren & Werbung, täglich per E-Mail, Telegram oder Slack.', 'product'],
      ],
      calcHead: 'Testen Sie es mit Ihren Zahlen.',
      calcSub: 'Geben Sie Umsatz und Kosten für eine schnelle Vorschau ein. Für MwSt., Retouren und Break-Even-ROAS nutzen Sie den vollständigen Rechner.',
      calcFullBtn: 'Break-Even-ROAS & Steuerrechner öffnen',
      revenue: 'Gesamtumsatz',
      product: 'Produktkosten (COGS)',
      ads: 'Werbekosten',
      other: 'Sonstige Ausgaben',
      profit: 'Geschätzter Nettogewinn',
      margin: 'Geschätzte Gewinnmarge',
      calcNote: 'Formel: Umsatz − Produktkosten − Werbung − sonstige Ausgaben. Berechnung erfolgt lokal im Browser und ersetzt keine Steuerberatung.',
      compareHead: 'Worin sich OPS unterscheidet.',
      compareSub: 'Eine klare Übersicht basierend auf den öffentlichen Schwerpunkten der jeweiligen Plattformen.',
      compareCols: ['Plattform', 'Schwerpunkt', 'Optimal geeignet für'],
      compareBadge: 'Multi-Channel und KI',
      compare: [
        ['OPS Intelligence', 'Multi-Marktplatz-Nettogewinn, Meta/Google/TikTok ROAS, Steuerrücklagen & KI-Coach', 'E-Commerce-Marken, die Shopify, Amazon, Etsy, Trendyol, Hepsiburada & WooCommerce in einem Cockpit bündeln.'],
        ['Shopify Analytics', 'Native Shopdaten für einzelne Shopify-Shops', 'Auswertung von Umsatz und Besuchern innerhalb eines einzelnen Shopify-Shops.'],
        ['Triple Whale', 'Enterprise-Werbeattribution & Pixel-Tracking', 'Große Shopify-Teams mit hohen bezahlten Social-Media-Budgets.'],
        ['Polar Analytics', 'Individuelle BI-Datenpipelines', 'Größere Unternehmen mit eigenem Datenanalysten-Team.'],
      ],
      sources: 'Öffentliche Produktdokumentation',
      trustHead: 'Ihre Daten bleiben Ihre Daten.',
      trustSub: 'Wissen Sie vor dem Verbinden, was Sie erlauben.',
      trustPillars: [
        ['shield', 'Nur Lesezugriff auf Shopify', 'Die offizielle Shopify-Verbindung liest Bestellungen, Produkte, Bestand, Versand und Kunden. Schreibrechte werden nicht angefragt, Ihr Shop bleibt unverändert.'],
        ['lock', 'Verschlüsselt übertragen und gespeichert', 'Verbindungen laufen über TLS, Datenbank und Backups sind auf der Festplatte verschlüsselt. Ihre Daten werden weder verkauft noch für Werbung genutzt.'],
        ['check', 'Sie können jederzeit gehen', 'Trennen Sie Ihren Shop jederzeit und verlangen Sie die Löschung Ihrer Daten nach DSGVO. Eine Erstattung können Sie innerhalb von 14 Tagen nach der Zahlung anfragen.'],
      ],
      scenarioLabel: 'Musterablauf',
      scenariosHead: 'So hilft OPS im Alltag',
      scenarios: [
        ['Shopify + Marktplatz · Beauty-Marke', 'Welcher Kanal verdient am selben Produkt mehr?', 'Nettomargen pro SKU nach Gebühren, Versand und Retouren vergleichen und Werbebudgets gezielt in den profitableren Kanal lenken.'],
        ['Amazon EU + Shopify + Meta Ads', 'Verlustkampagnen früh stoppen', 'Varianten-Retourenquote mit Live-CPA kombinieren, damit Kampagnen unter dem Break-Even-ROAS sofort vom Risikoradar markiert werden.'],
        ['Etsy + WooCommerce · Mehrwährung', 'Automatische Währung & Steuerrücklage', 'USD-, EUR- und TRY-Bestellungen automatisch konsolidieren und monatliche Steuerrücklagen präzise planen.'],
      ],
    },
  };


  const H = window.OPS_HOME_MODEL, D = window.OPS_DESIGN;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const lang = () => { const l = localStorage.getItem('ops-language'); return l === 'en' || l === 'de' ? l : 'tr'; };
  const p3 = (tr, en, de) => ({ tr, en, de })[lang()];
  const pick = () => copy[lang()];
  const locale = () => ({ tr: 'tr-TR', en: 'en-US', de: 'de-DE' })[lang()];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icon = (n) => D.icon(n);

  /* ── Numbers ── */
  function money(v) {
    const cur = window.opsFx?.currency() || 'TRY', out = cur === 'TRY' ? v : window.opsFx.convert(v, 'TRY', cur);
    // Without exchange rates the sample stays in lira instead of showing a dash.
    return new Intl.NumberFormat(locale(), { style: 'currency', currency: out === null ? 'TRY' : cur, maximumFractionDigits: 0 }).format(out === null ? v : out);
  }
  const pct = (v, d = 0) => D.pct(v, d);
  const times = (v) => (v === null ? p3('Reklam yok', 'No ads', 'Keine Werbung') : v.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '×');
  const whole = (v) => Math.round(v).toLocaleString(locale());

  const START = H.base.channels[2].spend, state = { tiktok: START };
  const before = H.compute(), returning = before.customers.few + before.customers.many;
  let now = before;

  /* ── Usage counters (same events as before) ── */
  const funnelSid = (() => {
    try {
      const k = 'ops_funnel_sid';
      let v = sessionStorage.getItem(k);
      // A campaign link (?k=CAM-101) names the campaign, not the visitor. Every later step of this visit carries it.
      const camp = (/^CAM-\d{3,6}$/.exec(new URLSearchParams(location.search).get('k') || '') || ['s'])[0];
      if (!v) { v = camp + '-' + Math.random().toString(16).slice(2, 10); sessionStorage.setItem(k, v); }
      return v;
    } catch { return 'anon'; }
  })();
  const sentFunnel = new Set();
  function trackFunnel(ev) {
    if (sentFunnel.has(ev)) return;
    sentFunnel.add(ev);
    try {
      const base = (localStorage.getItem('ops_api_base') || 'https://ops-intelligence-production.up.railway.app').replace(/\/+$/, '');
      fetch(base + '/telemetry/funnel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ event: ev, session_id: funnelSid }) }).catch(() => {});
    } catch {}
  }
  trackFunnel('homepage_visit');
  const played = () => trackFunnel('demo_interaction');
  document.addEventListener('click', (e) => { if (e.target.closest('a[href*="auth=register"]')) trackFunnel('homepage_to_register_click'); });

  /* ── Page text: Turkish is in the HTML, the other languages sit in data-en / data-de ── */
  function translatePage() {
    document.documentElement.lang = lang();
    $$('[data-en]').forEach((el) => {
      if (el._tr === undefined) el._tr = el.innerHTML;
      el.innerHTML = lang() === 'tr' ? el._tr : el.dataset[lang()];
    });
    $$('[data-label-en]').forEach((el) => {
      if (el._trl === undefined) el._trl = el.getAttribute('aria-label');
      el.setAttribute('aria-label', lang() === 'tr' ? el._trl : el.dataset[lang() === 'en' ? 'labelEn' : 'labelDe']);
    });
  }

  /* ── Header ── */
  const toggle = $('.nav-toggle'), menu = $('#site-menu');
  function setMenu(open) { menu.classList.toggle('open', open); toggle.setAttribute('aria-expanded', String(open)); }
  toggle.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) { setMenu(false); $('.nav-more').open = false; } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (menu.classList.contains('open')) toggle.focus(); setMenu(false); $('.nav-more').open = false; } });
  document.addEventListener('click', (e) => { if (!e.target.closest('.nav-more')) $('.nav-more').open = false; });

  /* ── Hero selector ── */
  let focus = null;
  const focusInfo = () => ({
    profit: [p3('Net kâr', 'Net profit', 'Nettogewinn'), money(now.profit), p3(`Satışın ${pct(now.margin, 1)} kadarı size kalıyor.`, `You keep ${pct(now.margin, 1)} of sales.`, `Ihnen bleiben ${pct(now.margin, 1)} vom Umsatz.`)],
    ads: [p3('Reklam getirisi', 'Return on ads', 'Werbeertrag'), times(now.roas), p3('Üç kanaldan biri başabaşın altında.', 'One of three channels is below break-even.', 'Einer von drei Kanälen liegt unter Break-even.')],
    tax: [p3('Vergi için ayrılan', 'Set aside for tax', 'Für Steuern zurückgelegt'), money(now.taxSaved), p3(`Tahmini ${money(now.taxDue)} verginin ${pct(now.taxPct)} kadarı.`, `${pct(now.taxPct)} of an estimated ${money(now.taxDue)}.`, `${pct(now.taxPct)} von geschätzt ${money(now.taxDue)}.`)],
    customers: [p3('Müşteri', 'Customers', 'Kunden'), whole(now.customerTotal), p3(`${returning} kişi yeniden sipariş verdi.`, `${returning} came back to buy again.`, `${returning} haben erneut bestellt.`)],
    assistant: [p3('Bugünün önceliği', 'Today’s priority', 'Heute wichtig'), p3('TikTok bütçesi', 'TikTok budget', 'TikTok-Budget'), p3('Reklam parasını geri getirmiyor.', 'It does not earn back what it costs.', 'Es bringt die Kosten nicht wieder ein.')],
  });
  function renderDock() {
    const [label, value, note] = focusInfo()[focus || 'profit'];
    $('#dock-read').innerHTML = `<span>${label}</span><b>${value}</b><small>${note}</small>`;
    $$('[data-focus]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.focus === focus)));
  }
  $$('[data-focus]').forEach((b) => b.addEventListener('click', () => {
    focus = focus === b.dataset.focus ? null : b.dataset.focus;
    played(); renderDock(); scene?.setFocus(focus);
  }));

  /* ── Story figures ── */
  const range = $('#tiktok-range'), decide = $('#tiktok-btn');
  function renderStory() {
    const set = (k, v) => $$(`[data-m="${k}"]`).forEach((el) => { if (el.textContent !== v) el.textContent = v; });
    set('sales', money(before.sales)); set('product', money(before.product)); set('service', money(before.service)); set('ads', money(before.adSpend));
    set('fixed', money(before.fixed)); set('profit', money(before.profit)); set('breakeven', times(before.breakEven)); set('goal', money(before.goal));
    const tt = before.channels[2], lost = Math.round((1 - tt.roas * before.contribution) * 100);
    set('tt-roas', times(tt.roas)); set('tt-loss', money(tt.spend * lost / 100)); set('tt-spend', money(tt.spend));
    const row = (k, a, b, better) => {
      const el = $(`[data-row="${k}"]`), same = a === b;
      $('s', el).textContent = same ? '' : a; $('b', el).textContent = b; el.dataset.dir = same ? '' : better ? 'good' : 'soft';
    };
    row('spend', money(before.channels[2].spend), money(now.channels[2].spend), true);
    row('sales', money(before.sales), money(now.sales), false);
    row('profit', money(before.profit), money(now.profit), true);
    row('margin', pct(before.margin, 1), pct(now.margin, 1), true);
    range.value = state.tiktok; range.setAttribute('aria-valuetext', money(state.tiktok));
    range.style.setProperty('--fill', (state.tiktok / START) * 100 + '%');
    decide.textContent = state.tiktok > 0 ? p3('TikTok bütçesini durdur', 'Pause the TikTok budget', 'TikTok-Budget pausieren') : p3('Kararı geri al', 'Undo the decision', 'Entscheidung zurücknehmen');
    const gain = now.profit - before.profit;
    $('#act-result').textContent = gain < 1 ? p3('Kaydırıcıyı çekin ya da bütçeyi durdurun; bina anında yanıt verir.', 'Move the slider or pause the budget; the building responds at once.', 'Bewegen Sie den Regler oder pausieren Sie das Budget; das Gebäude reagiert sofort.')
      : p3(`Satış ${money(before.sales - now.sales)} azaldı, kâr ${money(gain)} arttı.`, `Sales fell by ${money(before.sales - now.sales)}. Profit rose by ${money(gain)}.`, `Der Umsatz sank um ${money(before.sales - now.sales)}, der Gewinn stieg um ${money(gain)}.`);
    $('#act-result').classList.toggle('won', gain >= 1);
    $('#goal-fill').style.width = now.goalPct + '%'; $('#goal-before').style.left = before.goalPct + '%';
    $('#goal-text').textContent = gain < 1 ? p3(`Hedefin ${pct(now.goalPct)} kadarındasınız.`, `You are at ${pct(now.goalPct)} of the goal.`, `Sie stehen bei ${pct(now.goalPct)} des Ziels.`)
      : p3(`Bu kararla hedefin ${pct(before.goalPct)} noktasından ${pct(now.goalPct)} noktasına geldiniz.`, `This decision took you from ${pct(before.goalPct)} to ${pct(now.goalPct)} of the goal.`, `Diese Entscheidung brachte Sie von ${pct(before.goalPct)} auf ${pct(now.goalPct)} des Ziels.`);
    $$('[data-tag]').forEach((t) => {
      const k = t.dataset.tag, v = { customers: whole(now.customerTotal), ads: times(now.roas) + ' ROAS', tax: pct(now.taxPct) + ' ' + p3('dolu', 'full', 'voll'), breakEven: times(now.breakEven) }[k];
      $('b', t).textContent = v || times(before.channels[+k.slice(-1)].roas);
      if (k === 'tower2') t.hidden = state.tiktok === 0;
    });
  }
  function decideTo(v, sendPulse) {
    state.tiktok = Math.max(0, Math.min(START, v)); now = H.compute({ tiktokSpend: state.tiktok });
    renderStory(); renderDock(); pushScene(); played();
    if (sendPulse && scene) { scene.pulse('ads', -1); setTimeout(() => scene && scene.pulse('profit', 1), 700); }
  }
  range.addEventListener('input', () => decideTo(Number(range.value), false));
  decide.addEventListener('click', () => decideTo(state.tiktok > 0 ? 0 : START, true));

  /* ── 3D scene ── */
  const story = $('.story'), stage = $('.stage'), chapters = $$('.chapter');
  const note = $('.sample');
  let scene = null, tagBoxes = [], chapterNow = -1, mids = [];
  const words = $('.hero-copy'), dock = $('.dock');
  let stacked = false, foot = 0;
  let line = 0, below = null, beside = null; // line: the height on the screen at which the visitor is reading
  function measure() {
    const top = story.getBoundingClientRect().top, W = stage.clientWidth, HH = stage.clientHeight;
    stacked = getComputedStyle(stage).order === '1'; // phones and tablets: the scene is its own strip and text never shares it
    if (stacked) {
      const pad = Math.min(14, HH * 0.04);
      below = beside = { x: 6, y: pad, w: W - 12, h: HH - pad * 2 }; line = (72 + HH + innerHeight) / 2;
    } else {
      const col = chapters[1].offsetWidth + 24; foot = dock.offsetHeight + 24 + 10;
      story.style.setProperty('--foot', foot + 'px');
      beside = { x: col, y: 84, w: W - col - 24, h: HH - 84 - foot - 10 }; line = innerHeight / 2;
      below = null; openBelow();
    }
    mids = chapters.map((c, i) => { const r = c.getBoundingClientRect(); return i ? r.top - top + r.height / 2 : line; });
  }
  // What the opening leaves free: from the last line of the headline block, wherever it has been scrolled to, down to the dock's band.
  // As the words leave, the scene takes their room, so no hole opens between them.
  function openBelow() {
    const from = Math.max(84, Math.round(words.getBoundingClientRect().bottom - stage.getBoundingClientRect().top) + 6);
    if (below && below.y === from && below.w === stage.clientWidth - 48 && below.b === foot) return false;
    below = { x: 24, y: from, w: stage.clientWidth - 48, h: Math.max(120, stage.clientHeight - foot - 22 - from), b: foot };
    story.style.setProperty('--free-top', from + 'px');
    return true;
  }
  function progress() {
    const y = -story.getBoundingClientRect().top + line;
    if (y <= mids[0]) return 0;
    for (let i = 0; i < mids.length - 1; i++) if (y < mids[i + 1]) return i + (y - mids[i]) / (mids[i + 1] - mids[i]);
    return mids.length - 1;
  }
  function onScroll() {
    const p = progress(), c = Math.round(p);
    if (c !== chapterNow) {
      chapterNow = c; stage.dataset.ch = c;
      $$('.story-nav a').forEach((a, i) => (i + 1 === c ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')));
    }
    // The dock's band becomes the chapter links' the moment the first chapter reaches it; the two never move over the scene.
    story.toggleAttribute('data-told', stacked ? c > 0 : chapters[1].getBoundingClientRect().top < innerHeight - 24);
    if (!stacked && foot && openBelow()) scene?.setFree(below, beside);
    document.body.toggleAttribute('data-in-story', story.getBoundingClientRect().bottom > innerHeight * 0.6);
    if (scene) scene.setStory(calm ? c : p);
  }
  function pushScene() {
    if (!scene) return;
    const m = { ...now, lights: H.lights(now), channels: now.channels.map((c, i) => ({ ...c, full: H.base.channels[i].spend })) };
    scene.setState(m, {
      names: [p3('Satış', 'Sales', 'Umsatz'), p3('Reklam', 'Advertising', 'Werbung'), p3('Vergi kasası', 'Tax vault', 'Steuertresor'), p3('Net kâr', 'Net profit', 'Nettogewinn'), p3('Kâr hedefi', 'Profit goal', 'Gewinnziel')],
      values: [money(now.sales), times(now.roas) + ' ROAS', pct(now.taxPct) + ' ' + p3('dolu', 'full', 'voll'), money(now.profit), pct(now.goalPct)],
    });
  }
  function placeTags() {
    const R = scene.free(), o = stage.getBoundingClientRect(), n = note.getBoundingClientRect();
    const S = { r: n.right - o.left + 8, l: n.left - o.left - 8, t: n.top - o.top - 6, b: n.bottom - o.top + 6 };
    tagBoxes.forEach((t) => {
      const p = scene.project(t.dataset.tag), half = t.offsetWidth / 2 + 6, tall = t.offsetHeight + 6;
      const x = Math.min(R.x + R.w - half, Math.max(R.x + half, p.x)); let y = Math.min(R.y + R.h, Math.max(R.y + tall, p.y));
      if (x - half < S.r && x + half > S.l && y > S.t && y - tall < S.b) y = S.b + tall; // never on top of the "sample data" note
      t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    });
  }
  function webgl() { try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2')); } catch { return false; } }
  const SLOW_KEY = 'ops-home-3d-slow'; // this visit only: do not start the 3D scene again on a machine that could not draw it
  function wasSlow() { try { return sessionStorage.getItem(SLOW_KEY) === '1'; } catch { return false; } }
  function goFlat() { scene?.dispose(); scene = null; story.classList.remove('is-live'); story.classList.add('is-flat'); }
  function tooSlow() { try { sessionStorage.setItem(SLOW_KEY, '1'); } catch { /* storage blocked: the check simply runs again */ } goFlat(); }
  async function startScene() {
    if (navigator.connection?.saveData || wasSlow() || !webgl()) { story.classList.add('is-flat'); return; }
    try {
      const [mod] = await Promise.all([import('/home-scene.js?v=20261230-4'), document.fonts.load("600 40px 'DM Sans'", 'Aş₺').catch(() => {})]);
      const canvas = $('#stage-canvas');
      const s = mod.createScene({ canvas, still: calm, onFrame: () => { if (scene) placeTags(); }, onTooSlow: tooSlow });
      canvas.addEventListener('webglcontextlost', goFlat);
      measure(); s.resize(stage.clientWidth, stage.clientHeight, below, beside);
      tagBoxes = $$('[data-tag]');
      scene = s; pushScene(); onScroll();
      const fit = new ResizeObserver(() => { measure(); scene?.resize(stage.clientWidth, stage.clientHeight, below, beside); onScroll(); });
      [stage, words, dock].forEach((el) => fit.observe(el));
      new IntersectionObserver((e) => scene?.setActive(e[e.length - 1].isIntersecting)).observe(stage);
      document.addEventListener('visibilitychange', () => scene?.setActive(!document.hidden && stage.getBoundingClientRect().bottom > 0));
      if (matchMedia('(hover: hover)').matches) story.addEventListener('pointermove', (e) => scene?.setSway((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
      requestAnimationFrame(() => requestAnimationFrame(() => { if (scene) story.classList.add('is-live'); }));
      if (!calm) setTimeout(() => scene?.pulse(), 1500);
    } catch (err) { console.warn('OPS 3D scene unavailable', err); scene = null; story.classList.add('is-flat'); }
  }

  /* ── Product tabs ── */
  const TABS = ['mindmap', 'stage3d', 'vault', 'roas', 'network', 'ai'];
  const TAB_FAM = { mindmap: 'market', stage3d: 'finance', vault: 'tax', roas: 'marketing', network: 'customers', ai: 'products' };
  const TAB_ICON = { mindmap: 'mind', stage3d: 'building', vault: 'vault', roas: 'towers', network: 'customer', ai: 'ask' };
  const demo = { tab: 'mindmap', floor: 3, ask: 0, adCost: 0, node: 0 };
  const tabName = (t) => ({
    mindmap: p3('Zihin haritası', 'Mind map', 'Mindmap'), stage3d: p3('İşletme binası', 'Business building', 'Geschäftsgebäude'), vault: p3('Vergi kasası', 'Tax vault', 'Steuertresor'),
    roas: p3('Reklam kuleleri', 'Ad towers', 'Werbetürme'), network: p3('Müşteri ağı', 'Customer network', 'Kundennetz'), ai: p3('OPS Asistanı', 'OPS Assistant', 'OPS-Assistent'),
  })[t];
  const figures = (rows) => `<dl class="figures">${rows.map(([a, b, was]) => `<div><dt>${a}</dt><dd>${was && was !== b ? `<s>${was}</s>` : ''}${b}</dd></div>`).join('')}</dl>`;
  const say = (h, p, rest = '') => `<div class="demo-say"><h3>${h}</h3><p>${p}</p>${rest}</div>`;

  function floorsData(m) {
    const L = H.lights(m);
    return [
      ['products', p3('Satış', 'Sales', 'Umsatz'), money(m.sales), p3('Bağlı mağazalardan gelen toplam sipariş tutarı. Pencereler bu ayı en iyi ayla karşılaştırır.', 'Total orders from connected stores. Windows compare this month with the best one.', 'Alle Bestellungen verbundener Shops, verglichen mit dem besten Monat.')],
      ['marketing', p3('Reklam', 'Advertising', 'Werbung'), times(m.roas) + ' ROAS', p3('Meta, Google ve TikTok harcaması başabaş noktasıyla karşılaştırılır. Bütün ışıklar 4× demek.', 'Meta, Google and TikTok spend against break-even. All lights on means 4×.', 'Meta, Google und TikTok gegen Break-even. Volle Beleuchtung heißt 4×.')],
      ['tax', p3('Vergi kasası', 'Tax vault', 'Steuertresor'), pct(m.taxPct) + ' ' + p3('dolu', 'full', 'voll'), p3('Tahmini vergi için kenara ayrılan para.', 'Money set aside for the tax you are expected to owe.', 'Rücklage für die geschätzte Steuer.')],
      ['finance', p3('Net kâr', 'Net profit', 'Nettogewinn'), money(m.profit), p3(`Bütün giderlerden sonra kalan. Marj ${pct(m.margin, 1)}; bütün ışıklar %40 demek.`, `What remains after every cost. Margin ${pct(m.margin, 1)}; all lights on means 40%.`, `Was nach allen Kosten bleibt. Marge ${pct(m.margin, 1)}; volle Beleuchtung heißt 40 %.`)],
      ['future', p3('Kâr hedefi', 'Profit goal', 'Gewinnziel'), pct(m.goalPct), p3(`Aylık ${money(m.goal)} hedefinin neresinde olduğunuz.`, `How close you are to ${money(m.goal)} a month.`, `Ihr Stand zum Ziel von ${money(m.goal)} im Monat.`)],
    ].map((f, i) => ({ fam: f[0], name: f[1], value: f[2], note: f[3], lit: Math.round(L[i] / 100 * 12) }));
  }
  const NODES = [['finance', 'finance', 'financial'], ['products', 'products', 'product'], ['customers', 'customers', 'customer'], ['marketing', 'marketing', 'marketing'], ['operations', 'inventory', 'inventory'], ['future', 'future', 'forecasting'], ['economy', 'market', 'market']];
  const LINKS = [['marketing', 'customers'], ['marketing', 'finance'], ['customers', 'finance'], ['products', 'finance'], ['operations', 'products'], ['economy', 'products'], ['finance', 'future']];
  const nodeInfo = () => ({
    finance: [p3('Finans', 'Finance', 'Finanzen'), p3('Satıştan geriye ne kaldığı. Diğer bütün parçalar sonunda buraya bağlanır.', 'What is left from sales. Every other part ends up here.', 'Was vom Umsatz bleibt. Alles andere mündet hier.')],
    products: [p3('Ürünler', 'Products', 'Produkte'), p3('Hangi ürünün gerçekten kazandırdığı, maliyet ve iade düştükten sonra.', 'Which products truly earn once cost and returns are out.', 'Welche Produkte nach Kosten und Retouren wirklich verdienen.')],
    customers: [p3('Müşteriler', 'Customers', 'Kunden'), p3('Kimin geri döndüğü ve yeni bir müşterinin kaça mal olduğu.', 'Who comes back, and what a new customer costs.', 'Wer wiederkommt und was ein neuer Kunde kostet.')],
    marketing: [p3('Pazarlama', 'Marketing', 'Marketing'), p3('Reklam parasının ne getirdiği. Kaydırıcıyla maliyeti artırıp etkisini izleyin.', 'What ad money brings back. Raise its cost with the slider and watch the effect.', 'Was Werbung einbringt. Erhöhen Sie die Kosten mit dem Regler.')],
    operations: [p3('Operasyon', 'Operations', 'Betrieb'), p3('Stok ve tedarik. Biten bir ürün, satışı ve reklamı birlikte durdurur.', 'Stock and supply. A product that runs out stops its sales and its ads.', 'Bestand und Lieferung. Fehlt ein Produkt, stehen Verkauf und Werbung still.')],
    future: [p3('Gelecek', 'Future', 'Zukunft'), p3('Bugünkü gidişle hedefe ne kadar yaklaştığınız.', 'How close today’s pace brings you to the goal.', 'Wie nah Sie Ihrem Ziel beim heutigen Tempo kommen.')],
    economy: [p3('Ekonomi', 'Economy', 'Wirtschaft'), p3('Kur ve maliyet değişimlerinin ürün fiyatlarına etkisi.', 'How currency and cost changes reach your prices.', 'Wie Kurse und Kosten Ihre Preise beeinflussen.')],
  });
  // Phones get a narrower, taller map so its labels stay readable.
  const slim = matchMedia('(max-width: 560px)');
  slim.addEventListener('change', () => { if (demo.tab === 'mindmap') $('#mind-stage').innerHTML = mindSvg(); });
  function mindSvg() {
    const [W, CY, RX, RY] = slim.matches ? [410, 232, 150, 184] : [620, 206, 232, 158], CX = W / 2;
    const info = nodeInfo(), m = H.compute({ adCost: demo.adCost / 100 }), hit = demo.adCost > 0;
    const metric = { finance: money(m.profit), products: money(m.profit / m.orders), customers: money(m.adSpend / m.orders), marketing: times(m.roas), future: pct(m.goalPct), operations: '', economy: '' };
    const at = Object.fromEntries(NODES.map((n, i) => { const a = (-90 + i * 360 / 7) * Math.PI / 180; return [n[0], [CX + Math.cos(a) * RX, CY + Math.sin(a) * RY]]; }));
    const cur = NODES[demo.node][0], flow = ['marketing', 'customers', 'finance'];
    const links = LINKS.map(([a, b]) => {
      const [x1, y1] = at[a], [x2, y2] = at[b], mx = (x1 + x2) / 2, my = (y1 + y2) / 2, on = hit ? flow.includes(a) : a === cur || b === cur;
      return `<path class="mm-link${on ? ' on' : ''}" data-fam="${NODES.find((n) => n[0] === a)[1]}" d="M${x1.toFixed(0)} ${y1.toFixed(0)}Q${(mx + (CX - mx) * .45).toFixed(0)} ${(my + (CY - my) * .45).toFixed(0)} ${x2.toFixed(0)} ${y2.toFixed(0)}"/>`;
    }).join('');
    return `<svg class="mm" viewBox="0 -44 ${W} ${CY + RY + 122}" role="group" aria-label="${tabName('mindmap')}">${links}<circle class="mm-core" cx="${CX}" cy="${CY + 8}" r="38"/><text class="mm-brand" x="${CX}" y="${CY + 16}">OPS.</text>
      ${NODES.map(([id, fam, ic], i) => { const [x, y] = at[id], changed = hit && metric[id], ly = i ? y + 52 : y - 64; return `<g class="mm-node${i === demo.node ? ' active' : ''}" data-fam="${fam}" data-mm="${i}" role="button" tabindex="0" aria-pressed="${i === demo.node}" aria-label="${info[id][0]}${metric[id] ? ': ' + metric[id] : ''}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="33"/><g transform="translate(${(x - 13).toFixed(1)} ${(y - 13).toFixed(1)})">${icon(ic).replace('<svg ', '<svg width="26" height="26" ')}</g><text x="${x.toFixed(1)}" y="${ly.toFixed(1)}">${info[id][0]}</text><text class="v${changed ? ' down' : ''}" x="${x.toFixed(1)}" y="${(ly + 20).toFixed(1)}">${metric[id]}</text></g>`; }).join('')}</svg>`;
  }
  function mindSay() {
    const [name, note] = nodeInfo()[NODES[demo.node][0]], a = before, b = H.compute({ adCost: demo.adCost / 100 });
    return say(name, note, `<div class="lever" data-fam="marketing"><label for="ad-cost"><span>${p3('Reklam pahalanırsa ne olur?', 'What if ads cost more?', 'Was, wenn Werbung teurer wird?')}</span><b id="ad-cost-v">+${pct(demo.adCost)}</b></label><input id="ad-cost" type="range" min="0" max="50" step="5" value="${demo.adCost}" style="--fill:${demo.adCost * 2}%"></div>
      <div id="mind-figures">${figures([['ROAS', times(b.roas), times(a.roas)], [p3('Sipariş başına reklam', 'Ad cost per order', 'Werbekosten je Bestellung'), money(b.adSpend / b.orders), money(a.adSpend / a.orders)], [p3('Net kâr', 'Net profit', 'Nettogewinn'), money(b.profit), money(a.profit)], [p3('Kâr hedefi', 'Profit goal', 'Gewinnziel'), pct(b.goalPct), pct(a.goalPct)]])}</div>
      <p class="fine">${p3('Satış aynı kalırsa. Tahmin değil, doğrudan hesap.', 'If sales stay the same. Direct arithmetic, not a forecast.', 'Bei gleichem Umsatz. Direkte Rechnung, keine Prognose.')}</p>`);
  }
  function cube(p) {
    const w = 96, dy = 46, HH = 170, x = 120, y = 278, h = p / 100 * HH, pt = (a) => a.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');
    return `<svg class="cube" viewBox="0 0 240 300" role="img" aria-label="${pct(p)}"><ellipse class="od-shadow" cx="120" cy="240" rx="112" ry="46"/><path class="back" d="M${x} ${y - 2 * dy}V${y - 2 * dy - HH}M${x} ${y - 2 * dy}L${x - w} ${y - dy}M${x} ${y - 2 * dy}L${x + w} ${y - dy}"/>
      <polygon class="fl" points="${pt([[x - w, y - dy], [x, y], [x, y - h], [x - w, y - dy - h]])}"/><polygon class="fr" points="${pt([[x, y], [x + w, y - dy], [x + w, y - dy - h], [x, y - h]])}"/><polygon class="ft" points="${pt([[x, y - h], [x + w, y - dy - h], [x, y - 2 * dy - h], [x - w, y - dy - h]])}"/>
      ${[[[x - w, y - dy], [x, y], [x, y - HH], [x - w, y - dy - HH]], [[x, y], [x + w, y - dy], [x + w, y - dy - HH], [x, y - HH]], [[x, y - HH], [x + w, y - dy - HH], [x, y - 2 * dy - HH], [x - w, y - dy - HH]]].map((q) => `<polygon class="glass" points="${pt(q)}"/>`).join('')}</svg>`;
  }
  // One dot stands for five customers, so the picture keeps the real proportions.
  const dots = (() => { const c = H.base.customers, out = [], put = (n, orders, min, span) => { for (let i = 0; i < n; i++) out.push({ orders, total_spent: min + ((i * 0.618) % 1) * span }); }; put(Math.round(c.one / 5), 1, 320, 700); put(Math.round(c.few / 5), 2, 1100, 1500); put(Math.round(c.many / 5), 5, 3200, 2600); return out; })();
  const asks = () => {
    const tt = before.channels[2], gain = H.compute({ tiktokSpend: 0 }).profit - before.profit;
    return [
      [p3('Kârım neden düşük?', 'Why is my profit low?', 'Warum ist mein Gewinn niedrig?'), p3(`Satış iyi gidiyor, sorun reklamda. TikTok’a ${money(tt.spend)} harcadınız, ${money(tt.sales)} satış geldi. Ürün ve kargo düşünce harcadığınız paranın bir kısmı geri dönmüyor. Bu bütçeyi durdurmanız ayda yaklaşık ${money(gain)} kâr bırakır.`, `Sales are fine; ads are the problem. You spent ${money(tt.spend)} on TikTok and it brought ${money(tt.sales)} in sales. After product and shipping costs, part of that money never comes back. Pausing it leaves about ${money(gain)} more profit a month.`, `Der Umsatz ist gut, das Problem ist die Werbung. ${money(tt.spend)} für TikTok brachten ${money(tt.sales)} Umsatz. Nach Produkt- und Versandkosten kommt ein Teil nicht zurück. Eine Pause lässt rund ${money(gain)} mehr Gewinn im Monat.`)],
      [p3('Hangi ürünü yeniden sipariş etmeliyim?', 'What should I reorder?', 'Was soll ich nachbestellen?'), p3('İki ürününüz bugünkü satış hızıyla 14 günden önce bitecek. Tedarikçiniz 10 günde teslim ediyorsa siparişi bu hafta vermeniz gerekir. Uygun adedi Stok sayfasında hesapladım.', 'Two products will run out in under 14 days at today’s pace. If your supplier needs 10 days, order this week. The quantity is worked out on the Inventory page.', 'Zwei Produkte sind beim heutigen Tempo in unter 14 Tagen ausverkauft. Braucht Ihr Lieferant 10 Tage, bestellen Sie diese Woche. Die Menge steht auf der Bestandsseite.')],
      [p3('Vergiye ne kadar ayırmalıyım?', 'How much should I set aside for tax?', 'Wie viel soll ich für Steuern zurücklegen?'), p3(`Bu dönem için tahmini vergi ${money(before.taxDue)}. ${money(before.taxSaved)} ayırdınız, ${money(before.taxDue - before.taxSaved)} daha gerekiyor. Kesin tutar için mali müşavirinize danışın.`, `The estimate for this period is ${money(before.taxDue)}. You have set aside ${money(before.taxSaved)} and need ${money(before.taxDue - before.taxSaved)} more. Ask your accountant for the final amount.`, `Die Schätzung liegt bei ${money(before.taxDue)}. ${money(before.taxSaved)} sind zurückgelegt, ${money(before.taxDue - before.taxSaved)} fehlen noch. Den genauen Betrag nennt Ihre Steuerberatung.`)],
    ];
  };
  function demoBody() {
    if (demo.tab === 'stage3d') {
      const F = floorsData(before), f = F[demo.floor];
      return `<div class="cutaway">${F.map((x, i) => `<button type="button" data-demo-floor="${i}" data-fam="${x.fam}" aria-pressed="${i === demo.floor}"><span>${i + 1}. ${p3('Kat', 'floor', 'Etage')} · ${x.name}</span><b>${x.value}</b><i aria-hidden="true">${Array.from({ length: 12 }, (_, k) => `<em class="${k < x.lit ? 'on' : ''}"></em>`).join('')}</i></button>`).reverse().join('')}</div>` + say(f.name, f.note, `<p class="big">${f.value}</p>`);
    }
    if (demo.tab === 'vault') return `<div class="demo-center">${cube(before.taxPct)}<b class="under">${pct(before.taxPct)}</b></div>` + say(p3('Vergi günü geldiğinde para hazır', 'The money is there when tax is due', 'Das Geld liegt bereit, wenn die Steuer fällig ist'), p3('OPS kazandıkça ne kadar ayırmanız gerektiğini hesaplar, ayırdığınızı kasada gösterir ve yaklaşan tarihleri hatırlatır.', 'As you earn, OPS works out how much to set aside, shows what you have saved and reminds you of upcoming dates.', 'OPS berechnet laufend die nötige Rücklage, zeigt den Stand und erinnert an Termine.'), figures([[p3('Tahmini vergi', 'Estimated tax', 'Geschätzte Steuer'), money(before.taxDue)], [p3('Kenarda', 'Set aside', 'Zurückgelegt'), money(before.taxSaved)], [p3('Eksik', 'Still needed', 'Fehlt noch'), money(before.taxDue - before.taxSaved)]]));
    if (demo.tab === 'roas') {
      const be = before.breakEven;
      return `<div class="demo-center roas">${D.towers(before.channels.map((c) => ({ value: c.roas, text: times(c.roas), label: c.name, fam: c.roas < be ? 'products' : 'marketing' })), { height: 190, width: 54 })}<p class="fine">${p3(`Başabaş noktası ${times(be)}. Altındaki her kanal para kaybettirir.`, `Break-even is ${times(be)}. Any channel below it loses money.`, `Break-even liegt bei ${times(be)}. Jeder Kanal darunter verliert Geld.`)}</p></div>` + say(p3('Reklam panelinin söylemediği sınır', 'The line your ad dashboard leaves out', 'Die Grenze, die Ihr Werbekonto verschweigt'), p3('ROAS tek başına kâr demek değil. OPS ürün maliyetini, kargoyu ve kesintileri düşüp kanalın gerçekten kazandırıp kazandırmadığını gösterir.', 'ROAS alone is not profit. OPS takes out product cost, shipping and fees to show whether a channel really earns.', 'ROAS allein ist kein Gewinn. OPS zieht Produktkosten, Versand und Gebühren ab.'), figures(before.channels.map((c) => [c.name, (c.roas * before.contribution - 1 >= 0 ? '+' : '−') + money(Math.abs(c.spend * (c.roas * before.contribution - 1)))])) + `<p class="fine">${p3('Reklam gideri düştükten sonra kanaldan kalan.', 'What each channel leaves after paying for its ads.', 'Was je Kanal nach Abzug der Werbekosten bleibt.')}</p>`);
    }
    if (demo.tab === 'network') {
      const g = D.constellation(dots), c = before.customers;
      return `<div class="demo-center net">${g.svg}<div class="od-cl-legend">${[c.one, c.few, c.many].map((n, i) => `<div><b>${n}</b><span>${g.groups[i].label}</span></div>`).join('')}</div><p class="fine">${p3('Bir nokta yaklaşık 5 müşteri, büyüklüğü harcama.', 'One dot is about 5 customers; size is what they spent.', 'Ein Punkt steht für etwa 5 Kunden, die Größe für ihre Ausgaben.')}</p></div>` + say(p3('Müşteri Ağı: kim geri dönüyor, kim uzaklaşıyor', 'Customer network: who returns, who drifts away', 'Kundennetz: wer wiederkommt, wer geht'), p3(`${whole(before.customerTotal)} müşterinin ${returning} kadarı yeniden sipariş verdi. OPS sadık müşterileri, geri kazanılabilecekleri ve yeni gelenleri ayırır; işe yarayan kararlarınızı İşletme Hafızası’nda tutar.`, `${returning} of ${whole(before.customerTotal)} customers ordered again. OPS separates loyal, lapsing and new customers, and keeps what worked in Business Memory.`, `${returning} von ${whole(before.customerTotal)} Kunden haben erneut bestellt. OPS trennt treue, abwandernde und neue Kunden und merkt sich, was funktioniert hat.`));
    }
    if (demo.tab === 'ai') {
      const A = asks();
      return `<div class="chat"><p class="from-ops">${p3(`Günaydın. Bu ay satış ${money(before.sales)}, sizde kalan ${money(before.profit)}. Bugün bakmanız gereken tek şey TikTok bütçesi.`, `Good morning. Sales stand at ${money(before.sales)} this month and you keep ${money(before.profit)}. The one thing to look at today is the TikTok budget.`, `Guten Morgen. Der Umsatz liegt bei ${money(before.sales)}, Ihnen bleiben ${money(before.profit)}. Heute zählt nur eines: das TikTok-Budget.`)}</p><p class="from-you">${A[demo.ask][0]}</p><p class="from-ops" aria-live="polite">${A[demo.ask][1]}</p></div>` + say(p3('Sorun, düz cümlelerle yanıt alın', 'Ask, and get a plain answer', 'Fragen Sie, die Antwort ist klar'), p3('OPS Asistanı mağaza verinize bakarak konuşur ve her sabah günün özetini hazırlar. Bir soru seçin:', 'OPS Assistant answers from your store’s data and prepares a summary every morning. Pick a question:', 'Der OPS-Assistent antwortet anhand Ihrer Shopdaten und bereitet jeden Morgen eine Übersicht vor. Wählen Sie eine Frage:'), `<div class="asks">${A.map((a, i) => `<button type="button" data-demo-ai="${i}" aria-pressed="${i === demo.ask}">${a[0]}</button>`).join('')}</div>`);
    }
    return `<div class="demo-center" id="mind-stage">${mindSvg()}</div>` + mindSay();
  }
  function renderPanel() { const el = $('#demo-panel'); el.dataset.fam = TAB_FAM[demo.tab]; el.dataset.view = demo.tab; el.setAttribute('aria-labelledby', 'tab-' + demo.tab); el.innerHTML = demoBody(); }
  function renderDemo() {
    $('#demo-tabs').innerHTML = TABS.map((t) => `<button type="button" role="tab" id="tab-${t}" aria-controls="demo-panel" aria-selected="${t === demo.tab}" tabindex="${t === demo.tab ? 0 : -1}" data-demo-tab="${t}" data-fam="${TAB_FAM[t]}">${icon(TAB_ICON[t])}<span>${tabName(t)}</span></button>`).join('');
    renderPanel();
  }
  const demoEl = $('#live-demo');
  $('.strip').addEventListener('click', (e) => { const l = e.target.closest('[data-open-tab]'); if (l) { demo.tab = l.dataset.openTab; renderDemo(); } });
  function refocus(sel) { $(sel, demoEl)?.focus({ preventScroll: true }); }
  demoEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-demo-tab],[data-demo-floor],[data-demo-ai],[data-mm]');
    if (!b) return;
    played();
    if (b.dataset.demoTab) { demo.tab = b.dataset.demoTab; renderDemo(); refocus('#tab-' + demo.tab); $('#tab-' + demo.tab).scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    else if (b.dataset.demoFloor) { demo.floor = +b.dataset.demoFloor; renderPanel(); refocus(`[data-demo-floor="${demo.floor}"]`); }
    else if (b.dataset.demoAi) { demo.ask = +b.dataset.demoAi; renderPanel(); refocus(`[data-demo-ai="${demo.ask}"]`); }
    else { demo.node = +b.dataset.mm; renderPanel(); refocus(`[data-mm="${demo.node}"]`); }
  });
  demoEl.addEventListener('keydown', (e) => {
    const mm = e.target.closest('[data-mm]');
    if (mm && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); mm.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    if (e.target.closest('[role="tab"]') && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
      e.preventDefault(); const i = TABS.indexOf(demo.tab);
      demo.tab = TABS[e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length];
      renderDemo(); refocus('#tab-' + demo.tab);
    }
  });
  demoEl.addEventListener('input', (e) => {
    if (e.target.id !== 'ad-cost') return;
    demo.adCost = +e.target.value; played();
    e.target.style.setProperty('--fill', demo.adCost * 2 + '%'); $('#ad-cost-v').textContent = '+' + pct(demo.adCost);
    const tmp = document.createElement('div'); tmp.innerHTML = mindSay();
    $('#mind-figures').innerHTML = $('#mind-figures', tmp).innerHTML; $('#mind-stage').innerHTML = mindSvg();
  });

  /* ── Feature stories ── */
  const feat = { discount: 15, segment: 0 };
  const PRICE = 780, COST = 390;                 // the sample shop's average order and what it costs to fulfil
  function renderFlow() {
    $('#flow').innerHTML = D.flow(before.sales, [
      { label: p3('Ürün maliyeti', 'Product cost', 'Produktkosten'), value: before.product }, { label: p3('Kargo, komisyon, iade', 'Shipping, fees, returns', 'Versand, Gebühren, Retouren'), value: before.service },
      { label: p3('Reklam', 'Advertising', 'Werbung'), value: before.adSpend }, { label: p3('Sabit giderler', 'Fixed costs', 'Fixkosten'), value: before.fixed, tone: 'rest' }, { label: p3('Size kalan', 'What you keep', 'Was Ihnen bleibt'), value: before.profit, tone: 'keep' },
    ], money);
  }
  function renderDiscount() {
    const d = feat.discount / 100, m0 = PRICE - COST, m1 = PRICE * (1 - d) - COST, need = Math.ceil((m0 / m1) * 100 - 1e-9);
    $('#discount').innerHTML = `<div class="lever"><label for="disc"><span>${p3('İndirim', 'Discount', 'Rabatt')}</span><b id="disc-v"></b></label><input id="disc" type="range" min="0" max="30" step="5" value="${feat.discount}"></div>
      <div class="stacks" role="img"><div><i></i><b>100</b><span>${p3('sipariş, indirimsiz', 'orders, full price', 'Bestellungen, voller Preis')}</span></div><div><i></i><b id="need"></b><span>${p3('sipariş gerekir', 'orders needed', 'Bestellungen nötig')}</span></div></div><p class="fine" id="disc-note"></p>`;
    paintDiscount(need, m1);
  }
  function paintDiscount(need, m1) {
    $('#disc-v').textContent = pct(feat.discount); $('#disc').style.setProperty('--fill', (feat.discount / 30) * 100 + '%'); $('#need').textContent = need;
    const s = $$('#discount .stacks i'), top = 260; s[0].style.height = 100 / top * 100 + '%'; s[1].style.height = need / top * 100 + '%';
    $('#discount .stacks').setAttribute('aria-label', `100 / ${need}`);
    $('#disc-note').textContent = p3(`${money(PRICE)} fiyatlı, ${money(COST)} maliyetli bir üründe sipariş başına ${money(m1)} kalır.`, `On a ${money(PRICE)} product that costs ${money(COST)}, each order leaves ${money(m1)}.`, `Bei ${money(PRICE)} Preis und ${money(COST)} Kosten bleiben ${money(m1)} je Bestellung.`);
  }
  $('#discount').addEventListener('input', (e) => { feat.discount = +e.target.value; played(); const m1 = PRICE * (1 - feat.discount / 100) - COST; paintDiscount(Math.ceil(((PRICE - COST) / m1) * 100 - 1e-9), m1); });
  const segs = () => [
    [p3('En iyi müşteriler', 'Best customers', 'Beste Kunden'), p3('Merhaba [ad], yeni koleksiyonu herkesten iki gün önce sizin için açtık. İlk bakan siz olun.', 'Hi [name], the new collection opens for you two days before everyone else. Take the first look.', 'Hallo [Name], die neue Kollektion öffnet für Sie zwei Tage früher. Schauen Sie zuerst hinein.')],
    [p3('İkinci siparişe yakın', 'Ready for a second order', 'Vor der zweiten Bestellung'), p3('Merhaba [ad], aldığınız serumun yaklaşık yarısı bitmiş olmalı. Yanına en çok yakışan nemlendiriciyi ayırdık.', 'Hi [name], your serum should be about half finished. We set aside the moisturiser that suits it best.', 'Hallo [Name], Ihr Serum dürfte halb leer sein. Die passende Creme liegt für Sie bereit.')],
    [p3('Uzaklaşanlar', 'Drifting away', 'Abwandernde'), p3('Merhaba [ad], bir süredir görüşemedik. Son siparişinizde takıldığınız bir şey olduysa bu mesajı yanıtlamanız yeterli.', 'Hi [name], it has been a while. If anything went wrong with your last order, just reply to this message.', 'Hallo [Name], lange nichts gehört. Falls bei der letzten Bestellung etwas nicht passte, antworten Sie einfach.')],
  ];
  function renderCampaign() {
    const s = segs();
    $('#campaign').innerHTML = `<div class="segs">${s.map((x, i) => `<button type="button" data-seg="${i}" aria-pressed="${i === feat.segment}">${x[0]}</button>`).join('')}</div><blockquote class="sms">${s[feat.segment][1]}</blockquote><p class="fine">${p3('Örnek metin. Göndermeden önce siz düzenlersiniz.', 'Sample text. You edit it before anything is sent.', 'Mustertext. Sie bearbeiten ihn vor dem Versand.')}</p>`;
  }
  $('#campaign').addEventListener('click', (e) => { const b = e.target.closest('[data-seg]'); if (b) { feat.segment = +b.dataset.seg; played(); renderCampaign(); $(`[data-seg="${feat.segment}"]`).focus(); } });

  /* ── Content sections ── */
  const values = { revenue: '10000', product: '3500', ads: '1500', other: '1000' };
  function renderSections() {
    const c = pick();
    $('#pazaryerleri').innerHTML = `<div class="split-head"><h2>${c.mpHead}</h2><p>${c.mpSub}</p></div>
      <ul class="platforms">${c.mpCards.map((m) => `<li><i style="background:${m[1]}"></i><h3>${m[0]}</h3><span>${m[2]}</span><p>${m[3]}</p></li>`).join('')}</ul>
      <div class="channels"><span>${c.mpExtraLbl}</span><b>Meta Ads</b><b>Google Ads</b><b>TikTok Ads</b><b>${p3('E-posta', 'Email', 'E-Mail')}</b><b>Telegram</b><b>Slack</b><a class="btn line" href="app.html?auth=register">${c.mpCta}</a></div>`;

    const helps = [
      ['inventory', 'inventory', p3('Ne kadar sipariş vermeliyim?', 'How much should I order?', 'Wie viel soll ich bestellen?'), p3('Satış hızınız ve tedarik sürenize göre, nakdinizi stokta kilitlemeyen adedi hesaplar.', 'Works out a quantity from your sales pace and lead time, without locking cash in stock.', 'Berechnet die Menge aus Absatztempo und Lieferzeit, ohne Geld im Lager zu binden.')],
      ['products', 'product', p3('Hangi ürün gerçekten kazandırıyor?', 'Which products really earn?', 'Welche Produkte verdienen wirklich?'), p3('Nakit üreten ürünleri, iade ve reklamla kârını eriten ürünlerden ayırır.', 'Separates products that make cash from those losing it to returns and ads.', 'Trennt Gewinnbringer von Produkten, deren Marge Retouren und Werbung auffressen.')],
      ['finance', 'financial', p3('Bu indirimi kaldırabilir miyim?', 'Can I afford this discount?', 'Kann ich mir diesen Rabatt leisten?'), p3('Aynı kârı korumak için kaç satış daha gerektiğini kampanyadan önce gösterir.', 'Shows how many more sales you need to keep the same profit, before you launch.', 'Zeigt vor der Aktion, wie viele Verkäufe mehr Sie für denselben Gewinn brauchen.')],
      ['future', 'clock', p3('Bugün neyle başlamalıyım?', 'Where do I start today?', 'Womit fange ich heute an?'), p3('Her sabah üç öncelik çıkarır, yaptığınız işlerin etkisini zamanla ölçer.', 'Gives you three priorities each morning and measures what your actions changed.', 'Nennt jeden Morgen drei Prioritäten und misst, was Ihre Schritte bewirkt haben.')],
    ];
    const fam = { ask: 'products', simulator: 'future', customer: 'customers', reports: 'reports', forecasting: 'future', marketing: 'marketing', community: 'inventory', product: 'finance' };
    $('#more-features').innerHTML = `<div class="split-head"><h2>${c.featuresHead}</h2><p>${c.featuresSub}</p></div>
      <div class="questions">${helps.map((h) => `<article class="mk-value-card" data-fam="${h[0]}">${icon(h[1])}<h3>${h[2]}</h3><p>${h[3]}</p></article>`).join('')}</div>
      <ul class="modules">${c.features.map((f) => `<li class="mk-feature" data-fam="${fam[f[2]]}"><span class="od-badge">${icon(f[2])}</span><div><h3>${f[0]}</h3><p>${f[1]}</p></div></li>`).join('')}</ul>`;

    $('#calc').innerHTML = `<div class="calc-say"><h2>${c.calcHead}</h2><p>${c.calcSub}</p><a class="btn line" href="calculators.html">${c.calcFullBtn}</a></div>
      <div class="calc-box"><div class="calc-form">${['revenue', 'product', 'ads', 'other'].map((k) => `<label>${c[k]} <span class="mk-currency"></span><input type="number" min="0" step="any" inputmode="decimal" data-calc="${k}" value="${values[k]}"></label>`).join('')}</div>
      <div class="calc-bar" aria-hidden="true"><i data-part="product"></i><i data-part="ads"></i><i data-part="other"></i><i data-part="profit"></i></div>
      <div class="calc-out"><div><span>${c.profit}</span><strong id="mk-profit">—</strong></div><div><span>${c.margin}</span><strong id="mk-margin">—</strong></div></div><p class="fine">${c.calcNote}</p></div>`;

    $('#compare').innerHTML = `<div class="split-head"><h2>${c.compareHead}</h2><p>${c.compareSub}</p></div>
      <table class="mk-table"><thead><tr>${c.compareCols.map((v) => `<th scope="col">${v}</th>`).join('')}</tr></thead><tbody>${c.compare.map((r, i) => `<tr class="${i ? '' : 'is-ops'}"><th scope="row">${r[0]}${i ? '' : `<small>${c.compareBadge}</small>`}</th><td data-h="${c.compareCols[1]}">${r[1]}</td><td data-h="${c.compareCols[2]}">${r[2]}</td></tr>`).join('')}</tbody></table>
      <p class="fine">${c.sources}: <a href="https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports" target="_blank" rel="noopener">Shopify</a>, <a href="https://www.triplewhale.com/blog/ecommerce-dashboard" target="_blank" rel="noopener">Triple Whale</a>, <a href="https://www.polaranalytics.com/post/advanced-flexible-bi-for-ecommerce-brands" target="_blank" rel="noopener">Polar Analytics</a></p>`;

    const guard = { shield: '<path d="M12 20.500s7-3.400 7-9V5.700L12 3.200 5 5.700v5.800c0 5.600 7 9 7 9z"/><path d="m9 11.800 2.100 2.100 4-4.200"/>', lock: '<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8 10.500V7.700a4 4 0 0 1 8 0v2.800"/><circle cx="12" cy="15.200" r="1.200" class="od-fill"/>', check: '<path d="M10 4.500H6.500a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10"/><path d="M14 8l4 4-4 4M18 12H9.500"/>' };
    $('#trust').innerHTML = `<div class="trust-in"><div class="split-head"><h2>${c.trustHead}</h2><p>${c.trustSub}</p></div>
      <div class="pillars">${c.trustPillars.map((p) => `<article><svg class="od-ico" viewBox="0 0 24 24" aria-hidden="true">${guard[p[0]]}</svg><h3>${p[1]}</h3><p>${p[2]}</p></article>`).join('')}</div></div>
      <div class="scenes"><h3>${c.scenariosHead}</h3><p class="fine">${p3('Bunlar örnek akışlardır, müşteri yorumu değildir. Gerçek yorumları yalnızca mağaza sahibinin izniyle yayımlarız.', 'These are sample workflows, not customer reviews. We publish real reviews only with the owner’s permission.', 'Das sind Musterabläufe, keine Kundenstimmen. Echte Stimmen veröffentlichen wir nur mit Zustimmung.')}</p>
      ${c.scenarios.map((s) => `<article class="mk-scenario"><span>${c.scenarioLabel}: ${s[0].replace(' · ', ', ')}</span><h4>${s[1]}</h4><p>${s[2]}</p></article>`).join('')}</div>`;

    $('#blog').innerHTML = `<div class="split-head"><h2>${c.blogHead}</h2><p>${c.blogSub}</p></div>
      <div class="posts">${c.blogPosts.map((b) => `<a href="${b[4]}"><span>${b[0]}, ${b[1]}</span><h3>${b[2]}</h3><p>${b[3]}</p><em>${c.blogReadMore}</em></a>`).join('')}</div><a class="btn line" href="blog.html">${c.blogAllBtn}</a>`;
    calculate();
  }
  $('#calc').addEventListener('input', (e) => { if (e.target.dataset.calc) { values[e.target.dataset.calc] = e.target.value; played(); calculate(); } });
  function calculate() {
    const currency = window.opsFx?.currency() || 'TRY', put = (id, v) => { $(id).textContent = v; };
    $$('.mk-currency').forEach((x) => { x.textContent = `(${currency})`; });
    const bad = Object.values(values).some((v) => v !== '' && (!Number.isFinite(Number(v)) || Number(v) < 0));
    const n = (k) => Number(values[k]) || 0, revenue = n('revenue'), profit = revenue - n('product') - n('ads') - n('other');
    put('#mk-profit', bad ? '—' : new Intl.NumberFormat(locale(), { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(profit));
    put('#mk-margin', bad || !(revenue > 0) ? '—' : new Intl.NumberFormat(locale(), { style: 'percent', maximumFractionDigits: 1 }).format(profit / revenue));
    $('#mk-profit').classList.toggle('neg', !bad && profit < 0);
    $$('.calc-bar i').forEach((i) => { i.style.flexGrow = bad ? 0 : Math.max(0, i.dataset.part === 'profit' ? profit : n(i.dataset.part)); });
  }

  /* ── Start ── */
  function renderAll() { translatePage(); renderDock(); renderStory(); renderDemo(); renderFlow(); renderDiscount(); renderCampaign(); renderSections(); pushScene(); measure(); }
  renderAll(); onScroll();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { measure(); onScroll(); });
  document.addEventListener('ops-language-change', () => { renderAll(); scene?.redrawText(); });
  let fxCur = window.opsFx?.currency();
  document.addEventListener('ops-fx-change', () => { const c = window.opsFx.currency() + window.opsFx.ready(); if (c !== fxCur) { fxCur = c; renderDock(); renderStory(); renderPanel(); renderFlow(); renderDiscount(); calculate(); pushScene(); } });
  const pricing = $('#pricing');
  if (pricing) { const po = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { trackFunnel('pricing_view'); po.disconnect(); } }, { threshold: 0.25 }); po.observe(pricing); }
  if (document.readyState === 'complete') startScene(); else addEventListener('load', startScene);
})();
