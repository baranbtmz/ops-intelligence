(() => {
  const API_BASE = 'https://ops-intelligence-production.up.railway.app';

  const WORDS = {
    tr: {
      navProfit: 'Ürünler & Katkı Kârı',
      eyebrow: 'Birim Ekonomisi & Katkı Kârı',
      title: 'Ürün maliyeti, kargo ve reklam sonrası sana kalan',
      sub: 'Her SKU için ürün maliyetini, ortalama kargoyu ve ödeme komisyonunu tanımlayın; Shopify, Trendyol, Amazon, Etsy, Hepsiburada siparişleri ve reklamlarla katkı kârını canlı görün.',
      refreshBtn: 'Canlı Verileri Şimdi Çek',
      noShopMsg: 'Canlı SKU kârlılığı ve Cohort analizi için Bağlantılar sekmesinden Shopify, Trendyol, Amazon, Etsy veya Hepsiburada mağazanızı bağlayın.',
      connectBtn: 'Mağaza / Pazaryeri Bağla →',
      kpiNetSales: 'Net Satışlar',
      kpiCogsFees: 'Ürün maliyeti + kargo + komisyon',
      kpiAds: 'Toplam Reklam Gideri',
      kpiNetProfit: 'Katkı Kârı',
      kpiYesterday: 'Dünkü Katkı Kârı',
      estWarn: 'ürünün maliyeti henüz tahmini. Kârın doğru hesaplansın diye tablodan gerçek maliyeti gir.',
      cfgTitle: 'Kârlılık Parametreleri (Kargo & Komisyon)',
      defCogsLbl: 'Varsayılan ürün maliyeti (%)',
      shipLbl: 'Sipariş Başı Kargo',
      gwPctLbl: 'Ödeme Komisyonu (%)',
      gwFixLbl: 'Sabit İşlem Ücreti',
      curLbl: 'Mağaza Para Birimi',
      saveCfgBtn: 'Ayarları Kaydet & Hesapla',
      skuTitle: 'Ürün ürün kârlılık',
      colSku: 'Ürün / SKU',
      colSold: 'Satılan',
      colRev: 'Brüt Ciro',
      colCost: 'Birim maliyet',
      colFees: 'Kargo + Komisyon',
      colProfit: 'Katkı Kârı',
      colMargin: 'Marj',
      saveSku: 'Kaydet',
      digestTitle: 'Günlük Otomatik "Dünkü Katkı Kârı & ROAS" Özeti',
      digestSub: 'Her sabah belirlediğiniz saatte dünkü sipariş, ciro, reklam harcaması ve katkı kârı özetini e-posta alın.',
      digestOn: 'Günlük sabah özet e-postasını aktif et',
      digestEmailLbl: 'Alıcı E-posta',
      digestHourLbl: 'Gönderim Saati (Türkiye UTC+3)',
      digestSaveBtn: 'Özet Ayarlarını Kaydet',
      digestNowBtn: 'Şimdi Test Özeti Gönder',
      cohortTitle: 'LTV & Cohort (Tekrar Satın Alma) Analizi',
      cohortSub: 'Müşterilerin ilk alışveriş ayına göre tekrar sipariş oranları ve yaşam boyu değeri (LTV).',
      avgLtv: 'Ort. Müşteri LTV',
      repeatRate: 'Tekrar Satın Alma',
      uniqCust: 'Benzersiz Müşteri',
      liveBadge: '✓ Canlı Mağaza Verisi',
      noConnTitle: 'Mağaza veya Pazaryeri Bağlı Değil',
      allChannelsLbl: 'Tüm Bağlı Kanallar',
      tabSkus: 'Ürünler & Maliyetler',
      tabArbitrage: 'Kanal Kârlılık Kıyaslama',
      tabForecast: 'Talep & Satış Tahmini',
      tabSim: 'İndirim & Başabaş Simülatörü',
      tabSettings: 'Kargo & Komisyon Ayarları',
      tabDigest: 'Sabah Özeti (Mail / Telegram / Slack)',
      working: 'İşleniyor…',
    },
    en: {
      navProfit: 'SKU & Contribution Profit',
      eyebrow: 'Unit Economics & Contribution Profit',
      title: 'Contribution profit after product cost, shipping, fees and ads.',
      sub: 'Configure per-SKU cost of goods, shipping, and fees to calculate contribution profit across Shopify, Amazon, Etsy, Trendyol, Hepsiburada & WooCommerce.',
      refreshBtn: 'Sync Live Data Now',
      noShopMsg: 'Connect Shopify, Amazon, Etsy, Trendyol, Hepsiburada, or WooCommerce from Connections to unlock live SKU profitability & Cohort LTV.',
      connectBtn: 'Connect Store / Marketplace →',
      kpiNetSales: 'Net Sales',
      kpiCogsFees: 'Product cost + shipping + fees',
      kpiAds: 'Total Ad Spend',
      kpiNetProfit: 'Contribution Profit',
      kpiYesterday: 'Yesterday Contribution Profit',
      estWarn: 'products still use an estimated cost. Enter exact unit costs below for precise contribution profit.',
      cfgTitle: 'Profit Settings (Shipping & Gateway Fees)',
      defCogsLbl: 'Default COGS (%)',
      shipLbl: 'Avg Shipping / Order',
      gwPctLbl: 'Gateway Fee (%)',
      gwFixLbl: 'Fixed Fee / Order',
      curLbl: 'Currency',
      saveCfgBtn: 'Save & Recalculate',
      skuTitle: 'SKU-Level Profitability',
      colSku: 'Product / SKU',
      colSold: 'Sold',
      colRev: 'Gross Rev',
      colCost: 'Unit Cost',
      colFees: 'Shipping + Fees',
      colProfit: 'Contribution Profit',
      colMargin: 'Margin',
      saveSku: 'Save',
      digestTitle: 'Daily "Yesterday Contribution Profit & ROAS" Email Digest',
      digestSub: 'Receive an automated morning email with yesterday orders, revenue, ad spend, ROAS, and contribution profit.',
      digestOn: 'Enable daily morning summary email',
      digestEmailLbl: 'Recipient Email',
      digestHourLbl: 'Delivery Hour (UTC)',
      digestSaveBtn: 'Save Digest Settings',
      digestNowBtn: 'Send Summary Now',
      cohortTitle: 'LTV & Cohort Retention Analysis',
      cohortSub: 'Customer repeat purchase rate and lifetime value grouped by first purchase month.',
      avgLtv: 'Avg Customer LTV',
      repeatRate: 'Repeat Rate',
      uniqCust: 'Unique Customers',
      liveBadge: '✓ Live Store Data',
      noConnTitle: 'No Store or Marketplace Connected',
      allChannelsLbl: 'All Connected Channels',
      tabSkus: 'Products & Costs',
      tabArbitrage: 'Channel Arbitrage',
      tabForecast: 'Demand & Sales Forecast',
      tabSim: 'Discount Break-Even',
      tabSettings: 'Shipping & Fee Settings',
      tabDigest: 'Morning Digest (Email / Telegram / Slack)',
      working: 'Working…',
    },
    de: {
      navProfit: 'SKU & Deckungsbeitrag',
      eyebrow: 'Stückkosten & Deckungsbeitrag',
      title: 'Deckungsbeitrag nach Warenkosten, Versand und Werbung.',
      sub: 'Definieren Sie Produktkosten (COGS), Versand und Gebühren für den Deckungsbeitrag über Shopify, Amazon, Etsy, Trendyol, Hepsiburada & WooCommerce.',
      refreshBtn: 'Live-Daten laden',
      noShopMsg: 'Verbinden Sie Shopify, Amazon, Etsy, Trendyol, Hepsiburada oder WooCommerce unter Verbindungen für Live-SKU-Gewinne.',
      connectBtn: 'Shop / Marktplatz verbinden →',
      kpiNetSales: 'Nettoumsatz',
      kpiCogsFees: 'Warenkosten + Versand + Gebühren',
      kpiAds: 'Werbeausgaben',
      kpiNetProfit: 'Deckungsbeitrag',
      kpiYesterday: 'Gewinn Gestern',
      estWarn: 'SKUs nutzen noch den geschätzten Standard-COGS-Satz.',
      cfgTitle: 'Gewinn-Parameter (Versand & Gebühren)',
      defCogsLbl: 'Standard-COGS (%)',
      shipLbl: 'Versand / Bestellung',
      gwPctLbl: 'Zahlungsgebühr (%)',
      gwFixLbl: 'Fixgebühr / Bestellung',
      curLbl: 'Währung',
      saveCfgBtn: 'Speichern & Berechnen',
      skuTitle: 'SKU-Rentabilität',
      colSku: 'Produkt / SKU',
      colSold: 'Verkauft',
      colRev: 'Brutto',
      colCost: 'Stückkosten',
      colFees: 'Versand + Gebühren',
      colProfit: 'Deckungsbeitrag',
      colMargin: 'Marge',
      saveSku: 'Speichern',
      digestTitle: 'Tägliche "Gewinn & ROAS" Zusammenfassung per E-Mail',
      digestSub: 'Erhalten Sie jeden Morgen den automatischen Bericht zu Bestellungen, Werbekosten und Deckungsbeitrag.',
      digestOn: 'Täglichen Morgenbericht aktivieren',
      digestEmailLbl: 'Empfänger-E-Mail',
      digestHourLbl: 'Sendezeit (UTC)',
      digestSaveBtn: 'Bericht speichern',
      digestNowBtn: 'Jetzt Testbericht senden',
      cohortTitle: 'LTV & Kohortenanalyse',
      cohortSub: 'Wiederkaufrate und Customer Lifetime Value nach erstem Bestellmonat.',
      avgLtv: 'Ø Kunden-LTV',
      repeatRate: 'Wiederkaufrate',
      uniqCust: 'Eindeutige Kunden',
      liveBadge: '✓ Live-Shop-Daten',
      noConnTitle: 'Kein Shop oder Marktplatz verbunden',
      allChannelsLbl: 'Alle verbundenen Kanäle',
      tabSkus: 'Produkte & Kosten',
      tabArbitrage: 'Kanal-Arbitrage',
      tabForecast: 'Nachfrageprognose',
      tabSim: 'Rabatt-Simulator',
      tabSettings: 'Versand & Gebühren',
      tabDigest: 'Morgenbericht (E-Mail / Telegram / Slack)',
      working: 'Wird verarbeitet…',
    },
  };

  function w() {
    return WORDS[localStorage.getItem('ops-language') || 'tr'] || WORDS.tr;
  }
  function tr3(tr, en, de) {
    return ({ tr, en, de })[localStorage.getItem('ops-language') || 'tr'] || tr;
  }
  function getToken() {
    try {
      return (typeof window.opsAuthToken === 'function' && window.opsAuthToken()) || sessionStorage.getItem('ops_account_session') || localStorage.getItem('ops_token') || '';
    } catch { return ''; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  // Store entries are described in Turkish by the server; only these fixed words need translating.
  const ledgerText = (d) => String(d || '')
    .replace(/Sipariş(?= #)/, tr3('Sipariş', 'Order', 'Bestellung'))
    .replace(/^İade \/ İptal/, tr3('İade / İptal', 'Return / Cancellation', 'Retoure / Storno'))
    .replace(/^Reklam(?= \()/, tr3('Reklam', 'Ads', 'Werbung'));
  window.opsLedgerText = ledgerText;
  const numLocale = () => ({ en: 'en-US', de: 'de-DE' })[localStorage.getItem('ops-language')] || 'tr-TR';
  // The server names the strongest day and the confidence in Turkish.
  const DAY_NAMES = { Pazartesi: ['Monday', 'Montag'], Salı: ['Tuesday', 'Dienstag'], Çarşamba: ['Wednesday', 'Mittwoch'], Perşembe: ['Thursday', 'Donnerstag'], Cuma: ['Friday', 'Freitag'], Cumartesi: ['Saturday', 'Samstag'], Pazar: ['Sunday', 'Sonntag'] };
  const CONFIDENCE_NAMES = { yüksek: ['high', 'hoch'], orta: ['medium', 'mittel'], başlangıç: ['early', 'noch gering'] };
  const weekdayName = (d) => (d ? tr3(d, ...(DAY_NAMES[d] || [d, d])) : '—');
  const confidenceName = (c) => (c ? tr3(c, ...(CONFIDENCE_NAMES[c] || [c, c])) : tr3('henüz yok', 'not yet', 'noch keine'));
  function curSym(cur) {
    const c = String(cur || 'USD').toUpperCase();
    return c === 'TRY' ? '₺' : c === 'EUR' ? '€' : c === 'GBP' ? '£' : '$';
  }
  async function apiCall(path, body, method, signal) {
    const tok = getToken();
    if (!tok) throw new Error(tr3('Oturum açın.', 'Please sign in.', 'Bitte anmelden.'));
    const r = await (window.opsFetch || fetch)(`${API_BASE}${path}`, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers: { Authorization: `Bearer ${tok}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
    const d = await r.json().catch(() => ({}));
    if (window.opsSameAccount && !window.opsSameAccount(tok, getToken())) throw new Error('account_changed');
    if (!r.ok) throw new Error(d.detail || tr3('İşlem başarısız.', 'The request failed.', 'Aktion fehlgeschlagen.'));
    return d;
  }

  const st = {
    profit: null,
    loading: false,
    loadError: '',
    refreshPromise: null,
    defaultCustRowsHtml: null,
    digest: { enabled: false, recipient_email: '', send_hour_utc: 6, last_sent_date: '', email_configured: false, channel_email: true, channel_telegram: false, channel_slack: false, telegram_chat_id: '', telegram_configured: false, telegram_token_masked: '', slack_configured: false, slack_webhook_masked: '' },
    profitTab: 'skus',
    shopFilter: '',
    shopOf: '',       // the account the choice belongs to
    channels: [],     // the last list of stores, kept while one store's figures load
    parts: null,      // what each store added when all of them were read
    skuView: 'table',
    skuFilter: 'all',
    skuQuery: '',
    msg: null,
    digestMsg: null,
    digestPreview: '',
    deferredPrompt: null,
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    st.deferredPrompt = e;
    renderOnboardingAndPwa();
  });

  function renderOnboardingAndPwa() {
    const ov = document.getElementById('overview');
    if (!ov) return;
    const statsEl = ov.querySelector('.stats');
    if (!statsEl) return;

    const dismissed = localStorage.getItem('ops_onboarding_hidden') === '1';
    let wiz = document.getElementById('ops-onboarding-wizard');
    if (!wiz) {
      wiz = document.createElement('div');
      wiz.id = 'ops-onboarding-wizard';
      wiz.className = 'card panel';
      wiz.style.marginBottom = '18px';
      statsEl.before(wiz);
    }

    const p = st.profit || {};
    const adsSnap = typeof window.opsGetAdsSnapshot === 'function' ? window.opsGetAdsSnapshot() : null;
    const dg = st.digest || {};
    const s1 = Boolean(p.connected);
    const s2 = Boolean(p.connected && Array.isArray(p.skus) && p.skus.length > 0 && Number(p.estimated_sku_count || 0) < p.skus.length);
    const s3 = Boolean((adsSnap?.summary?.has_live_meta) || (Array.isArray(adsSnap?.campaigns) && adsSnap.campaigns.length > 0));
    const s4 = Boolean(dg.enabled);
    const steps = [
      { id: 's1', done: s1, title: tr3('1. Mağaza veya Pazaryeri Bağla', '1. Connect Store or Marketplace', '1. Shop oder Marktplatz verbinden'), desc: tr3('Shopify, Trendyol, Amazon, Etsy veya Hepsiburada siparişlerini çekin.', 'Sync orders from Shopify, Trendyol, Amazon, Etsy, or Hepsiburada.', 'Bestellungen von Shopify, Amazon, Etsy oder Trendyol abrufen.'), page: 'connections', cta: tr3('Bağla →', 'Connect →', 'Verbinden →') },
      { id: 's2', done: s2, title: tr3('2. Ürün maliyetlerini gir', '2. Enter product costs', '2. Produktkosten eingeben'), desc: tr3('Birim maliyet veya toplu CSV yükleyip katkı kârını görün.', 'Add unit costs or upload a CSV to unlock contribution profit.', 'Stückkosten oder CSV hochladen für den Deckungsbeitrag.'), page: 'sku-profit', sub: 'skus', cta: tr3('Maliyetleri gir', 'Enter costs', 'Kosten eintragen') },
      { id: 's3', done: s3, title: tr3('3. Reklam Kanalını Bağla', '3. Connect Ad Channels', '3. Werbekanäle verbinden'), desc: tr3('Meta, Google veya TikTok harcamalarıyla ROAS hesaplayın.', 'Calculate true ROAS across Meta, Google, or TikTok.', 'ROAS für Meta, Google oder TikTok berechnen.'), page: 'ads', cta: tr3('Reklam Bağla →', 'Connect Ads →', 'Werbung →') },
      { id: 's4', done: s4, title: tr3('4. Sabah Kâr & ROAS Özeti Aç', '4. Enable Morning Digest', '4. Morgen-Digest aktivieren'), desc: tr3('Her sabah E-posta, Telegram veya Slack’e özet alın.', 'Receive daily summaries via Email, Telegram, or Slack.', 'Tägliche Zusammenfassung per E-Mail, Telegram oder Slack.'), page: 'sku-profit', sub: 'digest', cta: tr3('Özeti Aç →', 'Enable Digest →', 'Aktivieren →') },
    ];
    const doneCount = steps.filter((x) => x.done).length;
    const pct = Math.round((doneCount / steps.length) * 100);
    const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;

    wiz.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <div>
          <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--od-accent-text,#9a702a)">${esc(tr3(`Kurulum Sihirbazı · ${doneCount}/4 Tamamlandı (%${pct})`, `Setup Wizard · ${doneCount}/4 Complete (${pct}%)`, `Einrichtungsassistent · ${doneCount}/4 (${pct}%)`))}</div>
          <h3 style="margin:3px 0 0;font-size:16.5px">${doneCount === 4 ? esc(tr3('✓ Tüm kurulum adımları hazır!', '✓ All setup steps ready!', '✓ Alle Schritte abgeschlossen!')) : esc(tr3('Paneli tam canlı kullanmak için 4 hızlı adım', '4 quick steps to activate your live workspace', '4 schnelle Schritte für Ihren Live-Bereich'))}</h3>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          ${!isStandalone ? `<button type="button" class="secondary" id="ops-pwa-install-btn" style="padding:7px 12px;font-size:12px">📱 ${esc(tr3('Uygulamayı Telefona / PC’ye Kur', 'Install App (Mobile / Desktop)', 'App installieren'))}</button>` : ''}
          <button type="button" id="ops-onb-hide" style="background:none;border:0;color:var(--ops-muted,#786f60);font-size:12px;cursor:pointer;text-decoration:underline">${dismissed ? esc(tr3('Adımları göster', 'Show steps', 'Schritte anzeigen')) : esc(tr3('Gizle', 'Hide', 'Ausblenden'))}</button>
        </div>
      </div>
      ${doneCount < 4 && !dismissed ? `
        <div style="height:6px;background:var(--od-well,#efe9dd);border-radius:99px;overflow:hidden;margin:10px 0 14px">
          <div style="height:100%;width:${pct}%;background:#c9963a;transition:width .3s"></div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
          ${steps.map((x) => `
            <div style="border:1px solid ${x.done ? '#b7dfba' : '#e4ddd2'};background:${x.done ? 'var(--od-wash-positive,#f3fbf3)' : 'var(--od-well,#fcfbf8)'};border-radius:12px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px">
              <div>
                <div style="font-size:12.5px;font-weight:700;color:${x.done ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-ink,#171510)'}">${x.done ? '✓ ' : ''}${esc(x.title)}</div>
                <div style="font-size:11.5px;color:var(--ops-muted,#6f685d);margin-top:4px;line-height:1.45">${esc(x.desc)}</div>
              </div>
              ${!x.done ? `<button type="button" class="secondary" data-onb-go="${esc(x.page)}" data-onb-sub="${esc(x.sub || '')}" style="align-self:flex-start;padding:6px 10px;font-size:11.5px">${esc(x.cta)}</button>` : `<span style="font-size:11px;font-weight:700;color:var(--ops-positive,#1b5e20)">${esc(tr3('Tamamlandı', 'Done', 'Erledigt'))}</span>`}
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;

    wiz.querySelectorAll('[data-onb-go]').forEach((b) => {
      b.onclick = () => {
        const dest = b.getAttribute('data-onb-go');
        const sub = b.getAttribute('data-onb-sub');
        if (sub) st.profitTab = sub;
        if (typeof window.go === 'function') window.go(dest);
        if (dest === 'sku-profit') renderProfit();
      };
    });
    const hideBtn = wiz.querySelector('#ops-onb-hide');
    if (hideBtn) hideBtn.onclick = () => { localStorage.setItem('ops_onboarding_hidden', dismissed ? '0' : '1'); renderOnboardingAndPwa(); };

    const pwaBtn = wiz.querySelector('#ops-pwa-install-btn');
    if (pwaBtn) {
      pwaBtn.onclick = async () => {
        if (st.deferredPrompt) {
          st.deferredPrompt.prompt();
          await st.deferredPrompt.userChoice.catch(() => {});
          st.deferredPrompt = null;
          renderOnboardingAndPwa();
        } else {
          alert(tr3(
            'iPhone / iPad Safari: Alt menüden "Paylaş (↑) → Ana Ekrana Ekle" seçin.\nMasaüstü Chrome / Edge: Adres çubuğunun sağındaki "Yükle" ikonuna tıklayın.',
            'iPhone / iPad Safari: Tap Share (↑) → Add to Home Screen.\nDesktop Chrome / Edge: Click the Install icon in the address bar.',
            'iPhone / iPad Safari: Teilen (↑) → Zum Home-Bildschirm.\nDesktop Chrome / Edge: Auf das Installieren-Symbol in der Adressleiste klicken.'
          ));
        }
      };
    }
  }

  function thumbHtml(url, title, size) {
    const px = size || 48;
    const clean = String(url || '').trim();
    const fallbackLbl = esc(tr3('Ürün', 'SKU', 'Art.'));
    if (clean && /^https?:\/\//i.test(clean)) {
      return `<img src="${esc(clean)}" alt="${esc(title)}" loading="lazy" style="width:${px}px;height:${px}px;object-fit:cover;border-radius:10px;border:1px solid var(--od-line,#e4ddd2);background:var(--od-well,#f7f4ed);flex:0 0 ${px}px" onerror="this.outerHTML='<div style=\\'width:${px}px;height:${px}px;border-radius:10px;border:1px solid #e4ddd2;background:#f7f4ed;display:grid;place-items:center;color:#9c8f7a;font-size:11px;flex:0 0 ${px}px\\'>${fallbackLbl}</div>'">`;
    }
    return `<div style="width:${px}px;height:${px}px;border-radius:10px;border:1px solid var(--od-line,#e4ddd2);background:var(--od-well,#f7f4ed);display:grid;place-items:center;color:var(--ops-muted,#9c8f7a);font-size:11px;flex:0 0 ${px}px">${fallbackLbl}</div>`;
  }

  function ensureProfitNavAndSection() {
    const nav = document.querySelector('aside .nav') || document.querySelector('.nav');
    const content = document.querySelector('main .content') || document.querySelector('.content') || document.querySelector('main');
    if (!nav || !content) return;
    const l = w();
    let btn = nav.querySelector('[data-page="sku-profit"]');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.page = 'sku-profit';
      const finBtn = nav.querySelector('[data-page="finance"]');
      if (finBtn && finBtn.nextSibling) nav.insertBefore(btn, finBtn.nextSibling);
      else nav.appendChild(btn);
    }
    btn.innerHTML = '<i><svg viewBox="0 0 24 24"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></i><span>' + esc(l.navProfit) + '</span>';
    btn.onclick = () => {
      if (typeof window.go === 'function') window.go('sku-profit');
      renderProfit();
      if (getToken() && !st.profit) refreshProfit(false);
    };

    if (!document.getElementById('sku-profit')) {
      const sec = document.createElement('section');
      sec.id = 'sku-profit';
      sec.className = 'section';
      content.appendChild(sec);
    }
  }

  function ensureCustomerSyncButton(custSec) {
    if (!custSec) return;
    const panelHead = custSec.querySelector('.card.panel:not(#ops-cohort-card) .panelhead') || custSec.querySelector('.panelhead');
    if (!panelHead) return;
    let btn = document.getElementById('ops-cust-sync-btn');
    if (!getToken()) {
      if (btn) btn.remove();
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'ops-cust-sync-btn';
      btn.type = 'button';
      btn.className = 'secondary';
      btn.style.cssText = 'padding:8px 13px;font-size:12.5px;font-weight:700;white-space:nowrap;flex-shrink:0';
      panelHead.appendChild(btn);
    }
    btn.disabled = Boolean(st.loading);
    btn.textContent = st.loading
      ? tr3('Yenileniyor…', 'Syncing…', 'Synchronisiere…')
      : tr3('Müşterileri Yenile', 'Sync Customers', 'Kunden synchronisieren');
    btn.onclick = () => refreshProfit(true);
  }

  function hydrateOverviewAndLedgerAndCustomers() {
    const p = st.profit;
    const resetBtn = document.getElementById('reset');
    const custSec = document.getElementById('customers');
    if (custSec) {
      const tbInit = custSec.querySelector('table.table tbody');
      if (tbInit && st.defaultCustRowsHtml === null && !tbInit.querySelector('.ops-empty-row')) {
        st.defaultCustRowsHtml = tbInit.innerHTML;
      }
      ensureCustomerSyncButton(custSec);
    }
    if (!p || !p.connected) {
      if (resetBtn) resetBtn.style.display = '';
      if (custSec) {
        const headH2 = custSec.querySelector('.panelhead h2');
        const headP = custSec.querySelector('.panelhead p');
        const table = custSec.querySelector('table.table');
        const tb = table && table.querySelector('tbody');
        const colCount = table ? Math.max(4, table.querySelectorAll('thead th').length) : 4;
        if (getToken() && st.loading && !p) {
          if (headH2) headH2.textContent = tr3('Müşteriler Senkronize Ediliyor…', 'Syncing Store Customers…', 'Shop-Kunden werden synchronisiert…');
          if (headP) headP.textContent = tr3('Bağlı mağaza ve müşteri kayıtları alınıyor.', 'Fetching live store and customer records.', 'Live-Shop- und Kundendaten werden abgerufen.');
          if (tb) tb.innerHTML = `<tr class="ops-empty-row"><td colspan="${colCount}" style="text-align:center;padding:24px;color:var(--ops-muted,#786f60)">${esc(tr3('Canlı mağaza verileri yenileniyor…', 'Refreshing live store customers…', 'Live-Kundendaten werden geladen…'))}</td></tr>`;
          document.dispatchEvent(new CustomEvent('ops-customers-updated'));
          return;
        }
        if (getToken() && st.loadError && !p) {
          if (headH2) headH2.textContent = tr3('Müşteri Senkronizasyonu Bekleniyor', 'Customer Sync Retry Required', 'Kundensynchronisierung erforderlich');
          if (headP) headP.textContent = st.loadError;
          if (tb) tb.innerHTML = `<tr class="ops-empty-row"><td colspan="${colCount}" style="text-align:center;padding:24px;color:var(--ops-negative,#8c2d2d)">${esc(st.loadError)}</td></tr>`;
          document.getElementById('ops-cohort-card')?.remove();
          document.dispatchEvent(new CustomEvent('ops-customers-updated'));
          return;
        }
        if (headH2) headH2.textContent = tr3('Örnek müşteri listesi', 'Sample customer list', 'Beispiel-Kundenliste');
        if (headP) headP.textContent = tr3('Bu liste temsilidir; gerçek müşteri verisi içermez.', 'This list is representative; it does not contain real customer data.', 'Diese Liste dient als Beispiel; sie enthält keine echten Kundendaten.');
        if (tb && st.defaultCustRowsHtml !== null && tb.querySelector('.ops-empty-row')) {
          tb.innerHTML = st.defaultCustRowsHtml;
        }
      }
      document.getElementById('ops-cohort-card')?.remove();
      document.dispatchEvent(new CustomEvent('ops-customers-updated'));
      return;
    }

    const pnl = p.pnl || {};
    const ltv = p.ltv_summary || {};
    const sym = curSym(p.currency);
    const fmt = (n) => n === null ? '—' : `${sym}${Number(n || 0).toLocaleString(numLocale(), { maximumFractionDigits: 2 })}`;
    const shopLabel = p.shop_domain || tr3('Bağlı Mağaza', 'Connected Store', 'Verbundenes Geschäft');
    const uniqCust = Number(ltv.total_unique_customers || 0);
    const loc = typeof window.opsLanguage === 'function' ? window.opsLanguage() : (localStorage.getItem('ops-language') || 'tr');
    const locMap = { tr: 'tr-TR', en: 'en-US', de: 'de-DE' };

    // 1. Replace overview demo banner & top KPIs with live store numbers
    const ovBanner = document.querySelector('#overview .banner');
    if (ovBanner) {
      ovBanner.style.background = '#edf7ed';
      ovBanner.style.borderColor = '#b7dfba';
      ovBanner.style.color = '#1b5e20';
      ovBanner.style.padding = '10px 16px';
      ovBanner.style.marginBottom = '12px';
      ovBanner.innerHTML = `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b>${esc(w().liveBadge)} · ${esc(shopLabel)}</b><span style="color:var(--ops-positive,#27582a);font-size:13px">${esc(window.OPS_DESIGN.orders(pnl.total_orders, pnl.orders || 0))} · ${esc(tr3('Katkı kârı:', 'Contribution profit:', 'Deckungsbeitrag:'))} <strong>${fmt(pnl.net_profit)}</strong> (${Number(pnl.net_margin_pct || 0).toFixed(1)}%)</span></div><button type="button" data-go-profit style="background:#171510;color:#fff;border:0;border-radius:8px;padding:7px 13px;cursor:pointer;font-weight:700;font-size:12.5px">${esc(w().navProfit)} →</button>`;
      const goBtn = ovBanner.querySelector('[data-go-profit]');
      if (goBtn) goBtn.onclick = () => { if (typeof window.go === 'function') window.go('sku-profit'); renderProfit(); };
    }

    const totalCost = Number(pnl.total_cogs || 0) + Number(pnl.total_shipping || 0) + Number(pnl.total_gateway || 0) + Number(pnl.ad_spend || 0);
    const revEl = document.querySelector('#revenue');
    const expEl = document.querySelector('#expenses');
    const profEl = document.querySelector('#profit.value') || document.querySelector('#overview #profit');
    const marEl = document.querySelector('#margin');
    if (revEl) revEl.textContent = fmt(pnl.net_sales);
    if (expEl) expEl.textContent = fmt(totalCost);
    if (profEl) profEl.textContent = fmt(pnl.net_profit);
    if (marEl) marEl.textContent = pnl.net_margin_pct === null ? '—' : `${Number(pnl.net_margin_pct || 0).toFixed(1)}% ${tr3('katkı marjı', 'contribution margin', 'Deckungsbeitragsmarge')}`;

    const ovCustVal = document.querySelector('#overview .stats [data-local-number]');
    if (ovCustVal) {
      ovCustVal.dataset.localNumber = String(uniqCust);
      ovCustVal.textContent = new Intl.NumberFormat(locMap[loc] || 'en-US').format(uniqCust);
      const custSub = ovCustVal.parentElement && ovCustVal.parentElement.querySelector('.sub');
      if (custSub) custSub.textContent = tr3('canlı mağaza müşterisi', 'live store customers', 'Live-Shopkunden');
    }
    const priCustSub = document.querySelector('#overview .priority[data-go="customers"] small');
    if (priCustSub) priCustSub.textContent = tr3(`${uniqCust} canlı müşteri & LTV`, `${uniqCust} live customers & LTV`, `${uniqCust} Live-Kunden & LTV`);
    const priConnSub = document.querySelector('#overview .priority[data-go="connections"] small');
    if (priConnSub) priConnSub.textContent = tr3(`${shopLabel} aktif bağlantı`, `${shopLabel} connected`, `${shopLabel} verbunden`);
    const ovChartPanel = document.querySelector('#overview .grid > .card.panel:first-child');
    if (ovChartPanel) {
      const ph2 = ovChartPanel.querySelector('.panelhead h2');
      const pp = ovChartPanel.querySelector('.panelhead p');
      const ppill = ovChartPanel.querySelector('.panelhead .pill');
      if (ph2) ph2.textContent = tr3('Canlı mağaza özeti', 'Live store summary', 'Live-Shopübersicht');
      if (pp) pp.textContent = tr3(`${shopLabel} senkronizasyonu aktif.`, `Synchronized with ${shopLabel}.`, `Mit ${shopLabel} synchronisiert.`);
      if (ppill) ppill.textContent = tr3('Canlı dönem', 'Live period', 'Live-Zeitraum');
    }

    // Update #recent and #transactions cleanly (never leave sample rows when store is connected!)
    const txs = Array.isArray(p.transactions) ? p.transactions : [];
    const recentEl = document.querySelector('#recent');
    if (recentEl) {
      if (txs.length) {
        recentEl.innerHTML = txs.slice(0, 4).map((x) => `
          <div class="row">
            <div><span class="icon">${x.type === 'income' ? '↗' : '↙'}</span><strong>${esc(ledgerText(x.description))}</strong><small>${esc(x.date)} · <span>${x.type === 'income' ? esc(tr3('Canlı Sipariş', 'Live Order', 'Live-Bestellung')) : esc(tr3('Maliyet / Reklam', 'Cost / Ads', 'Kosten / Ads'))}</span></small></div>
            <span class="amount ${x.type === 'income' ? 'green' : 'red'}">${x.type === 'income' ? '+' : '−'} ${curSym(x.currency || p.currency)}${Number(x.amount || 0).toLocaleString(numLocale(), { maximumFractionDigits: 2 })}</span>
          </div>
        `).join('');
      } else {
        recentEl.innerHTML = `<p class="muted" style="padding:12px 0;margin:0">${esc(tr3(`${shopLabel} mağazasında henüz senkronize edilmiş sipariş veya işlem yok (0 işlem).`, `No live orders or transactions found in ${shopLabel} yet (0 transactions).`, `Noch keine Live-Bestellungen in ${shopLabel} gefunden (0 Transaktionen).`))}</p>`;
      }
    }
    const txTbody = document.querySelector('#transactions');
    if (txTbody) {
      if (txs.length) {
        txTbody.innerHTML = txs.map((x) => `
          <tr>
            <td>${esc(ledgerText(x.description))}</td>
            <td>${x.type === 'income' ? esc(tr3('Gelir (Canlı)', 'Income (Live)', 'Einnahme (Live)')) : esc(tr3('Gider (Canlı)', 'Expense (Live)', 'Ausgabe (Live)'))}</td>
            <td>${esc(x.date)}</td>
            <td class="${x.type === 'income' ? 'green' : 'red'}">${x.type === 'income' ? '+' : '−'} ${curSym(x.currency || p.currency)}${Number(x.amount || 0).toLocaleString(numLocale(), { maximumFractionDigits: 2 })}</td>
          </tr>
        `).join('');
      } else {
        txTbody.innerHTML = `<tr class="ops-empty-row"><td colspan="4" style="text-align:center;padding:20px;color:var(--ops-muted,#786f60)"><strong>0 ${esc(tr3('canlı işlem', 'live transactions', 'Live-Transaktionen'))}</strong> · ${esc(tr3(`${shopLabel} mağazasından henüz sipariş veya reklam hareketi gelmedi.`, `No orders or ledger entries synced from ${shopLabel} yet.`, `Noch keine Bestellungen oder Buchungen aus ${shopLabel} synchronisiert.`))}</td></tr>`;
      }
      const finHeadNote = document.querySelector('#finance .panelhead p');
      if (finHeadNote) {
        finHeadNote.textContent = txs.length
          ? tr3(`✓ Canlı ${shopLabel} siparişleri ve reklam giderleri otomatik aktarılıyor.`, `✓ Live ${shopLabel} orders and ad expenses sync automatically.`, `✓ Live-Bestellungen & Werbekosten von ${shopLabel} werden synchronisiert.`)
          : tr3(`✓ ${shopLabel} bağlı · Henüz 0 canlı sipariş/işlem senkronize edildi.`, `✓ ${shopLabel} connected · 0 live orders/transactions synced yet.`, `✓ ${shopLabel} verbunden · 0 Live-Bestellungen synchronisiert.`);
      }
    }
    if (resetBtn) resetBtn.style.display = 'none';

    // 2. Replace #customers placeholder table with live customers (or honest 0-customer empty state) + LTV/Cohort section
    if (custSec) {
      const custs = Array.isArray(p.customers) ? p.customers : [];
      const table = custSec.querySelector('table.table');
      const headH2 = custSec.querySelector('.panelhead h2');
      const headP = custSec.querySelector('.panelhead p');
      if (headH2) headH2.textContent = tr3('Canlı Mağaza Müşterileri', 'Live Store Customers', 'Live-Shopkunden');
      if (headP) {
        headP.textContent = custs.length
          ? tr3(`${shopLabel} gerçek sipariş geçmişinden hesaplanan LTV ve tekrar satın alma segmentleri.`, `LTV and repeat-purchase segments calculated from live ${shopLabel} order history.`, `LTV- & Wiederkauf-Segmente aus der Live-Bestellhistorie von ${shopLabel}.`)
          : tr3(`${shopLabel} mağazasından senkronize edildi: 0 canlı müşteri. Gerçek siparişler oluştukça müşteri kayıtları burada ve aşağıdaki LTV & Cohort tablosunda aynı anda görünür.`, `Synced with ${shopLabel}: 0 live customers found. Real customer records will appear here and in LTV & Cohort below once orders arrive.`, `Mit ${shopLabel} synchronisiert: 0 Live-Kunden gefunden. Sobald Bestellungen eingehen, erscheinen Kunden hier und in LTV & Kohorte.`);
      }

      if (table) {
        const hasAiCol = Boolean(table.querySelector('#ops-cust-ai-th'));
        const colCount = Math.max(4, table.querySelectorAll('thead th').length);
        const tb = table.querySelector('tbody');
        if (tb) {
          if (custs.length) {
            tb.innerHTML = custs.map((c) => {
              const initials = String(c.email || 'M').slice(0, 2).toUpperCase();
              const orderCount = Number(c.orders ?? c.orders_count ?? 0);
              const cls = orderCount >= 3 ? 'loyal' : (orderCount === 2 ? 'active' : 'new');
              const segTxt = cls === 'loyal'
                ? tr3('Sadık müşteri', 'Loyal customer', 'Stammkunde')
                : (cls === 'active' ? tr3('Aktif', 'Active', 'Aktiv') : tr3('Yeni müşteri', 'New customer', 'Neukunde'));
              return `
                <tr>
                  <td><div class="ops-cust-person"><span class="ops-cust-avatar">${esc(initials)}</span><strong>${esc(c.email)}</strong></div></td>
                  <td>${orderCount}</td>
                  <td>${fmt(c.total_spent)}</td>
                  <td data-seg-key="${cls}"><span class="ops-status-pill ${cls}">${esc(segTxt)}</span></td>
                  ${hasAiCol ? `<td><button type="button" class="secondary ops-cust-ai-trigger" style="padding:7px 11px;font-size:12px;white-space:nowrap" data-live-cust="${esc(c.email)}">${esc(tr3('AI Teklif', 'AI Offer', 'KI-Angebot'))}</button></td>` : ''}
                </tr>
              `;
            }).join('');
            tb.querySelectorAll('[data-live-cust]').forEach((btn) => {
              btn.onclick = () => {
                const row = btn.closest('tr');
                const c = row ? row.querySelectorAll('td') : [];
                document.dispatchEvent(new CustomEvent('ops-customer-ai', {
                  detail: {
                    name: c[0]?.querySelector('strong')?.textContent?.trim() || '',
                    orders: c[1]?.textContent?.trim() || '',
                    spent: c[2]?.textContent?.trim() || '',
                    status: c[3]?.textContent?.trim() || '',
                  },
                }));
              };
            });
          } else {
            tb.innerHTML = `<tr class="ops-empty-row"><td colspan="${colCount}" style="text-align:center;padding:24px;color:var(--ops-muted,#786f60)"><strong>0 ${esc(tr3('canlı müşteri', 'live customers', 'Live-Kunden'))}</strong> · ${esc(tr3(`${shopLabel} mağazasında henüz kayıtlı müşteri siparişi bulunmuyor.`, `No synced customer orders found in ${shopLabel} yet.`, `Noch keine Kundenbestellungen in ${shopLabel} synchronisiert.`))}</td></tr>`;
          }
          document.dispatchEvent(new CustomEvent('ops-customers-updated'));
        }
      }

      // Render LTV & Cohort Retention Matrix Card inside #customers
      let cohCard = document.getElementById('ops-cohort-card');
      if (!cohCard) {
        cohCard = document.createElement('div');
        cohCard.id = 'ops-cohort-card';
        cohCard.className = 'card panel';
        cohCard.style.marginTop = '16px';
        custSec.appendChild(cohCard);
      }
      const cohs = Array.isArray(p.cohorts) ? p.cohorts : [];
      cohCard.innerHTML = `
        <div class="panelhead">
          <div>
            <h2>${esc(w().cohortTitle)}</h2>
            <p>${esc(w().cohortSub)}</p>
          </div>
          <span class="ops-at-badge live">${esc(w().liveBadge)}</span>
        </div>
        <div class="ops-at-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:12px">
          <div class="ops-at-kpi"><span>${esc(w().uniqCust)}</span><strong>${uniqCust}</strong></div>
          <div class="ops-at-kpi"><span>${esc(w().repeatRate)}</span><strong>${ltv.data_available && ltv.repeat_rate_pct != null ? '%' + Number(ltv.repeat_rate_pct).toFixed(1) : '—'}</strong></div>
          <div class="ops-at-kpi"><span>${esc(w().avgLtv)}</span><strong>${ltv.data_available && ltv.avg_ltv != null ? fmt(ltv.avg_ltv) : '—'}</strong></div>
        </div>
        ${cohs.length ? `
          <div style="overflow-x:auto;margin-top:14px">
            <table class="table" style="margin-top:0">
              <thead><tr><th>${esc(tr3('Cohort Ayı', 'Cohort Month', 'Kohortenmonat'))}</th><th>${esc(tr3('Müşteri', 'Customers', 'Kunden'))}</th><th>${esc(tr3('Tekrar %', 'Repeat %', 'Wiederkauf %'))}</th><th>${esc(tr3('1. Ay Gelir', 'Month 1 Rev', 'Monat 1 Umsatz'))}</th><th>${esc(tr3('2. Ay Gelir', 'Month 2 Rev', 'Monat 2 Umsatz'))}</th><th>${esc(tr3('3.+ Ay Gelir', 'Month 3+ Rev', 'Monat 3+ Umsatz'))}</th><th>${esc(tr3('Ort. LTV', 'Avg LTV', 'Ø LTV'))}</th></tr></thead>
              <tbody>
                ${cohs.map((ch) => `
                  <tr>
                    <td><strong>${esc(ch.cohort_month)}</strong></td>
                    <td>${ch.customers} (${ch.repeat_customers} ${esc(tr3('tekrar', 'repeat', 'Wiederk.'))})</td>
                    <td><span class="ops-at-badge ${ch.repeat_rate_pct >= 20 ? 'live' : 'manual'}">${Number(ch.repeat_rate_pct).toFixed(1)}%</span></td>
                    <td>${fmt(ch.m0_rev)}</td>
                    <td>${fmt(ch.m1_rev)}</td>
                    <td>${fmt(ch.m2_rev)}</td>
                    <td><strong>${fmt(ch.avg_ltv)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<p class="muted" style="margin-top:12px">${esc(tr3('Cohort matrisi için siparişlerinizde müşteri e-postalı birden fazla sipariş oluştuğunda otomatik doldurulur.', 'Cohort matrix populates automatically once customer orders are recorded.', 'Die Kohortenmatrix füllt sich automatisch bei Bestellungen mit Kundendaten.'))}</p>`}
      `;
    }
  }

  function renderArbitrageTab(p, fmt) {
    const chBreak = Array.isArray(p.channel_breakdown) ? p.channel_breakdown : [];
    const arb = Array.isArray(p.channel_arbitrage) ? p.channel_arbitrage : [];
    const chLabels = { shopify: 'Shopify', trendyol: 'Trendyol', amazon: 'Amazon', etsy: 'Etsy', hepsiburada: 'Hepsiburada', woocommerce: 'WooCommerce' };
    const chLabel = (c) => chLabels[String(c || '').toLowerCase()] || String(c || '').toUpperCase();

    return `
      <div class="ops-cb-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div>
            <h3 style="margin:0">${esc(tr3('Kanal Bazlı Gerçek Katkı Kârı & Marj Kıyaslaması', 'Channel Contribution Profit & Margin Comparison', 'Kanal-Deckungsbeitrag & Margenvergleich'))}</h3>
            <p class="ops-cb-muted" style="margin:4px 0 0">${esc(tr3('Hangi pazaryerinde komisyon, stopaj, kargo ve ürün maliyeti düştükten sonra gerçekten ne kadar katkı kârı kaldığını kıyaslayın.', 'Compare true contribution profit per marketplace after fees, withholding tax, shipping and product cost.', 'Vergleichen Sie den echten Deckungsbeitrag pro Marktplatz nach Gebühren, Steuern, Versand & COGS.'))}</p>
          </div>
          <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-pr-tab="settings">${esc(tr3('Komisyon & Kargo Profillerini Düzenle →', 'Edit Fee & Shipping Profiles →', 'Gebühren- & Versandprofile →'))}</button>
        </div>
        ${chBreak.length ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:14px">
            ${chBreak.map((c, idx) => `
              <div style="border:1px solid ${idx === 0 ? '#b7dfba' : '#e4ddd2'};background:${idx === 0 ? 'var(--od-wash-positive,#f6fbf6)' : 'var(--od-well,#fcfbf8)'};border-radius:14px;padding:14px;display:grid;gap:8px">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <strong style="font-size:15px">${esc(chLabel(c.channel))}</strong>
                  <span class="ops-at-badge ${Number(c.net_margin_pct) >= 15 ? 'live' : 'manual'}">${Number(c.net_margin_pct || 0).toFixed(1)}% ${esc(tr3('Katkı marjı', 'Contribution margin', 'Deckungsbeitragsmarge'))}</span>
                </div>
                <div style="font-size:22px;font-weight:800;color:${Number(c.net_profit) >= 0 ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-negative,#9e2a2b)'}">${fmt(c.net_profit)}</div>
                <div style="font-size:12px;color:var(--ops-muted,#6f685d);display:grid;gap:3px;border-top:1px dashed var(--od-line,#e2dac9);padding-top:8px">
                  <div>${esc(tr3('Brüt Ciro:', 'Gross Rev:', 'Bruttoumsatz:'))} <b>${fmt(c.gross_revenue)}</b> (${esc(window.OPS_DESIGN.orders(c.total_orders, c.orders || 0))})</div>
                  <div>COGS + ${esc(tr3('Kargo:', 'Shipping:', 'Versand:'))} <b>${fmt(Number(c.total_cogs || 0) + Number(c.total_shipping || 0))}</b></div>
                  <div>${esc(tr3('Komisyon + Stopaj:', 'Fees + Tax:', 'Gebühren + Steuer:'))} <b>${fmt(c.total_fees)}</b></div>
                  <div>${esc(tr3('İade Oranı:', 'Return Rate:', 'Retourenquote:'))} <b style="color:${Number(c.return_rate_pct) >= 10 ? 'var(--ops-negative,#9e2a2b)' : 'inherit'}">${Number(c.return_rate_pct || 0).toFixed(1)}%</b></div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `<p class="ops-cb-muted" style="margin:12px 0 0">${esc(tr3('En az bir mağaza veya pazaryeri siparişi çekildiğinde kanal bazlı katkı kârı kırılımı otomatik oluşur.', 'Connect and sync a store to generate channel contribution profit breakdowns.', 'Synchronisieren Sie mindestens einen Shop für Kanal-Gewinnanalysen.'))}</p>`}
      </div>

      <div class="ops-cb-card">
        <h3 style="margin:0">🎯 ${esc(tr3('Aynı Ürün (SKU) Hangi Kanalda Daha Çok Kazandırıyor?', 'Channel Profit Arbitrage by SKU', 'Gewinnarbitrage pro SKU nach Kanal'))}</h3>
        <p class="ops-cb-muted" style="margin:4px 0 0">${esc(tr3('Aynı ürünün Shopify, Trendyol, Amazon ve Etsy komisyon/kargo yükleri sonrası katkı kârı karşılaştırması ve fiyat artışı önerisi.', 'Compare contribution profit per SKU across Shopify, Trendyol, Amazon, and Etsy after fee & shipping loads.', 'Vergleichen Sie den Deckungsbeitrag pro SKU über Shopify, Amazon, Etsy & Trendyol.'))}</p>
        ${arb.length ? `
          <div style="display:grid;gap:12px;margin-top:14px">
            ${arb.map((a) => `
              <div style="border:1px solid var(--od-line,#e4ddd2);border-radius:14px;padding:14px;background:var(--ops-surface,#fff);display:grid;gap:10px">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
                  <div style="display:flex;align-items:center;gap:10px">
                    ${thumbHtml(a.image_url, a.title, 48)}
                    <div>
                      <strong style="font-size:14px">${esc(a.title)}</strong>
                      <div style="font-size:11.5px;color:var(--ops-muted,#786f60)">SKU: ${esc(a.sku)} · ${tr3('En kârlı kanal:', 'Most profitable channel:', 'Profitabelster Kanal:')} <b style="color:var(--ops-positive,#1b5e20)">${esc(chLabel(a.best_channel))}</b></div>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                    <span class="ops-at-badge ${a.mode === 'live_multi' ? 'live' : 'manual'}">${a.mode === 'live_multi' ? tr3('Canlı Çoklu Kanal', 'Live multi-channel', 'Live Multichannel') : tr3('Çapraz Kanal Simülasyonu', 'Cross-channel simulation', 'Kanalübergreifende Simulation')}</span>
                    <span class="ops-at-badge" style="background:var(--ops-gold-soft,#fef7e2);color:var(--od-accent-text,#9c7417)">+${Number(a.margin_gap_pct || 0).toFixed(1)} ${tr3('puan fark</span', 'pp gap</span', 'Pp. Abstand</span')}>
                  </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px">
                  ${(a.channels || []).map((ch) => `
                    <div style="border:1px solid ${ch.channel === a.best_channel ? '#b7dfba' : '#eee7da'};background:${ch.channel === a.best_channel ? 'var(--od-wash-positive,#f6fbf6)' : 'var(--od-well,#fcfbf8)'};border-radius:10px;padding:9px 11px">
                      <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700">
                        <span>${esc(chLabel(ch.channel))}</span>
                        <span>${ch.simulated ? '(Tahmini)' : `${ch.units_sold} ad.`}</span>
                      </div>
                      <div style="font-size:16px;font-weight:800;margin:3px 0;color:${Number(ch.net_margin_pct) >= 15 ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-negative,#9e2a2b)'}">%${Number(ch.net_margin_pct || 0).toFixed(1)}</div>
                      <div style="font-size:11px;color:var(--ops-muted,#6f685d)">Birim Kâr: <b>${fmt(ch.unit_profit)}</b></div>
                    </div>
                  `).join('')}
                </div>
                <div style="font-size:12.5px;background:var(--od-well,#fbf6e9);border:1px solid var(--od-line,#eadbc0);border-radius:9px;padding:8px 11px;color:#5a4623">
                  <b>AI Fiyat &amp; Kanal Önerisi:</b> ${esc(a.advice)}
                </div>
              </div>
            `).join('')}
          </div>
          <div style="margin-top:18px;border-top:1px dashed var(--od-line,#e2dac9);padding-top:14px">
            <h4 style="margin:0 0 6px;font-size:14.5px">🏷️ ${esc(tr3('Kanal Bazlı Eşit Katkı Kârı Fiyat Tablosu', 'Equal contribution profit: Channel Price Parity', 'Kanal-Preisparität für gleichen Deckungsbeitrag'))}</h4>
            <p class="ops-cb-muted" style="margin:0 0 10px">${esc(tr3('Aynı birim katkı kârını korumak için her pazaryerinde ürünün hangi fiyattan listelenmesi gerektiğini gösterir.', 'Target selling price per marketplace required to keep identical contribution profit per unit.', 'Zielverkaufspreis pro Marktplatz für identischen Stückgewinn.'))}</p>
            <div style="overflow-x:auto">
              <table class="table" style="margin-top:0">
                <thead><tr><th>SKU</th><th>Shopify (%2.9 + Kargo)</th><th>Trendyol (%21 + %1 Stopaj)</th><th>Amazon (%15 Referral)</th><th>Etsy (~%11 Kesinti)</th><th>Hepsiburada (%18)</th></tr></thead>
                <tbody>
                  ${arb.slice(0, 8).map((a) => {
                    const profs = p.channel_profiles || {};
                    const chFee = (ch, defComm, defShip) => {
                      const pr = profs[ch] || {};
                      return [Number(pr.commission_pct ?? defComm) + Number(pr.withholding_pct ?? 0), Number(pr.shipping_per_order ?? defShip)];
                    };
                    const basePrice = Number(a.channels?.[0]?.price || a.price || 0);
                    const cogs = Number(a.channels?.[0]?.unit_cost || (basePrice * 0.35));
                    const targetUnitNet = Number(a.channels?.[0]?.unit_profit || Math.max(10, basePrice * 0.25));
                    const eqPrice = (commPct, ship) => Math.max(0, (cogs + targetUnitNet + ship) / Math.max(0.25, 1 - commPct / 100));
                    const [shC, shS] = chFee('shopify', 2.9, 65);
                    const [tyC, tyS] = chFee('trendyol', 22.0, 85);
                    const [amC, amS] = chFee('amazon', 15.0, 95);
                    const [etC, etS] = chFee('etsy', 11.0, 90);
                    const [hbC, hbS] = chFee('hepsiburada', 18.0, 85);
                    return `<tr>
                      <td><strong>${esc(a.title)}</strong></td>
                      <td><strong>${fmt(eqPrice(shC, shS))}</strong></td>
                      <td><strong>${fmt(eqPrice(tyC, tyS))}</strong></td>
                      <td><strong>${fmt(eqPrice(amC, amS))}</strong></td>
                      <td><strong>${fmt(eqPrice(etC, etS))}</strong></td>
                      <td><strong>${fmt(eqPrice(hbC, hbS))}</strong></td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : '<p class="ops-cb-muted" style="margin:12px 0 0">Ürünleriniz senkronize edildiğinde çapraz kanal kârlılık kıyaslaması burada listelenir.</p>'}
      </div>
    `;
  }

  function renderChannelProfilesCard(p) {
    const profs = p.channel_profiles || {};
    const channels = [
      ['shopify', 'Shopify'],
      ['trendyol', 'Trendyol'],
      ['amazon', 'Amazon'],
      ['etsy', 'Etsy'],
      ['hepsiburada', 'Hepsiburada'],
      ['woocommerce', 'WooCommerce'],
    ];
    return `
      <div class="ops-cb-card" style="margin-top:14px">
        <h3 style="margin:0">${tr3('Pazaryeri Komisyon, Stopaj &amp; Kargo Barem Profilleri', 'Marketplace commission, withholding &amp; shipping profiles', 'Provision, Einbehalt &amp; Versand je Marktplatz')}</h3>
        <p class="ops-cb-muted" style="margin:4px 0 12px">${tr3('Trendyol/Hepsiburada %1 e-ticaret stopajı, kategori komisyonu ve kargo baremini her kanal için özelleştirin; tüm arbitraj ve katkı kârları anında güncellensin.', 'Set commission, the 1% Turkish e-commerce withholding (Trendyol/Hepsiburada) and shipping for each channel; every comparison and profit figure updates at once.', 'Legen Sie Provision, 1 % türkischen E-Commerce-Einbehalt (Trendyol/Hepsiburada) und Versand je Kanal fest; alle Vergleiche werden sofort aktualisiert.')}</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:12px">
          ${channels.map(([ch, label]) => {
            const c = profs[ch] || { commission_pct: 15, withholding_pct: 0, fixed_fee: 0, shipping_per_order: 0 };
            return `
              <div style="border:1px solid var(--od-line,#e4ddd2);border-radius:12px;padding:13px;background:var(--od-well,#fcfbf8)">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                  <strong>${esc(label)}</strong>
                  ${c.customized ? `<span class="ops-at-badge live">${tr3('Özel Profil', 'Custom', 'Eigenes Profil')}</span>` : `<span class="ops-at-badge manual">${tr3('Standart', 'Standard', 'Standard')}</span>`}
                </div>
                <div class="ops-cb-grid2" style="gap:8px">
                  <div class="ops-cb-field" style="margin:0"><label style="font-size:11px">${tr3('Komisyon %', 'Commission %', 'Provision %')}</label><input type="number" min="0" max="50" step="0.5" data-ch-in="${esc(ch)}" data-f="commission_pct" value="${Number(c.commission_pct || 0)}"></div>
                  <div class="ops-cb-field" style="margin:0"><label style="font-size:11px">${tr3('Stopaj %', 'Withholding %', 'Einbehalt %')}</label><input type="number" min="0" max="15" step="0.1" data-ch-in="${esc(ch)}" data-f="withholding_pct" value="${Number(c.withholding_pct || 0)}"></div>
                  <div class="ops-cb-field" style="margin:0"><label style="font-size:11px">${tr3('Sabit Ücret', 'Fixed fee', 'Fixgebühr')}</label><input type="number" min="0" step="0.5" data-ch-in="${esc(ch)}" data-f="fixed_fee" value="${Number(c.fixed_fee || 0)}"></div>
                  <div class="ops-cb-field" style="margin:0"><label style="font-size:11px">${tr3('Ort. Kargo', 'Avg. shipping', 'Ø Versand')}</label><input type="number" min="0" step="1" data-ch-in="${esc(ch)}" data-f="shipping_per_order" value="${Number(c.shipping_per_order || 0)}"></div>
                </div>
                <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" style="margin-top:9px;width:100%" data-save-ch-prof="${esc(ch)}">${esc(label)} ${tr3('Profilini Kaydet', '– save profile', '– Profil speichern')}</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  const stockText = (n) => (n === null || n === undefined ? tr3('bilinmiyor', 'unknown', 'unbekannt') : Number(n));
  // How the pace was chosen, in plain words. Without past weeks to compare, it says so.
  const paceName = (m) => ({
    last_week: tr3('son 7 günün ortalaması', 'the average of the last 7 days', 'Durchschnitt der letzten 7 Tage'),
    last_4_weeks: tr3('son 4 haftanın ortalaması', 'the average of the last 4 weeks', 'Durchschnitt der letzten 4 Wochen'),
    all_days: tr3('son 90 güne kadar tüm günlerin ortalaması', 'the average of all days, up to the last 90', 'Durchschnitt aller Tage, höchstens der letzten 90'),
    smoothed: tr3('yeni günlere daha çok ağırlık veren ortalama', 'an average that gives newer days more weight', 'Durchschnitt mit mehr Gewicht auf neueren Tagen'),
    trend: tr3('artış veya düşüş eğilimi', 'the upward or downward trend', 'Auf- oder Abwärtstrend'),
  })[m] || '';
  function forecastBasis(df) {
    if (df.status !== 'ok' || !paceName(df.method)) return '';
    const num = (v) => Number(v).toLocaleString(tr3('tr-TR', 'en-US', 'de-DE'));
    const way = paceName(df.method), w = df.tested_weeks, e = df.error_pct == null ? null : num(df.error_pct), b = num(df.baseline_error_pct);
    if (!w || e == null) return tr3(`Yöntem: ${way}. Geçmiş, tahmini sınamak için henüz kısa ya da satış az.`, `Method: ${way}. The history is still too short, or sales too few, to test the forecast.`, `Methode: ${way}. Für eine Prüfung der Prognose ist der Verlauf noch zu kurz oder es gibt zu wenige Verkäufe.`);
    if (df.method === 'last_week') return tr3(`Yöntem: ${way}. Geçmiş ${w} haftada denendi; haftalık sapma ortalama %${e}. Diğer yöntemler daha iyi sonuç vermedi.`, `Method: ${way}. Tried on ${w} past weeks; it was off by ${e}% a week on average. No other method did better.`, `Methode: ${way}. An ${w} vergangenen Wochen erprobt; mittlere Abweichung ${e} % pro Woche. Keine andere Methode war besser.`);
    return tr3(`Yöntem: ${way}. Geçmiş ${w} haftada denendi; haftalık sapma ortalama %${e}. “Geçen haftanın aynısı” demek %${b} saptırıyordu.`, `Method: ${way}. Tried on ${w} past weeks; it was off by ${e}% a week on average. Simply repeating last week was off by ${b}%.`, `Methode: ${way}. An ${w} vergangenen Wochen erprobt; mittlere Abweichung ${e} % pro Woche. „Wie letzte Woche“ lag ${b} % daneben.`);
  }
  function skuForecastNote(s) {
    if (s.forecast_30d_high == null) return '';
    const conf = ({ high: tr3('güven yüksek', 'high confidence', 'hohe Konfidenz'), medium: tr3('güven orta', 'medium confidence', 'mittlere Konfidenz'), low: tr3('güven düşük', 'low confidence', 'geringe Konfidenz') })[s.forecast_confidence] || '';
    const gone = Number(s.sold_out_days_left_out || 0);
    return `<div style="font-size:11.5px;color:var(--ops-muted,#786f60)">${Math.floor(s.forecast_30d_low)}–${Math.ceil(s.forecast_30d_high)} · ${esc(conf)}</div>` + (gone ? `<div style="font-size:11.5px;color:var(--ops-muted,#786f60)">${tr3(`Stoksuz görünen son ${gone} gün sayılmadı`, `Last ${gone} days, probably without stock, not counted`, `Letzte ${gone} Tage, vermutlich ohne Bestand, nicht gezählt`)}</div>` : '');
  }
  function renderForecastTab(p, fmt) {
    const df = p.demand_forecast || {};
    const horizons = Array.isArray(df.horizons) ? df.horizons : [];
    const skusD = Array.isArray(df.sku_demand) ? df.sku_demand : [];
    const mom = Number(df.momentum_pct || 0);
    const momColor = mom >= 0 ? '#1b5e20' : '#9e2a2b';
    return `
      <div class="ops-cb-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div>
            <h3 style="margin:0">${tr3('Talebe Göre Satış &amp; Stok İhtiyaç Tahmini', 'Sales &amp; Stock Needs Forecast', 'Absatz- &amp; Bestandsprognose')}</h3>
            <p class="ops-cb-muted" style="margin:4px 0 0">${tr3('Son 90 günlük satışına göre gelecek 30 / 60 / 90 günde beklenen ciro, katkı kârı ve ürün ihtiyacı. Bunlar tahmindir; sezon, kampanya ve fiyat değişikliği hesaba katılmaz.', 'Expected revenue, contribution profit and stock needs for the next 30 / 60 / 90 days, from your last 90 days of sales. These are estimates; season, campaigns and price changes are not included.', 'Erwarteter Umsatz, Deckungsbeitrag und Bedarf für 30 / 60 / 90 Tage aus Ihren letzten 90 Verkaufstagen. Es sind Schätzungen; Saison, Kampagnen und Preisänderungen sind nicht enthalten.')}</p>
            <p class="ops-cb-muted" data-forecast-basis style="margin:4px 0 0">${esc(forecastBasis(df))}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <span class="ops-at-badge ${mom >= 0 ? 'live' : 'manual'}">${tr3('Talep İvmesi:', 'Demand momentum:', 'Nachfragetrend:')} <b style="color:${momColor}">${mom >= 0 ? '+' : ''}${mom.toFixed(1)}%</b></span>
            <span class="ops-at-badge manual">${tr3('En Güçlü Gün:', 'Strongest day:', 'Stärkster Tag:')} <b>${esc(weekdayName(df.peak_weekday))}</b></span>
            <span class="ops-at-badge live">${tr3('Güven: ', 'Confidence: ', 'Konfidenz: ')}${esc(confidenceName(df.confidence))}</span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:14px">
          ${horizons.length ? '' : `<p class="ops-cb-muted" style="margin:0">${tr3('Tahmin için en az 3 sipariş ve 2 haftalık geçmiş gerekiyor.', 'A forecast needs at least 3 orders and 2 weeks of history.', 'Eine Prognose braucht mindestens 3 Bestellungen und 2 Wochen Verlauf.')}</p>`}
          ${horizons.map((h) => `
            <div style="border:1px solid var(--od-line,#e4ddd2);border-radius:14px;padding:15px;background:var(--od-well,#fcfbf8)">
              <div style="font-size:11.5px;font-weight:700;color:var(--od-accent-text,#9a702a);text-transform:uppercase;letter-spacing:.06em">${tr3(`Gelecek ${h.days} Gün Tahmini`, `Next ${h.days} Days`, `Nächste ${h.days} Tage`)}</div>
              <div style="font-size:24px;font-weight:800;margin:6px 0;color:var(--ops-ink,#171510)">${fmt(h.projected_revenue)}</div>
              ${h.revenue_high != null ? `<div data-forecast-range style="font-size:12.5px;color:var(--ops-muted,#5a5245)">${tr3('Beklenen aralık:', 'Expected range:', 'Erwartete Spanne:')} <b>${fmt(h.revenue_low)} – ${fmt(h.revenue_high)}</b></div>` : ''}
              <div style="font-size:12.5px;color:var(--ops-muted,#5a5245)">${tr3('Tahmini katkı kârı:', 'Est. contribution profit:', 'Erw. Deckungsbeitrag:')} <b style="color:${Number(h.projected_net_profit) >= 0 ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-negative,#9e2a2b)'}">${fmt(h.projected_net_profit)}</b></div>
              <div style="font-size:12px;color:var(--ops-muted,#786f60);margin-top:3px">${tr3('Beklenen Sipariş:', 'Expected orders:', 'Erwartete Bestellungen:')} <b>${Number(h.projected_orders || 0)} ${tr3('adet</b></', 'units</b></', 'Stk.</b></')}div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="ops-cb-card">
        <h3 style="margin:0">${tr3('SKU Bazlı 30 Günlük Talep &amp; Tedarik Planı', '30-Day Demand &amp; Supply Plan by SKU', '30-Tage-Bedarfs- &amp; Beschaffungsplan je SKU')}</h3>
        <p class="ops-cb-muted" style="margin:4px 0 0">${tr3('Hangi ürünün gelecek 30 günde kaç adet satacağını ve stok açığını önceden görün.', 'See expected units per product for the next 30 days and any stock gap ahead of time.', 'Sehen Sie erwartete Stückzahlen je Produkt für 30 Tage und Bestandslücken im Voraus.')}</p>
        ${skusD.length ? `
          <div style="overflow-x:auto;margin-top:12px">
            <table class="table" style="margin-top:0">
              <thead><tr><${tr3('th>Ürün / SKU</th><th>Mevcut Stok</th><th>Günlük Hız</th><th>30 Günlük Talep</th><th>30G Beklenen Ciro</th><th>Stok Ömrü</th><th>Önerilen Alım</th', 'th>Product / SKU</th><th>In stock</th><th>Daily pace</th><th>30-day demand</th><th>30-day revenue</th><th>Stock cover</th><th>Suggested buy</th', 'th>Produkt / SKU</th><th>Bestand</th><th>Absatz/Tag</th><th>30-Tage-Bedarf</th><th>30-Tage-Umsatz</th><th>Reichweite</th><th>Empf. Einkauf</th')}></tr></thead>
              <tbody>
                ${skusD.map((s) => `
                  <tr>
                    <td>
                      <div style="display:flex;align-items:center;gap:10px;min-width:190px">
                        ${thumbHtml(s.image_url, s.title, 40)}
                        <div><strong>${esc(s.title)}</strong><div style="font-size:11px;color:var(--ops-muted,#786f60)">SKU: ${esc(s.sku)}</div></div>
                      </div>
                    </td>
                    <td><b>${stockText(s.inventory)}</b></td>
                    <td>${Number(s.daily_velocity || 0).toFixed(2)} ${tr3('/ gün</td', '/ day</td', '/ Tag</td')}>
                    <td><b>${s.forecast_30d_units === null ? '—' : Number(s.forecast_30d_units || 0) + ' ' + tr3('adet', 'units', 'Stk.')}</b>${skuForecastNote(s)}</td>
                    <td>${s.forecast_30d_revenue === null ? '—' : fmt(s.forecast_30d_revenue || 0)}</td>
                    <td>${s.stock_coverage_days != null ? `${s.stock_coverage_days} ${tr3('gün', 'days', 'Tage')}` : '—'}</td>
                    <td>${s.pace_basis !== 'ok' || s.inventory === null ? `<span class="ops-at-badge manual">${s.inventory === null ? tr3('Stok bilinmiyor', 'Stock unknown', 'Bestand unbekannt') : s.pace_basis === 'no_sales' ? tr3('Satış yok', 'No sales', 'Keine Verkäufe') : tr3('Geçmiş yetersiz', 'Too little history', 'Zu wenig Verlauf')}</span>` : Number(s.recommended_buy_qty || 0) > 0 ? `<span class="ops-at-badge" style="background:var(--od-wash-negative,#fdecec);color:var(--ops-negative,#9e2a2b)">+${s.recommended_buy_qty} ${tr3('adet al</span', 'to buy</span', 'einkaufen</span')}>` : `<span class="ops-at-badge live">${tr3('Yeterli', 'Enough', 'Ausreichend')}</span>`}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<p class="ops-cb-muted" style="margin:12px 0 0">${tr3('Sipariş geçmişi geldikçe ürün bazlı 30 günlük talep tahmini burada oluşur.', 'The 30-day demand forecast by product appears here as order history builds up.', 'Die 30-Tage-Prognose je Produkt erscheint hier, sobald Bestellhistorie vorliegt.')}</p>`}
      </div>
    `;
  }

  function renderSimulatorTab(p, skus, fmt) {
    const first = skus[0] || { price: 500, unit_cost: 175 };
    const profs = p.channel_profiles || {};
    return `
      <div class="ops-cb-card">
        <h3 style="margin:0">${tr3('Kampanya, İndirim &amp; Komisyon Başabaş Simülatörü', 'Discount &amp; Commission Break-Even Simulator', 'Break-even-Simulator für Rabatt &amp; Provision')}</h3>
        <p class="ops-cb-muted" style="margin:4px 0 14px">${tr3('"Pazaryeri mega indirimine girersem, %15-%25 indirim yaparsam elimde kaç kâr kalır ve başabaş ROAS kaç olur?" sorusunu anında simüle edin.', 'Simulate how much profit is left after a 15–25% campaign discount, and the ROAS you need to break even.', 'Simulieren Sie, wie viel Gewinn nach 15–25 % Rabatt bleibt und welcher ROAS den Break-even erreicht.')}</p>
        <div class="ops-cb-grid2">
          <div class="ops-cb-field">
            <label>${tr3('Üründen Doldur (Opsiyonel)', 'Fill from a product (optional)', 'Aus Produkt übernehmen (optional)')}</label>
            <select id="ops-sim-sku">
              <option value="">${tr3('-- Özel Değer Gir --', '-- Enter your own values --', '-- Eigene Werte --')}</option>
              ${skus.slice(0, 40).map((s, idx) => `<option value="${idx}">${esc(s.title)} (${fmt(s.price)})</option>`).join('')}
            </select>
          </div>
          <div class="ops-cb-field">
            <label>${tr3('Kanal Komisyon Profili Seç', 'Channel commission profile', 'Provisionsprofil des Kanals')}</label>
            <select id="ops-sim-channel">
              <option value="custom">${tr3('Mevcut Değerler', 'Current values', 'Aktuelle Werte')}</option>
              ${['shopify', 'trendyol', 'amazon', 'etsy', 'hepsiburada'].map((ch) => {
                const pr = profs[ch] || {};
                return `<option value="${esc(ch)}">${esc(ch.toUpperCase())} (${tr3('Kom. %', 'Comm. %', 'Prov. %')}${Number(pr.commission_pct || 0)} · ${tr3('Kargo ', 'Shipping ', 'Versand ')}${Number(pr.shipping_per_order || 0)})</option>`;
              }).join('')}
            </select>
          </div>
        </div>
        <div class="ops-cb-grid2">
          <div class="ops-cb-field"><label>${tr3('Normal Satış Fiyatı', 'Regular price', 'Normalpreis')}</label><input id="ops-sim-price" type="number" min="1" step="1" value="${Number(first.price || 500)}"></div>
          <div class="ops-cb-field"><label>${tr3('Ürün maliyeti', 'Product cost', 'Produktkosten')}</label><input id="ops-sim-cogs" type="number" min="0" step="1" value="${Number(first.unit_cost || 175)}"></div>
          <div class="ops-cb-field"><label>${tr3('Komisyon + Stopaj Toplam (%)', 'Commission + withholding (%)', 'Provision + Einbehalt (%)')}</label><input id="ops-sim-comm" type="number" min="0" max="60" step="0.5" value="22"></div>
          <div class="ops-cb-field"><label>${tr3('Kargo + Sabit Kesinti', 'Shipping + fixed fee', 'Versand + Fixgebühr')}</label><input id="ops-sim-ship" type="number" min="0" step="1" value="85"></div>
        </div>
        <div class="ops-cb-field">
          <label>${tr3('Kampanya İndirimi:', 'Campaign discount:', 'Aktionsrabatt:')} <b id="ops-sim-disc-val">%15</b></label>
          <input id="ops-sim-disc" type="range" min="0" max="50" step="1" value="15" style="width:100%;accent-color:#c9963a">
        </div>
        <div id="ops-sim-out" class="ops-at-kpis" style="margin-top:12px"></div>
      </div>
    `;
  }

  function renderProfit() {
    const sec = document.getElementById('sku-profit');
    if (!sec) return;
    const l = w();
    const p = st.profit || {};
    const pnl = p.pnl || {};
    const y = p.yesterday_pnl || {};
    const yKnown = y.net_profit !== null && y.net_profit !== undefined;
    const cfg = p.config || { default_cogs_pct: 35, shipping_per_order: 0, gateway_fee_pct: 2.9, gateway_fee_fixed: 0.3, currency: 'USD' };
    const skus = Array.isArray(p.skus) ? p.skus : [];
    const sym = curSym(p.currency || cfg.currency);
    const fmt = (n) => n === null ? '—' : `${sym}${Number(n || 0).toLocaleString(numLocale(), { maximumFractionDigits: 2 })}`;
    const yValue = yKnown ? y.net_profit : y.profit_before_ads;
    const yesterdayText = (yKnown ? tr3('Dün katkı kârı: ', 'Contribution profit yesterday: ', 'Deckungsbeitrag gestern: ') : tr3('Dün reklam öncesi kâr: ', 'Profit before ads yesterday: ', 'Gewinn vor Werbung gestern: ')) +
      (yValue === null || yValue === undefined ? tr3('veri yok', 'no data', 'keine Daten') : fmt(yValue));
    const cogsPlusFees = Number(pnl.total_cogs || 0) + Number(pnl.total_shipping || 0) + Number(pnl.total_gateway || 0);
    const dg = st.digest || {};
    const trHour = (Number(dg.send_hour_utc ?? 6) + 3) % 24;

    sec.innerHTML = `
      <div class="ops-cb-wrap">
        <div class="ops-cb-hero">
          <div>
            <div class="ops-cb-eyebrow">${esc(l.eyebrow)}</div>
            <h2>${esc(l.title)}</h2>
            <p>${esc(l.sub)}</p>
          </div>
          <div class="ops-cb-pill">
            <span>${esc(l.kpiNetProfit)}</span>
            <strong>${fmt(pnl.net_profit)}</strong>
          </div>
        </div>

        ${st.msg ? `<div class="ops-cb-msg ${st.msg.ok ? 'ok' : 'err'}" style="margin-top:0">${esc(st.msg.text)}</div>` : ''}

        ${p.connected ? `
          <div class="ops-cb-msg" id="ops-profit-basis" style="margin-top:0;background:var(--od-well,#fbf6e9);color:var(--od-accent-text,#6d572e);border:1px solid var(--od-line,#e5d3ad)">
            <div>${esc(tr3('Katkı kârı; ürün, kargo, ödeme ve reklam giderlerinden sonra kalan tutardır. Kira, maaş, yazılım ve vergi dahil değildir.', 'Contribution profit is what is left after product, shipping, payment and ad costs. Rent, salaries, software and tax are not included.', 'Der Deckungsbeitrag bleibt nach Produkt-, Versand-, Zahlungs- und Werbekosten. Miete, Gehälter, Software und Steuern sind nicht enthalten.'))}</div>
            ${(p.data_notes || []).map((n) => `<div style="margin-top:6px">${esc(tr3(n.tr, n.en, n.de))}</div>`).join('')}
            ${Number(pnl.shipping_unknown_orders || 0) > 0 ? `<div style="margin-top:6px" id="ops-ship-unknown">${esc(tr3(`${pnl.shipping_unknown_orders} siparişte kargo maliyeti yok ve kârdan düşülmedi. Kargoyu siz ödüyorsanız gerçek kâr daha düşüktür; maliyeti ayarlardan girebilirsiniz.`, `${pnl.shipping_unknown_orders} orders have no shipping cost and none was deducted. If you pay for shipping, your real profit is lower; you can enter the cost in the settings.`, `Bei ${pnl.shipping_unknown_orders} Bestellungen fehlen Versandkosten, abgezogen wurde nichts. Zahlen Sie den Versand, ist Ihr Gewinn niedriger; die Kosten tragen Sie in den Einstellungen ein.`))}</div>` : ''}
          </div>` : ''}

        ${!p.connected ? `
          <div class="ops-cb-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:var(--od-well,#fbf9f3)">
            <div>
              <strong>${esc(l.noConnTitle)}</strong>
              <p class="ops-cb-muted" style="margin:4px 0 0">${esc(l.noShopMsg)}</p>
              ${p.sync_error ? `<p style="color:var(--ops-negative,#9e2a2b);font-size:12px;margin:6px 0 0">${esc(p.sync_error)}</p>` : ''}
            </div>
            <button type="button" class="ops-cb-btn" id="ops-pr-go-conn">${esc(l.connectBtn)}</button>
          </div>
        ` : `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="ops-at-badge live">${esc(l.liveBadge)} · ${esc(p.shop_domain)} (${esc(window.OPS_DESIGN.orders(pnl.total_orders, pnl.orders || 0))} · ${yesterdayText})</span>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              ${Array.isArray(p.connected_channels) && p.connected_channels.length > 1 ? `
                <select id="ops-pr-store-filter" style="padding:6px 10px;border:1px solid var(--od-line,#dcd3c4);border-radius:8px;font-size:12.5px;background:var(--ops-surface,#fff)">
                  <option value=""${!st.shopFilter ? ' selected' : ''}>${esc(l.allChannelsLbl)} (${p.connected_channels.length})</option>
                  ${p.connected_channels.map((ch) => `<option value="${esc(ch.key)}"${st.shopFilter === ch.key ? ' selected' : ''}>${esc(ch.label)}</option>`).join('')}
                </select>
              ` : ''}
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-pr-refresh">${esc(l.refreshBtn)}</button>
            </div>
          </div>
        `}

        ${Number(p.estimated_sku_count || 0) > 0 ? `<div class="ops-cb-msg" style="background:var(--od-well,#fbf6e9);border:1px solid var(--od-line,#e5d3ad);color:var(--od-accent-text,#6d572e);margin-top:0">${p.estimated_sku_count} ${esc(l.estWarn)}</div>` : ''}
        ${Number(p.critical_stock_skus || 0) > 0 ? `<div class="ops-cb-msg err" style="margin-top:0">${Number(p.critical_stock_skus)} ${tr3('üründe stok bitti ya da 14 günden az kaldı', 'products are out of stock or have under 14 days left', 'Produkte sind ausverkauft oder reichen keine 14 Tage')}</div>` : ''}
        ${Number(p.total_return_bleed || 0) > 0 || (Array.isArray(p.return_bleed_skus) && p.return_bleed_skus.length > 0) ? `
          <div class="ops-cb-msg err" style="margin-top:0;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <span><b>${tr3('İade &amp; Kargo Zararı Radarı:', 'Return &amp; Shipping Loss Radar:', 'Retouren- &amp; Versandverlust-Radar:')}</b> ${(p.return_bleed_skus || []).length} ${tr3('üründe iade / gidiş-dönüş kargo erimesi tespit edildi (Boşa kargo yükü: ', 'products lose margin to returns and round-trip shipping (wasted shipping: ', 'Produkte verlieren Marge durch Retouren und doppelten Versand (vergeblicher Versand: ')}<b>${fmt(p.total_return_bleed || 0)}</b>).</span>
            <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-sku-flt="bleed" style="background:var(--ops-surface,#fff)">${tr3('Zararlı SKU\'ları Gör →', 'View affected SKUs →', 'Betroffene SKUs ansehen →')}</button>
          </div>
        ` : ''}

        <div class="ops-at-kpis">
          <div class="ops-at-kpi"><span>${esc(l.kpiNetSales)}</span><strong>${p.connected ? fmt(pnl.net_sales || 0) : esc(tr3('Veri Yok', 'Unavailable', 'Nicht verfügbar'))}</strong></div>
          <div class="ops-at-kpi"><span>${esc(l.kpiCogsFees)}</span><strong>${p.connected ? fmt(cogsPlusFees) : esc(tr3('Mağaza Gerekli', 'Store Required', 'Shop nötig'))}</strong></div>
          <div class="ops-at-kpi"><span>${esc(l.kpiAds)}</span><strong>${fmt(pnl.ad_spend)}</strong></div>
          <div class="ops-at-kpi"><span>${esc(l.kpiNetProfit)}</span><strong style="color:${!p.connected ? 'var(--ops-muted,#6f675a)' : (Number(pnl.net_profit || 0) >= 0 ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-negative,#9e2a2b)')}">${p.connected ? (pnl.net_profit === null ? '—' : `${fmt(pnl.net_profit)} · %${Number(pnl.net_margin_pct || 0).toFixed(1)}`) : esc(tr3('Bağlantı Bekleniyor', 'Awaiting Sync', 'Warte auf Sync'))}</strong></div>
        </div>

        <div class="ops-cb-subtabs" style="margin:4px 0 0">
          <button type="button" class="ops-cb-subtab${st.profitTab === 'skus' ? ' active' : ''}" data-pr-tab="skus">${esc(l.tabSkus)} (${skus.length})</button>
          <button type="button" class="ops-cb-subtab${st.profitTab === 'arbitrage' ? ' active' : ''}" data-pr-tab="arbitrage">${esc(l.tabArbitrage)}</button>
          <button type="button" class="ops-cb-subtab${st.profitTab === 'forecast' ? ' active' : ''}" data-pr-tab="forecast">${esc(l.tabForecast)}</button>
          <button type="button" class="ops-cb-subtab${st.profitTab === 'simulator' ? ' active' : ''}" data-pr-tab="simulator">${esc(l.tabSim)}</button>
          <button type="button" class="ops-cb-subtab${st.profitTab === 'settings' ? ' active' : ''}" data-pr-tab="settings">${esc(l.tabSettings)}</button>
          <button type="button" class="ops-cb-subtab${st.profitTab === 'digest' ? ' active' : ''}" data-pr-tab="digest">${esc(l.tabDigest)}</button>
        </div>

        ${st.profitTab === 'arbitrage' ? renderArbitrageTab(p, fmt) : st.profitTab === 'forecast' ? renderForecastTab(p, fmt) : st.profitTab === 'simulator' ? renderSimulatorTab(p, skus, fmt) : st.profitTab === 'settings' ? `
          <div class="ops-cb-card">
            <h3>${esc(l.cfgTitle)}</h3>
            <div class="ops-cb-grid2" style="margin-top:10px">
              <div class="ops-cb-field"><label>${esc(l.defCogsLbl)}</label><input id="ops-pr-cogs-pct" type="number" min="0" max="100" step="0.5" value="${Number(cfg.default_cogs_pct ?? 35)}"></div>
              <div class="ops-cb-field"><label>${esc(l.shipLbl)}</label><input id="ops-pr-ship" type="number" min="0" step="0.1" value="${Number(cfg.shipping_per_order ?? 0)}"></div>
              <div class="ops-cb-field"><label>${esc(l.gwPctLbl)}</label><input id="ops-pr-gw-pct" type="number" min="0" max="30" step="0.1" value="${Number(cfg.gateway_fee_pct ?? 2.9)}"></div>
              <div class="ops-cb-field"><label>${esc(l.gwFixLbl)}</label><input id="ops-pr-gw-fix" type="number" min="0" step="0.05" value="${Number(cfg.gateway_fee_fixed ?? 0.3)}"></div>
            </div>
            <div class="ops-cb-field">
              <label>${esc(l.curLbl)}</label>
              <select id="ops-pr-cur">
                <option value="TRY"${cfg.currency === 'TRY' ? ' selected' : ''}>TRY (₺)</option>
                <option value="USD"${cfg.currency === 'USD' ? ' selected' : ''}>USD ($)</option>
                <option value="EUR"${cfg.currency === 'EUR' ? ' selected' : ''}>EUR (€)</option>
              </select>
            </div>
            <button type="button" class="ops-cb-btn" id="ops-pr-save-cfg">${esc(l.saveCfgBtn)}</button>
          </div>
          ${renderChannelProfilesCard(p)}
        ` : st.profitTab === 'digest' ? `
          <div class="ops-cb-card">
            <h3>${esc(l.digestTitle)}</h3>
            <p class="ops-cb-muted" style="margin-top:6px">${esc(l.digestSub)}</p>
            <label class="ops-cb-toggle" style="margin:10px 0">
              <span style="font-size:13px;font-weight:600">${esc(l.digestOn)}</span>
              <input type="checkbox" id="ops-dg-enabled"${dg.enabled ? ' checked' : ''}>
            </label>
            <div class="ops-cb-grid2">
              <div class="ops-cb-field"><label><input type="checkbox" id="ops-dg-ch-email"${dg.channel_email !== false ? ' checked' : ''} style="width:auto;margin-right:6px">${esc(l.digestEmailLbl)}</label><input id="ops-dg-email" type="email" value="${esc(dg.recipient_email || '')}" placeholder="ornek@firma.com"></div>
              <div class="ops-cb-field"><label>${esc(l.digestHourLbl)}</label>
                <select id="ops-dg-hour">
                  ${[7, 8, 9, 10, 11, 18, 20].map((hr) => `<option value="${(hr + 21) % 24}"${hr === trHour ? ' selected' : ''}>${String(hr).padStart(2, '0')}:00 TR</option>`).join('')}
                </select>
              </div>
            </div>
            <div style="border-top:1px dashed var(--od-line,#e2dac9);padding-top:10px;margin-top:6px">
              <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;margin-bottom:8px">
                <input type="checkbox" id="ops-dg-ch-tg"${dg.channel_telegram ? ' checked' : ''} style="width:auto"> ${tr3('Telegram Bot Sabah Özeti', 'Telegram bot morning brief', 'Telegram-Bot-Morgenbericht')} ${dg.telegram_configured ? `<span class="ops-at-badge live">✓ Bağlı (${esc(dg.telegram_token_masked || 'aktif')})</span>` : ''}
              </label>
              <div class="ops-cb-grid2" style="gap:8px">
                <div class="ops-cb-field"><label style="font-size:11.5px">Telegram Bot Token</label><input id="ops-dg-tg-tok" type="password" placeholder="${dg.telegram_configured ? 'Kayıtlı (değiştirmek için yazın)' : '123456:ABC...'}"></div>
                <div class="ops-cb-field"><label style="font-size:11.5px">Telegram Chat ID</label><input id="ops-dg-tg-cid" type="text" value="${esc(dg.telegram_chat_id || '')}" placeholder="-100... veya 987654321"></div>
              </div>
              <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;margin:6px 0">
                <input type="checkbox" id="ops-dg-ch-slack"${dg.channel_slack ? ' checked' : ''} style="width:auto"> Slack Webhook Sabah Özeti ${dg.slack_configured ? `<span class="ops-at-badge live">✓ Bağlı (${esc(dg.slack_webhook_masked || 'aktif')})</span>` : ''}
              </label>
              <div class="ops-cb-field"><input id="ops-dg-slack" type="password" placeholder="${dg.slack_configured ? 'Kayıtlı Webhook (değiştirmek için yazın)' : 'https://hooks.slack.com/services/...'}"></div>
            </div>
            <div class="ops-cb-actions">
              <button type="button" class="ops-cb-btn" id="ops-dg-save">${esc(l.digestSaveBtn)}</button>
              <button type="button" class="ops-cb-btn-ghost" id="ops-dg-now">${esc(l.digestNowBtn)}</button>
            </div>
            ${st.digestMsg ? `<div class="ops-cb-msg ${st.digestMsg.ok ? 'ok' : 'err'}" style="margin-top:10px">${esc(st.digestMsg.text)}</div>` : ''}
            ${dg.last_sent_date ? `<p class="ops-cb-muted" style="margin:8px 0 0;font-size:12px">Son gönderim: ${esc(dg.last_sent_date)}</p>` : ''}
            ${st.digestPreview ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-size:12.5px;font-weight:700">E-posta &amp; Mesaj Önizlemesini Aç</summary><div style="margin-top:10px;border:1px solid var(--od-line,#e4ddd2);border-radius:10px;overflow:auto">${st.digestPreview}</div></details>` : ''}
          </div>
        ` : `
          <div class="ops-cb-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <div>
              <h3 style="margin:0">${esc(l.skuTitle)} (${skus.length} ${tr3('Ürün)</h3', 'products)</h3', 'Produkte)</h3')}>
              <p class="ops-cb-muted" style="margin:4px 0 0">${tr3('Ürün fotoğrafları, Shopify satış fiyatları, birim maliyetler ve katkı kârı marjları.', 'Product photos, Shopify prices, unit costs and contribution margins.', 'Produktfotos, Shopify-Preise, Stückkosten und Deckungsbeitragsmargen.')}</p>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${skus.length ? '<button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-sku-csv-dl">' + tr3('Maliyet şablonunu indir (CSV)', 'Download cost template (CSV)', 'Kostenvorlage laden (CSV)') + '</button><label class="ops-cb-btn-ghost ops-cb-btn-sm" style="cursor:pointer;display:inline-flex;align-items:center">' + tr3('Maliyetleri toplu yükle (.csv)', 'Upload costs in bulk (.csv)', 'Kosten gesammelt hochladen (.csv)') + '<input type="file" id="ops-sku-csv-up" accept=".csv,text/csv" style="display:none"></label>' : ''}
              <button type="button" class="${st.skuView === 'cards' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" id="ops-sku-view-cards">${tr3('Galeri / Kartlar', 'Gallery / Cards', 'Galerie / Karten')}</button>
              <button type="button" class="${st.skuView === 'table' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" id="ops-sku-view-table">${tr3('Maliyet Tablosu', 'Cost table', 'Kostentabelle')}</button>
            </div>
          </div>
          ${skus.length ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px">
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button type="button" class="${st.skuFilter === 'all' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" data-sku-flt="all">${tr3('Tümü ', 'All ', 'Alle ')}(${skus.length})</button>
                <button type="button" class="${st.skuFilter === 'estimated' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" data-sku-flt="estimated">${tr3('Maliyeti Tahmini ', 'Estimated cost ', 'Geschätzte Kosten ')}(${skus.filter((x) => x.cost_source === 'estimated').length})</button>
                <button type="button" class="${st.skuFilter === 'risk' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" data-sku-flt="risk">${tr3('Düşük Marj / Zarar ', 'Low margin / loss ', 'Geringe Marge / Verlust ')}(${skus.filter((x) => x.status !== 'profitable').length})</button>
                <button type="button" class="${st.skuFilter === 'bleed' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" data-sku-flt="bleed">${tr3('İade &amp; Zarar ', 'Returns &amp; losses ', 'Retouren &amp; Verluste ')}(${skus.filter((x) => Number(x.refunded_units || 0) > 0 || x.status === 'losing').length})</button>
                <button type="button" class="${st.skuFilter === 'reorder' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" data-sku-flt="reorder">${tr3('Stok Kritik ', 'Critical stock ', 'Kritischer Bestand ')}(${skus.filter((x) => x.reorder_status === 'critical' || x.reorder_status === 'out_of_stock').length})</button>
              </div>
              <input id="ops-sku-search" type="search" value="${esc(st.skuQuery)}" ${tr3('placeholder="Ürün adı veya SKU ara…"', 'placeholder="Search product or SKU…"', 'placeholder="Produkt oder SKU suchen…"')} style="min-width:210px;padding:7px 12px;border:1px solid var(--od-line,#dcd3c4);border-radius:99px;font-size:12.5px">
            </div>
            ${(() => {
              const q = (st.skuQuery || '').trim().toLowerCase();
              const filteredSkus = skus.filter((s) => {
                if (st.skuFilter === 'estimated' && s.cost_source !== 'estimated') return false;
                if (st.skuFilter === 'risk' && s.status === 'profitable') return false;
                if (st.skuFilter === 'bleed' && !(Number(s.refunded_units || 0) > 0 || s.status === 'losing')) return false;
                if (st.skuFilter === 'reorder' && s.reorder_status !== 'critical' && s.reorder_status !== 'out_of_stock') return false;
                if (q && !`${s.title} ${s.sku} ${s.category || ''}`.toLowerCase().includes(q)) return false;
                return true;
              });
              const stockBadge = (s) => {
                const qty = Number(s.suggested_reorder_qty || 0), bad = (text) => `<span class="ops-at-badge" style="background:var(--od-wash-negative,#fdecec);color:var(--ops-negative,#9e2a2b)">${text}</span>`;
                const more = qty > 0 ? ` · +${qty} ${tr3('öneri', 'suggested', 'empfohlen')}` : '';
                if (s.reorder_status === 'not_needed') return `<span class="ops-at-badge manual">${s.stock_basis === 'gift_card' ? tr3('Hediye kartı', 'Gift card', 'Geschenkkarte') : tr3('Satışta değil', 'Not on sale', 'Nicht im Verkauf')}</span>`;
                if (s.reorder_status === 'unknown') return `<span class="ops-at-badge manual">${tr3('Stok takibi kapalı', 'Stock not tracked', 'Bestand nicht erfasst')}</span>`;
                if (s.reorder_status === 'out_of_stock') return bad(tr3('Stokta yok', 'Out of stock', 'Ausverkauft') + more);
                if (s.reorder_status === 'critical') return bad(`${s.days_of_stock_left} ${tr3('gün kaldı', 'days left', 'Tage übrig')}${more}`);
                if (s.reorder_status === 'warning') return `<span class="ops-at-badge manual">${s.days_of_stock_left} ${tr3('gün kaldı', 'days left', 'Tage übrig')}</span>`;
                return `<span class="ops-at-badge live">${s.days_of_stock_left ? `${s.days_of_stock_left} ${tr3('gün stok', 'days of stock', 'Tage Bestand')}` : tr3('Yeterli stok', 'Enough stock', 'Genug Bestand')}</span>`;
              };
              if (!filteredSkus.length) return `<p class="ops-cb-muted" style="margin:14px 0 0">${tr3('Filtreye uyan ürün bulunamadı.', 'No product matches the filter.', 'Kein Produkt entspricht dem Filter.')}</p>`;
              if (st.skuView === 'cards') {
                return `
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px;margin-top:14px">
                    ${filteredSkus.map((s) => `
                      <div style="border:1px solid var(--od-line,#e4ddd2);border-radius:14px;padding:14px;background:var(--od-well,#fcfbf8);display:grid;gap:10px">
                        <div style="display:flex;gap:12px;align-items:center">
                          ${thumbHtml(s.image_url, s.title, 64)}
                          <div style="min-width:0">
                            <strong style="display:block;font-size:13.5px;line-height:1.35">${esc(s.title)}</strong>
                            <div style="font-size:11.5px;color:var(--ops-muted,#786f60);margin-top:3px">SKU: ${esc(s.sku)} · ${tr3('Stok: ', 'Stock: ', 'Bestand: ')}${stockText(s.inventory)}</div>
                            <div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap">${stockBadge(s)}${Number(s.refunded_units || 0) > 0 ? `<span class="ops-at-badge" style="background:var(--od-wash-negative,#fdecec);color:var(--ops-negative,#9e2a2b)">${tr3('İade %', 'Returns %', 'Retouren %')}${Number(s.return_rate_pct || 0)} · ${tr3('Kargo Kayıp ', 'Shipping loss ', 'Versandverlust ')}${fmt(s.wasted_shipping || 0)}</span>` : ''}</div>
                          </div>
                        </div>
                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;background:var(--ops-surface,#fff);border:1px solid var(--od-line,#eee7da);border-radius:10px;padding:10px">
                          <div><span style="color:var(--ops-muted,#786f60);display:block">${tr3('Satış Fiyatı', 'Price', 'Preis')}</span><strong>${fmt(s.price || 0)}</strong></div>
                          <div><span style="color:var(--ops-muted,#786f60);display:block">${tr3('Birim Kâr', 'Unit profit', 'Gewinn/Stück')}</span><strong style="color:${Number(s.unit_profit ?? ((s.price || 0) - (s.unit_cost || 0))) >= 0 ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-negative,#9e2a2b)'}">${fmt(s.unit_profit ?? ((s.price || 0) - (s.unit_cost || 0)))}</strong></div>
                          <div><span style="color:var(--ops-muted,#786f60);display:block">${tr3('Satılan Adet', 'Units sold', 'Verkauft')}</span><strong>${Number(s.units_sold || 0)}</strong></div>
                          <div><span style="color:var(--ops-muted,#786f60);display:block">${tr3('Toplam katkı kârı', 'Total contribution profit', 'Deckungsbeitrag ges.')}</span><strong style="color:${Number(s.net_profit || 0) >= 0 ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-negative,#9e2a2b)'}">${fmt(s.net_profit || 0)} (%${Number(s.net_margin_pct || 0).toFixed(1)})</strong></div>
                        </div>
                        <div style="display:flex;gap:8px;align-items:center">
                          <div style="flex:1">
                            <div style="font-size:11px;color:var(--ops-muted,#786f60);margin-bottom:3px">${s.cost_source === 'manual' ? tr3('Senin girdiğin maliyet', 'Cost you entered', 'Von Ihnen erfasst') : (s.cost_source === 'shopify' ? tr3('Shopify Maliyeti', 'Shopify cost', 'Shopify-Kosten') : tr3('Tahmini maliyet', 'Estimated cost', 'Geschätzte Kosten'))}</div>
                            <input type="number" min="0" step="0.1" value="${Number(s.unit_cost || 0)}" data-sku-input="${esc(s.sku_key)}" style="width:100%;padding:7px 9px;border:1px solid var(--od-line,#dcd3c4);border-radius:8px">
                          </div>
                          <button type="button" class="ops-cb-btn ops-cb-btn-sm" style="margin-top:16px" data-save-sku="${esc(s.sku_key)}" data-sku-title="${esc(s.title)}">${esc(l.saveSku)}</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                `;
              }
              return `
                <div style="overflow-x:auto;margin-top:12px">
                  <table class="table" style="margin-top:0">
                    <thead><tr><th>${esc(l.colSku)}</th><${tr3('th>Stok Tahmini</th><th>Fiyat</th', 'th>Stock outlook</th><th>Price</th', 'th>Bestandsprognose</th><th>Preis</th')}><th>${esc(l.colSold)}</th><th>${esc(l.colRev)}</th><th>${esc(l.colCost)}</th><th>${esc(l.colFees)}</th><th>${esc(l.colProfit)}</th><th>${esc(l.colMargin)}</th><th></th></tr></thead>
                    <tbody>
                      ${filteredSkus.map((s) => `
                        <tr>
                          <td>
                            <div style="display:flex;align-items:center;gap:10px;min-width:210px">
                              ${thumbHtml(s.image_url, s.title, 46)}
                              <div>
                                <strong>${esc(s.title)}</strong>
                                <div style="font-size:11.5px;color:var(--ops-muted,#786f60)">SKU: ${esc(s.sku)} · ${tr3('Stok: ', 'Stock: ', 'Bestand: ')}${stockText(s.inventory)}${Number(s.refunded_units || 0) > 0 ? ` · <span style="color:var(--ops-negative,#9e2a2b);font-weight:700">${tr3('İade: %', 'Returns: %', 'Retouren: %')}${Number(s.return_rate_pct || 0)} (-${fmt(s.wasted_shipping || 0)})</span>` : ''}</div>
                              </div>
                            </div>
                          </td>
                          <td>${stockBadge(s)}</td>
                          <td>${fmt(s.price || 0)}</td>
                          <td>${Number(s.units_sold || 0)}</td>
                          <td>${fmt(s.gross_revenue || 0)}</td>
                          <td><input type="number" min="0" step="0.1" value="${Number(s.unit_cost || 0)}" data-sku-input="${esc(s.sku_key)}" style="width:92px;padding:6px 8px;border:1px solid var(--od-line,#dcd3c4);border-radius:7px"><div style="font-size:10.5px;color:var(--ops-muted,#8a8071)">${s.cost_source === 'manual' ? tr3('Senin girdiğin maliyet', 'Cost you entered', 'Von Ihnen erfasst') : (s.cost_source === 'shopify' ? tr3('Shopify Maliyeti', 'Shopify cost', 'Shopify-Kosten') : tr3('Tahmini %', 'Estimated %', 'Geschätzt %'))}</div></td>
                          <td>${fmt(Number(s.shipping_alloc || 0) + Number(s.gateway_alloc || 0))}</td>
                          <td style="color:${Number(s.net_profit || 0) >= 0 ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-negative,#9e2a2b)'};font-weight:700">${fmt(s.net_profit || 0)}</td>
                          <td><span class="ops-at-badge ${s.status === 'profitable' ? 'live' : 'manual'}">%${Number(s.net_margin_pct || 0).toFixed(1)}</span></td>
                          <td><button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-save-sku="${esc(s.sku_key)}" data-sku-title="${esc(s.title)}">${esc(l.saveSku)}</button></td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              `;
            })()}
          ` : `<p class="ops-cb-muted" style="margin:8px 0 0">${tr3('Shopify mağazanız bağlandığında ürünleriniz, fotoğrafları ve maliyetleri burada otomatik listelenir.', 'Once your Shopify store is connected, products, photos and costs appear here automatically.', 'Sobald Ihr Shopify-Shop verbunden ist, erscheinen Produkte, Fotos und Kosten hier automatisch.')}</p>`}
          </div>
        `}
      </div>
    `;

    sec.querySelectorAll('[data-pr-tab]').forEach((tb) => {
      tb.onclick = () => {
        st.profitTab = tb.getAttribute('data-pr-tab') || 'skus';
        renderProfit();
      };
    });

    const connBtn = sec.querySelector('#ops-pr-go-conn');
    if (connBtn) connBtn.onclick = () => { if (typeof window.go === 'function') window.go('connections'); };

    const vCards = sec.querySelector('#ops-sku-view-cards');
    const vTable = sec.querySelector('#ops-sku-view-table');
    if (vCards) vCards.onclick = () => { st.skuView = 'cards'; renderProfit(); };
    if (vTable) vTable.onclick = () => { st.skuView = 'table'; renderProfit(); };
    sec.querySelectorAll('[data-sku-flt]').forEach((fb) => {
      fb.onclick = () => { st.skuFilter = fb.getAttribute('data-sku-flt') || 'all'; renderProfit(); };
    });
    const skuSearchInp = sec.querySelector('#ops-sku-search');
    if (skuSearchInp) {
      skuSearchInp.oninput = () => {
        st.skuQuery = skuSearchInp.value;
        const pos = skuSearchInp.selectionStart || st.skuQuery.length;
        renderProfit();
        const nextInp = document.querySelector('#sku-profit #ops-sku-search');
        if (nextInp) { nextInp.focus(); try { nextInp.setSelectionRange(pos, pos); } catch {} }
      };
    }

    const refBtn = sec.querySelector('#ops-pr-refresh');
    if (refBtn) refBtn.onclick = async () => { refBtn.disabled = true; refBtn.textContent = l.working; await refreshProfit(true); };
    const stFilterSel = sec.querySelector('#ops-pr-store-filter');
    if (stFilterSel) stFilterSel.onchange = () => window.opsSetShop(stFilterSel.value);

    const saveCfgBtn = sec.querySelector('#ops-pr-save-cfg');
    if (saveCfgBtn) saveCfgBtn.onclick = async () => {
      const b = saveCfgBtn;
      b.disabled = true; b.textContent = l.working;
      try {
        const res = await apiCall('/profit/config', {
          shop_domain: p.shop_domain || '',
          default_cogs_pct: Number(sec.querySelector('#ops-pr-cogs-pct').value || 35),
          shipping_per_order: Number(sec.querySelector('#ops-pr-ship').value || 0),
          gateway_fee_pct: Number(sec.querySelector('#ops-pr-gw-pct').value || 2.9),
          gateway_fee_fixed: Number(sec.querySelector('#ops-pr-gw-fix').value || 0.3),
          currency: sec.querySelector('#ops-pr-cur').value || 'USD',
          view: shopNow(),
        });
        st.profit = res;
        st.msg = { text: 'Kârlılık ayarları kaydedildi ve tüm SKU kârları yeniden hesaplandı.', ok: true };
        hydrateOverviewAndLedgerAndCustomers();
        renderProfit();
      } catch (err) {
        st.msg = { text: err.message, ok: false };
        renderProfit();
      }
    };

    sec.querySelectorAll('[data-save-ch-prof]').forEach((btn) => {
      btn.onclick = async () => {
        const ch = btn.getAttribute('data-save-ch-prof');
        const readVal = (f) => Number(sec.querySelector(`[data-ch-in="${CSS.escape(ch)}"][data-f="${f}"]`)?.value || 0);
        btn.disabled = true; btn.textContent = l.working;
        try {
          const res = await apiCall('/profit/channel-profile', {
            channel: ch,
            commission_pct: readVal('commission_pct'),
            withholding_pct: readVal('withholding_pct'),
            fixed_fee: readVal('fixed_fee'),
            shipping_per_order: readVal('shipping_per_order'),
          });
          st.profit = res;
          st.msg = { text: `${ch.toUpperCase()} komisyon, stopaj ve kargo profili kaydedildi; tüm kanallar yeniden hesaplandı.`, ok: true };
          hydrateOverviewAndLedgerAndCustomers();
          renderProfit();
        } catch (err) {
          st.msg = { text: err.message, ok: false };
          renderProfit();
        }
      };
    });

    const simOut = sec.querySelector('#ops-sim-out');
    if (simOut) {
      const simSku = sec.querySelector('#ops-sim-sku');
      const simCh = sec.querySelector('#ops-sim-channel');
      const simPrice = sec.querySelector('#ops-sim-price');
      const simCogs = sec.querySelector('#ops-sim-cogs');
      const simComm = sec.querySelector('#ops-sim-comm');
      const simShip = sec.querySelector('#ops-sim-ship');
      const simDisc = sec.querySelector('#ops-sim-disc');
      const simDiscLbl = sec.querySelector('#ops-sim-disc-val');

      const updateSim = () => {
        const price = Math.max(1, Number(simPrice.value || 0));
        const cogs = Math.max(0, Number(simCogs.value || 0));
        const commPct = Math.max(0, Math.min(80, Number(simComm.value || 0))) / 100;
        const shipFixed = Math.max(0, Number(simShip.value || 0));
        const discPct = Math.max(0, Math.min(90, Number(simDisc.value || 0)));
        if (simDiscLbl) simDiscLbl.textContent = `%${discPct}`;

        const effPrice = price * (1 - discPct / 100);
        const fees = effPrice * commPct + shipFixed;
        const netUnit = effPrice - cogs - fees;
        const marginPct = effPrice > 0 ? (netUnit / effPrice) * 100 : 0;

        // Break-even min price where P*(1-comm) = cogs + shipFixed -> P_be = (cogs + shipFixed)/(1 - commPct)
        const keep = Math.max(0.1, 1 - commPct);
        const bePrice = (cogs + shipFixed) / keep;
        const maxDiscPct = Math.max(0, ((price - bePrice) / price) * 100);
        const minBeRoas = netUnit > 0 ? effPrice / netUnit : 0;

        simOut.innerHTML = `
          <div class="ops-at-kpi"><span>${tr3('İndirimli Satış Fiyatı', 'Discounted price', 'Rabattpreis')}</span><strong>${fmt(effPrice)}</strong></div>
          <div class="ops-at-kpi"><span>${tr3('Birim katkı kârı &amp; Marj', 'Unit contribution profit &amp; margin', 'Deckungsbeitrag/Stück &amp; Marge')}</span><strong style="color:${netUnit >= 0 ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-negative,#9e2a2b)'}">${fmt(netUnit)} · %${marginPct.toFixed(1)}</strong></div>
          <div class="ops-at-kpi"><span>${tr3('Başabaş Maks. İndirim', 'Max. discount at break-even', 'Max. Rabatt bis Break-even')}</span><strong style="color:var(--od-accent-text,#9a702a)">%${maxDiscPct.toFixed(1)}</strong></div>
          <div class="ops-at-kpi"><span>${tr3('Min. Başabaş ROAS', 'Min. break-even ROAS', 'Min. Break-even-ROAS')}</span><strong>${netUnit > 0 ? `${minBeRoas.toFixed(2)}×` : tr3('Zarar Ediyor', 'Losing money', 'Verlust')}</strong></div>
        `;
      };

      if (simSku) {
        simSku.onchange = () => {
          const item = skus[Number(simSku.value)];
          if (item) {
            simPrice.value = Number(item.price || 0);
            simCogs.value = Number(item.unit_cost || 0);
            updateSim();
          }
        };
      }
      if (simCh) {
        simCh.onchange = () => {
          const pr = (p.channel_profiles || {})[simCh.value];
          if (pr) {
            simComm.value = (Number(pr.commission_pct || 0) + Number(pr.withholding_pct || 0)).toFixed(1);
            simShip.value = (Number(pr.shipping_per_order || 0) + Number(pr.fixed_fee || 0)).toFixed(1);
            updateSim();
          }
        };
      }
      [simPrice, simCogs, simComm, simShip, simDisc].forEach((inp) => inp && inp.addEventListener('input', updateSim));
      updateSim();
    }

    sec.querySelectorAll('[data-save-sku]').forEach((b) => {
      b.onclick = async () => {
        const sKey = b.getAttribute('data-save-sku');
        const inp = sec.querySelector(`[data-sku-input="${CSS.escape(sKey)}"]`);
        const unit_cost = Number(inp?.value || 0);
        b.disabled = true; b.textContent = '…';
        try {
          const res = await apiCall('/profit/sku', {
            shop_domain: p.shop_domain || '',
            sku_key: sKey,
            product_title: b.getAttribute('data-sku-title') || sKey,
            unit_cost,
            currency: p.currency || '',
            view: shopNow(),
          });
          st.profit = res;
          st.msg = { text: `${b.getAttribute('data-sku-title') || sKey} için birim maliyet (${unit_cost}) kaydedildi.`, ok: true };
          hydrateOverviewAndLedgerAndCustomers();
          renderProfit();
        } catch (err) {
          st.msg = { text: err.message, ok: false };
          renderProfit();
        }
      };
    });

    const csvDlBtn = sec.querySelector('#ops-sku-csv-dl');
    if (csvDlBtn) {
      csvDlBtn.onclick = () => {
        const lines = ['sku_key,sku,title,price,unit_cost'];
        skus.forEach((s) => {
          const safeTitle = `"${String(s.title || '').replace(/"/g, '""')}"`;
          lines.push(`"${String(s.sku_key || '').replace(/"/g, '""')}","${String(s.sku || '').replace(/"/g, '""')}",${safeTitle},${Number(s.price || 0)},${Number(s.unit_cost || 0)}`);
        });
        const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'ops-cogs-sablon.csv';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      };
    }

    const csvUpInp = sec.querySelector('#ops-sku-csv-up');
    if (csvUpInp) {
      csvUpInp.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((ln) => ln.trim());
          if (lines.length < 2) throw new Error(tr3('CSV dosyasında başlık ve en az 1 ürün satırı olmalı.', 'The CSV needs a header and at least one product row.', 'Die CSV braucht eine Kopfzeile und mindestens eine Produktzeile.'));
          const delim = (lines[0].split(';').length > lines[0].split(',').length) ? ';' : ',';
          const splitCsv = (row) => {
            const out = [];
            let cur = ''; let inQ = false;
            for (let i = 0; i < row.length; i++) {
              const ch = row[i];
              if (ch === '"') { if (inQ && row[i + 1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
              else if (ch === delim && !inQ) { out.push(cur.trim()); cur = ''; }
              else cur += ch;
            }
            out.push(cur.trim());
            return out;
          };
          const headers = splitCsv(lines[0]).map((h) => h.toLowerCase().trim());
          const idxKey = headers.findIndex((h) => ['sku_key', 'sku', 'key'].includes(h));
          const idxTitle = headers.findIndex((h) => ['title', 'product_title', 'urun', 'ürün'].includes(h));
          const idxCost = headers.findIndex((h) => ['unit_cost', 'cost', 'cogs', 'maliyet'].includes(h));
          if (idxKey < 0 || idxCost < 0) throw new Error(tr3('CSV başlığında sku_key (veya sku) ve unit_cost sütunu olmalıdır.', 'The CSV header needs sku_key (or sku) and unit_cost.', 'Die CSV-Kopfzeile braucht sku_key (oder sku) und unit_cost.'));
          const items = [];
          lines.slice(1).forEach((ln) => {
            const cols = splitCsv(ln);
            const sku_key = (cols[idxKey] || '').trim();
            const rawCost = String(cols[idxCost] || '').replace(',', '.');
            const unit_cost = Number(rawCost);
            if (sku_key && Number.isFinite(unit_cost) && unit_cost >= 0) {
              items.push({ sku_key, product_title: idxTitle >= 0 ? (cols[idxTitle] || sku_key) : sku_key, unit_cost });
            }
          });
          if (!items.length) throw new Error(tr3('Geçerli maliyet satırı okunamadı.', 'No valid cost row was found.', 'Keine gültige Kostenzeile gefunden.'));
          const res = await apiCall('/profit/sku/bulk', { shop_domain: p.shop_domain || '', items, currency: p.currency || '', view: shopNow() });
          st.profit = res;
          st.msg = { text: `Toplu Maliyetler yüklendi (${res.updated_count || items.length} SKU güncellendi).`, ok: true };
          hydrateOverviewAndLedgerAndCustomers();
          renderProfit();
        } catch (err) {
          st.msg = { text: err.message, ok: false };
          renderProfit();
        }
      };
    }

    const dgSaveBtn = sec.querySelector('#ops-dg-save');
    if (dgSaveBtn) dgSaveBtn.onclick = async () => {
      const b = dgSaveBtn;
      b.disabled = true; b.textContent = l.working;
      try {
        const res = await apiCall('/digest/settings', {
          enabled: !!sec.querySelector('#ops-dg-enabled').checked,
          recipient_email: sec.querySelector('#ops-dg-email').value.trim(),
          send_hour_utc: Number(sec.querySelector('#ops-dg-hour').value || 6),
          shop_domain: p.shop_domain || '',
          channel_email: !!sec.querySelector('#ops-dg-ch-email')?.checked,
          channel_telegram: !!sec.querySelector('#ops-dg-ch-tg')?.checked,
          channel_slack: !!sec.querySelector('#ops-dg-ch-slack')?.checked,
          telegram_bot_token: sec.querySelector('#ops-dg-tg-tok')?.value.trim() || '',
          telegram_chat_id: sec.querySelector('#ops-dg-tg-cid')?.value.trim() || '',
          slack_webhook_url: sec.querySelector('#ops-dg-slack')?.value.trim() || '',
        });
        st.digest = { ...st.digest, ...res };
        st.digestMsg = { text: 'Günlük sabah Katkı Kârı & ROAS özet ayarları (E-posta / Telegram / Slack) kaydedildi.', ok: true };
        renderOnboardingAndPwa();
        renderProfit();
      } catch (err) {
        st.digestMsg = { text: err.message, ok: false };
        renderProfit();
      }
    };

    const dgNowBtn = sec.querySelector('#ops-dg-now');
    if (dgNowBtn) dgNowBtn.onclick = async () => {
      const b = dgNowBtn;
      b.disabled = true; b.textContent = l.working;
      try {
        const res = await apiCall('/digest/send-now', {});
        st.digestPreview = res.preview_html || '';
        const delivered = [];
        if (res.email_sent) delivered.push(`E-posta (${res.recipient})`);
        if (res.telegram_sent) delivered.push('Telegram ✓');
        if (res.slack_sent) delivered.push('Slack ✓');
        st.digestMsg = delivered.length
          ? { text: `Günlük özet başarıyla gönderildi: ${delivered.join(' · ')}`, ok: true }
          : { text: `Özet hazırlandı fakat aktif kanal teslimatı yapılamadı (E-posta için RESEND_API_KEY, veya Telegram/Slack bilgilerinizi kaydedin). Alttan önizleyebilirsiniz.`, ok: false };
        renderProfit();
      } catch (err) {
        st.digestMsg = { text: err.message, ok: false };
        renderProfit();
      }
    };
  }

  window.opsGetLiveProfitSnapshot = () => st.profit;
  // One choice of store for the whole app: every screen reads it here and changes it with opsSetShop.
  const sameOwner = () => !st.shopOf || !window.opsSameAccount || window.opsSameAccount(st.shopOf, getToken());
  const shopNow = () => (sameOwner() ? st.shopFilter : '');
  window.opsShopFilter = shopNow;
  window.opsStoreList = () => (sameOwner() ? { channels: st.channels, parts: st.parts, selected: shopNow() } : { channels: [], parts: null, selected: '' });
  window.opsSetShop = (key) => {
    if ((key || '') === shopNow()) return;
    st.shopFilter = key || ''; st.shopOf = getToken(); st.profit = null; st.refreshPromise = null; // one store's figures never stand under another's name
    document.dispatchEvent(new CustomEvent('ops-shop-changed'));
    refreshProfit(false);
    renderProfit();
  };
  function rememberStores(d) {
    if (!d || !Array.isArray(d.connected_channels)) return;
    st.channels = d.connected_channels; st.shopOf = getToken();
    if (!shopNow()) st.parts = { currency: d.currency, rows: Array.isArray(d.store_breakdown) ? d.store_breakdown : [] };
    else if (!st.channels.some((c) => c.key === shopNow())) window.opsSetShop(''); // that store is no longer connected
  }
  window.opsProfitLoad = () => ({ loading: st.loading, failed: Boolean(st.loadError) });
  window.opsRefreshProfit = refreshProfit;

  async function refreshProfit(forceRefresh) {
    if (!getToken()) {
      st.loading = false;
      st.loadError = '';
      hydrateOverviewAndLedgerAndCustomers();
      return renderProfit();
    }
    if (st.refreshPromise && !forceRefresh) return st.refreshPromise;
    // Another store was picked or a fresh copy was asked for: the older answer is no longer wanted.
    if (st.stop) st.stop.abort();
    const stop = st.stop = new AbortController();
    const askedBy = getToken();
    const mine = () => !window.opsSameAccount || window.opsSameAccount(askedBy, getToken());
    st.loading = true;
    st.loadError = '';
    const custSecNow = document.getElementById('customers');
    if (custSecNow) ensureCustomerSyncButton(custSecNow);
    const qs = `refresh=${forceRefresh ? 1 : 0}&lang=${encodeURIComponent(localStorage.getItem('ops-language') || 'tr')}${shopNow() ? `&shop=${encodeURIComponent(shopNow())}` : ''}`;
    const job = (async () => {
      try {
        await Promise.all([
          apiCall(`/profit/overview?${qs}`, undefined, 'GET', stop.signal).then((d) => { if (st.refreshPromise !== job) return; st.profit = d; rememberStores(d); }).catch((err) => { if (mine() && !(err && err.code === 'cancelled')) st.loadError = (err && err.message) || tr3('Canlı müşteri verisi alınamadı.', 'Could not sync live store data.', 'Live-Daten konnten nicht geladen werden.'); }),
          apiCall('/digest/settings').then((d) => { st.digest = d; }).catch(() => {}),
        ]);
      } finally {
        // A newer refresh (another account, or a forced one) owns these flags now.
        if (st.refreshPromise === job) { st.loading = false; st.refreshPromise = null; }
      }
      if (!mine() || stop.signal.aborted) return;
      hydrateOverviewAndLedgerAndCustomers();
      renderOnboardingAndPwa();
      renderProfit();
      document.dispatchEvent(new CustomEvent('ops-report-data-changed'));
    })();
    st.refreshPromise = job;
    return job;
  }

  function init() {
    ensureProfitNavAndSection();
    renderOnboardingAndPwa();
    renderProfit();
    hydrateOverviewAndLedgerAndCustomers();
    document.addEventListener('click', (e) => {
      const trg = e.target && e.target.closest ? e.target.closest('[data-page="customers"],[data-go="customers"],[data-ch-go="customers"]') : null;
      if (trg && getToken()) refreshProfit(true);
    });
    if (getToken() && !document.documentElement.classList.contains('ops-auth-locked')) window.opsAfterSummary('profit', () => refreshProfit(false));
  }

  document.addEventListener('ops-auth-changed', (e) => {
    st.profit = null;
    st.loading = false;
    st.refreshPromise = null; // still belongs to the previous account; the next one must ask for itself
    st.loadError = '';
    st.shopFilter = ''; st.shopOf = ''; st.channels = []; st.parts = null;
    if (e && e.detail && e.detail.token && getToken()) window.opsAfterSummary('profit', () => refreshProfit(false));
    else renderProfit();
  });
  document.addEventListener('ops-stores-changed', () => {
    if (getToken()) refreshProfit(false);
  });
  document.addEventListener('ops-language-change', () => {
    // The sample store's product names are written by the server in the reader's language.
    // An answer still on its way is in the old language, so it is not waited for.
    if (/@ops-demo\.local$/i.test(String(window.OPS_AUTH_EMAIL || ''))) { st.refreshPromise = null; refreshProfit(false); }
    ensureProfitNavAndSection();
    renderOnboardingAndPwa();
    renderProfit();
    setTimeout(() => {
      hydrateOverviewAndLedgerAndCustomers();
      const active = document.querySelector('aside .nav button.active');
      if (active && active.dataset.page === 'sku-profit') {
        const cr = document.getElementById('crumb');
        if (cr) cr.textContent = w().navProfit;
      }
    }, 20);
  });
  document.addEventListener('ops-fx-change', () => {
    if (st.profit && st.profit.connected) setTimeout(hydrateOverviewAndLedgerAndCustomers, 20);
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
