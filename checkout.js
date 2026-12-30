(() => {
  const BACKEND = 'https://ops-intelligence-production.up.railway.app';
  const labels = {
    tr: {
      title: 'Shopify App Pricing ile Başla',
      sub: 'Plan seçiminizi Shopify App Store kurallarına uygun şekilde doğrudan Shopify yönetici paneliniz üzerinden onaylayın.',
      shopHint: 'Mağaza adresi yazman gerekmez. Plan onayı doğrudan Shopify içinde açılır.',
      go: 'Devam Et →',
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
      shopHint: 'No store address needed. The plan approval opens inside Shopify.',
      go: 'Continue →',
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
      shopHint: 'Keine Shop-Adresse nötig. Die Tarifbestätigung öffnet sich direkt in Shopify.',
      go: 'Weiter →',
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

  const style = document.createElement('style');
  style.textContent = `
    .chk-back{position:fixed;inset:0;background:rgba(20,17,12,.58);display:none;align-items:center;justify-content:center;padding:20px;z-index:120}
    .chk-back.open{display:flex}
    .chk-box{background:#fff;border:1px solid #e3dbce;border-radius:18px;max-width:440px;width:100%;padding:28px;color:#1b1812;font-family:inherit;position:relative;box-shadow:0 24px 60px rgba(0,0,0,.2)}
    .chk-close{position:absolute;top:16px;right:18px;background:none;border:0;font-size:22px;cursor:pointer;color:#7a7060}
    .chk-box h3{margin:0 0 8px;font-size:21px;font-weight:700}
    .chk-sub{margin:0 0 18px;color:#62594a;font-size:13.5px;line-height:1.55}
    .chk-hint{font-size:12px;color:#6c6252;line-height:1.5;margin:8px 0 0}
    .chk-go{display:block;box-sizing:border-box;text-align:center;text-decoration:none;width:100%;margin-top:16px;padding:12px;border:0;border-radius:999px;background:#c8983c;color:#17140d;font-weight:700;font-size:14px;cursor:pointer}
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
        <p class="chk-hint">${t.shopHint}</p>
        <a class="chk-go" href="${BACKEND}/shopify/install?plan=${encodeURIComponent(selectedPlan)}">${t.go}</a>
        <div class="chk-legal">${t.termsPrefix}<a href="/terms" target="_blank" rel="noopener">${t.terms}</a>${t.and}<a href="/privacy" target="_blank" rel="noopener">${t.privacy}</a>${t.termsSuffix}</div>
        <div class="chk-foot">
          <span>${t.loginPrompt}</span>
          <a href="app.html?auth=login">${t.loginLink}</a>
        </div>
      </div>
    `;
    modal.querySelector('.chk-close').onclick = () => modal.classList.remove('open');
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
