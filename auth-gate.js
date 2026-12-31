(()=>{
  const api=(()=>{try{return (localStorage.getItem('ops_api_base')||'https://ops-intelligence-production.up.railway.app').replace(/\/+$/,'');}catch{return 'https://ops-intelligence-production.up.railway.app';}})();
  const sessionKey='ops_account_session',localKey='ops_token',savedKey='ops_saved_accounts',realBackupKey='ops_real_backup_session',demoTokenKey='ops_demo_token';
  const words={
    tr:{
      back:'← Ana sayfa',eyebrow:'OPS Hesabı',title:'Panele devam etmek için oturum açın',
      sub:'Hesabınıza giriş yapın, yeni bir hesap oluşturun veya şifrenizi sıfırlayın.',
      login:'Giriş yap',register:'Hesap oluştur',
      forgotTitle:'Şifrenizi mi unuttunuz?',forgotSub:'Kayıtlı e-posta adresinizi girin, size hemen güvenli bir sıfırlama bağlantısı gönderelim.',
      resetTitle:'Yeni şifre belirle',resetSub:'Hesabınız için yeni bir şifre girin.',
      heroBadge:'Your AI Chief Operating Officer · Understand. Act. Grow.',
      heroTitle:'Mağazanızı net görün.',heroTitleEm:'Güvenle karar alın.',
      heroSub:'Günlük Brifing, deterministik kârlılık analizi ve öncelikli Aksiyon Merkezi tek çalışma alanında.',
      feat1Title:'Günlük İşletme Özeti (Daily Brief)',feat1Desc:'Gelir, gerçek katkı kârı, vergi rezervi ve kritik stok riskleri her sabah hazır.',
      feat2Title:'Deterministik Finans & IE Analitiği',feat2Desc:'Eksik COGS verisini sıfır saymadan net marj, başabaş eşiği ve stok planı hesaplar.',
      feat3Title:'Kiracı-İzole Çalışma Alanı (RLS)',feat3Desc:'TRY, USD ve EUR hesapları; her oturumda kendi verinize özel Business Memory.',
      name:'Adınız / Şirket adı',email:'E-posta',password:'Şifre',newPass:'Yeni şifre (en az 8 karakter, harf + rakam)',confirmPass:'Yeni şifre (tekrar)',
      forgotLink:'Şifremi unuttum?',loginBtn:'Giriş yap →',registerBtn:'Hesap oluştur →',forgotBtn:'Sıfırlama bağlantısı gönder',
      resetBtn:'Şifreyi güncelle',backToLogin:'← Giriş ekranına dön',wait:'İşleniyor…',
      signedAs:'Oturumunuz açık:',continueBtn:'Panele devam et →',switchBtn:'Hesap değiştir',logoutBtn:'Çıkış yap',
      addAccountBtn:'+ Yeni hesap / şirket ekle',switchCompanyLabel:'Şirketler / Hesaplar',activeCompany:'Aktif hesap',
      adminLink:'Yönetici Paneli →',
      noStore:'Mağaza bağlı değil',planLabel:'Plan',removeAccount:'Listeden kaldır',
      forgotOk:'Bu e-posta ile kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderildi.',
      showPass:'Şifreyi göster',hidePass:'Şifreyi gizle',checking:'Oturumunuz doğrulanıyor…',refLabel:'Davet kodu (varsa %20 indirim)',
      resetOk:'Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.',
      badLogin:'E-posta veya şifre hatalı.',exists:'Bu e-posta zaten kayıtlı. Giriş yapmayı deneyin.',
      badEmail:'Lütfen geçerli bir e-posta adresi girin.',shortPass:'Şifre en az 8 karakter olmalı, en az 1 harf ve 1 rakam içermelidir.',
      mismatch:'Şifreler eşleşmiyor.',invalidLink:'Geçersiz veya eksik şifre sıfırlama bağlantısı.',
      genericErr:'İşlem tamamlanamadı. Bilgilerinizi kontrol edip tekrar deneyin.',
      code:'tr',
      demoStartErr:'Örnek mağaza şu anda açılamadı. Lütfen biraz sonra tekrar deneyin.',
      demoBackBtn:'← Gerçek Çalışma Alanına Dön',
      demoOpenBtn:'✦ Canlı Demoyu Aç (12 Ay Veri)',
      timeoutErr:'Sunucu yanıtı gecikti. Lütfen birkaç saniye sonra tekrar deneyin.',
      legal:'Devam ederek <a href="legal.html#terms">kullanım koşullarını</a> ve <a href="legal.html#privacy">gizlilik bildirimini</a> inceleyebilirsiniz.'
    },
    en:{
      back:'← Home',eyebrow:'OPS Account',title:'Sign in to open the dashboard',
      sub:'Sign in to your account, create a new account, or reset your password.',
      login:'Sign in',register:'Create account',
      forgotTitle:'Forgot your password?',forgotSub:'Enter your account email and we will send you a secure reset link.',
      resetTitle:'Set a new password',resetSub:'Choose a new password for your account.',
      heroBadge:'Your AI Chief Operating Officer · Understand. Act. Grow.',
      heroTitle:'Understand your store.',heroTitleEm:'Act with confidence.',
      heroSub:'Daily Brief, deterministic unit economics and a prioritized Action Center in one focused workspace.',
      feat1Title:'Daily Operations Brief',feat1Desc:'Revenue, contribution profit, Tax Vault reserve gap and inventory risk signals summarized cleanly.',
      feat2Title:'Deterministic Financial & IE Math',feat2Desc:'Break-even volume, reorder points and contribution margin calculated without guessing missing costs.',
      feat3Title:'Tenant-Isolated Business Memory',feat3Desc:'Manage multiple stores across TRY, USD and EUR with private RLS-isolated context.',
      name:'Your name / Company',email:'Email',password:'Password',newPass:'New password (min 8 chars, letter + number)',confirmPass:'Confirm password',
      forgotLink:'Forgot password?',loginBtn:'Sign in →',registerBtn:'Create account →',forgotBtn:'Send reset link',
      resetBtn:'Update password',backToLogin:'← Back to sign in',wait:'Please wait…',
      signedAs:'Signed in as:',continueBtn:'Continue to dashboard →',switchBtn:'Switch account',logoutBtn:'Sign out',
      addAccountBtn:'+ Add account / company',switchCompanyLabel:'Companies / Accounts',activeCompany:'Active account',
      adminLink:'Admin Panel →',
      noStore:'No store connected',planLabel:'Plan',removeAccount:'Remove',
      forgotOk:'If an account exists for that email, a password reset link has been sent.',
      showPass:'Show password',hidePass:'Hide password',checking:'Verifying your session…',refLabel:'Referral code (20% off if you have one)',
      resetOk:'Your password has been updated. You can now sign in.',
      badLogin:'Incorrect email or password.',exists:'This email is already registered. Try signing in.',
      badEmail:'Please enter a valid email address.',shortPass:'Password must be at least 8 characters and include a letter and a number.',
      mismatch:'Passwords do not match.',invalidLink:'Invalid or missing password reset link.',
      genericErr:'Unable to complete the request. Please check your details and try again.',
      code:'en',
      demoStartErr:'The sample store could not be opened. Please try again in a moment.',
      demoBackBtn:'← Back to my workspace',
      demoOpenBtn:'✦ Open the live demo (12 months)',
      timeoutErr:'Request timed out. Please try again in a few seconds.',
      legal:'By continuing you can review the <a href="legal.html#terms">terms of use</a> and <a href="legal.html#privacy">privacy notice</a>.'
    },
    de:{
      back:'← Startseite',eyebrow:'OPS-Konto',title:'Anmelden, um das Dashboard zu öffnen',
      sub:'Melden Sie sich an, erstellen Sie ein neues Konto oder setzen Sie Ihr Passwort zurück.',
      login:'Anmelden',register:'Konto erstellen',
      forgotTitle:'Passwort vergessen?',forgotSub:'Geben Sie Ihre E-Mail-Adresse ein, um einen sicheren Link zum Zurücksetzen zu erhalten.',
      resetTitle:'Neues Passwort festlegen',resetSub:'Wählen Sie ein neues Passwort für Ihr Konto.',
      heroBadge:'Ihr KI-Chief Operating Officer · Verstehen. Handeln. Wachsen.',
      heroTitle:'Klarheit im Geschäft.',heroTitleEm:'Souverän handeln.',
      heroSub:'Tägliches Briefing, deterministische Rentabilität und ein priorisiertes Aktionszentrum.',
      feat1Title:'Tägliches Betriebs-Briefing',feat1Desc:'Umsatz, Nettogewinn, Steuerrücklage und Bestandsrisiken auf einen Blick.',
      feat2Title:'Deterministische Analytik & IE',feat2Desc:'Break-even, Meldebestand und Deckungsbeitrag ohne geschätzte Scheinwerte.',
      feat3Title:'Mandantenisoliertes Business Memory',feat3Desc:'Mehrere Shops und Währungen (TRY, USD, EUR) sauber getrennt verwalten.',
      name:'Ihr Name / Firma',email:'E-Mail',password:'Passwort',newPass:'Neues Passwort (mind. 8 Zeichen, Buchstabe + Zahl)',confirmPass:'Passwort bestätigen',
      forgotLink:'Passwort vergessen?',loginBtn:'Anmelden →',registerBtn:'Konto erstellen →',forgotBtn:'Link senden',
      resetBtn:'Passwort aktualisieren',backToLogin:'← Zurück zur Anmeldung',wait:'Bitte warten…',
      signedAs:'Angemeldet als:',continueBtn:'Zum Dashboard →',switchBtn:'Konto wechseln',logoutBtn:'Abmelden',
      addAccountBtn:'+ Konto / Firma hinzufügen',switchCompanyLabel:'Firmen / Konten',activeCompany:'Aktives Konto',
      adminLink:'Admin-Bereich →',
      noStore:'Kein Shop verbunden',planLabel:'Tarif',removeAccount:'Entfernen',
      forgotOk:'Wenn ein Konto zu dieser E-Mail existiert, wurde ein Link zum Zurücksetzen gesendet.',
      showPass:'Passwort anzeigen',hidePass:'Passwort verbergen',checking:'Sitzung wird überprüft…',refLabel:'Empfehlungscode (falls vorhanden 20 % Rabatt)',
      resetOk:'Ihr Passwort wurde aktualisiert. Sie können sich jetzt anmelden.',
      badLogin:'E-Mail oder Passwort ist falsch.',exists:'Diese E-Mail ist bereits registriert. Bitte melden Sie sich an.',
      badEmail:'Bitte geben Sie eine gültige E-Mail-Adresse ein.',shortPass:'Das Passwort muss mindestens 8 Zeichen sowie mind. 1 Buchstaben und 1 Zahl enthalten.',
      mismatch:'Passwörter stimmen nicht überein.',invalidLink:'Ungültiger oder fehlender Link zum Zurücksetzen.',
      genericErr:'Der Vorgang konnte nicht abgeschlossen werden. Bitte prüfen Sie Ihre Angaben.',
      code:'de',
      demoStartErr:'Der Beispiel-Shop konnte nicht geöffnet werden. Bitte versuchen Sie es gleich noch einmal.',
      demoBackBtn:'← Zurück zu meinem Arbeitsbereich',
      demoOpenBtn:'✦ Live-Demo öffnen (12 Monate)',
      timeoutErr:'Zeitüberschreitung der Anfrage. Bitte versuchen Sie es in wenigen Sekunden erneut.',
      legal:'Beim Fortfahren können Sie die <a href="legal.html#terms">Nutzungsbedingungen</a> und den <a href="legal.html#privacy">Datenschutzhinweis</a> lesen.'
    }
  };
  function safeGet(store,k){try{return store.getItem(k)||'';}catch{return '';}}
  function safeSet(store,k,v){try{store.setItem(k,v);}catch{}}
  function safeRemove(store,k){try{store.removeItem(k);}catch{}}
  const lang=()=>words[safeGet(localStorage,'ops-language')]||words.tr;

  const url=new URL(location.href);
  const hashParams=new URLSearchParams(url.hash.slice(1));
  const hashToken=hashParams.get('token');
  const isShopifyCallback=hashParams.get('shopify_connected')==='1';
  // A tab opened from Shopify brings a one-time code; web-handover.js has already taken it out of the address.
  const handover=window.OPS_HANDOVER||null;delete window.OPS_HANDOVER;
  const returnKey='ops_shopify_return';
  const requestedSection=((handover&&handover.section)||hashParams.get('section')||url.searchParams.get('section')||'').trim();
  const isEmbeddedShopify=(()=>{try{return hashParams.get('embedded')==='1'||url.searchParams.get('embedded')==='1'||window.top!==window;}catch{return true;}})();
  const embeddedShopDomain=(hashParams.get('shop')||url.searchParams.get('shop')||'').trim();
  window.opsIsEmbeddedShopify=isEmbeddedShopify;
  // Inside Shopify the store is known: account-connect.js hides the store address field on this class.
  document.documentElement.classList.toggle('ops-embedded-shopify',isEmbeddedShopify);
  window.opsEmbeddedShop=embeddedShopDomain;
  if(hashToken&&hashToken.length<8192){
    safeSet(sessionStorage,sessionKey,hashToken);
    safeSet(localStorage,localKey,hashToken);
  }
  const requestedAuth=url.searchParams.get('auth')||'';
  const incomingTeamToken=(url.searchParams.get('team_token')||'').trim();
  if(incomingTeamToken&&incomingTeamToken.length<8192){
    safeSet(sessionStorage,sessionKey,incomingTeamToken);
    safeSet(localStorage,localKey,incomingTeamToken);
    history.replaceState(null,'',url.pathname);
  }
  const incomingRef=(url.searchParams.get('ref')||'').trim().toUpperCase();
  if(incomingRef)safeSet(localStorage,'ops_pending_ref',incomingRef);
  let resetToken=url.searchParams.get('reset_token')||'';
  if(requestedAuth==='reset'&&resetToken){
    history.replaceState(null,'',url.pathname+'?auth=reset');
  }

  let token=hashToken||incomingTeamToken||safeGet(sessionStorage,sessionKey)||safeGet(localStorage,localKey)||'';
  if(token){safeSet(sessionStorage,sessionKey,token);safeSet(localStorage,localKey,token);}
  window.opsAuthToken=()=>token;
  let currentUser=null;
  let teamAccess=null;
  let activeTab=requestedAuth==='register'?'register':requestedAuth==='forgot'?'forgot':requestedAuth==='reset'?'reset':'login';
  let busy=false;
  let sessionCheckSeq=0;

  function loadSavedAccounts(){
    try{
      const arr=JSON.parse(localStorage.getItem(savedKey)||'[]');
      return Array.isArray(arr)?arr.filter(x=>x&&x.email&&x.token):[];
    }catch{return [];}
  }
  function persistSavedAccounts(arr){
    try{localStorage.setItem(savedKey,JSON.stringify(arr.slice(0,8)));}catch{}
  }
  function parseJwtClaims(tok){
    try{
      const part=(tok||'').split('.')[1];
      if(!part)return null;
      const b64=part.replace(/-/g,'+').replace(/_/g,'/');
      const json=decodeURIComponent(atob(b64).split('').map(c=>'%'+('00'+c.charCodeAt(0).toString(16)).slice(-2)).join(''));
      return JSON.parse(json);
    }catch{return null;}
  }
  function saveCurrentAccount(user,tok){
    if(!user||!user.email||!tok||String(user.email).endsWith('@ops-demo.local'))return;
    const storeDomain=Array.isArray(user.stores)&&user.stores.length?(user.stores.find(s=>s.status==='connected')?.domain||user.stores[0].domain||''):'';
    const nextEntry={
      email:user.email,
      name:user.name||user.email.split('@')[0],
      plan:user.plan||'free',
      is_admin:Boolean(user.is_admin),
      store:storeDomain,
      token:tok
    };
    const list=loadSavedAccounts().filter(x=>x.email!==user.email);
    list.unshift(nextEntry);
    persistSavedAccounts(list);
  }
  function removeSavedAccount(email){
    const list=loadSavedAccounts().filter(x=>x.email!==email);
    persistSavedAccounts(list);
    if(currentUser&&currentUser.email===email){
      if(list.length){switchToAccount(list[0].email);}
      else{signOut(true);}
    }else{
      renderWorkspaceControls();
    }
  }

  const style=document.createElement('style');
  style.textContent=`
    html.ops-auth-locked aside, html.ops-auth-locked main { display: none !important; }
    .ops-auth-gate { position: relative; min-height: 100vh; background: var(--ops-bg, #FAF7F2); color: var(--ops-ink, #191815); display: flex; flex-direction: column; padding: 24px 6%; font-family: var(--ops-font-sans, 'DM Sans', sans-serif); }
    .ops-auth-gate[hidden] { display: none !important; }
    .ops-auth-top { max-width: 1080px; width: 100%; margin: 0 auto 24px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .ops-auth-brand { display: flex; align-items: center; gap: 14px; }
    .ops-auth-wordmark { font-weight: 700; font-size: 22px; letter-spacing: -0.02em; color: var(--ops-ink, #191815); text-decoration: none; }
    .ops-auth-wordmark span { color: var(--ops-gold, #C9963A); }
    .ops-auth-back { color: var(--ops-muted, #716E66); text-decoration: none; font-size: 13.5px; font-weight: 600; padding: 6px 12px; border-radius: 999px; transition: background .16s ease, color .16s ease; }
    .ops-auth-back:hover { color: var(--ops-ink, #191815); background: var(--ops-surface-muted, #F5F1E8); }
    .ops-auth-shell { max-width: 1080px; width: 100%; margin: auto; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 440px); gap: 56px; align-items: center; }
    .ops-auth-badge { display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px; border-radius: 999px; background: var(--ops-gold-soft, #F5E9CF); color: var(--ops-gold, #C9963A); font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; margin-bottom: 16px; }
    .ops-auth-hero-h { font-family: var(--ops-font-serif, 'Instrument Serif', Georgia, serif); font-weight: 400; font-size: clamp(34px, 4vw, 48px); line-height: 1.06; letter-spacing: -.02em; margin: 0 0 14px; color: var(--ops-ink, #191815); }
    .ops-auth-hero-h em { color: var(--ops-gold, #C9963A); font-style: italic; font-weight: 400; }
    .ops-auth-hero-p { margin: 0 0 24px; color: var(--ops-muted, #716E66); font-size: 15px; line-height: 1.65; max-width: 46ch; }
    .ops-auth-feats { display: grid; gap: 12px; }
    .ops-auth-feat { display: flex; align-items: flex-start; gap: 14px; padding: 14px 16px; border-radius: var(--ops-radius, 14px); background: var(--ops-surface, #FFFFFF); border: 1px solid var(--ops-border, #E5E0D6); }
    .ops-auth-feat-ico { width: 34px; height: 34px; border-radius: 10px; background: #141310; color: #C9963A; display: flex; align-items: center; justify-content: center; flex: 0 0 34px; }
    .ops-auth-feat-ico svg { width: 17px; height: 17px; display: block; flex-shrink: 0; }
    .ops-auth-feat strong { display: block; font-size: 13.5px; color: var(--ops-ink, #191815); margin-bottom: 2px; }
    .ops-auth-feat div span { display: block; font-size: 12.5px; color: var(--ops-muted, #716E66); line-height: 1.45; }
    .ops-auth-card { width: 100%; max-width: 440px; margin: 0 auto; background: var(--ops-surface, #FFFFFF); border: 1px solid var(--ops-border, #E5E0D6); border-radius: var(--ops-radius-lg, 18px); padding: 32px; box-shadow: var(--ops-shadow, 0 8px 24px rgba(20,19,16,.05)); }
    .ops-auth-eyebrow { font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: var(--ops-gold, #C9963A); font-weight: 700; margin-bottom: 8px; }
    .ops-auth-card h1 { font-family: var(--ops-font-serif, 'Instrument Serif', Georgia, serif); font-weight: 400; margin: 0 0 8px; font-size: 30px; line-height: 1.15; color: var(--ops-ink, #191815); letter-spacing: -.015em; }
    .ops-auth-sub { margin: 0 0 20px; color: var(--ops-muted, #716E66); font-size: 14px; line-height: 1.5; }
    .ops-auth-session { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: var(--ops-gold-soft, #F5E9CF); border: 1px solid var(--ops-border, #E5E0D6); border-radius: 10px; padding: 12px 14px; margin-bottom: 18px; font-size: 13px; color: var(--ops-ink, #191815); }
    .ops-auth-session[hidden] { display: none !important; }
    .ops-auth-session-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ops-auth-session-actions button { border-radius: 8px; padding: 8px 12px; min-height: 40px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .ops-auth-cont { border: 0; background: #141310; color: #FFFFFF; }
    .ops-auth-switch { border: 1px solid var(--ops-border, #E5E0D6); background: var(--ops-surface, #FFFFFF); color: var(--ops-ink, #191815); }
    .ops-auth-tabs { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; background: var(--ops-surface-muted, #F5F1E8); padding: 4px; border-radius: 11px; margin-bottom: 18px; }
    .ops-auth-tabs[hidden] { display: none !important; }
    .ops-auth-tab { border: 0; background: transparent; color: var(--ops-muted, #716E66); padding: 10px 8px; min-height: 40px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; transition: background .16s ease, color .16s ease; }
    .ops-auth-tab.active { background: #141310; color: #FFFFFF; }
    .ops-auth-form { display: none; }
    .ops-auth-form.active { display: block; }
    .ops-auth-form label { display: block; margin: 12px 0 6px; font-size: 13px; font-weight: 600; color: var(--ops-ink, #191815); }
    .ops-auth-form input { width: 100%; border: 1px solid var(--ops-border, #E5E0D6); border-radius: 10px; padding: 11px 13px; min-height: 44px; font: inherit; background: var(--ops-surface, #FFFFFF); color: var(--ops-ink, #191815); transition: border-color .16s ease, box-shadow .16s ease; }
    .ops-auth-form input:focus { outline: 0; border-color: var(--ops-gold, #C9963A); box-shadow: 0 0 0 3px rgba(201, 150, 58, .18); }
    .ops-pass-wrap { position: relative; display: flex; align-items: center; }
    .ops-pass-wrap input { padding-right: 44px; }
    .ops-pass-toggle { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 38px; height: 38px; border: 0; border-radius: 8px; background: transparent; color: var(--ops-muted, #716E66); display: grid; place-items: center; cursor: pointer; }
    .ops-pass-toggle:hover { background: var(--ops-surface-muted, #F5F1E8); color: var(--ops-ink, #191815); }
    .ops-pass-toggle svg { width: 18px; height: 18px; display: block; }
    .ops-auth-inline { display: flex; justify-content: flex-end; margin-top: 8px; }
    .ops-auth-link { background: none; border: 0; padding: 4px 0; color: var(--ops-gold, #C9963A); font-size: 12.5px; font-weight: 600; text-decoration: none; cursor: pointer; }
    .ops-auth-link:hover { text-decoration: underline; }
    .ops-auth-submit { width: 100%; margin-top: 16px; min-height: 46px; border: 0; border-radius: 10px; padding: 12px 16px; background: var(--ops-gold, #C9963A); color: #141310; font-weight: 700; font-size: 14.5px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; transition: background .16s ease; }
    .ops-auth-submit:hover { background: var(--ops-gold-hover, #B88428); }
    .ops-auth-submit:disabled { opacity: .7; cursor: wait; }
    .ops-auth-submit.is-loading::before { content: ''; width: 15px; height: 15px; border-radius: 50%; border: 2px solid rgba(20, 19, 16, .25); border-top-color: #141310; animation: opsSpin .7s linear infinite; }
    .ops-auth-checking { display: none; align-items: center; justify-content: center; flex-direction: column; gap: 14px; padding: 36px 12px; text-align: center; color: var(--ops-muted, #716E66); font-size: 14px; font-weight: 600; }
    .ops-auth-checking-ring { width: 34px; height: 34px; border-radius: 50%; border: 3px solid var(--ops-border, #E5E0D6); border-top-color: var(--ops-gold, #C9963A); animation: opsSpin .75s linear infinite; }
    .ops-auth-card.is-checking .ops-auth-tabs,
    .ops-auth-card.is-checking .ops-auth-form,
    .ops-auth-card.is-checking .ops-auth-session,
    .ops-auth-card.is-checking .ops-auth-legal { display: none !important; }
    .ops-auth-card.is-checking .ops-auth-checking { display: flex; }
    .ops-auth-msg { min-height: 1.2em; margin: 12px 0 0; font-size: 13px; line-height: 1.45; }
    .ops-auth-msg.err { color: var(--ops-critical, #B83C36); }
    .ops-auth-msg.ok { color: var(--ops-positive, #287A46); }
    @keyframes opsSpin { to { transform: rotate(360deg); } }
    .ops-auth-legal { margin-top: 18px; font-size: 12px; color: var(--ops-muted, #716E66); line-height: 1.5; }
    .ops-auth-legal a { color: var(--ops-ink, #191815); text-decoration: underline; }
    .ops-acct-menu-wrap { position: relative; display: inline-flex; align-items: center; }
    .ops-acct-trigger { display: inline-flex; align-items: center; gap: 9px; height: 36px; padding: 3px 12px 3px 4px; border-radius: 999px; border: 1px solid var(--ops-border, #E5E0D6); background: var(--ops-surface, #FFFFFF); color: var(--ops-ink, #191815); font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .ops-acct-trigger:hover { border-color: var(--ops-gold, #C9963A); }
    .ops-acct-avatar { width: 28px; height: 28px; border-radius: 50%; background: var(--ops-gold-soft, #F5E9CF); color: var(--od-accent-text, #141310); font-weight: 700; font-size: 12px; display: grid; place-items: center; flex: 0 0 28px; }
    .ops-acct-trigger-label { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ops-acct-chev { font-size: 10px; color: var(--ops-muted, #716E66); margin-left: 2px; }
    .ops-acct-popover { position: absolute; right: 0; top: calc(100% + 8px); width: 280px; max-width: calc(100vw - 24px); overflow: hidden; background: var(--ops-surface, #FFFFFF); border: 1px solid var(--ops-border, #E5E0D6); border-radius: 14px; box-shadow: var(--ops-shadow-hover, 0 12px 32px rgba(20,19,16,.14)); padding: 10px; z-index: 200; }
    .ops-acct-popover[hidden] { display: none !important; }
    .ops-pop-head { padding: 6px 8px 10px; border-bottom: 1px solid var(--ops-border, #E5E0D6); }
    .ops-pop-name { font-weight: 700; font-size: 14px; color: var(--ops-ink, #191815); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ops-pop-mail { font-size: 12px; color: var(--ops-muted, #716E66); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
    .ops-pop-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; padding: 8px 0; border-bottom: 1px solid var(--ops-border, #E5E0D6); }
    .ops-pop-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0; border: 0; background: transparent; border-radius: 8px; padding: 8px 9px; font-size: 13px; font-weight: 500; color: var(--ops-ink, #191815); text-align: left; cursor: pointer; }
    .ops-pop-item:hover { background: var(--ops-surface-muted, #F5F1E8); }
    .ops-pop-item.active { background: var(--ops-gold-soft, #F5E9CF); font-weight: 700; }
    .ops-pop-item-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ops-pop-actions { display: grid; gap: 3px; padding-top: 8px; }
    .ops-pop-btn { display: block; width: 100%; border: 0; background: transparent; border-radius: 8px; padding: 8px 9px; font-size: 13px; font-weight: 600; color: var(--ops-ink, #191815); text-align: left; text-decoration: none; cursor: pointer; }
    .ops-pop-btn:hover { background: var(--ops-surface-muted, #F5F1E8); }
    .ops-pop-btn.admin { color: var(--ops-gold, #C9963A); }
    .ops-pop-btn.danger { color: var(--ops-critical, #B83C36); }
    .ops-top-admin-btn { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border-radius: 999px; background: #141310; color: #C9963A; border: 1px solid #C9963A; font-size: 12.5px; font-weight: 700; text-decoration: none; white-space: nowrap; }
    @media(max-width: 900px) { .ops-auth-shell { grid-template-columns: 1fr; gap: 24px; } .ops-auth-card { order: -1; } .ops-auth-showcase { display: none; } }
    @media(max-width: 700px) { .ops-acct-trigger-label { max-width: 85px; } .ops-top-admin-btn { padding: 0 10px; font-size: 11.5px; } .ops-auth-gate { padding: 16px 14px 36px; } .ops-auth-card { padding: 22px 18px; border-radius: 16px; } }
  `;
  document.head.append(style);

  const gate=document.createElement('section');
  gate.id='ops-auth-gate';
  gate.className='ops-auth-gate';
  gate.innerHTML=`
    <div class="ops-auth-top">
      <div class="ops-auth-brand">
        <a href="index.html" class="ops-auth-wordmark" aria-label="OPS Intelligence">OPS<span>.</span></a>
        <a class="ops-auth-back" href="index.html" data-auth-t="back"></a>
      </div>
      <select data-language aria-label="Language / Dil / Sprache" style="width:auto;min-height:38px;border:1px solid var(--ops-border,#E5E0D6);background:var(--ops-surface,#fff);border-radius:8px;padding:6px 10px;color:var(--ops-ink,#191815)">
        <option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option>
      </select>
    </div>
    <div class="ops-auth-shell">
      <div class="ops-auth-showcase">
        <div class="ops-auth-badge"><span data-auth-t="heroBadge"></span></div>
        <h2 class="ops-auth-hero-h"><span data-auth-t="heroTitle"></span><br><em data-auth-t="heroTitleEm"></em></h2>
        <p class="ops-auth-hero-p" data-auth-t="heroSub"></p>
        <div class="ops-auth-feats">
          <div class="ops-auth-feat"><div class="ops-auth-feat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg></div><div><strong data-auth-t="feat1Title"></strong><span data-auth-t="feat1Desc"></span></div></div>
          <div class="ops-auth-feat"><div class="ops-auth-feat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.2L19 10l-5.1 1.8L12 17l-1.9-5.2L5 10l5.1-1.8L12 3z"/></svg></div><div><strong data-auth-t="feat2Title"></strong><span data-auth-t="feat2Desc"></span></div></div>
          <div class="ops-auth-feat"><div class="ops-auth-feat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 12l10 5 10-5"/><path d="M2 17l10 5 10-5"/></svg></div><div><strong data-auth-t="feat3Title"></strong><span data-auth-t="feat3Desc"></span></div></div>
        </div>
      </div>
      <div class="ops-auth-card">
        <div class="ops-auth-eyebrow" data-auth-t="eyebrow"></div>
        <h1 data-auth-heading></h1>
        <p class="ops-auth-sub" data-auth-sub></p>
        <div class="ops-auth-session" id="ops-auth-session" hidden>
          <div class="ops-auth-session-text"></div>
          <div class="ops-auth-session-actions">
            <button type="button" class="ops-auth-cont" id="ops-auth-cont" data-auth-t="continueBtn"></button>
            <button type="button" class="ops-auth-switch" id="ops-auth-switch" data-auth-t="switchBtn"></button>
          </div>
        </div>
        <div class="ops-auth-tabs" id="ops-auth-tabs">
          <button type="button" class="ops-auth-tab" data-auth-tab="login" data-auth-t="login"></button>
          <button type="button" class="ops-auth-tab" data-auth-tab="register" data-auth-t="register"></button>
        </div>
        <div class="ops-auth-checking" id="ops-auth-checking">
          <div class="ops-auth-checking-ring" aria-hidden="true"></div>
          <span data-auth-t="checking"></span>
        </div>
        <form class="ops-auth-form" id="ops-form-login">
          <label><span data-auth-t="email"></span><input type="email" name="email" autocomplete="email" required maxlength="254"></label>
          <label><span data-auth-t="password"></span><div class="ops-pass-wrap"><input type="password" name="password" autocomplete="current-password" required minlength="6" maxlength="72"><button type="button" class="ops-pass-toggle" aria-pressed="false"></button></div></label>
          <div class="ops-auth-inline"><button type="button" class="ops-auth-link" id="ops-forgot-inline" data-auth-t="forgotLink"></button></div>
          <p class="ops-auth-msg" id="ops-msg-login" role="alert"></p>
          <button type="submit" class="ops-auth-submit" data-auth-t="loginBtn"></button>
        </form>
        <form class="ops-auth-form" id="ops-form-register">
          <label><span data-auth-t="name"></span><input type="text" name="name" autocomplete="name" required maxlength="100"></label>
          <label><span data-auth-t="email"></span><input type="email" name="email" autocomplete="email" required maxlength="254"></label>
          <label><span data-auth-t="password"></span><div class="ops-pass-wrap"><input type="password" name="password" autocomplete="new-password" required minlength="8" maxlength="72"><button type="button" class="ops-pass-toggle" aria-pressed="false"></button></div></label>
          <label><span data-auth-t="refLabel"></span><input type="text" name="referral_code" maxlength="32" placeholder="OPS-XXXXXX" value=""></label>
          <p class="ops-auth-msg" id="ops-msg-register" role="alert"></p>
          <button type="submit" class="ops-auth-submit" data-auth-t="registerBtn"></button>
        </form>
        <form class="ops-auth-form" id="ops-form-forgot">
          <label><span data-auth-t="email"></span><input type="email" name="email" autocomplete="email" required maxlength="254"></label>
          <p class="ops-auth-msg" id="ops-msg-forgot" role="status"></p>
          <button type="submit" class="ops-auth-submit" data-auth-t="forgotBtn"></button>
          <div class="ops-auth-inline" style="justify-content:center;margin-top:12px"><button type="button" class="ops-auth-link" id="ops-forgot-back" data-auth-t="backToLogin"></button></div>
        </form>
        <form class="ops-auth-form" id="ops-form-reset">
          <label><span data-auth-t="newPass"></span><div class="ops-pass-wrap"><input type="password" name="new_password" autocomplete="new-password" required minlength="8" maxlength="72"><button type="button" class="ops-pass-toggle" aria-pressed="false"></button></div></label>
          <label><span data-auth-t="confirmPass"></span><div class="ops-pass-wrap"><input type="password" name="confirm_password" autocomplete="new-password" required minlength="8" maxlength="72"><button type="button" class="ops-pass-toggle" aria-pressed="false"></button></div></label>
          <p class="ops-auth-msg" id="ops-msg-reset" role="status"></p>
          <button type="submit" class="ops-auth-submit" data-auth-t="resetBtn"></button>
          <div class="ops-auth-inline" style="justify-content:center;margin-top:12px"><button type="button" class="ops-auth-link" id="ops-back-login" data-auth-t="backToLogin"></button></div>
        </form>
        <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--ops-border,#E5E0D6);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <span style="font-size:12px;color:var(--ops-muted,#716E66)">12 aylık sentetik mağaza ile keşfet:</span>
          <button type="button" class="ops-auth-link" id="ops-auth-demo-btn" style="font-weight:700;color:var(--ops-gold,#C9963A)">Canlı Demoyu Keşfet →</button>
        </div>
        <p class="ops-auth-legal" id="ops-auth-legal"></p>
      </div>
    </div>
  `;
  document.body.prepend(gate);

  let topWrap=null,sideAcctBox=null,popoverOpen=false;
  function openAddAccountModal(){
    sessionCheckSeq++;
    popoverOpen=false;
    const banner=document.getElementById('ops-auth-session');
    if(banner&&currentUser){banner.hidden=false;}
    setTab('login');
    lockDashboard();
  }

  async function switchToAccount(email){
    sessionCheckSeq++;
    popoverOpen=false;
    safeRemove(localStorage,'ops_qn_draft_v1');
    try{navigator.serviceWorker&&navigator.serviceWorker.controller&&navigator.serviceWorker.controller.postMessage('CLEAR_USER_CACHE');}catch{}
    const saved=loadSavedAccounts().find(x=>x.email===email);
    if(!saved)return;
    token=saved.token;
    safeSet(sessionStorage,sessionKey,token);
    safeSet(localStorage,localKey,token);
    await verifySession(false);
  }

  function renderWorkspaceControls(){
    const w=lang();
    const accounts=loadSavedAccounts();
    const isAdmin=Boolean(currentUser&&currentUser.is_admin===true); // decided by the server
    const topRight=document.querySelector('header.top .topright');
    if(topRight){
      // The "sample workspace" tag was shown to every signed-in store owner; it belongs to the demo only.
      const sampleTag=topRight.querySelector(':scope > .demo');
      if(sampleTag)sampleTag.style.display=String(currentUser&&currentUser.email||'').endsWith('@ops-demo.local')?'':'none';
      if(!topWrap){
        topWrap=document.createElement('div');
        topWrap.className='ops-acct-menu-wrap';
        topRight.append(topWrap);
        document.addEventListener('click',e=>{
          if(popoverOpen&&topWrap&&!topWrap.contains(e.target)){
            popoverOpen=false;
            const pop=topWrap.querySelector('.ops-acct-popover');
            if(pop)pop.hidden=true;
          }
        });
      }
      topWrap.replaceChildren();

      const activeSaved=currentUser?accounts.find(x=>x.email===currentUser.email):null;
      const cleanActiveStore=(activeSaved&&activeSaved.store)?activeSaved.store.replace(/\.myshopify\.com$/,''):'';
      const triggerLabel=cleanActiveStore||(currentUser&&(currentUser.name||currentUser.email))||'Hesap';
      const initial=((currentUser&&(currentUser.name||currentUser.email))||'O').trim()[0].toUpperCase();

      const trigger=document.createElement('button');
      trigger.type='button';
      trigger.className='ops-acct-trigger';
      trigger.setAttribute('aria-expanded',String(popoverOpen));
      trigger.innerHTML=`<span class="ops-acct-avatar">${escHtml(initial)}</span><span class="ops-acct-trigger-label">${escHtml(triggerLabel)}</span><span class="ops-acct-chev">▾</span>`;

      const pop=document.createElement('div');
      pop.className='ops-acct-popover';
      pop.hidden=!popoverOpen;

      if(currentUser){
        const head=document.createElement('div');
        head.className='ops-pop-head';
        head.innerHTML=`<div class="ops-pop-name">${escHtml(currentUser.name||currentUser.email||'')}</div><div class="ops-pop-mail">${escHtml(currentUser.email||'')}</div>`;
        pop.append(head);
      }

      if(accounts.length){
        const list=document.createElement('div');
        list.className='ops-pop-list';
        for(const acc of accounts){
          const isAct=Boolean(currentUser&&currentUser.email===acc.email);
          const item=document.createElement('button');
          item.type='button';
          item.className='ops-pop-item'+(isAct?' active':'');
          const cStore=acc.store?acc.store.replace(/\.myshopify\.com$/,''):'';
          const cleanName=(acc.name&&acc.name!==acc.store)?acc.name:'';
          const lbl=(cStore&&cleanName)?`${cleanName} (${cStore})`:(cStore||cleanName||acc.email);
          item.title=lbl;
          item.innerHTML=`<span class="ops-pop-item-text">${escHtml(lbl)}</span><span>${isAct?'✓':''}</span>`;
          item.onclick=()=>switchToAccount(acc.email);
          list.append(item);
        }
        pop.append(list);
      }

      const acts=document.createElement('div');
      acts.className='ops-pop-actions';

      const addBtn=document.createElement('button');
      addBtn.type='button';
      addBtn.className='ops-pop-btn';
      addBtn.textContent=w.addAccountBtn;
      addBtn.onclick=openAddAccountModal;
      acts.append(addBtn);

      const inDemo=Boolean(currentUser&&String(currentUser.email||'').endsWith('@ops-demo.local'));
      const demoActBtn=document.createElement('button');
      demoActBtn.type='button';
      demoActBtn.className='ops-pop-btn';
      demoActBtn.textContent=inDemo?w.demoBackBtn:w.demoOpenBtn;
      demoActBtn.onclick=()=>{popoverOpen=false;if(inDemo)exitDemoMode();else enterDemoMode();};
      acts.append(demoActBtn);

      if(isAdmin){
        const adm=document.createElement('a');
        adm.href='admin.html';
        adm.className='ops-pop-btn admin';
        adm.textContent=w.adminLink;
        acts.append(adm);
      }

      const outBtn=document.createElement('button');
      outBtn.type='button';
      outBtn.className='ops-pop-btn danger';
      outBtn.textContent=w.logoutBtn;
      outBtn.onclick=()=>{popoverOpen=false;signOut(true);};
      acts.append(outBtn);

      pop.append(acts);
      trigger.onclick=e=>{
        e.stopPropagation();
        popoverOpen=!popoverOpen;
        pop.hidden=!popoverOpen;
        trigger.setAttribute('aria-expanded',String(popoverOpen));
      };
      if(isAdmin){
        const topAdm=document.createElement('a');
        topAdm.href='admin.html';
        topAdm.className='ops-top-admin-btn';
        topAdm.innerHTML=`<svg viewBox="0 0 24 24" style="width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2;vertical-align:-2px;margin-right:5px"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>${escHtml(w.adminLink)}`;
        topWrap.append(topAdm);
      }
      if(teamAccess&&teamAccess.is_team_member){
        const ro=document.createElement('span');
        ro.style.cssText='background:#fef7e2;color:#9c7417;border:1px solid #e7d6b6;padding:6px 10px;border-radius:99px;font-size:11.5px;font-weight:700';
        const isEd=teamAccess.access_mode==='editor';
        ro.textContent=isEd?'🛠️ Çalışan Yetkili':`👁️ Salt-Okunur (${teamAccess.role||'Ekip'})`;
        topWrap.append(ro);
      }
      topWrap.append(trigger,pop);
    }

    const sideNav=document.querySelector('aside nav.nav');
    if(sideNav){
      if(teamAccess&&teamAccess.is_team_member){
        const perms=Array.isArray(teamAccess.permissions)?teamAccess.permissions:[];
        const pagePermMap={overview:'overview',finance:'overview','sku-profit':'profit',ads:'ads',tax:'tax',customers:'customers',insights:'profit',connections:'connections',reports:'reports'};
        sideNav.querySelectorAll('button[data-page]').forEach(btn=>{
          const pg=btn.dataset.page||'';
          const reqPerm=pagePermMap[pg];
          btn.style.display=(!reqPerm||perms.includes(reqPerm))?'':'none';
        });
      }
      const oldAdm=sideNav.querySelector('.ops-nav-admin');
      if(oldAdm)oldAdm.remove();
      if(isAdmin){
        const navAdm=document.createElement('a');
        navAdm.href='admin.html';
        navAdm.className='ops-nav-admin';
        navAdm.innerHTML=`<i><svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></i> <span>${escHtml(w.adminLink)}</span>`;
        sideNav.append(navAdm);
      }
    }

    const sideBottom=document.querySelector('aside .side-bottom');
    const aside=document.querySelector('aside');
    if(isEmbeddedShopify&&aside){
      const homeLink=aside.querySelector('a[href="index.html"]');
      const shopParam=embeddedShopDomain||(currentUser&&Array.isArray(currentUser.stores)&&currentUser.stores.find(s=>s.platform==='shopify')?.domain)||'';
      if(homeLink&&shopParam){
        homeLink.href=`https://ops-intelligence-production.up.railway.app/shopify/app?shop=${encodeURIComponent(shopParam)}`;
        homeLink.textContent='← Shopify Admin Özeti';
      }else if(homeLink){
        homeLink.style.display='none';
      }
    }
    if(aside&&sideBottom){
      if(!sideAcctBox){
        sideAcctBox=document.createElement('div');
        sideAcctBox.className='ops-side-actions';
        aside.insertBefore(sideAcctBox,sideBottom);
      }
      sideAcctBox.replaceChildren();
      const outSide=document.createElement('button');
      outSide.type='button';
      outSide.className='ops-side-logout';
      outSide.textContent=w.logoutBtn;
      outSide.onclick=()=>signOut(true);
      sideAcctBox.append(outSide);
    }
  }

  const EYE_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_CLOSED = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  function syncPassToggles() {
    const w = lang();
    gate.querySelectorAll('.ops-pass-wrap').forEach((wrap) => {
      const inp = wrap.querySelector('input');
      const tog = wrap.querySelector('.ops-pass-toggle');
      if (!inp || !tog) return;
      const shown = inp.type === 'text';
      tog.innerHTML = shown ? EYE_CLOSED : EYE_OPEN;
      const lbl = shown ? w.hidePass : w.showPass;
      tog.setAttribute('aria-label', lbl);
      tog.title = lbl;
      tog.setAttribute('aria-pressed', String(shown));
      if (!tog._bound) {
        tog._bound = true;
        tog.onclick = () => {
          inp.type = inp.type === 'password' ? 'text' : 'password';
          syncPassToggles();
          inp.focus();
        };
      }
    });
  }

  function renderText(){
    const w=lang();
    gate.querySelectorAll('[data-auth-t]').forEach(el=>{
      if(busy&&el.classList.contains('ops-auth-submit'))return;
      el.textContent=w[el.dataset.authT]||'';
    });
    gate.querySelector('[data-auth-heading]').textContent=activeTab==='reset'?w.resetTitle:(activeTab==='forgot'?w.forgotTitle:w.title);
    gate.querySelector('[data-auth-sub]').textContent=activeTab==='reset'?w.resetSub:(activeTab==='forgot'?w.forgotSub:w.sub);
    gate.querySelector('#ops-auth-legal').innerHTML=w.legal;
    const sel=gate.querySelector('[data-language]');
    if(sel)sel.value=safeGet(localStorage,'ops-language')||'tr';
    if(currentUser){
      gate.querySelector('.ops-auth-session-text').innerHTML=`${w.signedAs} <strong>${escHtml(currentUser.email||'')}</strong>`;
    }
    syncPassToggles();
    renderWorkspaceControls();
  }

  function escHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

  function setMsg(id,text,isOk){
    const el=document.getElementById(id);
    if(!el)return;
    el.textContent=text||'';
    el.className='ops-auth-msg';
    if(text){
      void el.offsetWidth;
      el.className='ops-auth-msg '+(isOk?'ok':'err');
    }
  }

  function setTab(tab){
    activeTab=tab;
    if(tab==='register'){
      try{
        const sid=sessionStorage.getItem('ops_funnel_sid')||('s-'+Math.random().toString(16).slice(2,10));
        sessionStorage.setItem('ops_funnel_sid',sid);
        fetch(apiBase()+'/telemetry/funnel',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({event:'auth_register_view',session_id:sid})}).catch(()=>{});
      }catch{}
    }
    const tabsWrap=document.getElementById('ops-auth-tabs');
    if(tabsWrap)tabsWrap.hidden=(tab==='reset'||tab==='forgot');
    gate.querySelectorAll('[data-auth-tab]').forEach(b=>b.classList.toggle('active',b.dataset.authTab===tab));
    ['login','register','forgot','reset'].forEach(t=>{
      const f=document.getElementById('ops-form-'+t);
      if(f)f.classList.toggle('active',t===tab);
    });
    gate.querySelectorAll('.ops-pass-wrap input').forEach(i=>{i.type='password';});
    ['ops-msg-login','ops-msg-register','ops-msg-forgot','ops-msg-reset'].forEach(id=>setMsg(id,''));
    if(tab==='reset'&&!resetToken)setMsg('ops-msg-reset',lang().invalidLink,false);
    renderText();
    const card=gate.querySelector('.ops-auth-card');
    if(card&&!card.classList.contains('is-checking')){
      const firstInp=gate.querySelector(`#ops-form-${tab} input`);
      if(firstInp&&document.activeElement!==firstInp&&window.innerWidth>700){
        setTimeout(()=>{try{firstInp.focus({preventScroll:true});}catch{}},40);
      }
    }
  }

  function unlockDashboard(user){
    currentUser=user||currentUser;
    const card=gate.querySelector('.ops-auth-card');
    if(card)card.classList.remove('is-checking');
    saveCurrentAccount(currentUser,token);
    if(typeof window.opsSetAccountStorageKey==='function'&&currentUser&&currentUser.email){
      window.opsSetAccountStorageKey('ops-items:'+currentUser.email);
    }
    const avatar=document.querySelector('header.top .avatar');
    if(avatar&&currentUser){
      avatar.textContent=((currentUser.name||currentUser.email||'O').trim()[0]||'O').toUpperCase();
    }
    renderWorkspaceControls();
    document.documentElement.classList.remove('ops-auth-locked');
    gate.hidden=true;
    gate.classList.remove('is-closing');
    if(requestedSection){
      const jump=()=>{
        // The old menu buttons are still in the page but no longer lead anywhere: the workspace's own way comes first.
        if(window.OPS_EXP2&&typeof window.go==='function'){window.go(requestedSection);return true;}
        const navTarget=document.querySelector(`aside .nav button[data-page="${requestedSection}"]`);
        if(navTarget){navTarget.click();return true;}
        if(typeof window.go==='function'&&document.getElementById(requestedSection)){window.go(requestedSection);return true;}
        return false;
      };
      // A quick sign-in can be ready before the workspace has drawn itself; jumping then would be forgotten a moment later.
      if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>{if(!jump())setTimeout(jump,120);},0),{once:true});
      else if(!jump())setTimeout(jump,120);
    }else if(isShopifyCallback&&typeof window.go==='function'){window.go('connections');}
    window.OPS_AUTH_EMAIL=(currentUser&&currentUser.email)||'';
    document.dispatchEvent(new CustomEvent('ops-auth-changed',{detail:{token,user:currentUser}}));
    if(token&&(!currentUser||typeof currentUser.is_admin!=='boolean')){
      fetch(api+'/auth/me',{headers:{Authorization:'Bearer '+token},cache:'no-store'})
        .then(r=>r.ok?r.json():null)
        .then(d=>{
          if(d&&d.user){
            currentUser=d.user;
            saveCurrentAccount(currentUser,token);
            renderWorkspaceControls();
          }
        })
        .catch(()=>{});
    }
  }

  function lockDashboard(){
    const card=gate.querySelector('.ops-auth-card');
    if(card)card.classList.remove('is-checking');
    gate.classList.remove('is-closing');
    document.documentElement.classList.add('ops-auth-locked');
    gate.hidden=false;
    renderText();
  }

  function signOut(clearAllToken){
    sessionCheckSeq++;
    safeRemove(sessionStorage,returnKey);
    if(clearAllToken&&currentUser&&currentUser.email){
      persistSavedAccounts(loadSavedAccounts().filter(x=>x.email!==currentUser.email));
    }
    token='';currentUser=null;
    window.OPS_AUTH_EMAIL='';
    safeRemove(sessionStorage,sessionKey);
    safeRemove(localStorage,localKey);
    safeRemove(localStorage,realBackupKey);
    safeRemove(localStorage,'ops_qn_draft_v1');
    try{navigator.serviceWorker&&navigator.serviceWorker.controller&&navigator.serviceWorker.controller.postMessage('CLEAR_USER_CACHE');}catch{}
    document.getElementById('ops-auth-session').hidden=true;
    setTab('login');
    lockDashboard();
    document.dispatchEvent(new CustomEvent('ops-auth-changed',{detail:{token:'',user:null}}));
  }

  async function enterDemoMode(){
    sessionCheckSeq++;
    if(token&&currentUser&&currentUser.email&&!String(currentUser.email).endsWith('@ops-demo.local')){
      safeSet(localStorage,realBackupKey,JSON.stringify({token,user:currentUser}));
    }
    const savedDemo=safeGet(localStorage,demoTokenKey);
    let message='';
    try{
      // The saved demo token resumes the same sample store; without one the server starts a new one.
      const headers={'Content-Type':'application/json','Accept-Language':lang().code};
      if(savedDemo)headers.Authorization='Bearer '+savedDemo;
      let r=await fetch(api+'/demo/session',{method:'POST',headers});
      if(r.status===401&&savedDemo){
        safeRemove(localStorage,demoTokenKey);
        delete headers.Authorization;
        r=await fetch(api+'/demo/session',{method:'POST',headers});
      }
      const d=await r.json().catch(()=>({}));
      if(r.ok&&d&&d.token){
        token=d.token;
        safeSet(sessionStorage,sessionKey,token);
        safeSet(localStorage,localKey,token);
        safeSet(localStorage,demoTokenKey,token);
        if(url.searchParams.get('demo')==='1'){history.replaceState(null,'',url.pathname);}
        unlockDashboard({...d.user,is_demo:true});
        return true;
      }
      message=typeof d.detail==='string'?d.detail:'';
    }catch{}
    showDemoError(message||lang().demoStartErr);
    return false;
  }

  function showDemoError(text){
    const old=document.getElementById('ops-demo-error');
    if(old)old.remove();
    const box=document.createElement('div');
    box.id='ops-demo-error';
    box.setAttribute('role','alert');
    box.textContent=text;
    box.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100000;max-width:min(92vw,440px);padding:12px 18px;border-radius:14px;background:#2c2a25;color:#fffdf8;font:500 14px/1.45 system-ui,sans-serif;box-shadow:0 12px 32px rgba(44,42,37,.22)';
    document.body.append(box);
    setTimeout(()=>box.remove(),8000);
  }

  async function exitDemoMode(){
    sessionCheckSeq++;
    safeRemove(localStorage,'ops_qn_draft_v1');
    try{
      const raw=safeGet(localStorage,realBackupKey);
      if(raw){
        const parsed=JSON.parse(raw);
        safeRemove(localStorage,realBackupKey);
        if(parsed&&parsed.token){
          token=parsed.token;
          safeSet(sessionStorage,sessionKey,token);
          safeSet(localStorage,localKey,token);
          await verifySession(false);
          return;
        }
      }
    }catch{}
    signOut(false);
  }

  async function resetDemoMode(){
    if(!token||!String(currentUser&&currentUser.email||'').endsWith('@ops-demo.local'))return false;
    try{
      const r=await fetch(api+'/demo/reset',{method:'POST',headers:{Authorization:'Bearer '+token}});
      if(r.ok){
        safeRemove(localStorage,'ops_qn_draft_v1');
        window.OPS_AUTH_EMAIL=(currentUser&&currentUser.email)||'';
    document.dispatchEvent(new CustomEvent('ops-auth-changed',{detail:{token,user:currentUser}}));
        return true;
      }
    }catch{}
    return false;
  }

  window.opsEnterDemo=enterDemoMode;
  window.opsExitDemo=exitDemoMode;
  window.opsResetDemo=resetDemoMode;

  async function apiPost(path,body){
    const ctrl=typeof AbortController!=='undefined'?new AbortController():null;
    const timer=ctrl?setTimeout(()=>ctrl.abort(),15000):null;
    let res;
    try{
      res=await fetch(api+path,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(body),
        signal:ctrl?ctrl.signal:undefined
      });
    }catch(err){
      if(err&&err.name==='AbortError')throw Error(lang().timeoutErr||lang().genericErr);
      throw err;
    }finally{
      if(timer)clearTimeout(timer);
    }
    const data=await res.json().catch(()=>({}));
    if(!res.ok){
      const detail=typeof data.detail==='string'?data.detail:'';
      const w=lang();
      if(detail.includes('Incorrect email or password'))throw Error(w.badLogin);
      if(detail.includes('already registered'))throw Error(w.exists);
      throw Error(detail||w.genericErr);
    }
    return data;
  }

  // An open page whose session has ended used to keep asking every minute and stay on "could not load".
  // The server is asked once more before anyone is signed out; a dropped connection signs nobody out.
  window.opsSessionRefused=async asked=>{
    if(isEmbeddedShopify||!asked||asked!==token)return;
    let status=0;
    try{status=(await fetch(api+'/auth/me',{headers:{Authorization:'Bearer '+asked},cache:'no-store'})).status;}catch{}
    if(status!==401||asked!==token)return;
    sessionCheckSeq++;
    token='';currentUser=null;window.OPS_AUTH_EMAIL='';
    safeRemove(sessionStorage,sessionKey);safeRemove(localStorage,localKey);
    document.getElementById('ops-auth-session').hidden=true;
    setTab('login');
    lockDashboard();
    document.dispatchEvent(new CustomEvent('ops-auth-changed',{detail:{token:'',user:null}}));
  };

  async function verifySession(showBannerOnly){
    const reqSeq=++sessionCheckSeq;
    const reqToken=token;
    if(!reqToken){lockDashboard();return;}
    const claims=parseJwtClaims(reqToken);
    if(claims&&claims.exp&&(claims.exp*1000<=Date.now())){
      token='';safeRemove(sessionStorage,sessionKey);safeRemove(localStorage,localKey);
      document.getElementById('ops-auth-session').hidden=true;
      lockDashboard();
      return;
    }
    const notExpired=Boolean(claims&&claims.sub&&(!claims.exp||(claims.exp*1000>Date.now()+10000)));
    const cached=notExpired?loadSavedAccounts().find(x=>x.email&&x.email.toLowerCase()===String(claims.sub).toLowerCase()):null;
    if(!showBannerOnly&&cached){
      unlockDashboard({email:cached.email,name:cached.name,plan:cached.plan||'free',is_admin:Boolean(cached.is_admin)});
      fetch(api+'/auth/me',{headers:{Authorization:'Bearer '+reqToken},cache:'no-store'})
        .then(r=>r.json().then(d=>({ok:r.ok,status:r.status,d})).catch(()=>({ok:r.ok,status:r.status,d:{}})))
        .then(({ok,status,d})=>{
          if(reqSeq!==sessionCheckSeq||token!==reqToken)return;
          if(!ok||!d.user){
            if([401,403,404].includes(status)){
              token='';safeRemove(sessionStorage,sessionKey);safeRemove(localStorage,localKey);
              document.getElementById('ops-auth-session').hidden=true;
              lockDashboard();
            }
            return;
          }
          currentUser=d.user;
          teamAccess=d.team_access||null;
          window.opsTeamAccess=teamAccess;
          window.opsTeamReadOnly=Boolean(teamAccess&&teamAccess.is_team_member&&teamAccess.access_mode!=='editor');
          if(!(teamAccess&&teamAccess.is_team_member))saveCurrentAccount(currentUser,token);
          renderWorkspaceControls();
          if(teamAccess&&teamAccess.is_team_member&&typeof window.go==='function'){
            const p0=(teamAccess.permissions||[])[0]||'overview';
            const dest=p0==='profit'?'sku-profit':p0;
            setTimeout(()=>window.go(dest),80);
          }
        })
        .catch(()=>{});
      return;
    }
    if(showBannerOnly&&cached){
      currentUser={email:cached.email,name:cached.name,plan:cached.plan||'free',is_admin:Boolean(cached.is_admin)};
      document.getElementById('ops-auth-session').hidden=false;
      lockDashboard();
      return;
    }
    try{
      const res=await fetch(api+'/auth/me',{headers:{Authorization:'Bearer '+reqToken},cache:'no-store'});
      if(reqSeq!==sessionCheckSeq||token!==reqToken)return;
      const data=await res.json().catch(()=>({}));
      if(reqSeq!==sessionCheckSeq||token!==reqToken)return;
      if(!res.ok||!data.user){
        if([401,403,404].includes(res.status)){
          token='';safeRemove(sessionStorage,sessionKey);safeRemove(localStorage,localKey);
        }
        document.getElementById('ops-auth-session').hidden=true;
        lockDashboard();
        return;
      }
      currentUser=data.user;
      teamAccess=data.team_access||null;
      window.opsTeamAccess=teamAccess;
      window.opsTeamReadOnly=Boolean(teamAccess&&teamAccess.is_team_member&&teamAccess.access_mode!=='editor');
      if(!(teamAccess&&teamAccess.is_team_member))saveCurrentAccount(currentUser,token);
      if(showBannerOnly){
        document.getElementById('ops-auth-session').hidden=false;
        lockDashboard();
      }else{
        unlockDashboard(currentUser);
        if(teamAccess&&teamAccess.is_team_member&&typeof window.go==='function'){
          const p0=(teamAccess.permissions||[])[0]||'overview';
          const dest=p0==='profit'?'sku-profit':p0;
          setTimeout(()=>window.go(dest),120);
        }
      }
    }catch{
      if(reqSeq!==sessionCheckSeq||token!==reqToken)return;
      if(!cached)lockDashboard();
    }
  }

  gate.querySelectorAll('[data-auth-tab]').forEach(btn=>btn.onclick=()=>setTab(btn.dataset.authTab));
  document.getElementById('ops-forgot-inline').onclick=()=>setTab('forgot');
  const forgotBackBtn=document.getElementById('ops-forgot-back');
  if(forgotBackBtn)forgotBackBtn.onclick=()=>setTab('login');
  document.getElementById('ops-back-login').onclick=()=>{
    history.replaceState(null,'',url.pathname+'?auth=login');
    setTab('login');
  };
  document.getElementById('ops-auth-cont').onclick=()=>{
    sessionCheckSeq++;
    if(requestedAuth)history.replaceState(null,'',url.pathname);
    unlockDashboard(currentUser);
  };
  document.getElementById('ops-auth-switch').onclick=()=>signOut(false);

  // Auto-submit login automatically when Touch ID / Safari Password Manager autofills both fields without manual typing
  const loginFormEl=document.getElementById('ops-form-login');
  const loginEmailInp=loginFormEl?.querySelector('input[name="email"]');
  const loginPassInp=loginFormEl?.querySelector('input[name="password"]');
  let lastPwKeyAt=0,autofillTimer=null,lastAutofillTried='';
  if(loginPassInp&&loginEmailInp){
    loginPassInp.addEventListener('keydown',ev=>{
      if(ev.key&&ev.key.length===1||ev.key==='Backspace'||ev.key==='Delete'||ev.key==='v'||ev.key==='V'){
        lastPwKeyAt=Date.now();
      }
    });
    const maybeAutoSubmitAutofill=ev=>{
      if(busy||activeTab!=='login'||!document.documentElement.classList.contains('ops-auth-locked'))return;
      const it=ev&&ev.inputType?String(ev.inputType):'';
      if(it==='insertText'||it==='insertFromPaste'||it.startsWith('delete'))return;
      if(Date.now()-lastPwKeyAt<220)return;
      const em=loginEmailInp.value.trim(),pw=loginPassInp.value;
      if(!em.includes('@')||pw.length<6)return;
      const sig=em+'::'+pw.length;
      if(lastAutofillTried===sig)return;
      clearTimeout(autofillTimer);
      autofillTimer=setTimeout(()=>{
        if(busy||activeTab!=='login'||!document.documentElement.classList.contains('ops-auth-locked'))return;
        const em2=loginEmailInp.value.trim(),pw2=loginPassInp.value;
        if(em2.includes('@')&&pw2.length>=6&&Date.now()-lastPwKeyAt>220){
          lastAutofillTried=em2+'::'+pw2.length;
          if(typeof loginFormEl.requestSubmit==='function')loginFormEl.requestSubmit();
          else loginFormEl.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
        }
      },140);
    };
    loginPassInp.addEventListener('input',maybeAutoSubmitAutofill);
    loginEmailInp.addEventListener('input',maybeAutoSubmitAutofill);
    loginPassInp.addEventListener('change',maybeAutoSubmitAutofill);
    loginEmailInp.addEventListener('change',maybeAutoSubmitAutofill);
  }

  document.getElementById('ops-form-login').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    sessionCheckSeq++;
    const f=e.target,email=f.email.value.trim(),password=f.password.value;
    setMsg('ops-msg-login','');busy=true;
    const btn=f.querySelector('.ops-auth-submit');btn.disabled=true;btn.classList.add('is-loading');btn.textContent=lang().wait;
    try{
      const d=await apiPost('/auth/login',{email,password});
      if(!d.token)throw Error(lang().genericErr);
      sessionCheckSeq++;
      token=d.token;safeSet(sessionStorage,sessionKey,token);safeSet(localStorage,localKey,token);
      f.password.value='';f.password.type='password';
      if(requestedAuth)history.replaceState(null,'',url.pathname);
      unlockDashboard(d.user||{email});
    }catch(err){setMsg('ops-msg-login',err.message,false);}
    finally{busy=false;btn.disabled=false;btn.classList.remove('is-loading');renderText();}
  };

  const regRefInput=document.querySelector('#ops-form-register input[name="referral_code"]');
  if(regRefInput){
    const storedRef=safeGet(localStorage,'ops_pending_ref');
    if(storedRef)regRefInput.value=storedRef;
  }

  document.getElementById('ops-form-register').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    sessionCheckSeq++;
    const f=e.target,name=f.name.value.trim(),email=f.email.value.trim(),password=f.password.value;
    const referral_code=(f.referral_code?.value||safeGet(localStorage,'ops_pending_ref')||'').trim().toUpperCase();
    const isStrong=(p)=>String(p||'').length>=8&&/[A-Za-z]/.test(p)&&/\d/.test(p);
    if(!isStrong(password)){setMsg('ops-msg-register',lang().shortPass,false);return;}
    setMsg('ops-msg-register','');busy=true;
    const btn=f.querySelector('.ops-auth-submit');btn.disabled=true;btn.classList.add('is-loading');btn.textContent=lang().wait;
    try{
      const d=await apiPost('/auth/register',{name,email,password,referral_code});
      try{
        const sid=sessionStorage.getItem('ops_funnel_sid')||('s-'+Math.random().toString(16).slice(2,10));
        sessionStorage.setItem('ops_funnel_sid',sid);
        fetch(apiBase()+'/telemetry/funnel',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({event:'register_completed',session_id:sid})}).catch(()=>{});
      }catch{}
      safeRemove(localStorage,'ops_pending_ref');
      if(!d.token)throw Error(lang().genericErr);
      sessionCheckSeq++;
      token=d.token;safeSet(sessionStorage,sessionKey,token);safeSet(localStorage,localKey,token);
      f.password.value='';f.password.type='password';
      if(requestedAuth)history.replaceState(null,'',url.pathname);
      unlockDashboard(d.user||{name,email});
    }catch(err){setMsg('ops-msg-register',err.message,false);}
    finally{busy=false;btn.disabled=false;btn.classList.remove('is-loading');renderText();}
  };

  document.getElementById('ops-form-forgot').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    const f=e.target,email=f.email.value.trim();
    if(!email||!email.includes('@')){setMsg('ops-msg-forgot',lang().badEmail,false);return;}
    setMsg('ops-msg-forgot','');busy=true;
    const btn=f.querySelector('.ops-auth-submit');btn.disabled=true;btn.classList.add('is-loading');btn.textContent=lang().wait;
    try{
      await apiPost('/auth/forgot-password',{email});
      setMsg('ops-msg-forgot',lang().forgotOk,true);
    }catch(err){setMsg('ops-msg-forgot',err.message,false);}
    finally{busy=false;btn.disabled=false;btn.classList.remove('is-loading');renderText();}
  };

  document.getElementById('ops-form-reset').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    const f=e.target,p1=f.new_password.value,p2=f.confirm_password.value;
    if(!resetToken){setMsg('ops-msg-reset',lang().invalidLink,false);return;}
    const isStrongReset=(p)=>String(p||'').length>=8&&/[A-Za-z]/.test(p)&&/\d/.test(p);
    if(!isStrongReset(p1)){setMsg('ops-msg-reset',lang().shortPass,false);return;}
    if(p1!==p2){setMsg('ops-msg-reset',lang().mismatch,false);return;}
    setMsg('ops-msg-reset','');busy=true;
    const btn=f.querySelector('.ops-auth-submit');btn.disabled=true;btn.classList.add('is-loading');btn.textContent=lang().wait;
    try{
      await apiPost('/auth/reset-password',{token:resetToken,new_password:p1});
      resetToken='';f.reset();
      setMsg('ops-msg-reset',lang().resetOk,true);
      setTimeout(()=>setTab('login'),1300);
    }catch(err){setMsg('ops-msg-reset',err.message,false);}
    finally{busy=false;btn.disabled=false;btn.classList.remove('is-loading');renderText();}
  };

  document.addEventListener('ops-language-change',renderText);
  if(token&&!requestedAuth){
    const claimsPre=parseJwtClaims(token);
    const hasFresh=Boolean(claimsPre&&claimsPre.sub&&(!claimsPre.exp||(claimsPre.exp*1000>Date.now()+10000))&&loadSavedAccounts().some(x=>x.email&&x.email.toLowerCase()===String(claimsPre.sub).toLowerCase()));
    if(!hasFresh){
      const authCard=gate.querySelector('.ops-auth-card');
      if(authCard)authCard.classList.add('is-checking');
    }
  }else{
    fetch(api+'/health',{cache:'no-store'}).catch(()=>{});
  }
  setTab(activeTab);

  async function tryEmbeddedSessionBootstrap(){
    if(!isEmbeddedShopify||!embeddedShopDomain)return false;
    try{
      for(let i=0;i<16&&!(window.shopify&&typeof window.shopify.idToken==='function');i++){
        await new Promise(r=>setTimeout(r,150));
      }
      if(!(window.shopify&&typeof window.shopify.idToken==='function'))return false;
      const idTok=await window.shopify.idToken();
      if(!idTok)return false;
      const r=await fetch(api+'/shopify/app/bootstrap',{
        method:'POST',
        headers:{Authorization:'Bearer '+idTok,'Content-Type':'application/json'},
        body:JSON.stringify({shop:embeddedShopDomain})
      });
      const d=await r.json().catch(()=>({}));
      if(r.ok&&d&&d.url){
        window.location.replace(api+d.url+'&locale='+encodeURIComponent(new URLSearchParams(location.search).get('locale')||safeGet(localStorage,'ops-language')||navigator.language||''));
        return true;
      }
    }catch{}
    return false;
  }

  const demoBtn=document.getElementById('ops-auth-demo-btn');
  if(demoBtn)demoBtn.onclick=()=>enterDemoMode();

  async function enterFromShopify(){
    const card=gate.querySelector('.ops-auth-card');
    if(card)card.classList.add('is-checking');
    let status=0,d=null;
    try{
      const r=await fetch(api+'/auth/handover',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:handover.code,shop:handover.shop})});
      status=r.status;d=await r.json().catch(()=>null);
    }catch{}
    if(!d||!d.token||!d.user){
      // Never slip into another account that happens to be signed in here: say what happened and let the person choose.
      setTab('login');lockDashboard();
      setMsg('ops-msg-login',window.opsWebText(status?'expired':'offline'),false);
      if(token)verifySession(true);
      return;
    }
    // Somebody already signed in to this same account keeps that session; it lasts longer than the one from Shopify.
    const mine=parseJwtClaims(token);
    const same=mine&&!mine.web_shop&&String(mine.sub||'').toLowerCase()===d.user.email.toLowerCase()&&mine.exp*1000>Date.now()+12*3600000;
    sessionCheckSeq++;
    if(!same){token=d.token;safeSet(sessionStorage,sessionKey,token);safeSet(localStorage,localKey,token);}
    if(/^https:\/\/admin\.shopify\.com\/store\/[a-z0-9-]+(\/apps\/[a-z0-9-]+)?$/.test(d.shopify_url||''))safeSet(sessionStorage,returnKey,d.shopify_url);
    unlockDashboard(d.user);
  }
  window.opsShopifyReturn=()=>isEmbeddedShopify?'':safeGet(sessionStorage,returnKey);

  if(handover){
    enterFromShopify();
  }else if(url.searchParams.get('demo')==='1'){
    const authCard=gate.querySelector('.ops-auth-card');
    if(authCard)authCard.classList.add('is-checking');
    enterDemoMode().then(ok=>{if(!ok)lockDashboard();});
  }else if(requestedAuth==='reset'){
    lockDashboard();
  }else if(requestedAuth==='login'||requestedAuth==='register'||requestedAuth==='forgot'){
    lockDashboard();
    if(token)verifySession(true);
  }else if(token){
    verifySession(false);
  }else if(isEmbeddedShopify&&embeddedShopDomain){
    const authCard=gate.querySelector('.ops-auth-card');
    if(authCard)authCard.classList.add('is-checking');
    tryEmbeddedSessionBootstrap().then(ok=>{if(!ok)lockDashboard();});
  }else{
    lockDashboard();
  }
})();
