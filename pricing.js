(() => {
  const content = {
    tr: {
      nav: 'Fiyatlandırma',
      heading: 'İşinizle birlikte büyüyen planlar.',
      note: 'Tüm Shopify mağaza abonelikleri doğrudan Shopify App Pricing üzerinden onaylanır ve faturalandırılır. Başlangıç planı temel takip için sade tutulur; Growth ve Scale paketleri yapay zekâ ve ölçekleme araçlarıyla güçlendirilmiştir.',
      month: '/ ay',
      badge: 'Önerilen',
      button: 'Shopify ile Planı Başlat',
      foot: 'Tüm Shopify planları ve ücret onayları Shopify App Pricing üzerinden aylık USD olarak yönetilir.',
    },
    en: {
      nav: 'Pricing',
      heading: 'Plans that grow with your business.',
      note: 'All Shopify store subscriptions are approved and billed directly through Shopify App Pricing. Starter stays lean for essentials, while Growth and Scale unlock expanded AI copilots and multi-store tooling.',
      month: '/ month',
      badge: 'Recommended',
      button: 'Continue via Shopify App Pricing',
      foot: 'All Shopify app charges, upgrades, downgrades, and reinstall approvals are managed natively through Shopify App Pricing in USD.',
    },
    de: {
      nav: 'Preise',
      heading: 'Tarife, die mit Ihrem Geschäft wachsen.',
      note: 'Alle Shopify-Shop-Abonnements werden direkt über Shopify App Pricing genehmigt und abgerechnet. Starter bleibt schlank für den Einstieg, während Growth und Scale erweiterte KI-Werkzeuge freischalten.',
      month: '/ Monat',
      badge: 'Empfohlen',
      button: 'Über Shopify App Pricing fortfahren',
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
    .pricing-grid{display:grid;grid-template-columns:1fr 1.12fr 1fr;margin-top:44px;align-items:center}
    .price-card{background:var(--ops-surface);padding:32px 30px;display:flex;flex-direction:column;min-width:0;border:1px solid var(--od-line)}
    .price-card:first-child{border-radius:26px 0 0 26px;border-right:0}
    .price-card:last-child{border-radius:0 26px 26px 0;border-left:0}
    .price-card.featured{background:var(--finance-tint);border-color:transparent;border-radius:28px;padding:44px 34px;box-shadow:var(--od-lift)}
    .price-card h3{font-size:19px;font-weight:600;margin:0}
    .price-card .price{font:500 50px/1 var(--ops-font-serif);letter-spacing:-.03em;margin:20px 0 0}
    .price-card .price small{font:400 15px/1 var(--ops-font-sans);letter-spacing:0;color:var(--ops-muted)}
    .price-card ul{list-style:none;padding:0;line-height:1.5;margin:26px 0 30px;flex:1;font-size:15px}
    .price-card li{padding:9px 0 9px 26px;position:relative}
    .price-card li::before{content:'';position:absolute;left:2px;top:15px;width:11px;height:6px;border:solid var(--finance-mid);border-width:0 0 2px 2px;transform:rotate(-45deg)}
    .price-hl,.price-strong{font-weight:600}
    .price-hl{color:var(--finance-ink)}
    .price-card p{line-height:1.5;color:var(--ops-muted);margin:4px 0 0;font-size:15px}
    .price-note{max-width:70ch;margin-top:18px;line-height:1.6;color:var(--ops-muted)}
    .price-badge{align-self:flex-start;background:var(--ops-surface);color:var(--finance-ink);font-size:13px;font-weight:600;border-radius:99px;padding:5px 12px;margin-bottom:16px}
    @media(max-width:900px){.pricing-grid{grid-template-columns:1fr;gap:14px}.price-card,.price-card:first-child,.price-card:last-child{border:1px solid var(--od-line);border-radius:24px;padding:28px 24px}.price-card.featured{order:-1;border-color:transparent;padding:32px 24px}}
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
        ${window.opsPlanCards('site', lang).map((p, i) => `
          <article class="price-card ${i === 1 ? 'featured' : ''}">
            ${i === 1 ? `<div class="price-badge">${x.badge}</div>` : ''}
            <h3>${p.name}</h3>
            <p>${p.for}</p>
            <div class="price">$${p.price} USD <small>${x.month}</small></div>
            <ul>${p.items.map((f) => `<li>${f}</li>`).join('')}</ul>
            <button class="btn ${i === 1 ? 'gold' : 'line'}" type="button" data-checkout-plan="${p.key}">${x.button}</button>
          </article>
        `).join('')}
      </div>
      <p class="price-note">${x.foot}</p>
    `;
  }

  render();
  document.addEventListener('ops-language-change', render);
  document.addEventListener('ops-fx-change', render);
})();
