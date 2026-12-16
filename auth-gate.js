(()=>{
  const api='https://ops-intelligence-production.up.railway.app';
  const sessionKey='ops_account_session',localKey='ops_token',savedKey='ops_saved_accounts';
  const words={
    tr:{
      back:'← Ana sayfa',eyebrow:'OPS Hesabı',title:'Panele devam etmek için oturum açın',
      sub:'Hesabınıza giriş yapın, yeni bir hesap oluşturun veya şifrenizi sıfırlayın.',
      login:'Giriş yap',register:'Hesap oluştur',
      forgotTitle:'Şifrenizi mi unuttunuz?',forgotSub:'Kayıtlı e-posta adresinizi girin, size hemen güvenli bir sıfırlama bağlantısı gönderelim.',
      resetTitle:'Yeni şifre belirle',resetSub:'Hesabınız için yeni bir şifre girin.',
      heroBadge:'Çoklu Pazaryeri Zekâsı',
      heroTitle:'Tüm kanallarınızı net görün.',heroTitleEm:'Daha hızlı büyüyün.',
      heroSub:'Shopify, Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce siparişleriniz, net kârınız ve yapay zekâ önerileriniz tek bir çalışma alanında buluşur.',
      sparkLabel:'Çoklu kanal net kâr ivmesi',sparkVal:'+34,8%',sparkNote:'Canlı çoklu kanal hazır',
      feat1Title:'Çoklu mağaza & pazaryeri senkronizasyonu',feat1Desc:'Shopify, Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce verilerini tek panelde birleştirin.',
      feat2Title:'OPS Yapay Zekâ Asistanı',feat2Desc:'Her sekmede kârlılık, reklam ROAS ve stok fırsatlarını anında yorumlayın.',
      feat3Title:'Çoklu şirket & döviz desteği',feat3Desc:'TRY, USD ve EUR hesaplarıyla birden fazla mağazayı tek oturumdan yönetin.',
      quoteText:'“Trendyol, Amazon ve Shopify net kârını tek ekranda görmek saatlerce Excel hazırlamayı bitirdi.”',
      quoteAuthor:'Kurgusal Senaryo · Çoklu Kanal Marka Örneği',
      name:'Adınız / Şirket adı',email:'E-posta',password:'Şifre',newPass:'Yeni şifre (en az 6 karakter)',confirmPass:'Yeni şifre (tekrar)',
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
      badEmail:'Lütfen geçerli bir e-posta adresi girin.',shortPass:'Şifre en az 6 karakter olmalıdır.',
      mismatch:'Şifreler eşleşmiyor.',invalidLink:'Geçersiz veya eksik şifre sıfırlama bağlantısı.',
      genericErr:'İşlem tamamlanamadı. Bilgilerinizi kontrol edip tekrar deneyin.',
      timeoutErr:'Sunucu yanıtı gecikti. Lütfen birkaç saniye sonra tekrar deneyin.',
      passkeyBtn:'Parmak İzi / Touch ID ile Giriş',passkeyEnroll:'Parmak İzi / Touch ID Ekle',
      passkeyWorking:'Parmak izi / Touch ID bekleniyor…',
      passkeyRegOk:'Touch ID / Parmak İzi tanımlandı! Artık parmak izinizi okutunca otomatik oturum açılacak.',
      passkeyCancelled:'Parmak izi doğrulaması iptal edildi veya cihazda kayıtlı OPS Passkey bulunamadı.',
      passkeyNoSupport:'Bu tarayıcı Passkey / Touch ID desteklemiyor.',
      legal:'Devam ederek <a href="legal.html#terms">kullanım koşullarını</a> ve <a href="legal.html#privacy">gizlilik bildirimini</a> inceleyebilirsiniz.'
    },
    en:{
      back:'← Home',eyebrow:'OPS Account',title:'Sign in to open the dashboard',
      sub:'Sign in to your account, create a new account, or reset your password.',
      login:'Sign in',register:'Create account',
      forgotTitle:'Forgot your password?',forgotSub:'Enter your account email and we will send you a secure reset link.',
      resetTitle:'Set a new password',resetSub:'Choose a new password for your account.',
      heroBadge:'Multi-Marketplace Intelligence',
      heroTitle:'See every channel clearly.',heroTitleEm:'Grow faster.',
      heroSub:'Your Shopify, Amazon, Etsy, Trendyol, Hepsiburada, and WooCommerce orders, true net margins, and AI insights come together in one focused workspace.',
      sparkLabel:'Multi-channel net profit momentum',sparkVal:'+34.8%',sparkNote:'Live multi-channel ready',
      feat1Title:'Unified store & marketplace sync',feat1Desc:'Track orders, unit costs, ad ROAS, and stock across Shopify, Amazon, Etsy, Trendyol, and WooCommerce.',
      feat2Title:'OPS AI Assistant',feat2Desc:'Turn live numbers into clear margin, pricing, and retention actions.',
      feat3Title:'Multi-store & multi-currency',feat3Desc:'Manage multiple stores across TRY, USD, and EUR from a single session.',
      quoteText:'“Seeing Shopify, Amazon, and Etsy net profit side by side ended hours of weekly spreadsheet work.”',
      quoteAuthor:'Fictional Scenario · Multi-Channel Seller',
      name:'Your name / Company',email:'Email',password:'Password',newPass:'New password (at least 6 characters)',confirmPass:'Confirm password',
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
      badEmail:'Please enter a valid email address.',shortPass:'Password must be at least 6 characters.',
      mismatch:'Passwords do not match.',invalidLink:'Invalid or missing password reset link.',
      genericErr:'Unable to complete the request. Please check your details and try again.',
      timeoutErr:'Request timed out. Please try again in a few seconds.',
      passkeyBtn:'Sign in with Touch ID / Passkey',passkeyEnroll:'Add Touch ID / Passkey',
      passkeyWorking:'Waiting for Touch ID / biometrics…',
      passkeyRegOk:'Touch ID / Passkey saved! Next time biometrics will sign you in automatically.',
      passkeyCancelled:'Biometric sign-in cancelled or no OPS Passkey registered on this device yet.',
      passkeyNoSupport:'Passkey / Touch ID is not supported in this browser.',
      legal:'By continuing you can review the <a href="legal.html#terms">terms of use</a> and <a href="legal.html#privacy">privacy notice</a>.'
    },
    de:{
      back:'← Startseite',eyebrow:'OPS-Konto',title:'Anmelden, um das Dashboard zu öffnen',
      sub:'Melden Sie sich an, erstellen Sie ein neues Konto oder setzen Sie Ihr Passwort zurück.',
      login:'Anmelden',register:'Konto erstellen',
      forgotTitle:'Passwort vergessen?',forgotSub:'Geben Sie Ihre E-Mail-Adresse ein, um einen sicheren Link zum Zurücksetzen zu erhalten.',
      resetTitle:'Neues Passwort festlegen',resetSub:'Wählen Sie ein neues Passwort für Ihr Konto.',
      heroBadge:'Multi-Marktplatz-Intelligenz',
      heroTitle:'Alle Kanäle klar im Blick.',heroTitleEm:'Schneller wachsen.',
      heroSub:'Bestellungen, Nettogewinne und KI-Einblicke von Shopify, Amazon, Etsy, Trendyol, Hepsiburada und WooCommerce vereint in einem Arbeitsbereich.',
      sparkLabel:'Multi-Channel-Gewinnentwicklung',sparkVal:'+34,8%',sparkNote:'Multi-Channel Live-Sync',
      feat1Title:'Shop- & Marktplatz-Synchronisierung',feat1Desc:'Verbinden Sie Shopify, Amazon, Etsy, Trendyol, Hepsiburada und WooCommerce an einem Ort.',
      feat2Title:'OPS KI-Assistent',feat2Desc:'Machen Sie aus Live-Zahlen sofortige Empfehlungen für Marge, ROAS und Bestand.',
      feat3Title:'Mehrere Shops & Währungen',feat3Desc:'Zwischen Konten, Marktplätzen und Währungen (TRY, USD, EUR) nahtlos wechseln.',
      quoteText:'“Shopify-, Amazon- und Etsy-Nettogewinne nebeneinander zu sehen erspart uns jede Woche Stunden.”',
      quoteAuthor:'Fiktives Beispiel · Multi-Channel-Händler',
      name:'Ihr Name / Firma',email:'E-Mail',password:'Passwort',newPass:'Neues Passwort (mind. 6 Zeichen)',confirmPass:'Passwort bestätigen',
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
      badEmail:'Bitte geben Sie eine gültige E-Mail-Adresse ein.',shortPass:'Das Passwort muss mindestens 6 Zeichen lang sein.',
      mismatch:'Passwörter stimmen nicht überein.',invalidLink:'Ungültiger oder fehlender Link zum Zurücksetzen.',
      genericErr:'Der Vorgang konnte nicht abgeschlossen werden. Bitte prüfen Sie Ihre Angaben.',
      timeoutErr:'Zeitüberschreitung der Anfrage. Bitte versuchen Sie es in wenigen Sekunden erneut.',
      passkeyBtn:'Mit Touch ID / Passkey anmelden',passkeyEnroll:'Touch ID / Passkey hinzufügen',
      passkeyWorking:'Warte auf Touch ID / Biometrie…',
      passkeyRegOk:'Touch ID / Passkey gespeichert! Künftig melden Sie sich direkt per Fingerabdruck an.',
      passkeyCancelled:'Biometrische Anmeldung abgebrochen oder noch kein OPS-Passkey auf diesem Gerät hinterlegt.',
      passkeyNoSupport:'Passkey / Touch ID wird von diesem Browser nicht unterstützt.',
      legal:'Beim Fortfahren können Sie die <a href="legal.html#terms">Nutzungsbedingungen</a> und den <a href="legal.html#privacy">Datenschutzhinweis</a> lesen.'
    }
  };
  const lang=()=>words[localStorage.getItem('ops-language')]||words.tr;

  const url=new URL(location.href);
  const hashParams=new URLSearchParams(url.hash.slice(1));
  const hashToken=hashParams.get('token');
  const isShopifyCallback=hashParams.get('shopify_connected')==='1';
  const requestedSection=(hashParams.get('section')||url.searchParams.get('section')||'').trim();
  if(hashToken&&hashToken.length<8192){
    sessionStorage.setItem(sessionKey,hashToken);
    localStorage.setItem(localKey,hashToken);
  }
  const requestedAuth=url.searchParams.get('auth')||'';
  const incomingTeamToken=(url.searchParams.get('team_token')||'').trim();
  if(incomingTeamToken&&incomingTeamToken.length<8192){
    sessionStorage.setItem(sessionKey,incomingTeamToken);
    localStorage.setItem(localKey,incomingTeamToken);
    history.replaceState(null,'',url.pathname);
  }
  const incomingRef=(url.searchParams.get('ref')||'').trim().toUpperCase();
  if(incomingRef)localStorage.setItem('ops_pending_ref',incomingRef);
  let resetToken=url.searchParams.get('reset_token')||'';
  if(requestedAuth==='reset'&&resetToken){
    history.replaceState(null,'',url.pathname+'?auth=reset');
  }

  let token=sessionStorage.getItem(sessionKey)||localStorage.getItem(localKey)||'';
  if(token){sessionStorage.setItem(sessionKey,token);localStorage.setItem(localKey,token);}
  let currentUser=null;
  let teamAccess=null;
  let activeTab=requestedAuth==='register'?'register':requestedAuth==='forgot'?'forgot':requestedAuth==='reset'?'reset':'login';
  let busy=false;
  let sessionCheckSeq=0;
  let conditionalAbortCtrl=null;
  function safeSet(store,k,v){try{store.setItem(k,v);}catch{}}
  function safeRemove(store,k){try{store.removeItem(k);}catch{}}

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
    if(!user||!user.email||!tok)return;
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
    .ops-auth-gate { position: relative; overflow: hidden; min-height: 100vh; background: radial-gradient(circle at 12% 18%, #f4ebd8 0%, transparent 45%), radial-gradient(circle at 88% 82%, #efe2c6 0%, transparent 42%), #fbfaf7; color: #171510; display: flex; flex-direction: column; padding: 24px 6%; font-family: system-ui, -apple-system, 'DM Sans', sans-serif; }
    .ops-auth-gate[hidden] { display: none !important; }
    .ops-auth-orb { position: absolute; border-radius: 50%; pointer-events: none; background: radial-gradient(circle at 30% 25%, #fbe5aa, #d5a44c 48%, #a57221); box-shadow: inset -14px -16px 26px #825b1d36, 0 28px 65px #b5802d28; animation: opsOrbFloat 8s ease-in-out infinite; z-index: 0; }
    .ops-auth-orb.orb-1 { width: 220px; height: 220px; top: -70px; right: -45px; opacity: .45; }
    .ops-auth-orb.orb-2 { width: 120px; height: 120px; bottom: -36px; left: -28px; opacity: .38; animation-delay: -3.5s; }
    .ops-auth-top { max-width: 1120px; width: 100%; margin: 0 auto 22px; display: flex; justify-content: space-between; align-items: center; gap: 12px; position: relative; z-index: 2; }
    .ops-auth-brand { display: flex; align-items: center; gap: 16px; }
    .ops-auth-logo { display: block; width: 112px; height: 38px; background: transparent url(/ops-logo-dark.png) center center / 175% auto no-repeat; transition: transform .2s ease; }
    .ops-auth-logo:hover { transform: translateY(-1px); }
    .ops-auth-back { color: #6f685d; text-decoration: none; font-size: 14px; font-weight: 600; padding: 6px 12px; border-radius: 99px; transition: background .2s ease, color .2s ease; }
    .ops-auth-back:hover { color: #171510; background: #efe8da; }
    .ops-auth-shell { max-width: 1120px; width: 100%; margin: auto; display: grid; grid-template-columns: minmax(0, 1.06fr) minmax(0, .94fr); gap: 52px; align-items: center; position: relative; z-index: 2; }
    .ops-auth-showcase { animation: opsGateRise .65s cubic-bezier(.22, 1, .36, 1) both; }
    .ops-auth-badge { display: inline-flex; align-items: center; gap: 8px; padding: 6px 13px; border-radius: 99px; background: #f3ead7; border: 1px solid #e2cfa8; color: #8c6320; font-size: 12px; font-weight: 700; letter-spacing: .04em; margin-bottom: 18px; }
    .ops-auth-pulse { width: 8px; height: 8px; border-radius: 50%; background: #c9963a; box-shadow: 0 0 0 0 rgba(201, 150, 58, .55); animation: opsPulseDot 2.2s ease-out infinite; }
    .ops-auth-hero-h { font-family: Georgia, 'Times New Roman', serif; font-weight: 400; font-size: clamp(34px, 3.6vw, 48px); line-height: 1.06; letter-spacing: -.03em; margin: 0 0 14px; color: #171510; }
    .ops-auth-hero-h em { color: #b9852e; font-style: italic; font-weight: 400; }
    .ops-auth-hero-p { margin: 0 0 16px; color: #6a6357; font-size: 15px; line-height: 1.65; max-width: 48ch; }
    .ops-auth-channels { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 18px; }
    .ops-auth-ch-pill { font-size: 11.5px; font-weight: 700; color: #544b3c; background: rgba(255,255,255,.88); border: 1px solid #e1d7c4; border-radius: 99px; padding: 4px 10px; }
    .ops-auth-quote { margin-top: 12px; padding: 12px 14px; border-radius: 12px; background: rgba(255,255,255,.68); border: 1px dashed #d8ccb8; font-size: 12.5px; color: #4d4538; line-height: 1.5; }
    .ops-auth-quote small { display: block; margin-top: 4px; font-size: 11px; color: #8c7b5c; font-weight: 600; }
    .ops-auth-preview { background: rgba(255, 255, 255, .86); backdrop-filter: blur(8px); border: 1px solid #e4ddd2; border-radius: 16px; padding: 18px 20px; box-shadow: 0 18px 42px rgba(68, 53, 27, .07); margin-bottom: 18px; }
    .ops-auth-preview-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; margin-bottom: 12px; }
    .ops-auth-preview-label { font-size: 11px; text-transform: uppercase; letter-spacing: 1.2px; color: #8a8071; font-weight: 700; }
    .ops-auth-preview-val { font-size: 26px; font-weight: 700; color: #171510; letter-spacing: -.03em; margin-top: 3px; }
    .ops-auth-preview-note { font-size: 12px; font-weight: 600; color: #2f6b3e; background: #eaf4ec; padding: 4px 10px; border-radius: 99px; white-space: nowrap; }
    .ops-auth-spark-wrap { display: grid; grid-template-columns: 1fr auto; gap: 14px; align-items: flex-end; }
    .ops-auth-spark { width: 100%; height: 52px; overflow: visible; display: block; }
    .ops-auth-spark-path { fill: none; stroke: #c9963a; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 320; stroke-dashoffset: 320; animation: opsDrawLine 1.4s cubic-bezier(.22, 1, .36, 1) .2s forwards; }
    .ops-auth-bars { display: flex; align-items: flex-end; gap: 5px; height: 48px; }
    .ops-auth-bar { width: 7px; border-radius: 3px 3px 0 0; background: linear-gradient(180deg, #d7a64d, #eed8a5); transform-origin: bottom; animation: opsBarGrow .9s cubic-bezier(.22, 1, .36, 1) both; }
    .ops-auth-bar:nth-child(1) { height: 42%; animation-delay: .1s; }
    .ops-auth-bar:nth-child(2) { height: 58%; animation-delay: .18s; }
    .ops-auth-bar:nth-child(3) { height: 50%; animation-delay: .26s; }
    .ops-auth-bar:nth-child(4) { height: 76%; animation-delay: .34s; }
    .ops-auth-bar:nth-child(5) { height: 96%; animation-delay: .42s; background: linear-gradient(180deg, #171611, #61543d); }
    .ops-auth-feats { display: grid; gap: 10px; }
    .ops-auth-feat { display: flex; align-items: center; gap: 13px; padding: 13px 15px; border-radius: 14px; background: rgba(255, 255, 255, .78); border: 1px solid #e9e2d6; transition: transform .22s ease, background .22s ease, box-shadow .22s ease; }
    .ops-auth-feat:hover { transform: translateX(4px); background: #fff; box-shadow: 0 8px 22px rgba(68, 53, 27, .06); }
    .ops-auth-feat-ico { width: 38px; height: 38px; border-radius: 10px; background: linear-gradient(145deg, #221f17, #13120e); color: #e8b84b; display: flex; align-items: center; justify-content: center; flex: 0 0 38px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .1), 0 4px 12px rgba(23, 21, 16, .16); }
    .ops-auth-feat-ico svg { width: 18px; height: 18px; display: block; flex-shrink: 0; }
    .ops-auth-feat strong { display: block; font-size: 13.5px; color: #171510; margin-bottom: 2px; }
    .ops-auth-feat div span { display: block; font-size: 12.5px; color: #746d60; line-height: 1.45; }
    .ops-auth-card { width: 100%; max-width: 460px; margin: 0 auto; background: rgba(255, 255, 255, .96); backdrop-filter: blur(12px); border: 1px solid #e4ddd2; border-radius: 20px; padding: 30px; box-shadow: 0 28px 70px rgba(68, 53, 27, .1); animation: opsGateRise .65s cubic-bezier(.22, 1, .36, 1) .08s both; }
    .ops-auth-eyebrow { font-size: 11px; letter-spacing: 1.8px; text-transform: uppercase; color: #9a702a; font-weight: 700; margin-bottom: 8px; }
    .ops-auth-card h1 { margin: 0 0 8px; font-size: 25px; line-height: 1.25; color: #171510; letter-spacing: -.02em; }
    .ops-auth-sub { margin: 0 0 18px; color: #746d60; font-size: 14px; line-height: 1.55; }
    .ops-auth-session { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: #f6efe2; border: 1px solid #e6d6b8; border-radius: 10px; padding: 12px 14px; margin-bottom: 18px; font-size: 13px; color: #5d4b29; }
    .ops-auth-session[hidden] { display: none !important; }
    .ops-auth-session-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ops-auth-session-actions button { border-radius: 7px; padding: 7px 12px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .ops-auth-cont { border: 0; background: #171611; color: #fff; }
    .ops-auth-switch { border: 1px solid #d5cab9; background: #fff; color: #3e382d; }
    .ops-auth-tabs { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; background: #f4f1eb; padding: 5px; border-radius: 11px; margin-bottom: 18px; }
    .ops-auth-tabs[hidden] { display: none !important; }
    .ops-auth-tab { border: 0; background: transparent; color: #6f685d; padding: 10px 8px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; transition: background .2s ease, color .2s ease, transform .15s ease; }
    .ops-auth-tab.active { background: #171611; color: #fff; box-shadow: 0 4px 12px rgba(23, 22, 17, .16); }
    .ops-auth-form { display: none; }
    .ops-auth-form.active { display: block; animation: opsFormFade .28s cubic-bezier(.22, 1, .36, 1) both; }
    .ops-auth-form label { display: block; margin: 12px 0 6px; font-size: 13px; font-weight: 600; color: #2c2a25; }
    .ops-auth-form input { width: 100%; border: 1px solid #d7d1c7; border-radius: 10px; padding: 11px 13px; font: inherit; background: #fff; color: #171510; transition: border-color .18s ease, box-shadow .18s ease; }
    .ops-auth-form input:focus { outline: 0; border-color: #c9963a; box-shadow: 0 0 0 3px rgba(201, 150, 58, .18); }
    .ops-pass-wrap { position: relative; display: flex; align-items: center; }
    .ops-pass-wrap input { padding-right: 44px; }
    .ops-pass-toggle { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 34px; height: 34px; border: 0; border-radius: 8px; background: transparent; color: #7a7162; display: grid; place-items: center; cursor: pointer; transition: background .15s ease, color .15s ease; }
    .ops-pass-toggle:hover { background: #f4efe4; color: #171510; }
    .ops-pass-toggle:focus-visible { outline: 2px solid #c9963a; outline-offset: 1px; }
    .ops-pass-toggle svg { width: 18px; height: 18px; display: block; }
    .ops-auth-inline { display: flex; justify-content: flex-end; margin-top: 8px; }
    .ops-auth-link { background: none; border: 0; padding: 2px 0; color: #8b6522; font-size: 12.5px; font-weight: 600; text-decoration: none; border-bottom: 1px solid transparent; cursor: pointer; transition: color .18s ease, border-color .18s ease; }
    .ops-auth-link:hover { color: #171510; border-bottom-color: #9a702a; }
    .ops-auth-submit { width: 100%; margin-top: 16px; border: 0; border-radius: 11px; padding: 13px; background: linear-gradient(135deg, #ecc05b, #dfb044); color: #171510; font-weight: 700; font-size: 15px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; transition: transform .2s ease, box-shadow .2s ease, filter .2s ease; box-shadow: 0 8px 20px rgba(201, 150, 58, .24); }
    .ops-auth-submit:hover { transform: translateY(-2px); box-shadow: 0 12px 26px rgba(201, 150, 58, .32); filter: brightness(.98); }
    .ops-auth-submit:disabled { opacity: .75; cursor: wait; transform: none; }
    .ops-auth-submit.is-loading::before { content: ''; width: 15px; height: 15px; border-radius: 50%; border: 2px solid rgba(23, 21, 16, .25); border-top-color: #171510; animation: opsSpin .7s linear infinite; }
    .ops-passkey-btn { width: 100%; margin-top: 10px; border: 1px solid #2b271e; border-radius: 11px; padding: 12px 14px; background: #171510; color: #f6e7c1; font-weight: 700; font-size: 13.5px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; transition: transform .18s ease, box-shadow .18s ease, background .18s ease; }
    .ops-passkey-btn:hover { background: #26221a; transform: translateY(-1px); box-shadow: 0 8px 20px rgba(23, 21, 16, .18); }
    .ops-passkey-btn:disabled { opacity: .65; cursor: wait; transform: none; }
    .ops-passkey-btn svg { width: 18px; height: 18px; stroke: #e8b84b; fill: none; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; flex: 0 0 18px; }
    .ops-auth-gate { transition: opacity .24s ease, transform .24s ease; }
    .ops-auth-gate.is-closing { opacity: 0; transform: scale(.992); pointer-events: none; }
    .ops-auth-checking { display: none; align-items: center; justify-content: center; flex-direction: column; gap: 14px; padding: 36px 12px; text-align: center; color: #5d5446; font-size: 14px; font-weight: 600; }
    .ops-auth-checking-ring { width: 34px; height: 34px; border-radius: 50%; border: 3px solid #ece3d2; border-top-color: #c9963a; animation: opsSpin .75s linear infinite; }
    .ops-auth-card.is-checking .ops-auth-tabs,
    .ops-auth-card.is-checking .ops-auth-form,
    .ops-auth-card.is-checking .ops-auth-session,
    .ops-auth-card.is-checking .ops-auth-legal { display: none !important; }
    .ops-auth-card.is-checking .ops-auth-checking { display: flex; }
    .ops-auth-msg { min-height: 1.2em; margin: 12px 0 0; font-size: 13px; line-height: 1.45; }
    .ops-auth-msg.err { color: #a02f2f; animation: opsShake .32s ease; }
    @keyframes opsSpin { to { transform: rotate(360deg); } }
    @keyframes opsShake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
    .ops-auth-msg.ok { color: #2f6b3e; }
    .ops-auth-legal { margin-top: 18px; font-size: 12px; color: #8a8071; line-height: 1.5; }
    .ops-auth-legal a { color: #745524; text-decoration: underline; }
    @keyframes opsOrbFloat { 50% { transform: translateY(-16px) rotate(6deg); } }
    @keyframes opsGateRise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes opsFormFade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes opsPulseDot { 0% { box-shadow: 0 0 0 0 rgba(201, 150, 58, .55); } 70% { box-shadow: 0 0 0 9px rgba(201, 150, 58, 0); } 100% { box-shadow: 0 0 0 0 rgba(201, 150, 58, 0); } }
    @keyframes opsDrawLine { to { stroke-dashoffset: 0; } }
    @keyframes opsBarGrow { from { transform: scaleY(.12); opacity: .4; } to { transform: scaleY(1); opacity: 1; } }
    @media(prefers-reduced-motion: reduce) { .ops-auth-orb, .ops-auth-showcase, .ops-auth-card, .ops-auth-pulse, .ops-auth-spark-path, .ops-auth-bar, .ops-auth-form.active { animation: none !important; transition: none !important; stroke-dashoffset: 0 !important; } }
    header.top { padding: 0 28px !important; gap: 16px; }
    header.top .topright { display: flex !important; align-items: center !important; gap: 10px !important; flex-wrap: wrap; }
    header.top .topright .demo { display: none !important; }
    header.top .topright > .avatar { display: none !important; }
    header.top .fx-select, header.top select[data-language] { height: 36px; border: 1px solid #e4ddd2 !important; background: #fff !important; border-radius: 10px !important; padding: 0 10px !important; font-size: 13px !important; color: #292720 !important; }
    .ops-acct-menu-wrap { position: relative; display: inline-flex; align-items: center; }
    .ops-acct-trigger { display: inline-flex; align-items: center; gap: 9px; height: 36px; padding: 3px 12px 3px 4px; border-radius: 99px; border: 1px solid #e4ddd2; background: #fff; color: #171510; font-size: 13px; font-weight: 600; cursor: pointer; transition: border-color .2s, box-shadow .2s, background .2s; white-space: nowrap; }
    .ops-acct-trigger:hover { border-color: #cbb994; background: #fcfaf6; box-shadow: 0 4px 12px rgba(68,53,27,.07); }
    .ops-acct-avatar { width: 28px; height: 28px; border-radius: 50%; background: #ead7ac; color: #171510; font-weight: 700; font-size: 12px; display: grid; place-items: center; flex: 0 0 28px; }
    .ops-acct-trigger-label { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ops-acct-chev { font-size: 10px; color: #8a8071; margin-left: 2px; }
    .ops-acct-popover { position: absolute; right: 0; top: calc(100% + 8px); width: 280px; max-width: calc(100vw - 24px); overflow: hidden; background: #fff; border: 1px solid #e4ddd2; border-radius: 14px; box-shadow: 0 18px 48px rgba(23,21,16,.16); padding: 10px; z-index: 200; }
    .ops-acct-popover[hidden] { display: none !important; }
    .ops-pop-head { padding: 6px 8px 10px; border-bottom: 1px solid #f0ebe1; }
    .ops-pop-name { font-weight: 700; font-size: 14px; color: #171510; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ops-pop-mail { font-size: 12px; color: #746d60; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
    .ops-pop-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; padding: 8px 0; border-bottom: 1px solid #f0ebe1; }
    .ops-pop-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0; overflow: hidden; border: 0; background: transparent; border-radius: 8px; padding: 8px 9px; font-size: 13px; font-weight: 500; color: #292720; text-align: left; cursor: pointer; box-sizing: border-box; }
    .ops-pop-item:hover { background: #f7f4ed; }
    .ops-pop-item.active { background: #f6efe2; font-weight: 700; color: #171510; }
    .ops-pop-item-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ops-pop-actions { display: grid; gap: 3px; padding-top: 8px; }
    .ops-pop-btn { display: block; width: 100%; border: 0; background: transparent; border-radius: 8px; padding: 8px 9px; font-size: 13px; font-weight: 600; color: #292720; text-align: left; text-decoration: none; cursor: pointer; box-sizing: border-box; }
    .ops-pop-btn:hover { background: #f7f4ed; }
    .ops-pop-btn.admin { color: #8c621b; background: #fbf6eb; }
    .ops-pop-btn.admin:hover { background: #f4ead2; }
    .ops-pop-btn.danger { color: #9c2f2f; }
    .ops-pop-btn.danger:hover { background: #fdf2f1; }
    aside { overflow-x: hidden !important; }
    .ops-side-actions { margin: 16px 0 0; display: grid; gap: 6px; width: 100%; }
    .ops-side-actions a, .ops-side-actions button { width: 100%; border-radius: 8px; padding: 9px 12px; font-size: 12px; font-weight: 600; cursor: pointer; text-align: center; text-decoration: none; box-sizing: border-box; }
    .ops-side-admin { background: #e8b84b; color: #171510; border: 0; }
    .ops-side-logout { border: 1px solid #3f382c; background: transparent; color: #d8cfc0; }
    .ops-side-logout:hover { background: #2c261c; color: #fff; }
    .ops-top-admin-btn { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border-radius: 99px; background: #171611; color: #e8b84b; border: 1px solid #c9963a; font-size: 12.5px; font-weight: 700; text-decoration: none; white-space: nowrap; transition: transform .18s ease, box-shadow .18s ease, background .18s ease; }
    .ops-top-admin-btn:hover { background: #29251b; transform: translateY(-1px); box-shadow: 0 6px 16px rgba(23,21,16,.16); }
    .ops-nav-admin { display: flex; align-items: center; gap: 6px; width: 100%; border: 1px solid rgba(232, 184, 75, .36); background: rgba(232, 184, 75, .11); color: #f2cf80 !important; padding: 11px 14px; border-radius: 9px; font-size: 13.5px; font-weight: 700; text-decoration: none; margin-top: 6px; box-sizing: border-box; transition: background .2s ease, color .2s ease; }
    .ops-nav-admin:hover { background: #e8b84b !important; color: #171510 !important; }
    .ops-nav-admin i { color: inherit !important; }
    @media(max-width: 900px) { .ops-auth-shell { grid-template-columns: 1fr; gap: 24px; } .ops-auth-showcase { display: none; } }
    @media(max-width: 700px) { header.top { padding: 10px 14px !important; } header.top .topright { gap: 6px !important; flex-wrap: wrap !important; } .ops-acct-trigger-label { max-width: 85px; } .ops-side-actions { display: none; } .ops-top-admin-btn { padding: 0 10px; font-size: 11.5px; } .ops-auth-gate { padding: 16px 14px 36px; } .ops-auth-top { flex-wrap: wrap; gap: 10px; margin-bottom: 14px; } .ops-auth-logo { width: 88px; height: 32px; } .ops-auth-back { font-size: 13px; padding: 5px 9px; } }
    @media(max-width: 520px) { .ops-auth-card { padding: 20px 16px; border-radius: 16px; } .ops-auth-orb { display: none; } }
  `;
  document.head.append(style);

  const gate=document.createElement('section');
  gate.id='ops-auth-gate';
  gate.className='ops-auth-gate';
  gate.innerHTML=`
    <div class="ops-auth-orb orb-1" aria-hidden="true"></div>
    <div class="ops-auth-orb orb-2" aria-hidden="true"></div>
    <div class="ops-auth-top">
      <div class="ops-auth-brand">
        <a href="index.html" aria-label="OPS Intelligence"><span class="ops-auth-logo"></span></a>
        <a class="ops-auth-back" href="index.html" data-auth-t="back"></a>
      </div>
      <select data-language aria-label="Language / Dil / Sprache" style="width:auto;border:1px solid #e0d8cc;background:#fff;border-radius:7px;padding:7px;color:#2c2a25">
        <option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option>
      </select>
    </div>
    <div class="ops-auth-shell">
      <div class="ops-auth-showcase">
        <div class="ops-auth-badge"><span class="ops-auth-pulse" aria-hidden="true"></span><span data-auth-t="heroBadge"></span></div>
        <h2 class="ops-auth-hero-h"><span data-auth-t="heroTitle"></span><br><em data-auth-t="heroTitleEm"></em></h2>
        <p class="ops-auth-hero-p" data-auth-t="heroSub"></p>
        <div class="ops-auth-channels" aria-label="Supported channels">
          <span class="ops-auth-ch-pill">Shopify</span>
          <span class="ops-auth-ch-pill">Trendyol</span>
          <span class="ops-auth-ch-pill">Amazon</span>
          <span class="ops-auth-ch-pill">Etsy</span>
          <span class="ops-auth-ch-pill">Hepsiburada</span>
          <span class="ops-auth-ch-pill">WooCommerce</span>
        </div>
        <div class="ops-auth-preview">
          <div class="ops-auth-preview-top">
            <div>
              <div class="ops-auth-preview-label" data-auth-t="sparkLabel"></div>
              <div class="ops-auth-preview-val" data-auth-t="sparkVal"></div>
            </div>
            <span class="ops-auth-preview-note" data-auth-t="sparkNote"></span>
          </div>
          <div class="ops-auth-spark-wrap">
            <svg class="ops-auth-spark" viewBox="0 0 240 52" aria-hidden="true">
              <path class="ops-auth-spark-path" d="M2 44 C32 42, 46 31, 74 34 C102 37, 118 22, 148 24 C178 26, 198 11, 236 6" />
            </svg>
            <div class="ops-auth-bars" aria-hidden="true">
              <span class="ops-auth-bar"></span>
              <span class="ops-auth-bar"></span>
              <span class="ops-auth-bar"></span>
              <span class="ops-auth-bar"></span>
              <span class="ops-auth-bar"></span>
            </div>
          </div>
        </div>
        <div class="ops-auth-feats">
          <div class="ops-auth-feat"><div class="ops-auth-feat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg></div><div><strong data-auth-t="feat1Title"></strong><span data-auth-t="feat1Desc"></span></div></div>
          <div class="ops-auth-feat"><div class="ops-auth-feat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.2L19 10l-5.1 1.8L12 17l-1.9-5.2L5 10l5.1-1.8L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg></div><div><strong data-auth-t="feat2Title"></strong><span data-auth-t="feat2Desc"></span></div></div>
          <div class="ops-auth-feat"><div class="ops-auth-feat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 12l10 5 10-5"/><path d="M2 17l10 5 10-5"/></svg></div><div><strong data-auth-t="feat3Title"></strong><span data-auth-t="feat3Desc"></span></div></div>
        </div>
        <div class="ops-auth-quote">
          <span data-auth-t="quoteText"></span>
          <small data-auth-t="quoteAuthor"></small>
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
          <label><span data-auth-t="email"></span><input type="email" name="email" autocomplete="email webauthn" required maxlength="254"></label>
          <label><span data-auth-t="password"></span><div class="ops-pass-wrap"><input type="password" name="password" autocomplete="current-password" required minlength="6" maxlength="72"><button type="button" class="ops-pass-toggle" aria-pressed="false"></button></div></label>
          <div class="ops-auth-inline"><button type="button" class="ops-auth-link" id="ops-forgot-inline" data-auth-t="forgotLink"></button></div>
          <p class="ops-auth-msg" id="ops-msg-login" role="alert"></p>
          <button type="submit" class="ops-auth-submit" data-auth-t="loginBtn"></button>
          <button type="button" class="ops-passkey-btn" id="ops-passkey-login-btn" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg><span data-auth-t="passkeyBtn"></span></button>
        </form>
        <form class="ops-auth-form" id="ops-form-register">
          <label><span data-auth-t="name"></span><input type="text" name="name" autocomplete="name" required maxlength="100"></label>
          <label><span data-auth-t="email"></span><input type="email" name="email" autocomplete="email" required maxlength="254"></label>
          <label><span data-auth-t="password"></span><div class="ops-pass-wrap"><input type="password" name="password" autocomplete="new-password" required minlength="6" maxlength="72"><button type="button" class="ops-pass-toggle" aria-pressed="false"></button></div></label>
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
          <label><span data-auth-t="newPass"></span><div class="ops-pass-wrap"><input type="password" name="new_password" autocomplete="new-password" required minlength="6" maxlength="72"><button type="button" class="ops-pass-toggle" aria-pressed="false"></button></div></label>
          <label><span data-auth-t="confirmPass"></span><div class="ops-pass-wrap"><input type="password" name="confirm_password" autocomplete="new-password" required minlength="6" maxlength="72"><button type="button" class="ops-pass-toggle" aria-pressed="false"></button></div></label>
          <p class="ops-auth-msg" id="ops-msg-reset" role="status"></p>
          <button type="submit" class="ops-auth-submit" data-auth-t="resetBtn"></button>
          <div class="ops-auth-inline" style="justify-content:center;margin-top:12px"><button type="button" class="ops-auth-link" id="ops-back-login" data-auth-t="backToLogin"></button></div>
        </form>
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
    const isAdmin=Boolean(currentUser&&currentUser.is_admin===true&&String(currentUser.email||'').toLowerCase().trim()==='baranbtmz@icloud.com');
    const topRight=document.querySelector('header.top .topright');
    if(topRight){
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

      if(typeof window.PublicKeyCredential!=='undefined'&&!(teamAccess&&teamAccess.is_team_member)){
        const pkPopBtn=document.createElement('button');
        pkPopBtn.type='button';
        pkPopBtn.className='ops-pop-btn';
        pkPopBtn.textContent='🔐 '+w.passkeyEnroll;
        pkPopBtn.onclick=async()=>{
          popoverOpen=false;pop.hidden=true;
          try{
            await window.opsRegisterPasskey();
            alert(lang().passkeyRegOk);
          }catch(err){
            if(err&&err.name!=='AbortError')alert(err?.message||lang().passkeyCancelled);
          }
        };
        acts.append(pkPopBtn);
      }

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
    if(sel)sel.value=localStorage.getItem('ops-language')||'tr';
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
    if(tab!=='login'&&typeof abortConditionalPasskey==='function')abortConditionalPasskey();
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
    if(tab==='login'&&document.documentElement.classList.contains('ops-auth-locked')&&typeof startConditionalPasskey==='function'){
      startConditionalPasskey();
    }
  }

  function unlockDashboard(user){
    if(typeof abortConditionalPasskey==='function')abortConditionalPasskey();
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
        const navTarget=document.querySelector(`aside .nav button[data-page="${requestedSection}"]`);
        if(navTarget){navTarget.click();return true;}
        if(typeof window.go==='function'&&document.getElementById(requestedSection)){window.go(requestedSection);return true;}
        return false;
      };
      if(!jump())setTimeout(jump,120);
    }else if(isShopifyCallback&&typeof window.go==='function'){window.go('connections');}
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
    if(activeTab==='login'&&typeof startConditionalPasskey==='function')startConditionalPasskey();
  }

  function signOut(clearAllToken){
    sessionCheckSeq++;
    if(clearAllToken&&currentUser&&currentUser.email){
      persistSavedAccounts(loadSavedAccounts().filter(x=>x.email!==currentUser.email));
    }
    token='';currentUser=null;
    safeRemove(sessionStorage,sessionKey);
    safeRemove(localStorage,localKey);
    document.getElementById('ops-auth-session').hidden=true;
    setTab('login');
    lockDashboard();
    document.dispatchEvent(new CustomEvent('ops-auth-changed',{detail:{token:'',user:null}}));
  }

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

  function b64urlToBytes(b64){
    const pad='='.repeat((4-(String(b64||'').length%4))%4);
    const bin=atob((String(b64||'')+pad).replace(/-/g,'+').replace(/_/g,'/'));
    const out=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
    return out;
  }
  function bytesToB64url(buf){
    const bytes=buf instanceof Uint8Array?buf:new Uint8Array(buf);
    let bin='';
    for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function abortConditionalPasskey(){
    try{if(conditionalAbortCtrl)conditionalAbortCtrl.abort();}catch{}
    conditionalAbortCtrl=null;
  }

  async function submitPasskeyAssertion(cred,challengeToken){
    sessionCheckSeq++;
    const res=await apiPost('/auth/passkey/login/verify',{
      challenge_token:challengeToken,
      credential_id:cred.id||bytesToB64url(cred.rawId),
      client_data_json:bytesToB64url(cred.response.clientDataJSON),
      authenticator_data:bytesToB64url(cred.response.authenticatorData),
      signature:bytesToB64url(cred.response.signature)
    });
    if(!res.token)throw Error(lang().genericErr);
    sessionCheckSeq++;
    token=res.token;safeSet(sessionStorage,sessionKey,token);safeSet(localStorage,localKey,token);
    if(res.user&&res.user.email)safeSet(localStorage,'ops_passkey_email',res.user.email);
    if(requestedAuth)history.replaceState(null,'',url.pathname);
    unlockDashboard(res.user||{});
  }

  async function loginWithPasskey(explicitEmail){
    if(typeof window.PublicKeyCredential==='undefined'||!navigator.credentials){
      setMsg('ops-msg-login',lang().passkeyNoSupport,false);
      return;
    }
    if(busy)return;
    abortConditionalPasskey();
    busy=true;
    const pkBtn=document.getElementById('ops-passkey-login-btn');
    if(pkBtn)pkBtn.disabled=true;
    setMsg('ops-msg-login',lang().passkeyWorking,true);
    try{
      const emailHint=String(explicitEmail||document.querySelector('#ops-form-login input[name="email"]')?.value||'').trim();
      const optRes=await apiPost('/auth/passkey/login/options',{email:emailHint||''});
      const o=optRes.options||{};
      const pkOpts={
        challenge:b64urlToBytes(o.challenge),
        rpId:o.rpId,
        timeout:o.timeout||60000,
        userVerification:o.userVerification||'preferred'
      };
      if(Array.isArray(o.allowCredentials)&&o.allowCredentials.length){
        pkOpts.allowCredentials=o.allowCredentials.map(c=>({type:'public-key',id:b64urlToBytes(c.id)}));
      }
      const cred=await navigator.credentials.get({publicKey:pkOpts});
      if(!cred)throw Error(lang().passkeyCancelled);
      await submitPasskeyAssertion(cred,optRes.challenge_token);
    }catch(err){
      if(err&&err.name==='AbortError')return;
      const msg=(err&&err.name==='NotAllowedError')?lang().passkeyCancelled:(err?.message||lang().passkeyCancelled);
      setMsg('ops-msg-login',msg,false);
    }finally{
      busy=false;
      if(pkBtn)pkBtn.disabled=false;
    }
  }

  async function startConditionalPasskey(){
    try{
      if(typeof window.PublicKeyCredential==='undefined'||typeof PublicKeyCredential.isConditionalMediationAvailable!=='function'||!navigator.credentials)return;
      const ok=await PublicKeyCredential.isConditionalMediationAvailable();
      if(!ok||!document.documentElement.classList.contains('ops-auth-locked')||activeTab!=='login')return;
      abortConditionalPasskey();
      const optRes=await apiPost('/auth/passkey/login/options',{email:''});
      const o=optRes.options||{};
      conditionalAbortCtrl=typeof AbortController!=='undefined'?new AbortController():null;
      const cred=await navigator.credentials.get({
        mediation:'conditional',
        signal:conditionalAbortCtrl?conditionalAbortCtrl.signal:undefined,
        publicKey:{
          challenge:b64urlToBytes(o.challenge),
          rpId:o.rpId,
          timeout:300000,
          userVerification:'preferred'
        }
      });
      if(cred&&!busy&&document.documentElement.classList.contains('ops-auth-locked')){
        busy=true;
        setMsg('ops-msg-login',lang().passkeyWorking,true);
        try{await submitPasskeyAssertion(cred,optRes.challenge_token);}
        finally{busy=false;}
      }
    }catch{}
  }

  window.opsRegisterPasskey=async function(customLabel){
    if(typeof window.PublicKeyCredential==='undefined'||!navigator.credentials)throw Error(lang().passkeyNoSupport);
    const activeTok=sessionStorage.getItem(sessionKey)||localStorage.getItem(localKey)||token;
    if(!activeTok)throw Error(lang().genericErr);
    const ua=String(navigator.userAgent||'');
    const guessDevice=/iPhone|iPad/i.test(ua)?'iPhone / Face ID':/Mac/i.test(ua)?'Mac Touch ID':/Windows/i.test(ua)?'Windows Hello':'Passkey / Parmak İzi';
    const r1=await fetch(api+'/auth/passkey/register/options',{
      method:'POST',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+activeTok},
      body:JSON.stringify({label:customLabel||guessDevice})
    });
    const d1=await r1.json().catch(()=>({}));
    if(!r1.ok||!d1.options)throw Error(d1.detail||lang().genericErr);
    const o=d1.options;
    const pubKey={
      challenge:b64urlToBytes(o.challenge),
      rp:o.rp,
      user:{id:b64urlToBytes(o.user.id),name:o.user.name,displayName:o.user.displayName||o.user.name},
      pubKeyCredParams:o.pubKeyCredParams||[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      timeout:o.timeout||60000,
      attestation:o.attestation||'none',
      authenticatorSelection:o.authenticatorSelection||{authenticatorAttachment:'platform',residentKey:'required',userVerification:'preferred'},
      excludeCredentials:(o.excludeCredentials||[]).map(c=>({type:'public-key',id:b64urlToBytes(c.id)}))
    };
    const cred=await navigator.credentials.create({publicKey:pubKey});
    if(!cred)throw Error(lang().passkeyCancelled);
    const r2=await fetch(api+'/auth/passkey/register/verify',{
      method:'POST',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+activeTok},
      body:JSON.stringify({
        challenge_token:d1.challenge_token,
        credential_id:cred.id||bytesToB64url(cred.rawId),
        client_data_json:bytesToB64url(cred.response.clientDataJSON),
        attestation_object:bytesToB64url(cred.response.attestationObject),
        label:customLabel||guessDevice
      })
    });
    const d2=await r2.json().catch(()=>({}));
    if(!r2.ok)throw Error(d2.detail||lang().genericErr);
    if(currentUser&&currentUser.email)safeSet(localStorage,'ops_passkey_email',currentUser.email);
    return d2;
  };
  window.opsListPasskeys=async function(){
    const activeTok=sessionStorage.getItem(sessionKey)||localStorage.getItem(localKey)||token;
    if(!activeTok)return {passkeys:[],supported:false};
    const r=await fetch(api+'/auth/passkey/list',{headers:{Authorization:'Bearer '+activeTok},cache:'no-store'});
    if(!r.ok)return {passkeys:[],supported:true};
    return await r.json();
  };
  window.opsDeletePasskey=async function(pkKey){
    const activeTok=sessionStorage.getItem(sessionKey)||localStorage.getItem(localKey)||token;
    if(!activeTok)return;
    const r=await fetch(api+'/auth/passkey/'+encodeURIComponent(pkKey),{method:'DELETE',headers:{Authorization:'Bearer '+activeTok}});
    if(!r.ok)throw Error(lang().genericErr);
    return await r.json();
  };

  const pkLoginBtn=document.getElementById('ops-passkey-login-btn');
  if(pkLoginBtn&&typeof window.PublicKeyCredential!=='undefined'&&navigator.credentials){
    pkLoginBtn.hidden=false;
    pkLoginBtn.onclick=()=>loginWithPasskey();
  }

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
  }

  document.getElementById('ops-form-login').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    abortConditionalPasskey();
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
    const storedRef=localStorage.getItem('ops_pending_ref')||'';
    if(storedRef)regRefInput.value=storedRef;
  }

  document.getElementById('ops-form-register').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    sessionCheckSeq++;
    const f=e.target,name=f.name.value.trim(),email=f.email.value.trim(),password=f.password.value;
    const referral_code=(f.referral_code?.value||localStorage.getItem('ops_pending_ref')||'').trim().toUpperCase();
    if(password.length<6){setMsg('ops-msg-register',lang().shortPass,false);return;}
    setMsg('ops-msg-register','');busy=true;
    const btn=f.querySelector('.ops-auth-submit');btn.disabled=true;btn.classList.add('is-loading');btn.textContent=lang().wait;
    try{
      const d=await apiPost('/auth/register',{name,email,password,referral_code});
      localStorage.removeItem('ops_pending_ref');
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
    if(p1.length<6){setMsg('ops-msg-reset',lang().shortPass,false);return;}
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

  if(requestedAuth==='reset'){
    lockDashboard();
  }else if(requestedAuth==='login'||requestedAuth==='register'||requestedAuth==='forgot'){
    lockDashboard();
    if(token)verifySession(true);
  }else if(token){
    verifySession(false);
  }else{
    lockDashboard();
  }
})();
