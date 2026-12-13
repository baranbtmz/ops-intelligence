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
      refresh:'Durumu yenile',loadingStatus:'Mağaza durumunuz kontrol ediliyor…',signed:'Oturum açık',loginFirst:'Bağlantı için önce giriş yapın.',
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
      scopeNames:{read_orders:'Orders',read_all_orders:'All Orders',read_products:'Products',read_inventory:'Inventory',read_fulfillments:'Fulfillments',read_locations:'Locations',read_customers:'Customers',read_analytics:'Analytics'},
      statusLabels:{connected:'Canlı & Bağlı',disconnected:'Bağlantı Kesik'},
      addStoreTitle:'Yeni Mağaza / Pazaryeri Bağla',
      addStoreSub:'Platformu seçin, mağaza anahtarlarınızı bir kez girin; kârlılık ve AI analizi otomatik güncellensin.',
      aiHeading:'Live AI Operations Brief',
      aiSubReady:'Gerçek mağaza ve işlem verilerinize bağlı canlı yapay zekâ analizi hazır.',
      aiRunShopify:'Shopify Canlı AI Analizini Çalıştır',
      aiRunLedger:'Kayıtlı Verilerle AI İçgörüsü Üret',
      aiNeedStore:'Bağlı aktif mağaza yok veya yetkilendirme yenilenmeli; dilerseniz hemen alttaki gelir-gider kayıtlarınızla AI içgörüsü üretebilirsiniz.',
      aiWorking:'Yapay zekâ verilerinizi inceliyor…',
      aiFindings:'Öne Çıkan Bulgular',
      aiQuickWins:'Bu Hafta Yapılacaklar',
      aiLedgerTag:'Kayıtlı İşlemlere Göre Canlı AI Yorumu',
      aiShopifyTag:'Canlı Shopify + AI Analizi'
    },
    en:{
      revenue:'Sales total (store currency)',aov:'Average order value',critical:'Critical inventory alerts',
      unavailable:'Unavailable',warning:'Data warning',headingDesc:'Connect your Shopify store and manage live synchronization.',
      title:'Shopify & Data Connections',
      connPill:'Live Shopify Store Connection',
      description:'View your connected stores, refresh store permissions in one click, or run a live store check.',
      login:'Sign in',email:'Email',password:'Password',logout:'Sign out',plan:'Plan',
      shop:'Shopify store address',connect:'Connect with Shopify',reconnect:'Reconnect in Shopify',
      refresh:'Refresh status',loadingStatus:'Checking store status…',signed:'Signed in',loginFirst:'Sign in before connecting a store.',
      none:'No connected Shopify stores found yet.',connected:'Connected Shopify Stores',
      invalid:'Enter a valid myshopify.com address.',working:'Fetching live Shopify data & running AI analysis…',
      reconnecting:'Opening Shopify authorization…',
      failed:'Could not complete the request. Please try again.',
      expiredAuth:'Your Shopify store connection needs to be refreshed. Click the button below to approve it again in one click.',
      limitReached:'Monthly analysis limit reached.',
      badLogin:'Incorrect email or password.',analysis:'Run live store analysis',
      analysisInfo:'Live analysis pulls real Shopify orders and products and updates both this view and Smart Insights.',
      orders:'Orders',products:'Products',result:'Live Store Analysis Summary',mode:'Data source',
      returned:'Shopify connection completed. Checking status.',
      failedReturn:'Shopify connection was not completed. Please try again.',
      notLive:'The server did not confirm live store data; no result is shown.',
      session:'Your session is invalid or expired. Please sign in again.',
      openInsights:'View in Smart Insights →',health:'Health Score',
      ecoTitle:'Supported & Planned Channels',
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
      addStoreTitle:'Connect Another Store',
      addStoreSub:'Authorize an additional Shopify store in one click to sync orders and inventory.',
      aiHeading:'Live AI Operations Brief',
      aiSubReady:'Real-time AI analysis connected to your live store and workspace numbers.',
      aiRunShopify:'Run Live Shopify AI Analysis',
      aiRunLedger:'Generate AI Insights from Current Numbers',
      aiNeedStore:'You can run AI insights immediately on your current workspace numbers or connect Shopify for live store analysis.',
      aiWorking:'AI is analyzing your data…',
      aiFindings:'Top Findings',
      aiQuickWins:'Quick Wins This Week',
      aiLedgerTag:'Live AI Review (Workspace Numbers)',
      aiShopifyTag:'Live Shopify + AI Analysis'
    },
    de:{
      revenue:'Umsatz (Shop-Währung)',aov:'Durchschnittlicher Bestellwert',critical:'Kritische Lagerhinweise',
      unavailable:'Nicht verfügbar',warning:'Datenhinweis',headingDesc:'Verbinden Sie Ihren Shopify-Shop und verwalten Sie die Live-Synchronisierung.',
      title:'Shopify & Datenverbindungen',
      connPill:'Live-Shopify-Shop-Verbindung',
      description:'Verwalten Sie verbundene Shops, aktualisieren Sie die Berechtigungen mit einem Klick oder starten Sie die Live-Analyse.',
      login:'Anmelden',email:'E-Mail',password:'Passwort',logout:'Abmelden',plan:'Tarif',
      shop:'Shopify-Shop-Adresse',connect:'Mit Shopify verbinden',reconnect:'In Shopify neu verbinden',
      refresh:'Status aktualisieren',loadingStatus:'Shop-Status wird geprüft…',signed:'Angemeldet',loginFirst:'Bitte melden Sie sich zuerst an.',
      none:'Noch kein verbundener Shop gefunden.',connected:'Verbundene Shopify-Shops',
      invalid:'Bitte geben Sie eine gültige myshopify.com-Adresse ein.',working:'Live-Shop-Daten & KI-Analyse werden geladen…',
      reconnecting:'Shopify-Autorisierung wird geöffnet…',
      failed:'Die Anfrage konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.',
      expiredAuth:'Ihre Shopify-Verbindung muss erneuert werden. Klicken Sie unten auf den Button, um sie mit einem Klick zu bestätigen.',
      limitReached:'Monatliches Analyselimit erreicht.',
      badLogin:'E-Mail oder Passwort ist falsch.',analysis:'Live-Shop-Analyse starten',
      analysisInfo:'Die Live-Analyse lädt echte Shop-Daten und aktualisiert sowohl diese Ansicht als auch die KI-Einblicke.',
      orders:'Bestellungen',products:'Produkte',result:'Shop-Analyse',mode:'Datenquelle',
      returned:'Shopify-Verbindung abgeschlossen. Status wird geprüft.',
      failedReturn:'Shopify-Verbindung nicht abgeschlossen. Bitte erneut versuchen.',
      notLive:'Der Server hat keine Live-Shop-Daten bestätigt.',
      session:'Ihre Sitzung ist ungültig oder abgelaufen.',
      openInsights:'In KI-Einblicken öffnen →',health:'Gesundheitswert',
      ecoTitle:'Unterstützte & geplante Kanäle',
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
      addStoreTitle:'Weiteren Shop verbinden',
      addStoreSub:'Autorisieren Sie einen weiteren Shopify-Shop mit einem Klick für Live-Daten.',
      aiHeading:'Live-KI-Analyse',
      aiSubReady:'Echtzeit-KI-Analyse verbunden mit Ihrem Shop und Ihren Arbeitsbereichsdaten.',
      aiRunShopify:'Live-Shopify-KI-Analyse starten',
      aiRunLedger:'KI-Einblicke aus aktuellen Zahlen erstellen',
      aiNeedStore:'Starten Sie eine KI-Auswertung Ihrer aktuellen Zahlen oder verbinden Sie einen Shopify-Shop.',
      aiWorking:'KI analysiert Ihre Daten…',
      aiFindings:'Wichtigste Erkenntnisse',
      aiQuickWins:'Empfohlene Schritte',
      aiLedgerTag:'Live-KI-Auswertung (Aktuelle Zahlen)',
      aiShopifyTag:'Live Shopify + KI-Analyse'
    }
  };
  const getLang=()=>localStorage.getItem('ops-language')||'tr';
  const w=()=>translations[getLang()]||translations.tr;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  let token=sessionStorage.getItem(key)||localStorage.getItem(localKey)||'',stores=[],marketplaces=[],selectedChannel='shopify',currentEmail='',busy=false;
  const url=new URL(location.href),fragment=new URLSearchParams(url.hash.slice(1)),callbackToken=fragment.get('token');
  if(callbackToken&&callbackToken.length<8192){
    token=callbackToken;
    sessionStorage.setItem(key,token);
    localStorage.setItem(localKey,token);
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
    .ops-conn-hero{position:relative;overflow:hidden;border-radius:16px;padding:24px;background:linear-gradient(135deg,#171611 0%,#292316 65%,#493718 100%);color:#fff;margin-bottom:18px;border:1px solid rgba(232,184,75,.28);box-shadow:0 20px 50px rgba(23,21,16,.15);animation:opsFadeSlide .45s ease both}
    .ops-conn-orb{position:absolute;right:-40px;top:-45px;width:165px;height:165px;border-radius:50%;background:radial-gradient(circle at 30% 30%,rgba(251,229,170,.48),rgba(201,150,58,.15) 60%,transparent 75%);pointer-events:none;animation:opsOrbFloat 7s ease-in-out infinite}
    .ops-conn-pill{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:99px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.15);font-size:12px;font-weight:600;color:#f4dfaa;margin-bottom:10px}
    .ops-beacon{width:8px;height:8px;border-radius:50%;background:#46c478;animation:opsBeacon 2s infinite}
    .ops-conn-hero h2{margin:0 0 6px;color:#fff;font-size:22px}
    .ops-conn-hero p{margin:0;color:#d6cbb8;font-size:13px;line-height:1.55;max-width:62ch}
    .ops-account{max-width:none;width:100%;margin-bottom:20px;padding:0;background:transparent!important;border:0!important;box-shadow:none!important}
    .ops-conn-topbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:#fff;border:1px solid #e4ddd2;border-radius:14px;padding:14px 18px;margin-bottom:14px;box-shadow:0 6px 20px rgba(68,53,27,.05)}
    .ops-conn-grid{display:grid;grid-template-columns:1.35fr .85fr;gap:16px;align-items:start}
    .ops-conn-card{background:#fff;border:1px solid #e4ddd2;border-radius:16px;padding:22px;box-shadow:0 8px 26px rgba(68,53,27,.06)}
    .ops-account label{display:block;margin:12px 0;font-weight:600}
    .ops-account label span{display:block;margin-bottom:6px;font-size:13px}
    .ops-account input{width:100%;max-width:none}
    .ops-account [hidden]{display:none!important}
    .ops-account-state{min-height:0;margin:0 0 12px;font-size:13px;line-height:1.5;color:#705c3d}
    .ops-account-state:empty{display:none}
    .ops-account-state.err{background:#fdf3f2;border:1px solid #ecc6c1;color:#8c2d2d;padding:12px 14px;border-radius:10px}
    .ops-account-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
    .ops-account-stores{display:grid;gap:12px;margin:0}
    .ops-store-card{display:flex;flex-direction:column;gap:14px;padding:18px;border:1px solid #e4ddd2;border-radius:14px;background:linear-gradient(180deg,#fffdf9 0%,#f9f5eb 100%);transition:transform .22s ease,box-shadow .22s ease,border-color .22s ease;animation:opsFadeSlide .38s ease both}
    .ops-store-card:hover{transform:translateY(-2px);border-color:#d5b474;box-shadow:0 12px 26px rgba(68,53,27,.08)}
    .ops-store-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
    .ops-store-meta{min-width:0;flex:1}
    .ops-store-title{display:flex;align-items:center;gap:9px;font-weight:700;font-size:16px;color:#171510}
    .ops-store-pill{background:#e8f5eb;color:#2f6b3e;padding:4px 10px;border-radius:99px;font-size:11px;font-weight:700}
    .ops-store-scopes{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
    .ops-scope-chip{font-size:11.5px;padding:4px 10px;border-radius:99px;background:#efe8da;color:#624d2b;font-weight:600}
    .ops-store-btns{display:flex;gap:8px;flex-wrap:wrap;padding-top:10px;border-top:1px solid #ece3d2}
    .ops-loading-bar{height:6px;border-radius:99px;background:linear-gradient(90deg,#eee6d7 25%,#e8b84b 50%,#eee6d7 75%);background-size:200% 100%;animation:opsShimmer 1.3s linear infinite;margin:12px 0}
    .ops-analysis-card{background:#171611;color:#fff;border-radius:14px;padding:20px;margin-top:14px;border:1px solid #3c3322;animation:opsFadeSlide .4s ease both}
    .ops-analysis-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0}
    .ops-analysis-stat{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:12px}
    .ops-analysis-stat span{display:block;font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#c5b696;margin-bottom:4px}
    .ops-analysis-stat b{font-size:18px;color:#fff}
    .ops-eco-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:14px}
    .ops-eco-card{background:#fff;border:1px solid #e4ddd2;border-radius:14px;padding:18px;transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease;animation:opsFadeSlide .5s ease both}
    .ops-eco-card:hover{transform:translateY(-4px);box-shadow:0 14px 30px rgba(68,53,27,.08);border-color:#d3a64c}
    .ops-eco-card.active{background:linear-gradient(180deg,#fffdf8 0%,#f8f2e4 100%);border-color:#d8b878}
    .ops-eco-badge{display:inline-block;font-size:10px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;padding:4px 9px;border-radius:99px;margin-bottom:10px}
    .ops-eco-badge.active{background:#e8f5eb;color:#2f6b3e}
    .ops-eco-badge.soon{background:#f2eee6;color:#786f60}
    .ops-mp-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 14px}
    .ops-mp-tab{border:1px solid #dfd7c7;background:#faf8f3;color:#5a5244;border-radius:99px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;transition:all .15s ease}
    .ops-mp-tab:hover{border-color:#c9963a;color:#171510}
    .ops-mp-tab.active{background:#171611;color:#fff;border-color:#171611}
    .ops-mp-note{font-size:11.5px;color:#746b5c;background:#faf7f0;border:1px solid #ece3d2;border-radius:10px;padding:9px 11px;line-height:1.5;margin-top:10px}
    .ops-mp-fields select{width:100%;padding:9px 11px;border:1px solid #dcd3c4;border-radius:8px;background:#fff;font-size:13.5px}
    #insights .notice{max-width:none!important;width:100%}
    .ops-ins-head{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:14px}
    .ops-ins-actions{display:flex;gap:8px;flex-wrap:wrap}
    .ops-finding{padding:13px 15px;border-radius:10px;border:1px solid #ece5d8;background:#faf8f4;margin-top:10px;border-left:4px solid #c9963a;animation:opsFadeSlide .35s ease both}
    .ops-finding.critical{border-left-color:#b65f5b;background:#fdf6f5}
    .ops-finding.warning{border-left-color:#d3a64c;background:#fcf8ee}
    .ops-finding-sev{font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#8a6a2a;margin-bottom:4px}
    .ops-ins-structured{display:grid;gap:10px;margin-top:14px}
    .ops-ins-item{background:#faf8f3;border:1px solid #e8e0d2;border-left:3px solid #c9963a;border-radius:11px;padding:13px 15px;line-height:1.6}
    .ops-ins-item strong{display:block;color:#171510;margin-bottom:4px;font-size:14px}
    .ops-ins-item p{margin:0;color:#4a4439;font-size:13.5px}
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
      <div class="ops-account-summary" style="font-weight:600;color:#2c2a25"></div>
      <button class="secondary ops-refresh" type="button" data-text="refresh"></button>
    </div>
    <p class="ops-account-state" role="status"></p>
    <div class="ops-loading-bar" id="ops-conn-loader" hidden></div>
    <div class="ops-account-active" hidden>
      <div class="ops-conn-grid">
        <div class="ops-conn-card">
          <div class="ops-account-stores"></div>
          <div class="ops-analysis-result" aria-live="polite"></div>
        </div>
        <div class="ops-conn-card">
          <strong style="font-size:16px;display:block;margin-bottom:4px" data-text="addStoreTitle"></strong>
          <p class="muted" style="font-size:13px;margin:0 0 8px;line-height:1.5" data-text="addStoreSub"></p>
          <div class="ops-mp-tabs" id="ops-mp-tabs">
            <button type="button" class="ops-mp-tab active" data-mp-ch="shopify">Shopify</button>
            <button type="button" class="ops-mp-tab" data-mp-ch="trendyol">Trendyol</button>
            <button type="button" class="ops-mp-tab" data-mp-ch="amazon">Amazon</button>
            <button type="button" class="ops-mp-tab" data-mp-ch="etsy">Etsy</button>
            <button type="button" class="ops-mp-tab" data-mp-ch="hepsiburada">Hepsiburada</button>
            <button type="button" class="ops-mp-tab" data-mp-ch="woocommerce">WooCommerce</button>
          </div>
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
    const t=w();
    ecoBox.innerHTML=`<h3 style="margin:22px 0 6px;font-size:16px">${esc(t.ecoTitle)}</h3><div class="ops-eco-grid">${t.ecoCards.map((c,i)=>`<article class="ops-eco-card ${c[3]==='active'?'active':''}" data-pick-ch="${esc(c[4]||'shopify')}" style="animation-delay:${i*60}ms;cursor:pointer"><span class="ops-eco-badge ${c[3]==='active'?'active':'soon'}">${esc(c[1])}</span><h3 style="margin:0 0 6px">${esc(c[0])}</h3><p class="muted" style="margin:0;font-size:13px;line-height:1.5">${esc(c[2])}</p></article>`).join('')}</div>`;
    ecoBox.querySelectorAll('[data-pick-ch]').forEach(card=>{
      card.onclick=()=>{
        const ch=card.getAttribute('data-pick-ch')||'shopify';
        setChannelTab(ch);
        box.querySelector('#ops-mp-tabs')?.scrollIntoView({behavior:'smooth',block:'center'});
      };
    });
  }

  const mpForm=box.querySelector('.ops-mp-connect');
  const MP_FORMS={
    trendyol:{
      btn:'Trendyol Mağazasını Bağla & Çek',
      guide:'Trendyol Satıcı Paneli → Hesap Bilgilerim → Entegrasyon Bilgileri sayfasından Satıcı ID, API Key ve API Secret alın.',
      currency:'TRY',region:'TR',
      fields:[
        {k:'store_label',l:'Mağaza Adı (Opsiyonel)',p:'Örn. Aurellia Trendyol',req:false},
        {k:'seller_id',l:'Satıcı ID (Supplier ID)',p:'Örn. 123456',req:true},
        {k:'api_key',l:'API Key',p:'Trendyol API Key',req:true,type:'password'},
        {k:'api_secret',l:'API Secret Key',p:'Trendyol API Secret',req:true,type:'password'}
      ]
    },
    amazon:{
      btn:'Amazon SP-API Bağla & Çek',
      guide:'Seller Central → Apps & Services → Develop Apps üzerinden LWA Client ID, Client Secret ve Refresh Token bilgisini girin (SigV4 gerekmez).',
      currency:'USD',region:'EU',
      fields:[
        {k:'store_label',l:'Mağaza Adı (Opsiyonel)',p:'Örn. Amazon TR / EU',req:false},
        {k:'region',l:'SP-API Bölgesi',type:'select',opts:[['EU','Avrupa / Türkiye (EU / TR)'],['NA','Kuzey Amerika (US / CA)'],['FE','Uzak Doğu (JP / AU)']]},
        {k:'marketplace_id',l:'Marketplace ID',type:'select',opts:[['A33AVAJ2PDY3EV','Türkiye (A33AVAJ2PDY3EV)'],['A1PA6795UKMFR9','Almanya (A1PA6795UKMFR9)'],['A1F83G8C2ARO7P','İngiltere (A1F83G8C2ARO7P)'],['ATVPDKIKX0DER','ABD (ATVPDKIKX0DER)'],['A13V1IB3VIYZZH','Fransa (A13V1IB3VIYZZH)']]},
        {k:'seller_id',l:'Seller Token / Merchant ID (Opsiyonel)',p:'A1B2C3D4...',req:false},
        {k:'lwa_client_id',l:'LWA Client ID',p:'amzn1.application-oa2-client...',req:true},
        {k:'lwa_client_secret',l:'LWA Client Secret',p:'Client Secret',req:true,type:'password'},
        {k:'lwa_refresh_token',l:'LWA Refresh Token',p:'Atzr|...',req:true,type:'password'}
      ]
    },
    etsy:{
      btn:'Etsy Mağazasını Bağla & Çek',
      guide:'Etsy Developers → Your Apps ekranından API Keystring (:Shared Secret) ve OAuth Access Token değerinizi girin.',
      currency:'USD',region:'GLOBAL',
      fields:[
        {k:'store_label',l:'Mağaza Adı (Opsiyonel)',p:'Örn. Etsy Handmade Studio',req:false},
        {k:'shop_id',l:'Etsy Shop ID',p:'Örn. 12345678',req:true},
        {k:'api_key',l:'API Keystring (Client ID)',p:'Etsy Keystring',req:true},
        {k:'shared_secret',l:'Shared Secret (Opsiyonel)',p:'Keystring ile gerekiyorsa girin',req:false,type:'password'},
        {k:'access_token',l:'OAuth 2.0 Access Token',p:'12345678.token...',req:true,type:'password'}
      ]
    },
    hepsiburada:{
      btn:'Hepsiburada Mağazasını Bağla & Çek',
      guide:'Hepsiburada Merchant Portal → Entegrasyonlar / Geliştirici bölümünden Merchant ID ve Servis Anahtarı alın.',
      currency:'TRY',region:'TR',
      fields:[
        {k:'store_label',l:'Mağaza Adı (Opsiyonel)',p:'Örn. Aurellia Hepsiburada',req:false},
        {k:'merchant_id',l:'Merchant ID',p:'Örn. 7b2c...-...',req:true},
        {k:'service_key',l:'Servis Anahtarı (Secret Key)',p:'Hepsiburada Service Key',req:true,type:'password'},
        {k:'environment',l:'Ortam',type:'select',opts:[['production','Canlı (Production)'],['sandbox','Test Ortamı (SIT)']]}
      ]
    },
    woocommerce:{
      btn:'WooCommerce Mağazasını Bağla & Çek',
      guide:'WordPress → WooCommerce → Ayarlar → Gelişmiş → REST API bölümünden "Okuma" yetkili Consumer Key / Secret oluşturun.',
      currency:'TRY',region:'GLOBAL',
      fields:[
        {k:'store_label',l:'Mağaza Adı (Opsiyonel)',p:'Örn. Mağazam WooCommerce',req:false},
        {k:'store_url',l:'Mağaza Web Adresi',p:'https://magazaniz.com',req:true},
        {k:'consumer_key',l:'Consumer Key',p:'ck_...',req:true},
        {k:'consumer_secret',l:'Consumer Secret',p:'cs_...',req:true,type:'password'}
      ]
    }
  };

  function renderMpForm(){
    if(!mpForm)return;
    const isShopify=selectedChannel==='shopify';
    connect.hidden=!isShopify;
    mpForm.hidden=isShopify;
    box.querySelectorAll('[data-mp-ch]').forEach(btn=>btn.classList.toggle('active',btn.dataset.mpCh===selectedChannel));
    if(isShopify){mpForm.replaceChildren();return;}
    const spec=MP_FORMS[selectedChannel];
    if(!spec)return;
    mpForm.innerHTML=spec.fields.map(f=>{
      if(f.type==='select'){
        return `<label><span>${esc(f.l)}</span><select name="${esc(f.k)}">${f.opts.map(([v,lbl])=>`<option value="${esc(v)}">${esc(lbl)}</option>`).join('')}</select></label>`;
      }
      return `<label><span>${esc(f.l)}</span><input type="${esc(f.type||'text')}" name="${esc(f.k)}" placeholder="${esc(f.p||'')}" ${f.req?'required':''} autocomplete="off"></label>`;
    }).join('')+`<div class="ops-account-actions"><button class="primary" type="submit" style="width:100%">${esc(spec.btn)}</button></div><div class="ops-mp-note">${esc(spec.guide)}</div>`;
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
    const headers={...(options.body?{'Content-Type':'application/json'}:{}),...(options.auth!==false&&token?{Authorization:'Bearer '+token}:{})};
    const r=await fetch(api+path,{method:options.method||'GET',headers,body:options.body?JSON.stringify(options.body):undefined,cache:'no-store'});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){
      const detail=typeof d.detail==='string'?d.detail:'';
      if(r.status===401&&options.auth!==false){
        token='';sessionStorage.removeItem(key);localStorage.removeItem(localKey);text();throw Error(w().session);
      }
      if(r.status===401&&options.auth===false)throw Error(w().badLogin);
      if(r.status===409&&detail.toLowerCase().includes('expired')){
        const err=Error(w().expiredAuth);err.code='SHOPIFY_EXPIRED';throw err;
      }
      if(r.status===429){throw Error(detail||w().limitReached);}
      throw Error(detail||w().failed);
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
    busy=true;loader.hidden=false;setStatus(w().reconnecting,false);
    try{
      const d=await call('/shopify/connect/start',{method:'POST',body:{shop}});
      const target=new URL(d.install_url);
      if(target.protocol!=='https:'||target.hostname!==shop||!target.pathname.startsWith('/admin/oauth/authorize'))throw Error(w().failed);
      location.assign(target.href);
    }catch(e){
      setStatus(e.message,true);busy=false;loader.hidden=true;
    }
  }

  function displayStores(){
    const t=w();
    storeBox.replaceChildren();
    if(!stores.length&&!marketplaces.length){
      const empty=document.createElement('p');
      empty.className='muted';
      empty.textContent=t.none;
      storeBox.append(empty);
      return;
    }
    const heading=document.createElement('strong');
    heading.style.cssText='font-size:16px;display:block;margin-bottom:4px';
    heading.textContent=t.connected;
    storeBox.append(heading);
    for(const store of stores){
      const card=document.createElement('div');
      card.className='ops-store-card';
      const head=document.createElement('div');
      head.className='ops-store-head';
      const statusTxt=(t.statusLabels&&t.statusLabels[store.status])||store.status;
      head.innerHTML=`<div class="ops-store-title"><span class="ops-beacon"></span><span>Shopify · ${esc(store.domain)}</span></div><span class="ops-store-pill">${esc(statusTxt)}</span>`;
      card.append(head);

      if(store.scope){
        const scopesWrap=document.createElement('div');
        scopesWrap.className='ops-store-scopes';
        const seen=new Set();
        for(const sc of String(store.scope).split(',').map(x=>x.trim()).filter(Boolean)){
          const label=(t.scopeNames&&t.scopeNames[sc])||sc;
          if(seen.has(label))continue;
          seen.add(label);
          const chip=document.createElement('span');
          chip.className='ops-scope-chip';
          chip.textContent=label;
          scopesWrap.append(chip);
        }
        card.append(scopesWrap);
      }

      if(store.status==='connected'){
        const btns=document.createElement('div');
        btns.className='ops-store-btns';
        const runBtn=document.createElement('button');
        runBtn.type='button';runBtn.className='primary';
        runBtn.dataset.domain=store.domain;runBtn.textContent='⚡ '+t.analysis;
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
      const head=document.createElement('div');
      head.className='ops-store-head';
      head.innerHTML=`<div class="ops-store-title"><span class="ops-beacon"></span><span>${esc(mp.channel_name||mp.channel)} · ${esc(mp.store_label||mp.store_identifier)}</span></div><span class="ops-store-pill">${esc(mp.last_orders_count||0)} ${esc(t.orders)} · ${esc(mp.last_products_count||0)} ${esc(t.products)}</span>`;
      card.append(head);

      const meta=document.createElement('div');
      meta.style.cssText='font-size:12px;color:#6e6556';
      meta.textContent=`${mp.credential_hint||mp.store_identifier} · ${mp.currency||'TRY'}`;
      card.append(meta);
      if(mp.last_error){
        const errP=document.createElement('div');
        errP.style.cssText='font-size:12px;color:#9e2a2b';
        errP.textContent=mp.last_error;
        card.append(errP);
      }

      const btns=document.createElement('div');
      btns.className='ops-store-btns';
      const runBtn=document.createElement('button');
      runBtn.type='button';runBtn.className='primary';
      runBtn.dataset.mpAnalyze=mp.id;
      runBtn.dataset.mpLabel=`${mp.channel_name||mp.channel} · ${mp.store_label||mp.store_identifier}`;
      runBtn.textContent='⚡ '+t.analysis;
      const delBtn=document.createElement('button');
      delBtn.type='button';delBtn.className='secondary';
      delBtn.style.cssText='color:#8c2d2d;border-color:#e8c4bf';
      delBtn.textContent='Bağlantıyı Kes';
      delBtn.onclick=()=>disconnectMarketplace(mp.id);
      btns.append(runBtn,delBtn);
      card.append(btns);
      storeBox.append(card);
    }
  }

  async function runMarketplaceAnalysis(mpId,label){
    if(busy||!mpId)return;
    const t=w();
    busy=true;loader.hidden=false;setStatus(t.working,false);result.textContent='';
    try{
      const d=await call(`/marketplaces/${encodeURIComponent(mpId)}/analyze`,{method:'POST',body:{language:getLang()}});
      const savedPayload={kind:'shopify',shop:label||d.shop_domain||d.data_source,data:d,at:new Date().toISOString()};
      saveLastAnalysis(savedPayload);
      renderConnectionAnalysisCard(d,savedPayload.shop);
      setStatus('',false);
      await refresh();
      document.dispatchEvent(new CustomEvent('ops-stores-changed'));
      return savedPayload;
    }catch(e){
      setStatus(e.message,true);
      throw e;
    }finally{
      busy=false;loader.hidden=true;
    }
  }

  async function disconnectMarketplace(mpId){
    if(busy||!mpId)return;
    busy=true;loader.hidden=false;
    try{
      await call(`/marketplaces/${encodeURIComponent(mpId)}`,{method:'DELETE'});
      setStatus('Pazaryeri bağlantısı kaldırıldı.',false);
      await refresh();
      document.dispatchEvent(new CustomEvent('ops-stores-changed'));
    }catch(e){
      setStatus(e.message,true);
    }finally{
      busy=false;loader.hidden=true;
    }
  }

  async function runShopifyLiveAnalysis(domain){
    if(busy||!domain)return;
    const t=w();
    busy=true;loader.hidden=false;setStatus(t.working,false);result.textContent='';
    try{
      const d=await call('/analysis/run',{method:'POST',body:{use_mock:false,platform:'shopify',connected_shop:domain,language:getLang()}});
      if(d.analysis_mode!=='live'||d.data_source!=='shopify')throw Error(t.notLive);
      const savedPayload={kind:'shopify',shop:domain,data:d,at:new Date().toISOString()};
      saveLastAnalysis(savedPayload);
      renderConnectionAnalysisCard(d,domain);
      setStatus('',false);
      return savedPayload;
    }catch(e){
      setStatus(e.message,true,e.code==='SHOPIFY_EXPIRED'?domain:null);
      throw e;
    }finally{
      busy=false;loader.hidden=true;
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
      if(!r.ok||!d.answer)throw Error(d.detail||t.failed);
      saveLastAnalysis({kind:'ledger',answer:d.answer,at:new Date().toISOString()});
    }catch(e){
      if(outEl)outEl.innerHTML=`<p style="color:#a02f2f;margin:10px 0 0">${esc(e.message)}</p>`;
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
      bodyHtml=`<p class="muted" style="margin-top:14px">${esc(t.aiNeedStore)}</p>`;
    }

    root.innerHTML=`
      <div class="ops-ins-head">
        <div>
          <h2 style="margin:0 0 6px">✳ ${esc(t.aiHeading)}</h2>
          <p class="muted" style="margin:0">${esc(t.aiSubReady)}</p>
        </div>
        <div class="ops-ins-actions">
          ${hasShopify?`<button type="button" class="primary" id="ops-ins-shopify">${esc(t.aiRunShopify)} (${esc(connectedShop)})</button>`:''}
          ${firstMp?`<button type="button" class="${hasShopify?'secondary':'primary'}" id="ops-ins-mp">⚡ ${esc(firstMp.channel_name||firstMp.channel)} Analizi (${esc(firstMp.store_label||firstMp.store_identifier)})</button>`:''}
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
    setStatus(w().loadingStatus,false);
    try{
      const [me,shop,mp]=await Promise.all([
        call('/auth/me'),
        call('/shopify/status'),
        call('/marketplaces/status').catch(()=>({stores:[]}))
      ]);
      const user=me.user||{};
      currentEmail=user.email||'';
      const planKey=String(shop.plan||user.plan||'free');
      const planLabel=planKey.charAt(0).toUpperCase()+planKey.slice(1);
      summary.textContent=`${w().signed}: ${currentEmail} (${planLabel})`;
      stores=Array.isArray(shop.stores)?shop.stores:[];
      marketplaces=Array.isArray(mp.stores)?mp.stores:[];
      displayStores();
      setStatus('',false);
      const cached=loadLastAnalysis();
      renderInsights(cached);
      updateOverviewInsightCard(cached);
      text();
    }catch(e){
      setStatus(e.message,true);
    }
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
      const spec=MP_FORMS[selectedChannel];
      if(!spec)return;
      const fd=new FormData(mpForm);
      const creds={};
      for(const [k,v] of fd.entries()){if(k!=='store_label')creds[k]=String(v).trim();}
      const store_label=String(fd.get('store_label')||'').trim();
      const region=creds.region||(spec.region||'TR');
      const currency=spec.currency||'TRY';
      busy=true;loader.hidden=false;setStatus(`${selectedChannel.toUpperCase()} bağlantısı kuruluyor ve veriler çekiliyor…`,false);
      try{
        const res=await call('/marketplaces/connect',{
          method:'POST',
          body:{channel:selectedChannel,store_label,region,currency,credentials:creds}
        });
        setStatus(`✓ ${res.store?.channel_name||selectedChannel} bağlandı! (${res.record_counts?.orders||0} sipariş, ${res.record_counts?.products||0} ürün çekildi)`,false);
        await refresh();
        document.dispatchEvent(new CustomEvent('ops-stores-changed'));
      }catch(err){
        setStatus(err.message,true);
      }finally{
        busy=false;loader.hidden=true;
      }
    };
  }
  box.querySelector('.ops-refresh').onclick=refresh;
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

  document.addEventListener('ops-auth-changed',e=>{
    token=(e.detail&&e.detail.token)||'';
    currentEmail=(e.detail&&e.detail.user&&e.detail.user.email)||'';
    if(!token){stores=[];marketplaces=[];summary.textContent='';result.textContent='';storeBox.replaceChildren();setStatus('',false);text();}
    else{text();refresh();}
  });
  document.addEventListener('ops-language-change',text);

  text();
  if(callbackError)setStatus(w().failedReturn,true);
  else if(token)refresh();
})();
