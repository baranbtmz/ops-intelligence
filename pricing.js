(() => {
  const content = {
    tr: {
      nav: 'Fiyatlandırma',
      heading: 'İşinizle birlikte büyüyen planlar.',
      note: 'Tüm Shopify mağaza abonelikleri doğrudan Shopify App Pricing üzerinden onaylanır ve faturalandırılır. Başlangıç planı temel takip için sade tutulur; Growth ve Scale paketleri yapay zekâ ve ölçekleme araçlarıyla güçlendirilmiştir.',
      month: '/ ay',
      badge: 'Önerilen',
      button: 'Shopify ile Planı Başlat',
      free: 'Ücretsiz başla',
      foot: 'Tüm Shopify planları ve ücret onayları Shopify App Pricing üzerinden aylık USD olarak yönetilir.',
    },
    en: {
      nav: 'Pricing',
      heading: 'Plans that grow with your business.',
      note: 'All Shopify store subscriptions are approved and billed directly through Shopify App Pricing. Starter stays lean for essentials, while Growth and Scale unlock expanded AI copilots and multi-store tooling.',
      month: '/ month',
      badge: 'Recommended',
      button: 'Continue via Shopify App Pricing',
      free: 'Start free',
      foot: 'All Shopify app charges, upgrades, downgrades, and reinstall approvals are managed natively through Shopify App Pricing in USD.',
    },
    de: {
      nav: 'Preise',
      heading: 'Tarife, die mit Ihrem Geschäft wachsen.',
      note: 'Alle Shopify-Shop-Abonnements werden direkt über Shopify App Pricing genehmigt und abgerechnet. Starter bleibt schlank für den Einstieg, während Growth und Scale erweiterte KI-Werkzeuge freischalten.',
      month: '/ Monat',
      badge: 'Empfohlen',
      button: 'Über Shopify App Pricing fortfahren',
      free: 'Kostenlos starten',
      foot: 'Alle Shopify-App-Gebühren, Upgrades und erneuten Genehmigungen nach Neuinstallation erfolgen nativ über Shopify App Pricing in USD.',
    },
  };

  const nav = document.querySelector('.navlinks');
  const anchor = nav?.querySelector('a[href="#pricing"]') || document.createElement('a');
  if (!anchor.parentElement) {
    anchor.href = '#pricing';
    nav?.append(anchor);
  }

  const section = document.createElement('section');
  section.id = 'pricing';
  section.className = 'block';
  document.querySelector('.cta').before(section);

  const style = document.createElement('style');
  style.textContent = `
    #pricing h2{max-width:16ch}
    .pricing-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-top:44px;align-items:stretch}
    .price-card{background:var(--ops-surface);padding:28px 24px;display:flex;flex-direction:column;min-width:0;border:1px solid var(--od-line);border-radius:26px}
    .price-card.featured{background:var(--finance-tint);border-color:transparent;box-shadow:var(--od-lift)}
    .price-top{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:30px}
    .price-card h3{font-size:19px;font-weight:600;margin:0}
    .price-card .price{font:500 44px/1 var(--ops-font-serif);letter-spacing:-.03em;margin:20px 0 0;white-space:nowrap}
    .price-card .price small{font:400 15px/1 var(--ops-font-sans);letter-spacing:0;color:var(--ops-muted)}
    .price-card ul{list-style:none;padding:0;line-height:1.5;margin:26px 0 30px;flex:1;font-size:15px}
    .price-card li{padding:9px 0 9px 26px;position:relative}
    .price-card li::before{content:'';position:absolute;left:2px;top:15px;width:11px;height:6px;border:solid var(--finance-mid);border-width:0 0 2px 2px;transform:rotate(-45deg)}
    .price-hl,.price-strong{font-weight:600}
    .price-hl{color:var(--finance-ink)}
    .price-card p{line-height:1.5;color:var(--ops-muted);margin:4px 0 0;font-size:15px;min-height:3em}
    .price-note{max-width:70ch;margin-top:18px;line-height:1.6;color:var(--ops-muted)}
    .price-badge{white-space:nowrap;background:var(--ops-surface);color:var(--finance-ink);font-size:13px;font-weight:600;border-radius:99px;padding:5px 12px}
    ${window.opsPlanTableCss}
    @media(max-width:1100px){.pricing-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:640px){.pricing-grid{grid-template-columns:1fr}.price-card p{min-height:0}.price-card .btn{white-space:normal;height:auto;min-height:48px;padding:12px 18px;line-height:1.35}}
  `;
  document.head.append(style);

  function render() {
    const lang = content[localStorage.getItem('ops-language')] ? localStorage.getItem('ops-language') : 'tr';
    const x = content[lang];
    anchor.textContent = x.nav;
    section.innerHTML = `
      <h2>${x.heading}</h2>
      <p class="price-note">${x.note}</p>
      <div class="pricing-grid">
        ${window.opsPlanCards('site', lang).map((p) => {
          const best = p.key === 'growth'; // by name, never by position
          return `
          <article class="price-card ${best ? 'featured' : ''}" data-plan="${p.key}">
            <div class="price-top"><h3>${p.name}</h3>${best ? `<div class="price-badge">${x.badge}</div>` : ''}</div>
            <p>${p.for}</p>
            <div class="price">$${p.price} <small>USD ${x.month}</small></div>
            <ul>${p.items.map((f) => `<li>${f}</li>`).join('')}</ul>
            ${p.key === 'free' ? `<a class="btn line" href="app.html?auth=register">${x.free}</a>` : `<button class="btn ${best ? 'gold' : 'line'}" type="button" data-checkout-plan="${p.key}">${x.button}</button>`}
          </article>`;
        }).join('')}
      </div>
      ${window.opsPlanTable(lang)}
      <p class="price-note">${x.foot}</p>
    `;
  }

  render();
  document.addEventListener('ops-language-change', render);
  document.addEventListener('ops-fx-change', render);
})();
