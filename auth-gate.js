(()=>{
  const api='https://ops-intelligence-production.up.railway.app';
  const sessionKey='ops_account_session',localKey='ops_token',savedKey='ops_saved_accounts';
  const words={
    tr:{
      back:'← Ana sayfa',eyebrow:'OPS Hesabı',title:'Panele devam etmek için oturum açın',
      sub:'Hesabınıza giriş yapın, yeni bir hesap oluşturun veya şifrenizi sıfırlayın.',
      login:'Giriş yap',register:'Hesap oluştur',forgot:'Şifremi unuttum',
      resetTitle:'Yeni şifre belirle',resetSub:'Hesabınız için yeni bir şifre girin.',
      name:'Adınız / Şirket adı',email:'E-posta',password:'Şifre',newPass:'Yeni şifre (en az 6 karakter)',confirmPass:'Yeni şifre (tekrar)',
      forgotLink:'Şifremi unuttum?',loginBtn:'Giriş yap →',registerBtn:'Hesap oluştur →',forgotBtn:'Sıfırlama bağlantısı gönder',
      resetBtn:'Şifreyi güncelle',backToLogin:'← Giriş ekranına dön',wait:'İşleniyor…',
      signedAs:'Oturumunuz açık:',continueBtn:'Panele devam et →',switchBtn:'Hesap değiştir',logoutBtn:'Çıkış yap',
      addAccountBtn:'+ Yeni hesap / şirket ekle',switchCompanyLabel:'Şirketler / Hesaplar',activeCompany:'Aktif hesap',
      adminLink:'Yönetici Paneli →',
      noStore:'Mağaza bağlı değil',planLabel:'Plan',removeAccount:'Listeden kaldır',
      forgotOk:'Bu e-posta ile kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderildi.',
      resetOk:'Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.',
      badLogin:'E-posta veya şifre hatalı.',exists:'Bu e-posta zaten kayıtlı. Giriş yapmayı deneyin.',
      badEmail:'Lütfen geçerli bir e-posta adresi girin.',shortPass:'Şifre en az 6 karakter olmalıdır.',
      mismatch:'Şifreler eşleşmiyor.',invalidLink:'Geçersiz veya eksik şifre sıfırlama bağlantısı.',
      genericErr:'İşlem tamamlanamadı. Bilgilerinizi kontrol edip tekrar deneyin.',
      legal:'Devam ederek <a href="legal.html#terms">kullanım koşullarını</a> ve <a href="legal.html#privacy">gizlilik bildirimini</a> inceleyebilirsiniz.'
    },
    en:{
      back:'← Home',eyebrow:'OPS Account',title:'Sign in to open the dashboard',
      sub:'Sign in to your account, create a new account, or reset your password.',
      login:'Sign in',register:'Create account',forgot:'Forgot password',
      resetTitle:'Set a new password',resetSub:'Choose a new password for your account.',
      name:'Your name / Company',email:'Email',password:'Password',newPass:'New password (at least 6 characters)',confirmPass:'Confirm password',
      forgotLink:'Forgot password?',loginBtn:'Sign in →',registerBtn:'Create account →',forgotBtn:'Send reset link',
      resetBtn:'Update password',backToLogin:'← Back to sign in',wait:'Please wait…',
      signedAs:'Signed in as:',continueBtn:'Continue to dashboard →',switchBtn:'Switch account',logoutBtn:'Sign out',
      addAccountBtn:'+ Add account / company',switchCompanyLabel:'Companies / Accounts',activeCompany:'Active account',
      adminLink:'Admin Panel →',
      noStore:'No store connected',planLabel:'Plan',removeAccount:'Remove',
      forgotOk:'If an account exists for that email, a password reset link has been sent.',
      resetOk:'Your password has been updated. You can now sign in.',
      badLogin:'Incorrect email or password.',exists:'This email is already registered. Try signing in.',
      badEmail:'Please enter a valid email address.',shortPass:'Password must be at least 6 characters.',
      mismatch:'Passwords do not match.',invalidLink:'Invalid or missing password reset link.',
      genericErr:'Unable to complete the request. Please check your details and try again.',
      legal:'By continuing you can review the <a href="legal.html#terms">terms of use</a> and <a href="legal.html#privacy">privacy notice</a>.'
    },
    de:{
      back:'← Startseite',eyebrow:'OPS-Konto',title:'Anmelden, um das Dashboard zu öffnen',
      sub:'Melden Sie sich an, erstellen Sie ein neues Konto oder setzen Sie Ihr Passwort zurück.',
      login:'Anmelden',register:'Konto erstellen',forgot:'Passwort vergessen',
      resetTitle:'Neues Passwort festlegen',resetSub:'Wählen Sie ein neues Passwort für Ihr Konto.',
      name:'Ihr Name / Firma',email:'E-Mail',password:'Passwort',newPass:'Neues Passwort (mind. 6 Zeichen)',confirmPass:'Passwort bestätigen',
      forgotLink:'Passwort vergessen?',loginBtn:'Anmelden →',registerBtn:'Konto erstellen →',forgotBtn:'Link senden',
      resetBtn:'Passwort aktualisieren',backToLogin:'← Zurück zur Anmeldung',wait:'Bitte warten…',
      signedAs:'Angemeldet als:',continueBtn:'Zum Dashboard →',switchBtn:'Konto wechseln',logoutBtn:'Abmelden',
      addAccountBtn:'+ Konto / Firma hinzufügen',switchCompanyLabel:'Firmen / Konten',activeCompany:'Aktives Konto',
      adminLink:'Admin-Bereich →',
      noStore:'Kein Shop verbunden',planLabel:'Tarif',removeAccount:'Entfernen',
      forgotOk:'Wenn ein Konto zu dieser E-Mail existiert, wurde ein Link zum Zurücksetzen gesendet.',
      resetOk:'Ihr Passwort wurde aktualisiert. Sie können sich jetzt anmelden.',
      badLogin:'E-Mail oder Passwort ist falsch.',exists:'Diese E-Mail ist bereits registriert. Bitte melden Sie sich an.',
      badEmail:'Bitte geben Sie eine gültige E-Mail-Adresse ein.',shortPass:'Das Passwort muss mindestens 6 Zeichen lang sein.',
      mismatch:'Passwörter stimmen nicht überein.',invalidLink:'Ungültiger oder fehlender Link zum Zurücksetzen.',
      genericErr:'Der Vorgang konnte nicht abgeschlossen werden. Bitte prüfen Sie Ihre Angaben.',
      legal:'Beim Fortfahren können Sie die <a href="legal.html#terms">Nutzungsbedingungen</a> und den <a href="legal.html#privacy">Datenschutzhinweis</a> lesen.'
    }
  };
  const lang=()=>words[localStorage.getItem('ops-language')]||words.tr;

  const url=new URL(location.href);
  const hashParams=new URLSearchParams(url.hash.slice(1));
  const hashToken=hashParams.get('token');
  const isShopifyCallback=hashParams.get('shopify_connected')==='1';
  if(hashToken&&hashToken.length<8192){
    sessionStorage.setItem(sessionKey,hashToken);
    localStorage.setItem(localKey,hashToken);
  }
  const requestedAuth=url.searchParams.get('auth')||'';
  let resetToken=url.searchParams.get('reset_token')||'';
  if(requestedAuth==='reset'&&resetToken){
    history.replaceState(null,'',url.pathname+'?auth=reset');
  }

  let token=sessionStorage.getItem(sessionKey)||localStorage.getItem(localKey)||'';
  if(token){sessionStorage.setItem(sessionKey,token);localStorage.setItem(localKey,token);}
  let currentUser=null;
  let activeTab=requestedAuth==='register'?'register':requestedAuth==='forgot'?'forgot':requestedAuth==='reset'?'reset':'login';
  let busy=false;

  function loadSavedAccounts(){
    try{
      const arr=JSON.parse(localStorage.getItem(savedKey)||'[]');
      return Array.isArray(arr)?arr.filter(x=>x&&x.email&&x.token):[];
    }catch{return [];}
  }
  function persistSavedAccounts(arr){
    try{localStorage.setItem(savedKey,JSON.stringify(arr.slice(0,8)));}catch{}
  }
  function saveCurrentAccount(user,tok){
    if(!user||!user.email||!tok)return;
    const storeDomain=Array.isArray(user.stores)&&user.stores.length?(user.stores.find(s=>s.status==='connected')?.domain||user.stores[0].domain||''):'';
    const nextEntry={
      email:user.email,
      name:user.name||user.email.split('@')[0],
      plan:user.plan||'free',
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
    .ops-auth-gate { min-height: 100vh; background: #fbfaf7; color: #171510; display: flex; flex-direction: column; padding: 24px 6%; font-family: system-ui, -apple-system, sans-serif; }
    .ops-auth-gate[hidden] { display: none !important; }
    .ops-auth-top { max-width: 1120px; width: 100%; margin: 0 auto 24px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .ops-auth-brand { display: flex; align-items: center; gap: 14px; }
    .ops-auth-logo { display: block; width: 108px; height: 38px; background: #fff url(/ops-logo.png) center center / 175% auto no-repeat; border-radius: 6px; border: 1px solid #ece4d6; }
    .ops-auth-back { color: #6f685d; text-decoration: none; font-size: 14px; font-weight: 600; }
    .ops-auth-back:hover { color: #171510; }
    .ops-auth-card { width: 100%; max-width: 470px; margin: auto; background: #fff; border: 1px solid #e4ddd2; border-radius: 18px; padding: 30px; box-shadow: 0 24px 60px #44351b14; }
    .ops-auth-eyebrow { font-size: 11px; letter-spacing: 1.8px; text-transform: uppercase; color: #9a702a; font-weight: 700; margin-bottom: 8px; }
    .ops-auth-card h1 { margin: 0 0 8px; font-size: 25px; line-height: 1.25; color: #171510; }
    .ops-auth-sub { margin: 0 0 18px; color: #746d60; font-size: 14px; line-height: 1.55; }
    .ops-auth-session { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: #f6efe2; border: 1px solid #e6d6b8; border-radius: 10px; padding: 12px 14px; margin-bottom: 18px; font-size: 13px; color: #5d4b29; }
    .ops-auth-session[hidden] { display: none !important; }
    .ops-auth-session-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ops-auth-session-actions button { border-radius: 7px; padding: 7px 12px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .ops-auth-cont { border: 0; background: #171611; color: #fff; }
    .ops-auth-switch { border: 1px solid #d5cab9; background: #fff; color: #3e382d; }
    .ops-auth-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: #f4f1eb; padding: 5px; border-radius: 10px; margin-bottom: 18px; }
    .ops-auth-tabs[hidden] { display: none !important; }
    .ops-auth-tab { border: 0; background: transparent; color: #6f685d; padding: 9px 6px; border-radius: 7px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .ops-auth-tab.active { background: #171611; color: #fff; }
    .ops-auth-form { display: none; }
    .ops-auth-form.active { display: block; }
    .ops-auth-form label { display: block; margin: 12px 0 6px; font-size: 13px; font-weight: 600; color: #2c2a25; }
    .ops-auth-form input { width: 100%; border: 1px solid #d7d1c7; border-radius: 9px; padding: 11px 12px; font: inherit; background: #fff; }
    .ops-auth-form input:focus { outline: 2px solid #c9963a; border-color: #c9963a; }
    .ops-auth-inline { display: flex; justify-content: flex-end; margin-top: 8px; }
    .ops-auth-link { background: none; border: 0; padding: 0; color: #9a702a; font-size: 13px; font-weight: 600; text-decoration: underline; cursor: pointer; }
    .ops-auth-submit { width: 100%; margin-top: 16px; border: 0; border-radius: 10px; padding: 13px; background: #e8b84b; color: #171510; font-weight: 700; font-size: 15px; cursor: pointer; }
    .ops-auth-submit:hover { background: #d6a43e; }
    .ops-auth-submit:disabled { opacity: .6; cursor: wait; }
    .ops-auth-msg { min-height: 1.2em; margin: 12px 0 0; font-size: 13px; line-height: 1.45; }
    .ops-auth-msg.err { color: #a02f2f; }
    .ops-auth-msg.ok { color: #2f6b3e; }
    .ops-auth-legal { margin-top: 18px; font-size: 12px; color: #8a8071; line-height: 1.5; }
    .ops-auth-legal a { color: #745524; text-decoration: underline; }
    .ops-top-acct-wrap { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .ops-top-select { width: auto; max-width: 190px; border: 1px solid #e0d8cc; background: #fff; border-radius: 7px; padding: 7px 9px; font-size: 12px; font-weight: 600; color: #2c2a25; }
    .ops-top-btn { border: 1px solid #e0d8cc; background: #fff; color: #3e382d; border-radius: 7px; padding: 7px 11px; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .ops-top-btn:hover { background: #f8f5ef; }
    .ops-top-btn.danger { color: #8c2d2d; border-color: #ebd3cf; background: #fdf7f6; }
    .ops-top-btn.danger:hover { background: #faecea; }
    aside { overflow-x: hidden !important; }
    .ops-side-acct { margin: 16px 0 0; width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; overflow: hidden; padding: 11px; border-radius: 11px; background: #222019; border: 1px solid #3c3629; font-size: 12px; color: #ded8cb; }
    .ops-side-acct-label { font-size: 10px; letter-spacing: 1.2px; text-transform: uppercase; color: #b8a98c; margin-bottom: 6px; font-weight: 700; }
    .ops-side-acct-name { font-weight: 700; color: #fff; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .ops-side-acct-sub { font-size: 11px; color: #c5b696; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; margin-top: 2px; }
    .ops-side-acct-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 5px; margin-top: 10px; width: 100%; min-width: 0; }
    .ops-side-acct-item { display: flex; align-items: center; justify-content: space-between; gap: 6px; width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; overflow: hidden; background: #171611; border: 1px solid #352f23; border-radius: 7px; padding: 6px 8px; }
    .ops-side-acct-item.active { border-color: #d3a64c; background: #2d261a; }
    .ops-side-acct-pick { background: none; border: 0; color: #ded8cb; font-size: 11px; font-weight: 600; text-align: left; padding: 0; flex: 1 1 0%; width: 0; min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
    .ops-side-acct-del { flex: 0 0 auto; background: none; border: 0; color: #9a8d76; font-size: 13px; line-height: 1; padding: 0 3px; cursor: pointer; }
    .ops-side-acct-del:hover { color: #f08a82; }
    .ops-side-acct-actions { display: grid; gap: 6px; margin-top: 10px; }
    .ops-side-acct-actions button { width: 100%; border-radius: 7px; padding: 8px 10px; font-size: 12px; font-weight: 600; cursor: pointer; }
    .ops-side-add { border: 1px solid #594b31; background: #2f281c; color: #f2cf80; }
    .ops-side-add:hover { background: #3c3323; }
    .ops-side-logout { border: 1px solid #493933; background: transparent; color: #f0c2bc; }
    .ops-side-logout:hover { background: #3a2320; color: #fff; }
    @media(max-width: 700px) { .ops-side-acct { display: none; } .ops-top-select { max-width: 130px; } }
    @media(max-width: 520px) { .ops-auth-card { padding: 22px 18px; } .ops-auth-tabs { grid-template-columns: 1fr; } }
  `;
  document.head.append(style);

  const gate=document.createElement('section');
  gate.id='ops-auth-gate';
  gate.className='ops-auth-gate';
  gate.innerHTML=`
    <div class="ops-auth-top">
      <div class="ops-auth-brand">
        <a href="index.html" aria-label="OPS Intelligence"><span class="ops-auth-logo"></span></a>
        <a class="ops-auth-back" href="index.html" data-auth-t="back"></a>
      </div>
      <select data-language aria-label="Language / Dil / Sprache" style="width:auto;border:1px solid #e0d8cc;background:#fff;border-radius:7px;padding:7px;color:#2c2a25">
        <option value="tr">TR</option><option value="en">EN</option><option value="de">DE</option>
      </select>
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
        <button type="button" class="ops-auth-tab" data-auth-tab="forgot" data-auth-t="forgot"></button>
      </div>
      <form class="ops-auth-form" id="ops-form-login">
        <label><span data-auth-t="email"></span><input type="email" name="email" autocomplete="email" required maxlength="254"></label>
        <label><span data-auth-t="password"></span><input type="password" name="password" autocomplete="current-password" required minlength="6" maxlength="72"></label>
        <div class="ops-auth-inline"><button type="button" class="ops-auth-link" id="ops-forgot-inline" data-auth-t="forgotLink"></button></div>
        <p class="ops-auth-msg" id="ops-msg-login" role="alert"></p>
        <button type="submit" class="ops-auth-submit" data-auth-t="loginBtn"></button>
      </form>
      <form class="ops-auth-form" id="ops-form-register">
        <label><span data-auth-t="name"></span><input type="text" name="name" autocomplete="name" required maxlength="100"></label>
        <label><span data-auth-t="email"></span><input type="email" name="email" autocomplete="email" required maxlength="254"></label>
        <label><span data-auth-t="password"></span><input type="password" name="password" autocomplete="new-password" required minlength="6" maxlength="72"></label>
        <p class="ops-auth-msg" id="ops-msg-register" role="alert"></p>
        <button type="submit" class="ops-auth-submit" data-auth-t="registerBtn"></button>
      </form>
      <form class="ops-auth-form" id="ops-form-forgot">
        <label><span data-auth-t="email"></span><input type="email" name="email" autocomplete="email" required maxlength="254"></label>
        <p class="ops-auth-msg" id="ops-msg-forgot" role="status"></p>
        <button type="submit" class="ops-auth-submit" data-auth-t="forgotBtn"></button>
      </form>
      <form class="ops-auth-form" id="ops-form-reset">
        <label><span data-auth-t="newPass"></span><input type="password" name="new_password" autocomplete="new-password" required minlength="6" maxlength="72"></label>
        <label><span data-auth-t="confirmPass"></span><input type="password" name="confirm_password" autocomplete="new-password" required minlength="6" maxlength="72"></label>
        <p class="ops-auth-msg" id="ops-msg-reset" role="status"></p>
        <button type="submit" class="ops-auth-submit" data-auth-t="resetBtn"></button>
        <div class="ops-auth-inline" style="justify-content:center;margin-top:12px"><button type="button" class="ops-auth-link" id="ops-back-login" data-auth-t="backToLogin"></button></div>
      </form>
      <p class="ops-auth-legal" id="ops-auth-legal"></p>
    </div>
  `;
  document.body.prepend(gate);

  let topWrap=null,sideAcctBox=null;
  function openAddAccountModal(){
    const banner=document.getElementById('ops-auth-session');
    if(banner&&currentUser){banner.hidden=false;}
    setTab('login');
    lockDashboard();
  }

  async function switchToAccount(email){
    const saved=loadSavedAccounts().find(x=>x.email===email);
    if(!saved)return;
    token=saved.token;
    sessionStorage.setItem(sessionKey,token);
    localStorage.setItem(localKey,token);
    await verifySession(false);
  }

  function renderWorkspaceControls(){
    const w=lang();
    const accounts=loadSavedAccounts();
    const topRight=document.querySelector('header.top .topright');
    if(topRight){
      if(!topWrap){
        topWrap=document.createElement('div');
        topWrap.className='ops-top-acct-wrap';
        const avatar=topRight.querySelector('.avatar');
        if(avatar)topRight.insertBefore(topWrap,avatar);
        else topRight.append(topWrap);
      }
      topWrap.replaceChildren();
      if(accounts.length){
        const sel=document.createElement('select');
        sel.className='ops-top-select';
        sel.setAttribute('aria-label',w.switchCompanyLabel);
        for(const acc of accounts){
          const opt=document.createElement('option');
          opt.value=acc.email;
          opt.textContent=acc.store?(acc.name+' · '+acc.store):(acc.name+' · '+acc.email);
          if(currentUser&&currentUser.email===acc.email)opt.selected=true;
          sel.append(opt);
        }
        const addOpt=document.createElement('option');
        addOpt.value='__add__';
        addOpt.textContent=w.addAccountBtn;
        sel.append(addOpt);
        sel.onchange=()=>{
          if(sel.value==='__add__'){openAddAccountModal();}
          else{switchToAccount(sel.value);}
        };
        topWrap.append(sel);
      }
      const addBtn=document.createElement('button');
      addBtn.type='button';
      addBtn.className='ops-top-btn';
      addBtn.textContent=w.addAccountBtn;
      addBtn.onclick=openAddAccountModal;
      topWrap.append(addBtn);

      if(currentUser&&currentUser.is_admin){
        const adm=document.createElement('a');
        adm.href='admin.html';
        adm.className='ops-top-btn';
        adm.style.background='#171611';
        adm.style.color='#e8b84b';
        adm.style.borderColor='#171611';
        adm.textContent=w.adminLink;
        topWrap.append(adm);
      }

      const outBtn=document.createElement('button');
      outBtn.type='button';
      outBtn.className='ops-top-btn danger';
      outBtn.textContent=w.logoutBtn;
      outBtn.onclick=()=>signOut(true);
      topWrap.append(outBtn);
    }

    const sideBottom=document.querySelector('aside .side-bottom');
    const aside=document.querySelector('aside');
    if(aside&&sideBottom){
      if(!sideAcctBox){
        sideAcctBox=document.createElement('div');
        sideAcctBox.className='ops-side-acct';
        aside.insertBefore(sideAcctBox,sideBottom);
      }
      sideAcctBox.replaceChildren();
      const lbl=document.createElement('div');
      lbl.className='ops-side-acct-label';
      lbl.textContent=w.switchCompanyLabel;
      sideAcctBox.append(lbl);

      if(currentUser){
        const nameEl=document.createElement('div');
        nameEl.className='ops-side-acct-name';
        nameEl.textContent=currentUser.name||currentUser.email||'';
        const activeSaved=accounts.find(x=>x.email===currentUser.email);
        const subEl=document.createElement('div');
        subEl.className='ops-side-acct-sub';
        const storeTxt=(activeSaved&&activeSaved.store)||w.noStore;
        subEl.textContent=`${currentUser.email} · ${w.planLabel}: ${currentUser.plan||'free'} · ${storeTxt}`;
        sideAcctBox.append(nameEl,subEl);
      }

      if(accounts.length){
        const listEl=document.createElement('div');
        listEl.className='ops-side-acct-list';
        for(const acc of accounts){
          const row=document.createElement('div');
          row.className='ops-side-acct-item'+(currentUser&&currentUser.email===acc.email?' active':'');
          const pick=document.createElement('button');
          pick.type='button';
          pick.className='ops-side-acct-pick';
          pick.textContent=acc.store?`${acc.name} (${acc.store})`:acc.email;
          pick.title=acc.email;
          pick.onclick=()=>switchToAccount(acc.email);
          const del=document.createElement('button');
          del.type='button';
          del.className='ops-side-acct-del';
          del.textContent='×';
          del.title=w.removeAccount;
          del.onclick=()=>removeSavedAccount(acc.email);
          row.append(pick,del);
          listEl.append(row);
        }
        sideAcctBox.append(listEl);
      }

      const actions=document.createElement('div');
      actions.className='ops-side-acct-actions';
      const addSide=document.createElement('button');
      addSide.type='button';
      addSide.className='ops-side-add';
      addSide.textContent=w.addAccountBtn;
      addSide.onclick=openAddAccountModal;
      const outSide=document.createElement('button');
      outSide.type='button';
      outSide.className='ops-side-logout';
      outSide.textContent=w.logoutBtn;
      outSide.onclick=()=>signOut(true);
      actions.append(addSide);
      if(currentUser&&currentUser.is_admin){
        const admSide=document.createElement('a');
        admSide.href='admin.html';
        admSide.textContent=w.adminLink;
        admSide.style.cssText='display:block;text-align:center;text-decoration:none;border-radius:7px;padding:8px 10px;font-size:12px;font-weight:700;background:#d3a64c;color:#171510;';
        actions.append(admSide);
      }
      actions.append(outSide);
      sideAcctBox.append(actions);
    }
  }

  function renderText(){
    const w=lang();
    gate.querySelectorAll('[data-auth-t]').forEach(el=>el.textContent=w[el.dataset.authT]||'');
    gate.querySelector('[data-auth-heading]').textContent=activeTab==='reset'?w.resetTitle:w.title;
    gate.querySelector('[data-auth-sub]').textContent=activeTab==='reset'?w.resetSub:w.sub;
    gate.querySelector('#ops-auth-legal').innerHTML=w.legal;
    const sel=gate.querySelector('[data-language]');
    if(sel)sel.value=localStorage.getItem('ops-language')||'tr';
    if(currentUser){
      gate.querySelector('.ops-auth-session-text').innerHTML=`${w.signedAs} <strong>${escHtml(currentUser.email||'')}</strong>`;
    }
    renderWorkspaceControls();
  }

  function escHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

  function setMsg(id,text,isOk){
    const el=document.getElementById(id);
    if(!el)return;
    el.textContent=text||'';
    el.className='ops-auth-msg '+(text?(isOk?'ok':'err'):'');
  }

  function setTab(tab){
    activeTab=tab;
    const tabsWrap=document.getElementById('ops-auth-tabs');
    if(tabsWrap)tabsWrap.hidden=(tab==='reset');
    gate.querySelectorAll('[data-auth-tab]').forEach(b=>b.classList.toggle('active',b.dataset.authTab===tab));
    ['login','register','forgot','reset'].forEach(t=>{
      const f=document.getElementById('ops-form-'+t);
      if(f)f.classList.toggle('active',t===tab);
    });
    ['ops-msg-login','ops-msg-register','ops-msg-forgot','ops-msg-reset'].forEach(id=>setMsg(id,''));
    if(tab==='reset'&&!resetToken)setMsg('ops-msg-reset',lang().invalidLink,false);
    renderText();
  }

  function unlockDashboard(user){
    currentUser=user||currentUser;
    saveCurrentAccount(currentUser,token);
    if(typeof window.opsSetAccountStorageKey==='function'&&currentUser&&currentUser.email){
      window.opsSetAccountStorageKey('ops-items:'+currentUser.email);
    }
    document.documentElement.classList.remove('ops-auth-locked');
    gate.hidden=true;
    const avatar=document.querySelector('header.top .avatar');
    if(avatar&&currentUser){
      avatar.textContent=((currentUser.name||currentUser.email||'O').trim()[0]||'O').toUpperCase();
    }
    renderWorkspaceControls();
    if(isShopifyCallback&&typeof window.go==='function'){window.go('connections');}
    document.dispatchEvent(new CustomEvent('ops-auth-changed',{detail:{token,user:currentUser}}));
  }

  function lockDashboard(){
    document.documentElement.classList.add('ops-auth-locked');
    gate.hidden=false;
    renderText();
  }

  function signOut(clearAllToken){
    if(clearAllToken&&currentUser&&currentUser.email){
      persistSavedAccounts(loadSavedAccounts().filter(x=>x.email!==currentUser.email));
    }
    token='';currentUser=null;
    sessionStorage.removeItem(sessionKey);
    localStorage.removeItem(localKey);
    document.getElementById('ops-auth-session').hidden=true;
    setTab('login');
    lockDashboard();
    document.dispatchEvent(new CustomEvent('ops-auth-changed',{detail:{token:'',user:null}}));
  }

  async function apiPost(path,body){
    const res=await fetch(api+path,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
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
    if(!token){lockDashboard();return;}
    try{
      const res=await fetch(api+'/auth/me',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
      const data=await res.json().catch(()=>({}));
      if(!res.ok||!data.user){
        if([401,403,404].includes(res.status)){
          token='';sessionStorage.removeItem(sessionKey);localStorage.removeItem(localKey);
        }
        document.getElementById('ops-auth-session').hidden=true;
        lockDashboard();
        return;
      }
      currentUser=data.user;
      saveCurrentAccount(currentUser,token);
      if(showBannerOnly){
        document.getElementById('ops-auth-session').hidden=false;
        lockDashboard();
      }else{
        unlockDashboard(currentUser);
      }
    }catch{
      lockDashboard();
    }
  }

  gate.querySelectorAll('[data-auth-tab]').forEach(btn=>btn.onclick=()=>setTab(btn.dataset.authTab));
  document.getElementById('ops-forgot-inline').onclick=()=>setTab('forgot');
  document.getElementById('ops-back-login').onclick=()=>{
    history.replaceState(null,'',url.pathname+'?auth=login');
    setTab('login');
  };
  document.getElementById('ops-auth-cont').onclick=()=>unlockDashboard(currentUser);
  document.getElementById('ops-auth-switch').onclick=()=>signOut(false);

  document.getElementById('ops-form-login').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    const f=e.target,email=f.email.value.trim(),password=f.password.value;
    setMsg('ops-msg-login','');busy=true;
    const btn=f.querySelector('.ops-auth-submit');btn.disabled=true;btn.textContent=lang().wait;
    try{
      const d=await apiPost('/auth/login',{email,password});
      if(!d.token)throw Error(lang().genericErr);
      token=d.token;sessionStorage.setItem(sessionKey,token);localStorage.setItem(localKey,token);
      f.password.value='';
      if(requestedAuth)history.replaceState(null,'',url.pathname);
      unlockDashboard(d.user||{email});
    }catch(err){setMsg('ops-msg-login',err.message,false);}
    finally{busy=false;btn.disabled=false;renderText();}
  };

  document.getElementById('ops-form-register').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    const f=e.target,name=f.name.value.trim(),email=f.email.value.trim(),password=f.password.value;
    if(password.length<6){setMsg('ops-msg-register',lang().shortPass,false);return;}
    setMsg('ops-msg-register','');busy=true;
    const btn=f.querySelector('.ops-auth-submit');btn.disabled=true;btn.textContent=lang().wait;
    try{
      const d=await apiPost('/auth/register',{name,email,password});
      if(!d.token)throw Error(lang().genericErr);
      token=d.token;sessionStorage.setItem(sessionKey,token);localStorage.setItem(localKey,token);
      f.password.value='';
      if(requestedAuth)history.replaceState(null,'',url.pathname);
      unlockDashboard(d.user||{name,email});
    }catch(err){setMsg('ops-msg-register',err.message,false);}
    finally{busy=false;btn.disabled=false;renderText();}
  };

  document.getElementById('ops-form-forgot').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    const f=e.target,email=f.email.value.trim();
    if(!email||!email.includes('@')){setMsg('ops-msg-forgot',lang().badEmail,false);return;}
    setMsg('ops-msg-forgot','');busy=true;
    const btn=f.querySelector('.ops-auth-submit');btn.disabled=true;btn.textContent=lang().wait;
    try{
      await apiPost('/auth/forgot-password',{email});
      setMsg('ops-msg-forgot',lang().forgotOk,true);
    }catch(err){setMsg('ops-msg-forgot',err.message,false);}
    finally{busy=false;btn.disabled=false;renderText();}
  };

  document.getElementById('ops-form-reset').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    const f=e.target,p1=f.new_password.value,p2=f.confirm_password.value;
    if(!resetToken){setMsg('ops-msg-reset',lang().invalidLink,false);return;}
    if(p1.length<6){setMsg('ops-msg-reset',lang().shortPass,false);return;}
    if(p1!==p2){setMsg('ops-msg-reset',lang().mismatch,false);return;}
    setMsg('ops-msg-reset','');busy=true;
    const btn=f.querySelector('.ops-auth-submit');btn.disabled=true;btn.textContent=lang().wait;
    try{
      await apiPost('/auth/reset-password',{token:resetToken,new_password:p1});
      resetToken='';f.reset();
      setMsg('ops-msg-reset',lang().resetOk,true);
      setTimeout(()=>setTab('login'),1300);
    }catch(err){setMsg('ops-msg-reset',err.message,false);}
    finally{busy=false;btn.disabled=false;renderText();}
  };

  document.addEventListener('ops-language-change',renderText);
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
