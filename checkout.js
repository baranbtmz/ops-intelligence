(()=>{
  const api='https://ops-intelligence-production.up.railway.app';
  const words={
    tr:{title:'Aboneliğe devam et',intro:'Ödeme aylık ABD doları üzerinden Stripe ile alınır. Mevcut panel örnek veriler kullanır; Shopify bağlantısı ve plan özellikleri henüz etkin değildir.',register:'Hesap oluştur',login:'Giriş yap',forgotLink:'Şifremi unuttum?',backToLogin:'← Giriş ekranına dön',name:'Adınız',email:'E-posta',password:'Şifre',submit:'Stripe ödeme ekranına geç',forgotSubmit:'Sıfırlama bağlantısı gönder',forgotSent:'Bu e-posta ile kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderildi.',close:'Kapat',wait:'İşleniyor…',error:'İşlem tamamlanamadı. Bilgilerinizi kontrol edip tekrar deneyin.',badLogin:'E-posta veya şifre hatalı.',exists:'Bu e-posta zaten kayıtlı. Giriş yapmayı deneyin.',duplicate:'Etkin bir abonelik bulundu. Yeniden ödeme başlatılmadı.',invalid:'Stripe ödeme adresi doğrulanamadı.',returned:'Stripe ödeme ekranından döndünüz. Üyelik durumunun güncellenmesi biraz zaman alabilir.',cancelled:'Ödeme işlemi tamamlanmadı.',terms:'Devam ederek kullanım koşullarını ve gizlilik bildirimini okuyabilirsiniz.'},
    en:{title:'Continue to subscription',intro:'Stripe bills monthly in USD. The current dashboard uses sample data; Shopify sync and plan features are not yet active.',register:'Create account',login:'Sign in',forgotLink:'Forgot password?',backToLogin:'← Back to sign in',name:'Your name',email:'Email',password:'Password',submit:'Continue to Stripe',forgotSubmit:'Send reset link',forgotSent:'If an account exists for that email, a password reset link has been sent.',close:'Close',wait:'Please wait…',error:'Unable to continue. Check your details and try again.',badLogin:'Incorrect email or password.',exists:'This email is already registered. Try signing in.',duplicate:'An active subscription already exists. No new checkout was started.',invalid:'The Stripe checkout address could not be verified.',returned:'You returned from Stripe. Your membership status may take a moment to update.',cancelled:'Checkout was not completed.',terms:'You can review the terms of use and privacy notice before continuing.'},
    de:{title:'Zum Abonnement',intro:'Stripe rechnet monatlich in US-Dollar ab. Das Dashboard nutzt Beispieldaten; Shopify-Synchronisierung und Tarifleistungen sind noch nicht aktiv.',register:'Konto erstellen',login:'Anmelden',forgotLink:'Passwort vergessen?',backToLogin:'← Zurück zur Anmeldung',name:'Ihr Name',email:'E-Mail',password:'Passwort',submit:'Weiter zu Stripe',forgotSubmit:'Link senden',forgotSent:'Wenn ein Konto zu dieser E-Mail existiert, wurde ein Link zum Zurücksetzen gesendet.',close:'Schließen',wait:'Bitte warten…',error:'Der Vorgang konnte nicht abgeschlossen werden. Bitte prüfen Sie Ihre Angaben.',badLogin:'E-Mail oder Passwort ist falsch.',exists:'Diese E-Mail ist bereits registriert. Bitte melden Sie sich an.',duplicate:'Ein aktives Abonnement besteht bereits. Es wurde keine neue Zahlung gestartet.',invalid:'Die Stripe-Zahlungsadresse konnte nicht überprüft werden.',returned:'Sie sind von Stripe zurückgekehrt. Die Aktualisierung Ihres Abonnements kann kurz dauern.',cancelled:'Die Zahlung wurde nicht abgeschlossen.',terms:'Sie können vor dem Fortfahren die Nutzungsbedingungen und den Datenschutzhinweis lesen.'}
  };
  const lang=()=>words[localStorage.getItem('ops-language')]||words.tr;
  let plan='starter',mode='register',busy=false;
  const dialog=document.createElement('dialog');dialog.className='ops-checkout';
  dialog.innerHTML='<form method="dialog"><button class="ops-checkout-close" type="button" aria-label="Close">×</button><h2></h2><p class="ops-checkout-intro"></p><div class="ops-checkout-tabs"><button type="button" data-mode="register"></button><button type="button" data-mode="login"></button></div><label data-name><span></span><input name="name" autocomplete="name" maxlength="100"></label><label><span data-email></span><input name="email" type="email" autocomplete="email" required maxlength="254"></label><label data-password-wrap><span data-password></span><input name="password" type="password" autocomplete="new-password" required minlength="6" maxlength="72"></label><div class="ops-checkout-inline" data-forgot-row><button type="button" class="ops-checkout-link" data-mode-link="forgot"></button></div><p class="ops-checkout-terms"></p><p class="ops-checkout-error" role="alert"></p><p class="ops-checkout-success" role="status"></p><button class="ops-checkout-submit" type="submit"></button><div class="ops-checkout-inline ops-checkout-inline-center" data-back-row><button type="button" class="ops-checkout-link" data-mode-link="login"></button></div><p><a href="legal.html#terms">Terms</a> · <a href="legal.html#privacy">Privacy</a></p></form>';
  const style=document.createElement('style');style.textContent='.ops-checkout{border:0;border-radius:16px;padding:24px;max-width:480px;width:calc(100% - 32px);max-height:calc(100dvh - 32px);overflow:auto;box-shadow:0 20px 80px #0005;color:#24221e}.ops-checkout::backdrop{background:#12110dcc}.ops-checkout h2{margin:0 35px 8px 0;font:700 25px system-ui}.ops-checkout p{line-height:1.5;color:#655f54}.ops-checkout-close{float:right;border:0;background:none;font-size:26px;cursor:pointer}.ops-checkout-tabs{display:flex;gap:8px;margin:16px 0}.ops-checkout-tabs[hidden],.ops-checkout-inline[hidden]{display:none!important}.ops-checkout-tabs button{flex:1;border:1px solid #ddd4c5;background:#fff;padding:10px 8px;border-radius:8px;cursor:pointer;font-size:13px}.ops-checkout-tabs button[aria-pressed=true]{background:#171613;color:#fff}.ops-checkout label{display:block;font-weight:600;margin:12px 0}.ops-checkout label[hidden]{display:none!important}.ops-checkout label span{display:block;font-size:14px;margin-bottom:6px}.ops-checkout input{width:100%;padding:12px;border:1px solid #d7d1c7;border-radius:8px;font:inherit}.ops-checkout-inline{display:flex;justify-content:flex-end;margin-top:6px}.ops-checkout-inline-center{justify-content:center;margin-top:12px}.ops-checkout-link{border:0;background:none;padding:0;color:#8b6522;font-size:13px;font-weight:600;cursor:pointer}.ops-checkout-link:hover{color:#171510;text-decoration:underline}.ops-checkout-submit{width:100%;padding:13px;border:0;border-radius:8px;background:#c99b47;font-weight:700;cursor:pointer}.ops-checkout-error{color:#a02f2f!important}.ops-checkout-success{color:#2f6b3e!important}.ops-checkout-terms{font-size:13px}.ops-checkout a{color:#745524}';document.head.append(style);document.body.append(dialog);
  const form=dialog.querySelector('form'),error=dialog.querySelector('.ops-checkout-error'),success=dialog.querySelector('.ops-checkout-success'),submit=dialog.querySelector('.ops-checkout-submit');
  function render(){
    const w=lang();
    dialog.querySelector('h2').textContent=w.title+' · '+plan[0].toUpperCase()+plan.slice(1);
    dialog.querySelector('.ops-checkout-intro').textContent=w.intro;
    dialog.querySelector('[data-mode=register]').textContent=w.register;
    dialog.querySelector('[data-mode=login]').textContent=w.login;
    dialog.querySelector('[data-mode-link=forgot]').textContent=w.forgotLink;
    dialog.querySelector('[data-mode-link=login]').textContent=w.backToLogin;
    dialog.querySelector('[data-name] span').textContent=w.name;
    dialog.querySelector('[data-email]').textContent=w.email;
    dialog.querySelector('[data-password]').textContent=w.password;
    dialog.querySelector('.ops-checkout-terms').textContent=w.terms;
    submit.textContent=busy?w.wait:(mode==='forgot'?w.forgotSubmit:w.submit);
    submit.disabled=busy;
    dialog.querySelector('.ops-checkout-tabs').hidden=mode==='forgot';
    dialog.querySelector('[data-forgot-row]').hidden=mode!=='login';
    dialog.querySelector('[data-back-row]').hidden=mode!=='forgot';
    dialog.querySelector('[data-name]').hidden=mode!=='register';
    dialog.querySelector('[data-password-wrap]').hidden=mode==='forgot';
    form.elements.name.required=mode==='register';
    form.elements.password.required=mode!=='forgot';
    form.elements.password.minLength=6;
    form.elements.password.autocomplete=mode==='register'?'new-password':'current-password';
    for(const b of dialog.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-checkout-plan]');if(!b)return;const selected=b.dataset.checkoutPlan;if(!['starter','growth','scale'].includes(selected))return;plan=selected;mode='register';error.textContent='';success.textContent='';form.reset();render();dialog.showModal()});
  dialog.querySelector('.ops-checkout-close').onclick=()=>dialog.close();
  dialog.querySelectorAll('[data-mode],[data-mode-link]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode||b.dataset.modeLink;error.textContent='';success.textContent='';render()});
  async function call(path,body,token){const r=await fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok){const detail=typeof d.detail==='string'?d.detail:'';const w=lang();throw new Error(detail.includes('Incorrect email or password')?w.badLogin:detail.includes('already registered')?w.exists:detail.includes('already has an active')?w.duplicate:(detail||w.error))}return d}
  form.onsubmit=async e=>{
    e.preventDefault();
    if(busy)return;
    busy=true;error.textContent='';success.textContent='';render();
    try{
      const email=form.elements.email.value.trim();
      if(mode==='forgot'){
        await call('/auth/forgot-password',{email});
        success.textContent=lang().forgotSent;
        busy=false;render();
        return;
      }
      const password=form.elements.password.value;
      const pendingRef=(new URLSearchParams(location.search).get('ref')||localStorage.getItem('ops_pending_ref')||'').trim().toUpperCase();
      const payload=mode==='register'?{name:form.elements.name.value.trim(),email,password,referral_code:pendingRef}:{email,password};
      const auth=await call('/auth/'+(mode==='register'?'register':'login'),payload);
      if(!auth.token)throw new Error(lang().error);
      form.elements.password.value='';
      sessionStorage.setItem('ops_account_session',auth.token);
      localStorage.setItem('ops_token',auth.token);
      const result=await call('/payments/create-checkout',{plan,success_url:'https://opsintelligence.org/?payment=returned#pricing',cancel_url:'https://opsintelligence.org/?payment=cancelled#pricing'},auth.token);
      const target=new URL(result.checkout_url);
      if(target.protocol!=='https:'||target.hostname!=='checkout.stripe.com')throw new Error(lang().invalid);
      window.location.assign(target.href);
    }catch(err){
      error.textContent=err.message||lang().error;
      busy=false;render();
    }
  };
  const status=new URLSearchParams(location.search).get('payment');
  if(status==='returned'||status==='cancelled'){const alert=document.createElement('p');alert.setAttribute('role','status');alert.style.cssText='padding:14px 6%;background:#f6efe2;margin:0;color:#5d4b29';alert.textContent=status==='returned'?lang().returned:lang().cancelled;document.querySelector('header')?.after(alert);history.replaceState(null,'',location.pathname+location.hash)}
})();
