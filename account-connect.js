(()=>{
  const api='https://ops-intelligence-production.up.railway.app';
  const key='ops_account_session',localKey='ops_token';
  const translations={
    tr:{
      revenue:'Satış toplamı (mağaza para biriminde)',aov:'Ortalama sipariş tutarı',critical:'Kritik stok uyarısı',
      unavailable:'Bilgi yok',warning:'Veri uyarısı',headingDesc:'Shopify, Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce mağazalarınızı tek merkezden yönetin.',
      login:'Giriş yap',email:'E-posta',password:'Şifre',logout:'Çıkış yap',plan:'Plan',
      connect:'Shopify ile Bağlan',reconnect:'Shopify ile Yeniden Bağlan',
      loginFirst:'Bağlantı için önce giriş yapın.',
      invalid:'Lütfen geçerli bir myshopify.com adresi girin.',working:'Canlı mağaza verileri ve AI analizi çalışıyor…',
      reconnecting:'Shopify onay ekranı açılıyor…',
      failed:'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
      expiredAuth:'Mağaza bağlantınızın yenilenmesi gerekiyor. Aşağıdaki butona basıp Shopify üzerinden 1 tıkla tekrar onaylayın.',
      limitReached:'Aylık analiz limitinize ulaşıldı. Planınızı yükseltebilir veya mevcut verilerle AI içgörüsü üretebilirsiniz.',
      badLogin:'E-posta veya şifre hatalı.',
      orders:'Sipariş',products:'Ürün',result:'Canlı Mağaza Analiz Özeti',mode:'Veri kaynağı',
      returned:'Shopify bağlantısı tamamlandı. Durum kontrol ediliyor.',
      failedReturn:'Shopify bağlantısı tamamlanamadı. Lütfen yeniden deneyin.',
      notLive:'Sunucu canlı mağaza verisi doğrulamadı; sonuç gösterilmiyor.',
      session:'Oturum geçersiz veya süresi dolmuş. Lütfen yeniden giriş yapın.',
      openInsights:'Akıllı İçgörülerde Gör →',health:'Sağlık Skoru',
      ecoTitle:'Platformunu seç',
      ecoCards:[
        ['Shopify','Tek tıkla','Siparişlerini, ürünlerini, maliyetlerini ve stoğunu okur.','active','shopify'],
        ['Trendyol','Anahtarla','Sipariş paketlerini, onaylı ürünlerini ve iadelerini okur.','active','trendyol'],
        ['Amazon','Anahtarla','Türkiye, Avrupa, Amerika ve Uzak Doğu mağazalarının siparişlerini ve ürünlerini okur.','active','amazon'],
        ['Etsy','Anahtarla','Siparişlerini, kargo gelirini ve satıştaki ürünlerini okur.','active','etsy'],
        ['Hepsiburada','Anahtarla','Siparişlerini, teslimatlarını, stok ve fiyatlarını okur.','active','hepsiburada'],
        ['WooCommerce','Anahtarla','WordPress mağazanın siparişlerini ve ürünlerini okur.','active','woocommerce']
      ],
      shopSteps:['OPS’u mağazanın Shopify yönetiminde aç ve okuyacaklarını onayla.','Burada bir bağlantı kodu oluştur.','Kodu Shopify’daki OPS sayfasında “Ortak çalışma alanı” bölümüne yaz. OPS mağazanda hiçbir şeyi değiştirmez.'],
      shopInstall:'Shopify App Store’da aç',shopAdmin:'Shopify yönetimini aç',shopCode:'Bağlantı kodu oluştur',
      demoTitle:'Burası örnek mağaza',demoText:'Bu işlem gerçek bir mağaza ister, bu yüzden demoda yapılmadı. Hiçbir yere bilgi gönderilmedi.',demoSteps:['Kendi hesabına dön ya da ücretsiz hesap aç.','Ayarlar’da Mağaza Bağlantıları bölümünü aç.','Platformunu seç ve izni kendi mağazandan ver.'],demoLeave:'Kendi hesabıma dön',demoStay:'Demoda kal',
      scopeNames:{read_orders:'Siparişler',read_all_orders:'Tüm siparişler',read_products:'Ürünler',read_inventory:'Stok',read_fulfillments:'Kargolar',read_locations:'Konumlar',read_customers:'Müşteriler',read_analytics:'Analizler'},
      addStoreTitle:'Mağaza ekle',
      addStoreSub:'Bir kez bağlarsın, sonrasında rakamların kendiliğinden güncellenir.',
      aiHeading:'Mağazan için yapay zekâ analizi',
      aiSubReady:'Gerçek mağaza ve işlem verilerinize bağlı canlı yapay zekâ analizi hazır.',
      aiRunShopify:'Shopify Canlı AI Analizini Çalıştır',
      aiRunLedger:'Kayıtlı Verilerle AI İçgörüsü Üret',
      aiNeedStore:'Bağlı aktif mağaza yok veya yetkilendirme yenilenmeli; dilerseniz hemen alttaki gelir-gider kayıtlarınızla AI içgörüsü üretebilirsiniz.',
      aiWorking:'Yapay zekâ verilerinizi inceliyor…',
      aiFindings:'Öne Çıkan Bulgular',
      sevCritical:'Acil',sevWarning:'Dikkat',sevOk:'İyi',nextStep:'Sıradaki adım',
      aiQuickWins:'Bu Hafta Yapılacaklar',
      aiLedgerTag:'Kayıtlı İşlemlere Göre Canlı AI Yorumu',
      aiShopifyTag:'Canlı Mağaza + AI Analizi',
      guideBtn:'? API Bilgisi Nasıl Alınır?',closeGuide:'Kapat',
      mpConnecting:'bağlantısı kuruluyor ve veriler çekiliyor…',
      mpConnectedMsg:'bağlandı!',mpDisconnectedMsg:'Pazaryeri bağlantısı kaldırıldı.',
      mpAiLabel:'Analizi'
    },
    en:{
      revenue:'Sales total (store currency)',aov:'Average order value',critical:'Critical inventory alerts',
      unavailable:'Unavailable',warning:'Data warning',headingDesc:'Manage Shopify, Trendyol, Amazon, Etsy, Hepsiburada, and WooCommerce stores from one hub.',
      login:'Sign in',email:'Email',password:'Password',logout:'Sign out',plan:'Plan',
      connect:'Connect with Shopify',reconnect:'Reconnect in Shopify',
      loginFirst:'Sign in before connecting a store.',
      invalid:'Enter a valid myshopify.com address.',working:'Fetching live store data & running AI analysis…',
      reconnecting:'Opening Shopify authorization…',
      failed:'Could not complete the request. Please try again.',
      expiredAuth:'Your Shopify store connection needs to be refreshed. Click the button below to approve it again in one click.',
      limitReached:'Monthly analysis limit reached.',
      badLogin:'Incorrect email or password.',
      orders:'Orders',products:'Products',result:'Live Store Analysis Summary',mode:'Data source',
      returned:'Shopify connection completed. Checking status.',
      failedReturn:'Shopify connection was not completed. Please try again.',
      notLive:'The server did not confirm live store data; no result is shown.',
      session:'Your session is invalid or expired. Please sign in again.',
      openInsights:'View in Smart Insights →',health:'Health Score',
      ecoTitle:'Pick your platform',
      ecoCards:[
        ['Shopify','One click','Reads your orders, products, costs and stock.','active','shopify'],
        ['Trendyol','With a key','Reads order packages, approved products and returns.','active','trendyol'],
        ['Amazon','With a key','Reads orders and products from Turkish, European, American and Far East stores.','active','amazon'],
        ['Etsy','With a key','Reads orders, shipping income and active products.','active','etsy'],
        ['Hepsiburada','With a key','Reads orders, deliveries, stock and prices.','active','hepsiburada'],
        ['WooCommerce','With a key','Reads the orders and products of your WordPress store.','active','woocommerce']
      ],
      shopSteps:['Open OPS in your store’s Shopify admin and approve what it may read.','Create a link code here.','Enter it on the OPS page in Shopify under “Shared workspace”. OPS changes nothing in your store.'],
      shopInstall:'Open in the Shopify App Store',shopAdmin:'Open Shopify admin',shopCode:'Create a link code',
      demoTitle:'This is the sample store',demoText:'This needs a real store, so it was not done in the demo. Nothing was sent anywhere.',demoSteps:['Return to your account or open a free one.','Open Store Connections in Settings.','Pick your platform and give permission from your own store.'],demoLeave:'Back to my account',demoStay:'Stay in the demo',
      scopeNames:{read_orders:'Orders',read_all_orders:'All Orders',read_products:'Products',read_inventory:'Inventory',read_fulfillments:'Fulfillments',read_locations:'Locations',read_customers:'Customers',read_analytics:'Analytics'},
      addStoreTitle:'Add a store',
      addStoreSub:'Connect once; your figures then update by themselves.',
      aiHeading:'Live AI Operations Brief',
      aiSubReady:'Real-time AI analysis connected to your live store and workspace numbers.',
      aiRunShopify:'Run Live Shopify AI Analysis',
      aiRunLedger:'Generate AI Insights from Current Numbers',
      aiNeedStore:'Run AI insights on your current numbers right away, or connect Shopify / a marketplace for live store analysis.',
      aiWorking:'AI is analyzing your data…',
      aiFindings:'Top Findings',
      sevCritical:'Urgent',sevWarning:'Watch',sevOk:'Good',nextStep:'Next step',
      aiQuickWins:'Quick Wins This Week',
      aiLedgerTag:'Live AI Review (Workspace Numbers)',
      aiShopifyTag:'Live Store + AI Analysis',
      guideBtn:'? How to Get API Keys',closeGuide:'Close',
      mpConnecting:'connecting and syncing live data…',
      mpConnectedMsg:'connected!',mpDisconnectedMsg:'Marketplace connection removed.',
      mpAiLabel:'AI Analysis'
    },
    de:{
      revenue:'Umsatz (Shop-Währung)',aov:'Durchschnittlicher Bestellwert',critical:'Kritische Lagerhinweise',
      unavailable:'Nicht verfügbar',warning:'Datenhinweis',headingDesc:'Verwalten Sie Shopify, Trendyol, Amazon, Etsy, Hepsiburada und WooCommerce an einem Ort.',
      login:'Anmelden',email:'E-Mail',password:'Passwort',logout:'Abmelden',plan:'Tarif',
      connect:'Mit Shopify verbinden',reconnect:'In Shopify neu verbinden',
      loginFirst:'Bitte melden Sie sich zuerst an.',
      invalid:'Bitte geben Sie eine gültige myshopify.com-Adresse ein.',working:'Live-Shop-Daten & KI-Analyse werden geladen…',
      reconnecting:'Shopify-Autorisierung wird geöffnet…',
      failed:'Die Anfrage konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.',
      expiredAuth:'Ihre Shopify-Verbindung muss erneuert werden. Klicken Sie unten auf den Button, um sie mit einem Klick zu bestätigen.',
      limitReached:'Monatliches Analyselimit erreicht.',
      badLogin:'E-Mail oder Passwort ist falsch.',
      orders:'Bestellungen',products:'Produkte',result:'Shop-Analyse',mode:'Datenquelle',
      returned:'Shopify-Verbindung abgeschlossen. Status wird geprüft.',
      failedReturn:'Shopify-Verbindung nicht abgeschlossen. Bitte erneut versuchen.',
      notLive:'Der Server hat keine Live-Shop-Daten bestätigt.',
      session:'Ihre Sitzung ist ungültig oder abgelaufen.',
      openInsights:'In KI-Einblicken öffnen →',health:'Gesundheitswert',
      ecoTitle:'Plattform wählen',
      ecoCards:[
        ['Shopify','Ein Klick','Liest Bestellungen, Produkte, Kosten und Bestand.','active','shopify'],
        ['Trendyol','Per Schlüssel','Liest Bestellungen, freigegebene Produkte und Retouren.','active','trendyol'],
        ['Amazon','Per Schlüssel','Liest Bestellungen und Produkte aus der Türkei, Europa, Amerika und Fernost.','active','amazon'],
        ['Etsy','Per Schlüssel','Liest Bestellungen, Versanderlöse und aktive Produkte.','active','etsy'],
        ['Hepsiburada','Per Schlüssel','Liest Bestellungen, Lieferungen, Bestand und Preise.','active','hepsiburada'],
        ['WooCommerce','Per Schlüssel','Liest Bestellungen und Produkte Ihres WordPress-Shops.','active','woocommerce']
      ],
      shopSteps:['Öffnen Sie OPS im Shopify-Admin Ihres Shops und bestätigen Sie, was es lesen darf.','Erstellen Sie hier einen Code.','Geben Sie ihn auf der OPS-Seite in Shopify unter „Gemeinsamer Arbeitsbereich“ ein. OPS ändert nichts in Ihrem Shop.'],
      shopInstall:'Im Shopify App Store öffnen',shopAdmin:'Shopify-Admin öffnen',shopCode:'Code erstellen',
      demoTitle:'Das ist der Beispiel-Shop',demoText:'Dafür ist ein echter Shop nötig, deshalb wurde in der Demo nichts ausgeführt. Es wurden keine Daten gesendet.',demoSteps:['Zum eigenen Konto zurückkehren oder kostenlos eines eröffnen.','In den Einstellungen die Shop-Verbindungen öffnen.','Plattform wählen und die Freigabe im eigenen Shop erteilen.'],demoLeave:'Zurück zu meinem Konto',demoStay:'In der Demo bleiben',
      scopeNames:{read_orders:'Bestellungen',read_all_orders:'Alle Bestellungen',read_products:'Produkte',read_inventory:'Bestand',read_fulfillments:'Versand',read_locations:'Standorte',read_customers:'Kunden',read_analytics:'Analysen'},
      addStoreTitle:'Shop hinzufügen',
      addStoreSub:'Einmal verbinden, danach aktualisieren sich Ihre Zahlen von selbst.',
      aiHeading:'Live-KI-Analyse',
      aiSubReady:'Echtzeit-KI-Analyse verbunden mit Ihrem Shop und Ihren Arbeitsbereichsdaten.',
      aiRunShopify:'Live-Shopify-KI-Analyse starten',
      aiRunLedger:'KI-Einblicke aus aktuellen Zahlen erstellen',
      aiNeedStore:'Starten Sie eine KI-Auswertung Ihrer aktuellen Zahlen oder verbinden Sie Shopify / einen Marktplatz.',
      aiWorking:'KI analysiert Ihre Daten…',
      aiFindings:'Wichtigste Erkenntnisse',
      sevCritical:'Dringend',sevWarning:'Achtung',sevOk:'Gut',nextStep:'Nächster Schritt',
      aiQuickWins:'Empfohlene Schritte',
      aiLedgerTag:'Live-KI-Auswertung (Aktuelle Zahlen)',
      aiShopifyTag:'Live Shop + KI-Analyse',
      guideBtn:'? API-Schlüssel finden',closeGuide:'Schließen',
      mpConnecting:'wird verbunden und Daten geladen…',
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
  const isDemo=()=>/@ops-demo\.local$/i.test(currentEmail||accountOf(token));
  const url=new URL(location.href),fragment=new URLSearchParams(url.hash.slice(1)),callbackToken=fragment.get('token');
  if(callbackToken&&callbackToken.length<8192){
    token=callbackToken;
    safeSetSt(sessionStorage,key,token);
    safeSetSt(localStorage,localKey,token);
    fragment.delete('token');
    url.hash=fragment.toString();
    history.replaceState(null,'',url.pathname+url.search+url.hash);
  }
  const callbackError=url.searchParams.get('shopify_error');
  if(callbackError){url.searchParams.delete('shopify_error');history.replaceState(null,'',url.pathname+url.search+url.hash);}

  const style=document.createElement('style');
  style.textContent=`
    @keyframes opsFadeSlide{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
    @keyframes opsBeacon{0%,100%{box-shadow:0 0 0 0 rgba(47,107,62,.45)}70%{box-shadow:0 0 0 10px rgba(47,107,62,0)}}
    @keyframes opsShimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
    .ops-beacon{width:8px;height:8px;border-radius:50%;background:#46c478;animation:opsBeacon 2s infinite}
    .ops-account{max-width:none;width:100%;margin-bottom:20px;padding:0;background:transparent!important;border:0!important;box-shadow:none!important}
    .ops-conn-stack{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
    .ops-conn-card{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:16px;padding:20px 22px;box-shadow:0 8px 26px rgba(68,53,27,.05)}
    .ops-connect-hub{display:grid;grid-template-columns:300px minmax(0,1fr);background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:16px;overflow:hidden;box-shadow:0 8px 26px rgba(68,53,27,.05)}
    .ops-mp-rail{background:var(--od-well,#fbfaf6);border-right:1px solid var(--od-line,#ebe3d5);padding:16px;display:grid;gap:8px;align-content:start}
    .ops-mp-rail-head{grid-column:1/-1;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ops-muted,#8c7d65);margin:2px 4px 4px}
    .ops-mp-tile{width:100%;text-align:left;background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e5ddd0);border-radius:12px;padding:11px 13px;cursor:pointer;display:grid;gap:3px;transition:all .16s ease}
    .ops-mp-tile:hover{border-color:#cfa24d;transform:translateX(2px)}
    .ops-mp-tile.active{background:var(--f-tint,#f7e9c9);border-color:var(--ops-gold,#c9963a)}
    .ops-mp-tile-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .ops-mp-tile-top strong{font-size:13.5px;font-weight:700}
    .ops-mp-tile-badge{font-size:10px;font-weight:700;padding:2px 7px;border-radius:99px;background:var(--od-well,#f2ece0);color:var(--ops-muted,#6d5932)}
    .ops-mp-tile-sub{font-size:11.5px;color:var(--ops-muted,#786f60);line-height:1.35}
    .ops-mp-form-pane{padding:22px 24px;display:flex;flex-direction:column}
    .ops-account label{display:block;margin:10px 0;font-weight:600}
    .ops-account label span{display:block;margin-bottom:5px;font-size:13px}
    .ops-account input{width:100%;max-width:none}
    .ops-account [hidden]{display:none!important}
    .ops-account-state{min-height:0;margin:0 0 12px;font-size:13px;line-height:1.5;color:#705c3d}
    .ops-account-state:empty{display:none}
    .ops-account-state.err{background:var(--od-wash-negative,#fdf3f2);border:1px solid var(--od-edge-negative,#ecc6c1);color:var(--ops-negative,#8c2d2d);padding:12px 14px;border-radius:10px}
    .ops-account-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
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
    .ops-connect-steps{margin:16px 0 0;padding:0;list-style:none;counter-reset:s;display:grid;gap:10px;font-size:14px;line-height:1.5;color:var(--od-ink-2,#4a4439)}
    .ops-connect-steps li{counter-increment:s;display:grid;grid-template-columns:26px 1fr;gap:10px}
    .ops-connect-steps li::before{content:counter(s);display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--f-tint,#f7e9c9);color:var(--f-ink,#7d5a17);font-weight:600;font-size:13px}
    .ops-demo-guide{padding:26px 28px;background:var(--ops-surface,#fff);color:var(--ops-ink,#171510)}.ops-demo-guide h3{margin:0 0 8px;font-size:21px}.ops-demo-guide p{margin:0;line-height:1.55}
    .ops-ch-tag{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700;background:#171611;color:#f3d286}
    @media(max-width:900px){.ops-connect-hub{grid-template-columns:1fr}.ops-mp-rail{border-right:0;border-bottom:1px solid var(--od-line,#ebe3d5);grid-template-columns:repeat(2,1fr)}}
    @media(max-width:600px){.ops-analysis-grid{grid-template-columns:1fr}.ops-mp-tile-sub{display:none}.ops-mp-tile-top{flex-direction:column;align-items:flex-start;gap:4px}}
    #insights .notice{max-width:none!important;width:100%}
    .ops-ins-head{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:14px}
    .ops-ins-actions{display:flex;gap:8px;flex-wrap:wrap}
    .ops-finding{padding:13px 15px;border-radius:10px;border:1px solid var(--od-line,#ece5d8);background:var(--od-well,#faf8f4);margin-top:10px;border-left:4px solid #c9963a;animation:opsFadeSlide .35s ease both}
    .ops-finding.critical{border-left-color:#b65f5b;background:var(--od-well,#fdf6f5)}
    .ops-finding.warning{border-left-color:#d3a64c;background:var(--od-well,#fcf8ee)}
    .ops-finding-sev{font-size:13px;font-weight:700;color:var(--od-accent-text,#8a6a2a);margin-bottom:4px}
    .ops-ins-structured{display:grid;gap:10px;margin-top:14px}
    .ops-ins-item{background:var(--od-well,#faf8f3);border:1px solid var(--od-line,#e8e0d2);border-left:3px solid #c9963a;border-radius:11px;padding:13px 15px;line-height:1.6}
    .ops-ins-item strong{display:block;color:var(--ops-ink,#171510);margin-bottom:4px;font-size:14px}
    .ops-ins-item p{margin:0;color:var(--ops-ink,#4a4439);font-size:13.5px}
    @media(max-width:950px){.ops-conn-grid{grid-template-columns:1fr}}
    @media(max-width:850px){.ops-analysis-grid,.ops-eco-grid{grid-template-columns:1fr 1fr}}
    @media(max-width:560px){.ops-analysis-grid,.ops-eco-grid{grid-template-columns:1fr}}
    @media(prefers-reduced-motion:reduce){.ops-beacon,.ops-eco-card,.ops-loading-bar,.ops-analysis-card,.ops-finding{animation:none!important;transition:none!important}}
  `;
  document.head.append(style);

  const host=document.querySelector('#connections');
  if(!host)return;

  const box=document.createElement('div');
  box.className='ops-account';
  box.innerHTML=`
    <p class="ops-account-state" role="status"></p>
    <div class="ops-loading-bar" id="ops-conn-loader" hidden></div>
    <div class="ops-account-active" hidden>
      <div class="ops-conn-stack">
        <div class="ops-analysis-result" aria-live="polite"></div>
        <div class="ops-connect-hub">
          <div class="ops-mp-rail" id="ops-mp-rail"></div>
          <div class="ops-mp-form-pane">
            <strong style="font-size:17px;display:block;margin-bottom:4px" data-text="addStoreTitle"></strong>
            <p class="muted" style="font-size:13px;margin:0 0 12px;line-height:1.5" data-text="addStoreSub"></p>
            <div class="ops-connect">
              <ol class="ops-connect-steps"></ol>
              <div class="ops-account-actions">
                <a class="primary" data-shopify-open target="_blank" rel="noopener"></a>
                <button class="secondary" type="button" data-shopify-code data-text="shopCode"></button>
              </div>
            </div>
            <form class="ops-mp-connect ops-mp-fields" hidden></form>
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

  const oldNotice=host.querySelector('.notice');
  host.insertBefore(box,oldNotice);
  if(oldNotice)oldNotice.style.display='none';

  let listingUrl=''; // the app's page in the Shopify App Store, once it is published
  const login=box.querySelector('.ops-login'),
        active=box.querySelector('.ops-account-active'),
        status=box.querySelector('.ops-account-state'),
        loader=document.getElementById('ops-conn-loader'),
        connect=box.querySelector('.ops-connect'),
        shopifyOpen=connect.querySelector('[data-shopify-open]'),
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
      const saved=raw?JSON.parse(raw):null,churn=saved?.extended?.churn;
      // Analyses saved before 2026-12-30 list customers' e-mail addresses in this browser.
      if(churn&&churn.top_at_risk?.some(c=>c&&'customer_email' in c)){delete churn.top_at_risk;localStorage.setItem(analysisStorageKey(),JSON.stringify(saved));}
      return saved;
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
      if(window.opsOpenWebHere&&window.opsEmbeddedShop){
        const go=document.createElement('button');
        go.type='button';go.className='exp2-btn exp2-btn-sm ops-web-open';go.textContent=window.opsWebText('open');
        go.onclick=()=>window.opsOpenWebHere();
        embNote.append(document.createElement('br'),go);
      }
      embNote.hidden=false;
      box.querySelectorAll('[data-mp-ch]').forEach(btn=>btn.classList.toggle('active',btn.dataset.mpCh===selectedChannel));
      return;
    }
    if(embNote)embNote.hidden=true;
    connect.hidden=!isShopify;
    shopifyOpen.textContent=w()[listingUrl?'shopInstall':'shopAdmin'];
    shopifyOpen.href=listingUrl||'https://admin.shopify.com';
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
    box.querySelectorAll('[data-text]').forEach(el=>el.textContent=t[el.dataset.text]);
    box.querySelector('.ops-connect-steps').innerHTML=t.shopSteps.map(x=>`<li>${esc(x)}</li>`).join('');
    login.hidden=Boolean(token);
    active.hidden=!token;
    renderEco();
    renderMpForm();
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
    if(demoGuide())return;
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
      const d=await call('/shopify/connect/start',{method:'POST',body:{shop,lang:getLang()}});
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
  // The sample store has no real connection to start, end or analyse: explain it and send nothing.
  function demoGuide(){
    if(!isDemo())return false;
    const t=w();
    guideDlg.innerHTML=`<div class="ops-demo-guide"><h3>${esc(t.demoTitle)}</h3><p>${esc(t.demoText)}</p><ol class="ops-connect-steps">${t.demoSteps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><div class="ops-account-actions"><button type="button" class="primary" data-demo-leave>${esc(t.demoLeave)}</button><button type="button" class="secondary" data-demo-stay>${esc(t.demoStay)}</button></div></div>`;
    guideDlg.querySelector('[data-demo-leave]').onclick=()=>{guideDlg.close();if(window.opsExitDemo)window.opsExitDemo();};
    guideDlg.querySelector('[data-demo-stay]').onclick=()=>guideDlg.close();
    guideDlg.onclick=e=>{if(e.target===guideDlg)guideDlg.close();};
    guideDlg.showModal();
    return true;
  }
  // What the store card in Settings (storeSummary in ops-exp2.js) can do.
  window.opsStoreActions={
    analyzeShopify:domain=>runShopifyLiveAnalysis(domain).catch(()=>{}),
    analyzeMarketplace:(id,label)=>runMarketplaceAnalysis(id,label).catch(()=>{}),
    reconnect:domain=>startOAuth(domain),
    disconnect:id=>disconnectMarketplace(id),
    guide:demoGuide,
    linkCode:()=>call('/workspace/store-link-code',{method:'POST'}),
    detach:async domain=>{
      if(busy||demoGuide())return;
      const mine=era;
      busy=true;loader.hidden=false;
      try{
        await call('/workspace/stores/detach',{method:'POST',body:{shop:domain,lang:getLang()}});
        setStatus(say('Mağaza çalışma alanından ayrıldı. OPS’u o mağazanın Shopify yönetiminden kendi hesabıyla açabilirsin.','The store was taken out of the workspace. It opens OPS from its Shopify admin with its own account again.','Der Shop wurde gelöst und öffnet OPS im Shopify-Admin wieder mit eigenem Konto.'),false);
        await refreshNew();
        if(mine===era)document.dispatchEvent(new CustomEvent('ops-stores-changed'));
      }catch(e){if(mine===era)setStatus(e.message,true);}
      finally{if(mine===era){busy=false;loader.hidden=true;}}
    },
    connectShopify:()=>{
      if(demoGuide())return;
      setChannelTab('shopify');
      box.querySelector('.ops-connect-hub').scrollIntoView({block:'center',behavior:'smooth'});
      if(!connect.hidden)shopifyOpen.focus({preventScroll:true});
    },
    scopeNames:()=>w().scopeNames
  };

  const say=(tr,en,de)=>({en,de})[getLang()]||tr;
  let rightsAsked=false;
  // Says what an analysis costs and what is left, before anything is spent. Answers true only when the user starts it.
  async function confirmAnalysis(kind,name){
    if(rightsAsked)return false;
    rightsAsked=true;
    let r=null;
    try{r=await call('/auth/analysis-rights');}catch(e){if(e.code==='cancelled'||!token){rightsAsked=false;return false;}}
    const cost=(r&&r.costs&&r.costs[kind])||window.OPS_PLANS.costs[kind],left=r?Number(r.left):null,none=left!==null&&left<cost;
    const day=r&&r.renews_on?new Date(r.renews_on+'T12:00:00').toLocaleDateString(({en:'en-US',de:'de-DE'})[getLang()]||'tr-TR',{day:'numeric',month:'long'}):'';
    const bonusLine=r&&!none&&r.plan_left<cost?say('Paketinin bu ayki hakları bitti, bu analiz bonus haklarından düşer.','Your plan\'s analyses for this month are used, so this one comes from your bonus analyses.','Die Analysen Ihres Tarifs sind genutzt, diese wird vom Bonus abgezogen.'):'';
    const title=none?say('Bu ayki analiz hakların bitti','Your analyses for this month are used up','Ihre Analysen für diesen Monat sind aufgebraucht'):say(`Bu analiz ${cost} hak kullanır`,cost===1?'This uses 1 analysis':`This uses ${cost} analyses`,cost===1?'Das nutzt 1 Analyse':`Das nutzt ${cost} Analysen`);
    const body=none?say(`Hakların ${day} tarihinde yenilenir. Rakamların, veri yenileme, finans ve stok ekranların açık kalır.`,`They renew on ${day}. Your figures, data refresh, finance and stock stay open.`,`Sie erneuern sich am ${day}. Zahlen, Aktualisierung, Finanzen und Bestand bleiben offen.`)
      :left===null?say('Kalan hakkın şu an okunamadı. Hakkın yoksa analiz başlamaz.','What you have left could not be read right now. Without an analysis left, it does not start.','Ihr Restkontingent konnte gerade nicht gelesen werden. Ohne Analyse startet nichts.')
      :say(`Şu an ${left} hakkın var. Analiz başarısız olursa hakkın iade edilir.`,`You have ${left} left. If the analysis fails, you get it back.`,`Sie haben noch ${left}. Schlägt die Analyse fehl, erhalten Sie sie zurück.`);
    guideDlg.innerHTML=`<div class="ops-demo-guide" id="ops-right-ask"><h3>${esc(title)}</h3><p><b>${esc(name)}</b></p><p>${esc(body)} ${esc(bonusLine)}</p><div class="ops-account-actions"><button type="button" class="primary" data-right="${none?'plans':'go'}">${esc(none?say('Paketleri gör','See plans','Tarife ansehen'):say('Analizi başlat','Start analysis','Analyse starten'))}</button><button type="button" class="secondary" data-right="no">${esc(say('Vazgeç','Cancel','Abbrechen'))}</button></div></div>`;
    return new Promise(done=>{
      let ok=false;
      guideDlg.querySelectorAll('[data-right]').forEach(b=>{b.onclick=()=>{ok=b.dataset.right==='go';const plans=b.dataset.right==='plans';guideDlg.close();if(plans&&window.OPS_EXP2)window.OPS_EXP2.navigate('settings',{settingTab:'billing'});};});
      guideDlg.onclick=e=>{if(e.target===guideDlg)guideDlg.close();};
      guideDlg.addEventListener('close',()=>{rightsAsked=false;done(ok);},{once:true});
      guideDlg.showModal();
    });
  }

  async function runMarketplaceAnalysis(mpId,label){
    if(busy||!mpId)return null;
    if(demoGuide())return null;
    if(!await confirmAnalysis('marketplace',label||'')||busy)return null;
    const t=w();
    const mine=era;
    busy=true;loader.hidden=false;setStatus(t.working,false);result.textContent='';
    try{
      const d=await call(`/marketplaces/${encodeURIComponent(mpId)}/analyze`,{method:'POST',body:{language:getLang(),request_id:crypto.randomUUID()}});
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
      stopSteps();
      if(mine===era){busy=false;loader.hidden=true;document.dispatchEvent(new CustomEvent('ops-rights-changed'));}
    }
  }

  async function disconnectMarketplace(mpId){
    if(busy||!mpId||demoGuide())return;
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
    if(busy||!domain)return null;
    if(demoGuide())return null;
    if(!await confirmAnalysis('analysis',domain)||busy)return null;
    const t=w();
    const mine=era;
    const id=crypto.randomUUID();
    busy=true;loader.hidden=false;setStatus('',false);result.textContent='';
    const steps=status.appendChild(document.createElement('div'));
    const stopSteps=window.OPS_DESIGN?window.OPS_DESIGN.steps(steps,()=>call('/analysis/step?request_id='+id,{timeout:8000})):()=>{};
    if(!window.OPS_DESIGN)steps.textContent=t.working;
    // On a phone the place of the message can be below the button that was pressed.
    steps.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    try{
      const d=await call('/analysis/run',{method:'POST',body:{use_mock:false,platform:'shopify',connected_shop:domain,language:getLang(),request_id:id}});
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
      if(mine===era){busy=false;loader.hidden=true;document.dispatchEvent(new CustomEvent('ops-rights-changed'));}
    }
  }

  function renderConnectionAnalysisCard(d,domain){
    const t=w();
    const counts=d.record_counts||{},metrics=d.metrics||{},rev=metrics.revenue||{},inv=metrics.inventory||{},an=d.analysis||{};
    const locale=({tr:'tr-TR',en:'en-US',de:'de-DE'})[getLang()]||'tr-TR';
    const fmt=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(Number(v)):t.unavailable;
    const warnings=((d.sync_status||{}).warnings||[]).map(x=>typeof x==='string'?x:(x.message||'')).concat(d.counted===false?d.warning:[]).filter(Boolean);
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
        headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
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

  // The analysis calls them `findings`; `top_findings` is the name in older saved results.
  function analysisFindings(an){return (Array.isArray(an.findings)?an.findings:Array.isArray(an.top_findings)?an.top_findings:[]).filter(f=>f&&f.title);}
  function findingHtml(f){
    const t=w(),sev={critical:t.sevCritical,warning:t.sevWarning,ok:t.sevOk}[f.severity]||t.sevWarning;
    const lines=[f.root_cause||f.description,f.impact].filter(Boolean).map(x=>`<div class="muted" style="margin-top:4px">${esc(cleanPlain(x))}</div>`).join('');
    return `<div class="ops-finding ${['critical','warning','ok'].includes(f.severity)?f.severity:''}"><div class="ops-finding-sev">${esc(sev)}</div><strong>${esc(cleanPlain(f.title))}</strong>${lines}${f.recommendation?`<div style="margin-top:8px"><b>${esc(t.nextStep)}:</b> ${esc(cleanPlain(f.recommendation))}</div>`:''}</div>`;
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
      const d=saved.data,an=d.analysis||{},findings=analysisFindings(an),wins=Array.isArray(an.quick_wins)?an.quick_wins:[];
      bodyHtml=`
        <div class="ops-analysis-card" style="margin-top:16px">
          <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#e8b84b;font-weight:700">${esc(t.aiShopifyTag)} · ${esc(saved.shop||'')}</div>
          <h3 style="margin:6px 0 8px;color:#fff;font-size:22px">${esc(t.health)}: ${esc(an.overall_health_score??'—')}/100</h3>
          <p style="margin:0;color:#e0d8c8;line-height:1.65">${esc(an.executive_summary||'')}</p>
        </div>
        ${findings.length?`<h3 style="margin:20px 0 6px">${esc(t.aiFindings)}</h3>`+findings.map(findingHtml).join(''):''}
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
        try{if(!await runMarketplaceAnalysis(firstMp.id,`${firstMp.channel_name||firstMp.channel} · ${firstMp.store_label||firstMp.store_identifier}`)&&stEl)stEl.innerHTML='';}
        catch(e){if(stEl)stEl.innerHTML=`<div class="ops-account-state err">${esc(e.message)}</div>`;}
      };
    }

    const bShop=document.getElementById('ops-ins-shopify');
    if(bShop){
      bShop.onclick=async ()=>{
        const st=document.getElementById('ops-ins-status');
        if(st)st.innerHTML='<div class="ops-loading-bar"></div><p class="muted">'+esc(t.working)+'</p>';
        try{if(!await runShopifyLiveAnalysis(connectedShop)&&st)st.innerHTML='';}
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
      stores=Array.isArray(shop.stores)?shop.stores:[];
      mpUnread=Boolean(mp.failed);
      if(!mpUnread)marketplaces=Array.isArray(mp.stores)?mp.stores:[];
      connState='ready';
      if(/^https:\/\/apps\.shopify\.com\//.test(shop.listing_url||'')){listingUrl=shop.listing_url;renderMpForm();}
      if(mp.quota){channelQuota=mp.quota;}else{channelQuota={used:Number(shop.connected_count||stores.length+marketplaces.length),max_stores:Number(shop.max_stores||1),plan:planKey,can_add_store:Boolean(shop.can_add_store)};}
      const cached=loadLastAnalysis();
      renderInsights(cached);
      updateOverviewInsightCard(cached);
      text();
    }catch(e){
      if(!current()||e.code==='cancelled')return;
      connState='error'; // the store card says so and offers to try again
    }
    document.dispatchEvent(new CustomEvent('ops-connections-updated'));
  }

  // A store is installed from Shopify and joins with a code: no address is asked for here (Shopify requirement 2.3.1).
  shopifyOpen.onclick=e=>{if(demoGuide())e.preventDefault();};
  connect.querySelector('[data-shopify-code]').onclick=()=>{
    if(demoGuide())return;
    if(!token){setStatus(w().loginFirst,true);return;}
    document.querySelector('.od-join [data-shop-act="link-code"]')?.click();
    document.querySelector('.od-join')?.scrollIntoView({block:'center',behavior:'smooth'});
  };
  if(mpForm){
    mpForm.onsubmit=async e=>{
      e.preventDefault();
      if(busy)return;
      if(!token){setStatus(w().loginFirst,true);return;}
      if(demoGuide())return;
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
  window.opsRefreshConnections=refreshNew;
  // Nothing of the previous account may stay: stores, plan, results, or a key typed into a connection form.
  const insightCard=['#overview .insight h2','#overview .insight .idea'].map(s=>document.querySelector(s)).filter(Boolean).map(el=>[el,el.innerHTML]);
  function forgetAccount(){
    stores=[];marketplaces=[];mpUnread=false;connState='idle';
    channelQuota={used:0,max_stores:1,plan:'free',can_add_store:true};
    result.textContent='';if(guideDlg&&guideDlg.open)guideDlg.close();setStatus('',false);
    if(mpForm)mpForm.reset();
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

  text();
  if(callbackError)setStatus(callbackError==='store_in_other_account'?say('Bu mağaza başka bir OPS hesabına bağlı. Bir mağaza tek hesapta durur. Buraya taşımak için aşağıdan bir bağlantı kodu oluştur ve mağazanın Shopify yönetimindeki OPS sayfasına yaz.','This store is connected to another OPS account. A store belongs to one account. To bring it here, create a link code and enter it on the OPS page in that store\'s Shopify admin.','Dieser Shop ist mit einem anderen OPS-Konto verbunden. Erstellen Sie hier einen Code und geben Sie ihn auf der OPS-Seite im Shopify-Admin dieses Shops ein.'):w().failedReturn,true);
  else if(token&&!document.documentElement.classList.contains('ops-auth-locked'))window.opsAfterSummary('connections',refresh);
})();
