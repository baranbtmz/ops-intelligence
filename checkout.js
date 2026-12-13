(() => {
  const BACKEND = 'https://ops-intelligence-production.up.railway.app';
  const labels = {
    tr: {
      title: 'Shopify App Pricing ile Başla',
      sub: 'Plan seçiminizi Shopify App Store kurallarına uygun şekilde doğrudan Shopify yönetici paneliniz üzerinden onaylayın.',
      shopLabel: 'Shopify mağaza adresiniz',
      shopPlaceholder: 'magaza-adiniz.myshopify.com',
      shopHint: 'Örnek: aurellia.myshopify.com — Bağlantı sonrası plan onay ekranı doğrudan Shopify içinde açılır.',
      go: 'Shopify’a Bağlan ve Onayla →',
      invalidShop: 'Lütfen geçerli bir Shopify mağaza adı veya .myshopify.com adresi girin.',
      loginPrompt: 'Diğer pazaryeri hesabınızla zaten kayıtlı mısınız?',
      loginLink: 'Çalışma Alanına Giriş Yap →',
      termsPrefix: 'Devam ederek ',
      terms: 'Kullanım Koşulları',
      and: ' ve ',
      privacy: 'Gizlilik Bildirimi',
      termsSuffix: ' metinlerini inceleyebilirsiniz.',
    },
    en: {
      title: 'Continue with Shopify App Pricing',
      sub: 'Approve and manage your monthly plan directly inside Shopify Admin via Shopify App Pricing.',
      shopLabel: 'Your Shopify store domain',
      shopPlaceholder: 'your-store.myshopify.com',
      shopHint: 'Example: aurellia.myshopify.com — After connecting, your plan charge approval opens natively in Shopify.',
      go: 'Connect Shopify & Approve Plan →',
      invalidShop: 'Please enter a valid Shopify store handle or .myshopify.com domain.',
      loginPrompt: 'Already using OPS Intelligence?',
      loginLink: 'Sign in to Workspace →',
      termsPrefix: 'By continuing, you agree to the ',
      terms: 'Terms',
      and: ' and ',
      privacy: 'Privacy Policy',
      termsSuffix: '.',
    },
    de: {
      title: 'Mit Shopify App Pricing fortfahren',
      sub: 'Genehmigen und verwalten Sie Ihren Tarif direkt im Shopify-Adminbereich über Shopify App Pricing.',
      shopLabel: 'Ihre Shopify-Shop-Domain',
      shopPlaceholder: 'ihr-shop.myshopify.com',
      shopHint: 'Beispiel: aurellia.myshopify.com — Nach dem Verbinden öffnet sich die Tarifbestätigung direkt in Shopify.',
      go: 'Shopify verbinden & Tarif bestätigen →',
      invalidShop: 'Bitte geben Sie eine gültige Shopify-Shop-Domain (.myshopify.com) ein.',
      loginPrompt: 'Bereits registriert?',
      loginLink: 'Zum Arbeitsbereich anmelden →',
      termsPrefix: 'Mit dem Fortfahren akzeptieren Sie ',
      terms: 'Nutzungsbedingungen',
      and: ' und ',
      privacy: 'Datenschutzerklärung',
      termsSuffix: '.',
    },
  };

  const lang = () => labels[document.documentElement.lang] ? document.documentElement.lang : 'en';
  const formatPlan = (plan) => ({ starter: 'Starter ($19/mo)', growth: 'Growth ($49/mo)', scale: 'Scale ($99/mo)' }[plan] || plan);

  function normalizeShop(raw) {
    let clean = String(raw || '').trim().toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '')
      .replace(/\s+/g, '');
    if (!clean) return '';
    if (!clean.includes('.')) clean = `${clean}.myshopify.com`;
    if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(clean)) return '';
    return clean;
  }

  const style = document.createElement('style');
  style.textContent = `
    .chk-back{position:fixed;inset:0;background:rgba(20,17,12,.58);display:none;align-items:center;justify-content:center;padding:20px;z-index:120}
    .chk-back.open{display:flex}
    .chk-box{background:#fff;border:1px solid #e3dbce;border-radius:18px;max-width:440px;width:100%;padding:28px;color:#1b1812;font-family:inherit;position:relative;box-shadow:0 24px 60px rgba(0,0,0,.2)}
    .chk-close{position:absolute;top:16px;right:18px;background:none;border:0;font-size:22px;cursor:pointer;color:#7a7060}
    .chk-box h3{margin:0 0 8px;font-size:21px;font-weight:700}
    .chk-sub{margin:0 0 18px;color:#62594a;font-size:13.5px;line-height:1.55}
    .chk-box label{display:block;font-size:12px;font-weight:600;margin:10px 0 6px}
    .chk-box input{width:100%;padding:11px 12px;border:1px solid #d9d0c1;border-radius:10px;font-size:14px;box-sizing:border-box}
    .chk-hint{font-size:12px;color:#6c6252;line-height:1.5;margin:8px 0 0}
    .chk-go{width:100%;margin-top:16px;padding:12px;border:0;border-radius:999px;background:#c8983c;color:#17140d;font-weight:700;font-size:14px;cursor:pointer}
    .chk-err{margin-top:10px;color:#9e2a2b;font-size:12.5px;min-height:18px}
    .chk-foot{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid #eee6d9;font-size:12px;color:#7a7060}
    .chk-foot a{color:#7a5a18;text-decoration:none;font-weight:600}
    .chk-legal{margin-top:10px;font-size:11.5px;color:#7a7060;line-height:1.5}
    .chk-legal a{color:#1b1812}
  `;
  document.head.append(style);

  const modal = document.createElement('div');
  modal.className = 'chk-back';
  document.body.append(modal);
  let selectedPlan = 'growth';

  function render() {
    const t = labels[lang()];
    modal.innerHTML = `
      <div class="chk-box" role="dialog" aria-modal="true">
        <button class="chk-close" type="button" aria-label="Close">×</button>
        <h3>${t.title} · ${formatPlan(selectedPlan)}</h3>
        <p class="chk-sub">${t.sub}</p>
        <form id="shopifyBillingForm">
          <label>${t.shopLabel}</label>
          <input name="shop" type="text" required autocomplete="off" placeholder="${t.shopPlaceholder}" />
          <p class="chk-hint">${t.shopHint}</p>
          <button class="chk-go" type="submit">${t.go}</button>
          <div class="chk-err"></div>
        </form>
        <div class="chk-legal">${t.termsPrefix}<a href="/terms" target="_blank" rel="noopener">${t.terms}</a>${t.and}<a href="/privacy" target="_blank" rel="noopener">${t.privacy}</a>${t.termsSuffix}</div>
        <div class="chk-foot">
          <span>${t.loginPrompt}</span>
          <a href="app.html?auth=login">${t.loginLink}</a>
        </div>
      </div>
    `;
    modal.querySelector('.chk-close').onclick = () => modal.classList.remove('open');
    modal.querySelector('#shopifyBillingForm').onsubmit = (e) => {
      e.preventDefault();
      const err = modal.querySelector('.chk-err');
      const shop = normalizeShop(e.target.shop.value);
      if (!shop) {
        err.textContent = t.invalidShop;
        return;
      }
      err.textContent = '';
      window.location.href = `${BACKEND}/shopify/install?shop=${encodeURIComponent(shop)}&plan=${encodeURIComponent(selectedPlan)}`;
    };
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-checkout-plan]');
    if (!btn) return;
    selectedPlan = btn.dataset.checkoutPlan || 'growth';
    render();
    modal.classList.add('open');
  });
})();
