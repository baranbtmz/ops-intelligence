(()=>{
  const api='https://ops-intelligence-production.up.railway.app';
  const key='ops_account_session',localKey='ops_token';
  const translations={
    tr:{
      revenue:'Satış toplamı (mağaza para biriminde)',aov:'Ortalama sipariş tutarı',critical:'Kritik stok uyarısı',
      unavailable:'Bilgi yok',warning:'Veri uyarısı',headingDesc:'Shopify, Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce mağazalarınızı tek merkezden yönetin.',
      title:'Mağaza & Pazaryeri Bağlantıları',
      connPill:'Çoklu Pazaryeri Canlı Bağlantısı',
      description:'Shopify veya pazaryeri mağazalarınızı bağlayın; sipariş, stok, ürün ve yapay zekâ kâr analizini tek panelde çalıştırın.',
      login:'Giriş yap',email:'E-posta',password:'Şifre',logout:'Çıkış yap',plan:'Plan',
      shop:'Shopify mağaza adresi',connect:'Shopify ile Bağlan',reconnect:'Shopify ile Yeniden Bağlan',
      refresh:'Durumu yenile',loadingStatus:'Mağaza durumunuz kontrol ediliyor…',demoAccount:'Örnek mağaza (demo). Gerçek hesabın ve mağazaların burada görünmez.',unread:'Mağaza bağlantıların şu anda okunamadı. Bu, mağazan olmadığı anlamına gelmez.',again:'Yeniden dene',mpUnread:'Pazaryeri bağlantıların şu anda okunamadı. Durumu yenileyerek tekrar deneyebilirsin.',signed:'Oturum açık',loginFirst:'Bağlantı için önce giriş yapın.',
      none:'Henüz bağlı bir mağaza veya pazaryeri bulunamadı.',connected:'Bağlı Mağazalar & Pazaryerleri',
      invalid:'Lütfen geçerli bir myshopify.com adresi girin.',working:'Canlı mağaza verileri ve AI analizi çalışıyor…',
      reconnecting:'Shopify onay ekranı açılıyor…',
      failed:'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
      expiredAuth:'Mağaza bağlantınızın yenilenmesi gerekiyor. Aşağıdaki butona basıp Shopify üzerinden 1 tıkla tekrar onaylayın.',
      limitReached:'Aylık analiz limitinize ulaşıldı. Planınızı yükseltebilir veya mevcut verilerle AI içgörüsü üretebilirsiniz.',
      badLogin:'E-posta veya şifre hatalı.',analysis:'Canlı mağaza analizini çalıştır',
      analysisInfo:'Canlı analiz gerçek sipariş ve ürün verilerini çeker; yapay zekâ özetini hem burada hem Akıllı İçgörüler sekmesinde açar.',
      orders:'Sipariş',products:'Ürün',result:'Canlı Mağaza Analiz Özeti',mode:'Veri kaynağı',
      returned:'Shopify bağlantısı tamamlandı. Durum kontrol ediliyor.',
      failedReturn:'Shopify bağlantısı tamamlanamadı. Lütfen yeniden deneyin.',
      notLive:'Sunucu canlı mağaza verisi doğrulamadı; sonuç gösterilmiyor.',
      session:'Oturum geçersiz veya süresi dolmuş. Lütfen yeniden giriş yapın.',
      openInsights:'Akıllı İçgörülerde Gör →',health:'Sağlık Skoru',
      ecoTitle:'Desteklenen Mağaza & Pazaryeri Kanalları',
      ecoCards:[
        ['Shopify','Aktif · OAuth','Sipariş, ürün fotoğrafı, maliyet ve stok verilerini doğrudan çeker.','active','shopify'],
        ['Trendyol','Aktif · Seller API','Trendyol sipariş paketleri, onaylı ürünler, görseller ve iade oranlarını çeker.','active','trendyol'],
        ['Amazon','Aktif · SP-API','LWA token ile EU/TR, NA ve FE Amazon siparişlerini ve listelerini senkronize eder.','active','amazon'],
        ['Etsy','Aktif · Open API v3','Etsy mağaza fişleri (receipts), kargo gelirleri ve aktif listeleri çeker.','active','etsy'],
        ['Hepsiburada','Aktif · Merchant API','Hepsiburada OMS siparişleri, teslimatlar ve stok/fiyat listelerini çeker.','active','hepsiburada'],
        ['WooCommerce','Aktif · REST v3','WordPress / WooCommerce mağaza sipariş ve ürünlerini canlı bağlar.','active','woocommerce']
      ],
      scopeNames:{read_orders:'Siparişler',read_all_orders:'Tüm siparişler',read_products:'Ürünler',read_inventory:'Stok',read_fulfillments:'Kargolar',read_locations:'Konumlar',read_customers:'Müşteriler',read_analytics:'Analizler'},
      statusLabels:{connected:'Canlı & Bağlı',disconnected:'Bağlantı Kesik'},
      addStoreTitle:'Yeni Mağaza / Pazaryeri Bağla',
      addStoreSub:'Platformu seçin, mağaza anahtarlarınızı bir kez girin; kârlılık ve AI analizi otomatik güncellensin.',
      aiHeading:'Mağazan için yapay zekâ analizi',
      aiSubReady:'Gerçek mağaza ve işlem verilerinize bağlı canlı yapay zekâ analizi hazır.',
      aiRunShopify:'Shopify Canlı AI Analizini Çalıştır',
      aiRunLedger:'Kayıtlı Verilerle AI İçgörüsü Üret',
      aiNeedStore:'Bağlı aktif mağaza yok veya yetkilendirme yenilenmeli; dilerseniz hemen alttaki gelir-gider kayıtlarınızla AI içgörüsü üretebilirsiniz.',
      aiWorking:'Yapay zekâ verilerinizi inceliyor…',
      aiFindings:'Öne Çıkan Bulgular',
      aiQuickWins:'Bu Hafta Yapılacaklar',
      aiLedgerTag:'Kayıtlı İşlemlere Göre Canlı AI Yorumu',
      aiShopifyTag:'Canlı Mağaza + AI Analizi',
      kpiChannels:'Bağlı Mağaza / Kanal',kpiOrders:'Senkronize Sipariş',kpiProducts:'Aktif Ürün / SKU',
      disconnectBtn:'Bağlantıyı Kes',guideBtn:'? API Bilgisi Nasıl Alınır?',closeGuide:'Kapat',
      lastSyncLbl:'Son senkronizasyon',noSyncYet:'Hazır',mpConnecting:'bağlantısı kuruluyor ve veriler çekiliyor…',
      mpConnectedMsg:'bağlandı!',mpDisconnectedMsg:'Pazaryeri bağlantısı kaldırıldı.',
      mpAiLabel:'Analizi'
    },
    en:{
      revenue:'Sales total (store currency)',aov:'Average order value',critical:'Critical inventory alerts',
      unavailable:'Unavailable',warning:'Data warning',headingDesc:'Manage Shopify, Trendyol, Amazon, Etsy, Hepsiburada, and WooCommerce stores from one hub.',
      title:'Store & Marketplace Connections',
      connPill:'Multi-Marketplace Live Sync',
      description:'Connect your Shopify or marketplace stores to run real-time order, inventory, net profit, and AI analytics in one panel.',
      login:'Sign in',email:'Email',password:'Password',logout:'Sign out',plan:'Plan',
      shop:'Shopify store address',connect:'Connect with Shopify',reconnect:'Reconnect in Shopify',
      refresh:'Refresh status',loadingStatus:'Checking store status…',demoAccount:'Sample store (demo). Your real account and stores are not shown here.',unread:'Your store connections could not be read right now. This does not mean you have no store.',again:'Try again',mpUnread:'Your marketplace connections could not be read right now. Refresh the status to try again.',signed:'Signed in',loginFirst:'Sign in before connecting a store.',
      none:'No connected stores or marketplaces found yet.',connected:'Connected Stores & Marketplaces',
      invalid:'Enter a valid myshopify.com address.',working:'Fetching live store data & running AI analysis…',
      reconnecting:'Opening Shopify authorization…',
      failed:'Could not complete the request. Please try again.',
      expiredAuth:'Your Shopify store connection needs to be refreshed. Click the button below to approve it again in one click.',
      limitReached:'Monthly analysis limit reached.',
      badLogin:'Incorrect email or password.',analysis:'Run live store analysis',
      analysisInfo:'Live analysis pulls real orders and products across your connected store and updates Smart Insights automatically.',
      orders:'Orders',products:'Products',result:'Live Store Analysis Summary',mode:'Data source',
      returned:'Shopify connection completed. Checking status.',
      failedReturn:'Shopify connection was not completed. Please try again.',
      notLive:'The server did not confirm live store data; no result is shown.',
      session:'Your session is invalid or expired. Please sign in again.',
      openInsights:'View in Smart Insights →',health:'Health Score',
      ecoTitle:'Supported Store & Marketplace Channels',
      ecoCards:[
        ['Shopify','Active · OAuth','Syncs orders, products, photos, and fulfillment data directly.','active','shopify'],
        ['Trendyol','Active · Seller API','Pulls Trendyol order packages, approved listings, images, and returns.','active','trendyol'],
        ['Amazon','Active · SP-API','Connects EU/TR, NA, and FE Amazon seller accounts via LWA token.','active','amazon'],
        ['Etsy','Active · Open API v3','Syncs Etsy shop receipts, shipping, and active product listings.','active','etsy'],
        ['Hepsiburada','Active · Merchant API','Pulls Hepsiburada OMS orders, shipments, and catalog stock.','active','hepsiburada'],
        ['WooCommerce','Active · REST v3','Connects any WordPress / WooCommerce store via REST keys.','active','woocommerce']
      ],
      scopeNames:{read_orders:'Orders',read_all_orders:'All Orders',read_products:'Products',read_inventory:'Inventory',read_fulfillments:'Fulfillments',read_locations:'Locations',read_customers:'Customers',read_analytics:'Analytics'},
      statusLabels:{connected:'Live & Connected',disconnected:'Disconnected'},
      addStoreTitle:'Connect Store / Marketplace',
      addStoreSub:'Pick a platform and save your API credentials once to automate profit & AI sync.',
      aiHeading:'Live AI Operations Brief',
      aiSubReady:'Real-time AI analysis connected to your live store and workspace numbers.',
      aiRunShopify:'Run Live Shopify AI Analysis',
      aiRunLedger:'Generate AI Insights from Current Numbers',
      aiNeedStore:'Run AI insights on your current numbers right away, or connect Shopify / a marketplace for live store analysis.',
      aiWorking:'AI is analyzing your data…',
      aiFindings:'Top Findings',
      aiQuickWins:'Quick Wins This Week',
      aiLedgerTag:'Live AI Review (Workspace Numbers)',
      aiShopifyTag:'Live Store + AI Analysis',
      kpiChannels:'Connected Channels',kpiOrders:'Synced Orders',kpiProducts:'Active Products / SKUs',
      disconnectBtn:'Disconnect',guideBtn:'? How to Get API Keys',closeGuide:'Close',
      lastSyncLbl:'Last sync',noSyncYet:'Ready',mpConnecting:'connecting and syncing live data…',
      mpConnectedMsg:'connected!',mpDisconnectedMsg:'Marketplace connection removed.',
      mpAiLabel:'AI Analysis'
    },
    de:{
      revenue:'Umsatz (Shop-Währung)',aov:'Durchschnittlicher Bestellwert',critical:'Kritische Lagerhinweise',
      unavailable:'Nicht verfügbar',warning:'Datenhinweis',headingDesc:'Verwalten Sie Shopify, Trendyol, Amazon, Etsy, Hepsiburada und WooCommerce an einem Ort.',
      title:'Shop- & Marktplatz-Verbindungen',
      connPill:'Multi-Marktplatz Live-Sync',
      description:'Verbinden Sie Ihre Shopify- oder Marktplatz-Konten für Live-Bestellungen, Margen und KI-Analysen in einem Panel.',
      login:'Anmelden',email:'E-Mail',password:'Passwort',logout:'Abmelden',plan:'Tarif',
      shop:'Shopify-Shop-Adresse',connect:'Mit Shopify verbinden',reconnect:'In Shopify neu verbinden',
      refresh:'Status aktualisieren',loadingStatus:'Shop-Status wird geprüft…',demoAccount:'Beispiel-Shop (Demo). Ihr echtes Konto und Ihre Shops erscheinen hier nicht.',unread:'Ihre Shop-Verbindungen konnten gerade nicht gelesen werden. Das heißt nicht, dass kein Shop verbunden ist.',again:'Erneut versuchen',mpUnread:'Ihre Marktplatz-Verbindungen konnten gerade nicht gelesen werden. Aktualisieren Sie den Status, um es erneut zu versuchen.',signed:'Angemeldet',loginFirst:'Bitte melden Sie sich zuerst an.',
      none:'Noch kein verbundener Shop oder Marktplatz gefunden.',connected:'Verbundene Shops & Marktplätze',
      invalid:'Bitte geben Sie eine gültige myshopify.com-Adresse ein.',working:'Live-Shop-Daten & KI-Analyse werden geladen…',
      reconnecting:'Shopify-Autorisierung wird geöffnet…',
      failed:'Die Anfrage konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.',
      expiredAuth:'Ihre Shopify-Verbindung muss erneuert werden. Klicken Sie unten auf den Button, um sie mit einem Klick zu bestätigen.',
      limitReached:'Monatliches Analyselimit erreicht.',
      badLogin:'E-Mail oder Passwort ist falsch.',analysis:'Live-Shop-Analyse starten',
      analysisInfo:'Die Live-Analyse lädt echte Bestell- und Produktdaten und aktualisiert Ihre KI-Einblicke automatisch.',
      orders:'Bestellungen',products:'Produkte',result:'Shop-Analyse',mode:'Datenquelle',
      returned:'Shopify-Verbindung abgeschlossen. Status wird geprüft.',
      failedReturn:'Shopify-Verbindung nicht abgeschlossen. Bitte erneut versuchen.',
      notLive:'Der Server hat keine Live-Shop-Daten bestätigt.',
      session:'Ihre Sitzung ist ungültig oder abgelaufen.',
      openInsights:'In KI-Einblicken öffnen →',health:'Gesundheitswert',
      ecoTitle:'Unterstützte Shop- & Marktplatz-Kanäle',
      ecoCards:[
        ['Shopify','Aktiv · OAuth','Synchronisiert Bestellungen, Produkte und Bestände direkt.','active','shopify'],
        ['Trendyol','Aktiv · Seller API','Lädt Trendyol-Bestellungen, freigegebene Produkte und Retouren.','active','trendyol'],
        ['Amazon','Aktiv · SP-API','Verbindet EU/TR, NA und FE Amazon-Shops via LWA-Token.','active','amazon'],
        ['Etsy','Aktiv · Open API v3','Synchronisiert Etsy-Belege und aktive Shop-Listings.','active','etsy'],
        ['Hepsiburada','Aktiv · Merchant API','Lädt Hepsiburada OMS-Bestellungen und Angebotsbestände.','active','hepsiburada'],
        ['WooCommerce','Aktiv · REST v3','Verbindet WordPress / WooCommerce Shops über REST-Keys.','active','woocommerce']
      ],
      scopeNames:{read_orders:'Bestellungen',read_all_orders:'Alle Bestellungen',read_products:'Produkte',read_inventory:'Bestand',read_fulfillments:'Versand',read_locations:'Standorte',read_customers:'Kunden',read_analytics:'Analysen'},
      statusLabels:{connected:'Live & Verbunden',disconnected:'Getrennt'},
      addStoreTitle:'Shop / Marktplatz verbinden',
      addStoreSub:'Plattform wählen und API-Daten einmalig speichern für automatische Gewinn- & KI-Syncs.',
      aiHeading:'Live-KI-Analyse',
      aiSubReady:'Echtzeit-KI-Analyse verbunden mit Ihrem Shop und Ihren Arbeitsbereichsdaten.',
      aiRunShopify:'Live-Shopify-KI-Analyse starten',
      aiRunLedger:'KI-Einblicke aus aktuellen Zahlen erstellen',
      aiNeedStore:'Starten Sie eine KI-Auswertung Ihrer aktuellen Zahlen oder verbinden Sie Shopify / einen Marktplatz.',
      aiWorking:'KI analysiert Ihre Daten…',
      aiFindings:'Wichtigste Erkenntnisse',
      aiQuickWins:'Empfohlene Schritte',
      aiLedgerTag:'Live-KI-Auswertung (Aktuelle Zahlen)',
      aiShopifyTag:'Live Shop + KI-Analyse',
      kpiChannels:'Verbundene Kanäle',kpiOrders:'Synchronisierte Bestellungen',kpiProducts:'Aktive Produkte / SKUs',
      disconnectBtn:'Trennen',guideBtn:'? API-Schlüssel finden',closeGuide:'Schließen',
      lastSyncLbl:'Letzter Sync',noSyncYet:'Bereit',mpConnecting:'wird verbunden und Daten geladen…',
      mpConnectedMsg:'verbunden!',mpDisconnectedMsg:'Marktplatz-Verbindung entfernt.',
      mpAiLabel:'KI-Analyse'
    }
  };
  const getLang=()=>localStorage.getItem('ops-language')||'tr';
  const w=()=>translations[getLang()]||translations.tr;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const safeGetSt=(s,k)=>{try{return s.getItem(k)||'';}catch{return '';}};
  const safeSetSt=(s,k,v)=>{try{s.setItem(k,v);}catch{}};
  let token=(typeof window.opsAuthToken==='function'&&window.opsAuthToken())||safeGetSt(sessionStorage,key)||safeGetSt(localStorage,localKey)||'',stores=[],marketplaces=[],selectedChannel='shopify',currentEmail='',busy=false;
  // Whose screen this is. Every answer remembers the era it was asked in; one from an earlier era is refused.
  const accountOf=tok=>window.opsAccountOf?window.opsAccountOf(tok):tok;
  let connReading=null,era=0,owner=accountOf(token),connState='idle',connFlight=null,mpUnread=false;
  const isDemo=()=>/@ops-demo\.local$/i.test(currentEmail);
  const url=new URL(location.href),fragment=new URLSearchParams(url.hash.slice(1)),callbackToken=fragment.get('token');
  if(callbackToken&&callbackToken.length<8192){
    token=callbackToken;
    safeSetSt(sessionStorage,key,token);
    safeSetSt(localStorage,localKey,token);
    fragment.delete('token');
    url.hash=fragment.toString();
    history.replaceState(null,'',url.pathname+url.search+url.hash);
  }
  const callbackError=url.searchParams.has('shopify_error');
  if(callbackError){url.searchParams.delete('shopify_error');history.replaceState(null,'',url.pathname+url.search+url.hash);}

  const style=document.createElement('style');
  style.textContent=`
    @keyframes opsFadeSlide{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
    @keyframes opsBeacon{0%,100%{box-shadow:0 0 0 0 rgba(47,107,62,.45)}70%{box-shadow:0 0 0 10px rgba(47,107,62,0)}}
    @keyframes opsOrbFloat{0%,100%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(-10px,-12px,0) scale(1.06)}}
    @keyframes opsShimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
    .ops-conn-hero{position:relative;overflow:hidden;border-radius:16px;padding:22px 24px;background:linear-gradient(135deg,#171611 0%,#292316 65%,#493718 100%);color:#fff;margin-bottom:14px;border:1px solid rgba(232,184,75,.28);box-shadow:0 16px 40px rgba(23,21,16,.14);animation:opsFadeSlide .45s ease both}
    .ops-conn-orb{position:absolute;right:-40px;top:-45px;width:165px;height:165px;border-radius:50%;background:radial-gradient(circle at 30% 30%,rgba(251,229,170,.48),rgba(201,150,58,.15) 60%,transparent 75%);pointer-events:none;animation:opsOrbFloat 7s ease-in-out infinite}
    .ops-conn-pill{display:inline-flex;align-items:center;gap:8px;padding:5px 11px;border-radius:99px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.15);font-size:11.5px;font-weight:600;color:#f4dfaa;margin-bottom:8px}
    .ops-beacon{width:8px;height:8px;border-radius:50%;background:#46c478;animation:opsBeacon 2s infinite}
    .ops-conn-hero h2{margin:0 0 5px;color:#fff;font-size:21px}
    .ops-conn-hero p{margin:0;color:#d6cbb8;font-size:13px;line-height:1.5;max-width:66ch}
    .ops-account{max-width:none;width:100%;margin-bottom:20px;padding:0;background:transparent!important;border:0!important;box-shadow:none!important}
    .ops-conn-topbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:14px;padding:12px 18px;margin-bottom:14px;box-shadow:0 6px 20px rgba(68,53,27,.05)}
    .ops-conn-top-right{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .ops-conn-inline-kpis{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .ops-conn-kpi-pill{display:inline-flex;align-items:center;gap:6px;background:var(--od-well,#faf7f0);border:1px solid var(--od-line,#e6decb);border-radius:99px;padding:5px 11px;font-size:12px;color:var(--ops-muted,#665c4c)}
    .ops-conn-kpi-pill b{color:var(--ops-ink,#171510);font-weight:700}
    .ops-conn-stack{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
    .ops-conn-card{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:16px;padding:20px 22px;box-shadow:0 8px 26px rgba(68,53,27,.05)}
    .ops-connect-hub{display:grid;grid-template-columns:300px minmax(0,1fr);background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:16px;overflow:hidden;box-shadow:0 8px 26px rgba(68,53,27,.05)}
    .ops-mp-rail{background:var(--od-well,#fbfaf6);border-right:1px solid var(--od-line,#ebe3d5);padding:16px;display:grid;gap:8px;align-content:start}
    .ops-mp-rail-head{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ops-muted,#8c7d65);margin:2px 4px 4px}
    .ops-mp-tile{width:100%;text-align:left;background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e5ddd0);border-radius:12px;padding:11px 13px;cursor:pointer;display:grid;gap:3px;transition:all .16s ease}
    .ops-mp-tile:hover{border-color:#cfa24d;transform:translateX(2px)}
    .ops-mp-tile.active{background:#171611;border-color:#171611;color:#fff;box-shadow:0 8px 20px rgba(23,21,16,.14)}
    .ops-mp-tile-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .ops-mp-tile-top strong{font-size:13.5px;font-weight:700}
    .ops-mp-tile-badge{font-size:10px;font-weight:700;padding:2px 7px;border-radius:99px;background:var(--od-well,#f2ece0);color:var(--ops-muted,#6d5932)}
    .ops-mp-tile.active .ops-mp-tile-badge{background:rgba(232,184,75,.2);color:#f4d482}
    .ops-mp-tile-sub{font-size:11.5px;color:var(--ops-muted,#786f60);line-height:1.35}
    .ops-mp-tile.active .ops-mp-tile-sub{color:#cec3b0}
    .ops-mp-form-pane{padding:22px 24px;display:flex;flex-direction:column;justify-content:center}
    .ops-account label{display:block;margin:10px 0;font-weight:600}
    .ops-account label span{display:block;margin-bottom:5px;font-size:13px}
    .ops-account input{width:100%;max-width:none}
    .ops-account [hidden]{display:none!important}
    .ops-account-state{min-height:0;margin:0 0 12px;font-size:13px;line-height:1.5;color:#705c3d}
    .ops-account-state:empty{display:none}
    .ops-account-state.err{background:var(--od-wash-negative,#fdf3f2);border:1px solid var(--od-edge-negative,#ecc6c1);color:var(--ops-negative,#8c2d2d);padding:12px 14px;border-radius:10px}
    .ops-account-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
    .ops-account-stores{display:grid;grid-template-columns:1fr;gap:10px;margin:0}
    .ops-store-card{display:flex;flex-direction:row;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;padding:16px 20px;border:1px solid var(--od-line,#e4ddd2);border-radius:14px;background:linear-gradient(180deg,#fffdf9 0%,#f9f5eb 100%);transition:transform .22s ease,box-shadow .22s ease,border-color .22s ease;animation:opsFadeSlide .38s ease both}
    .ops-store-card:hover{transform:translateY(-2px);border-color:#d5b474;box-shadow:0 12px 26px rgba(68,53,27,.08)}
    .ops-store-info{display:grid;gap:6px;min-width:min(240px,100%);flex:1}
    .ops-store-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .ops-store-title{display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px;color:var(--ops-ink,#171510)}
    .ops-store-pill{background:var(--od-wash-positive,#e8f5eb);color:var(--ops-positive,#2f6b3e);padding:4px 10px;border-radius:99px;font-size:11px;font-weight:700}
    .ops-store-scopes{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}
    .ops-scope-chip{font-size:11px;padding:3px 8px;border-radius:99px;background:var(--od-well,#efe8da);color:#624d2b;font-weight:600}
    .ops-store-btns{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .ops-loading-bar{height:6px;border-radius:99px;background:linear-gradient(90deg,#eee6d7 25%,#e8b84b 50%,#eee6d7 75%);background-size:200% 100%;animation:opsShimmer 1.3s linear infinite;margin:12px 0}
    .ops-analysis-card{background:#171611;color:#fff;border-radius:14px;padding:20px;margin-top:14px;border:1px solid #3c3322;animation:opsFadeSlide .4s ease both}
    .ops-analysis-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0}
    .ops-analysis-stat{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:12px}
    .ops-analysis-stat span{display:block;font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#c5b696;margin-bottom:4px}
    .ops-analysis-stat b{font-size:18px;color:#fff}
    .ops-mp-note{font-size:12px;color:var(--ops-muted,#746b5c);background:var(--od-well,#faf7f0);border:1px solid var(--od-line,#ece3d2);border-radius:10px;padding:10px 12px;line-height:1.5;margin-top:12px}
    .ops-mp-fields select{width:100%;padding:9px 11px;border:1px solid var(--od-line,#dcd3c4);border-radius:8px;background:var(--ops-surface,#fff);font-size:13.5px}
    .ops-mp-pw-wrap{position:relative;display:flex;align-items:center}
    .ops-mp-pw-wrap input{padding-right:38px}
    .ops-mp-eye{position:absolute;right:8px;background:none;border:0;cursor:pointer;color:var(--ops-muted,#786f60);font-size:13px;padding:4px 6px}
    .ops-mp-guide-btn{background:none;border:0;padding:0;margin-top:8px;color:var(--od-accent-text,#9a702a);font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline;display:inline-flex;align-items:center;gap:4px}
    .ops-mp-dialog{max-width:560px;width:92%;border:1px solid var(--od-line,#e4ddd2);border-radius:18px;padding:0;box-shadow:0 26px 65px rgba(23,21,16,.24)}
    .ops-mp-dialog::backdrop{background:rgba(23,21,16,.48);backdrop-filter:blur(3px)}
    .ops-ch-tag{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700;background:#171611;color:#f3d286}
    @media(max-width:900px){.ops-connect-hub{grid-template-columns:1fr}.ops-mp-rail{border-right:0;border-bottom:1px solid var(--od-line,#ebe3d5);grid-template-columns:repeat(2,1fr)}}
    @media(max-width:600px){.ops-mp-rail,.ops-analysis-grid,.ops-account-stores{grid-template-columns:1fr}}
    #insights .notice{max-width:none!important;width:100%}
    .ops-ins-head{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:14px}
    .ops-ins-actions{display:flex;gap:8px;flex-wrap:wrap}
    .ops-finding{padding:13px 15px;border-radius:10px;border:1px solid var(--od-line,#ece5d8);background:var(--od-well,#faf8f4);margin-top:10px;border-left:4px solid #c9963a;animation:opsFadeSlide .35s ease both}
    .ops-finding.critical{border-left-color:#b65f5b;background:var(--od-well,#fdf6f5)}
    .ops-finding.warning{border-left-color:#d3a64c;background:var(--od-well,#fcf8ee)}
    .ops-finding-sev{font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--od-accent-text,#8a6a2a);margin-bottom:4px}
    .ops-ins-structured{display:grid;gap:10px;margin-top:14px}
    .ops-ins-item{background:var(--od-well,#faf8f3);border:1px solid var(--od-line,#e8e0d2);border-left:3px solid #c9963a;border-radius:11px;padding:13px 15px;line-height:1.6}
    .ops-ins-item strong{display:block;color:var(--ops-ink,#171510);margin-bottom:4px;font-size:14px}
    .ops-ins-item p{margin:0;color:var(--ops-ink,#4a4439);font-size:13.5px}
    @media(max-width:950px){.ops-conn-grid{grid-template-columns:1fr}}
    @media(max-width:850px){.ops-analysis-grid,.ops-eco-grid{grid-template-columns:1fr 1fr}}
    @media(max-width:560px){.ops-analysis-grid,.ops-eco-grid{grid-template-columns:1fr}}
    @media(prefers-reduced-motion:reduce){.ops-conn-hero,.ops-conn-orb,.ops-beacon,.ops-store-card,.ops-eco-card,.ops-loading-bar,.ops-analysis-card,.ops-finding{animation:none!important;transition:none!important}}
  `;
  document.head.append(style);

  const host=document.querySelector('#connections');
  if(!host)return;

  const heroBanner=document.createElement('div');
  heroBanner.className='ops-conn-hero';
  heroBanner.innerHTML=`<div class="ops-conn-orb"></div><div class="ops-conn-pill"><span class="ops-beacon"></span><span data-text="connPill"></span></div><h2 data-text="title"></h2><p data-text="description"></p>`;

  const box=document.createElement('div');
  box.className='ops-account';
  box.innerHTML=`
    <div class="ops-conn-topbar">
      <div class="ops-account-summary" style="font-weight:600;color:var(--ops-ink,#2c2a25)"></div>
      <div class="ops-conn-top-right">
        <div class="ops-conn-inline-kpis" id="ops-conn-kpis"></div>
        <button class="secondary ops-refresh" type="button" data-text="refresh" style="padding:8px 13px;font-size:12.5px"></button>
      </div>
    </div>
    <p class="ops-account-state" role="status"></p>
    <div class="ops-loading-bar" id="ops-conn-loader" hidden></div>
    <div class="ops-account-active" hidden>
      <div class="ops-conn-stack">
        <div class="ops-conn-card">
          <div class="ops-account-stores"></div>
          <div class="ops-analysis-result" aria-live="polite"></div>
        </div>
        <div class="ops-connect-hub">
          <div class="ops-mp-rail" id="ops-mp-rail"></div>
          <div class="ops-mp-form-pane">
            <strong style="font-size:17px;display:block;margin-bottom:4px" data-text="addStoreTitle"></strong>
            <p class="muted" style="font-size:13px;margin:0 0 12px;line-height:1.5" data-text="addStoreSub"></p>
            <form class="ops-connect">
              <label><span data-text="shop"></span><input type="text" name="shop" required placeholder="your-store.myshopify.com" autocomplete="off"></label>
              <div class="ops-account-actions">
                <button class="primary" type="submit" style="width:100%" data-text="connect"></button>
              </div>
            </form>
            <form class="ops-mp-connect ops-mp-fields" hidden></form>
            <p class="muted" style="margin:12px 0 0;font-size:12px;line-height:1.5" data-text="analysisInfo"></p>
          </div>
        </div>
      </div>
    </div>
    <dialog id="ops-mp-guide-dialog" class="ops-mp-dialog"></dialog>
    <form class="ops-conn-card ops-login" hidden>
      <label><span data-text="email"></span><input type="email" name="email" required autocomplete="email"></label>
      <label><span data-text="password"></span><input type="password" name="password" required autocomplete="current-password" minlength="6"></label>
      <button class="primary" type="submit" data-text="login"></button>
    </form>
  `;

  const ecoBox=document.createElement('div');
  ecoBox.className='ops-eco-wrap';

  const oldNotice=host.querySelector('.notice');
  host.insertBefore(heroBanner,oldNotice);
  host.insertBefore(box,oldNotice);
  host.insertBefore(ecoBox,oldNotice);
  if(oldNotice)oldNotice.style.display='none';

  const login=box.querySelector('.ops-login'),
        active=box.querySelector('.ops-account-active'),
        status=box.querySelector('.ops-account-state'),
        loader=document.getElementById('ops-conn-loader'),
        summary=box.querySelector('.ops-account-summary'),
        storeBox=box.querySelector('.ops-account-stores'),
        connect=box.querySelector('.ops-connect'),
        result=box.querySelector('.ops-analysis-result');

  function analysisStorageKey(){return 'ops_last_analysis:'+(currentEmail||'anon');}
  function saveLastAnalysis(payload){
    try{localStorage.setItem(analysisStorageKey(),JSON.stringify(payload));}catch{}
    renderInsights(payload);
    updateOverviewInsightCard(payload);
  }
  function loadLastAnalysis(){
    try{
      const raw=localStorage.getItem(analysisStorageKey());
      return raw?JSON.parse(raw):null;
    }catch{return null;}
  }

  function renderEco(){
    const rail=document.getElementById('ops-mp-rail');
    if(!rail)return;
    const t=w();
    rail.innerHTML=`<div class="ops-mp-rail-head">${esc(t.ecoTitle)}</div>`+t.ecoCards.map(c=>{
      const ch=c[4]||'shopify';
      const isActive=selectedChannel===ch;
      return `<button type="button" class="ops-mp-tile${isActive?' active':''}" data-mp-ch="${esc(ch)}"><div class="ops-mp-tile-top"><strong>${esc(c[0])}</strong><span class="ops-mp-tile-badge">${esc(c[1])}</span></div><div class="ops-mp-tile-sub">${esc(c[2])}</div></button>`;
    }).join('');
    rail.querySelectorAll('[data-mp-ch]').forEach(btn=>{
      btn.onclick=()=>setChannelTab(btn.dataset.mpCh);
    });
  }

  const mpForm=box.querySelector('.ops-mp-connect');
  const kpiBox=document.getElementById('ops-conn-kpis');
  const guideDlg=document.getElementById('ops-mp-guide-dialog');
  const MP_CONFIG={
    trendyol:{
      name:'Trendyol',currency:'TRY',region:'TR',
      portalUrl:'https://partner.trendyol.com',
      btn:{tr:'Trendyol Mağazasını Bağla & Çek',en:'Connect & Sync Trendyol Store',de:'Trendyol verbinden & laden'},
      guide:{
        tr:'Trendyol Satıcı Paneli → Hesap Bilgilerim → Entegrasyon Bilgileri sayfasından Satıcı ID, API Key ve API Secret alın.',
        en:'Copy Supplier ID, API Key & API Secret from Trendyol Seller Panel → Account Info → Integration Details.',
        de:'Kopieren Sie Verkäufer-ID, API-Key & API-Secret im Trendyol-Händlerportal unter Integrationen.'
      },
      steps:{
        tr:['partner.trendyol.com üzerinden satıcı hesabınıza girin.','Sağ üst menüden Hesap Bilgilerim → Entegrasyon Bilgileri sekmesini açın.','Satıcı ID (Supplier ID), API Key ve API Secret değerlerini kopyalayıp buraya yapıştırın.'],
        en:['Sign in to partner.trendyol.com with your seller account.','Open Account Info → Integration Details from the top-right menu.','Copy Supplier ID, API Key, and API Secret and paste them here.'],
        de:['Melden Sie sich bei partner.trendyol.com an.','Öffnen Sie Kontodaten → Integrationsdetails.','Kopieren Sie Supplier-ID, API-Key & Secret und fügen Sie sie hier ein.']
      },
      fields:[
        {k:'store_label',l:{tr:'Mağaza Adı (Opsiyonel)',en:'Store Label (Optional)',de:'Shop-Name (Optional)'},p:{tr:'Örn. Trendyol Mağazam',en:'e.g. Trendyol Store',de:'z. B. Trendyol-Shop'},req:false},
        {k:'seller_id',l:{tr:'Satıcı ID (Supplier ID)',en:'Supplier / Seller ID',de:'Verkäufer-ID (Supplier ID)'},p:{tr:'Örn. 123456',en:'e.g. 123456',de:'z. B. 123456'},req:true},
        {k:'api_key',l:{tr:'API Key',en:'API Key',de:'API-Key'},p:{tr:'Trendyol API Key',en:'Trendyol API Key',de:'Trendyol API-Key'},req:true,type:'password'},
        {k:'api_secret',l:{tr:'API Secret Key',en:'API Secret Key',de:'API-Secret'},p:{tr:'Trendyol API Secret',en:'Trendyol API Secret',de:'Trendyol API-Secret'},req:true,type:'password'}
      ]
    },
    amazon:{
      name:'Amazon SP-API',currency:'USD',region:'EU',
      portalUrl:'https://sellercentral.amazon.com/apps/manage',
      btn:{tr:'Amazon SP-API Bağla & Çek',en:'Connect & Sync Amazon SP-API',de:'Amazon SP-API verbinden'},
      guide:{
        tr:'Seller Central → Apps & Services → Develop Apps üzerinden LWA Client ID, Client Secret ve Refresh Token girin (SigV4 gerekmez).',
        en:'Create a self-authorized app in Seller Central → Develop Apps to obtain LWA Client ID, Secret & Refresh Token (no SigV4 needed).',
        de:'Erstellen Sie eine eigene App in Seller Central → Apps entwickeln für LWA Client-ID, Secret & Refresh Token.'
      },
      steps:{
        tr:['Seller Central → Apps & Services → Develop Apps sayfasına gidin.','Kendi mağazanız için "Self-authorized Private App" oluşturup Orders + Inventory rollerini açın.','View Credentials altından LWA Client ID, Client Secret ve Authorize diyerek Refresh Token (Atzr|...) alın.'],
        en:['Open Seller Central → Apps & Services → Develop Apps.','Create a Self-authorized Private App with Orders & Listings read permissions.','Copy LWA Client ID, Client Secret, and generate the LWA Refresh Token (Atzr|...).'],
        de:['Öffnen Sie Seller Central → Apps & Services → Apps entwickeln.','Erstellen Sie eine selbst autorisierte App mit Lesezugriff auf Bestellungen & Angebote.','Kopieren Sie LWA Client-ID, Client-Secret und Refresh Token (Atzr|...).']
      },
      fields:[
        {k:'store_label',l:{tr:'Mağaza Adı (Opsiyonel)',en:'Store Label (Optional)',de:'Shop-Name (Optional)'},p:{tr:'Örn. Amazon TR / EU',en:'e.g. Amazon US / EU',de:'z. B. Amazon DE / EU'},req:false},
        {k:'region',l:{tr:'SP-API Bölgesi',en:'SP-API Region',de:'SP-API-Region'},type:'select',opts:[['EU','EU / UK / TR / DE'],['NA','North America (US / CA)'],['FE','Far East (JP / AU)']]},
        {k:'marketplace_id',l:{tr:'Marketplace ID',en:'Marketplace ID',de:'Marktplatz-ID'},type:'select',opts:[['A33AVAJ2PDY3EV','Türkiye (A33AVAJ2PDY3EV)'],['A1PA6795UKMFR9','Deutschland / DE (A1PA6795UKMFR9)'],['A1F83G8C2ARO7P','UK (A1F83G8C2ARO7P)'],['ATVPDKIKX0DER','USA (ATVPDKIKX0DER)'],['A13V1IB3VIYZZH','France (A13V1IB3VIYZZH)']]},
        {k:'seller_id',l:{tr:'Seller Token (Opsiyonel)',en:'Seller ID (Optional)',de:'Verkäufer-Token (Optional)'},p:{tr:'A1B2C3D4...',en:'A1B2C3D4...',de:'A1B2C3D4...'},req:false},
        {k:'lwa_client_id',l:{tr:'LWA Client ID',en:'LWA Client ID',de:'LWA Client-ID'},p:{tr:'amzn1.application-oa2-client...',en:'amzn1.application-oa2-client...',de:'amzn1.application-oa2-client...'},req:true},
        {k:'lwa_client_secret',l:{tr:'LWA Client Secret',en:'LWA Client Secret',de:'LWA Client-Secret'},p:{tr:'Client Secret',en:'Client Secret',de:'Client-Secret'},req:true,type:'password'},
        {k:'lwa_refresh_token',l:{tr:'LWA Refresh Token',en:'LWA Refresh Token',de:'LWA Refresh-Token'},p:{tr:'Atzr|...',en:'Atzr|...',de:'Atzr|...'},req:true,type:'password'}
      ]
    },
    etsy:{
      name:'Etsy Open API v3',currency:'USD',region:'GLOBAL',
      portalUrl:'https://www.etsy.com/developers/your-apps',
      btn:{tr:'Etsy Mağazasını Bağla & Çek',en:'Connect & Sync Etsy Shop',de:'Etsy-Shop verbinden'},
      guide:{
        tr:'Etsy Developers → Your Apps ekranından API Keystring ve OAuth 2.0 Access Token değerinizi girin.',
        en:'Enter your Etsy Shop ID, API Keystring, and OAuth 2.0 Access Token from Etsy Developers → Your Apps.',
        de:'Geben Sie Shop-ID, API-Keystring und OAuth-Access-Token aus Ihrem Etsy-Developer-Konto ein.'
      },
      steps:{
        tr:['etsy.com/developers/your-apps sayfasında kişisel bir uygulama oluşturun.','Keystring ve gerekiyorsa Shared Secret alanlarını kopyalayın.','Mağaza ID (sayısal) ve transactions_r / listings_r yetkili OAuth Access Token değerinizi girin.'],
        en:['Create a personal app on etsy.com/developers/your-apps.','Copy your Keystring (and Shared Secret if required).','Paste your numeric Shop ID and OAuth Access Token (with transactions_r & listings_r scopes).'],
        de:['Erstellen Sie eine App unter etsy.com/developers/your-apps.','Kopieren Sie Keystring und ggf. Shared Secret.','Fügen Sie Ihre numerische Shop-ID und Ihr OAuth Access Token ein.']
      },
      fields:[
        {k:'store_label',l:{tr:'Mağaza Adı (Opsiyonel)',en:'Shop Label (Optional)',de:'Shop-Name (Optional)'},p:{tr:'Örn. Etsy Studio',en:'e.g. Etsy Studio',de:'z. B. Etsy Studio'},req:false},
        {k:'shop_id',l:{tr:'Etsy Shop ID',en:'Etsy Shop ID',de:'Etsy Shop-ID'},p:{tr:'Örn. 12345678',en:'e.g. 12345678',de:'z. B. 12345678'},req:true},
        {k:'api_key',l:{tr:'API Keystring (Client ID)',en:'API Keystring (Client ID)',de:'API-Keystring'},p:{tr:'Etsy Keystring',en:'Etsy Keystring',de:'Etsy Keystring'},req:true},
        {k:'shared_secret',l:{tr:'Shared Secret (Opsiyonel)',en:'Shared Secret (Optional)',de:'Shared Secret (Optional)'},p:{tr:'Keystring ile gerekiyorsa girin',en:'If required with Keystring',de:'Falls erforderlich'},req:false,type:'password'},
        {k:'access_token',l:{tr:'OAuth 2.0 Access Token',en:'OAuth 2.0 Access Token',de:'OAuth 2.0 Access Token'},p:{tr:'12345678.token...',en:'12345678.token...',de:'12345678.token...'},req:true,type:'password'}
      ]
    },
    hepsiburada:{
      name:'Hepsiburada',currency:'TRY',region:'TR',
      portalUrl:'https://merchant.hepsiburada.com',
      btn:{tr:'Hepsiburada Mağazasını Bağla & Çek',en:'Connect & Sync Hepsiburada',de:'Hepsiburada verbinden'},
      guide:{
        tr:'Hepsiburada Merchant Portal → Entegrasyonlar bölümünden Merchant ID ve Servis Anahtarı alın.',
        en:'Copy Merchant ID and Service Key from Hepsiburada Merchant Portal → Integrations.',
        de:'Kopieren Sie Merchant-ID & Service-Key aus dem Hepsiburada Merchant Portal.'
      },
      steps:{
        tr:['merchant.hepsiburada.com hesabınıza giriş yapın.','Entegrasyon / Geliştirici ayarlarından Merchant ID ve Servis Anahtarı (Secret Key) oluşturun.','Buraya yapıştırıp Canlı (Production) seçerek bağlanın.'],
        en:['Sign in to merchant.hepsiburada.com.','Create or copy your Merchant ID and Service Key under Integration settings.','Paste them here and select Production to sync orders & stock.'],
        de:['Melden Sie sich bei merchant.hepsiburada.com an.','Kopieren Sie Merchant-ID und Service-Key.','Hier einfügen und Production wählen.']
      },
      fields:[
        {k:'store_label',l:{tr:'Mağaza Adı (Opsiyonel)',en:'Store Label (Optional)',de:'Shop-Name (Optional)'},p:{tr:'Örn. Hepsiburada Mağazam',en:'e.g. Hepsiburada Store',de:'z. B. Hepsiburada'},req:false},
        {k:'merchant_id',l:{tr:'Merchant ID',en:'Merchant ID',de:'Merchant-ID'},p:{tr:'Örn. 7b2c...-...',en:'e.g. 7b2c...-...',de:'z. B. 7b2c...'},req:true},
        {k:'service_key',l:{tr:'Servis Anahtarı (Secret Key)',en:'Service Key',de:'Service-Key'},p:{tr:'Hepsiburada Service Key',en:'Hepsiburada Service Key',de:'Service-Key'},req:true,type:'password'},
        {k:'environment',l:{tr:'Ortam',en:'Environment',de:'Umgebung'},type:'select',opts:[['production','Production (Live)'],['sandbox','Test / Sandbox (SIT)']]}
      ]
    },
    woocommerce:{
      name:'WooCommerce',currency:'TRY',region:'GLOBAL',
      portalUrl:'https://woocommerce.com/document/woocommerce-rest-api/',
      btn:{tr:'WooCommerce Mağazasını Bağla & Çek',en:'Connect & Sync WooCommerce',de:'WooCommerce verbinden'},
      guide:{
        tr:'WordPress → WooCommerce → Ayarlar → Gelişmiş → REST API bölümünden "Okuma" yetkili Consumer Key / Secret oluşturun.',
        en:'In WordPress → WooCommerce → Settings → Advanced → REST API, create a Read key to get Consumer Key & Secret.',
        de:'Erstellen Sie in WordPress → WooCommerce → Einstellungen → Erweitert → REST-API einen Lese-Schlüssel.'
      },
      steps:{
        tr:['WordPress admin panelinden WooCommerce → Ayarlar → Gelişmiş → REST API açın.','Anahtar Ekle deyin, izin olarak "Okuma" (Read) seçip anahtar oluşturun.','Mağaza URL, Consumer Key (ck_...) ve Consumer Secret (cs_...) alanlarını girin.'],
        en:['Open WordPress Admin → WooCommerce → Settings → Advanced → REST API.','Click Add Key, choose Read permission, and generate keys.','Enter your Store URL, Consumer Key (ck_...), and Consumer Secret (cs_...).'],
        de:['Öffnen Sie WP Admin → WooCommerce → Einstellungen → Erweitert → REST-API.','Neuen Schlüssel mit Leserechten erstellen.','Shop-URL, Consumer Key (ck_...) & Secret (cs_...) eingeben.']
      },
      fields:[
        {k:'store_label',l:{tr:'Mağaza Adı (Opsiyonel)',en:'Store Label (Optional)',de:'Shop-Name (Optional)'},p:{tr:'Örn. WooCommerce Mağazam',en:'e.g. My Woo Store',de:'z. B. Mein Woo-Shop'},req:false},
        {k:'store_url',l:{tr:'Mağaza Web Adresi',en:'Store URL',de:'Shop-URL'},p:{tr:'https://magazaniz.com',en:'https://yourstore.com',de:'https://ihrshop.de'},req:true},
        {k:'consumer_key',l:{tr:'Consumer Key',en:'Consumer Key',de:'Consumer Key'},p:{tr:'ck_...',en:'ck_...',de:'ck_...'},req:true},
        {k:'consumer_secret',l:{tr:'Consumer Secret',en:'Consumer Secret',de:'Consumer Secret'},p:{tr:'cs_...',en:'cs_...',de:'cs_...'},req:true,type:'password'}
      ]
    }
  };

  function openGuideDialog(ch){
    if(!guideDlg)return;
    const spec=MP_CONFIG[ch];
    if(!spec)return;
    const lg=getLang(),t=w();
    const steps=spec.steps[lg]||spec.steps.tr;
    guideDlg.innerHTML=`
      <div style="display:flex;justify-content:space-between;align-items:center;padding:18px 20px;border-bottom:1px solid var(--od-line,#ece3d2);background:var(--od-well,#fbfaf6)">
        <div>
          <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--od-accent-text,#9a702a)">OPS Intelligence · ${esc(spec.name)}</div>
          <h3 style="margin:3px 0 0;font-size:17px">${esc(t.guideBtn.replace(/^\?\s*/,''))}</h3>
        </div>
        <button type="button" class="secondary" id="ops-mp-guide-close" style="padding:6px 12px;font-size:12px">${esc(t.closeGuide)}</button>
      </div>
      <div style="padding:18px 20px;display:grid;gap:12px">
        ${steps.map((stTxt,idx)=>`<div style="display:flex;gap:11px;align-items:flex-start"><span style="flex:0 0 24px;height:24px;border-radius:50%;background:#171611;color:#f3d286;display:grid;place-items:center;font-size:12px;font-weight:700">${idx+1}</span><p style="margin:2px 0 0;font-size:13.5px;line-height:1.5;color:var(--ops-ink,#3d372c)">${esc(stTxt)}</p></div>`).join('')}
        <div style="padding-top:8px;border-top:1px dashed var(--od-line,#e2dac9)">
          <a href="${esc(spec.portalUrl)}" target="_blank" rel="noopener" class="primary" style="display:inline-flex;padding:8px 14px;border-radius:8px;text-decoration:none;font-size:12.5px">${esc(spec.name)} Portal ↗</a>
        </div>
      </div>
    `;
    const cls=guideDlg.querySelector('#ops-mp-guide-close');
    if(cls)cls.onclick=()=>guideDlg.close();
    guideDlg.onclick=e=>{if(e.target===guideDlg)guideDlg.close();};
    guideDlg.showModal();
  }

  function renderMpForm(){
    if(!mpForm)return;
    const isShopify=selectedChannel==='shopify';
    const isEmbedded=document.documentElement.classList.contains('ops-embedded-shopify')||(typeof location!=='undefined'&&new URLSearchParams(location.search).get('embedded')==='1');
    let embNote=box.querySelector('.ops-shopify-embedded-note');
    if(isShopify&&isEmbedded){
      connect.hidden=true;
      mpForm.hidden=true;
      mpForm.replaceChildren();
      if(!embNote){
        embNote=document.createElement('div');
        embNote.className='ops-mp-note ops-shopify-embedded-note';
        connect.before(embNote);
      }
      const lg=getLang();
      embNote.textContent=lg==='en'
        ?'Shopify stores are installed and authenticated directly through Shopify Admin (no manual domain entry required). Manage other marketplaces from the channel list on the left.'
        :(lg==='de'?'Shopify-Shops werden direkt über den Shopify-Admin installiert und authentifiziert (keine manuelle Domain-Eingabe nötig). Weitere Marktplätze wählen Sie links aus.':'Shopify mağazaları doğrudan Shopify Admin üzerinden kurulur ve yetkilendirilir (manuel domain girişi gerekmez). Diğer pazaryerlerini soldan bağlayabilirsiniz.');
      embNote.hidden=false;
      box.querySelectorAll('[data-mp-ch]').forEach(btn=>btn.classList.toggle('active',btn.dataset.mpCh===selectedChannel));
      return;
    }
    if(embNote)embNote.hidden=true;
    connect.hidden=!isShopify;
    mpForm.hidden=isShopify;
    box.querySelectorAll('[data-mp-ch]').forEach(btn=>btn.classList.toggle('active',btn.dataset.mpCh===selectedChannel));
    if(isShopify){mpForm.replaceChildren();return;}
    const spec=MP_CONFIG[selectedChannel];
    if(!spec)return;
    const lg=getLang(),t=w();
    mpForm.innerHTML=spec.fields.map(f=>{
      const lbl=esc((f.l&&f.l[lg])||f.l?.tr||'');
      if(f.type==='select'){
        return `<label><span>${lbl}</span><select name="${esc(f.k)}">${f.opts.map(([v,optLbl])=>`<option value="${esc(v)}">${esc(optLbl)}</option>`).join('')}</select></label>`;
      }
      const ph=esc((f.p&&f.p[lg])||f.p?.tr||'');
      if(f.type==='password'){
        return `<label><span>${lbl}</span><div class="ops-mp-pw-wrap"><input type="password" name="${esc(f.k)}" placeholder="${ph}" ${f.req?'required':''} autocomplete="off"><button type="button" class="ops-mp-eye" data-toggle-pw aria-label="Show/Hide">👁</button></div></label>`;
      }
      return `<label><span>${lbl}</span><input type="text" name="${esc(f.k)}" placeholder="${ph}" ${f.req?'required':''} autocomplete="off"></label>`;
    }).join('')+`
      <div class="ops-account-actions"><button class="primary" type="submit" style="width:100%">${esc(spec.btn[lg]||spec.btn.tr)}</button></div>
      <div class="ops-mp-note">${esc(spec.guide[lg]||spec.guide.tr)}<br><button type="button" class="ops-mp-guide-btn" data-open-mp-guide="${esc(selectedChannel)}">${esc(t.guideBtn)}</button></div>
    `;
    mpForm.querySelectorAll('[data-toggle-pw]').forEach(btn=>{
      btn.onclick=()=>{
        const inp=btn.parentElement.querySelector('input');
        if(!inp)return;
        const isPw=inp.type==='password';
        inp.type=isPw?'text':'password';
        btn.textContent=isPw?'🙈':'👁';
      };
    });
    const gBtn=mpForm.querySelector('[data-open-mp-guide]');
    if(gBtn)gBtn.onclick=()=>openGuideDialog(selectedChannel);
  }

  function setChannelTab(ch){
    selectedChannel=ch||'shopify';
    renderMpForm();
  }
  box.querySelectorAll('[data-mp-ch]').forEach(btn=>{
    btn.onclick=()=>setChannelTab(btn.dataset.mpCh);
  });

  function text(){
    const t=w();
    const heading=host.querySelector('.heading p');
    if(heading)heading.textContent=t.headingDesc;
    heroBanner.querySelectorAll('[data-text]').forEach(el=>el.textContent=t[el.dataset.text]);
    box.querySelectorAll('[data-text]').forEach(el=>el.textContent=t[el.dataset.text]);
    login.hidden=Boolean(token);
    active.hidden=!token;
    renderEco();
    renderMpForm();
    displayStores();
    renderInsights(loadLastAnalysis());
  }

  async function call(path,options={}){
    const asked=token,mine=era;
    const headers={...(options.body?{'Content-Type':'application/json'}:{}),...(options.auth!==false&&token?{Authorization:'Bearer '+token}:{})};
    const r=await (window.opsFetch||fetch)(api+path,{method:options.method||'GET',headers,body:options.body?JSON.stringify(options.body):undefined,cache:'no-store'},{timeout:options.timeout});
    const d=await r.json().catch(()=>({}));
    if(mine!==era){const err=Error('account_changed');err.code='cancelled';throw err;}
    if(!r.ok){
      const detail=typeof d.detail==='string'?d.detail:'';
      if(r.status===401&&options.auth!==false&&asked===token){
        token='';sessionStorage.removeItem(key);localStorage.removeItem(localKey);text();throw Error(w().session);
      }
      if(r.status===401&&options.auth===false)throw Error(w().badLogin);
      if(r.status===409&&detail.toLowerCase().includes('expired')){
        const err=Error(w().expiredAuth);err.code='SHOPIFY_EXPIRED';throw err;
      }
      if(r.status===429){throw Error(detail||w().limitReached);}
      const err=Error(detail||w().failed);err.status=r.status;throw err;
    }
    return d;
  }

  function setStatus(msg,isErr,reconnectDomain){
    status.className='ops-account-state'+(isErr?' err':'');
    status.replaceChildren();
    if(!msg)return;
    const span=document.createElement('span');
    span.textContent=msg+' ';
    status.append(span);
    if(reconnectDomain){
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='secondary';
      btn.style.marginTop='8px';
      btn.textContent=w().reconnect+' →';
      btn.onclick=()=>startOAuth(reconnectDomain);
      status.append(document.createElement('br'),btn);
    }
  }

  async function startOAuth(rawShop){
    const shop=String(rawShop||'').trim().toLowerCase();
    if(!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop)){
      setStatus(w().invalid,true);return;
    }
    if(window.opsIsEmbeddedShopify&&window.top!==window){
      // Shopify's permission screen refuses to open inside a frame, and the way back must end in Shopify Admin.
      window.open(api+'/shopify/install?shop='+encodeURIComponent(shop),'_top');
      return;
    }
    const mine=era;
    busy=true;loader.hidden=false;setStatus(w().reconnecting,false);
    try{
      const d=await call('/shopify/connect/start',{method:'POST',body:{shop}});
      const target=new URL(d.install_url);
      if(target.protocol!=='https:'||target.hostname!==shop||!target.pathname.startsWith('/admin/oauth/authorize'))throw Error(w().failed);
      location.assign(target.href);
    }catch(e){
      if(mine!==era)return;
      setStatus(e.message,true);busy=false;loader.hidden=true;
    }
  }

  let channelQuota={used:0,max_stores:1,plan:'free',can_add_store:true};
  // state: idle (not asked yet) | loading | ready | error. An empty list means "no store" only when it is ready.
  window.opsGetConnectionSnapshot=()=>({stores:Array.isArray(stores)?stores.slice():[],marketplaces:Array.isArray(marketplaces)?marketplaces.slice():[],channelQuota,state:connState,marketplacesUnread:mpUnread});
  function displayStores(){
    const t=w(),known=connState==='ready'||stores.length>0||marketplaces.length>0;
    if(kpiBox&&!known)kpiBox.replaceChildren(); // not read yet: no "0 stores"
    else if(kpiBox){
      const activeShopify=stores.filter(s=>s.status==='connected').length;
      const totalCh=activeShopify+marketplaces.length;
      const maxCh=Number(channelQuota.max_stores||1);
      const mpOrd=marketplaces.reduce((s,m)=>s+Number(m.last_orders_count||0),0);
      const mpProd=marketplaces.reduce((s,m)=>s+Number(m.last_products_count||0),0);
      const liveSnap=typeof window.opsGetLiveProfitSnapshot==='function'?window.opsGetLiveProfitSnapshot():null;
      const hasLive=(liveSnap&&liveSnap.connected);
      const liveOrd=hasLive?Number((liveSnap.pnl&&liveSnap.pnl.orders)||0):null;
      const liveProd=hasLive&&Array.isArray(liveSnap.skus)?liveSnap.skus.length:null;
      // The shop is linked but its figures did not come: say so instead of waiting forever or showing 0.
      const load=window.opsProfitLoad?window.opsProfitLoad():{};
      const pending=load.failed||(liveSnap&&!hasLive&&!load.loading)?t.unavailable:'…';
      const ordDisp=hasLive?(liveOrd+mpOrd).toLocaleString():(mpOrd>0?mpOrd.toLocaleString():(activeShopify?pending:'0'));
      const prodDisp=hasLive?Math.max(mpProd,liveProd).toLocaleString():(mpProd>0?mpProd.toLocaleString():(activeShopify?pending:'0'));
      kpiBox.innerHTML=`
        <span class="ops-conn-kpi-pill">${esc(t.kpiChannels)}: <b>${totalCh} / ${maxCh}</b></span>
        <span class="ops-conn-kpi-pill">${esc(t.kpiOrders)}: <b>${esc(ordDisp)}</b></span>
        <span class="ops-conn-kpi-pill">${esc(t.kpiProducts)}: <b>${esc(prodDisp)}</b></span>
      `;
    }
    storeBox.replaceChildren();
    if(!known){
      const p=document.createElement('p');
      p.className='muted';p.style.margin='0';p.textContent=connState==='error'?t.unread:t.loadingStatus;
      storeBox.append(p);
      if(connState==='error'){
        const again=document.createElement('button');
        again.type='button';again.className='secondary';again.style.justifySelf='start';again.textContent=t.again;again.onclick=()=>refresh();
        storeBox.append(again);
      }
      return;
    }
    if(mpUnread){
      const p=document.createElement('p');
      p.className='muted';p.style.margin='0';p.textContent=t.mpUnread;
      storeBox.append(p);
      if(!stores.length&&!marketplaces.length)return;
    }
    if(!stores.length&&!marketplaces.length){
      const empty=document.createElement('p');
      empty.className='muted';
      empty.style.margin='0';
      empty.textContent=t.none;
      storeBox.append(empty);
      return;
    }
    const heading=document.createElement('strong');
    heading.style.cssText='font-size:16px;display:block;margin-bottom:2px';
    heading.textContent=t.connected;
    storeBox.append(heading);
    for(const store of stores){
      const card=document.createElement('div');
      card.className='ops-store-card';
      const info=document.createElement('div');
      info.className='ops-store-info';
      const head=document.createElement('div');
      head.className='ops-store-head';
      const statusTxt=(store.needs_reauth)?w().expiredAuth.split('.')[0]:((t.statusLabels&&t.statusLabels[store.status])||store.status);
      head.innerHTML=`<div class="ops-store-title"><span class="ops-beacon" style="${store.needs_reauth?'background:#b45309':''}"></span><span class="ops-ch-tag">Shopify</span><span>${esc(store.domain)}</span></div><span class="ops-store-pill" style="${store.needs_reauth?'background:var(--od-wash-negative,#fef2f2);color:var(--ops-negative,#991b1b)':''}">${esc(statusTxt)} · ${(v=>({en:v+'%',de:v+' %'})[localStorage.getItem('ops-language')]||'%'+v)(Number(store.connection_health_pct ?? (store.status==='connected'?100:0)))}</span>`;
      info.append(head);

      if(store.scope){
        const labels=[];
        const seen=new Set();
        for(const sc of String(store.scope).split(',').map(x=>x.trim()).filter(Boolean)){
          const label=(t.scopeNames&&t.scopeNames[sc])||sc;
          if(!seen.has(label)){seen.add(label);labels.push(label);}
        }
        const det=document.createElement('details');
        det.style.cssText='font-size:13px;color:var(--ops-muted,#6e6556)';
        det.innerHTML=`<summary style="cursor:pointer;font-weight:600">${({en:'What OPS can read',de:'Was OPS lesen darf'})[localStorage.getItem('ops-language')]||'OPS neleri okuyabiliyor?'} (${labels.length})</summary><div class="ops-store-scopes">${labels.map(lb=>`<span class="ops-scope-chip">${esc(lb)}</span>`).join('')}</div>`;
        info.append(det);
      }
      card.append(info);

      if(store.status==='connected'){
        const btns=document.createElement('div');
        btns.className='ops-store-btns';
        const runBtn=document.createElement('button');
        runBtn.type='button';runBtn.className='primary';
        runBtn.dataset.domain=store.domain;runBtn.textContent=t.analysis;
        const reconBtn=document.createElement('button');
        reconBtn.type='button';reconBtn.className='secondary';
        reconBtn.textContent=t.reconnect;
        reconBtn.onclick=()=>startOAuth(store.domain);
        btns.append(runBtn,reconBtn);
        card.append(btns);
      }
      storeBox.append(card);
    }

    for(const mp of marketplaces){
      const card=document.createElement('div');
      card.className='ops-store-card';
      const info=document.createElement('div');
      info.className='ops-store-info';
      const head=document.createElement('div');
      head.className='ops-store-head';
      head.innerHTML=`<div class="ops-store-title"><span class="ops-beacon"></span><span class="ops-ch-tag">${esc(mp.channel_name||mp.channel)}</span><span>${esc(mp.store_label||mp.store_identifier)}</span></div><span class="ops-store-pill">${esc(mp.last_orders_count||0)} ${esc(t.orders)} · ${esc(mp.last_products_count||0)} ${esc(t.products)}</span>`;
      info.append(head);

      const syncDate=mp.last_synced_at?new Date(mp.last_synced_at).toLocaleString(({tr:'tr-TR',en:'en-US',de:'de-DE'})[getLang()]||'tr-TR'):t.noSyncYet;
      const meta=document.createElement('div');
      meta.style.cssText='font-size:13px;color:var(--ops-muted,#6e6556)';
      meta.textContent=`${mp.credential_hint||mp.store_identifier} · ${mp.currency||'TRY'} · ${t.lastSyncLbl}: ${syncDate}`;
      info.append(meta);
      if(mp.last_error){
        const errP=document.createElement('div');
        errP.style.cssText='font-size:12px;color:var(--ops-negative,#9e2a2b)';
        errP.textContent=mp.last_error;
        info.append(errP);
      }
      card.append(info);

      const btns=document.createElement('div');
      btns.className='ops-store-btns';
      const runBtn=document.createElement('button');
      runBtn.type='button';runBtn.className='primary';
      runBtn.dataset.mpAnalyze=mp.id;
      runBtn.dataset.mpLabel=`${mp.channel_name||mp.channel} · ${mp.store_label||mp.store_identifier}`;
      runBtn.textContent=t.analysis;
      const delBtn=document.createElement('button');
      delBtn.type='button';delBtn.className='secondary';
      delBtn.style.cssText='color:var(--ops-negative,#8c2d2d);border-color:var(--od-edge-negative,#e8c4bf)';
      delBtn.textContent=t.disconnectBtn;
      delBtn.onclick=()=>disconnectMarketplace(mp.id);
      btns.append(runBtn,delBtn);
      card.append(btns);
      storeBox.append(card);
    }
  }

  async function runMarketplaceAnalysis(mpId,label){
    if(busy||!mpId)return;
    const t=w();
    const mine=era;
    busy=true;loader.hidden=false;setStatus(t.working,false);result.textContent='';
    try{
      const d=await call(`/marketplaces/${encodeURIComponent(mpId)}/analyze`,{method:'POST',body:{language:getLang()}});
      const savedPayload={kind:'shopify',shop:label||d.shop_domain||d.data_source,data:d,at:new Date().toISOString()};
      saveLastAnalysis(savedPayload);
      renderConnectionAnalysisCard(d,savedPayload.shop);
      setStatus('',false);
      await refreshNew();
      if(mine===era)document.dispatchEvent(new CustomEvent('ops-stores-changed'));
      return savedPayload;
    }catch(e){
      if(mine===era)setStatus(e.message,true);
      throw e;
    }finally{
      if(mine===era){busy=false;loader.hidden=true;}
    }
  }

  async function disconnectMarketplace(mpId){
    if(busy||!mpId)return;
    const mine=era;
    busy=true;loader.hidden=false;
    try{
      await call(`/marketplaces/${encodeURIComponent(mpId)}`,{method:'DELETE'});
      setStatus(w().mpDisconnectedMsg,false);
      await refreshNew();
      if(mine===era)document.dispatchEvent(new CustomEvent('ops-stores-changed'));
    }catch(e){
      if(mine===era)setStatus(e.message,true);
    }finally{
      if(mine===era){busy=false;loader.hidden=true;}
    }
  }

  async function runShopifyLiveAnalysis(domain){
    if(busy||!domain)return;
    const t=w();
    const mine=era;
    busy=true;loader.hidden=false;setStatus(t.working,false);result.textContent='';
    try{
      const d=await call('/analysis/run',{method:'POST',body:{use_mock:false,platform:'shopify',connected_shop:domain,language:getLang(),request_id:crypto.randomUUID()}});
      if(d.analysis_mode!=='live'||d.data_source!=='shopify')throw Error(t.notLive);
      const savedPayload={kind:'shopify',shop:domain,data:d,at:new Date().toISOString()};
      saveLastAnalysis(savedPayload);
      renderConnectionAnalysisCard(d,domain);
      setStatus('',false);
      return savedPayload;
    }catch(e){
      if(mine===era)setStatus(e.message,true,e.code==='SHOPIFY_EXPIRED'?domain:null);
      throw e;
    }finally{
      if(mine===era){busy=false;loader.hidden=true;}
    }
  }

  function renderConnectionAnalysisCard(d,domain){
    const t=w();
    const counts=d.record_counts||{},metrics=d.metrics||{},rev=metrics.revenue||{},inv=metrics.inventory||{},an=d.analysis||{};
    const locale=({tr:'tr-TR',en:'en-US',de:'de-DE'})[getLang()]||'tr-TR';
    const fmt=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(Number(v)):t.unavailable;
    const warnings=((d.sync_status||{}).warnings||[]).map(x=>typeof x==='string'?x:(x.message||'')).filter(Boolean);
    result.innerHTML=`
      <div class="ops-analysis-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div><div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#e8b84b;font-weight:700">${esc(t.result)} · ${esc(domain)}</div>
          <h3 style="margin:6px 0 0;color:#fff;font-size:20px">${esc(t.health)}: ${esc(an.overall_health_score??'—')}/100</h3></div>
          <button type="button" class="primary" id="ops-jump-insights">${esc(t.openInsights)}</button>
        </div>
        <div class="ops-analysis-grid">
          <div class="ops-analysis-stat"><span>${esc(t.orders)}</span><b>${esc(fmt(counts.orders))}</b></div>
          <div class="ops-analysis-stat"><span>${esc(t.products)}</span><b>${esc(fmt(counts.products))}</b></div>
          <div class="ops-analysis-stat"><span>${esc(t.revenue)}</span><b>${esc(fmt(rev.total))}</b></div>
          <div class="ops-analysis-stat"><span>${esc(t.aov)}</span><b>${esc(fmt(rev.aov))}</b></div>
        </div>
        ${typeof an.executive_summary==='string'?`<p style="margin:0;color:#dfd7c8;line-height:1.6">${esc(an.executive_summary)}</p>`:''}
        ${warnings.length?`<p style="margin:10px 0 0;color:#f3cb78;font-size:12px">${esc(t.warning)}: ${esc(warnings.join(' '))}</p>`:''}
      </div>
    `;
    const jump=document.getElementById('ops-jump-insights');
    if(jump&&typeof window.go==='function')jump.onclick=()=>window.go('insights');
  }

  function cleanPlain(s){return String(s||'').replace(/\*\*(.*?)\*\*/g,'$1').replace(/__(.*?)__/g,'$1').trim();}

  function formatAiStructured(raw){
    const lines=String(raw||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);
    const items=[];
    let intro='';
    for(const line of lines){
      const m=line.match(/^(\d+[\.\)]\s*|\-\s*)\*\*(.+?)\*\*[:\s\-]*(.*)$/);
      if(m){items.push([m[1]+m[2],cleanPlain(m[3])]);}
      else if(/^\d+[\.\)]\s+/.test(line)){
        const parts=cleanPlain(line).split(':');
        if(parts.length>1)items.push([parts[0],parts.slice(1).join(':').trim()]);
        else items.push(['',cleanPlain(line)]);
      }else if(!items.length){intro+=(intro?' ':'')+cleanPlain(line);}
      else{items[items.length-1][1]+=' '+cleanPlain(line);}
    }
    if(!items.length)return `<div class="ops-ins-item"><p>${esc(cleanPlain(raw))}</p></div>`;
    return `${intro?`<p class="muted" style="margin:12px 0 6px">${esc(intro)}</p>`:''}<div class="ops-ins-structured">${items.map(([h,b])=>`<div class="ops-ins-item">${h?`<strong>${esc(h)}</strong>`:''}<p>${esc(b)}</p></div>`).join('')}</div>`;
  }

  function updateOverviewInsightCard(payload){
    const ideaBox=document.querySelector('#overview .insight .idea');
    const titleEl=document.querySelector('#overview .insight h2');
    if(!ideaBox||!payload)return;
    const t=w();
    if(payload.kind==='shopify'&&payload.data){
      const an=payload.data.analysis||{};
      if(titleEl&&an.overall_health_score!==undefined)titleEl.textContent=`${payload.shop} · ${t.health}: ${an.overall_health_score}/100`;
      ideaBox.innerHTML=`<b>${esc(t.aiShopifyTag)}</b>${esc(cleanPlain(an.executive_summary||''))}`;
    }else if(payload.kind==='ledger'&&payload.answer){
      if(titleEl)titleEl.textContent=t.aiHeading;
      const cleanAns=cleanPlain(payload.answer);
      ideaBox.innerHTML=`<b>${esc(t.aiLedgerTag)}</b>${esc(cleanAns.slice(0,220))}${cleanAns.length>220?'…':''}`;
    }
  }

  async function runLedgerAiInsight(){
    const mine=era;
    const root=document.getElementById('ops-insights-root');
    if(!root)return;
    const t=w();
    const revEl=document.querySelector('#revenue')?.textContent||'—';
    const expEl=document.querySelector('#expenses')?.textContent||'—';
    const profEl=document.querySelector('#profit')?.textContent||'—';
    const marginEl=document.querySelector('#margin')?.textContent||'—';
    const recentRows=Array.from(document.querySelectorAll('#transactions tr')).slice(0,5).map(tr=>tr.textContent.replace(/\s+/g,' ').trim()).join(' | ');
    const prompt=`Analyze these workspace figures and give 3 concrete operational & margin recommendations: Revenue=${revEl}, Expenses=${expEl}, Profit=${profEl}, Margin=${marginEl}. Recent rows: ${recentRows}`;

    const outEl=document.getElementById('ops-ins-status');
    if(outEl){outEl.innerHTML='<div class="ops-loading-bar"></div><p class="muted">'+esc(t.aiWorking)+'</p>';}
    try{
      const r=await fetch('/api/chat',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({messages:[{role:'user',content:prompt}],language:getLang()})
      });
      const d=await r.json().catch(()=>({}));
      if(mine!==era)return;
      if(!r.ok||!d.answer)throw Error(d.detail||t.failed);
      saveLastAnalysis({kind:'ledger',answer:d.answer,at:new Date().toISOString()});
    }catch(e){
      if(mine===era&&outEl)outEl.innerHTML=`<p style="color:var(--ops-negative,#a02f2f);margin:10px 0 0">${esc(e.message)}</p>`;
    }
  }

  function renderInsights(saved){
    const root=document.getElementById('ops-insights-root');
    if(!root)return;
    const t=w();
    const connectedShop=(stores.find(s=>s.status==='connected')||{}).domain||'';
    const firstMp=marketplaces[0]||null;
    const hasShopify=Boolean(connectedShop);
    const hasLiveStore=hasShopify||Boolean(firstMp);

    let bodyHtml='';
    if(saved&&saved.kind==='shopify'&&saved.data){
      const d=saved.data,an=d.analysis||{},findings=Array.isArray(an.top_findings)?an.top_findings:[],wins=Array.isArray(an.quick_wins)?an.quick_wins:[];
      bodyHtml=`
        <div class="ops-analysis-card" style="margin-top:16px">
          <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#e8b84b;font-weight:700">${esc(t.aiShopifyTag)} · ${esc(saved.shop||'')}</div>
          <h3 style="margin:6px 0 8px;color:#fff;font-size:22px">${esc(t.health)}: ${esc(an.overall_health_score??'—')}/100</h3>
          <p style="margin:0;color:#e0d8c8;line-height:1.65">${esc(an.executive_summary||'')}</p>
        </div>
        ${findings.length?`<h3 style="margin:20px 0 6px">${esc(t.aiFindings)}</h3>`+findings.map(f=>`<div class="ops-finding ${esc(f.severity||'')}"><div class="ops-finding-sev">${esc(f.severity||'info')}</div><strong>${esc(f.title||'')}</strong><div class="muted" style="margin-top:4px">${esc(f.description||'')}</div></div>`).join(''):''}
        ${wins.length?`<h3 style="margin:20px 0 8px">${esc(t.aiQuickWins)}</h3><ul style="margin:0;padding-left:20px;line-height:1.75">${wins.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
      `;
    }else if(saved&&saved.kind==='ledger'&&saved.answer){
      bodyHtml=`<div style="margin-top:16px"><span class="tag">${esc(t.aiLedgerTag)}</span>${formatAiStructured(saved.answer)}</div>`;
    }else{
      bodyHtml=`<p class="muted" style="margin-top:14px">${esc(hasLiveStore?({en:'Your store is connected. Start an analysis to see findings and quick wins here.',de:'Ihr Shop ist verbunden. Starten Sie eine Analyse, um Erkenntnisse und schnelle Erfolge zu sehen.'}[localStorage.getItem('ops-language')]||'Mağazanız bağlı. Analizi başlattığınızda bulgular ve hızlı kazanımlar burada görünür.'):t.aiNeedStore)}</p>`;
    }

    root.innerHTML=`
      <div class="ops-ins-head">
        <div>
          <h2 style="margin:0 0 6px">${esc(t.aiHeading)}</h2>
          <p class="muted" style="margin:0">${esc(t.aiSubReady)}</p>
        </div>
        <div class="ops-ins-actions">
          ${hasShopify?`<button type="button" class="primary" id="ops-ins-shopify">${esc(t.aiRunShopify)} (${esc(connectedShop)})</button>`:''}
          ${firstMp?`<button type="button" class="${hasShopify?'secondary':'primary'}" id="ops-ins-mp">⚡ ${esc(firstMp.channel_name||firstMp.channel)} ${esc(t.mpAiLabel)} (${esc(firstMp.store_label||firstMp.store_identifier)})</button>`:''}
          <button type="button" class="${hasLiveStore?'secondary':'primary'}" id="ops-ins-ledger">${esc(t.aiRunLedger)}</button>
        </div>
      </div>
      <div id="ops-ins-status"></div>
      ${bodyHtml}
    `;

    const bMp=document.getElementById('ops-ins-mp');
    if(bMp&&firstMp){
      bMp.onclick=async ()=>{
        const stEl=document.getElementById('ops-ins-status');
        if(stEl)stEl.innerHTML='<div class="ops-loading-bar"></div><p class="muted">'+esc(t.working)+'</p>';
        try{await runMarketplaceAnalysis(firstMp.id,`${firstMp.channel_name||firstMp.channel} · ${firstMp.store_label||firstMp.store_identifier}`);}
        catch(e){if(stEl)stEl.innerHTML=`<div class="ops-account-state err">${esc(e.message)}</div>`;}
      };
    }

    const bShop=document.getElementById('ops-ins-shopify');
    if(bShop){
      bShop.onclick=async ()=>{
        const st=document.getElementById('ops-ins-status');
        if(st)st.innerHTML='<div class="ops-loading-bar"></div><p class="muted">'+esc(t.working)+'</p>';
        try{await runShopifyLiveAnalysis(connectedShop);}
        catch(e){
          if(st){
            st.innerHTML=`<div class="ops-account-state err">${esc(e.message)}</div>`;
            if(e.code==='SHOPIFY_EXPIRED'){
              const rb=document.createElement('button');rb.type='button';rb.className='secondary';rb.textContent=t.reconnect+' →';rb.onclick=()=>startOAuth(connectedShop);st.firstChild.append(document.createElement('br'),rb);
            }
          }
        }
      };
    }
    const bLed=document.getElementById('ops-ins-ledger');
    if(bLed)bLed.onclick=runLedgerAiInsight;
  }

  async function refresh(){
    if(!token){text();return;}
    if(connFlight)return connFlight;
    const job=connFlight=readConnections(era).finally(()=>{if(connFlight===job)connFlight=null;});
    return job;
  }
  // After a save an answer already on its way is too old to join.
  function refreshNew(){connFlight=null;return refresh();}
  async function readConnections(mine){
    if(!currentEmail){
      try{
        const saved=JSON.parse(localStorage.getItem('ops_saved_accounts')||'[]').find(x=>x&&x.token===token);
        if(saved&&saved.email)currentEmail=saved.email;
      }catch{}
    }
    const reading={};connReading=reading;
    const current=()=>mine===era&&connReading===reading;
    connState=stores.length||marketplaces.length?connState:'loading';
    setStatus(connState==='loading'?'':w().loadingStatus,false);
    displayStores();
    try{
      const needMe=!currentEmail;
      const [me,shop,mp]=await Promise.all([
        needMe?call('/auth/me',{timeout:15000}):Promise.resolve(null),
        call('/shopify/status',{timeout:15000}),
        // Not being able to read the marketplaces is not the same as having none. 403: this member may not see them.
        call('/marketplaces/status',{timeout:15000}).catch(e=>{if(e.code==='cancelled')throw e;return {failed:e.status!==403};})
      ]);
      if(!current())return;
      if(me&&me.user)currentEmail=me.user.email||'';
      const planKey=String(shop.plan||(me?.user?.plan)||'free');
      const planLabel=planKey.charAt(0).toUpperCase()+planKey.slice(1);
      summary.textContent=isDemo()?w().demoAccount:`${w().signed}: ${currentEmail} (${planLabel})`;
      stores=Array.isArray(shop.stores)?shop.stores:[];
      mpUnread=Boolean(mp.failed);
      if(!mpUnread)marketplaces=Array.isArray(mp.stores)?mp.stores:[];
      connState='ready';
      if(mp.quota){channelQuota=mp.quota;}else{channelQuota={used:Number(shop.connected_count||stores.length+marketplaces.length),max_stores:Number(shop.max_stores||1),plan:planKey,can_add_store:Boolean(shop.can_add_store)};}
      displayStores();
      setStatus('',false);
      const cached=loadLastAnalysis();
      renderInsights(cached);
      updateOverviewInsightCard(cached);
      text();
    }catch(e){
      if(!current()||e.code==='cancelled')return;
      connState='error';
      displayStores();
      setStatus(e.message,true);
    }
    document.dispatchEvent(new CustomEvent('ops-connections-updated'));
  }

  connect.onsubmit=async e=>{
    e.preventDefault();
    if(busy)return;
    if(!token){setStatus(w().loginFirst,true);return;}
    await startOAuth(connect.elements.shop.value);
  };
  if(mpForm){
    mpForm.onsubmit=async e=>{
      e.preventDefault();
      if(busy)return;
      if(!token){setStatus(w().loginFirst,true);return;}
      const spec=MP_CONFIG[selectedChannel];
      if(!spec)return;
      const t=w();
      const fd=new FormData(mpForm);
      const creds={};
      for(const [k,v] of fd.entries()){if(k!=='store_label')creds[k]=String(v).trim();}
      const store_label=String(fd.get('store_label')||'').trim();
      const region=creds.region||(spec.region||'TR');
      const currency=spec.currency||'TRY';
      const mine=era;
      busy=true;loader.hidden=false;setStatus(`${spec.name} ${t.mpConnecting}`,false);
      try{
        const res=await call('/marketplaces/connect',{
          method:'POST',
          body:{channel:selectedChannel,store_label,region,currency,credentials:creds}
        });
        setStatus(`✓ ${res.store?.channel_name||spec.name} ${t.mpConnectedMsg} (${res.record_counts?.orders||0} ${t.orders}, ${res.record_counts?.products||0} ${t.products})`,false);
        await refreshNew();
        if(mine===era)document.dispatchEvent(new CustomEvent('ops-stores-changed'));
      }catch(err){
        if(mine===era)setStatus(err.message,true);
      }finally{
        if(mine===era){busy=false;loader.hidden=true;}
      }
    };
  }
  box.querySelector('.ops-refresh').onclick=()=>refresh();
  window.opsRefreshConnections=refreshNew;
  storeBox.onclick=async e=>{
    const mpBtn=e.target.closest('[data-mp-analyze]');
    if(mpBtn&&!busy){
      mpBtn.disabled=true;
      try{await runMarketplaceAnalysis(mpBtn.dataset.mpAnalyze,mpBtn.dataset.mpLabel);}
      catch{}finally{mpBtn.disabled=false;}
      return;
    }
    const button=e.target.closest('[data-domain]');
    if(!button||busy)return;
    button.disabled=true;
    try{await runShopifyLiveAnalysis(button.dataset.domain);}
    catch{}finally{button.disabled=false;}
  };

  // Nothing of the previous account may stay: stores, plan, results, or a key typed into a connection form.
  const insightCard=['#overview .insight h2','#overview .insight .idea'].map(s=>document.querySelector(s)).filter(Boolean).map(el=>[el,el.innerHTML]);
  function forgetAccount(){
    stores=[];marketplaces=[];mpUnread=false;connState='idle';
    channelQuota={used:0,max_stores:1,plan:'free',can_add_store:true};
    summary.textContent='';result.textContent='';storeBox.replaceChildren();setStatus('',false);
    connect.reset();if(mpForm)mpForm.reset();
    insightCard.forEach(([el,html])=>{el.innerHTML=html;});
  }
  document.addEventListener('ops-auth-changed',e=>{
    token=(e.detail&&e.detail.token)||'';
    currentEmail=(e.detail&&e.detail.user&&e.detail.user.email)||'';
    era++;connFlight=null;busy=false;loader.hidden=true; // whatever was running belongs to the earlier era
    const next=accountOf(token);
    if(!token||next!==owner)forgetAccount();
    owner=next;
    text();
    if(token)window.opsAfterSummary('connections',refresh);
  });
  document.addEventListener('ops-language-change',text);
  document.addEventListener('ops-report-data-changed',()=>{ if(token) displayStores(); });

  text();
  if(callbackError)setStatus(w().failedReturn,true);
  else if(token&&!document.documentElement.classList.contains('ops-auth-locked'))window.opsAfterSummary('connections',refresh);
})();
