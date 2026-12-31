/* OPS Experience 2.0 — AI Chief Operating Officer UI Architecture
 * Understand. Act. Grow. | Complexity behind. Clarity in front.
 * Covers UX-201 .. UX-220 with progressive disclosure, deterministic analytics,
 * strict Live/Sample/Manual/Estimated/Unavailable semantics, and TR/EN/DE localization.
 */
(function () {
  'use strict';

  var API = (function () {
    try {
      var o = localStorage.getItem('ops_api_base');
      if (o) return String(o).replace(/\/+$/, '');
    } catch (_) {}
    return 'https://ops-intelligence-production.up.railway.app';
  })();

  function token() {
    try {
      // The session of this page. Browser storage is shared: a demo opened in another tab must not become this tab's account.
      if (typeof window.opsAuthToken === 'function') return window.opsAuthToken();
      return localStorage.getItem('ops_token') || sessionStorage.getItem('ops_account_session') || '';
    } catch (_) {
      return '';
    }
  }

  var _explicitLang = null;

  function lang() {
    try {
      var v = _explicitLang || localStorage.getItem('ops-language') || (window.opsLanguage && window.opsLanguage()) || 'tr';
      v = String(v).toLowerCase();
      return (v === 'en' || v === 'de' || v === 'tr') ? v : 'tr';
    } catch (_) {
      return 'tr';
    }
  }

  function t3(tr, en, de) {
    var l = lang();
    return l === 'de' ? de : (l === 'en' ? en : tr);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cur() {
    try {
      if (window.opsFx && typeof window.opsFx.currency === 'function') return window.opsFx.currency();
    } catch (_) {}
    return (STATE.bundle && STATE.bundle.currency) || 'TRY';
  }

  function storeCur() { return (STATE.bundle && STATE.bundle.currency) || ''; }
  // Amounts typed into a calculator: shown back in the currency they were typed in.
  function typedMoney(v) {
    var c = storeCur() || cur();
    return window.opsFx && typeof window.opsFx.format === 'function' ? window.opsFx.format(Number(v), c) : fmtMoney(v, c);
  }

  function fmtMoney(val, sourceCur) {
    if (val === null || val === undefined || val === '') return t3('Veri yok', 'Unavailable', 'Nicht verfügbar');
    var n = Number(val);
    if (!isFinite(n)) return t3('Veri yok', 'Unavailable', 'Nicht verfügbar');
    // A figure without a stated currency is in the store's own currency, never in the one picked for display.
    var target = cur(), source = String(sourceCur || storeCur() || target).toUpperCase();
    try {
      if (window.opsFx && typeof window.opsFx.convert === 'function' && typeof window.opsFx.format === 'function') {
        var shown = window.opsFx.convert(n, source, target);
        // Without a rate the amount keeps its own currency; the sign is never swapped.
        return shown === null ? window.opsFx.format(n, source) : window.opsFx.format(shown, target);
      }
      target = source;
      if (window.OPS_TRUST && typeof window.OPS_TRUST.formatMoney === 'function') {
        return window.OPS_TRUST.formatMoney(n, target);
      }
    } catch (_) {}
    var sym = target === 'USD' ? '$' : (target === 'EUR' ? '€' : '₺');
    return sym + n.toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { maximumFractionDigits: 2 });
  }

  function apiHeaders() {
    var h = { 'Content-Type': 'application/json' };
    var tk = token();
    if (tk) h['Authorization'] = 'Bearer ' + tk;
    return h;
  }

  function stillMine(asked) { return !window.opsSameAccount || window.opsSameAccount(asked, token()); }
  function accountChanged() { return Object.assign(new Error('account_changed'), { code: 'cancelled' }); }
  async function apiGet(path, signal) {
    var asked = token();
    // Time limit, one repeat after a passing fault, and dropping on an account change live in opsFetch (ops-design.js).
    var r = await (window.opsFetch || fetch)(API + path, { headers: apiHeaders(), signal: signal });
    if (r.status === 401 && window.opsSessionRefused) window.opsSessionRefused(asked);
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    var d = await r.json();
    if (!stillMine(asked)) throw accountChanged();
    return d;
  }

  async function apiSend(method, path, body) {
    var asked = token();
    var r = await (window.opsFetch || fetch)(API + path, {
      method: method,
      headers: apiHeaders(),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    var d = {};
    try { d = await r.json(); } catch (_) {}
    if (!stillMine(asked)) throw accountChanged();
    if (!r.ok) throw Object.assign(new Error(typeof d.detail === 'string' && d.detail ? d.detail : t3('İşlem tamamlanamadı. Yeniden deneyebilirsin.', 'That did not work. You can try again.', 'Das hat nicht geklappt. Sie können es erneut versuchen.')), { status: r.status, feature: d.code === 'plan_required' ? d.feature : '' });
    return d;
  }

  var STATE = {
    view: 'overview',          // overview | brief | ask | actions | insights | progress | memory | settings
    insightDomain: 'financial',// financial | product | inventory | customer | marketing | market | forecasting | simulator | tax | reports
    settingTab: 'connections', // connections | onboarding | profile | goals | billing | privacy | preferences
    selectedActionId: null,
    activeConvId: null,
    actionFilterStatus: 'all',
    actionFilterCategory: 'all',
    timelineRange: '1Y',
    memoryCategoryFilter: 'all',
    insightGroup: 'finance',
    circleTab: 'feed',
    hqPreviewOpen: false,
    hqPreviewData: null,
    journalMode: 'month',
    journalSelectedDate: new Date().toISOString().slice(0, 10),
    journalCursorDate: new Date().toISOString().slice(0, 10),
    journalCategory: 'all',
    journalSearch: '',
    journalFrom: '',
    journalTo: '',
    bundle: null,
    insightCache: {},
    insightFailed: {},
    loadIssue: '',             // why the last read of the figures failed: timeout | offline | network | server | stopped
    loadedAt: 0,               // when the figures on screen arrived
    slow: false,
    syncClosed: '',            // the store problem the person has already put away
    syncBusy: false,
    loading: false,
    asking: false,
    savingAction: false,
    refreshFailedAfterSave: false,
    actionDraftOpen: false,
    actionDraft: { title: '', category: 'Profit', due_date: '', suggested_action: '', client_request_id: '' },
    notifOpen: false,
    simPrice: 100,
    simCost: 60,
    simDiscount: 20,
    simFixed: 1500,
    simTouched: false,
  };

  var PIN_CANON = { ads: 'marketing', 'sku-profit': 'product', customers: 'customer', finance: 'financial', insights: 'forecasting' };
  var DEFAULT_PINS = ['stage3d', 'financial', 'tax', 'marketing'];
  function canonPinId(id) {
    var s = String(id || '').trim();
    return PIN_CANON[s] || s;
  }
  function dedupePins(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (raw) {
      var c = canonPinId(raw);
      if (c && out.indexOf(c) < 0) out.push(c);
    });
    return out;
  }
  function pinStorageKey() {
    var em = '';
    try { em = String(window.OPS_AUTH_EMAIL || localStorage.getItem('ops_user_email') || '').toLowerCase().trim(); } catch (_) {}
    return em ? ('ops_exp2_pins:' + em) : 'ops_exp2_pins';
  }
  function getPins() {
    try {
      var srv = STATE.bundle && STATE.bundle.preferences && STATE.bundle.preferences.pinned_modules_json;
      if (Array.isArray(srv) && srv.length) return dedupePins(srv).slice(0, 6);
      var raw = JSON.parse(localStorage.getItem(pinStorageKey()) || localStorage.getItem('ops_exp2_pins') || 'null');
      if (Array.isArray(raw) && raw.length) return dedupePins(raw).slice(0, 6);
    } catch (_) {}
    return DEFAULT_PINS.slice();
  }
  function savePins(list, syncServer) {
    var clean = dedupePins(list).slice(0, 6);
    if (!clean.length) clean = ['stage3d'];
    try {
      localStorage.setItem(pinStorageKey(), JSON.stringify(clean));
      localStorage.setItem('ops_exp2_pins', JSON.stringify(clean));
    } catch (_) {}
    if (STATE.bundle) {
      STATE.bundle.preferences = Object.assign({}, STATE.bundle.preferences || {}, { pinned_modules_json: clean });
    }
    if (syncServer !== false && token()) {
      apiSend('POST', '/exp2/preferences', { pinned_modules_json: clean }).catch(function () {});
    }
  }
  function togglePin(id) {
    var cid = canonPinId(id);
    if (!cid) return;
    var list = getPins();
    var idx = list.indexOf(cid);
    if (idx >= 0) list.splice(idx, 1);
    else list.unshift(cid);
    if (!list.length) list = ['stage3d'];
    savePins(list, true);
    renderSidebar();
    renderMain();
  }
  function getModuleMeta(id) {
    var map = {
      stage3d: { title: t3('3D İşletme', '3D Business', '3D-Geschäft'), desc: t3('İşletmeni bir bina, kasa, merdiven ve zihin haritası olarak gez.', 'Walk your business as a building, vault, staircase and mind map.', 'Ihr Geschäft als Gebäude, Tresor, Treppe und Mindmap.'), nav: { view: 'insights', insightDomain: 'stage3d' } },
      financial: { title: t3('Finans', 'Finance', 'Finanzen'), desc: t3('Satıştan geriye gerçekten ne kaldığını ve nereye gittiğini gör.', 'See what you really keep from sales and where the rest goes.', 'Was vom Umsatz bleibt und wohin der Rest geht.'), nav: { view: 'insights', insightDomain: 'financial' } },
      product: { title: t3('Ürün Kârlılığı', 'Product Profitability', 'Produktrentabilität'), desc: t3('Hangi ürün kazandırıyor, hangisi yer kaplıyor?', 'Which products earn, which only take up space?', 'Welche Produkte verdienen, welche nur Platz brauchen.'), nav: { view: 'insights', insightDomain: 'product' } },
      inventory: { title: t3('Stok', 'Inventory', 'Bestand'), desc: t3('Neyi, ne zaman ve ne kadar sipariş etmelisin?', 'What to reorder, when and how much.', 'Was, wann und wie viel nachbestellen.'), nav: { view: 'insights', insightDomain: 'inventory' } },
      customer: { title: t3('Müşteriler', 'Customers', 'Kunden'), desc: t3('Kim geri dönüyor, kim uzaklaşıyor?', 'Who comes back and who drifts away.', 'Wer wiederkommt und wer abwandert.'), nav: { view: 'insights', insightDomain: 'customer' } },
      marketing: { title: t3('Reklam', 'Advertising', 'Werbung'), desc: t3('Hangi reklam parası geri dönüyor, hangisi eriyor?', 'Which ad money returns and which melts away.', 'Welches Werbegeld zurückkommt und welches nicht.'), nav: { view: 'insights', insightDomain: 'marketing' } },
      tax: { title: t3('Vergi Kasası', 'Tax Vault', 'Steuertresor'), desc: t3('Vergi için ne kadar ayırdın, ne kadar eksik?', 'How much you set aside for tax and what is missing.', 'Was für Steuern zurückliegt und was fehlt.'), nav: { view: 'insights', insightDomain: 'tax' } },
      simulator: { title: t3('Senaryo Simülatörü', 'What-if Simulator', 'Szenario-Simulator'), desc: t3('İndirim ya da fiyat değişikliğini uygulamadan önce dene.', 'Try a discount or price change before you make it.', 'Rabatt oder Preisänderung vorab testen.'), nav: { view: 'insights', insightDomain: 'simulator' } },
      forecasting: { title: t3('Satış Tahmini', 'Sales Forecast', 'Umsatzprognose'), desc: t3('Önümüzdeki 30 günde ne beklemelisin?', 'What to expect over the next 30 days.', 'Was in den nächsten 30 Tagen zu erwarten ist.'), nav: { view: 'insights', insightDomain: 'forecasting' } },
      market: { title: t3('Pazar ve Rekabet', 'Market', 'Markt & Wettbewerb'), desc: t3('Benzer işletmelere göre neredesin?', 'Where you stand against similar businesses.', 'Wo Sie im Vergleich stehen.'), nav: { view: 'insights', insightDomain: 'market' } },
      reports: { title: t3('Raporlar', 'Reports', 'Berichte'), desc: t3('PDF, Excel ve JSON olarak indir, paylaş.', 'Download and share as PDF, Excel or JSON.', 'Als PDF, Excel oder JSON laden und teilen.'), nav: { view: 'insights', insightDomain: 'reports' } },
    };
    return map[id] || map.financial;
  }

  // Mapping from Experience 2.0 Insights/Settings tabs to preserved legacy DOM section IDs
  var LEGACY_MOUNT_MAP = {
    'insights:financial': 'finance',
    'insights:product': 'sku-profit',
    'insights:customer': 'customers',
    'insights:marketing': 'ads',
    'insights:market': 'benchmark',
    'insights:forecasting': 'insights',
    'insights:tax': 'tax',
    'insights:reports': 'reports',
    'settings:connections': 'connections',
    'settings:billing': 'plans',
    'settings:preferences': 'personalize',
    'community': 'cobuild',
  };

  // Blocks of the original overview page that have a natural home in the new screens.
  var ADOPTED_BLOCKS = {
    'progress': ['ops-pers-goal-bar'],
    'actions': ['ops-ov-plan-box'],
    'insights:financial': ['ops-overview-charts'],
    'settings:onboarding': ['ops-onboarding-wizard'],
  };

  // Map legacy page IDs (`goTo('tax')`) seamlessly into Experience 2.0
  var LEGACY_TO_EXP2 = {
    overview: { view: 'overview' },
    brief: { view: 'brief' },
    ask: { view: 'ask' },
    actions: { view: 'actions' },
    progress: { view: 'progress' },
    memory: { view: 'memory' },
    journal: { view: 'journal' },
    finance: { view: 'insights', insightDomain: 'financial' },
    'sku-profit': { view: 'insights', insightDomain: 'product' },
    inventory: { view: 'insights', insightDomain: 'inventory' },
    customers: { view: 'insights', insightDomain: 'customer' },
    ads: { view: 'insights', insightDomain: 'marketing' },
    benchmark: { view: 'insights', insightDomain: 'market' },
    insights: { view: 'insights', insightDomain: 'forecasting' },
    simulator: { view: 'insights', insightDomain: 'simulator' },
    tax: { view: 'insights', insightDomain: 'tax' },
    reports: { view: 'insights', insightDomain: 'reports' },
    connections: { view: 'settings', settingTab: 'connections' },
    onboarding: { view: 'settings', settingTab: 'onboarding' },
    plans: { view: 'settings', settingTab: 'billing' },
    personalize: { view: 'settings', settingTab: 'preferences' },
    cobuild: { view: 'community', circleTab: 'templates' },
    community: { view: 'community', circleTab: 'feed' },
    settings: { view: 'settings', settingTab: 'connections' },
  };

  // Icons, colour families and drawings come from ops-design.js; keep rendering if it failed to load.
  var OD = window.OPS_DESIGN || (function () {
    var none = function () { return ''; };
    return {
      icon: none, family: function () { return 'finance'; }, category: function (c) { return { family: 'finance', label: c || '' }; },
      pct: function (v) { return v === null || v === undefined ? '—' : '%' + v; }, num: function (v) { return v === null || v === undefined || !isFinite(Number(v)) ? null : Number(v); },
      monthLabel: String, spark: none, flow: none, mosaic: none, shelves: none, constellation: function () { return null; }, towers: none, outlook: none, breakeven: none, months: none,
      ring: function (p, t) { return '<b>' + esc(t) + '</b>'; },
    };
  })();
  function iconSvg(name) { return OD.icon(name); }

  // The server writes amounts either raw ("62410.0") or already grouped for the reader ("1.724.518", "1,724,518", "3,37").
  // Read all of them to the same number: a separator is decimal only when it cannot be a thousands group.
  function readAmount(text) {
    var t = String(text), dot = t.lastIndexOf('.'), com = t.lastIndexOf(',');
    if (dot >= 0 && com >= 0) {
      var dec = dot > com ? '.' : ',';
      return Number(t.split(dec === '.' ? ',' : '.').join('').replace(dec, '.'));
    }
    var sep = dot >= 0 ? '.' : (com >= 0 ? ',' : '');
    if (!sep) return Number(t);
    if (/^-?[1-9]\d{0,2}([.,]\d{3})+$/.test(t)) return Number(t.split(sep).join(''));
    return t.split(sep).length === 2 ? Number(t.replace(sep, '.')) : NaN;
  }

  // Show amounts inside server sentences the way the rest of the screen shows money.
  function humanText(s, prose) {
    var out = String(s == null ? '' : s).replace(/(-?\d(?:[\d.,]*\d)?)\s?(?:\((TRY|USD|EUR)\)|(TRY|USD|EUR)(?![A-Za-z]))/g, function (m, n, c1, c2) {
      var v = readAmount(n);
      return isFinite(v) ? fmtMoney(v, c1 || c2) : m;
    });
    // Bare amounts that carry no currency code but are followed by what they measure.
    out = out.replace(/(^|[^\d.,])(\d{4,}(?:\.\d+)?)(?=\s+(?:net satış|net kâr|katkı kârı|net sales|net profit|contribution profit|Nettoumsatz|Nettogewinn|Deckungsbeitrag))/g, function (m, p, n) { return p + fmtMoney(Number(n), (STATE.bundle || {}).currency); });
    if (prose) out = out.replace(/(^|\s)(\d{5,}(?:\.\d+)?|\d{4}\.\d+)(?=[\s,.;)]|$)/g, function (m, p, n) { return p + Number(n).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { maximumFractionDigits: 2 }); });
    out = out.replace(/(\d+)\.0(?!\d)/g, '$1');
    if (lang() !== 'en') out = out.replace(/%(\d+)\.(\d+)/g, '%$1,$2');
    return out.replace(/\s*->\s*/g, ' › ');
  }

  // Finer reading of the numbers behind the bundle, and the one number reader the older modules share.
  window.opsReadAmount = readAmount;
  // Numbers behind the bundle, shared by the overview and the insight pages.
  function liveNumbers() {
    var snap = null, ads = null;
    try { snap = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot() : null; } catch (_) {}
    try { ads = typeof window.opsGetAdsSnapshot === 'function' ? window.opsGetAdsSnapshot() : null; } catch (_) {}
    return { profit: snap || {}, pnl: (snap && snap.pnl) || {}, ads: ads || {} };
  }

  function ensureShellDOM() {
    document.body.classList.add('exp2-active');
    if (!document.querySelector('.exp2-backdrop')) {
      var bd = document.createElement('div');
      bd.className = 'exp2-backdrop';
      bd.onclick = function () { document.body.classList.remove('exp2-drawer-open'); };
      document.body.appendChild(bd);
    }

    var mainEl = document.querySelector('main');
    if (!mainEl) return;

    var root = document.getElementById('exp2-root');
    if (!root) {
      root = document.createElement('section');
      root.id = 'exp2-root';
      root.className = 'exp2-stack';
      var topBar = mainEl.querySelector('header.top');
      if (topBar && topBar.nextSibling) mainEl.insertBefore(root, topBar.nextSibling);
      else mainEl.appendChild(root);
    }
    // On a phone nothing floats over the page: the two helpers stand at its end and in the full menu.
    if (!document.getElementById('od-helpers')) {
      var help = document.createElement('div');
      help.id = 'od-helpers';
      help.className = 'od-helpers';
      root.after(help);
      document.addEventListener('click', function (e) {
        var h = e.target.closest && e.target.closest('[data-helper]');
        if (!h) return;
        document.body.classList.remove('exp2-drawer-open');
        var launch = document.querySelector(h.getAttribute('data-helper') === 'note' ? '#ops-qn-launch' : '.opsbot-launch');
        if (launch) launch.click();
      });
    }

    // Add mobile menu button into top header cleanly
    var crumb = document.querySelector('header.top .crumb');
    if (crumb && !document.getElementById('exp2-mobile-btn')) {
      var mbtn = document.createElement('button');
      mbtn.id = 'exp2-mobile-btn';
      mbtn.type = 'button';
      mbtn.className = 'exp2-mobile-menu-btn';
      mbtn.setAttribute('aria-label', t3('Menüyü aç', 'Open menu', 'Menü öffnen'));
      mbtn.innerHTML = OD.icon('menu');
      mbtn.onclick = function () { document.body.classList.toggle('exp2-drawer-open'); };
      crumb.parentNode.insertBefore(mbtn, crumb);
    }

    document.body.classList.toggle('od-rail', railOn());
    if (document.querySelector('aside')) watchTips(document.querySelector('aside'));
    // Render Experience 2.0 sidebar inside <aside>
    renderSidebar();
    syncHeaderUtilities();
  }

  window.opsOpenWebHere = function () {
    // The new tab opens on the page this one shows, named the way every other link into OPS names it.
    var here = Object.keys(LEGACY_TO_EXP2).filter(function (k) {
      var m = LEGACY_TO_EXP2[k];
      return m.view === STATE.view && (!m.insightDomain || m.insightDomain === STATE.insightDomain) && (!m.settingTab || m.settingTab === STATE.settingTab) && (!m.circleTab || m.circleTab === STATE.circleTab);
    })[0];
    window.opsOpenWeb({ api: API, shop: window.opsEmbeddedShop, section: here || '' });
  };

  function syncHeaderUtilities() {
    var topRight = document.querySelector('header.top .topright');
    if (!topRight) return;
    if (!document.getElementById('exp2-store-pill')) {
      var pill = document.createElement('span');
      pill.id = 'exp2-store-pill';
      pill.className = 'exp2-store-pill';
      topRight.insertBefore(pill, topRight.firstChild);
    }
    var sp = document.getElementById('exp2-store-pill');
    if (sp) {
      var pillFor = {
        checking: ['', t3('Bağlanıyor', 'Connecting', 'Verbindet')],
        demo: ['', t3('Örnek veri', 'Sample data', 'Beispieldaten')],
        ok: ['', t3('Mağaza canlı', 'Store live', 'Shop live')],
        reauth: [' warn', t3('Shopify izni yenilenmeli', 'Shopify needs reconnecting', 'Shopify neu verbinden')],
        error: [' warn', t3('Mağaza verisi alınamadı', 'Store data unavailable', 'Shopdaten nicht verfügbar')],
        unknown: [' off', t3('Veri alınamadı', 'Data unavailable', 'Daten nicht verfügbar')],
        none: [' off', t3('Mağaza bağlı değil', 'No store connected', 'Kein Shop verbunden')],
      }[storeHealth().state];
      var dotCls = 'exp2-dot' + pillFor[0], lbl = pillFor[1];
      sp.innerHTML = '<span class="' + dotCls + '"></span><span>' + esc(lbl) + '</span>';
    }

    // Attach notification handler to existing topbar bell cleanly without creating a second bell
    var existingBell = topRight.querySelector('#ops-bell-btn, .ops-bell-btn, button[aria-label*="Bildirim"], button[aria-label*="Notification"]');
    if (existingBell && existingBell.id === 'ops-bell-trigger') { /* alerts-ai.js opens its own list, with a way to the daily brief */ }
    else if (existingBell) {
      existingBell.onclick = function () {
        STATE.notifOpen = !STATE.notifOpen;
        renderMain();
      };
    } else if (!document.getElementById('exp2-notif-btn')) {
      var nb = document.createElement('button');
      nb.id = 'exp2-notif-btn';
      nb.type = 'button';
      nb.className = 'exp2-btn exp2-btn-sm';
      nb.setAttribute('aria-label', t3('Bildirimler', 'Notifications', 'Benachrichtigungen'));
      nb.innerHTML = OD.icon('bell');
      nb.onclick = function () {
        STATE.notifOpen = !STATE.notifOpen;
        renderMain();
      };
      topRight.appendChild(nb);
    }

    // Inside Shopify: a second way in, never instead of the frame. In that new tab: the way back.
    var web = document.getElementById('exp2-web-link'), backTo = window.opsShopifyReturn ? window.opsShopifyReturn() : '';
    var inShopify = !!(window.opsIsEmbeddedShopify && window.opsEmbeddedShop && window.opsOpenWeb);
    if (!inShopify && !backTo) { if (web) web.remove(); }
    else {
      if (!web) {
        web = document.createElement(inShopify ? 'button' : 'a');
        web.id = 'exp2-web-link';
        web.className = 'exp2-btn exp2-btn-sm';
        topRight.insertBefore(web, topRight.firstChild);
        if (inShopify) { web.type = 'button'; web.onclick = function () { window.opsOpenWebHere(); }; }
        else web.href = backTo;
      }
      web.textContent = window.opsWebText(inShopify ? 'open' : 'back');
    }

    if (!document.getElementById('exp2-theme-toggle')) {
      var tb = document.createElement('button');
      tb.id = 'exp2-theme-toggle';
      tb.type = 'button';
      tb.className = 'exp2-btn exp2-btn-sm';
      var curT = document.documentElement.getAttribute('data-theme') || 'light';
      tb.innerHTML = OD.icon(curT === 'dark' ? 'sun' : 'moon');
      tb.setAttribute('aria-label', t3('Temayı değiştir (Açık / Koyu)', 'Toggle theme (Light / Dark)', 'Design wechseln (Hell / Dunkel)'));
      tb.onclick = function () {
        var now = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(now, true);
        tb.innerHTML = OD.icon(now === 'dark' ? 'sun' : 'moon');
      };
      topRight.appendChild(tb);
    }
  }

  function primaryNav() {
    return [
      { id: 'overview', icon: 'overview', label: t3('Genel Bakış', 'Overview', 'Übersicht') },
      { id: 'ask', icon: 'ask', label: t3('OPS’a Sor', 'Ask OPS', 'OPS fragen') },
      { id: 'actions', icon: 'actions', label: t3('Aksiyon Merkezi', 'Action Center', 'Aktionszentrum') },
      { id: 'insights', icon: 'insights', label: t3('Analizler', 'Insights', 'Analysen') },
      { id: 'progress', icon: 'progress', label: t3('Gelişimim', 'My Progress', 'Mein Fortschritt') },
      { id: 'memory', icon: 'memory', label: t3('İşletme Hafızası', 'Business Memory', 'Business Memory') },
      { id: 'journal', icon: 'journal', label: t3('İşletme Günlüğü', 'Business Journal', 'Business Journal') },
      { id: 'community', icon: 'community', label: 'OPS Circle' },
    ];
  }

  function openActionCount() {
    return ((STATE.bundle && STATE.bundle.actions) || []).filter(function (a) {
      return a.status !== 'Completed' && a.status !== 'Verified' && a.status !== 'Dismissed';
    }).length;
  }

  function helperButtons(cls) {
    return [['note', 'note', t3('Hızlı not', 'Quick note', 'Notiz')], ['bot', 'ask', t3('Asistan', 'Assistant', 'Assistent')]].map(function (h) {
      return '<button type="button" class="' + cls + '" data-helper="' + h[0] + '" data-tip="' + esc(h[2]) + '">' + OD.icon(h[1]) + '<span>' + esc(h[2]) + '</span></button>';
    }).join('');
  }

  // Phones get their own navigation: four thumb-reach destinations plus the full menu.
  function renderTabbar() {
    var bar = document.getElementById('exp2-tabbar');
    if (!bar) {
      bar = document.createElement('nav');
      bar.id = 'exp2-tabbar';
      document.body.appendChild(bar);
      bar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-tabbar]');
        if (!btn) return;
        var id = btn.getAttribute('data-tabbar');
        if (id === 'menu') { document.body.classList.toggle('exp2-drawer-open'); return; }
        document.body.classList.remove('exp2-drawer-open');
        navigate(id);
      });
    }
    bar.setAttribute('aria-label', t3('Alt gezinme', 'Bottom navigation', 'Untere Navigation'));
    var open = openActionCount();
    var active = STATE.view === 'brief' ? 'overview' : STATE.view;
    bar.innerHTML = [
      ['overview', 'overview', t3('Bugün', 'Today', 'Heute')],
      ['insights', 'insights', t3('Analizler', 'Insights', 'Analysen')],
      ['ask', 'ask', t3('Sor', 'Ask', 'Fragen')],
      ['actions', 'actions', t3('Aksiyonlar', 'Actions', 'Aktionen')],
      ['menu', 'menu', t3('Tümü', 'More', 'Mehr')],
    ].map(function (r) {
      return '<button type="button" data-tabbar="' + r[0] + '"' + (active === r[0] ? ' class="active" aria-current="page"' : '') + '>' + OD.icon(r[1]) + '<span>' + esc(r[2]) + '</span>' +
        (r[0] === 'actions' && open ? '<i class="od-count">' + open + '</i>' : '') + '</button>';
    }).join('');
  }

  // The side panel folds to an icon rail on wide screens. The choice belongs to this device, not to the account.
  function railOn() { try { return localStorage.getItem('ops_side_rail') === '1'; } catch (_) { return document.body.classList.contains('od-rail'); } }
  function railLabel() { return railOn() ? t3('Yan paneli genişlet', 'Expand side panel', 'Seitenleiste ausklappen') : t3('Yan paneli daralt', 'Collapse side panel', 'Seitenleiste einklappen'); }
  function setRail(on) {
    try { localStorage.setItem('ops_side_rail', on ? '1' : '0'); } catch (_) {}
    document.body.classList.toggle('od-rail', on);
    hideTip();
    renderSidebar();
    // Drawings that measure themselves get told once the new width has settled.
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 260);
  }
  // Folded, a label is shown next to its icon for the pointer and for the keyboard alike.
  function hideTip() { var t = document.getElementById('od-tip'); if (t) t.remove(); }
  function watchTips(aside) {
    if (aside._odTips) return;
    aside._odTips = true;
    var shown = null;
    var show = function (e) {
      hideTip();
      var el = shown = e.target.closest && e.target.closest('[data-tip], .exp2-nav-btn, .exp2-side-legal a');
      if (!el || !document.body.classList.contains('od-rail') || !matchMedia('(min-width: 901px)').matches) return;
      var tip = document.createElement('div'), r = el.getBoundingClientRect(), name = el.querySelector('span:not(.exp2-nav-badge)');
      tip.id = 'od-tip';
      tip.setAttribute('aria-hidden', 'true'); // the control already carries this name
      tip.textContent = el.getAttribute('data-tip') || (name && name.textContent) || '';
      tip.style.left = (aside.getBoundingClientRect().right + 8) + 'px';
      tip.style.top = (r.top + r.height / 2) + 'px';
      document.body.appendChild(tip);
    };
    aside.addEventListener('mouseover', show);
    aside.addEventListener('focusin', show);
    ['mouseleave', 'focusout', 'click'].forEach(function (n) { aside.addEventListener(n, hideTip); });
    // The list scrolled under the pointer: the label follows its icon, or goes when the icon is no longer the one in use.
    aside.addEventListener('scroll', function () { if (shown && shown.isConnected && shown.matches(':hover, :focus-visible')) show({ target: shown }); else hideTip(); }, true);
  }

  function renderSidebar() {
    var aside = document.querySelector('aside');
    if (!aside) return;
    var open = openActionCount();
    var pins = getPins();
    var modules = pins.concat(['stage3d', 'financial', 'tax', 'product', 'inventory', 'customer', 'marketing', 'market', 'forecasting', 'simulator', 'reports'].filter(function (m) { return pins.indexOf(m) < 0; }));

    var scroller = aside.querySelector('.exp2-nav');
    var keepScroll = scroller ? scroller.scrollTop : 0;

    var backToFocus = holdFocus(aside);
    aside.innerHTML =
      '<div class="exp2-brand-head">' +
        '<div class="exp2-brand-mark" data-tip="OPS. Understand. Act. Grow.">OPS<span>.</span></div>' +
        '<button type="button" id="exp2-side-toggle" class="od-side-toggle" aria-expanded="' + !railOn() + '" aria-controls="exp2-side-nav" aria-label="' + esc(railLabel()) + '" data-tip="' + esc(railLabel()) + '">' + OD.icon('panel') + '</button>' +
      '</div>' +
      '<nav class="exp2-nav" id="exp2-side-nav" aria-label="' + esc(t3('Ana gezinme', 'Primary navigation', 'Hauptnavigation')) + '">' +
        primaryNav().map(function (it) {
          var isAct = STATE.view === it.id || (STATE.view === 'brief' && it.id === 'overview');
          return '<button type="button" class="exp2-nav-btn' + (isAct ? ' active' : '') + '" data-exp2-nav="' + it.id + '"' + (isAct && it.id !== 'insights' ? ' aria-current="page"' : '') + '>' +
            OD.icon(it.icon) + '<span>' + esc(it.label) + '</span>' +
            (it.id === 'actions' && open ? '<span class="exp2-nav-badge">' + open + '</span>' : '') +
          '</button>';
        }).join('') +
        '<div class="exp2-pin-section-label">' + esc(t3('İşletmenin parçaları', 'Parts of your business', 'Bereiche')) + '</div>' +
        modules.map(function (mid) {
          var on = STATE.view === 'insights' && STATE.insightDomain === mid, pinned = pins.indexOf(mid) >= 0;
          return '<button type="button" class="exp2-nav-btn od-mod' + (on ? ' active' : '') + '" data-fam="' + OD.family(mid) + '" data-exp2-pin-nav="' + mid + '"' + (on ? ' aria-current="page"' : '') + '>' +
            OD.icon(mid) + '<span>' + esc(getModuleMeta(mid).title) + '</span>' + (pinned ? OD.icon('pin', 'od-pinned') : '') +
          '</button>';
        }).join('') +
      '</nav>' +
      // Outside the scrolling list, so settings are one click away on any screen height.
      '<div class="exp2-nav-settings"><div class="od-side-helpers">' + helperButtons('od-help-btn') + '</div><button type="button" class="exp2-nav-btn' + (STATE.view === 'settings' ? ' active" aria-current="page' : '') + '" data-exp2-nav="settings">' + OD.icon('settings') + '<span>' + esc(t3('Ayarlar ve mağaza', 'Settings & store', 'Einstellungen')) + '</span></button></div>' +
      '<div class="exp2-side-footer">' +
        '<div class="exp2-side-motto">Understand. Act. Grow.</div>' +
        '<div class="exp2-side-legal">' +
          [['legal.html#privacy', 'vault', t3('Gizlilik', 'Privacy', 'Datenschutz')], ['legal.html#terms', 'reports', t3('Koşullar', 'Terms', 'AGB')], ['index.html', 'overview', t3('Ana sayfa', 'Home page', 'Startseite')]].map(function (l) {
            return '<a href="' + l[0] + '">' + OD.icon(l[1]) + '<span>' + esc(l[2]) + '</span></a>';
          }).join('') +
        '</div>' +
      '</div>';
    scroller = aside.querySelector('.exp2-nav');
    if (scroller) scroller.scrollTop = keepScroll;
    backToFocus();
    aside.querySelector('#exp2-side-toggle').onclick = function () { setRail(!railOn()); };

    aside.querySelectorAll('[data-exp2-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.body.classList.remove('exp2-drawer-open');
        navigate(btn.getAttribute('data-exp2-nav'));
      });
    });
    aside.querySelectorAll('[data-exp2-pin-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.body.classList.remove('exp2-drawer-open');
        navigate('insights', { insightDomain: canonPinId(btn.getAttribute('data-exp2-pin-nav')) });
      });
    });
    renderTabbar();
    var help = document.getElementById('od-helpers');
    if (help) help.innerHTML = helperButtons('exp2-btn');
  }

  var openSection = '';
  function syncLegacyContainers() {
    var mainEl = document.querySelector('main');
    var slot = document.getElementById('exp2-legacy-slot');
    var slot3d = document.getElementById('exp2-3d-slot');
    var card3d = document.getElementById('ops-3d-cockpit') || document.getElementById('ops-3d-card');
    var ovSec = document.getElementById('overview');
    if (card3d) {
      if ((STATE.view === 'overview' || (STATE.view === 'insights' && STATE.insightDomain === 'stage3d')) && slot3d) {
        slot3d.appendChild(card3d);
      } else if (ovSec && card3d.parentNode !== ovSec) {
        ovSec.appendChild(card3d);
      }
    }

    var pages = document.querySelectorAll('main .page, main .section');
    var activeLegacyKey = STATE.view === 'insights'
      ? ('insights:' + STATE.insightDomain)
      : (STATE.view === 'settings' ? ('settings:' + STATE.settingTab) : (STATE.view === 'community' && STATE.circleTab === 'templates' ? 'community' : ''));
    // Behind a closed door no older module is shown: without its figures it would draw zeros. The monthly analysis stays, on the forecast page.
    var behindDoor = STATE.view === 'insights' && shut(DOOR_OF[STATE.insightDomain]);
    var mountedLegacyId = behindDoor && STATE.insightDomain !== 'forecasting' ? '' : LEGACY_MOUNT_MAP[activeLegacyKey] || '';

    // Older modules load their data when their screen opens instead of all at sign-in.
    if (mountedLegacyId !== openSection) {
      openSection = mountedLegacyId;
      if (openSection) setTimeout(function () { document.dispatchEvent(new CustomEvent('ops-section-open', { detail: { id: openSection } })); }, 0);
    }

    var adopted = behindDoor ? [] : ADOPTED_BLOCKS[activeLegacyKey] || ADOPTED_BLOCKS[STATE.view] || [];
    adopted.forEach(function (id) {
      var block = document.getElementById(id);
      if (!block) return;
      if (!slot) {
        slot = document.createElement('div');
        slot.id = 'exp2-legacy-slot';
        document.getElementById('exp2-root').appendChild(slot);
      }
      slot.insertBefore(block, slot.firstChild);
    });

    pages.forEach(function (p) {
      if (mountedLegacyId && p.id === mountedLegacyId) {
        p.classList.remove('exp2-legacy-hidden');
        p.classList.add('exp2-legacy-mounted');
        p.classList.add('active');
        if (slot && p.parentNode !== slot) slot.appendChild(p);
        p.querySelectorAll('table').forEach(function (tbl) {
          if (tbl.parentElement && !tbl.parentElement.classList.contains('exp2-table-wrap')) {
            var wrap = document.createElement('div');
            wrap.className = 'exp2-table-wrap';
            tbl.parentNode.insertBefore(wrap, tbl);
            wrap.appendChild(tbl);
          }
        });
      } else {
        p.classList.add('exp2-legacy-hidden');
        p.classList.remove('exp2-legacy-mounted');
        p.classList.remove('active');
        if (mainEl && p.parentNode === slot) mainEl.appendChild(p);
      }
    });
  }

  function updateCrumb() {
    var cr = document.getElementById('crumb');
    if (!cr) return;
    var map = {
      overview: t3('Genel Bakış', 'Overview', 'Übersicht'),
      brief: t3('Günlük Özet', 'Daily Brief', 'Tägliches Briefing'),
      ask: t3('OPS’a Sor', 'Ask OPS', 'OPS fragen'),
      actions: t3('Aksiyon Merkezi', 'Action Center', 'Aktionszentrum'),
      insights: t3('Analizler', 'Insights', 'Analysen') + ' / ' + getModuleMeta(STATE.insightDomain).title,
      progress: t3('Gelişimim', 'My Progress', 'Mein Fortschritt'),
      memory: t3('İşletme Hafızası', 'Business Memory', 'Business Memory'),
      journal: t3('İşletme Günlüğü', 'Business Journal', 'Business Journal'),
      community: t3('OPS Circle', 'OPS Circle', 'OPS Circle'),
      settings: t3('Ayarlar', 'Settings', 'Einstellungen'),
    };
    // On a phone only the page's own name fits, so the area in front of it can be left out there.
    var parts = (map[STATE.view] || 'OPS').split(' / '), name = parts.pop();
    cr.innerHTML = (parts.length ? '<span class="od-area">' + esc(parts.join(' / ')) + ' / </span>' : '') + esc(name);
  }

  function navigate(dest, opts) {
    opts = opts || {};
    var mapped = LEGACY_TO_EXP2[dest] || { view: dest };
    STATE.view = mapped.view || 'overview';
    if (STATE.view !== 'community') window.OPS_CIRCLE.close();
    if (STATE.view !== 'insights') dropInsightFlight();
    lastUsed = -1;
    if (opts.insightDomain || mapped.insightDomain) STATE.insightDomain = opts.insightDomain || mapped.insightDomain;
    if (opts.settingTab || mapped.settingTab) STATE.settingTab = opts.settingTab || mapped.settingTab;
    if (opts.circleTab || mapped.circleTab) STATE.circleTab = opts.circleTab || mapped.circleTab;
    if (STATE.view === 'settings' && STATE.settingTab === 'goals') STATE.view = 'community';
    if (opts.actionId !== undefined) STATE.selectedActionId = opts.actionId;
    renderSidebar();
    updateCrumb();
    renderMain();
    if (STATE.view === 'community') document.dispatchEvent(new CustomEvent('ops-community-open', { detail: { subTab: STATE.circleTab === 'templates' ? 'templates' : '' } }));
    if (STATE.view === 'insights' && STATE.insightDomain !== 'stage3d' && !STATE.insightCache[STATE.insightDomain]) {
      loadInsightDomain(STATE.insightDomain);
    }
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) {}
  }

  var bundleSeq = 0, slowTimer = 0;
  // Signed in, but this account's figures have not arrived yet. Not the same as having no data, so nothing may say "no data".
  function firstLoad() { return Boolean(STATE.loading && !STATE.bundle && token()); }
  function loadingText() { return t3('Verilerin getiriliyor…', 'Getting your data…', 'Ihre Daten werden geladen…'); }
  function renderFirstLoad() {
    return '<section class="exp2-card od-first-load" role="status" aria-busy="true"><p>' + esc(STATE.slow ? t3('Verileri hazırlıyoruz. Büyük mağazalarda bu biraz sürebilir.', 'We are preparing your data. Larger stores take a little longer.', 'Wir bereiten Ihre Daten vor. Bei größeren Shops dauert es etwas länger.') : loadingText()) + '</p>' +
      (STATE.slow ? '<button type="button" class="exp2-btn exp2-btn-secondary exp2-btn-sm" id="exp2-stop-wait">' + esc(t3('Beklemeyi durdur', 'Stop waiting', 'Nicht länger warten')) + '</button>' : '') +
      '<div class="exp2-skeleton" style="width:46%"></div><div class="exp2-skeleton" style="width:72%"></div><div class="exp2-skeleton" style="width:60%"></div></section>';
  }

  var serverTheme = null;       // the account's theme as last received
  var themeChosenHere = false;  // a theme was picked on this page
  var bundleFlight = null;      // { key, promise, stop } of the bundle that is on its way
  function bundleKey() { return (window.opsAccountOf ? window.opsAccountOf(token()) : token()) + '|' + lang() + '|' + shopOn(); }
  // The store chosen for the whole app, "" for all of them together.
  function shopOn() { return window.opsShopFilter ? window.opsShopFilter() : ''; }
  function shopQuery() { return shopOn() ? '&shop=' + encodeURIComponent(shopOn()) : ''; }
  function dropBundleFlight() {
    bundleSeq++;
    if (bundleFlight && bundleFlight.stop) bundleFlight.stop.abort();
    bundleFlight = null;
  }
  // Figures are wanted, but nothing was changed here: an answer already on its way for this account and language will do.
  function wantBundle(background) {
    if (!token()) return Promise.resolve();
    // After 20 seconds the connection has probably died without saying so (phones do this), so ask again.
    if (bundleFlight && bundleFlight.key === bundleKey() && Date.now() - bundleFlight.at < 20000) return bundleFlight.promise;
    return refreshBundle(false, background);
  }
  // Always asks again, because the caller has just saved something an older answer cannot contain.
  function refreshBundle(throwOnError, background) {
    if (!token()) return Promise.resolve();
    dropBundleFlight();
    var flight = { key: bundleKey(), at: Date.now(), stop: typeof AbortController === 'undefined' ? null : new AbortController(), promise: null };
    bundleFlight = flight;
    STATE.slow = false;
    clearTimeout(slowTimer);
    slowTimer = setTimeout(function () { if (bundleFlight === flight && firstLoad()) { STATE.slow = true; renderMain(true); } }, 8000);
    var load = loadBundle(background, flight.stop && flight.stop.signal);
    // Whoever joins must not get an error meant for the caller that asked to hear about it.
    flight.promise = load.catch(function () {});
    return throwOnError ? load : flight.promise;
  }
  async function loadBundle(background, signal) {
    // Refreshes can overlap (save, tab focus, language change). Only the newest answer may be shown,
    // otherwise a slow older one brings back the state from before the last save.
    var seq = ++bundleSeq;
    STATE.loading = true;
    if (firstLoad()) syncHeaderUtilities();
    if (!background) renderMain(); // the form that was just sent is empty again; anything typed from here on is kept
    try {
      var data = await apiGet('/exp2/bundle?lang=' + encodeURIComponent(lang()) + shopQuery(), signal);
      if (seq !== bundleSeq) return;
      STATE.bundle = data;
      STATE.refreshFailedAfterSave = false;
      STATE.loadIssue = '';
      STATE.loadedAt = Date.now();
      // The detailed figures are read separately. If they still tell another story about the store than this answer, read them again.
      var fine = liveNumbers().profit;
      if (data && !data.sync_error && fine.connected_channels && (Boolean(data.connected) !== Boolean(fine.connected) || (data.connected && fine.sync_error)) && window.opsRefreshProfit) window.opsRefreshProfit(false);
      try {
        var prefs = (data && data.preferences) || {};
        if (Array.isArray(prefs.pinned_modules_json) && prefs.pinned_modules_json.length) {
          savePins(prefs.pinned_modules_json, false);
        }
        if (prefs.preferred_theme && (prefs.preferred_theme === 'light' || prefs.preferred_theme === 'dark')) {
          // Follow the account only when its saved theme changed (another device). An answer that left the
          // server before the choice made here still carries the old value and must not undo that choice.
          var themeChanged = prefs.preferred_theme !== serverTheme && !(serverTheme === null && themeChosenHere);
          if (!window.__opsLocalThemeLocked) {
            serverTheme = prefs.preferred_theme;
            if (themeChanged) applyTheme(prefs.preferred_theme, false, true);
          }
        }
        if (typeof prefs.hot_corner_enabled === 'boolean') {
          localStorage.setItem('ops_qn_hot_corner', prefs.hot_corner_enabled ? '1' : '0');
        }
        document.dispatchEvent(new CustomEvent('ops-bundle-updated', { detail: data }));
      } catch (_) {}
      if (!STATE.activeConvId && data.conversations && data.conversations.length) {
        STATE.activeConvId = data.conversations[0].id;
      }
    } catch (err) {
      if (seq !== bundleSeq) return;
      STATE.loadIssue = err.code === 'cancelled' ? 'stopped' : (err.code || (err.status === 401 || err.status === 403 ? 'refused' : 'server'));
      // Offline / unauthenticated safe fallback without fabricating revenue figures
      if (!STATE.bundle) {
        STATE.bundle = {
          unavailable: true, // nothing was read: no screen may take this for "no store"
          philosophy: 'Understand. Act. Grow.',
          user: { name: t3('Kurucu', 'Founder', 'Gründer') },
          connected: false,
          needs_reauth: false,
          kpis: { revenue: null, net_profit: null, margin_pct: null, orders: null, source: 'unavailable' },
          daily_brief: { headline: t3('Veriler yüklenemedi veya oturum kapalı.', 'Waiting for store or session.', 'Warte auf Sitzung.'), items: [] },
          actions: [],
          memory: [],
          momentum: { weekly_objectives_total: 0, weekly_objectives_completed: 0, progress_pct: null, goals: [] },
          timeline: [],
          conversations: [],
          upcoming_events: [],
          onboarding: { steps: [], completed_count: 0, total_steps: 6, all_done: false },
        };
      }
      throw err;
    } finally {
      if (seq === bundleSeq) {
        bundleFlight = null;
        clearTimeout(slowTimer);
        STATE.slow = false;
        STATE.loading = false;
        syncHeaderUtilities();
        renderSidebar();
        renderMain(true);
        document.dispatchEvent(new CustomEvent('ops-summary-settled'));
      }
    }
  }

  // One analysis is read at a time: leaving it, or changing the language, ends the read nobody waits for any more.
  var insightFlight = null;
  function dropInsightFlight() {
    if (insightFlight) insightFlight.stop.abort();
    insightFlight = null;
  }
  async function loadInsightDomain(domain) {
    if (!token() || domain === 'stage3d' || shut(DOOR_OF[domain])) return;
    var key = bundleKey() + '|' + domain;
    if (insightFlight && insightFlight.key === key) return insightFlight.promise;
    dropInsightFlight();
    var flight = insightFlight = { key: key, stop: new AbortController(), promise: null };
    delete STATE.insightFailed[domain];
    flight.promise = (async function () {
      try {
        var d = await apiGet('/exp2/insights/' + encodeURIComponent(domain) + '?lang=' + encodeURIComponent(lang()) + shopQuery(), flight.stop.signal);
        if (insightFlight !== flight) return;
        if (d && d.insight) STATE.insightCache[domain] = d.insight;
        else STATE.insightFailed[domain] = 'server';
      } catch (err) {
        if (insightFlight !== flight || err.code === 'cancelled') return;
        STATE.insightFailed[domain] = err.code || 'server';
      }
      insightFlight = null;
      if (STATE.view === 'insights' && STATE.insightDomain === domain) renderMain(true);
    })();
    return flight.promise;
  }

  // ── The state of the store connection, decided in one place so no two screens contradict each other ──
  // demo | checking | none | ok | reauth | error (linked, figures did not come) | unknown (nothing could be read)
  function storeHealth() {
    var b = STATE.bundle, p = liveNumbers().profit;
    var conn = (window.opsGetConnectionSnapshot && window.opsGetConnectionSnapshot()) || { stores: [], marketplaces: [] };
    var load = (window.opsProfitLoad && window.opsProfitLoad()) || {};
    if (!token()) return { state: 'none' };
    if (!b) return { state: 'checking' };
    var shops = (p.connected_channels || []).filter(function (c) { return c && c.channel; });
    if (b.is_demo) return { state: 'demo', issue: STATE.loadIssue, shops: shops };
    var step = ((b.onboarding || {}).steps || []).filter(function (s) { return s.key === 'connect_store'; })[0];
    var linked = Boolean(b.connected || shops.length || (step && step.done) || conn.marketplaces.length || conn.stores.some(function (s) { return s.status === 'connected'; }));
    var why = String(p.sync_error || '');
    // A newer summary that is connected settles a single store; with several, one of them may still be failing.
    if (b.connected && !b.sync_error && shops.length < 2) why = '';
    var refused = b.needs_reauth || /\b40[13]\b|unauthori[sz]ed|forbidden|invalid api key|access token|expired/i.test(why);
    var out = { linked: linked, shops: shops, issue: STATE.loadIssue, reauth: Boolean(refused), partial: false, failing: [] };
    if (why) out.failing = shops.filter(function (c) { return why.toLowerCase().indexOf(String(c.channel).toLowerCase() + ':') >= 0 && (c.channel !== 'shopify' || !/shopify: \S+\.myshopify\.com:/i.test(why) || why.indexOf('Shopify: ' + String(c.key || '').replace('shopify:', '') + ':') >= 0); });
    if (b.unavailable) out.state = linked ? 'error' : 'unknown';
    else if (linked && (b.sync_error || why || (!b.connected && !p.connected && (shops.length || load.failed)))) {
      out.state = 'error';
      out.partial = Boolean(b.connected);
      if (!out.issue) out.issue = 'store';
    } else if (linked && (b.needs_reauth || conn.stores.some(function (s) { return s.status === 'connected' && s.needs_reauth; }))) out.state = 'reauth';
    else if (b.connected) out.state = 'ok';
    else if (linked) out.state = 'checking';
    else if (p.connected_channels || (conn.state === 'ready' && !conn.marketplacesUnread)) out.state = 'none';
    else if (load.failed || conn.state === 'error') out.state = 'unknown';
    else out.state = 'checking';
    return out;
  }
  function shopNames(list) { return list.map(function (c) { return String(c.label || c.channel).replace(/\s*·\s*/, ', '); }).join(' + '); }
  function clock(ms) { return new Date(ms).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); }
  function healthText(h) {
    if (h.issue && h.issue !== 'store') {
      return {
        timeout: [t3('Veriler beklenenden uzun sürüyor', 'Your data is taking longer than expected', 'Die Daten brauchen länger als erwartet'), t3('Yeniden deneyebilirsin.', 'You can try again.', 'Sie können es erneut versuchen.')],
        offline: [t3('İnternet bağlantın yok', 'You are offline', 'Sie sind offline'), t3('Bağlantı gelince veriler yenilenir.', 'Your data refreshes once you are connected.', 'Die Daten werden mit Verbindung aktualisiert.')],
        stopped: [t3('Beklemeyi durdurdun', 'You stopped waiting', 'Sie warten nicht mehr'), t3('Verilerini istediğin zaman yeniden isteyebilirsin.', 'You can ask for your data again at any time.', 'Sie können die Daten jederzeit erneut anfordern.')],
        refused: [t3('Bu verileri okuma iznin yok', 'You may not read this data', 'Sie dürfen diese Daten nicht lesen'), t3('Yeniden giriş yapman gerekebilir.', 'You may need to sign in again.', 'Eventuell müssen Sie sich neu anmelden.')],
      }[h.issue] || [t3('Veriler yenilenemedi', 'Your data could not be refreshed', 'Daten konnten nicht aktualisiert werden'), t3('Sunucuya ulaşılamadı.', 'The server could not be reached.', 'Der Server war nicht erreichbar.')];
    }
    var who = h.failing && h.failing.length ? shopNames(h.failing) : '';
    return [t3('Mağaza verisi güncellenemedi', 'Store data could not be refreshed', 'Shopdaten konnten nicht aktualisiert werden') + (who ? ': ' + who : ''),
      h.reauth ? t3('Mağaza izni geçersiz veya eksik. Bağlantıyı yenilemen gerekiyor.', 'The store permission is missing or no longer valid. Please reconnect it.', 'Die Shop-Berechtigung fehlt oder ist ungültig. Bitte neu verbinden.')
        : h.partial ? t3('Bu mağazanın rakamları toplamlara dahil değil.', 'Its figures are not included in the totals.', 'Diese Zahlen fehlen in den Summen.')
        : t3('Bağlantı kaydın duruyor. Rakamlar gelene kadar “Veri yok” görünür.', 'Your connection is still saved. Figures show as unavailable until they arrive.', 'Ihre Verbindung ist gespeichert. Bis die Zahlen da sind, steht „Nicht verfügbar“.')];
  }
  function healthButtons(h) {
    return '<button type="button" class="exp2-btn exp2-btn-sm exp2-btn-secondary" data-sync-retry' + (STATE.syncBusy ? ' disabled' : '') + '>' + OD.icon('refresh') + esc(STATE.syncBusy ? t3('Deneniyor…', 'Trying…', 'Wird versucht…') : t3('Yeniden dene', 'Try again', 'Erneut versuchen')) + '</button>' +
      (h.reauth && STATE.view !== 'settings' ? '<button type="button" class="exp2-btn exp2-btn-sm exp2-btn-tertiary" data-nav="connections">' + esc(t3('Bağlantıyı yenile', 'Reconnect', 'Neu verbinden')) + '</button>' : '');
  }
  function healthKey(h) { return [h.state, h.issue || '', h.reauth ? 'r' : '', (h.failing || []).map(function (c) { return c.key; }).join()].join('|'); }
  // A small line in the flow of the page, above the figures it is about. Put away, it stays away until the problem changes.
  function renderSyncLine() {
    var h = storeHealth();
    if (!h.issue) { STATE.syncClosed = ''; return ''; }
    if (['overview', 'brief', 'insights'].indexOf(STATE.view) < 0 || STATE.syncClosed === healthKey(h)) return '';
    var text = healthText(h);
    return '<div class="od-sync" role="status">' + OD.icon('refresh') + '<p><b>' + esc(text[0]) + '</b> ' + esc(text[1]) + (h.issue !== 'store' && STATE.bundle && !STATE.bundle.unavailable ? ' ' + esc(t3('Gördüğün rakamlar ' + clock(STATE.loadedAt) + ' tarihli.', 'The figures you see are from ' + clock(STATE.loadedAt) + '.', 'Die angezeigten Zahlen sind vom ' + clock(STATE.loadedAt) + '.')) : '') + '</p>' +
      healthButtons(h) + '<button type="button" class="exp2-btn exp2-btn-sm exp2-btn-tertiary od-icon-btn" id="exp2-sync-close" aria-label="' + esc(t3('Bu uyarıyı kapat', 'Dismiss this notice', 'Hinweis schließen')) + '">' + OD.icon('close') + '</button></div>';
  }
  async function retrySync() {
    if (STATE.syncBusy) return;
    var asked = token();
    STATE.syncBusy = true;
    renderMain(true);
    try {
      if (STATE.bundle && !STATE.bundle.unavailable && window.opsRefreshProfit) await window.opsRefreshProfit(true); // fetches from the store again; the summary then reuses it
      await Promise.all([refreshBundle(false, true), window.opsRefreshConnections ? window.opsRefreshConnections() : null]);
    } finally {
      if (stillMine(asked)) {
        STATE.syncBusy = false;
        if (!storeHealth().issue) say(t3('Veriler güncellendi.', 'Your data is up to date.', 'Daten sind aktuell.'));
        renderMain(true);
      }
    }
  }

  // Good news leaves by itself; an error stays until the person closes it or tries again.
  var toastTimer = 0;
  function say(text) {
    STATE.toast = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (STATE.toast !== text) return;
      STATE.toast = '';
      var el = document.querySelector('#exp2-root .od-notice:not(.bad)');
      if (el) el.remove();
    }, 6000);
  }

  async function askOpsSubmit(questionText) {
    var q = (questionText || '').trim();
    if (!q) return;
    if (shut('ask') && window.opsAssistant) { window.opsAssistant(q); return; }
    STATE.view = 'ask';
    STATE.asking = true;
    STATE.askingText = q;
    renderSidebar();
    updateCrumb();
    renderMain();
    try {
      var res = await apiSend('POST', '/exp2/ask', {
        question: q,
        conversation_id: (STATE.activeConvId && STATE.activeConvId !== '__NEW__') ? STATE.activeConvId : null,
        period_days: 30,
        lang: lang(),
      });
      if (res && res.conversation) {
        STATE.activeConvId = res.conversation.id;
        await refreshBundle();
      }
    } catch (err) {
      if (err.code !== 'cancelled') STATE.lastError = t3('OPS yanıtı alınamadı: ', 'Unable to reach Ask OPS: ', 'Fehler bei Ask OPS: ') + err.message;
    } finally {
      STATE.asking = false;
      renderMain();
    }
  }

  // Same opening on every screen: contextual icon, serif title, one plain sentence, optional controls.
  function pageHead(icon, fam, title, text, side) {
    return '<header class="od-page-head" data-fam="' + fam + '"><span class="od-badge od-badge-lg">' + OD.icon(icon) + '</span>' +
      '<div class="od-grow"><h1 class="exp2-h1">' + esc(title) + '</h1><p class="exp2-subtitle">' + esc(text) + '</p></div>' +
      (side ? '<div class="od-head-side">' + side + '</div>' : '') + '</header>';
  }

  function sourceBadge(src) {
    var labels = {
      live: ['Canlı', 'Live', 'Live'],
      demo: ['Örnek veri', 'Sample data', 'Beispieldaten'],
      sample: ['Örnek veri', 'Sample data', 'Beispieldaten'],
      manual: ['Elle girildi', 'Entered by you', 'Manuell'],
      estimated: ['Tahmini', 'Estimated', 'Geschätzt'],
      verified: ['Doğrulandı', 'Verified', 'Verifiziert'],
      unavailable: ['Veri yok', 'No data', 'Keine Daten'],
    };
    var row = labels[src] || labels.unavailable;
    return '<span class="exp2-pill ' + esc(src || 'unavailable') + '">' + esc(t3(row[0], row[1], row[2])) + '</span>';
  }

  // One KPI inside the shared strip. A trend line appears only when a real monthly series exists.
  // Change against the previous period. A change the server cannot compute is left out, never written as a number.
  // What the account's package does not open. The server decides and names the package; '' means open.
  var DOOR_OF = { financial: 'profit', product: 'profit', customer: 'profit', inventory: 'stock', tax: 'tax', forecasting: 'forecast', simulator: 'simulator', market: 'benchmark' };
  function shut(feature) { return feature && window.OPS_DOORS ? window.OPS_DOORS.closed(feature) : ''; }
  function monthOnly() { return Boolean(STATE.bundle && STATE.bundle.rights && STATE.bundle.rights.window_days && !STATE.bundle.is_demo); }
  // A figure of a closed function: neither "no data" nor a number, but where it opens.
  function closedCell(feature, fam, go, label) {
    return '<button type="button" class="od-kpi od-kpi-door" data-fam="' + fam + '" data-go-ins="' + go + '"><span class="od-kpi-top"><span>' + esc(label) + '</span></span><span class="exp2-kpi-val">' + esc(window.OPS_DOORS.planName(shut(feature))) + '</span><span class="od-kpi-foot"><span>' + esc(t3('Bu paketle açılır. Örneği gör', 'Opens with this plan. See a sample', 'Ab diesem Tarif. Beispiel ansehen')) + '</span></span></button>';
  }
  function periodChange(k) {
    var known = function (v) { return v !== null && v !== undefined; };
    var signed = function (v, text) { return (Number(v) > 0 ? '+' : (Number(v) < 0 ? '−' : '')) + text; };
    if (!k.period_comparison_available) return {
      title: t3('Önceki dönem birikimi bekleniyor', 'Awaiting prior period', 'Vorperiode ausstehend'),
      detail: t3('En az iki aylık veya mağaza verisi biriktiğinde kıyas otomatik görünür.', 'Unlocks automatically once two periods exist.', 'Automatisch ab zwei Perioden verfügbar.'),
    };
    var parts = [];
    if (known(k.profit_delta_pct)) parts.push(t3('Katkı kârı: ', 'Contribution profit: ', 'Deckungsbeitrag: ') + signed(k.profit_delta_pct, OD.pct(Math.abs(k.profit_delta_pct))));
    if (known(k.margin_delta_pp)) parts.push(t3('Kâr marjı: ', 'Profit margin: ', 'Gewinnmarge: ') + signed(k.margin_delta_pp, OD.num(Math.abs(k.margin_delta_pp)).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')) + ' ' + t3('puan', 'pts', 'Pkt.')));
    return {
      title: t3('Gelir: ', 'Revenue: ', 'Umsatz: ') + (known(k.revenue_delta_pct) ? signed(k.revenue_delta_pct, OD.pct(Math.abs(k.revenue_delta_pct))) : t3('bilinmiyor', 'unknown', 'unbekannt')),
      detail: parts.length ? parts.join(' · ') : t3('Kârın değişimi eldeki verilerle bilinmiyor.', 'The change in profit is unknown from the data so far.', 'Die Gewinnänderung ist mit den vorhandenen Daten nicht bekannt.'),
    };
  }

  // From store orders this is profit before rent, salaries, software and tax. Typed-in income and expenses cover whatever was entered.
  function profitLabel(k) {
    return k.profit_basis === 'contribution' ? t3('Katkı kârı', 'Contribution profit', 'Deckungsbeitrag') : t3('Net kâr', 'Net profit', 'Nettogewinn');
  }
  // The same label inside a sentence; German nouns keep their capital.
  function profitWord(k) { return lang() === 'de' ? profitLabel(k) : profitLabel(k).toLocaleLowerCase(lang()); }
  function profitNote(k) {
    if (k.records_left_out > 0) return t3(k.records_left_out + ' kayıt başka para biriminde, bu toplama girmedi', k.records_left_out + ' records in another currency are not in this total', k.records_left_out + ' Buchungen in anderer Währung sind nicht enthalten');
    return k.profit_basis === 'contribution' ? t3('Kira, maaş ve vergi hariç', 'Before rent, salaries and tax', 'Vor Miete, Gehältern und Steuern') : t3('Girilen giderler düşüldü', 'After the costs you entered', 'Nach Ihren erfassten Kosten');
  }
  function kpiCell(o) {
    var delta = '';
    if (o.delta !== null && o.delta !== undefined) {
      var up = Number(o.delta) >= 0;
      delta = '<span class="od-delta ' + (up ? 'up' : 'down') + '">' + OD.icon(up ? 'up' : 'down') + esc(o.deltaUnit === 'pp' ? Math.abs(o.delta) + ' ' + t3('puan', 'pts', 'Pkt.') : OD.pct(Math.abs(o.delta))) + '</span>';
    }
    return '<button type="button" class="od-kpi" data-fam="' + o.fam + '" data-go-ins="' + o.go + '">' +
      '<span class="od-kpi-top"><span>' + esc(o.label) + '</span>' + (o.missing ? sourceBadge('unavailable') : '') + '</span>' +
      '<span class="exp2-kpi-val">' + esc(o.value) + '</span>' +
      '<span class="od-kpi-foot"><span>' + delta + esc(o.note) + '</span>' + OD.spark(o.series, o.label) + '</span>' +
    '</button>';
  }

  // ── MY OPS: how this owner wants the screens. Only layout and wording; no figure can be changed here. ──
  var MY_SECTIONS = ['kpis', 'city', 'parts', 'week', 'loop'], MY_KPIS = ['revenue', 'profit', 'margin', 'orders', 'basket', 'tax_reserve'], MY_KPI_MAX = 4;
  var FOCUS_FAMS = { profit: ['finance', 'products'], stock: ['inventory'], cash: ['tax', 'finance'], customers: ['customers'], growth: ['marketing', 'market', 'future'] };
  var myQueue = Promise.resolve(), myWaiting = 0;
  // The newest layout known: an answer that left the server before the last change must not undo it.
  function myOps() {
    var srv = STATE.bundle && STATE.bundle.preferences && STATE.bundle.preferences.my_ops, here = STATE.myOps;
    return (here && (!srv || here.rev >= srv.rev) ? here : srv) || { sections: MY_SECTIONS, hidden: [], kpis: MY_KPIS.slice(0, MY_KPI_MAX), brief_hidden: [], focus: '', name: '', muted: [], logo: '', rev: 0 };
  }
  // Seen at once, sent in order. What the server refuses is taken back and said so.
  function saveMyOps(patch, pins) {
    var asked = token(), before = myOps(), pinsBefore = pins && getPins();
    STATE.myOps = patch.reset ? { sections: MY_SECTIONS, hidden: [], kpis: MY_KPIS.slice(0, MY_KPI_MAX), brief_hidden: [], focus: before.focus, name: before.name, muted: before.muted, logo: before.logo, rev: before.rev + 1 }
      : Object.assign({}, before, patch, { rev: before.rev + 1 });
    STATE.lastError = '';
    myWaiting++;
    renderMain(true);
    var body = { my_ops: patch };
    if (pins) { body.pinned_modules_json = pins; savePins(pins, false); renderSidebar(); }
    myQueue = myQueue.then(function () { return stillMine(asked) ? apiSend('POST', '/exp2/preferences', body) : Promise.reject(accountChanged()); }).then(function (d) {
      myWaiting--;
      if (STATE.bundle) STATE.bundle.preferences = Object.assign({}, STATE.bundle.preferences || {}, { my_ops: d.preferences.my_ops });
      if (!myWaiting) STATE.myOps = d.preferences.my_ops;
      STATE.mySaid = Date.now();
      return true;
    }, function (err) {
      myWaiting--;
      if (err && err.code === 'cancelled') return false;
      STATE.myOps = null;
      if (pinsBefore) { savePins(pinsBefore, false); renderSidebar(); }
      STATE.lastError = t3('Tercihin kaydedilemedi, önceki düzen geri geldi. ', 'Your choice was not saved, so the previous layout is back. ', 'Ihre Auswahl wurde nicht gespeichert, die vorherige Anordnung ist zurück. ') + ((err && err.message) || '');
      return false;
    }).then(function (ok) { if (stillMine(asked) && !myWaiting) renderMain(true); return ok; });
    return myQueue;
  }
  // The picture comes apart from the layout, once per logo, and only where it is shown.
  function myLogo() {
    var mark = myOps().logo, asked = token();
    if (!mark) return '';
    if (STATE.logo && STATE.logo.mark === mark) return STATE.logo.data;
    if (STATE.logoAsked === mark) return '';
    STATE.logoAsked = mark;
    apiGet('/exp2/logo').then(function (d) {
      if (!stillMine(asked) || d.mark !== myOps().logo) { STATE.logoAsked = ''; return; }
      showLogo(d);
    }, function () { /* the name stays; the next visit asks again */ });
    return '';
  }
  function showLogo(d) {
    STATE.logo = d; STATE.logoAsked = d.mark;
    if (STATE.view === 'settings') renderMain(true);
    document.dispatchEvent(new CustomEvent('ops-my-name'));
  }
  // Drawn small in the browser: only the picture leaves the device, not the file with its hidden details.
  function shrinkLogo(file) {
    var url = URL.createObjectURL(file);
    return new Promise(function (yes, no) {
      var img = new Image();
      img.onload = function () {
        for (var side = 192; side >= 64; side -= 64) {
          var k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var out = c.toDataURL('image/png');
          if (out.length < 130000) { yes(out); return; }
        }
        no(new Error('size'));
      };
      img.onerror = function () { no(new Error('type')); };
      img.src = url;
    }).finally(function () { URL.revokeObjectURL(url); });
  }
  // In line with the other choices, so an older answer never undoes a newer one.
  function sendLogo(data) {
    var asked = token();
    STATE.lastError = ''; STATE.logoBusy = true; myWaiting++; renderMain(true);
    myQueue = myQueue.then(function () { return stillMine(asked) ? apiSend(data ? 'PUT' : 'DELETE', '/exp2/logo', data ? { data: data } : undefined) : Promise.reject(accountChanged()); }).then(function (d) {
      myWaiting--;
      if (STATE.bundle) STATE.bundle.preferences = Object.assign({}, STATE.bundle.preferences || {}, { my_ops: d.my_ops });
      STATE.myOps = d.my_ops; STATE.mySaid = Date.now(); STATE.logoBusy = false;
      showLogo({ mark: d.my_ops.logo, data: data || '' });
      return true;
    }, function (err) {
      myWaiting--;
      if (err && err.code === 'cancelled') return false;
      STATE.logoBusy = false;
      logoRefused();
      return false;
    });
    return myQueue;
  }
  function logoRefused() {
    STATE.lastError = t3('Logo kaydedilmedi. PNG, JPG veya WebP bir görsel seçip yeniden dene.', 'The logo was not saved. Choose a PNG, JPG or WebP picture and try again.', 'Das Logo wurde nicht gespeichert. Wählen Sie ein PNG-, JPG- oder WebP-Bild und versuchen Sie es erneut.');
    renderMain(true);
  }
  function topicName(id) {
    return { profit: t3('Kâr, marj ve iade', 'Profit, margin and returns', 'Gewinn, Marge und Retouren'), stock: t3('Stok', 'Stock', 'Bestand'), ads: t3('Reklam getirisi', 'Ad return', 'Werbeertrag'), tax: t3('Vergi tarihleri', 'Tax dates', 'Steuertermine'), channels: t3('Kanal fırsatları', 'Channel opportunities', 'Kanalchancen') }[id];
  }
  window.opsMyOps = function () { return Object.assign({}, myOps(), { logoData: myLogo() }); };
  function mySectionName(id) {
    return { kpis: t3('Rakamların', 'Your figures', 'Ihre Zahlen'), city: t3('3D işletmen', 'Your 3D business', 'Ihr 3D-Geschäft'), parts: t3('İşletmenin her parçası', 'Every part of your business', 'Jeder Teil Ihres Geschäfts'), week: t3('Bu haftaki ilerlemen', 'Your week so far', 'Ihre Woche'), loop: t3('OPS arka planda ne yapıyor?', 'What OPS does in the background', 'Was OPS im Hintergrund tut') }[id];
  }
  function myKpiName(id, k) {
    return { revenue: t3('Gelir', 'Revenue', 'Umsatz'), profit: profitLabel(k || {}), margin: t3('Kâr marjı', 'Profit margin', 'Gewinnmarge'), orders: t3('Sipariş', 'Orders', 'Bestellungen'), basket: t3('Ortalama sepet', 'Average basket', 'Ø Warenkorb'), tax_reserve: t3('Vergi için ayrılan', 'Set aside for tax', 'Steuerrücklage') }[id];
  }
  function focusName(id) {
    return { '': t3('Seçmedim', 'None', 'Keiner'), profit: t3('Kâr', 'Profit', 'Gewinn'), stock: t3('Stok', 'Stock', 'Bestand'), cash: t3('Nakit', 'Cash', 'Liquidität'), customers: t3('Müşteri', 'Customers', 'Kunden'), growth: t3('Büyüme', 'Growth', 'Wachstum') }[id];
  }
  function savedMark(at) {
    return '<span class="od-mine-saved" role="status">' + (Date.now() - (at || 0) < 4000 ? OD.icon('check') + esc(t3('Kaydedildi', 'Saved', 'Gespeichert')) : '') + '</span>';
  }
  // Buttons, not only dragging: the same control works with a finger, a mouse and the keyboard.
  function moveRow(kind, id, name, i, last, extra) {
    var b = function (dir, off, label) { return '<button type="button" class="exp2-btn od-icon-btn" data-my="' + dir + '" data-my-kind="' + kind + '" data-my-id="' + id + '" aria-disabled="' + off + '" aria-label="' + esc(name + ': ' + label) + '">' + OD.icon(dir) + '</button>'; };
    return '<li><span class="od-grow">' + esc(name) + '</span>' + b('up', i === 0, t3('yukarı taşı', 'move up', 'nach oben')) + b('down', i === last, t3('aşağı taşı', 'move down', 'nach unten')) + (extra || '') + '</li>';
  }
  function homeEditor(k) {
    var my = myOps(), pins = getPins();
    return '<section class="exp2-card od-mine" aria-labelledby="od-mine-h"><div class="od-section-head"><div class="od-grow"><h2 id="od-mine-h">' + esc(t3('Genel bakışını düzenle', 'Arrange your overview', 'Ihre Übersicht anordnen')) + '</h2><p>' + esc(t3('Değişiklikler hemen uygulanır ve bütün cihazlarına gelir. Gizlediğin her ekran menüde durur.', 'Changes apply at once and reach all your devices. Anything you hide stays in the menu.', 'Änderungen wirken sofort und auf allen Geräten. Ausgeblendetes bleibt im Menü.')) + '</p></div>' + savedMark(STATE.mySaid) + '</div>' +
      '<div class="od-mine-cols"><div><h3>' + esc(t3('Bölümler', 'Sections', 'Bereiche')) + '</h3><ol>' + my.sections.map(function (id, i) {
        var on = my.hidden.indexOf(id) < 0;
        return moveRow('sections', id, mySectionName(id), i, my.sections.length - 1, '<button type="button" class="od-switch" role="switch" aria-checked="' + on + '" data-my="show" data-my-id="' + id + '" aria-label="' + esc(mySectionName(id) + ': ' + t3('göster', 'show', 'anzeigen')) + '"><i></i></button>');
      }).join('') + '</ol></div>' +
      '<div><h3>' + esc(t3('Sabitlediklerinin menüdeki sırası', 'Order of your pins in the menu', 'Reihenfolge der angehefteten Bereiche')) + '</h3><ol>' + pins.map(function (id, i) { return moveRow('pins', id, getModuleMeta(id).title, i, pins.length - 1); }).join('') + '</ol></div></div>' +
      '<h3>' + esc(t3('Favori rakamların', 'Your favourite figures', 'Ihre Lieblingszahlen')) + '</h3><p>' + esc(t3('En fazla dört tane seçebilirsin.', 'Choose up to four.', 'Bis zu vier auswählbar.')) + '</p>' +
      '<div class="od-mine-kpis" role="group">' + MY_KPIS.map(function (id) {
        var on = my.kpis.indexOf(id) >= 0;
        return '<button type="button" data-my="kpi" data-my-id="' + id + '" aria-pressed="' + on + '" aria-disabled="' + (on ? my.kpis.length === 1 : my.kpis.length >= MY_KPI_MAX) + '">' + (on ? OD.icon('check') : '') + esc(myKpiName(id, k)) + '</button>';
      }).join('') + '</div>' +
      '<div class="od-btns"><button type="button" class="exp2-btn exp2-btn-primary" data-my="done">' + esc(t3('Bitti', 'Done', 'Fertig')) + '</button><button type="button" class="exp2-btn exp2-btn-secondary" data-my="reset">' + esc(t3('Varsayılan düzene dön', 'Restore the default layout', 'Standard wiederherstellen')) + '</button></div></section>';
  }
  // Who this business is, and what OPS should mention first. Shown in Settings › Preferences.
  function identityCard() {
    var my = myOps(), pick = function (id, on, label) { return '<button type="button" class="od-switch" role="switch" aria-checked="' + on + '" data-my="brief" data-my-id="' + id + '"><i></i><span><b>' + esc(label) + '</b></span></button>'; };
    return '<section class="exp2-card od-mine"><div class="od-section-head"><div class="od-grow"><h2>' + esc(t3('Benim OPS’im', 'My OPS', 'Mein OPS')) + '</h2><p>' + esc(t3('OPS sana ve işletmene göre konuşsun. Rakamların bundan etkilenmez.', 'Let OPS speak to you and your business. Your figures are not affected.', 'OPS spricht so, wie es zu Ihnen passt. Ihre Zahlen bleiben gleich.')) + '</p></div>' + savedMark(STATE.mySaid) + '</div>' +
      '<form class="od-pref" id="od-my-name-form"><div class="od-grow"><label for="od-my-name"><b>' + esc(t3('İşletmenin adı', 'Name of your business', 'Name Ihres Geschäfts')) + '</b></label><small>' + esc(t3('3D binanın tabelasında ve 3D ekranının başlığında görünür.', 'Shown on the sign of your 3D building and above it.', 'Steht auf dem Schild Ihres 3D-Gebäudes und darüber.')) + '</small></div><div class="od-mine-name"><input id="od-my-name" class="exp2-input" type="text" maxlength="40" autocomplete="organization" value="' + esc(my.name) + '"/><button type="submit" class="exp2-btn exp2-btn-secondary">' + esc(t3('Kaydet', 'Save', 'Speichern')) + '</button></div></form>' +
      '<div class="od-pref"><div class="od-grow"><b>' + esc(t3('Logon', 'Your logo', 'Ihr Logo')) + '</b><small>' + esc(t3('3D binanın tabelasında görünür. PNG, JPG veya WebP. Görsel cihazında küçültülür, dosyanın kendisi gönderilmez.', 'Shown on the sign of your 3D building. PNG, JPG or WebP. The picture is made small on your device; the file itself is not sent.', 'Steht auf dem Schild Ihres 3D-Gebäudes. PNG, JPG oder WebP. Das Bild wird auf Ihrem Gerät verkleinert, die Datei selbst wird nicht gesendet.')) + '</small></div><div class="od-mine-logo">' +
        (myLogo() ? '<img src="' + esc(myLogo()) + '" alt="' + esc(t3('Logon', 'Your logo', 'Ihr Logo')) + '"/>' : '') +
        '<input type="file" id="od-my-logo" accept="image/png,image/jpeg,image/webp" hidden/><button type="button" class="exp2-btn exp2-btn-secondary" data-my="logo"' + (STATE.logoBusy ? ' disabled' : '') + '>' + esc(my.logo ? t3('Değiştir', 'Change', 'Ändern') : t3('Logo seç', 'Choose a logo', 'Logo wählen')) + '</button>' +
        (my.logo ? '<button type="button" class="exp2-btn exp2-btn-secondary" data-my="logo-off"' + (STATE.logoBusy ? ' disabled' : '') + '>' + esc(t3('Kaldır', 'Remove', 'Entfernen')) + '</button>' : '') + '</div></div>' +
      '<div class="od-pref od-mine-focus"><div class="od-grow"><b id="od-my-focus">' + esc(t3('Senin için en önemli konu', 'What matters most to you', 'Was Ihnen am wichtigsten ist')) + '</b><small>' + esc(t3('Günlük özet ve OPS’a sor önerileri bu konuyla başlar. Acil işlerin sırası değişmez.', 'The daily brief and the suggested questions start with it. Urgent work keeps its place.', 'Tagesbriefing und Fragevorschläge beginnen damit. Dringendes behält seinen Platz.')) + '</small></div><div class="od-mine-kpis" role="group" aria-labelledby="od-my-focus">' + ['profit', 'stock', 'cash', 'customers', 'growth', ''].map(function (id) { return '<button type="button" data-my="focus" data-my-id="' + id + '" aria-pressed="' + (my.focus === id) + '">' + esc(focusName(id)) + '</button>'; }).join('') + '</div></div>' +
      '<div class="od-pref od-mine-brief"><div class="od-grow"><b>' + esc(t3('Günlük özette göster', 'Show in the daily brief', 'Im Tagesbriefing zeigen')) + '</b><small>' + esc(t3('Bugünün en önemli işi ve bilmen gerekenler her zaman görünür.', 'Today’s most important job and what you should know always stay.', 'Die wichtigste Aufgabe und das Wissenswerte bleiben immer sichtbar.')) + '</small></div><div>' +
        pick('week', my.brief_hidden.indexOf('week') < 0, t3('Dün ve son iki hafta', 'Yesterday and the last two weeks', 'Gestern und die letzten zwei Wochen')) + pick('totals', my.brief_hidden.indexOf('totals') < 0, t3('Dönemin toplamı', 'The period so far', 'Der Zeitraum insgesamt')) + pick('dates', my.brief_hidden.indexOf('dates') < 0, t3('Yaklaşan tarihler', 'Upcoming dates', 'Anstehende Termine')) + '</div></div>' +
      '<div class="od-pref od-mine-brief"><div class="od-grow"><b>' + esc(t3('Hangi konularda uyarı gelsin?', 'What should alerts be about?', 'Wozu möchten Sie Hinweise?')) + '</b><small>' + esc(t3('Üstteki zil ve sana gönderdiğin uyarı özeti için geçerli. Kapattığın konunun rakamları ekranlarında kalır.', 'For the bell at the top and the alert summary you send yourself. The figures stay on your screens.', 'Gilt für die Glocke oben und die Zusammenfassung, die Sie sich senden. Die Zahlen bleiben auf Ihren Seiten.')) + '</small></div><div>' +
        ['profit', 'stock', 'ads', 'tax', 'channels'].map(function (id) { return pick(id, (my.muted || []).indexOf(id) < 0, topicName(id)).replace('data-my="brief"', 'data-my="topic"'); }).join('') + '</div></div>' +
      '<div class="od-pref"><div class="od-grow"><b>' + esc(t3('Genel bakışın', 'Your overview', 'Ihre Übersicht')) + '</b><small>' + esc(t3('Bölümlerin sırası, favori rakamların ve sabitlediklerin.', 'Order of sections, favourite figures and pins.', 'Reihenfolge, Lieblingszahlen und angeheftete Bereiche.')) + '</small></div><button type="button" class="exp2-btn exp2-btn-secondary" data-my="edit">' + esc(t3('Düzenle', 'Arrange', 'Anordnen')) + '</button></div></section>';
  }
  function bindMyOps(root) {
    var flip = function (list, id) { return list.indexOf(id) >= 0 ? list.filter(function (x) { return x !== id; }) : list.concat([id]); };
    root.querySelectorAll('[data-my]').forEach(function (el) {
      el.onclick = function () {
        if (el.getAttribute('aria-disabled') === 'true') return;
        var my = myOps(), what = el.getAttribute('data-my'), id = el.getAttribute('data-my-id');
        if (what === 'edit' || what === 'done') {
          STATE.editHome = what === 'edit';
          if (STATE.view !== 'overview') navigate('overview'); else renderMain();
          var to = document.querySelector(what === 'edit' ? '#od-mine-h' : '[data-my="edit"]');
          if (to) { if (what === 'edit') to.tabIndex = -1; to.focus({ preventScroll: true }); if (what === 'edit') to.scrollIntoView({ block: 'center' }); }
        } else if (what === 'up' || what === 'down') {
          var pins = el.getAttribute('data-my-kind') === 'pins', list = (pins ? getPins() : my.sections).slice(), at = list.indexOf(id), to2 = at + (what === 'up' ? -1 : 1);
          if (at < 0 || to2 < 0 || to2 >= list.length) return;
          list.splice(at, 1); list.splice(to2, 0, id);
          if (pins) { savePins(list, true); STATE.mySaid = 0; renderSidebar(); renderMain(true); } else saveMyOps({ sections: list });
          var say2 = document.querySelector('.od-mine .od-mine-saved');
          if (say2) say2.textContent = (pins ? getModuleMeta(id).title : mySectionName(id)) + ': ' + (to2 + 1) + ' / ' + list.length;
        } else if (what === 'show') saveMyOps({ hidden: flip(my.hidden, id) });
        else if (what === 'kpi') saveMyOps({ kpis: flip(my.kpis, id) });
        else if (what === 'brief') saveMyOps({ brief_hidden: flip(my.brief_hidden, id) });
        else if (what === 'topic') saveMyOps({ muted: flip(my.muted || [], id) }).then(function (ok) { if (ok) document.dispatchEvent(new CustomEvent('ops-alert-topics')); });
        else if (what === 'logo') document.getElementById('od-my-logo').click();
        else if (what === 'logo-off') sendLogo('');
        else if (what === 'focus') saveMyOps({ focus: id });
        else if (what === 'reset') saveMyOps({ reset: true }, DEFAULT_PINS.slice());
      };
    });
    var pic = document.getElementById('od-my-logo');
    if (pic) pic.onchange = function () { if (pic.files[0]) shrinkLogo(pic.files[0]).then(sendLogo, logoRefused); };
    var form = document.getElementById('od-my-name-form');
    if (form) form.onsubmit = function (e) { e.preventDefault(); var f = document.getElementById('od-my-name'); f.defaultValue = f.value; saveMyOps({ name: f.value.trim() }).then(function (ok) { if (ok) document.dispatchEvent(new CustomEvent('ops-my-name')); }); };
  }

  // ── UX-201: OVERVIEW ──
  // The free package's own facts besides sales and orders: refunds, the best seller and products without a cost.
  function monthFacts(b) {
    if (!monthOnly() || !b.connected) return '';
    var r = b.refunds || {}, best = b.top_product, miss = OD.num(b.missing_costs), said = function (n) { return Number(n).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')); };
    var row = function (l, v) { return '<div><dt>' + esc(l) + '</dt><dd>' + esc(v) + '</dd></div>'; };
    return '<section class="exp2-card od-month"><dl class="od-ledger od-ledger-row">' +
      row(t3('İade edilen tutar', 'Refunded', 'Erstattet'), OD.num(r.amount) === null ? t3('Bilinmiyor', 'Unknown', 'Unbekannt') : fmtMoney(r.amount) + (Number(r.orders) > 0 ? ' · ' + t3(said(r.orders) + ' sipariş', said(r.orders) + (Number(r.orders) === 1 ? ' order' : ' orders'), said(r.orders) + (Number(r.orders) === 1 ? ' Bestellung' : ' Bestellungen')) : '')) +
      row(t3('En çok satan', 'Best seller', 'Bestseller'), best && best.title ? best.title + ' · ' + t3(said(best.units) + ' adet', said(best.units) + ' sold', said(best.units) + ' verkauft') : t3('Henüz satış yok', 'No sales yet', 'Noch keine Verkäufe')) +
      row(t3('Maliyeti girilmemiş ürün', 'Products without a cost', 'Produkte ohne Kosten'), miss === null ? t3('Bilinmiyor', 'Unknown', 'Unbekannt') : said(miss)) +
      '</dl><p class="od-note">' + esc(t3('Mağazanın son 30 günü. Satışların para birimi ' + (b.currency || 'bilinmiyor') + '. Bütün dönem Starter ile açılır.', 'The last 30 days of your store. Sales currency: ' + (b.currency || 'unknown') + '. The full period opens with Starter.', 'Die letzten 30 Tage Ihres Shops. Umsatzwährung: ' + (b.currency || 'unbekannt') + '. Der gesamte Zeitraum öffnet sich mit Starter.')) + '</p></section>';
  }
  function renderOverview(b) {
    var name = (b.user && b.user.name) || t3('Kurucu', 'Founder', 'Gründer');
    var k = b.kpis || {};
    var isDemo = Boolean(b.is_demo || k.source === 'demo');
    var ob = b.onboarding || { completed_count: 0, total_steps: 6, all_done: false, steps: [] };
    var brief = b.daily_brief || { items: [] };
    var actions = (b.actions || []).filter(function (a) { return a.status !== 'Dismissed' && a.status !== 'Completed' && a.status !== 'Verified'; }).slice(0, 3);
    var mom = b.momentum || {};
    var pct = mom.progress_pct;
    var series = Array.isArray(b.monthly_series) ? b.monthly_series : [];
    var col = function (key) { return series.map(function (r) { return r[key]; }); };

    var quickPrompts = [
      t3('Kârım neden değişti?', 'Why did my profit change?', 'Warum hat sich mein Gewinn verändert?'),
      t3('Hangi ürünleri yeniden stoklamalıyım?', 'Which products to reorder?', 'Welche Produkte nachbestellen?'),
      t3('%20 indirim yapabilir miyim?', 'Can I run a 20% discount?', 'Kann ich 20% Rabatt geben?'),
    ];
    var my = myOps(), myQuestion = { stock: quickPrompts[1], cash: t3('Vergi için yeterince para ayırdım mı?', 'Have I set enough aside for tax?', 'Habe ich genug für Steuern zurückgelegt?'), customers: t3('Müşterilerim neden geri dönmüyor?', 'Why are customers not coming back?', 'Warum kommen Kunden nicht zurück?'), growth: t3('Reklam harcamam kendini çıkarıyor mu?', 'Is my ad spend paying for itself?', 'Rechnet sich meine Werbung?') }[my.focus];
    if (shut('ask')) quickPrompts = [t3('Katkı kârı nedir?', 'What is contribution profit?', 'Was ist der Deckungsbeitrag?'), t3('İndirimden önce neye bakmalıyım?', 'What should I check before a discount?', 'Was prüfe ich vor einem Rabatt?')];
    else if (myQuestion) quickPrompts = [myQuestion].concat(quickPrompts.filter(function (q) { return q !== myQuestion; })).slice(0, 3);

    var health = storeHealth().state;
    var demoBtn = !isDemo && health === 'none'
      ? '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-enter-demo-btn">' + esc(t3('12 aylık demoyu gez', 'Explore the 12-month demo', '12-Monate-Demo ansehen')) + '</button>' : '';
    var steps = Math.max(1, Number(ob.total_steps) || 6);
    var onboardHtml = b.unavailable ? '' : !ob.all_done
      ? '<div class="od-setup">' +
          '<div class="od-setup-bar" role="img" aria-label="' + esc(ob.completed_count + ' / ' + steps) + '">' + Array.apply(null, { length: steps }).map(function (_, i) { return '<i' + (i < Number(ob.completed_count) ? ' class="on"' : '') + '></i>'; }).join('') + '</div>' +
          '<div class="od-grow">' + esc(t3('Kurulumda ' + (steps - ob.completed_count) + ' adım kaldı. Tamamladıkça OPS daha kesin konuşur.', (steps - ob.completed_count) + (steps - ob.completed_count === 1 ? ' setup step left. It makes OPS more precise.' : ' setup steps left. Each one makes OPS more precise.'), (steps - ob.completed_count === 1 ? 'Noch 1 Schritt. Er macht OPS genauer.' : 'Noch ' + (steps - ob.completed_count) + ' Schritte. Jeder macht OPS genauer.'))) + '</div>' +
          '<div class="exp2-demo-actions">' + demoBtn + '<button type="button" class="exp2-btn exp2-btn-sm" data-nav="onboarding">' + esc(t3('Kuruluma devam et', 'Continue setup', 'Setup fortsetzen')) + '</button></div>' +
        '</div>'
      : (demoBtn ? '<div class="od-setup"><div class="od-grow">' + esc(t3('Mağazanı bağlamadan önce her şeyi örnek veriyle deneyebilirsin.', 'Try everything with sample data before you connect a store.', 'Testen Sie alles mit Beispieldaten, bevor Sie einen Shop verbinden.')) + '</div>' + demoBtn + '</div>' : '');

    var flowSteps = [
      { label: t3('Veri al', 'Sync data', 'Daten'), val: isDemo ? t3('12 aylık örnek', '12-month sample', '12M-Beispiel') : (b.connected ? t3('Mağaza bağlı', 'Store connected', 'Shop verbunden') : health === 'none' ? t3('Elle giriş', 'Manual entry', 'Manuell') : t3('Mağaza verisi bekleniyor', 'Waiting for store data', 'Wartet auf Shopdaten')), state: (b.connected || isDemo) ? 'done' : 'active' },
      { label: t3('Analiz et', 'Analyze', 'Analysieren'), val: shut('profit') && b.connected ? t3('Satışlar okundu', 'Sales were read', 'Umsätze gelesen') : k.net_profit !== null && k.net_profit !== undefined ? t3('Katkı kârı hesaplandı', 'Contribution profit computed', 'Deckungsbeitrag berechnet') : t3('Veri bekleniyor', 'Waiting for data', 'Wartet auf Daten'), state: k.net_profit !== null && k.net_profit !== undefined ? 'done' : '' },
      { label: t3('Açıkla', 'Explain', 'Erklären'), val: (brief.items || []).length + ' ' + t3('bulgu', 'findings', 'Befunde'), state: (brief.items || []).length ? 'done' : '' },
      { label: t3('Öner', 'Recommend', 'Empfehlen'), val: actions.length + ' ' + t3('öncelik', 'priorities', 'Prioritäten'), state: actions.length ? 'done' : '' },
      { label: t3('Uygula', 'Act', 'Handeln'), val: (b.actions || []).filter(function (a) { return a.status === 'In Progress'; }).length + ' ' + t3('sürüyor', 'in progress', 'laufend'), state: actions.length ? 'active' : '' },
      { label: t3('Sonucu ölç', 'Measure', 'Messen'), val: (mom.verified_count || 0) + ' ' + t3('doğrulandı', 'verified', 'verifiziert'), state: (mom.verified_count || 0) > 0 ? 'done' : '' },
    ];

    var cmp = Boolean(k.period_comparison_available);
    var vs = t3('önceki döneme göre', 'vs prior period', 'ggü. Vorperiode');
    var has = function (v) { return v !== null && v !== undefined; };
    var none = t3('Veri yok', 'No data', 'Keine Daten');

    var sold = Number(k.orders || 0) - Number(k.gift_card_orders || 0); // an order that holds only gift cards is no basket
    var figures = {
      revenue: function () { return kpiCell({ fam: 'finance', go: 'financial', label: t3('Gelir', 'Revenue', 'Umsatz'), value: has(k.revenue) ? fmtMoney(k.revenue) : none, missing: !has(k.revenue), delta: cmp ? k.revenue_delta_pct : null, note: monthOnly() ? t3('Son 30 gün', 'Last 30 days', 'Letzte 30 Tage') : cmp && has(k.revenue_delta_pct) ? vs : t3('Önceki dönem verisi birikiyor', 'Prior period still building', 'Vorperiode baut sich auf'), series: col('revenue') }); },
      profit: function () { return shut('profit') ? closedCell('profit', 'inventory', 'financial', profitLabel(k)) : kpiCell({ fam: 'inventory', go: 'financial', label: profitLabel(k), value: has(k.net_profit) ? fmtMoney(k.net_profit) : none, missing: !has(k.net_profit), delta: cmp ? k.profit_delta_pct : null, note: cmp && has(k.profit_delta_pct) ? vs : profitNote(k), series: col('net_profit') }); },
      margin: function () { return shut('profit') ? closedCell('profit', 'products', 'product', t3('Kâr marjı', 'Profit margin', 'Gewinnmarge')) : kpiCell({ fam: 'products', go: 'product', label: t3('Kâr marjı', 'Profit margin', 'Gewinnmarge'), value: has(k.margin_pct) ? OD.pct(k.margin_pct) : none, missing: !has(k.margin_pct), delta: cmp ? k.margin_delta_pp : null, deltaUnit: 'pp', note: cmp && has(k.margin_delta_pp) ? vs : t3('Her 100 birim satıştan kalan', 'Kept from every 100 sold', 'Bleibt von je 100 Umsatz'), series: col('margin_pct') }); },
      orders: function () { return kpiCell({ fam: 'customers', go: 'customer', label: t3('Sipariş', 'Orders', 'Bestellungen'), value: has(k.orders) ? Number(has(k.total_orders) ? k.total_orders : k.orders).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')) : none, missing: !has(k.orders), delta: null, note: (Number(k.total_orders) > Number(k.orders) ? t3('Toplam. İade edilmemiş: ', 'Total. Not refunded: ', 'Gesamt. Nicht erstattet: ') + Number(k.orders).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')) + '. ' : '') + (Number(k.gift_card_orders) > 0 ? t3('Yalnız hediye kartı: ', 'Gift card only: ', 'Nur Gutschein: ') + Number(k.gift_card_orders).toLocaleString() + '. ' : '') + (has(k.orders) && Number(k.total_orders) > 0 && !(Number(k.orders) > 0) ? '' : has(k.orders) && sold > 0 && has(k.revenue) ? t3('Ortalama sepet ', 'Average basket ', 'Ø Warenkorb ') + fmtMoney(Math.round(k.revenue / sold)) : t3('Mağaza bağlanınca görünür', 'Appears once a store is connected', 'Erscheint nach Shop-Verbindung')), series: col('orders') }); },
      basket: function () { var v = sold > 0 && has(k.revenue) ? k.revenue / sold : null; return kpiCell({ fam: 'customers', go: 'customer', label: myKpiName('basket'), value: v === null ? none : fmtMoney(Math.round(v)), missing: v === null, note: t3('Gelir bölü sipariş', 'Revenue divided by orders', 'Umsatz geteilt durch Bestellungen') }); },
      tax_reserve: function () { return shut('tax') ? closedCell('tax', 'tax', 'tax', myKpiName('tax_reserve')) : kpiCell({ fam: 'tax', go: 'tax', label: myKpiName('tax_reserve'), value: has(k.cash_reserve) ? fmtMoney(k.cash_reserve, k.tax_currency) : none, missing: !has(k.cash_reserve), note: t3('Vergi kasanda', 'In your tax vault', 'Im Steuertresor') }); },
    };
    var parts = {
      kpis: function () { return '<div class="od-kpis" style="--n:' + my.kpis.length + '">' + my.kpis.map(function (id) { return figures[id](); }).join('') + '</div>' + monthFacts(b); },
      city: function () { return '<div id="exp2-3d-slot"></div>'; },
      parts: function () { return '<section class="od-section">' +
        '<div class="od-section-head"><h2>' + esc(t3('İşletmenin her parçası', 'Every part of your business', 'Jeder Teil Ihres Geschäfts')) + '</h2><p>' + esc(t3('Sık baktıklarını sabitle, menünün başına gelsin.', 'Pin what you check often and it moves to the top of the menu.', 'Angeheftete Bereiche stehen oben im Menü.')) + '</p></div>' +
        '<div class="od-dir">' + moduleDirectory() + '</div>' +
      '</section>'; },
      week: function () { return '<section class="exp2-card">' +
          '<div class="od-section-head"><h2>' + esc(t3('Bu haftaki ilerlemen', 'Your week so far', 'Ihre Woche')) + '</h2></div>' +
          '<div class="od-momentum">' + OD.ring(pct, has(pct) ? OD.pct(pct, 0) : '—') +
            '<div class="od-grow">' +
              '<strong>' + esc(Number(mom.weekly_objectives_total) > 0
                ? t3((mom.weekly_objectives_completed || 0) + ' / ' + mom.weekly_objectives_total + ' hedef tamam', (mom.weekly_objectives_completed || 0) + ' of ' + mom.weekly_objectives_total + ' goals done', (mom.weekly_objectives_completed || 0) + ' von ' + mom.weekly_objectives_total + ' Zielen erreicht')
                : t3('Bu hafta için hedef yok', 'No goals this week', 'Keine Ziele diese Woche')) + '</strong>' +
              '<ul class="od-goals">' + (mom.goals || []).slice(0, 4).map(function (g) {
                return '<li' + (g.status === 'completed' ? ' class="done"' : '') + '><i>' + (g.status === 'completed' ? OD.icon('check') : '') + '</i>' + esc(g.title) + '</li>';
              }).join('') + '</ul>' +
              '<button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-nav="progress">' + esc(t3('Gelişimimi gör', 'See my progress', 'Fortschritt ansehen')) + OD.icon('chevron') + '</button>' +
            '</div>' +
          '</div>' +
        '</section>'; },
      loop: function () { return '<section class="exp2-card">' +
          '<div class="od-section-head"><h2>' + esc(t3('OPS arka planda ne yapıyor?', 'What OPS does in the background', 'Was OPS im Hintergrund tut')) + '</h2></div>' +
          '<ol class="exp2-auto-loop" aria-label="Automated OPS Loop">' +
            flowSteps.map(function (st) { return '<li class="exp2-loop-step ' + st.state + '"><b>' + esc(st.label) + '</b><span>' + esc(st.val) + '</span></li>'; }).join('') +
          '</ol>' +
        '</section>'; },
    };
    var shown = my.sections.filter(function (id) { return my.hidden.indexOf(id) < 0; }), small = { week: 1, loop: 1 };
    // The two small cards share a row when they follow each other.
    var body = shown.map(function (id, i) {
      var pairs = small[id] && small[shown[i + 1]], paired = small[id] && small[shown[i - 1]];
      return (pairs ? '<div class="od-split">' : '') + parts[id]() + (paired ? '</div>' : '');
    }).join('');

    return '<div class="od-hero">' +
        '<div class="od-hero-main">' +
          '<h1 class="exp2-h1">' + esc(t3('Günaydın, ', 'Good morning, ', 'Guten Morgen, ')) + esc(name) + '.</h1>' +
          '<p class="exp2-subtitle">' + esc(humanText(b.store_headline || (brief.items && brief.items[0] && brief.items[0].what_happened) || brief.headline || t3('Günlük özetin hazır.', 'Your daily summary is ready.', 'Ihr Tagesüberblick ist bereit.'))) + '</p>' +
          '<div class="exp2-ask-box">' + OD.icon('ask') +
            '<input id="exp2-overview-ask-input" type="text" aria-label="' + esc(t3('OPS’a sor', 'Ask OPS', 'OPS fragen')) + '" placeholder="' + esc(t3('İşletmen hakkında bir şey sor', 'Ask anything about your business', 'Fragen Sie etwas über Ihr Geschäft')) + '" />' +
            '<button type="button" class="exp2-btn exp2-btn-primary" id="exp2-overview-ask-btn">' + esc(t3('Sor', 'Ask', 'Fragen')) + '</button>' +
          '</div>' +
          '<div class="exp2-chip-row">' +
            quickPrompts.map(function (q) { return '<button type="button" class="exp2-prompt-chip" data-ask-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') +
          '</div>' +
        '</div>' +
        '<div class="od-hero-next">' +
          '<div class="exp2-row"><h2>' + esc(t3('Bugün önce bunlar', 'Start with these today', 'Heute zuerst')) + '</h2><button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-nav="brief">' + esc(t3('Günlük özet', 'Daily brief', 'Tagesbriefing')) + OD.icon('chevron') + '</button></div>' +
          (actions.length ? '<ol class="od-next">' + actions.map(function (a) {
            var c = OD.category(a.category);
            return '<li><button type="button" data-fam="' + c.family + '" data-open-action="' + esc(a.id) + '"><span class="od-badge">' + OD.icon(famIcon(c.family)) + '</span><span class="od-grow"><b>' + esc(humanText(a.title)) + '</b><small>' + esc(humanText(a.suggested_action || a.description)) + '</small></span>' + OD.icon('chevron') + '</button></li>';
          }).join('') + '</ol>' : '<p class="od-empty">' + esc(t3('Bekleyen aksiyon yok. Yeni bir bulgu çıktığında burada görürsün.', 'No open actions. New findings will show up here.', 'Keine offenen Aktionen. Neue Befunde erscheinen hier.')) + '</p>') +
          '<button type="button" class="exp2-btn exp2-btn-dark" data-nav="actions">' + esc(t3('Aksiyon Merkezini aç', 'Open Action Center', 'Aktionszentrum öffnen')) + '</button>' +
        '</div>' +
      '</div>' +
      onboardHtml +
      (STATE.editHome ? homeEditor(k) : '<div class="od-mine-bar">' + (shown.length ? '' : '<p>' + esc(t3('Bütün bölümler gizli.', 'All sections are hidden.', 'Alle Bereiche sind ausgeblendet.')) + '</p>') + '<button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-my="edit">' + OD.icon('settings') + esc(t3('Bu ekranı düzenle', 'Arrange this screen', 'Ansicht anordnen')) + '</button></div>') +
      body;
  }

  function famIcon(fam) {
    return { finance: 'financial', products: 'product', inventory: 'inventory', customers: 'customer', marketing: 'marketing', tax: 'tax', market: 'market', future: 'forecasting', reports: 'reports' }[fam] || 'financial';
  }

  // Every module with one live figure. The figure is omitted, not guessed, when its source is missing.
  function moduleDirectory() {
    var b = STATE.bundle || {}, k = b.kpis || {}, c = STATE.insightCache, pins = getPins();
    var m = function (id) { return (c[id] && c[id].metrics) || {}; };
    var L = liveNumbers();
    var has = function (v) { return v !== null && v !== undefined; };
    var skus = Array.isArray(L.profit.skus) ? L.profit.skus.length : null;
    var channels = Array.isArray(L.ads.channels) ? L.ads.channels.length : 0;
    var adSum = L.ads.summary || {};
    var fig = {
      stage3d: t3('5 kat, 5 görünüm', '5 floors, 5 views', '5 Etagen, 5 Ansichten'),
      financial: has(k.net_profit) ? fmtMoney(k.net_profit) + ' ' + t3('katkı kârı', 'contribution profit', 'Deckungsbeitrag') : '',
      tax: has(k.cash_reserve) ? fmtMoney(k.cash_reserve, k.tax_currency) + ' ' + t3('ayrıldı', 'set aside', 'zurückgelegt') : '',
      product: skus ? skus + ' ' + t3('ürün', 'products', 'Produkte') : (has(m('product').sku_count) ? m('product').sku_count + ' ' + t3('ürün', 'products', 'Produkte') : ''),
      inventory: has(m('inventory').critical_stock_skus) ? m('inventory').critical_stock_skus + ' ' + t3('üründe risk', 'at risk', 'gefährdet') : '',
      customer: has(m('customer').customers_count) ? m('customer').customers_count + ' ' + t3('müşteri', 'customers', 'Kunden') : '',
      marketing: Number(adSum.roas || adSum.blended_roas) > 0 ? Number(adSum.roas || adSum.blended_roas).toFixed(1) + '× ROAS' : (Number(L.pnl.channel_roas) > 0 ? Number(L.pnl.channel_roas).toFixed(1) + '× ROAS' : (channels ? channels + ' ' + t3('kanal', 'channels', 'Kanäle') : '')),
      market: '', forecasting: has(m('forecasting').projected_horizon_total) ? fmtMoney(m('forecasting').projected_horizon_total) : '', simulator: '', reports: 'PDF, Excel, JSON',
    };
    return ['stage3d', 'financial', 'tax', 'product', 'inventory', 'customer', 'marketing', 'market', 'forecasting', 'simulator', 'reports'].map(function (id) {
      var meta = getModuleMeta(id), pinned = pins.indexOf(id) >= 0;
      var pinLbl = pinned ? t3('Sabitlemeyi kaldır', 'Unpin', 'Lösen') : t3('Sabitle', 'Pin', 'Anheften');
      return '<div class="od-dir-item" data-fam="' + OD.family(id) + '">' +
        '<button type="button" class="od-dir-open" data-go-ins="' + id + '"><span class="od-badge">' + OD.icon(id) + '</span><b>' + esc(meta.title) + '</b><small>' + esc(meta.desc) + '</small>' + (shut(DOOR_OF[id]) ? '<em>' + esc(t3(window.OPS_DOORS.planName(shut(DOOR_OF[id])) + ' ile açılır', 'Opens with ' + window.OPS_DOORS.planName(shut(DOOR_OF[id])), 'Ab ' + window.OPS_DOORS.planName(shut(DOOR_OF[id])))) + '</em>' : fig[id] ? '<em>' + esc(fig[id]) + '</em>' : '') + '</button>' +
        '<button type="button" class="exp2-pin-btn' + (pinned ? ' pinned' : '') + '" data-pin-toggle="' + id + '" aria-pressed="' + pinned + '" aria-label="' + esc(pinLbl + ': ' + meta.title) + '" title="' + esc(pinLbl) + '">' + OD.icon('pin') + '</button>' +
      '</div>';
    }).join('');
  }

  // ── UX-202: DAILY BRIEF ──
  // Yesterday's orders and sales. Its profit is left out: ad spend imported for a whole period is dated to one day, so a daily profit is not reliable yet. A day without orders is said in words, never as a loss or a zero profit.
  function yesterdayNote() {
    var p = liveNumbers().profit, y = p.yesterday_pnl;
    if (!y || !y.date || !(p.connected || p.demo)) return '<p class="od-foot-note">' + esc(t3('Mağazan bağlandığında dünün siparişleri ve satışı burada görünür.', 'Once your store is connected, yesterday’s orders and sales appear here.', 'Sobald Ihr Shop verbunden ist, sehen Sie hier Bestellungen und Umsatz von gestern.')) + '</p>';
    var head = '<h3 class="od-h3">' + esc(t3('Dün', 'Yesterday', 'Gestern')) + '</h3>';
    var all = Number(y.total_orders || y.orders);
    if (!(all > 0)) return head + '<p class="od-foot-note">' + esc(t3('Dün sipariş gelmedi.', 'No orders came in yesterday.', 'Gestern gab es keine Bestellungen.')) + '</p>';
    var row = function (l, v) { return '<div><dt>' + esc(l) + '</dt><dd>' + esc(v) + '</dd></div>'; };
    return head + '<dl class="od-facts od-yesterday">' +
      row(t3('Sipariş', 'Orders', 'Bestellungen'), all.toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'))) +
      (all > Number(y.orders) ? row(t3('İade edilmemiş', 'Not refunded', 'Nicht erstattet'), Number(y.orders).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'))) : '') +
      row(t3('Satış', 'Sales', 'Umsatz'), fmtMoney(y.net_sales, p.currency)) + '</dl>';
  }

  // Yesterday and the last two weeks, from the store's own days. A day can be picked; missing history says so.
  function weekBoard(brief) {
    var p = liveNumbers().profit, days = ((p.demand_forecast || {}).daily_actuals || []).slice(-14), loc = lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR');
    if (!(p.connected || p.demo) || !days.length) return '<section class="exp2-card od-morning"><h2>' + esc(firstLoad() ? loadingText() : humanText(brief.headline || '')) + '</h2>' + yesterdayNote() + '</section>';
    var sum = function (a) { return a.reduce(function (t, d) { return t + Number(d.revenue || 0); }, 0); }, money = function (v) { return fmtMoney(v, p.currency); };
    var last = days[days.length - 1], full = days.length === 14, now = sum(days.slice(-7)), before = full ? sum(days.slice(0, 7)) : null, diff = before > 0 ? (now - before) / before * 100 : null;
    var max = Math.max.apply(null, days.map(function (d) { return Number(d.revenue || 0); })) || 1, at = days.map(function (d) { return d.date; }).indexOf(STATE.briefDay); if (at < 0) at = days.length - 1;
    var came = function (d) { return Number(d.total_orders || d.orders) > 0; }, said = function (d) { var n = OD.orders(d.total_orders, d.orders); return came(d) ? t3(n + ', ' + money(d.revenue) + ' satış', n + ', ' + money(d.revenue) + ' in sales', n + ', ' + money(d.revenue) + ' Umsatz') : t3('Sipariş gelmedi', 'No orders', 'Keine Bestellungen'); };
    var change = diff === null ? t3('Karşılaştırma için iki haftalık satış gerekiyor.', 'A comparison needs two weeks of sales.', 'Ein Vergleich braucht zwei Wochen Umsatz.')
      : Math.abs(diff) < 1 ? t3('Son 7 gün, önceki 7 günle aynı seviyede.', 'The last 7 days are level with the 7 before.', 'Die letzten 7 Tage liegen gleichauf mit den 7 davor.')
      : t3('Son 7 günün satışı önceki 7 güne göre ' + OD.pct(Math.abs(diff), 0) + (diff > 0 ? ' arttı.' : ' azaldı.'), 'Sales over the last 7 days are ' + (diff > 0 ? 'up ' : 'down ') + OD.pct(Math.abs(diff), 0) + ' on the 7 before.', 'Der Umsatz der letzten 7 Tage ist gegenüber den 7 davor um ' + OD.pct(Math.abs(diff), 0) + (diff > 0 ? ' gestiegen.' : ' gesunken.'));
    return '<section class="exp2-card od-morning" data-fam="products"><div class="od-morning-say"><h2>' + esc(came(last) ? t3('Dün ' + OD.orders(last.total_orders, last.orders) + ' ve ' + money(last.revenue) + ' satış geldi.', 'Yesterday brought ' + OD.orders(last.total_orders, last.orders) + ' and ' + money(last.revenue) + ' in sales.', 'Gestern kamen ' + OD.orders(last.total_orders, last.orders) + ' und ' + money(last.revenue) + ' Umsatz.') : t3('Dün sipariş gelmedi.', 'No orders came in yesterday.', 'Gestern gab es keine Bestellungen.')) + '</h2><p>' + esc(change) + '</p>' +
        '<dl class="od-chart-meta"><div><dt>' + esc(t3('Son 7 gün', 'Last 7 days', 'Letzte 7 Tage')) + '</dt><dd>' + esc(money(now)) + '</dd></div>' + (full ? '<div><dt>' + esc(t3('Önceki 7 gün', '7 days before', '7 Tage davor')) + '</dt><dd>' + esc(money(before)) + '</dd></div>' : '') + '<div><dt>' + esc(t3('Kaynak', 'Source', 'Quelle')) + '</dt><dd>' + esc(p.demo ? t3('Örnek mağaza verisi', 'Sample store data', 'Beispiel-Shopdaten') : t3('Mağaza siparişlerin', 'Your store orders', 'Ihre Shop-Bestellungen')) + '</dd></div></dl></div>' +
      '<div class="od-fortnight"><p aria-live="polite"><b>' + esc(shortDay(days[at].date)) + '</b> ' + esc(said(days[at])) + '</p><div role="group" aria-label="' + esc(t3('Son 14 günün satışı', 'Sales over the last 14 days', 'Umsatz der letzten 14 Tage')) + '">' + days.map(function (d, i) {
        return '<button type="button" data-brief-day="' + esc(d.date) + '" aria-pressed="' + (i === at) + '" class="' + (i >= days.length - 7 ? 'now' : '') + '" aria-label="' + esc(shortDay(d.date) + ': ' + said(d)) + '"><i style="--h:' + Math.max(.02, Number(d.revenue || 0) / max).toFixed(3) + '"></i><span aria-hidden="true">' + esc(new Date(d.date).toLocaleDateString(loc, { weekday: 'narrow', timeZone: 'UTC' })) + '</span></button>';
      }).join('') + '</div></div></section>';
  }

  // The products behind a stock line. Each opens the planner on that product, where the delivery time gives the date and the quantity.
  function briefProducts(rows) {
    if (!rows || !rows.length) return '';
    return '<ul class="od-brief-skus">' + rows.map(function (p) {
      var left = OD.num(p.inventory), days = OD.num(p.days_of_stock_left), qty = OD.num(p.suggested_reorder_qty), num = function (n) { return Number(n).toLocaleString({ tr: 'tr-TR', de: 'de-DE' }[lang()] || 'en-US', { maximumFractionDigits: 0 }); };
      var state = left !== null && left <= 0 ? t3('Stok bitti', 'Out of stock', 'Ausverkauft') : t3(num(left) + ' adet, yaklaşık ' + num(days) + ' gün', num(left) + ' left, about ' + num(days) + ' days', num(left) + ' Stück, etwa ' + num(days) + ' Tage');
      var hint = p.pace_basis !== 'ok' ? t3('Adet önermek için yeterli geçmiş yok', 'Not enough history to suggest a quantity', 'Zu wenig Verlauf für eine Menge') : (qty > 0 ? p.delivery_days ? t3('Teslim süresi dahil yaklaşık ' + num(qty) + ' adet', 'About ' + num(qty) + ', delivery time included', 'Etwa ' + num(qty) + ', Lieferzeit eingerechnet') : t3('30 gün için yaklaşık ' + num(qty) + ' adet', 'About ' + num(qty) + ' for 30 days', 'Etwa ' + num(qty) + ' für 30 Tage') : '');
      return '<li><button type="button" data-brief-sku="' + esc(p.sku_key) + '">' + (/^https:\/\//.test(p.image_url || '') ? '<img src="' + esc(p.image_url) + '" alt="" loading="lazy" width="44" height="44">' : '<span class="od-badge">' + OD.icon('product') + '</span>') +
        '<span class="od-grow"><b>' + esc(p.title || p.sku) + '</b><small>' + esc(state + (hint ? '. ' + hint : '')) + '</small></span>' + OD.icon('chevron') + '</button></li>';
    }).join('') + '</ul>';
  }

  function renderBrief(b) {
    var name = (b.user && b.user.name) || t3('Kurucu', 'Founder', 'Gründer');
    var k = b.kpis || {};
    var brief = b.daily_brief || { items: [] };
    var events = b.upcoming_events || [];
    var actions = (b.actions || []).filter(function (a) { return ['Dismissed', 'Completed', 'Verified', 'Measuring'].indexOf(a.status) < 0; }).slice(0, 3);
    var freq = (b.preferences && b.preferences.brief_frequency) || 'daily';

    var has = function (v) { return v !== null && v !== undefined; };
    var freqSelect = '<select id="exp2-brief-freq" class="exp2-select" style="width:auto" aria-label="' + esc(t3('Özet sıklığı', 'Brief frequency', 'Häufigkeit')) + '">' +
      '<option value="daily"' + (freq === 'daily' ? ' selected' : '') + '>' + esc(t3('Her gün', 'Every day', 'Täglich')) + '</option>' +
      '<option value="weekly"' + (freq === 'weekly' ? ' selected' : '') + '>' + esc(t3('Haftada bir', 'Once a week', 'Wöchentlich')) + '</option>' +
      '<option value="off"' + (freq === 'off' ? ' selected' : '') + '>' + esc(t3('Kapalı', 'Paused', 'Pausiert')) + '</option></select>';
    var my = myOps(), mineFams = FOCUS_FAMS[my.focus] || [], see = function (id) { return my.brief_hidden.indexOf(id) < 0; };
    var isMine = function (it) { return mineFams.indexOf(OD.category(it.category || it.title).family) >= 0; };
    var told = (brief.items || []).filter(isMine).concat((brief.items || []).filter(function (it) { return !isMine(it); }));
    var stories = told.map(function (it) {
      var c = OD.category(it.category || it.title);
      return '<li data-fam="' + c.family + '"><span class="od-badge">' + OD.icon(famIcon(c.family)) + '</span><div class="od-grow">' +
        (isMine(it) ? '<small class="od-mine-tag">' + esc(t3('Önceliğin: ', 'Your priority: ', 'Ihre Priorität: ') + focusName(my.focus)) + '</small>' : '') +
        '<h3>' + esc(humanText(it.title)) + '</h3>' +
        '<p>' + esc(humanText(it.what_happened, true)) + (it.why_it_matters ? ' ' + esc(humanText(it.why_it_matters)) : '') + '</p>' +
        (it.next_action ? '<p class="od-story-next"><b>' + esc(t3('Sıradaki adım', 'Next step', 'Nächster Schritt')) + '</b> ' + esc(humanText(it.next_action)) + '</p>' : '') +
        briefProducts(it.products) +
        (it.target_page && LEGACY_TO_EXP2[it.target_page] ? '<button type="button" class="od-link" data-brief-go="' + esc(it.target_page) + '">' + esc(t3('Ekranı aç', 'Open the screen', 'Ansicht öffnen')) + '</button>' : '') +
        '</div></li>';
    }).join('');

    // The one thing to do first; the rest wait their turn below it.
    var first = actions[0], rest = actions.slice(1), firstFam = first ? OD.category(first.category).family : 'finance';
    var why = first ? ((brief.items || []).filter(function (it) { return it.action_title === first.title || OD.category(it.category || it.title).family === firstFam; })[0] || {}) : {};
    var lead = first
      ? '<section class="od-first" data-fam="' + firstFam + '"><span class="od-badge od-badge-lg">' + OD.icon(famIcon(firstFam)) + '</span><div class="od-grow"><p>' + esc(t3('Bugünün en önemli işi', 'The most important thing today', 'Das Wichtigste heute')) + '</p><h2>' + esc(humanText(first.title)) + '</h2>' +
          (why.impact_text || why.why_it_matters ? '<p>' + esc(humanText(why.impact_text || why.why_it_matters)) + '</p>' : '') + '</div><button type="button" class="exp2-btn exp2-btn-primary" data-open-action="' + esc(first.id) + '">' + esc(t3('Bu işe başla', 'Start with this', 'Damit beginnen')) + '</button></section>'
      : '';

    return pageHead('sun', 'finance', t3('Günaydın, ', 'Good morning, ', 'Guten Morgen, ') + name + '.', t3('Bugün işletmende ne oldu, neden oldu ve önce neye bakmalısın.', 'What happened in your business, why, and what to look at first.', 'Was passiert ist, warum, und was zuerst zählt.'), freqSelect) +
      (see('week') ? weekBoard(brief) : '') + lead +

      '<div class="od-brief">' +
        '<article class="exp2-card od-letter">' +
          '<h2>' + esc(stories ? t3('Bilmen gerekenler', 'What you should know', 'Was Sie wissen sollten') : t3('Bugün sakin', 'A quiet day', 'Ein ruhiger Tag')) + '</h2>' +
          (stories ? '<ol class="od-stories">' + stories + '</ol>' : '<p class="od-empty">' + esc(t3('Bugün acil bir risk görünmüyor.', 'Nothing urgent today.', 'Heute nichts Dringendes.')) + '</p>') +
        '</article>' +
        '<aside class="exp2-card exp2-stack-sm">' +
          '<h3 class="od-h3">' + esc(rest.length ? t3('Sonra bunlara bak', 'Then look at these', 'Danach diese') : t3('İşlerin', 'Your actions', 'Ihre Aktionen')) + '</h3>' +
          (rest.length ? '<ol class="od-next">' + rest.map(function (a) {
            var c = OD.category(a.category);
            return '<li><button type="button" data-fam="' + c.family + '" data-open-action="' + esc(a.id) + '"><span class="od-badge">' + OD.icon(famIcon(c.family)) + '</span><span class="od-grow"><b>' + esc(humanText(a.title)) + '</b><small>' + esc(c.label) + '</small></span>' + OD.icon('chevron') + '</button></li>';
          }).join('') + '</ol>'
          : (first ? '' : '<p class="od-empty">' + esc(t3('Bekleyen aksiyon yok.', 'No open actions.', 'Keine offenen Aktionen.')) + '</p>')) +
          '<button type="button" class="exp2-btn exp2-btn-secondary" data-nav="actions">' + esc(t3('Aksiyon Merkezini aç', 'Open Action Center', 'Aktionszentrum öffnen')) + '</button>' +
        '</aside>' +
      '</div>' +

      (!see('totals') ? '' : '<h2 class="od-brief-h">' + esc(t3('Dönemin toplamı', 'The period so far', 'Der Zeitraum insgesamt')) + '</h2>' +
      '<div class="od-kpis">' +
        kpiCell({ fam: 'products', go: 'financial', label: t3('Gelir', 'Revenue', 'Umsatz'), value: fmtMoney(k.revenue), missing: !has(k.revenue), note: monthOnly() ? t3('Son 30 gün', 'Last 30 days', 'Letzte 30 Tage') : t3('Bu dönem', 'This period', 'Dieser Zeitraum') }) +
        (shut('profit') ? closedCell('profit', 'finance', 'financial', profitLabel(k)) + closedCell('profit', 'finance', 'financial', t3('Kâr marjı', 'Profit margin', 'Marge')) : kpiCell({ fam: 'finance', go: 'financial', label: profitLabel(k), value: fmtMoney(k.net_profit), missing: !has(k.net_profit), note: profitNote(k) }) +
        kpiCell({ fam: 'finance', go: 'financial', label: t3('Kâr marjı', 'Profit margin', 'Marge'), value: has(k.margin_pct) ? OD.pct(k.margin_pct) : t3('Veri yok', 'No data', 'Keine Daten'), missing: !has(k.margin_pct), note: t3('Her 100 birim satıştan kalan', 'Kept from every 100 in sales', 'Von je 100 Umsatz') })) +
        (shut('tax') ? closedCell('tax', 'tax', 'tax', t3('Vergi için ayrılan', 'Set aside for tax', 'Steuerrücklage')) : kpiCell({ fam: 'tax', go: 'tax', label: t3('Vergi için ayrılan', 'Set aside for tax', 'Steuerrücklage'), value: fmtMoney(k.cash_reserve, k.tax_currency), missing: !has(k.cash_reserve), note: t3('Vergi kasanda', 'In your tax vault', 'Im Steuertresor') })) +
      '</div>' + monthFacts(b)) +

      (!see('dates') ? '' : '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><h3 style="margin:0;font-size:15px">' + esc(t3('Yaklaşan tarihler ve hatırlatıcılar', 'Upcoming dates and reminders', 'Termine und Erinnerungen')) + '</h3>' +
        '<button type="button" class="exp2-btn exp2-btn-sm" data-nav="journal">' + esc(t3('Günlüğü aç', 'Open journal', 'Journal öffnen')) + '</button></div>' +
        ((brief.due_reminders && brief.due_reminders.length)
          ? '<div class="exp2-stack-sm">' + brief.due_reminders.map(function (r) {
              return '<div class="exp2-action-row" style="cursor:default">' +
                '<div style="min-width:0;flex:1">' +
                  '<div class="exp2-eyebrow">' + esc((r.target_date ? shortDay(r.target_date) : '') + (r.target_time ? ' ' + r.target_time : '') + ({ daily: t3(', her gün', ', every day', ', täglich'), weekly: t3(', her hafta', ', every week', ', wöchentlich'), monthly: t3(', her ay', ', every month', ', monatlich') }[r.recurrence] || '')) + '</div>' +
                  '<div style="font-weight:600;font-size:13px">' + esc(r.title || (r.body || '').slice(0, 60)) + '</div>' +
                  (r.linked_entity_label ? '<div style="font-size:11.5px;color:var(--ops-muted)">' + esc(r.linked_entity_label) + '</div>' : '') +
                '</div>' +
                '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-jrn-complete-rem="' + esc(r.id) + '">' + OD.icon('check') + esc(t3('Tamamla', 'Complete', 'Erledigt')) + '</button>' +
              '</div>';
            }).join('') + '</div>'
          : '') +
        (events.length
          ? '<div class="exp2-grid-4">' + events.map(function (ev) {
              return '<div style="padding:12px;border:1px solid var(--ops-border);border-radius:10px;background:var(--ops-bg)">' +
                '<div class="exp2-eyebrow">' + esc(shortDay(ev.date)) + '</div>' +
                '<div style="font-weight:600;font-size:13px">' + esc(ev.title) + '</div>' +
                '<div style="font-size:12px;color:var(--ops-muted)">' + esc(/tax/i.test(ev.category || '') ? t3('Vergi takvimi', 'Tax calendar', 'Steuerkalender') : OD.category(ev.category).label) + '</div>' +
              '</div>';
            }).join('') + '</div>'
          : (!(brief.due_reminders && brief.due_reminders.length)
            ? '<p style="margin:0;color:var(--ops-muted);font-size:13px">' + esc(t3('Henüz vergi takvimi, hatırlatıcı veya aksiyon bitiş tarihi yok. Hızlı Not veya İşletme Günlüğü ile ekleyebilirsin.', 'No upcoming tax deadlines, reminders, or action due dates yet.', 'Keine anstehenden Termine oder Erinnerungen vorhanden.')) + '</p>'
            : '')) +
      '</div>');
  }

  // ── UX-203: ASK OPS ──
  // Rows of one answer, drawn against each other and, where it matters, against the line they must reach.
  function answerChart(c) {
    var rows = (c && c.rows) || [];
    if (!rows.length) return '';
    var max = Math.max.apply(null, rows.map(function (r) { return Math.abs(Number(r.value) || 0); }).concat(c.mark ? [Number(c.mark.value) * 1.15] : []).concat([1e-9]));
    var at = c.mark ? Number(c.mark.value) / max * 100 : null;
    return '<figure class="od-answer-chart"><figcaption>' + esc(humanText(c.title)) + '</figcaption>' +
      '<ul' + (at === null ? '' : ' style="--mark:' + at.toFixed(1) + '%"') + '>' + rows.map(function (r) {
        var w = Math.abs(Number(r.value) || 0) / max * 100;
        return '<li class="' + esc(r.tone || '') + '"><span>' + esc(r.label) + '</span><i><b style="width:' + Math.max(w, 1.2).toFixed(1) + '%"></b></i><em>' + esc(humanText(r.text)) + '</em></li>';
      }).join('') + '</ul>' + (c.mark ? '<p class="od-mark-note">' + esc(humanText(c.mark.text)) + '</p>' : '') + '</figure>';
  }

  function shortDate(v) {
    var d = v ? new Date(v) : null;
    return d && isFinite(d) ? d.toLocaleDateString(lang() === 'en' ? 'en-GB' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { day: 'numeric', month: 'long' }) : '';
  }

  // A question worth asking today, with the figure that makes it worth asking. The figure is left out when it is not known.
  function askSuggestions() {
    var b = STATE.bundle || {}, k = b.kpis || {}, L = liveNumbers(), has = function (v) { return v !== null && v !== undefined; };
    var risky = (Array.isArray(L.profit.skus) ? L.profit.skus : []).filter(function (x) { return x.reorder_status === 'critical' || x.reorder_status === 'out_of_stock'; }).length;
    var channels = {};
    (Array.isArray(L.ads.channels) ? L.ads.channels : []).forEach(function (x) { if (Number(x.spend) > 0) channels[x.channel] = 1; });
    channels = Object.keys(channels).length;
    return [
      { fam: 'inventory', q: t3('Hangi ürünleri yeniden stoklamalıyım?', 'Which products need restocking?', 'Welche Produkte muss ich nachbestellen?'), fig: risky ? t3(risky + ' ürün 14 günden önce bitiyor', risky + ' products run out within 14 days', risky + ' Produkte reichen keine 14 Tage') : '', hot: risky > 0 },
      { fam: 'finance', q: t3('Kârlılık ve marj durumum nedir?', 'What are my profit and margin?', 'Wie hoch sind Gewinn und Marge?'), fig: has(k.margin_pct) ? t3('Marj ', 'Margin ', 'Marge ') + OD.pct(k.margin_pct) : '', hot: has(k.net_profit) && Number(k.net_profit) < 0 },
      { fam: 'marketing', q: t3('Reklam harcamam kendini çıkarıyor mu?', 'Is my ad spend paying for itself?', 'Rechnet sich meine Werbung?'), fig: channels ? channels + ' ' + t3('kanal çalışıyor', 'channels running', 'aktive Kanäle') : '' },
      { fam: 'products', q: t3('%20 indirim başabaş adetimi nasıl etkiler?', 'Can I run a 20% discount safely?', 'Kann ich sicher 20% Rabatt geben?'), fig: '' },
      { fam: 'tax', q: t3('Vergi için yeterince para ayırdım mı?', 'Have I set enough aside for tax?', 'Habe ich genug für Steuern zurückgelegt?'), fig: has(k.cash_reserve) ? fmtMoney(k.cash_reserve, k.tax_currency) + ' ' + t3('ayrıldı', 'set aside', 'zurückgelegt') : '' },
      { fam: 'customers', q: t3('Müşterilerim neden geri dönmüyor?', 'Why are customers not coming back?', 'Warum kommen Kunden nicht zurück?'), fig: '' },
    ].sort(function (x, y) { var f = FOCUS_FAMS[myOps().focus] || [], v = function (q) { return (q.hot ? 2 : 0) + (f.indexOf(q.fam) >= 0 ? 1 : 0); }; return v(y) - v(x); });
  }

  function renderAnswer(b, m) {
    var ev = m.evidence, gr = m.grounding || {}, recs = m.recommended_actions || [];
    var badge = gr.advisor_badge || gr.fallback_label || (b.is_demo ? t3('Örnek mağaza', 'Sample store', 'Beispiel-Shop') : t3('Senin verilerinle', 'From your data', 'Aus Ihren Daten'));
    var addBtn = function (ra, primary) {
      return '<button type="button" class="exp2-btn exp2-btn-sm' + (primary ? ' exp2-btn-primary' : '') + '" data-create-action-title="' + esc(ra.title) + '" data-create-action-cat="' + esc(ra.category) + '" data-create-action-sug="' + esc(ra.suggested_action) + '" data-create-action-page="' + esc(ra.target_page || '') + '"' + (primary && ev ? ' data-create-action-what="' + esc(humanText(m.headline)) + '" data-create-action-why="' + esc(humanText(ev.effect)) + '"' : '') + '>' + OD.icon('plus') + esc(t3('Aksiyona ekle', 'Add to actions', 'Als Aktion')) + '</button>';
    };
    var openBtn = function (ra) {
      return LEGACY_TO_EXP2[ra.target_page] ? '<button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-nav="' + esc(ra.target_page) + '">' + esc(t3('Ayrıntıyı aç', 'Open the details', 'Details öffnen')) + OD.icon('chevron') + '</button>' : '';
    };
    var when = ev ? [ev.period_days ? t3('Son ' + ev.period_days + ' gün', 'Last ' + ev.period_days + ' days', 'Letzte ' + ev.period_days + ' Tage') : '', shortDate(ev.as_of) ? t3(shortDate(ev.as_of) + ' verisi', 'data from ' + shortDate(ev.as_of), 'Stand ' + shortDate(ev.as_of)) : ''].filter(Boolean).join(', ') : '';
    var metrics = (m.inline_metrics || []).filter(function (im) { return im.source !== 'missing' && im.value; });
    return '<article class="exp2-card od-answer">' +
      '<header><h2>' + esc(humanText(m.headline)) + '</h2><p>' + esc(humanText(m.summary)) + '</p></header>' +
      (ev && ev.chart && ev.chart.rows.length ? answerChart(ev.chart) : '') +
      (ev && ev.effect ? '<div class="od-answer-effect"><h3>' + esc(t3('İşletmene etkisi', 'What it means for you', 'Was das für Sie heißt')) + '</h3><p>' + esc(humanText(ev.effect)) + '</p></div>' : '') +
      (recs.length ? '<div class="exp2-card-soft-gold od-answer-next"><h3>' + esc(t3('Sıradaki adım', 'Next step', 'Nächster Schritt')) + '</h3>' + recs.map(function (ra, i) {
        return '<div' + (i ? ' class="also"' : '') + '><p><b>' + esc(humanText(ra.title)) + '</b><span>' + esc(humanText(ra.suggested_action)) + '</span></p><div class="exp2-step-actions">' + addBtn(ra, i === 0) + openBtn(ra) + '</div></div>';
      }).join('') + '</div>' : '') +
      '<details class="od-answer-how"><summary>' + esc(t3('Bunu nereden biliyorum?', 'How I know', 'Woher ich das weiß')) + '<span>' + esc([badge, when].filter(Boolean).join(', ')) + '</span></summary>' +
        (metrics.length ? '<dl class="od-facts">' + metrics.map(function (im) { return '<div><dt>' + esc(im.label) + '</dt><dd>' + esc(humanText(im.value)) + '</dd></div>'; }).join('') + '</dl>' : '') +
        ((m.findings || []).length ? '<ul>' + m.findings.map(function (f) { return '<li>' + esc(humanText(f)) + '</li>'; }).join('') + '</ul>' : '') +
        ((m.sources || []).length ? '<p class="od-answer-src">' + esc(t3('Baktığım veriler', 'Data I checked', 'Geprüfte Daten')) + '</p><div class="exp2-chip-row">' + m.sources.map(function (s) { return '<span class="exp2-pill">' + esc(s.name) + ', ' + esc(s.status) + '</span>'; }).join('') + '</div>' : '') +
      '</details>' +
      ((m.follow_ups || []).length ? '<div class="exp2-chip-row od-answer-more">' + m.follow_ups.map(function (f) { return '<button type="button" class="exp2-prompt-chip" data-ask-q="' + esc(f) + '">' + esc(f) + '</button>'; }).join('') + '</div>' : '') +
    '</article>';
  }

  function renderAskOps(b) {
    var convs = b.conversations || [];
    var active = (STATE.activeConvId === '__NEW__') ? null : (convs.find(function (c) { return c.id === STATE.activeConvId; }) || convs[0] || null);
    if (active && !STATE.activeConvId) STATE.activeConvId = active.id;
    var started = Boolean(active && active.messages && active.messages.length);
    var name = (b.user && b.user.name) || '', noOwn = shut('ask');
    var hour = new Date().getHours();
    var hello = hour < 11 ? t3('Günaydın', 'Good morning', 'Guten Morgen') : (hour < 18 ? t3('Merhaba', 'Hello', 'Hallo') : t3('İyi akşamlar', 'Good evening', 'Guten Abend'));

    var body = STATE.asking
      ? '<div class="exp2-card od-asking" role="status">' + (STATE.askingText ? '<p class="od-asked">' + esc(STATE.askingText) + '</p>' : '') + '<p>' + esc(t3('Rakamlarına bakıyorum…', 'Looking at your figures…', 'Ich sehe mir Ihre Zahlen an…')) + '</p><div class="exp2-skeleton" style="width:60%"></div><div class="exp2-skeleton" style="width:90%"></div></div>'
      : (started ? active.messages.map(function (m) {
          return m.role === 'user' ? '<p class="od-asked">' + esc(m.text) + '</p>' : renderAnswer(b, m);
        }).join('')
      : (noOwn ? '<section class="exp2-card od-door-ask"><h2>' + esc(window.OPS_DOORS.tool('ask')[0]) + '</h2><p>' + esc(window.OPS_DOORS.tool('ask')[1] + ' ' + window.OPS_DOORS.opensWith(shut('ask'))) + '</p><div class="od-btns"><button type="button" class="exp2-btn exp2-btn-secondary" data-door-plans>' + esc(t3('Paketleri gör', 'See the plans', 'Tarife ansehen')) + '</button></div></section>' : '') + '<div class="od-asks">' + (noOwn ? [t3('Katkı kârı nedir, nasıl hesaplanır?', 'What is contribution profit and how is it worked out?', 'Was ist der Deckungsbeitrag?'), t3('İndirim yapmadan önce neye bakmalıyım?', 'What should I check before a discount?', 'Was prüfe ich vor einem Rabatt?'), t3('OPS hangi verilerimi okuyor?', 'Which of my data does OPS read?', 'Welche meiner Daten liest OPS?')].map(function (q) { return { fam: 'finance', q: q }; }) : askSuggestions()).map(function (x) {
          return '<button type="button" data-fam="' + x.fam + '" data-ask-q="' + esc(x.q) + '"><span class="od-badge">' + OD.icon(famIcon(x.fam)) + '</span><span class="od-ask-q">' + esc(x.q) + '</span>' + (x.fig ? '<em' + (x.hot ? ' class="hot"' : '') + '>' + esc(x.fig) + '</em>' : '') + '</button>';
        }).join('') + '</div>');

    return pageHead('ask', 'finance', started ? t3('OPS’a sor', 'Ask OPS', 'OPS fragen') : (name ? hello + ', ' + name + '.' : hello + '.'),
        started ? t3('Kendi cümlelerinle sor, rakamlarınla yanıtlasın.', 'Ask in your own words and get an answer from your figures.', 'Fragen Sie in eigenen Worten, die Antwort kommt aus Ihren Zahlen.')
          : noOwn ? t3('OPS Asistanı, OPS ve e-ticaret hakkındaki genel sorularını yanıtlar.', 'The OPS Assistant answers general questions about OPS and e-commerce.', 'Der OPS-Assistent beantwortet allgemeine Fragen zu OPS und E-Commerce.')
          : t3('Bugün neyi merak ediyorsun? OPS önce verine bakar. Bilmediği bir rakamı uydurmaz, eksik olduğunu söyler.', 'What would you like to know today? OPS checks your data first. It never guesses a missing figure, it tells you it is missing.', 'Was möchten Sie heute wissen? OPS prüft zuerst Ihre Daten. Fehlt eine Zahl, sagt OPS das.')) +
      '<div class="exp2-ask-layout">' +
        '<div class="exp2-conv-sidebar">' +
          '<div class="exp2-row" style="margin-bottom:10px"><strong>' + esc(t3('Sohbetler', 'Conversations', 'Gespräche')) + '</strong><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-new-chat">' + OD.icon('plus') + esc(t3('Yeni', 'New', 'Neu')) + '</button></div>' +
          (convs.length ? '<div class="od-conv-list">' + convs.map(function (c) {
            return '<button type="button" class="exp2-conv-item' + (active && active.id === c.id ? ' active' : '') + '" data-conv-id="' + esc(c.id) + '"><b>' + esc(c.title) + '</b><small>' + esc(shortDate(c.updated_at)) + '</small></button>';
          }).join('') + '</div>' : '<p class="od-foot-note">' + esc(t3('Sorduğun sorular burada saklanır.', 'Your questions are kept here.', 'Ihre Fragen werden hier gespeichert.')) + '</p>') +
        '</div>' +
        '<div class="od-ask-main">' + body +
          '<div class="exp2-ask-box">' + OD.icon('ask') +
            '<input id="exp2-chat-input" type="text" aria-label="' + esc(t3('Sorun', 'Your question', 'Ihre Frage')) + '" placeholder="' + esc(t3('İşletmen hakkında bir şey sor', 'Ask anything about your business', 'Fragen Sie etwas über Ihr Geschäft')) + '" />' +
            '<button type="button" class="exp2-btn exp2-btn-primary" id="exp2-chat-send">' + esc(t3('Sor', 'Ask', 'Fragen')) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // ── UX-204 & UX-205: ACTION CENTER & ACTION DETAIL ──
  function actionStatusLabel(st) {
    var m = {
      all: ['Tümü', 'All', 'Alle'],
      New: ['Yeni', 'New', 'Neu'],
      Reviewing: ['İnceleniyor', 'Reviewing', 'Prüfung'],
      Accepted: ['Planlandı', 'Accepted', 'Akzeptiert'],
      'In Progress': ['Devam Ediyor', 'In Progress', 'In Arbeit'],
      Completed: ['Tamamlandı', 'Completed', 'Erledigt'],
      Measuring: ['Ölçümde', 'Measuring', 'In Messung'],
      Verified: ['Doğrulandı', 'Verified', 'Verifiziert'],
      Snoozed: ['Ertelendi', 'Snoozed', 'Verschoben'],
      Dismissed: ['Reddedildi', 'Dismissed', 'Verworfen'],
    };
    var row = m[st];
    return row ? t3(row[0], row[1], row[2]) : st;
  }
  function renderActions(b) {
    var actions = b.actions || [];
    var stageOf = { New: 0, Reviewing: 0, Accepted: 0, 'In Progress': 1, Completed: 2, Measuring: 2, Verified: 3 };
    var filtered = actions.filter(function (a) {
      // The four stages gather every status that belongs to them, so a stage shows exactly what it counts.
      var f = STATE.actionFilterStatus, okS = f === 'all' ? true : (stageOf[f] !== undefined ? stageOf[a.status] === stageOf[f] : a.status === f);
      var okC = STATE.actionFilterCategory === 'all' || a.category === STATE.actionFilterCategory;
      return okS && okC;
    });
    var selected = actions.find(function (a) { return a.id === STATE.selectedActionId; }) || filtered[0] || null;
    var statuses = ['New', 'Reviewing', 'Accepted', 'In Progress', 'Completed', 'Measuring', 'Verified', 'Snoozed', 'Dismissed'];

    // Where every decision stands, from suggestion to measured result. Counts are exact.
    var stages = [
      [t3('Karar bekliyor', 'To decide', 'Offen'), 'New'], [t3('Yapılıyor', 'In progress', 'In Arbeit'), 'In Progress'],
      [t3('Ölçülecek', 'To measure', 'Zu messen'), 'Completed'], [t3('Kontrol edildi', 'Checked', 'Geprüft'), 'Verified'],
    ].map(function (x, i) { return { label: x[0], st: x[1], n: actions.filter(function (a) { return stageOf[a.status] === i; }).length }; });
    var track = function (st) {
      var at = stageOf[st];
      return at === undefined ? '' : '<ol class="od-track" aria-label="' + esc(actionStatusLabel(st)) + '">' + stages.map(function (x, i) { return '<li class="' + (i < at ? 'done' : (i === at ? 'now' : '')) + '">' + esc(x.label) + '</li>'; }).join('') + '</ol>';
    };
    // The server's scores in words and dots; the formula stays in the background.
    var level = function (label, v) {
      var n = OD.num(v);
      if (n === null) return '';
      var on = n >= 80 ? 3 : (n >= 60 ? 2 : 1), word = [t3('düşük', 'low', 'niedrig'), t3('orta', 'medium', 'mittel'), t3('yüksek', 'high', 'hoch')][on - 1];
      return '<div><dt>' + esc(label) + '</dt><dd><i class="l' + on + '" aria-hidden="true"></i>' + esc(word) + '</dd></div>';
    };
    var levels = function (a) {
      return '<dl class="od-levels">' + level(t3('Etki', 'Impact', 'Wirkung'), a.impact_score) + level(t3('Aciliyet', 'Urgency', 'Dringlichkeit'), a.urgency_score) + level(t3('Güven', 'Confidence', 'Sicherheit'), a.confidence_score) + '</dl>';
    };
    var impactOf = function (a) { return /^(Measured after verification|Veri doğrulandıktan sonra|Measured after|Wird nach)/.test(a.estimated_impact || '') ? '' : (a.estimated_impact || ''); };
    var waiting = { New: 1, Reviewing: 1, Accepted: 1 };
    var open = filtered.filter(function (a) { return waiting[a.status] || a.status === 'In Progress'; });
    var top = STATE.actionFilterStatus === 'all' ? open.slice(0, 3) : [];
    var rest = filtered.filter(function (a) { return top.indexOf(a) < 0; });
    if (!actions.some(function (a) { return a.id === STATE.selectedActionId; })) selected = top[0] || filtered[0] || null;
    var quick = function (st, icon, label, cls, snooze) {
      return '<button type="button" class="exp2-btn ' + cls + '" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="' + st + '"' + (snooze ? ' data-quick-act-until="' + snooze + '"' : '') + '>' + (icon ? OD.icon(icon) : '') + esc(label) + '</button>';
    };
    var inDays = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

    var detail = '<p class="od-empty">' + esc(t3('Ayrıntısını görmek için bir öneri seç.', 'Choose a suggestion to see its details.', 'Wählen Sie einen Vorschlag für Details.')) + '</p>';
    if (selected) {
      var st = selected.status, cat = OD.category(selected.category), under = st === 'In Progress' || st === 'Completed' || st === 'Measuring';
      var why = selected.evidence_text || '', what = selected.description || '', step = selected.suggested_action || '';
      var block = function (title, text) { return text ? '<div><h4>' + esc(title) + '</h4><p>' + esc(humanText(text)) + '</p></div>' : ''; };
      var verify = '<button type="button" class="exp2-btn' + (st === 'Completed' || st === 'Measuring' ? ' exp2-btn-primary' : '') + ' exp2-btn-sm" id="exp2-act-verify-btn" data-aid="' + esc(selected.id) + '">' + OD.icon('check') + esc(t3('Sonucu ölç ve doğrula', 'Measure and verify', 'Messen und verifizieren')) + '</button>';
      detail =
        '<div class="od-act-title" data-fam="' + cat.family + '"><span class="od-badge">' + OD.icon(famIcon(cat.family)) + '</span><h3>' + esc(humanText(selected.title)) + '</h3></div>' + track(st) +
        (selected.verified_measurement ? '<div class="exp2-measured"><b>' + esc(measuredAct(selected) ? t3('OPS ölçtü', 'Measured by OPS', 'Von OPS gemessen') : t3('Etkisi ölçülmedi', 'Effect not measured', 'Wirkung nicht gemessen')) + '</b> ' + esc(selected.verified_measurement) + '</div>' : '') +
        '<div class="od-act-story">' +
          block(t3('Ne oluyor?', 'What is happening?', 'Was passiert?'), what) + block(t3('Neden önemli?', 'Why it matters', 'Warum es zählt'), why) + block(t3('Ne yapacaksın?', 'What to do', 'Was zu tun ist'), step) +
          block(t3('Beklenen etki', 'Expected effect', 'Erwartete Wirkung'), impactOf(selected)) +
        '</div>' +
        '<div class="exp2-step-actions od-act-go">' +
          (st === 'In Progress' ? quick('Completed', 'check', t3('Tamamladım', 'I did it', 'Erledigt'), 'exp2-btn-primary') : (waiting[st] || st === 'Snoozed' ? quick('In Progress', 'play', t3('Başla', 'Start', 'Starten'), 'exp2-btn-primary') : (st === 'Dismissed' ? quick('New', '', t3('Yeniden değerlendir', 'Reconsider', 'Erneut prüfen'), '') : ''))) +
          (selected.target_page !== 'insights' && LEGACY_TO_EXP2[selected.target_page] ? '<button type="button" class="exp2-btn" data-nav="' + esc(selected.target_page) + '">' + esc(t3('İlgili ekranı aç', 'Open the screen', 'Bereich öffnen')) + '</button>' : '') +
        '</div>' +
        (waiting[st] || st === 'In Progress' ? '<div class="od-later"><span>' + esc(t3('Daha sonra hatırlat', 'Remind me later', 'Später erinnern')) + '</span>' +
          quick('Snoozed', '', t3('Yarın', 'Tomorrow', 'Morgen'), 'exp2-btn-sm', inDays(1)) + quick('Snoozed', '', t3('Haftaya', 'Next week', 'Nächste Woche'), 'exp2-btn-sm', inDays(7)) + quick('Snoozed', '', t3('Gelecek ay', 'Next month', 'Nächsten Monat'), 'exp2-btn-sm', inDays(30)) +
          (waiting[st] ? quick('Dismissed', '', t3('Bana uygun değil', 'Not for me', 'Passt nicht'), 'exp2-btn-tertiary exp2-btn-sm') : '') + '</div>'
          : (st === 'Snoozed' && selected.snoozed_until ? '<p class="od-foot-note">' + esc(t3(shortDate(selected.snoozed_until) + ' günü yeniden hatırlatılacak.', 'You will be reminded on ' + shortDate(selected.snoozed_until) + '.', 'Erinnerung am ' + shortDate(selected.snoozed_until) + '.')) + '</p>' : '')) +
        '<div class="exp2-evidence-box">' +
          '<label for="exp2-act-outcome">' + esc(under ? t3('Ne gözlemledin?', 'What did you notice?', 'Was haben Sie beobachtet?') : t3('Notun veya itirazın', 'Your note or objection', 'Ihre Notiz oder Ihr Einwand')) + '</label>' +
          '<input id="exp2-act-outcome" class="exp2-input" value="' + esc(selected.actual_outcome || '') + '" placeholder="' + esc(t3('Örnek: Yeni ambalaj kargo maliyetini düşürdü', 'Example: New packaging lowered shipping cost', 'Beispiel: Neue Verpackung senkte Versandkosten')) + '" />' +
          (under ? '<p class="od-foot-note">' + esc(t3('Rakamı sen yazmazsın. OPS, bitirdiğin günün öncesindeki ve sonrasındaki haftaların satışını karşılaştırır.', 'You do not type the figures. OPS compares sales in the weeks before and after the day you finished.', 'Sie tragen keine Zahlen ein. OPS vergleicht den Umsatz der Wochen vor und nach dem Abschluss.') + (measureFrom(selected) ? ' ' + t3(longDate(measureFrom(selected)) + ' gününden itibaren ölçülebilir.', 'It can be measured from ' + longDate(measureFrom(selected)) + '.', 'Messbar ab ' + longDate(measureFrom(selected)) + '.') : '')) + '</p>' : '') +
          '<div class="exp2-step-actions">' + (under ? verify : '') + '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-act-save-btn" data-aid="' + esc(selected.id) + '">' + esc(t3('Notu kaydet', 'Save note', 'Notiz speichern')) + '</button></div>' +
        '</div>' +
        '<details class="od-act-more"><summary>' + esc(t3('Ölçüm kaynağı, durum ve tarih', 'Measurement source, status and date', 'Messquelle, Status und Datum')) + '</summary><div class="exp2-grid-3">' +
          '<label>' + esc(t3('Ölçüm kaynağı', 'Measurement source', 'Messquelle')) + '<select id="exp2-act-source" class="exp2-select">' +
            [['self_reported', t3('Kendi beyanım', 'Self-reported', 'Selbstbericht')], ['live_sync', t3('Mağaza verisi', 'Store data', 'Shop-Daten')], ['ledger_audit', t3('Gelir gider defteri', 'Ledger', 'Kontobuch')]].map(function (opt) {
              return '<option value="' + opt[0] + '"' + ((selected.measurement_source || 'self_reported') === opt[0] ? ' selected' : '') + '>' + esc(opt[1]) + '</option>';
            }).join('') + '</select></label>' +
          '<label>' + esc(t3('Durum', 'Status', 'Status')) + '<select id="exp2-act-status" class="exp2-select">' + statuses.map(function (x) {
            return '<option value="' + x + '"' + (st === x ? ' selected' : '') + '>' + esc(actionStatusLabel(x)) + '</option>';
          }).join('') + '</select></label>' +
          '<label>' + esc(t3('Hatırlatma tarihi', 'Reminder date', 'Erinnerung am')) + '<input id="exp2-act-snooze" type="date" class="exp2-input" value="' + esc((selected.snoozed_until || '').slice(0, 10)) + '" /></label></div>' +
          '<p class="od-foot-note">' + esc(t3('Ölçüm planı: ', 'Measurement plan: ', 'Messplan: ')) + esc(!selected.measurement_plan || /^Compare 14-day/.test(selected.measurement_plan) ? t3('14 gün sonra başlangıçla karşılaştır', 'compare with the start after 14 days', 'nach 14 Tagen mit dem Start vergleichen') : humanText(selected.measurement_plan)) + '. ' +
            esc(t3('Öncelik puanı ', 'Priority score ', 'Prioritätswert ')) + esc(Math.round(Number(selected.priority_score) || 0)) + ' / 100.</p>' +
          (under ? '' : '<div class="exp2-step-actions">' + verify + '</div>') +
        '</details>';
    }

    return pageHead('actions', 'finance', t3('Aksiyon Merkezi', 'Action Center', 'Aktionszentrum'), t3('OPS önerir, sen karar verirsin, sonucu birlikte ölçeriz.', 'OPS suggests, you decide, and we measure the result together.', 'OPS schlägt vor, Sie entscheiden, wir messen gemeinsam.'),
        '<button type="button" class="exp2-btn" id="exp2-add-action-toggle">' + OD.icon('plus') + esc(t3('Kendi aksiyonun', 'Your own action', 'Eigene Aktion')) + '</button>') +
      (STATE.refreshFailedAfterSave ? '<div class="exp2-card-soft-gold exp2-row" style="padding:10px 14px"><span>' + esc(t3('Kaydedildi; liste yenilenemedi.', 'Saved; list could not refresh.', 'Gespeichert; Liste nicht aktualisiert.')) + '</span><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-refresh-only-btn">' + esc(t3('Listeyi yenile', 'Refresh list', 'Aktualisieren')) + '</button></div>' : '') +
      '<div id="exp2-new-action-box" class="exp2-card exp2-card-compact" style="display:' + (STATE.actionDraftOpen ? 'block' : 'none') + '">' +
        '<div class="exp2-grid-3">' +
          '<input id="exp2-na-title" class="exp2-input" value="' + esc(STATE.actionDraft.title || '') + '" placeholder="' + esc(t3('Ne yapacaksın?', 'What will you do?', 'Was werden Sie tun?')) + '" aria-label="' + esc(t3('Aksiyon başlığı', 'Action title', 'Aktionstitel')) + '" />' +
          '<select id="exp2-na-cat" class="exp2-select" aria-label="' + esc(t3('Konu', 'Topic', 'Thema')) + '">' + ['Profit', 'Inventory', 'Revenue', 'Marketing', 'Customers', 'Pricing', 'Risk'].map(function (c) {
            return '<option value="' + c + '"' + ((STATE.actionDraft.category || 'Profit') === c ? ' selected' : '') + '>' + esc(OD.category(c).label) + '</option>';
          }).join('') + '</select>' +
          '<input id="exp2-na-due" class="exp2-input" type="date" value="' + esc(STATE.actionDraft.due_date || '') + '" aria-label="' + esc(t3('Bitiş tarihi', 'Due date', 'Fällig am')) + '" />' +
        '</div>' +
        '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' +
          '<input id="exp2-na-sug" class="exp2-input" style="flex:1;min-width:200px" value="' + esc(STATE.actionDraft.suggested_action || '') + '" placeholder="' + esc(t3('İlk adım ve nasıl ölçeceğin', 'First step and how you will measure it', 'Erster Schritt und Messung')) + '" />' +
          '<button type="button" class="exp2-btn exp2-btn-secondary exp2-btn-sm" id="exp2-na-autofill">' + OD.icon('wand') + esc(t3('Veriden doldur', 'Fill from data', 'Aus Daten füllen')) + '</button>' +
          '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-na-save"' + (STATE.savingAction ? ' disabled' : '') + '>' + esc(STATE.savingAction ? t3('Kaydediliyor…', 'Saving…', 'Speichern…') : t3('Kaydet', 'Save', 'Speichern')) + '</button>' +
        '</div>' +
      '</div>' +

      '<div class="od-acts">' +
        '<div class="od-acts-list">' +
          (top.length ? '<h2>' + esc(t3('Bugün önce bunlar', 'Start with these today', 'Heute zuerst')) + '</h2><ol class="od-top3">' + top.map(function (a) {
            var c = OD.category(a.category), on = selected && selected.id === a.id;
            return '<li><button type="button" data-fam="' + c.family + '" data-select-action="' + esc(a.id) + '" aria-pressed="' + Boolean(on) + '"' + (on ? ' class="on"' : '') + '><span class="od-badge">' + OD.icon(famIcon(c.family)) + '</span><span class="od-grow"><b>' + esc(humanText(a.title)) + '</b>' + (impactOf(a) ? '<small>' + esc(humanText(impactOf(a))) + '</small>' : '') + '</span>' + (a.status === 'In Progress' ? '<span class="exp2-pill info">' + esc(actionStatusLabel(a.status)) + '</span>' : '') + levels(a) + '</button></li>';
          }).join('') + '</ol>' : '') +
          '<div class="od-lane">' + stages.map(function (x) {
            return '<button type="button" class="' + (STATE.actionFilterStatus === x.st ? 'active' : '') + (x.n ? '' : ' zero') + '" data-act-filter-st="' + x.st + '"><b>' + x.n + '</b><span>' + esc(x.label) + '</span></button>';
          }).join('') + '</div>' +
          '<div class="exp2-subtabs od-acts-filter">' + ['all', 'Snoozed', 'Dismissed'].map(function (x) {
            var n = actions.filter(function (a) { return x === 'all' || a.status === x; }).length;
            return '<button type="button" class="exp2-subtab' + (STATE.actionFilterStatus === x ? ' active' : '') + '" data-act-filter-st="' + x + '">' + esc(actionStatusLabel(x)) + ' ' + n + '</button>';
          }).join('') + '</div>' +
          (rest.length ? '<ul class="od-act-rest">' + rest.map(function (a) {
            var c = OD.category(a.category), on = selected && selected.id === a.id;
            return '<li><button type="button" data-fam="' + c.family + '" data-select-action="' + esc(a.id) + '" aria-pressed="' + Boolean(on) + '"' + (on ? ' class="on"' : '') + '><span class="od-badge">' + OD.icon(famIcon(c.family)) + '</span><span class="od-grow"><b>' + esc(humanText(a.title)) + '</b><small>' + esc(c.label) + '</small></span><span class="exp2-pill ' + (a.status === 'Verified' ? 'verified' : (a.status === 'Dismissed' ? 'critical' : (a.status === 'In Progress' || a.status === 'Completed' ? 'info' : ''))) + '">' + esc(actionStatusLabel(a.status)) + '</span></button></li>';
          }).join('') + '</ul>' : (top.length ? '' : '<p class="od-empty">' + esc(STATE.actionFilterStatus === 'all' ? t3('Bekleyen aksiyon yok. Yeni bir bulgu çıktığında burada görürsün.', 'No open actions. New findings will show up here.', 'Keine offenen Aktionen. Neue Befunde erscheinen hier.') : t3('Bu durumda aksiyon yok.', 'No actions at this stage.', 'Keine Aktionen in diesem Status.')) + '</p>')) +
        '</div>' +
        '<section class="exp2-card od-act-detail" id="exp2-act-detail" aria-label="' + esc(t3('Aksiyon ayrıntısı', 'Action details', 'Aktionsdetails')) + '">' + detail + '</section>' +
      '</div>';
  }

  // ── UX-206 & UX-207: MY PROGRESS (OPS MOMENTUM + GROWTH TIMELINE) ──
  // An action counts as measured only when sales around the day it was done were compared; growing period totals are no effect.
  function measuredAct(a) { return a.status === 'Verified' && Boolean(a.measurement && a.measurement.effect); }
  // From which day an unmeasured action can be measured: seven whole days after it was done. Empty once that day has come.
  function measureFrom(a) {
    var done = (Array.isArray(a.related_metrics) ? a.related_metrics : []).filter(function (m) { return m && m.key === 'done'; })[0], iso = done && localDay(done.at);
    if (!iso || a.status === 'Verified') return '';
    var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + 8);
    var ready = jrnFmtIso(d);
    return ready > jrnFmtIso(new Date()) ? ready : '';
  }

  // The week as a path: finished steps behind you, one step in front of you, the flag at the end.
  function weekPath(mom) {
    var goals = (mom.goals || []).slice().sort(function (x, y) { return (y.status === 'completed') - (x.status === 'completed'); });
    var past = mom.earlier_goals || [], left = goals.filter(function (g) { return g.status !== 'completed'; }), all = goals.length > 0 && !left.length;
    var title = !goals.length ? t3('Bu haftanın ilk adımını seç', 'Choose this week’s first step', 'Wählen Sie den ersten Schritt der Woche')
      : all ? t3('Bu haftanın bütün adımları tamam', 'Every step of this week is done', 'Alle Schritte dieser Woche sind erledigt')
      : t3('Bu hafta ' + left.length + ' adımın kaldı', left.length + (left.length === 1 ? ' step' : ' steps') + ' left this week', left.length === 1 ? 'Noch 1 Schritt diese Woche' : 'Noch ' + left.length + ' Schritte diese Woche');
    var note = all ? t3('Eline sağlık. Yeni bir adım eklersen yol uzar.', 'Well done. Add another step to extend the path.', 'Gut gemacht. Ein weiterer Schritt verlängert den Weg.')
      : goals.length ? t3(goals.length + ' adımın ' + (goals.length - left.length) + ' tanesi bitti.', (goals.length - left.length) + ' of ' + goals.length + ' done.', (goals.length - left.length) + ' von ' + goals.length + ' erledigt.') : t3('Küçük ve bitirilebilir bir şey yaz.', 'Write something small that you can finish.', 'Etwas Kleines, das Sie abschließen können.');
    return '<section class="exp2-card od-week' + (all ? ' all' : '') + '" data-fam="future">' +
      '<div class="od-week-head"><div class="od-grow"><h2>' + esc(title) + '</h2><p>' + esc(note) + '</p></div>' +
        '<div class="od-week-add"><input id="exp2-new-goal-input" class="exp2-input" aria-label="' + esc(t3('Yeni adım', 'New step', 'Neuer Schritt')) + '" placeholder="' + esc(t3('Kendi adımını yaz', 'Write your own step', 'Eigener Schritt')) + '" />' +
        '<button type="button" class="exp2-btn" id="exp2-add-goal-btn">' + OD.icon('plus') + esc(t3('Ekle', 'Add', 'Hinzufügen')) + '</button></div></div>' +
      (goals.length ? '<ol class="od-path' + (goals.length > 4 ? ' long' : '') + '">' + goals.map(function (g) {
        var done = g.status === 'completed', next = g === left[0], proven = g.evidence_type === 'observed' || g.evidence_type === 'system_verified';
        return '<li class="' + (done ? 'done' : next ? 'next' : '') + '"><span class="od-step">' + (done ? OD.icon('check') : '') + '</span><div>' +
          '<b>' + esc(humanText(String(g.title || '').replace(/\s*\(COGS\)/, ''))) + '</b>' +
          '<small>' + esc(done ? (proven ? t3('Verinden doğrulandı', 'Confirmed by your data', 'Durch Ihre Daten bestätigt') : t3('Sen işaretledin', 'Marked by you', 'Von Ihnen markiert')) : next ? t3('Sıradaki adım', 'Your next step', 'Ihr nächster Schritt') : t3('Sonra', 'Later', 'Später')) + '</small>' +
          '<button type="button" class="exp2-btn exp2-btn-sm' + (next ? ' exp2-btn-primary' : '') + '" data-toggle-goal="' + esc(g.id) + '" data-next-st="' + (done ? 'active' : 'completed') + '">' + esc(done ? t3('Geri al', 'Undo', 'Zurücknehmen') : t3('Tamamladım', 'I did this', 'Erledigt')) + '</button>' +
        '</div></li>';
      }).join('') + '<li class="od-finish"><span class="od-step">' + OD.icon('flag') + '</span><div><b>' + esc(t3('Hafta tamam', 'Week complete', 'Woche geschafft')) + '</b></div></li></ol>' : '') +
      (past.length ? '<details class="od-act-more" id="exp2-earlier-steps"><summary>' + esc(t3('Önceki haftalarda bitirdiklerin: ' + past.length, 'Finished in earlier weeks: ' + past.length, 'In früheren Wochen erledigt: ' + past.length)) + '</summary><ul class="od-goals">' + past.map(function (g) {
        return '<li class="done"><i>' + OD.icon('check') + '</i><span>' + esc(humanText(String(g.title || '').replace(/\s*\(COGS\)/, ''))) + ' <small>' + esc(longDate(localDay(g.updated_at))) + '</small></span><button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-toggle-goal="' + esc(g.id) + '" data-next-st="active">' + esc(t3('Geri al', 'Undo', 'Zurücknehmen')) + '</button></li>';
      }).join('') + '</ul></details>' : '') +
    '</section>';
  }

  // What the work brought. Measured results and finished-but-unmeasured work never share a list.
  function impactBoard(b) {
    var acts = b.actions || [], ver = acts.filter(measuredAct), wait = acts.filter(function (a) { return a.status === 'Completed' || a.status === 'Measuring' || (a.status === 'Verified' && !measuredAct(a)); });
    var list = function (rows, line, empty) {
      return rows.length ? '<ul>' + rows.slice(0, 4).map(function (a) {
        return '<li><button type="button" data-open-action="' + esc(a.id) + '"><span class="od-grow"><b>' + esc(humanText(a.title)) + '</b><small>' + esc(humanText(line(a))) + '</small></span>' + OD.icon('chevron') + '</button></li>';
      }).join('') + '</ul>' : '<p>' + esc(empty) + '</p>';
    };
    var open = acts.filter(function (a) { return a.status === 'New' || a.status === 'Planned' || a.status === 'In Progress'; })[0];
    return '<section class="od-impact"><div class="od-impact-col proven"><h2><em>' + ver.length + '</em>' + esc(t3('Ölçülen sonuç', 'Measured results', 'Gemessene Ergebnisse')) + '</h2>' +
        list(ver, function (a) {
          var m = a.measurement, pct = OD.pct(Math.abs(OD.num(m.effect.change_pct)));
          return m.result === 'improved' ? t3('Satış ' + pct + ' arttı', 'Sales went up ' + pct, 'Umsatz stieg um ' + pct) : m.result === 'declined' ? t3('Satış ' + pct + ' azaldı', 'Sales went down ' + pct, 'Umsatz sank um ' + pct) : t3('Belirgin bir değişim yok', 'No clear change', 'Keine klare Veränderung');
        }, t3('Henüz ölçülen bir sonuç yok. Bir aksiyonu bitirip sonucunu ölçtüğünde burada görünür.', 'No measured result yet. It appears here once you finish an action and measure it.', 'Noch kein gemessenes Ergebnis. Es erscheint, sobald Sie eine Aktion abschließen und messen.')) + '</div>' +
      '<div class="od-impact-col"><h2><em>' + wait.length + '</em>' + esc(t3('Bitti, ölçülmeyi bekliyor', 'Done, waiting to be measured', 'Erledigt, Messung offen')) + '</h2>' +
        list(wait, function (a) { var day = measureFrom(a); return a.status === 'Verified' ? t3('Etkisi ölçülmedi', 'Effect not measured', 'Wirkung nicht gemessen') : day ? t3(longDate(day) + ' gününden itibaren ölçülebilir', 'Can be measured from ' + longDate(day), 'Messbar ab ' + longDate(day)) : t3('Etkisi henüz bilinmiyor', 'Effect not known yet', 'Wirkung noch unbekannt'); }, t3('Bekleyen iş yok. OPS ölçülmemiş bir etkiyi kazanç olarak yazmaz.', 'Nothing waiting. OPS never writes an unmeasured effect as a gain.', 'Nichts offen. OPS schreibt keine ungemessene Wirkung als Gewinn.')) + '</div>' +
      '<div class="od-impact-col next"><h2>' + esc(t3('Senin için önerilen', 'Suggested for you', 'Für Sie empfohlen')) + '</h2><ul>' +
        (open ? '<li><button type="button" data-open-action="' + esc(open.id) + '"><span class="od-badge" data-fam="' + OD.category(open.category).family + '">' + OD.icon(famIcon(OD.category(open.category).family)) + '</span><span class="od-grow"><b>' + esc(humanText(open.title)) + '</b><small>' + esc(t3('En öncelikli açık aksiyonun', 'Your top open action', 'Ihre wichtigste offene Aktion')) + '</small></span>' + OD.icon('chevron') + '</button></li>' : '') +
        '<li><button type="button" data-nav="community"><span class="od-badge" data-fam="customers">' + OD.icon('gift') + '</span><span class="od-grow"><b>' + esc(t3('Ek analiz hakkı kazan', 'Earn extra analyses', 'Zusätzliche Analysen verdienen')) + '</b><small>' + esc(t3('OPS Circle görevlerine katıl', 'Join a mission in OPS Circle', 'Bei einer Mission im OPS Circle mitmachen')) + '</small></span>' + OD.icon('chevron') + '</button></li></ul></div></section>';
  }

  function renderProgress(b) {
    var mom = b.momentum || {}, k = b.kpis || {}, tab = STATE.progressTab || 'momentum';
    var has = function (v) { return v !== null && v !== undefined; };
    var subnav = '<div class="exp2-subtabs">' + [['momentum', t3('Bu hafta', 'This week', 'Diese Woche')], ['timeline', t3('Büyüme hikâyen', 'Your growth story', 'Ihre Wachstumsgeschichte')]].map(function (x) {
      return '<button type="button" class="exp2-subtab' + (tab === x[0] ? ' active' : '') + '" data-prog-tab="' + x[0] + '">' + esc(x[1]) + '</button>';
    }).join('') + '</div>';

    if (tab === 'timeline') {
      var tl = (b.timeline || []).slice().sort(function (x, y) { return String(y.event_date || '').localeCompare(String(x.event_date || '')); });
      var today = [has(k.revenue) ? fmtMoney(k.revenue) + ' ' + t3('gelir', 'revenue', 'Umsatz') : '', has(k.net_profit) ? fmtMoney(k.net_profit) + ' ' + profitWord(k) : ''].filter(Boolean);
      return pageHead('progress', 'future', t3('Büyüme hikâyen', 'Your growth story', 'Ihre Wachstumsgeschichte'), t3('Başladığın günden bugüne kararların ve dönüm noktaların.', 'Your decisions and milestones, from day one to today.', 'Ihre Entscheidungen und Meilensteine vom ersten Tag bis heute.'),
          '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-export-tl-btn">' + esc(t3('Kayıtlarımı indir', 'Download my records', 'Einträge herunterladen')) + '</button>') + subnav +
        '<div class="od-story"><ol class="od-trail">' +
          '<li class="now"><time>' + esc(t3('Bugün', 'Today', 'Heute')) + '</time><div><b>' + esc(today.length ? today.join(', ') : t3('Mağaza verisi gelince bugünkü durumun burada yazar', 'Your position today appears once store data arrives', 'Ihr Stand erscheint, sobald Shop-Daten vorliegen')) + '</b>' + (today.length ? '<p>' + esc(t3('Eşitlenen dönemin toplamı', 'Total of the synced period', 'Summe des synchronisierten Zeitraums')) + '</p>' : '') + '</div></li>' +
          tl.map(function (ev) {
            var start = ev.id === 'tl-baseline-init', st = String(ev.verification_status || '').toLowerCase();
            var word = { verified: t3('Doğrulandı', 'Verified', 'Verifiziert'), observed: t3('Verinde görüldü', 'Seen in your data', 'In Ihren Daten gesehen'), self_reported: t3('Senin notun', 'Your note', 'Ihre Notiz') }[st] || '';
            return '<li class="' + (start ? 'start' : esc(st)) + '"><time datetime="' + esc(String(ev.event_date || '').slice(0, 10)) + '">' + esc(longDate(ev.event_date)) + '</time><div>' +
              '<b>' + esc(start ? t3('OPS ile başladın', 'You started with OPS', 'Ihr Start mit OPS') : humanText(ev.title)) + '</b>' +
              (ev.metric_before || ev.metric_after ? '<p class="od-change"><span>' + esc(ev.metric_before || t3('Bilinmiyor', 'Unknown', 'Unbekannt')) + '</span>' + OD.icon('chevron') + '<strong>' + esc(ev.metric_after || t3('Bilinmiyor', 'Unknown', 'Unbekannt')) + '</strong></p>' : '') +
              '<p>' + esc(start ? t3('Sonraki gelişmeler bu günle karşılaştırılır.', 'Later progress is compared with this day.', 'Spätere Fortschritte werden mit diesem Tag verglichen.') : [humanText(ev.summary || ''), word].filter(Boolean).join('. ')) + '</p>' +
              (start ? '' : '<button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-del-tl="' + esc(ev.id) + '">' + esc(t3('Sil', 'Delete', 'Löschen')) + '</button>') + '</div></li>';
          }).join('') + '</ol>' +
          '<section class="exp2-card od-story-add"><h2>' + esc(t3('Bir dönüm noktası ekle', 'Add a milestone', 'Meilenstein hinzufügen')) + '</h2><p>' + esc(t3('Önce ve sonra değerlerini yazarsan değişimi yan yana görürsün.', 'Fill in before and after to see the change side by side.', 'Mit Vorher und Nachher sehen Sie die Veränderung nebeneinander.')) + '</p>' +
            '<label>' + esc(t3('Ne oldu?', 'What happened?', 'Was ist passiert?')) + '<input id="exp2-tl-title" class="exp2-input" placeholder="' + esc(t3('Kargo sözleşmesi yenilendi', 'Renegotiated shipping rates', 'Versandvertrag erneuert')) + '" /></label>' +
            '<div class="od-two"><label>' + esc(t3('Önce', 'Before', 'Vorher')) + '<input id="exp2-tl-before" class="exp2-input" /></label><label>' + esc(t3('Sonra', 'After', 'Nachher')) + '<input id="exp2-tl-after" class="exp2-input" /></label></div>' +
            '<button type="button" class="exp2-btn exp2-btn-primary" id="exp2-tl-add-btn">' + esc(t3('Hikâyeme ekle', 'Add to my story', 'Zur Geschichte hinzufügen')) + '</button></section></div>';
    }

    // Months: pick one to read its figures. Without a pick, the strongest full month speaks.
    var series = (Array.isArray(b.monthly_series) ? b.monthly_series : []).slice(-12), change = periodChange(k), monthsHtml = '';
    var full = series.filter(function (r) { return !r.partial && OD.num(r.revenue) > 0; });
    var best = full.slice().sort(function (x, y) { return y.revenue - x.revenue; })[0] || null, picked = series.filter(function (r) { return r.month === STATE.progressMonth; })[0] || best;
    var bars = OD.months(series, fmtMoney, picked && picked.month);
    if (bars) {
      var line = picked ? t3('Gelir ', 'Revenue ', 'Umsatz ') + fmtMoney(picked.revenue) + (has(picked.net_profit) ? ', ' + profitWord(k) + ' ' + fmtMoney(picked.net_profit) : t3(', kârı bilinmiyor', ', profit unknown', ', Gewinn unbekannt')) + '. ' + (picked.partial ? t3('Ay henüz bitmedi.', 'The month is not over yet.', 'Der Monat läuft noch.') : picked === best && full.length > 1 ? t3('Gelirde en güçlü ayın.', 'Your strongest month by revenue.', 'Ihr umsatzstärkster Monat.') : '') : '';
      monthsHtml = '<section class="exp2-card od-months"><div class="od-section-head"><div class="od-grow"><h2>' + esc(t3('Ay ay ilerlemen', 'Your progress month by month', 'Ihr Fortschritt Monat für Monat')) + '</h2><p>' + esc(series.some(function (r) { return has(r.net_profit); }) ? t3('Koyu kısım satıştan kalan kâr. Bir aya dokun.', 'The dark part is the profit kept from sales. Tap a month.', 'Der dunkle Teil ist der Gewinn. Monat antippen.') : t3('Bir aya dokun, rakamını gör.', 'Tap a month to see its figures.', 'Monat antippen, um die Zahlen zu sehen.')) + '</p></div>' + sourceBadge(b.is_demo ? 'demo' : (b.connected ? 'live' : 'manual')) + '</div>' +
        '<div class="exp2-progress-bars">' + bars + '</div>' + (picked ? '<p class="od-month-read" aria-live="polite"><b>' + esc(monthTitle(picked.month)) + '</b> ' + esc(line) + '</p>' : '') + '</section>';
    }
    return pageHead('progress', 'future', t3('Gelişimim', 'My progress', 'Mein Fortschritt'), t3('Bu hafta ne yaptın, ne değişti, hangisi ölçüldü.', 'What you did this week, what changed and what was measured.', 'Was Sie taten, was sich änderte, was gemessen wurde.')) + subnav +
      weekPath(mom) + impactBoard(b) +
      '<section class="od-since"><h2>' + esc(t3('Önceki döneme göre', 'Compared with last period', 'Zum Vorzeitraum')) + '</h2><p><b>' + esc(change.title) + '</b> ' + esc(change.detail) + '</p></section>' + monthsHtml;
  }

  function dateWords(iso, opts) {
    var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(iso || ''));
    if (!m) return '';
    return new Date(+m[1], +m[2] - 1, +(m[3] || 1)).toLocaleDateString(lang() === 'en' ? 'en-GB' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), opts);
  }
  function longDate(iso) { return dateWords(iso, { day: 'numeric', month: 'long', year: 'numeric' }); }
  function monthTitle(ym) { return dateWords(ym, { month: 'long', year: 'numeric' }); }
  // The calendar day of a stored moment, in the reader's own time zone.
  function localDay(v) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return v;
    var d = v ? new Date(v) : null;
    return d && isFinite(d) ? jrnFmtIso(d) : '';
  }

  // Business Memory: 3-question Living Memory UX; zero technical tokens on merchant UI.
  function memoryLabel(kind, value) {
    var labels = {
      all: ['Tüm bilgiler','All records','Alle Einträge'],
      business_profile: ['İşletme Profili','Business profile','Unternehmensprofil'],
      business_goals: ['Hedeflerin','Your goals','Deine Ziele'],
      communication_preferences: ['İletişim Tercihlerin','Communication preferences','Präferenzen'],
      operational_constraints: ['Operasyonel Kuralların','Operating rules','Betriebsregeln'],
      supplier_lead_times: ['Tedarik Süreleri','Supplier lead times','Lieferzeiten'],
      financial_targets: ['Finansal Hedeflerin','Financial goals','Finanzziele'],
      campaign_history: ['Kampanya Geçmişi','Campaign history','Kampagnenverlauf'],
      seasonal_patterns: ['Mevsimsel Eğilimler','Seasonal patterns','Saisonmuster'],
      decision_history: ['Geçmiş Kararların','Decisions','Entscheidungen'],
      action_history: ['Aksiyon Geçmişi','Past actions','Frühere Aktionen'],
      verified_outcomes: ['Doğrulanmış Sonuçlar','Verified outcomes','Bestätigte Ergebnisse'],
      model_performance: ['Tahmin Doğruluğu','Forecast accuracy','Prognoseleistung'],
      merchant_provided: ['Doğrudan Paylaştığın','Shared by you','Von dir geteilt'],
      observed: ['Mağaza Verisinden Öğrenildi','Observed in store data','Aus Shop-Daten gelernt'],
      inferred: ['OPS Gözlem Önerisi','OPS suggestion','OPS-Vorschlag'],
      high: ['Dayanağı güçlü','Strong evidence','Gut belegt'],
      medium: ['Dayanağı orta','Moderate evidence','Mäßig belegt'],
      low: ['Dayanağı zayıf','Limited evidence','Schwach belegt']
    };
    var label = labels[value] || (kind === 'confidence' ? ['Dayanağı bilinmiyor','Evidence unknown','Beleg unbekannt'] : ['Diğer Bilgi','Other note','Sonstiges']);
    return t3(label[0], label[1], label[2]);
  }
  // What OPS can know about a business. Known topics open their notes, unknown ones open the form with the topic chosen.
  var MEMORY_TOPICS = [
    ['financial_targets', 'finance', 'financial', 'Kâr hedefin', 'Profit goals', 'Gewinnziele'],
    ['supplier_lead_times', 'inventory', 'inventory', 'Tedarik süren', 'Lead times', 'Lieferzeiten'],
    ['campaign_history', 'marketing', 'marketing', 'Reklam geçmişin', 'Campaigns', 'Kampagnen'],
    ['seasonal_patterns', 'future', 'forecasting', 'Sezonların', 'Seasons', 'Saison'],
    ['operational_constraints', 'tax', 'shield', 'Çalışma kuralların', 'House rules', 'Arbeitsregeln'],
    ['business_goals', 'products', 'flag', 'Hedeflerin', 'Your aims', 'Ihre Ziele'],
    ['business_profile', 'reports', 'reports', 'İşletmenin kimliği', 'Who you are', 'Ihr Profil'],
    ['decision_history', 'market', 'journal', 'Kararların', 'Your decisions', 'Entscheidungen'],
    ['verified_outcomes', 'inventory', 'check', 'İşe yarayanlar', 'What worked', 'Was half'],
  ];
  function memoryTopic(cat) {
    var alias = { action_history: 'decision_history', model_performance: 'seasonal_patterns', communication_preferences: 'business_profile' };
    return MEMORY_TOPICS.filter(function (x) { return x[0] === (alias[cat] || cat); })[0] || MEMORY_TOPICS[6];
  }
  function memoryEditor(m) {
    return '<div class="od-mem-edit"><label for="exp2-mem-edit-input">' + esc(t3('Doğrusu ne?', 'What is correct?', 'Was ist richtig?')) + '</label><textarea id="exp2-mem-edit-input" class="exp2-textarea" rows="2">' + esc(m.value_text) + '</textarea>' +
      '<div class="od-btns"><button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-mem-save="' + esc(m.id) + '" data-mem-title="' + esc(m.title) + '">' + esc(t3('Kaydet', 'Save', 'Speichern')) + '</button><button type="button" class="exp2-btn exp2-btn-sm" data-mem-cancel>' + esc(t3('Vazgeç', 'Cancel', 'Abbrechen')) + '</button></div></div>';
  }
  // Why nothing is approved: each case says its own thing.
  function memoryEmpty(b, waiting, autoOn) {
    if (waiting) return t3('Onaylı bilgi yok. Yukarıdaki öneriler senin kararını bekliyor.', 'Nothing approved yet. The suggestions above wait for your decision.', 'Noch nichts bestätigt. Die Vorschläge oben warten auf Ihre Entscheidung.');
    if (!autoOn) return t3('Onaylı bilgi yok. Otomatik öğrenme kapalı, aşağıdan kendin anlatabilirsin.', 'Nothing approved yet. Automatic learning is off; you can tell OPS something below.', 'Noch nichts bestätigt. Automatisches Lernen ist aus, Sie können unten selbst etwas erzählen.');
    if (!b.connected) return t3('Onaylı bilgi yok. Mağazanı bağladığında OPS öğrenmeye başlar, istersen aşağıdan sen de anlatabilirsin.', 'Nothing approved yet. OPS starts learning when you connect a store, or tell it something below.', 'Noch nichts bestätigt. OPS lernt, sobald ein Shop verbunden ist, oder Sie erzählen unten etwas.');
    return t3('Onaylı bilgi yok. Mağazan bağlı, OPS yeni bir şey fark ettiğinde burada sorar. Reddettiğin bir öneriyi yeniden sormaz.', 'Nothing approved yet. Your store is connected and OPS asks here when it notices something new. It does not ask again about what you turned down.', 'Noch nichts bestätigt. Ihr Shop ist verbunden, OPS fragt hier bei Neuem. Abgelehntes wird nicht erneut gefragt.');
  }
  function renderMemory(b) {
    var lm = b.living_memory || {}, mem = lm.visible_records || b.memory || [];
    var pending = lm.pending_suggestions || mem.filter(function (m) { return m.approval_status === 'pending_review'; });
    var facts = mem.filter(function (m) { return m.approval_status !== 'pending_review'; });
    var changes = lm.recent_changes || [], autoOn = lm.auto_learn_enabled !== false;
    var cats = ['all','business_profile','business_goals','communication_preferences','operational_constraints','supplier_lead_times','financial_targets','campaign_history','seasonal_patterns','decision_history','action_history','verified_outcomes','model_performance'];
    var when = function (m) { return m.updated_at || m.created_at || ''; };
    var shown = facts.filter(function (m) { return STATE.memoryCategoryFilter === 'all' || m.category === STATE.memoryCategoryFilter; }).sort(function (x, y) { return String(when(y)).localeCompare(String(when(x))); });
    var known = {};
    facts.forEach(function (m) { known[memoryTopic(m.category)[0]] = m.category; });
    var knownN = Object.keys(known).length, mine = facts.filter(function (m) { return m.provenance === 'merchant_provided'; }).length;
    var editBtn = function (m) { return '<button type="button" class="exp2-btn exp2-btn-sm" data-mem-edit="' + esc(m.id) + '" data-mem-title="' + esc(m.title) + '" data-mem-val="' + esc(m.value_text) + '">' + esc(t3('Düzelt', 'Correct', 'Korrigieren')) + '</button>'; };
    var affects = function (m) { return (Array.isArray(m.affects_recommendations) ? m.affects_recommendations : []).join(', '); };

    var html = pageHead('memory', 'future', t3('OPS seni ne kadar tanıyor?', 'How well does OPS know you?', 'Wie gut kennt OPS Sie?'), t3('OPS verinden öğrenir, sen onaylarsın. Onayladıkların burada tarihiyle durur, hesaplarını kendiliğinden değiştirmez.', 'OPS learns from your data and you approve. What you approve is kept here with its date and changes no calculation by itself.', 'OPS lernt aus Ihren Daten, Sie bestätigen. Bestätigtes bleibt hier mit Datum und ändert keine Berechnung von selbst.')) +
    '<section class="exp2-card od-know"><div class="od-know-head"><h2>' + esc(knownN ? t3(MEMORY_TOPICS.length + ' konunun ' + knownN + ' tanesini biliyor', 'Knows ' + knownN + ' of ' + MEMORY_TOPICS.length + ' topics', 'Kennt ' + knownN + ' von ' + MEMORY_TOPICS.length + ' Themen') : t3('Henüz tanışma aşamasında', 'Just getting to know you', 'Lernt Sie gerade kennen')) + '</h2><p>' + esc(t3('Boş bir konuya dokunursan anlatabilirsin.', 'Tap an empty topic to tell OPS about it.', 'Leeres Thema antippen und OPS davon erzählen.')) + '</p></div>' +
      '<ul class="od-topics">' + MEMORY_TOPICS.map(function (x) {
        var on = known[x[0]], sel = on && STATE.memoryCategoryFilter === on;
        return '<li><button type="button" data-fam="' + x[1] + '" class="' + (on ? 'on' : '') + '" ' + (on ? 'data-mem-topic="' + esc(sel ? 'all' : on) + '" aria-pressed="' + (sel ? 'true' : 'false') + '"' : 'data-mem-teach="' + x[0] + '"') + '><span class="od-badge">' + OD.icon(on ? x[2] : 'plus') + '</span><b>' + esc(t3(x[3], x[4], x[5])) + '</b><small>' + esc(on ? t3('Biliyor', 'Known', 'Bekannt') : t3('Bilmiyor', 'Not yet', 'Noch nicht')) + '</small></button></li>';
      }).join('') + '</ul></section>' +

    (pending.length ? '<section class="od-noticed"><h2>' + esc(t3('OPS bunları fark etti, doğru mu?', 'OPS noticed this. Is it right?', 'Das ist OPS aufgefallen. Stimmt es?')) + '</h2><div class="od-noticed-list">' + pending.map(function (m, i) {
      var tp = memoryTopic(m.category);
      return '<article data-fam="' + tp[1] + '"><span class="od-badge">' + OD.icon(tp[2]) + '</span><div class="od-grow"><h3>' + esc(humanText(m.title)) + '</h3>' +
        (STATE.memEditId === m.id ? memoryEditor(m) : '<p class="od-say">' + esc(humanText(m.value_text)) + '</p>' +
        '<p class="od-src">' + esc((m.source_friendly || memoryLabel('source', m.provenance)) + '. ' + memoryLabel('confidence', m.confidence) + '.') + (affects(m) ? ' ' + esc(t3('Onaylarsan göründüğü yerler: ', 'If approved it appears in: ', 'Nach Freigabe sichtbar in: ') + affects(m) + '.') : '') + '</p>' +
        '<div class="od-btns"><button type="button" class="exp2-btn exp2-btn-sm' + (i ? '' : ' exp2-btn-primary') + '" data-mem-dec="approve" data-mem-id="' + esc(m.id) + '">' + OD.icon('check') + esc(t3('Doğru', 'That’s right', 'Stimmt')) + '</button>' + editBtn(m) +
          '<button type="button" class="exp2-btn exp2-btn-sm" data-mem-dec="reject" data-mem-id="' + esc(m.id) + '">' + esc(t3('Doğru değil', 'Not right', 'Stimmt nicht')) + '</button></div>') + '</div></article>';
    }).join('') + '</div></section>' : '');

    var day = '';
    var trail = shown.map(function (m) {
      var tp = memoryTopic(m.category), d = localDay(when(m)), head = d && d !== day ? '<h3 class="od-day">' + esc(longDate(d)) + '</h3>' : '';
      day = d || day;
      return head + '<article data-fam="' + tp[1] + '"><span class="od-badge">' + OD.icon(tp[2]) + '</span><div class="od-grow"><h4>' + esc(humanText(m.title)) + '</h4>' +
        (STATE.memEditId === m.id ? memoryEditor(m) : '<p class="od-say">' + esc(humanText(m.value_text)) + '</p><p class="od-src">' + esc((m.source_friendly || memoryLabel('source', m.provenance)) + '. ' + (m.benefit_summary || '')) + '</p>') + '</div>' +
        (STATE.memEditId === m.id ? '' : '<div class="od-btns">' + editBtn(m) + '<button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-del-mem="' + esc(m.id) + '">' + esc(t3('Unut', 'Forget', 'Vergessen')) + '</button></div>') + '</article>';
    }).join('');
    changes = changes.filter(function (ch) { return !/^(auto_learn_|deleted)/.test(ch.action || ''); });
    var verb = { learned_suggestion: t3('Fark etti', 'Noticed', 'Bemerkt'), saved: t3('Kaydedildi', 'Saved', 'Gespeichert'), approve: t3('Onayladın', 'You approved', 'Bestätigt'), reject: t3('Reddettin', 'You rejected', 'Abgelehnt'), edit: t3('Düzelttin', 'You corrected', 'Korrigiert'), updated: t3('Güncelledin', 'You updated', 'Aktualisiert'), updated_from_data: t3('Verinden güncellendi', 'Updated from your data', 'Aus Daten aktualisiert') };
    var uses = {};
    facts.forEach(function (m) { (m.affects_recommendations || []).forEach(function (a) { uses[a] = (uses[a] || 0) + 1; }); });
    uses = Object.keys(uses).sort(function (x, y) { return uses[y] - uses[x]; }).slice(0, 4);

    return html + '<div class="od-mem"><section class="od-learned"><div class="od-section-head"><h2 class="od-grow">' + esc(t3('Senin hakkında bildikleri', 'What it knows about you', 'Was OPS über Sie weiß')) + '</h2><select aria-label="' + esc(t3('Konuya göre göster', 'Show by topic', 'Nach Thema')) + '" id="exp2-mem-filter" class="exp2-select">' + cats.map(function (c) { return '<option value="' + c + '"' + (STATE.memoryCategoryFilter === c ? ' selected' : '') + '>' + esc(memoryLabel('category', c)) + '</option>'; }).join('') + '</select></div>' +
        (trail || '<p class="od-empty">' + esc(STATE.memoryCategoryFilter !== 'all' ? t3('Bu konuda onaylı bilgi yok.', 'Nothing approved on this topic yet.', 'Zu diesem Thema ist nichts bestätigt.') : memoryEmpty(b, pending.length, autoOn)) + '</p>') +
        '<details id="exp2-mem-teach" class="exp2-card"><summary>' + esc(t3('OPS’a kendin anlat', 'Tell OPS yourself', 'OPS selbst etwas erzählen')) + '</summary><div class="od-teach"><label>' + esc(t3('Konu', 'Topic', 'Thema')) + '<select id="exp2-mem-cat" class="exp2-select">' + cats.filter(function (c) { return c !== 'all'; }).map(function (c) { return '<option value="' + c + '">' + esc(memoryLabel('category', c)) + '</option>'; }).join('') + '</select></label><label>' + esc(t3('Başlık', 'Title', 'Titel')) + '<input id="exp2-mem-title" class="exp2-input" placeholder="' + esc(t3('En düşük kâr marjım', 'My lowest margin', 'Meine Mindestmarge')) + '"></label><label>' + esc(t3('Bilgi', 'Information', 'Information')) + '<input id="exp2-mem-val" class="exp2-input" placeholder="' + esc(t3('En az %25', 'At least 25%', 'Mindestens 25 %')) + '"></label><button type="button" class="exp2-btn exp2-btn-primary" id="exp2-mem-add-btn">' + esc(t3('Kaydet', 'Save', 'Speichern')) + '</button></div></details>' +
      '</section>' +
      '<aside class="exp2-mem-q-grid">' +
        '<div class="exp2-mem-q-card"><strong>' + esc(t3('OPS ne öğrendi?', 'What has OPS learned?', 'Was hat OPS gelernt?')) + '</strong><p>' + esc(facts.length ? t3(facts.length + ' bilgi. ' + (mine === facts.length ? 'Hepsini sen anlattın.' : !mine ? 'Hepsini verinden öğrendi.' : (facts.length - mine) + ' tanesini verinden öğrendi, ' + mine + ' tanesini sen anlattın.'), facts.length + ' facts: ' + (facts.length - mine) + ' from your data, ' + mine + ' from you.', facts.length + ' Fakten: ' + (facts.length - mine) + ' aus Daten, ' + mine + ' von Ihnen.') : t3('Onayladığın bir bilgi henüz yok.', 'You have not approved anything yet.', 'Sie haben noch nichts bestätigt.')) + '</p></div>' +
        '<div class="exp2-mem-q-card"><strong>' + esc(t3('Bana ne faydası var?', 'How does it help me?', 'Was habe ich davon?')) + '</strong><p>' + esc((shown[0] && shown[0].benefit_summary) || t3('İşletmenle ilgili bilgiler tek yerde, tarihiyle durur.', 'What matters about your business stays in one place, with its date.', 'Wichtiges über Ihr Geschäft bleibt an einem Ort, mit Datum.')) + '</p></div>' +
        '<div class="exp2-mem-q-card"><strong>' + esc(t3('Nerede görünür?', 'Where does it appear?', 'Wo erscheint es?')) + '</strong><p>' + esc(uses.length ? uses.join(', ') + '.' : t3('Onayladıkça burada yazacak.', 'Listed here as you approve.', 'Erscheint hier nach Bestätigung.')) + '</p></div>' +
        '<div class="od-mem-ctrl"><button type="button" role="switch" aria-checked="' + (autoOn ? 'true' : 'false') + '" class="od-switch" id="exp2-autolearn-toggle"><span class="od-grow"><b>' + esc(t3('Verimden öğrensin', 'Learn from my data', 'Aus meinen Daten lernen')) + '</b><small>' + esc(autoOn ? t3('Açık. Yeni şeyler fark ettiğinde sana sorar.', 'On. It asks you when it notices something.', 'An. Bei Neuem werden Sie gefragt.') : t3('Kapalı. Onayladıkların kalır, yeni bir şey öğrenmez.', 'Off. Approved facts stay, nothing new is learned.', 'Aus. Bestätigtes bleibt, Neues kommt nicht dazu.')) + '</small></span><i></i></button>' +
          '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-mem-sync-btn"' + (autoOn ? '' : ' disabled title="' + esc(t3('Önce “Verimden öğrensin” seçeneğini aç.', 'Turn on “Learn from my data” first.', 'Zuerst „Aus meinen Daten lernen“ einschalten.')) + '"') + '>' + esc(t3('Verime şimdi bak', 'Check my data now', 'Daten jetzt prüfen')) + '</button><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-export-mem-btn">' + esc(t3('Bilgilerimi indir', 'Download my data', 'Daten herunterladen')) + '</button></div>' +
        (changes.length ? '<details class="od-mem-log" id="exp2-mem-log"><summary>' + esc(t3('Son değişiklikler', 'Recent changes', 'Letzte Änderungen')) + '</summary><ul>' + changes.slice(0, 8).map(function (ch) { return '<li><b>' + esc(verb[ch.action] || t3('Değişti', 'Changed', 'Geändert')) + '</b> ' + esc(humanText(ch.title || '')) + ' <time>' + esc(shortDate(ch.at)) + '</time></li>'; }).join('') + '</ul></details>' : '') +
      '</aside></div>';
  }

  // ── OPS BUSINESS JOURNAL (UX-223) ──
  function jrnParseIso(s) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return new Date();
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function jrnFmtIso(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }
  function jrnCatLabel(c) {
    var map = {
      all: ['Bütün konular', 'All topics', 'Alle Themen'],
      general: ['Not', 'Note', 'Notiz'],
      decision: ['Karar', 'Decision', 'Entscheidung'],
      reminder: ['Hatırlatıcı', 'Reminder', 'Erinnerung'],
      finance: ['Finans', 'Finance', 'Finanzen'],
      product: ['Ürün', 'Product', 'Produkt'],
      marketing: ['Pazarlama', 'Marketing', 'Marketing'],
      inventory: ['Stok', 'Inventory', 'Bestand'],
      tax: ['Vergi', 'Tax', 'Steuern'],
    };
    var row = map[c] || map.general;
    return t3(row[0], row[1], row[2]);
  }
  // Everything the workspace knows about a day besides notes: milestones, actions that ended, things OPS learned.
  function dayHistory(b) {
    var out = {}, add = function (day, icon, fam, title, kind) { if (day) (out[day] = out[day] || []).push({ icon: icon, fam: fam, title: title, kind: kind }); };
    (b.timeline || []).forEach(function (e) { add(localDay(String(e.event_date || '').slice(0, 10)), 'progress', 'future', e.id === 'tl-baseline-init' ? t3('OPS ile başladın', 'You started with OPS', 'Ihr Start mit OPS') : e.title, t3('Dönüm noktası', 'Milestone', 'Meilenstein')); });
    (b.actions || []).forEach(function (a) { if (a.status === 'Completed' || a.status === 'Verified') add(localDay(a.updated_at), 'check', OD.category(a.category).family, a.title, measuredAct(a) ? t3('Sonucu ölçülen aksiyon', 'Action with a measured result', 'Aktion mit gemessenem Ergebnis') : t3('Tamamlanan aksiyon', 'Finished action', 'Erledigte Aktion')); });
    ((b.living_memory && b.living_memory.visible_records) || []).forEach(function (m) { if (m.approval_status !== 'pending_review') add(localDay(m.updated_at || m.created_at), 'memory', 'reports', m.title, t3('Hafızaya eklendi', 'Added to memory', 'Ins Gedächtnis')); });
    (b.upcoming_events || []).forEach(function (e) { if (!e.note_id) add(String(e.date || '').slice(0, 10), 'tax', 'tax', e.title, e.category); });
    return out;
  }
  function jrnFam(c) { return { decision: 'market', reminder: 'marketing', finance: 'finance', product: 'products', marketing: 'marketing', inventory: 'inventory', tax: 'tax' }[c] || 'reports'; }
  function jrnIcon(c) { return { decision: 'flag', reminder: 'clock', finance: 'financial', product: 'product', marketing: 'marketing', inventory: 'inventory', tax: 'tax' }[c] || 'note'; }

  // Before and after a decision, over equal whole weeks. The words never claim that the decision was the cause.
  function effectWords(e, cur) {
    if (!e || e.status === 'no_data') return '';
    if (e.status === 'too_early') return '<p class="od-effect">' + esc(t3('Öncesi ve sonrası ' + longDate(e.ready_on) + ' günü karşılaştırılabilir.', 'Before and after can be compared from ' + longDate(e.ready_on) + '.', 'Vorher und nachher lassen sich ab ' + longDate(e.ready_on) + ' vergleichen.')) + '</p>';
    if (e.status !== 'ok') return '<p class="od-effect">' + esc(t3('Bu kararın öncesindeki günlerin satışı okunamıyor, bu yüzden karşılaştırılamıyor.', 'Sales from the days before this decision cannot be read, so there is nothing to compare.', 'Der Umsatz der Tage davor ist nicht lesbar, daher gibt es keinen Vergleich.')) + '</p>';
    var both = function (label, k, money) { var f = function (v) { return money ? fmtMoney(v, cur) : OD.num(v).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')); }; return e.before[k] === null || e.after[k] === null ? '' : '<div><dt>' + esc(label) + '</dt><dd>' + esc(f(e.before[k])) + ' <span aria-hidden="true">→</span><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">' + esc(t3(' sonra ', ' then ', ' danach ')) + '</span> <b>' + esc(f(e.after[k])) + '</b></dd></div>'; };
    var pct = e.change_pct === null ? '' : OD.pct(Math.abs(e.change_pct)), up = e.change_pct > 0;
    var verdict = e.change_pct === null || !e.clear ? t3('Satıştaki fark günlük iniş çıkıştan büyük değil, bir sonuç çıkarma.', 'The difference in sales is no larger than ordinary ups and downs, so do not read a result into it.', 'Der Unterschied ist nicht größer als die üblichen Schwankungen, ein Ergebnis lässt sich nicht ablesen.')
      : t3('Satış ' + pct + (up ? ' arttı' : ' azaldı') + ', bu fark günlük iniş çıkıştan büyük.', 'Sales went ' + (up ? 'up ' : 'down ') + pct + ', more than ordinary ups and downs.', 'Der Umsatz ' + (up ? 'stieg' : 'sank') + ' um ' + pct + ', mehr als die üblichen Schwankungen.');
    return '<div class="od-effect"><p>' + esc(t3('Önceki ve sonraki ' + e.days + ' gün', e.days + ' days before and after', e.days + ' Tage davor und danach')) + '</p><dl>' + both(t3('Satış', 'Sales', 'Umsatz'), 'sales', true) + both(t3('Sipariş', 'Orders', 'Bestellungen'), 'orders') + both(t3('Kalan, reklamdan önce', 'Left, before ads', 'Bleibt, vor Werbung'), 'kept', true) + '</dl><p>' + esc(verdict + (e.others ? ' ' + t3('Aynı günlerde ' + e.others + ' kaydın daha var.', 'You have ' + e.others + ' more record' + (e.others === 1 ? '' : 's') + ' in the same days.', 'In denselben Tagen gibt es ' + e.others + ' weitere Einträge.') : '')) + '</p></div>';
  }
  function renderJournal(b) {
    var jrn = b.journal || {}, allNotes = Array.isArray(jrn.notes) ? jrn.notes : [];
    var todayIso = jrnFmtIso(new Date()), selIso = STATE.journalSelectedDate || todayIso, selDt = jrnParseIso(selIso);
    var ym = (STATE.journalMonth || selIso.slice(0, 7)).split('-'), yr = Number(ym[0]) || selDt.getFullYear(), mo = (Number(ym[1]) || (selDt.getMonth() + 1)) - 1;
    var byDate = {}, history = dayHistory(b);
    allNotes.forEach(function (n) { var td = String(n.target_date || '').slice(0, 10); if (td) (byDate[td] = byDate[td] || []).push(n); });

    var q = String(STATE.journalSearch || '').toLowerCase().trim(), cat = STATE.journalCategory || 'all', dFrom = String(STATE.journalDateFrom || '').trim(), dTo = String(STATE.journalDateTo || '').trim();
    var filtering = Boolean(q || cat !== 'all' || dFrom || dTo);
    var notes = allNotes.filter(function (n) {
      var td = String(n.target_date || '').slice(0, 10);
      if (!filtering) return td === selIso;
      return !((cat !== 'all' && n.category !== cat) || (dFrom && td < dFrom) || (dTo && td > dTo) || (q && (String(n.title || '') + ' ' + String(n.body || '') + ' ' + String(n.linked_entity_label || '')).toLowerCase().indexOf(q) < 0));
    });

    var dayBtn = function (iso, label, extra) {
      var list = byDate[iso] || [], ev = history[iso] || [], n = list.length;
      var says = dateWords(iso, { weekday: 'long', day: 'numeric', month: 'long' }) + (n ? ', ' + t3(n + ' not', n + (n === 1 ? ' note' : ' notes'), n + (n === 1 ? ' Notiz' : ' Notizen')) : '') + (ev.length ? ', ' + t3(ev.length + ' olay', ev.length + (ev.length === 1 ? ' event' : ' events'), ev.length + (ev.length === 1 ? ' Ereignis' : ' Ereignisse')) : '');
      return '<button type="button" data-jrn-day="' + iso + '" class="' + (iso === selIso ? 'sel' : '') + (iso === todayIso ? ' today' : '') + '"' + (iso === selIso ? ' aria-pressed="true"' : '') + ' aria-label="' + esc(says) + '">' + (extra || '') + '<span>' + label + '</span><span class="od-dots">' +
        list.slice(0, 3).map(function (x) { return '<i class="ops-jrn-dot" data-fam="' + jrnFam(x.category) + '"></i>'; }).join('') + (ev.length ? '<i class="ev"></i>' : '') + '</span></button>';
    };
    var weekday = function (d, len) { return d.toLocaleDateString(lang() === 'en' ? 'en-GB' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { weekday: len }); };
    var mode = STATE.journalMode, title, grid = '';
    if (mode === 'month') {
      title = monthTitle(yr + '-' + String(mo + 1).padStart(2, '0'));
      for (var h = 0; h < 7; h++) grid += '<b>' + esc(weekday(new Date(2024, 0, 1 + h), 'short')) + '</b>';
      for (var blank = (new Date(yr, mo, 1).getDay() + 6) % 7; blank > 0; blank--) grid += '<span></span>';
      for (var d = 1, last = new Date(yr, mo + 1, 0).getDate(); d <= last; d++) grid += dayBtn(yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'), d);
    } else if (mode === 'week') {
      var mon = new Date(selDt.getFullYear(), selDt.getMonth(), selDt.getDate() - (selDt.getDay() + 6) % 7);
      title = dateWords(jrnFmtIso(mon), { day: 'numeric', month: 'long' }) + t3(' haftası', ' week', ' (Woche)');
      for (var wi = 0; wi < 7; wi++) { var wd = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + wi); grid += dayBtn(jrnFmtIso(wd), wd.getDate(), '<small>' + esc(weekday(wd, 'short')) + '</small>'); }
    } else {
      title = longDate(selIso);
    }
    var step = { month: [t3('Önceki ay', 'Previous month', 'Voriger Monat'), t3('Sonraki ay', 'Next month', 'Nächster Monat')], week: [t3('Önceki hafta', 'Previous week', 'Vorige Woche'), t3('Sonraki hafta', 'Next week', 'Nächste Woche')] }[mode] || [t3('Önceki gün', 'Previous day', 'Vortag'), t3('Sonraki gün', 'Next day', 'Nächster Tag')];
    var soon = (b.upcoming_events || []).filter(function (e) { return String(e.date || '').slice(0, 10) >= todayIso; }).slice(0, 4);
    var calendar = '<section class="exp2-card od-cal ' + mode + '"><div class="od-cal-head"><h2 class="od-grow">' + esc(title) + '</h2><div class="od-btns"><button type="button" class="exp2-btn exp2-btn-sm od-back" data-jrn-shift="-1" aria-label="' + esc(step[0]) + '">' + OD.icon('chevron') + '</button><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-jrn-today-btn">' + esc(t3('Bugün', 'Today', 'Heute')) + '</button><button type="button" class="exp2-btn exp2-btn-sm" data-jrn-shift="1" aria-label="' + esc(step[1]) + '">' + OD.icon('chevron') + '</button></div></div>' +
      (grid ? '<div class="od-days">' + grid + '</div>' : '') +
      '<div class="od-cal-foot"><div class="exp2-subtabs">' + [['month', t3('Ay', 'Month', 'Monat')], ['week', t3('Hafta', 'Week', 'Woche')], ['day', t3('Gün', 'Day', 'Tag')]].map(function (m) { return '<button type="button" class="exp2-subtab' + (mode === m[0] ? ' active' : '') + '" data-jrn-mode="' + m[0] + '">' + esc(m[1]) + '</button>'; }).join('') + '</div>' +
        '<label>' + esc(t3('Tarihe git', 'Go to date', 'Datum öffnen')) + '<input type="date" id="exp2-jrn-goto" class="exp2-input" value="' + esc(selIso) + '"></label></div>' +
      (soon.length ? '<div class="od-soon"><h3>' + esc(t3('Yaklaşanlar', 'Coming up', 'Demnächst')) + '</h3><ul>' + soon.map(function (e) {
        return '<li><button type="button" data-jrn-day="' + esc(String(e.date).slice(0, 10)) + '" data-fam="' + (e.note_id ? 'marketing' : 'tax') + '"><time>' + esc(dateWords(e.date, { day: 'numeric', month: 'short' })) + '</time><span class="od-grow"><b>' + esc(e.title) + '</b><small>' + esc(e.category || '') + '</small></span></button></li>';
      }).join('') + '</ul></div>' : '') + '</section>';

    var note = function (n) {
      var due = (Boolean(n.reminder_at) || n.category === 'reminder') && !n.reminder_completed, id = esc(n.id);
      var rec = { daily: t3('her gün', 'every day', 'täglich'), weekly: t3('her hafta', 'every week', 'wöchentlich'), monthly: t3('her ay', 'every month', 'monatlich') }[n.recurrence] || '';
      var meta = [jrnCatLabel(n.category), filtering ? longDate(n.target_date) : '', n.target_time ? t3('saat ' + n.target_time, 'at ' + n.target_time, n.target_time + ' Uhr') : '', rec, n.linked_entity_label || '', n.reminder_completed ? t3('tamamlandı', 'done', 'erledigt') : ''].filter(Boolean).join(', ');
      return '<article class="od-note-card' + (n.pinned ? ' pinned' : '') + '" data-jrn-note-id="' + id + '" data-fam="' + jrnFam(n.category) + '"><span class="od-badge">' + OD.icon(jrnIcon(n.category)) + '</span><div class="od-grow">' +
        '<h3>' + esc(n.title || String(n.body || '').slice(0, 60) || t3('Başlıksız not', 'Untitled note', 'Notiz ohne Titel')) + '</h3><p class="od-src">' + esc(meta) + '</p>' + (n.body && n.body !== n.title ? '<p class="od-say">' + esc(n.body) + '</p>' : '') +
        (due ? '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-jrn-complete-rem="' + id + '">' + OD.icon('check') + esc(t3('Tamamladım', 'Done', 'Erledigt')) + '</button>' : '') +
        '<button type="button" role="switch" aria-checked="' + (n.allow_ai_context ? 'true' : 'false') + '" class="od-switch" data-jrn-toggle-ai="' + id + '" data-next-ai="' + (n.allow_ai_context ? '0' : '1') + '"><span class="od-grow">' + esc(n.allow_ai_context ? t3('OPS bu notu önerilerinde kullanabilir', 'OPS may use this note in its advice', 'OPS darf diese Notiz nutzen') : t3('Özel not, OPS okumuyor', 'Private, OPS does not read it', 'Privat, OPS liest sie nicht')) + '</span><i></i></button>' +
        '<div class="od-btns"><button type="button" class="exp2-btn exp2-btn-sm" data-jrn-edit="' + id + '">' + esc(t3('Düzenle', 'Edit', 'Bearbeiten')) + '</button>' +
          '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-toggle-pin="' + id + '" data-next-pin="' + (n.pinned ? '0' : '1') + '">' + OD.icon('pin') + esc(n.pinned ? t3('Sabitten kaldır', 'Unpin', 'Lösen') : t3('Sabitle', 'Pin', 'Anheften')) + '</button>' +
          (n.converted_action_id ? '<span class="exp2-pill verified">' + esc(t3('Aksiyonlarında', 'In your actions', 'In Ihren Aktionen')) + '</span>' : '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-promote="action" data-note-id="' + id + '">' + esc(t3('Aksiyona çevir', 'Make it an action', 'Als Aktion')) + '</button>') +
          (n.converted_memory_id ? '<span class="exp2-pill verified">' + esc(t3('Hafızada', 'In memory', 'Im Gedächtnis')) + '</span>' : '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-promote="memory" data-note-id="' + id + '">' + esc(t3('Hafızaya ekle', 'Add to memory', 'Ins Gedächtnis')) + '</button>') +
          '<button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-jrn-del="' + id + '">' + esc(t3('Sil', 'Delete', 'Löschen')) + '</button></div></div></article>';
    };
    var past = history[selIso] || [];
    var ahead = selIso > todayIso;
    var dayPanel = '<section class="od-daybook"><h2>' + esc(filtering ? t3('Bulunan notlar: ' + notes.length, 'Notes found: ' + notes.length, 'Gefundene Notizen: ' + notes.length) : (selIso === todayIso ? t3('Bugün, ', 'Today, ', 'Heute, ') : '') + dateWords(selIso, { weekday: 'long', day: 'numeric', month: 'long' })) + '</h2>' +
      (filtering ? '' : '<div class="od-jot"><textarea id="exp2-jrn-quick" class="exp2-textarea" rows="2" aria-label="' + esc(t3('Hızlı not', 'Quick note', 'Schnelle Notiz')) + '" placeholder="' + esc(ahead ? t3('O gün ne yapılacak?', 'What needs doing that day?', 'Was steht an dem Tag an?') : t3('Ne oldu, neye karar verdin?', 'What happened, what did you decide?', 'Was ist passiert, was haben Sie entschieden?')) + '"></textarea><div class="od-btns">' +
        (ahead ? '<label class="od-check"><input type="checkbox" id="exp2-jrn-remind"> ' + esc(t3('O sabah 09:00’da hatırlat', 'Remind me at 09:00 that morning', 'Um 09:00 Uhr erinnern')) + '</label>' : '') +
        '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-jrn-quick-save">' + esc(t3('Notu kaydet', 'Save note', 'Notiz speichern')) + '</button><button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" id="exp2-jrn-new-btn">' + esc(t3('Ayrıntılı yaz', 'Write in detail', 'Ausführlich schreiben')) + '</button></div></div>') +
      notes.map(note).join('') +
      (!notes.length && (filtering || !past.length) ? '<p class="od-empty">' + esc(filtering ? t3('Bu aramaya uyan not yok.', 'No note matches this search.', 'Keine Notiz passt zu dieser Suche.') : t3('Bu gün için kayıt yok.', 'Nothing recorded for this day.', 'Für diesen Tag gibt es keinen Eintrag.')) + '</p>' : '') +
      (!filtering && past.length ? '<div class="od-thatday"><h3>' + esc(ahead ? t3('Takvimde', 'On the calendar', 'Im Kalender') : t3('O gün ne oldu', 'What happened that day', 'Was an dem Tag geschah')) + '</h3><ul>' + past.slice(0, 8).map(function (e) { return '<li data-fam="' + e.fam + '"><span class="od-badge">' + OD.icon(e.icon) + '</span><span class="od-grow"><b>' + esc(humanText(e.title)) + '</b><small>' + esc(e.kind || '') + '</small></span></li>'; }).join('') + '</ul></div>' : '') + '</section>';

    var comps = Array.isArray(jrn.decision_comparisons) ? jrn.decision_comparisons : [], has = function (v) { return v !== null && v !== undefined; };
    var decisions = comps.length ? '<section class="exp2-card od-decided"><h2>' + esc(t3('Kararların ve bugün', 'Your decisions and today', 'Ihre Entscheidungen und heute')) + '</h2><p>' + esc(t3('Karardan önceki ve sonraki tam haftalar yan yana, altında dönemin bugünkü toplamı. Değişimin tek nedeni bu karar olmayabilir.', 'Full weeks before and after each decision, then today’s totals for the synced period. A decision may not be the only cause of a change.', 'Volle Wochen vor und nach jeder Entscheidung, darunter die heutigen Summen des Zeitraums. Eine Entscheidung ist nicht unbedingt die einzige Ursache.')) + '</p><ul>' + comps.slice(0, 6).map(function (c) {
      var x = c.realized_snapshot || {};
      return '<li><time>' + esc(longDate(c.decision_date)) + '</time><b>' + esc(c.decision_title) + (c.linked_entity ? ' (' + esc(c.linked_entity) + ')' : '') + '</b>' + effectWords(c.effect, x.currency) + (x.connected
        ? '<span>' + esc(t3('Dönem toplamı: ', 'Period total: ', 'Summe des Zeitraums: ') + [has(x.revenue) ? t3('Gelir ', 'Revenue ', 'Umsatz ') + fmtMoney(x.revenue, x.currency) : t3('Gelir bilinmiyor', 'Revenue unknown', 'Umsatz unbekannt'), has(x.net_profit) ? t3('katkı kârı ', 'contribution profit ', 'Deckungsbeitrag ') + fmtMoney(x.net_profit, x.currency) : '', has(x.margin_pct) ? t3('marj ', 'margin ', 'Marge ') + OD.pct(x.margin_pct) : ''].filter(Boolean).join(', ')) + '</span>'
        : '<span>' + esc(t3('Karşılaştırmak için mağazanı bağla', 'Connect a store to compare', 'Zum Vergleichen Shop verbinden')) + '</span>') + '</li>';
    }).join('') + '</ul></section>' : '';

    return pageHead('journal', 'tax', t3('İşletme Günlüğü', 'Business journal', 'Geschäftsjournal'), t3('Kararların, notların ve hatırlatıcıların. Sen izin vermedikçe OPS okumaz.', 'Your decisions, notes and reminders. OPS cannot read them unless you allow it.', 'Ihre Entscheidungen, Notizen und Erinnerungen. OPS liest sie nur mit Ihrer Erlaubnis.')) +
      '<div class="od-find"><input id="exp2-jrn-search" class="exp2-input" aria-label="' + esc(t3('Notlarda ara', 'Search notes', 'Notizen durchsuchen')) + '" value="' + esc(STATE.journalSearch) + '" placeholder="' + esc(t3('Notlarda ara', 'Search notes', 'Notizen durchsuchen')) + '">' +
        '<select id="exp2-jrn-cat" class="exp2-select" aria-label="' + esc(t3('Konu', 'Topic', 'Thema')) + '">' + ['all','general','decision','reminder','finance','product','marketing','inventory','tax'].map(function (c) { return '<option value="' + c + '"' + (cat === c ? ' selected' : '') + '>' + esc(jrnCatLabel(c)) + '</option>'; }).join('') + '</select>' +
        '<label>' + esc(t3('Başlangıç', 'From', 'Von')) + '<input id="exp2-jrn-from" type="date" class="exp2-input" value="' + esc(dFrom) + '"></label><label>' + esc(t3('Bitiş', 'To', 'Bis')) + '<input id="exp2-jrn-to" type="date" class="exp2-input" value="' + esc(dTo) + '"></label>' +
        (allNotes.length ? '<button type="button" class="exp2-btn" id="exp2-jrn-file">' + esc(t3('Günlüğü indir', 'Download journal', 'Journal herunterladen')) + '</button>' : '') + (filtering ? '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-jrn-clear">' + esc(t3('Aramayı temizle', 'Clear search', 'Suche löschen')) + '</button>' : '') + '</div>' +
      '<div class="od-journal">' + calendar + dayPanel + '</div>' + decisions;
  }

  // ── UX-209 .. UX-218: INSIGHTS HUB (4-Group Category Explorer + Preserved All 11 Modules) ──
  var INSIGHT_GROUPS = [
    { id: 'finance', title: function () { return t3('Para', 'Money', 'Geld'); }, tabs: ['financial', 'tax', 'reports'] },
    { id: 'growth', title: function () { return t3('Büyüme', 'Growth', 'Wachstum'); }, tabs: ['marketing', 'customer', 'market'] },
    { id: 'ops', title: function () { return t3('Ürün ve stok', 'Products & stock', 'Produkte & Bestand'); }, tabs: ['product', 'inventory'] },
    { id: 'decision', title: function () { return t3('Karar', 'Decisions', 'Planung'); }, tabs: ['forecasting', 'simulator', 'stage3d'] },
  ];
  function groupForDomain(dom) {
    for (var i = 0; i < INSIGHT_GROUPS.length; i++) {
      if (INSIGHT_GROUPS[i].tabs.indexOf(dom) >= 0) return INSIGHT_GROUPS[i].id;
    }
    return 'finance';
  }

  // Every chart says which period it covers, in which currency and where the numbers come from.
  var vizMeta = '';
  function chartMeta(dom, d) {
    if (!d) return '';
    var L = liveNumbers(), lp = L.profit, m = d.metrics || {}, isDemo = Boolean(STATE.bundle && STATE.bundle.is_demo), days = lp.connected ? OD.num(lp.sales_window_days) : null;
    var nm = (lp.connected_channels || []).concat((lp.channel_breakdown || []).map(function (c) { return c.channel; })).map(function (c) { return String((c && c.channel) || c || '').replace(/^./, function (x) { return x.toUpperCase(); }); }).filter(function (c, i, a) { return c && a.indexOf(c) === i; });
    var orders = nm.length && nm.length < 4 ? t3(nm.join(' ve ') + ' siparişlerin', 'Your ' + nm.join(' and ') + ' orders', 'Bestellungen aus ' + nm.join(' und ')) : t3('Mağaza siparişlerin', 'Your store orders', 'Ihre Shop-Bestellungen');
    var own = t3('Elle girdiğin kayıtlar', 'Records you entered', 'Eigene Buchungen'), last = days === null ? '' : t3('Son ' + Math.round(days) + ' gün', 'Last ' + Math.round(days) + ' days', 'Letzte ' + Math.round(days) + ' Tage');
    var period = last, src = lp.connected ? orders : own, cur = m.currency || lp.currency;
    if (dom === 'inventory') { period = t3('Şu anki stok', 'Stock right now', 'Aktueller Bestand'); src = lp.connected ? t3('Mağaza stokların', 'Your store stock', 'Ihr Shop-Bestand') : own; }
    if (dom === 'marketing') { period = t3('Kampanyalarının toplamı', 'Total of your campaigns', 'Summe Ihrer Kampagnen'); src = t3('Reklam kayıtların', 'Your ad records', 'Ihre Werbedaten'); }
    if (dom === 'tax') { period = (d.how_calculated || {}).tax_year ? t3(d.how_calculated.tax_year + ' vergi yılı', 'Tax year ' + d.how_calculated.tax_year, 'Steuerjahr ' + d.how_calculated.tax_year) : ''; src = t3('Satışların ve vergi profilin', 'Your sales and tax profile', 'Ihr Umsatz und Steuerprofil'); }
    if (dom === 'forecasting') { period = m.days_available ? t3('Son ' + m.days_available + ' gün, sonraki ' + (m.horizon_days || 30) + ' gün', 'Last ' + m.days_available + ' days, next ' + (m.horizon_days || 30) + ' days', 'Letzte ' + m.days_available + ', nächste ' + (m.horizon_days || 30) + ' Tage') : ''; cur = lp.currency; }
    if (dom === 'simulator') { period = t3('Aylık', 'Monthly', 'Monatlich'); src = STATE.simTouched ? t3('Girdiğin değerler', 'Values you entered', 'Ihre Werte') : t3('Örnek değerler', 'Example values', 'Beispielwerte'); cur = ''; }
    else if (isDemo) src = t3('Örnek mağaza verisi', 'Sample store data', 'Beispiel-Shopdaten');
    var row = function (k, v) { return v ? '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>' : ''; };
    return '<dl class="od-chart-meta">' + row(t3('Dönem', 'Period', 'Zeitraum'), period) + row(t3('Para birimi', 'Currency', 'Währung'), cur) + row(t3('Kaynak', 'Source', 'Quelle'), src) + '</dl>';
  }
  function vizCard(o) {
    return '<section class="exp2-card od-viz">' +
      '<div class="od-section-head"><div class="od-grow"><h2>' + esc(o.title) + '</h2>' + (o.sub ? '<p>' + esc(o.sub) + '</p>' : '') + '</div>' + (o.side || '') + '</div>' +
      (o.body || '<p class="od-empty">' + esc(firstLoad() ? loadingText() : o.empty) + '</p>') + (o.body && o.note ? '<p class="od-note">' + esc(o.note) + '</p>' : '') + (o.body ? vizMeta : '') +
    '</section>';
  }

  // The drawing for one module plus, where the numbers allow it, a computed answer to "why?".
  function insightVisual(dom, d) {
    var m = (d && d.metrics) || {}, hc = (d && d.how_calculated) || {}, L = liveNumbers(), N = OD.num;
    var money = function (v) { return fmtMoney(v, m.currency); };

    if (dom === 'financial') {
      var p = L.pnl, sales = N(m.net_sales) !== null ? N(m.net_sales) : N(p.net_sales), profit = N(m.net_profit) !== null ? N(m.net_profit) : N(p.net_profit);
      if (sales === null && N(m.manual_income) !== null) {
        sales = N(m.manual_income);
        profit = N(m.manual_net);
      }
      var pick = function () { for (var i = 0; i < arguments.length; i++) { var v = N(p[arguments[i]]); if (v !== null) return v; } return null; };
      var parts = [
        { label: t3('Ürün maliyeti', 'Product cost', 'Warenkosten'), value: pick('total_cogs', 'cogs') },
        { label: t3('Reklam', 'Advertising', 'Werbung'), value: pick('ad_spend') },
        { label: t3('Kargo', 'Shipping', 'Versand'), value: pick('total_shipping', 'shipping') },
        { label: t3('Ödeme komisyonu', 'Payment fees', 'Zahlungsgebühren'), value: pick('total_gateway', 'payment_fees') },
        { label: t3('Sabit gider', 'Fixed costs', 'Fixkosten'), value: pick('fixed_costs') },
      ].filter(function (x) { return x.value !== null && x.value > 0; });
      var known = parts.reduce(function (a, x) { return a + x.value; }, 0);
      if (sales === null || profit === null || known + Math.max(0, profit) > sales * 1.005) parts = [], known = 0;
      parts.sort(function (a, b2) { return b2.value - a.value; });
      var biggest = parts[0] || null;
      if (sales !== null && profit !== null) {
        var rest = sales - profit - known;
        if (rest > sales * 0.005) parts.push({ label: parts.length ? t3('Ayrıştırılmamış gider', 'Other costs, not itemised', 'Weitere Kosten') : t3('Tüm giderler', 'All costs', 'Alle Kosten'), value: rest, tone: 'rest' });
        if (profit > 0) parts.unshift({ label: t3('Sana kalan katkı kârı', 'Contribution profit you keep', 'Ihr Deckungs\u00ADbeitrag'), value: profit, tone: 'keep' });
      }
      return {
        why: biggest && sales > 0 ? t3('En büyük kalem ' + biggest.label.toLocaleLowerCase('tr') + ': satışın ' + OD.pct(biggest.value / sales * 100) + ' kadarını alıyor.', 'The biggest item is ' + biggest.label.toLowerCase() + ', taking ' + OD.pct(biggest.value / sales * 100) + ' of sales.', 'Größter Posten: ' + biggest.label + ' mit ' + OD.pct(biggest.value / sales * 100) + ' des Umsatzes.') : '',
        html: vizCard({
          title: t3('Satıştan kâra paranın yolu', 'Where each sale goes', 'Vom Umsatz zum Gewinn'), sub: t3('Şeridin kalınlığı tutarla orantılıdır.', 'The wider the stream, the bigger the amount.', 'Je breiter der Strom, desto größer der Betrag.'),
          body: sales !== null && profit !== null ? OD.flow(sales, parts, money) : '',
          empty: t3('Satış ve gider verisi geldiğinde akış burada çizilir.', 'The flow is drawn once sales and costs arrive.', 'Der Fluss erscheint, sobald Daten vorliegen.'),
          note: profit !== null && profit < 0 ? t3('Bu dönem zarar var: giderler satıştan ' + money(-profit) + ' fazla.', 'This period runs at a loss: costs exceed sales by ' + money(-profit) + '.', 'Verlust in diesem Zeitraum: ' + money(-profit) + '.') : '',
        }),
      };
    }

    if (dom === 'product') {
      var items = ((hc.abc_pareto && hc.abc_pareto.items) || []);
      var A = items.filter(function (i) { return i.abc_tier === 'A'; }), aShare = A.reduce(function (s, i) { return s + (N(i.revenue_share_pct) || 0); }, 0);
      var body = OD.mosaic(items.slice(0, 14).map(function (it) {
        return { label: productName(it.sku), value: it.revenue, tier: it.abc_tier, text: money(it.revenue), share: OD.pct(it.revenue_share_pct), attr: ' data-ask-q="' + esc(t3(productName(it.sku) + ' ürününün kârlılığı nasıl, ne yapmalıyım?', 'How profitable is ' + productName(it.sku) + ' and what should I do?', 'Wie rentabel ist ' + productName(it.sku) + '?')) + '"' };
      }));
      return {
        why: A.length ? t3(A.length + ' ürün cironun ' + OD.pct(aShare) + ' kadarını taşıyor. Bu ürünlerde bir aksama tüm işletmeyi etkiler.', A.length + ' products carry ' + OD.pct(aShare) + ' of revenue, so any disruption there hits the whole business.', A.length + ' Produkte tragen ' + OD.pct(aShare) + ' des Umsatzes.') : '',
        html: unitCard(m.currency) + vizCard({
          title: t3('Ciroyu taşıyan ürünler', 'Products that carry your revenue', 'Umsatzträger'), sub: t3('Alan büyüdükçe cirodaki payı büyür. Bir ürüne dokun, OPS’a sor.', 'Bigger area, bigger share of revenue. Tap a product to ask OPS.', 'Größere Fläche, größerer Umsatzanteil. Antippen, um OPS zu fragen.'),
          side: '<div class="od-legend"><span class="od-tier-a">' + esc(t3('A: vazgeçilmez', 'A: essential', 'A: unverzichtbar')) + '</span><span class="od-tier-b">' + esc(t3('B: destek', 'B: support', 'B: Stütze')) + '</span><span class="od-tier-c">' + esc(t3('C: uzun kuyruk', 'C: long tail', 'C: Rest')) + '</span></div>',
          body: body, empty: t3('Henüz ürün satışı eşitlenmedi. Mağazanı bağladığında ürün haritan burada oluşur.', 'No product sales synced yet. Your product map appears once a store is connected.', 'Noch keine Produktverkäufe synchronisiert.'),
        }),
      };
    }

    if (dom === 'inventory') {
      var tot = N(m.sku_count) || 0, crit = N(m.critical_stock_skus) || 0, oos = N(m.out_of_stock_skus) || 0, blind = N(m.unknown_stock_skus) || 0;
      return {
        why: oos + crit > 0 ? t3('Bu ürünlerin stoku ya bitti ya da son satış hızıyla 14 günden önce bitiyor. Tükenen ürün satış ve reklam parası kaybettirir.', 'These are out of stock, or run out within 14 days at the recent sales pace. A product that is out of stock loses sales and ad money.', 'Diese sind ausverkauft oder reichen beim letzten Absatz keine 14 Tage. Ausverkauftes kostet Umsatz und Werbegeld.') : '',
        html: vizCard({
          title: t3('Rafın bugünkü hali', 'Your shelf today', 'Ihr Regal heute'), sub: t3('Her kutu bir ürün.', 'Each box is one product.', 'Jede Kiste ist ein Produkt.'),
          body: tot ? OD.shelves([
            { tone: 'ok', count: Math.max(0, tot - crit - blind), label: t3('Stoku yeterli', 'Well stocked', 'Ausreichend') },
            { tone: 'low', count: Math.max(0, crit - oos), label: t3('Bitmek üzere', 'Running low', 'Wird knapp') },
            { tone: 'out', count: oos, label: t3('Stokta yok', 'Out of stock', 'Ausverkauft') },
          ].concat(blind ? [{ tone: 'none', count: blind, label: t3('Stok takibi kapalı', 'Stock not tracked', 'Bestand nicht erfasst') }] : [])) : '',
          empty: t3('Henüz stok verisi yok. Mağazanı bağladığında rafın burada görünür.', 'No stock data yet. Your shelf appears once a store is connected.', 'Noch keine Bestandsdaten.'),
        }) + stockDays() + abcTable((hc.abc_pareto && hc.abc_pareto.items) || [], money),
      };
    }

    if (dom === 'customer') {
      // The server sends the top spenders only; totals and the repeat rate come from its summary of all customers.
      var cs = Array.isArray(L.profit.customers) ? L.profit.customers : [], net = OD.constellation(cs), ltv = L.profit.ltv_summary || {};
      var count = ltv.data_available ? N(ltv.total_unique_customers) : N(m.customers_count);
      var partial = Boolean(net && count !== null && count > net.total), rep = ltv.data_available ? N(ltv.repeat_rate_pct) : null, once = rep === null ? null : Math.round(100 - rep);
      return {
        why: once !== null && count > 2 ? (once > 0
          ? t3('Her 100 müşteriden ' + once + ' tanesi yalnızca bir kez alışveriş yapmış. İkinci siparişe geçiş en ucuz büyüme yolun.', once + ' of every 100 customers bought only once. Winning the second order is your cheapest growth.', once + ' von 100 Kunden kauften nur einmal. Die zweite Bestellung ist Ihr günstigstes Wachstum.')
          : t3('Müşterilerinin neredeyse tamamı en az iki kez sipariş vermiş.', 'Nearly all of your customers have ordered at least twice.', 'Fast alle Ihre Kunden haben mindestens zweimal bestellt.')) : '',
        html: vizCard({
          title: t3('Müşterilerin ne kadar bağlı?', 'How loyal are your customers?', 'Wie treu sind Ihre Kunden?'),
          sub: (partial ? t3('Üstte tüm müşterilerin, altta en çok harcayan ' + net.total + ' kişi. ', 'All customers on top, your ' + net.total + ' biggest spenders below. ', 'Oben alle Kunden, unten die ' + net.total + ' umsatzstärksten. ') : '') + t3('Her nokta bir müşteri. Büyük nokta daha çok harcamış, sağdaki küme daha sık dönmüş demek.', 'Each dot is a customer. Bigger dots spent more; clusters to the right came back more often.', 'Jeder Punkt ist ein Kunde. Größer = mehr Umsatz, rechts = häufiger.'),
          side: count !== null ? '<div class="od-figure"><b>' + count.toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')) + '</b><span>' + esc(t3('müşteri', 'customers', 'Kunden')) + '</span></div>' : '',
          body: (partial && once !== null ? hundred(once) : '') + (net ? net.svg : OD_EMPTY_NETWORK) + '<div class="od-cl-legend">' + (net ? net.groups.filter(function (g) { return g.count > 0 || !partial; }).map(function (g) { return '<div class="od-cl-' + g.id + '"><b>' + g.count + '</b><span>' + esc(g.label) + '</span></div>'; }).join('') : '<p class="od-note">' + esc(count ? t3('Müşteri sayısı biliniyor, sipariş geçmişi geldiğinde kümeler çizilir.', 'The customer count is known; clusters are drawn once order history arrives.', 'Cluster erscheinen mit der Bestellhistorie.') : t3('Müşteri verisi geldiğinde ağ burada çizilir.', 'The network is drawn once customer data arrives.', 'Das Netzwerk erscheint mit Kundendaten.')) + '</p>') + '</div>',
        }),
      };
    }

    if (dom === 'marketing') {
      var chs = (Array.isArray(m.channels) && m.channels.length ? m.channels : (Array.isArray(L.ads.channels) ? L.ads.channels : [])).filter(function (c) { return N(c.spend) > 0; });
      var spend = N(m.ad_spend) !== null ? N(m.ad_spend) : N(m.total_spend), roas = N(m.roas);
      var adCur = m.currency, tw, sub, best = null, one = function (v) { return Number(v).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };
      if (chs.length) {
        tw = [];
        chs.slice(0, 5).forEach(function (c) {
          var r = N(c.roas) !== null ? N(c.roas) : (N(c.revenue) !== null ? N(c.revenue) / N(c.spend) : null), nm = String(c.channel || '').replace(/^./, function (x) { return x.toUpperCase(); });
          if (r !== null && (!best || r > best.r)) best = { r: r, n: nm };
          tw.push({ label: nm + ' · ' + t3('harcama', 'spend', 'Ausgaben'), value: c.spend, text: fmtMoney(c.spend, c.currency || adCur), tone: 'mute' });
          tw.push({ label: nm + ' · ' + t3('gelir', 'revenue', 'Umsatz') + (r !== null ? ' · ' + one(r) + '×' : ''), value: N(c.revenue) !== null ? c.revenue : (r !== null ? c.spend * r : null), text: N(c.revenue) !== null || r !== null ? fmtMoney(N(c.revenue) !== null ? c.revenue : c.spend * r, c.currency || adCur) : t3('Veri yok', 'No data', 'Keine Daten') });
        });
      } else if (spend > 0 && roas !== null) {
        tw = [{ label: t3('Harcadığın', 'You spent', 'Ausgegeben'), value: spend, text: money(spend), tone: 'mute' }, { label: t3('Reklamdan gelen', 'Ads brought in', 'Durch Werbung'), value: spend * roas, text: money(spend * roas) }];
      }
      sub = t3('Kuleler aynı ölçekte: ne kadar yüksekse tutar o kadar büyük.', 'All towers share one scale: taller means more money.', 'Alle Türme haben denselben Maßstab.');
      return {
        why: best && chs.length > 1 ? t3('En verimli kanal ' + best.n + ': harcanan her 1 birim ' + one(best.r) + ' birim satış getiriyor.', best.n + ' is your most efficient channel: every 1 spent returns ' + one(best.r) + ' in sales.', best.n + ' ist am effizientesten: ' + one(best.r) + '× zurück.') : (roas !== null ? t3('Reklam platformlarına göre harcanan her 1 birim ' + one(roas) + ' birim satış getiriyor. Bu satışın kâr bırakması için marjının ' + OD.pct(100 / roas) + ' üzerinde olması gerekir.', 'According to the ad platforms, every 1 spent returns ' + one(roas) + ' in sales. Those sales only pay off if your margin before ads is above ' + OD.pct(100 / roas) + '.', 'Laut Werbeplattformen bringt jeder Werbe-Euro ' + one(roas) + ' Umsatz; rentabel ab ' + OD.pct(100 / roas) + ' Marge vor Werbung.') : ''),
        html: vizCard({
          title: t3('Reklam parası ne getiriyor?', 'What your ad money brings back', 'Was Ihre Werbung bringt'), sub: sub,
          side: roas !== null ? '<div class="od-figure"><b>' + one(roas) + '×</b><span>ROAS</span></div>' : '',
          body: tw ? '<div class="exp2-roas-towers">' + OD.towers(tw) + '</div>' : '', empty: t3('Reklam hesabını bağladığında ya da bir kampanya girdiğinde kuleler burada yükselir.', 'Connect an ad account or add a campaign and the towers rise here.', 'Verbinden Sie ein Werbekonto, dann erscheinen hier die Türme.'),
        }),
      };
    }

    if (dom === 'tax') {
      var tp = N(m.reserve_progress_pct), due = N(m.estimated_tax_due), saved = N(m.reserve_saved), gapv = N(m.reserve_gap);
      var fill = tp === null ? 0 : Math.min(100, Math.max(0, tp));
      return {
        why: gapv > 0 ? t3('Tahmini vergin ile kenara ayırdığın para arasında ' + money(gapv) + ' fark var. Bu tutar kasanda görünse de senin sayılmaz.', 'There is a gap of ' + money(gapv) + ' between your estimated tax and what you set aside. It sits in your account but is not yours to spend.', 'Es fehlen ' + money(gapv) + ' zur geschätzten Steuer.') : '',
        html: '<section class="exp2-card od-viz od-vault">' +
          '<div class="exp2-vault-chamber' + (tp === null ? ' unknown' : '') + '" role="img" aria-label="' + esc(t3('Vergi kasası doluluk oranı', 'Tax vault fill level', 'Füllstand Steuertresor') + ': ' + OD.pct(tp, 0)) + '">' +
            '<div class="exp2-vault-liquid" style="height:' + fill + '%"></div>' +
            '<div class="exp2-vault-center"><b>' + esc(tp === null ? '—' : OD.pct(tp, 0)) + '</b><span>' + esc(t3('dolu', 'full', 'gefüllt')) + '</span></div>' +
          '</div>' +
          '<div class="od-grow"><div class="od-section-head"><div><h2>' + esc(t3('Vergi kasan', 'Your tax vault', 'Ihr Steuertresor')) + '</h2><p>' + esc([hc.jurisdiction, hc.tax_year].filter(Boolean).join(' · ')) + '</p></div></div>' +
            '<dl class="od-ledger">' +
              '<div><dt>' + esc(t3('Tahmini vergi', 'Estimated tax', 'Geschätzte Steuer')) + '</dt><dd>' + esc(money(due)) + '</dd></div>' +
              '<div><dt>' + esc(t3('Kenara ayırdığın', 'Set aside', 'Zurückgelegt')) + '</dt><dd>' + esc(money(saved)) + '</dd></div>' +
              '<div class="strong"><dt>' + esc(t3('Eksik kalan', 'Still missing', 'Fehlt noch')) + '</dt><dd>' + esc(money(gapv)) + '</dd></div>' +
            '</dl>' + (hc.limitation ? '<p class="od-note">' + esc(humanText(hc.limitation)) + '</p>' : '') + vizMeta +
          '</div></section>',
      };
    }

    if (dom === 'forecasting') {
      var act = (L.profit.demand_forecast && L.profit.demand_forecast.daily_actuals) || [], mae = N((m.validation_metrics || {}).mae), avg = N(m.projected_daily_avg);
      var body2 = OD.outlook(act.slice(-45), { avg: avg, mae: mae, horizon: m.horizon_days, from: act.length ? shortDay(act.slice(-45)[0].date) : '' });
      return {
        why: avg !== null ? t3('Tahmin, geçmiş günlük satışına dayanıyor' + (mae !== null ? ' ve geçmişte günde ortalama ' + money(mae) + ' şaşmış' : '') + '.', 'The outlook follows your past daily sales' + (mae !== null ? ' and has missed by ' + money(mae) + ' a day on average' : '') + '.', 'Basis sind Ihre bisherigen Tagesumsätze' + (mae !== null ? ', mittlere Abweichung ' + money(mae) + ' pro Tag' : '') + '.') : '',
        html: vizCard({
          title: t3('Önümüzdeki ' + (m.horizon_days || 30) + ' gün', 'The next ' + (m.horizon_days || 30) + ' days', 'Die nächsten ' + (m.horizon_days || 30) + ' Tage'), sub: t3('Dolu alan gerçekleşen satış, açık bant tek bir günün beklenen aralığı.', 'Solid area is actual sales, the light band is the expected range of a single day.', 'Fläche = Ist-Umsatz, Band = erwartete Spanne eines Tages.'),
          side: N(m.projected_horizon_total) !== null ? '<div class="od-figure"><b>' + esc(money(m.projected_horizon_total)) + '</b><span>' + esc(t3('beklenen satış', 'expected sales', 'erwartet')) + (N(m.projected_high) !== null ? '<br>' + esc(money(m.projected_low) + ' – ' + money(m.projected_high)) : '') + '</span></div>' : '',
          body: body2, empty: t3('Tahmin için en az birkaç günlük satış geçmişi gerekiyor.', 'A forecast needs at least a few days of sales history.', 'Für eine Prognose sind einige Tage Verlauf nötig.'),
        }),
      };
    }

    if (dom === 'simulator') return { why: '', html: simulatorTool() };

    if (dom === 'market') {
      var mk = (Array.isArray(m.channels) ? m.channels : []).filter(function (c) { return N(c.gross_revenue) > 0; }), mkTotal = mk.reduce(function (a, c) { return a + c.gross_revenue; }, 0);
      var top = mk[0], topShare = top ? top.gross_revenue / mkTotal * 100 : 0;
      return {
        why: mk.length > 1 ? t3('Satışının ' + OD.pct(topShare) + ' kadarı tek bir kanaldan geliyor. O kanalda komisyon veya kural değişirse işletmenin tamamı etkilenir.', OD.pct(topShare) + ' of your sales come from one channel. If its fees or rules change, your whole business feels it.', OD.pct(topShare) + ' Ihres Umsatzes stammen aus einem Kanal. Ändern sich dort Gebühren oder Regeln, trifft das Ihr ganzes Geschäft.') : '',
        html: vizCard({
          title: t3('Nerede satıyorsun, nerede kazanıyorsun?', 'Where you sell and where you earn', 'Wo Sie verkaufen und wo Sie verdienen'), sub: t3('Genişlik satıştaki pay, koyu dolgu reklam öncesi sana kalan kısım.', 'Width is the share of sales; the dark fill is what you keep before ads.', 'Breite = Umsatzanteil, dunkle Füllung = was vor Werbung bleibt.'),
          body: mk.length ? '<div class="od-mekko">' + mk.map(function (c) {
            var share = c.gross_revenue / mkTotal * 100, mg = N(c.net_margin_pct), nm = String(c.channel || '').replace(/^./, function (x) { return x.toUpperCase(); });
            return '<div class="od-mekko-col" style="flex-grow:' + share.toFixed(2) + '" role="img" aria-label="' + esc(nm + ': ' + t3('satışın ', 'share of sales ', 'Umsatzanteil ') + OD.pct(share) + ', ' + t3('marj ', 'margin ', 'Marge ') + (mg === null ? t3('bilinmiyor', 'unknown', 'unbekannt') : OD.pct(mg))) + '"><i style="height:' + Math.min(100, Math.max(0, mg || 0)) + '%"></i></div>';
          }).join('') + '</div><ul class="od-mekko-list">' + mk.map(function (c) {
            var mg = N(c.net_margin_pct), nm = String(c.channel || '').replace(/^./, function (x) { return x.toUpperCase(); });
            return '<li><b>' + esc(nm) + '</b><span>' + esc(t3('Satış ', 'Sales ', 'Umsatz ') + money(c.gross_revenue)) + '</span><span class="' + (mg < 0 ? 'bad' : '') + '">' + esc(mg === null ? t3('Marj bilinmiyor', 'Margin unknown', 'Marge unbekannt') : t3('Sana kalan ', 'You keep ', 'Es bleiben ') + OD.pct(mg)) + '</span></li>';
          }).join('') + '</ul>' : '',
          empty: t3('Mağazanı bağladığında satış kanalların burada karşılaştırılır.', 'Connect a store to compare your sales channels here.', 'Verbinden Sie einen Shop, um Ihre Kanäle zu vergleichen.'),
          note: t3('Rakip fiyatları bilinmiyor, bu yüzden rakip karşılaştırması gösterilmiyor.', 'Competitor prices are not known, so no competitor comparison is shown.', 'Wettbewerbspreise sind nicht bekannt, daher gibt es keinen Vergleich.'),
        }),
      };
    }

    if (dom === 'reports') {
      var rp = L.pnl, rs = N(m.net_sales), rn = N(m.net_profit), line = function (k, v, cls) { return '<div' + (cls ? ' class="' + cls + '"' : '') + '><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>'; };
      var costs = [[t3('Ürün maliyeti', 'Product cost', 'Warenkosten'), rp.total_cogs], [t3('Kargo', 'Shipping', 'Versand'), rp.total_shipping], [t3('Ödeme komisyonu', 'Payment fees', 'Zahlungsgebühren'), rp.total_gateway], [t3('Reklam', 'Advertising', 'Werbung'), rp.ad_spend]].filter(function (c) { return N(c[1]) !== null; });
      return {
        why: '',
        html: vizCard({
          title: t3('Raporunun ilk sayfası', 'The first page of your report', 'Die erste Seite Ihres Berichts'), sub: t3('İndirdiğin dosya bu rakamlarla başlar, ayrıntı tabloları arkasından gelir.', 'The file you download opens with these figures, followed by the detail tables.', 'Die Datei beginnt mit diesen Zahlen, danach folgen die Detailtabellen.'),
          body: rs !== null ? '<div class="od-paper"><header><b>' + esc(t3('İşletme özeti', 'Business summary', 'Geschäftsübersicht')) + '</b><span>' + esc(longDate(new Date().toISOString())) + '</span></header><dl class="od-ledger">' +
            line(t3('Toplam sipariş', 'All orders', 'Bestellungen gesamt'), N(m.orders) === null ? '—' : Number(rp.total_orders || m.orders).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'))) + (Number(rp.total_orders) > Number(m.orders) ? line(t3('İade edilmemiş sipariş', 'Orders not refunded', 'Nicht erstattete Bestellungen'), Number(m.orders).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'))) : '') + line(t3('Net satış', 'Net sales', 'Nettoumsatz'), money(rs)) +
            costs.map(function (c) { return line(c[0], '−\u00a0' + money(c[1])); }).join('') +
            line(t3('Katkı kârı', 'Contribution profit', 'Deckungsbeitrag'), shut('profit') ? t3('Starter ile', 'With Starter', 'Mit Starter') : rn === null ? t3('Bilinmiyor', 'Unknown', 'Unbekannt') : money(rn), 'strong') + '</dl></div>' : '',
          empty: t3('Mağazan bağlandığında raporunun özeti burada görünür. Elle girdiğin kayıtların raporu aşağıda hazır.', 'Your report summary appears here once a store is connected. A report of the records you entered is ready below.', 'Die Zusammenfassung erscheint mit verbundenem Shop. Ein Bericht Ihrer eigenen Buchungen steht unten bereit.'),
          side: '<div class="od-btns od-btns-tight">' + ['pdf', 'xlsx'].map(function (k) { return '<button type="button" class="exp2-btn exp2-btn-secondary" data-report-dl="' + k + '">' + OD.icon('down') + (k === 'pdf' ? 'PDF' : 'Excel') + '</button>'; }).join('') + '</div>',
        }),
      };
    }
    if (dom === 'stage3d') return { why: '', html: '<div id="exp2-3d-slot"></div>' };
    return { why: '', html: '' };
  }
  var OD_EMPTY_NETWORK = '<svg class="od-constellation empty" viewBox="0 0 640 220" role="img" aria-label="Customer Network Graph"><path class="od-cl-path" d="M118 116C190 60 250 60 320 96S450 170 522 116"/><circle cx="118" cy="116" r="42"/><circle cx="320" cy="96" r="42"/><circle cx="522" cy="116" r="42"/></svg>';

  function shortDay(iso) {
    try { return new Date(iso).toLocaleDateString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { day: 'numeric', month: 'short', timeZone: 'UTC' }); } catch (_) { return String(iso || ''); }
  }

  // Products by name where the store knows one; the code stays the fallback.
  function liveSkus() { var k = liveNumbers().profit.skus; return Array.isArray(k) ? k : []; }
  function productName(sku) {
    var hit = liveSkus().filter(function (x) { return x.sku === sku || x.title === sku; })[0];
    return (hit && hit.title) || sku;
  }

  // One average sale of one product, split into what each cost takes and what is left.
  function unitCard(cur) {
    var N = OD.num, list = liveSkus().filter(function (x) { return N(x.units_sold) > 0 && N(x.gross_revenue) > 0; });
    if (!list.length) return '';
    cur = cur || liveNumbers().profit.currency;
    var sel = list.filter(function (x) { return x.sku_key === STATE.unitSku; })[0] || list[0], u = sel.units_sold, per = function (v) { return N(v) === null ? null : v / u; };
    var price = per(sel.gross_revenue), left = per(sel.net_profit), money = function (v) { return fmtMoney(v, cur); };
    var parts = [[t3('Ürün maliyeti', 'Product cost', 'Warenkosten'), per(sel.total_cogs), 'cost'], [t3('Kargo', 'Shipping', 'Versand'), per(sel.shipping_alloc), 'ship'], [t3('Ödeme komisyonu', 'Payment fees', 'Zahlungsgebühren'), per(sel.gateway_alloc), 'fee']];
    var scale = Math.max(price, parts.reduce(function (a, x) { return a + (x[1] || 0); }, 0)), est = sel.cost_source !== 'manual' && sel.cost_source !== 'shopify';
    var img = /^https:\/\//.test(sel.image_url || '') ? '<img class="od-unit-photo" src="' + esc(sel.image_url) + '" alt="" loading="lazy">' : '<span class="od-unit-photo none">' + OD.icon('product') + '</span>';
    return vizCard({
      title: t3('Bir satıştan sana ne kalıyor?', 'What one sale leaves you', 'Was von einem Verkauf bleibt'), sub: t3('Bir ürün seç, ortalama satış fiyatının nereye gittiğini gör.', 'Pick a product to see where its average price goes.', 'Wählen Sie ein Produkt und sehen Sie, wohin der Preis geht.'),
      side: '<label class="od-unit-pick"><span>' + esc(t3('Ürün', 'Product', 'Produkt')) + '</span><select id="exp2-unit-sku" class="exp2-input">' + list.slice(0, 200).map(function (x) { return '<option value="' + esc(x.sku_key) + '"' + (x === sel ? ' selected' : '') + '>' + esc(x.title || x.sku) + '</option>'; }).join('') + '</select></label>',
      body: '<div class="od-unit">' + img + '<div class="od-grow"><p class="od-unit-say' + (left < 0 ? ' bad' : '') + '">' + esc(left < 0
          ? t3('Her satışta ' + money(-left) + ' zarar ediyorsun.', 'You lose ' + money(-left) + ' on every sale.', 'Sie verlieren ' + money(-left) + ' je Verkauf.')
          : t3(money(price) + ' satıştan sana ' + money(left) + ' kalıyor.', 'Of a ' + money(price) + ' sale you keep ' + money(left) + '.', 'Von ' + money(price) + ' bleiben Ihnen ' + money(left) + '.')) + '</p>' +
        '<div class="od-unit-bar" aria-hidden="true">' + parts.map(function (x) { return x[1] > 0 ? '<i class="' + x[2] + '" style="width:' + (x[1] / scale * 100).toFixed(2) + '%"></i>' : ''; }).join('') + (left > 0 ? '<i class="keep" style="width:' + (left / scale * 100).toFixed(2) + '%"></i>' : '') + '</div>' +
        '<dl class="od-unit-list">' + parts.map(function (x) { return '<div class="' + x[2] + '"><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1] === null ? t3('Bilinmiyor', 'Unknown', 'Unbekannt') : money(x[1])) + '</dd></div>'; }).join('') + '<div class="keep"><dt>' + esc(t3('Sana kalan', 'You keep', 'Es bleibt')) + '</dt><dd>' + esc(money(left)) + '</dd></div></dl></div></div>',
      note: t3(Number(u).toLocaleString('tr-TR') + ' satışın ortalaması. Reklam ve sabit giderler dahil değil.', 'Average of ' + Number(u).toLocaleString('en-US') + ' sales. Ads and fixed costs are not included.', 'Durchschnitt aus ' + Number(u).toLocaleString('de-DE') + ' Verkäufen. Ohne Werbung und Fixkosten.') + (est ? ' ' + t3('Bu ürünün maliyeti tahmini, aşağıdaki tablodan gerçek maliyeti girebilirsin.', 'The cost of this product is an estimate; enter the real cost in the table below.', 'Die Kosten sind geschätzt; tragen Sie den echten Wert unten ein.') : ''),
    });
  }

  // How long each product lasts at today's pace, against the two weeks a reorder needs.
  function stockDays() {
    var N = OD.num, SPAN = 60, list = liveSkus().filter(function (x) { return x.reorder_status !== 'not_needed' && x.stock_basis !== 'not_in_catalogue'; }).map(function (x) { return { x: x, d: N(x.inventory) !== null && x.inventory <= 0 ? 0 : N(x.days_of_stock_left) }; }).sort(function (a, b) { return (a.d === null ? 1e9 : a.d) - (b.d === null ? 1e9 : b.d); });
    if (!list.length) return '';
    var shown = STATE.stockAll ? list : list.slice(0, 8);
    return vizCard({
      title: t3('Hangi ürün kaç gün yeter?', 'How long will each product last?', 'Wie lange reicht jedes Produkt?'), sub: t3('Bugünkü satış hızıyla. Çizgi 14 günü gösterir; altındakiler için sipariş zamanı.', 'At today’s pace. The line marks 14 days; anything short of it needs a reorder.', 'Beim heutigen Tempo. Die Linie markiert 14 Tage; darunter nachbestellen.'),
      body: '<ul class="od-lasts" style="--line:' + (14 / SPAN * 100).toFixed(2) + '%">' + shown.map(function (o) {
        var nm = o.x.title || o.x.sku, tone = o.d === null ? 'none' : (o.d <= 0 ? 'out' : (o.d <= 14 ? 'low' : 'ok')), qty = N(o.x.daily_velocity) > 0 && o.d !== null && o.d <= 14 ? N(o.x.suggested_reorder_qty) : null;
        var when = o.d === null ? N(o.x.inventory) === null ? t3('Stok takibi kapalı', 'Stock not tracked', 'Bestand nicht erfasst') : t3('Satış hızı bilinmiyor', 'Pace unknown', 'Tempo unbekannt') : (o.d <= 0 ? t3('Tükendi', 'Sold out', 'Ausverkauft') : t3(Math.round(o.d) + ' gün', Math.round(o.d) + ' days', Math.round(o.d) + ' Tage'));
        return '<li class="' + tone + '"><button type="button" data-ask-q="' + esc(t3(nm + ' stoku için ne yapmalıyım?', 'What should I do about the stock of ' + nm + '?', 'Was soll ich beim Bestand von ' + nm + ' tun?')) + '"><b>' + esc(nm) + '</b><i aria-hidden="true"><u style="width:' + (o.d === null ? 0 : Math.min(100, o.d / SPAN * 100)).toFixed(1) + '%"></u></i><span>' + esc(when) + '</span><em>' + (qty > 0 ? esc(t3('≈ ' + qty + ' adet sipariş', 'order ≈ ' + qty, '≈ ' + qty + ' bestellen')) : '') + '</em></button></li>';
      }).join('') + '</ul>' + (list.length > 8 ? '<button type="button" class="exp2-btn exp2-btn-secondary" id="exp2-stock-all" aria-expanded="' + Boolean(STATE.stockAll) + '">' + esc(STATE.stockAll ? t3('Daha az göster', 'Show fewer', 'Weniger zeigen') : t3('Tüm ürünleri göster (' + list.length + ')', 'Show all products (' + list.length + ')', 'Alle Produkte zeigen (' + list.length + ')')) + '</button>' : ''),
      note: t3('Önerilen adet 30 günlük satışa göredir (tedarikçi seçiliyse teslim süresi ve yedek pay da eklenir) ve en az 3 sipariş ile 2 haftalık geçmiş ister.', 'Suggested quantities cover 30 days of sales (plus delivery time and a reserve once a supplier is set) and need at least 3 orders and 2 weeks of history.', 'Vorschläge decken 30 Verkaufstage (mit Lieferant zusätzlich Lieferzeit und Reserve) und brauchen mindestens 3 Bestellungen und 2 Wochen Verlauf.'),
    });
  }

  // Older sections keep every row and card; long tables open on demand and a short list of links leads to each part.
  var TABLE_ROWS = 10, slotWatch = null;
  function tidySlot() {
    var slot = document.getElementById('exp2-legacy-slot');
    if (!slot || STATE.view !== 'insights') return;
    slot.querySelectorAll('.exp2-table-wrap').forEach(function (wrap, i) {
      var key = STATE.insightDomain + ':' + i, open = (STATE.tablesOpen || {})[key];
      var rows = [].filter.call(wrap.querySelectorAll('tbody > tr'), function (tr) { return !tr.hidden; });
      rows.forEach(function (tr, n) { tr.classList.toggle('od-more-row', !open && n >= TABLE_ROWS); });
      var btn = wrap.nextElementSibling && wrap.nextElementSibling.classList.contains('od-table-more') ? wrap.nextElementSibling : null;
      if (rows.length <= TABLE_ROWS) { if (btn) btn.remove(); return; }
      if (!btn) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'exp2-btn exp2-btn-secondary od-table-more'; wrap.after(btn); }
      var label = open ? t3('İlk ' + TABLE_ROWS + ' satırı göster', 'Show the first ' + TABLE_ROWS + ' rows', 'Nur die ersten ' + TABLE_ROWS + ' Zeilen') : t3('Tüm satırları göster (' + rows.length + ')', 'Show all rows (' + rows.length + ')', 'Alle Zeilen zeigen (' + rows.length + ')');
      if (btn.textContent !== label) btn.textContent = label;
      btn.setAttribute('aria-expanded', String(Boolean(open)));
      btn.onclick = function () { STATE.tablesOpen = STATE.tablesOpen || {}; STATE.tablesOpen[key] = !open; tidySlot(); if (open) wrap.scrollIntoView({ block: 'nearest' }); };
    });
    var bar = document.getElementById('exp2-page-parts');
    if (!bar) return;
    var seen = {}, parts = [].filter.call(slot.querySelectorAll('h2, h3'), function (h) {
      var card = h.closest('.card, .ops-cb-card, .ops-ch-card'), tx = h.textContent.trim();
      if (!card || card.querySelector('h2, h3') !== h || (card.parentElement && card.parentElement.closest('.card, .ops-cb-card')) || !tx || seen[tx] || !h.checkVisibility()) return false;
      return (seen[tx] = true);
    });
    var sig = parts.map(function (h) { return h.textContent.trim(); }).join('|');
    if (bar.getAttribute('data-sig') === sig) return;
    bar.setAttribute('data-sig', sig);
    bar.hidden = !parts.length;
    bar.querySelector('div').innerHTML = parts.length > 1 ? parts.map(function (h, i) { return '<button type="button" data-part="' + i + '">' + esc(h.textContent.trim().replace(/\s*\([^)]*\)\s*$/, '')) + '</button>'; }).join('') : '';
    bar.querySelectorAll('[data-part]').forEach(function (b, i) {
      b.onclick = function () { var h = [].filter.call(slot.querySelectorAll('h2, h3'), function (x) { return x.textContent.trim() === sig.split('|')[i]; })[0]; if (!h) return; h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    });
  }
  function watchSlot() {
    if (slotWatch) slotWatch.disconnect();
    slotWatch = null;
    var slot = document.getElementById('exp2-legacy-slot');
    if (!slot || STATE.view !== 'insights') return;
    var due = 0;
    tidySlot();
    slotWatch = new MutationObserver(function () { if (!due) due = requestAnimationFrame(function () { due = 0; tidySlot(); }); });
    slotWatch.observe(slot, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  }

  // Every customer, told as a hundred people: how many bought once and how many came back.
  function hundred(once) {
    var back = 100 - once, dots = '';
    for (var i = 0; i < 100; i++) dots += '<i' + (i < back ? ' class="back"' : '') + '></i>';
    return '<div class="od-hundred" role="img" aria-label="' + esc(t3('Her 100 müşteriden ' + back + ' tanesi geri döndü, ' + once + ' tanesi bir kez aldı.', back + ' of every 100 customers came back, ' + once + ' bought once.', back + ' von 100 Kunden kamen wieder, ' + once + ' kauften einmal.')) + '"><div>' + dots + '</div><p><b>' + esc(t3('100 müşteriden ' + back + ' tanesi', back + ' in 100 customers', back + ' von 100 Kunden')) + '</b> ' + esc(t3('yeniden alışveriş yaptı.', 'bought again.', 'kauften erneut.')) + '</p></div>';
  }

  function abcTable(items, money) {
    if (!items.length) return '';
    return '<div class="exp2-card"><div class="od-section-head"><h2>' + esc(t3('Önce hangisini stokta tutmalı?', 'What to keep in stock first', 'Was zuerst auf Lager?')) + '</h2></div>' +
      '<div class="exp2-table-wrap"><table class="exp2-table"><thead><tr><th>' + esc(t3('Ürün', 'Product', 'Produkt')) + '</th><th>' + esc(t3('Öncelik', 'Priority', 'Priorität')) + '</th><th class="num">' + esc(t3('Ciro', 'Revenue', 'Umsatz')) + '</th><th class="num">' + esc(t3('Pay', 'Share', 'Anteil')) + '</th></tr></thead><tbody>' +
      items.slice(0, 10).map(function (it) {
        return '<tr><td><b>' + esc(productName(it.sku)) + '</b></td><td><span class="exp2-pill od-tier-' + esc(String(it.abc_tier || '').toLowerCase()) + '">' + esc(it.abc_tier) + '</span></td><td class="num">' + esc(money(it.revenue)) + '</td><td class="num">' + esc(OD.pct(it.revenue_share_pct)) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  // Interactive what-if simulator (UX-216)
  function simulatorTool() {
    var bKpi = (STATE.bundle && STATE.bundle.kpis) || {};
    if (!STATE.simTouched && Number(bKpi.expenses || 0) > 0) STATE.simFixed = Math.round(Number(bKpi.expenses));
    var p = Number(STATE.simPrice || 0), c = Number(STATE.simCost || 0), disc = Number(STATE.simDiscount || 0), fix = Number(STATE.simFixed || 0);
    var baseCM = p - c, newCM = p * (1 - disc / 100) - c;
    var reqLift = (baseCM > 0 && newCM > 0) ? ((baseCM / newCM - 1) * 100) : null;
    var beUnits = newCM > 0 ? Math.ceil(fix / newCM) : null;
    var field = function (id, label, val, extra) { return '<label class="od-field"><span>' + esc(label) + '</span><input id="' + id + '" type="number" inputmode="decimal" class="exp2-input" value="' + esc(val) + '"' + (extra || '') + '/></label>'; };
    var verdict = newCM <= 0
      ? t3('Bu indirimde her satışta zarar edersin.', 'At this discount you lose money on every sale.', 'Bei diesem Rabatt verlieren Sie an jedem Verkauf.')
      : disc > 0 && reqLift !== null
        ? t3('Aynı kârı korumak için ' + OD.pct(reqLift) + ' daha fazla satman gerekir.', 'You need to sell ' + OD.pct(reqLift) + ' more to keep the same profit.', 'Sie müssen ' + OD.pct(reqLift) + ' mehr verkaufen, um den Gewinn zu halten.')
        : t3('Bir indirim gir, etkisini gör.', 'Enter a discount to see its effect.', 'Rabatt eingeben, Wirkung sehen.');
    return '<section class="exp2-card od-viz">' +
      '<div class="od-section-head"><div class="od-grow"><h2>' + esc(verdict) + '</h2><p>' + esc(STATE.simTouched ? t3('Kendi değerlerin kullanılıyor.', 'Using your own values.', 'Mit Ihren Werten.') : t3('Örnek değerlerle başlıyor. Kendi fiyatını ve maliyetini gir.', 'Starts with example values. Enter your own price and cost.', 'Startet mit Beispielwerten. Geben Sie eigene Werte ein.')) + '</p></div></div>' +
      '<div class="od-sim"><div class="od-sim-inputs">' +
        field('exp2-sim-price', t3('Satış fiyatı', 'Price', 'Preis'), p) + field('exp2-sim-cost', t3('Ürün başına maliyet', 'Cost per unit', 'Stückkosten'), c) +
        field('exp2-sim-disc', t3('İndirim (%)', 'Discount (%)', 'Rabatt (%)'), disc, ' min="0" max="80"') + field('exp2-sim-fixed', t3('Aylık sabit gider', 'Monthly fixed costs', 'Monatliche Fixkosten'), fix) +
      '</div><div class="od-grow">' + OD.breakeven({ fixed: fix, marginNow: baseCM, marginAfter: newCM }, typedMoney) + '</div></div>' +
      '<dl class="od-ledger od-ledger-row">' +
        '<div><dt>' + esc(t3('Bugün ürün başına kalan', 'Kept per unit today', 'Heute je Stück')) + '</dt><dd>' + esc(typedMoney(baseCM)) + '</dd></div>' +
        '<div class="' + (newCM > 0 ? 'good' : 'bad') + '"><dt>' + esc(t3('İndirimden sonra kalan', 'Kept after discount', 'Nach Rabatt')) + '</dt><dd>' + esc(typedMoney(newCM)) + '</dd></div>' +
        '<div><dt>' + esc(t3('Gereken satış artışı', 'Extra sales needed', 'Nötige Mehrmenge')) + '</dt><dd>' + esc(reqLift !== null ? OD.pct(reqLift) : t3('Mümkün değil', 'Not possible', 'Nicht möglich')) + '</dd></div>' +
        '<div><dt>' + esc(t3('Başabaş adedi', 'Break-even units', 'Break-even-Menge')) + '</dt><dd>' + esc(beUnits !== null ? beUnits.toLocaleString() : '—') + '</dd></div>' +
      '</dl><p class="od-note">' + esc(t3('Birim maliyetin sabit kaldığını varsayar; mevsim ve talep değişimini hesaba katmaz.', 'Assumes unit cost stays constant; does not model season or demand shifts.', 'Nimmt konstante Stückkosten an; ohne Saison- oder Nachfrageeffekte.')) + '</p>' + vizMeta + '</section>';
  }

  function renderInsights() {
    var dom = STATE.insightDomain || 'financial';
    var activeGroupId = groupForDomain(dom);
    STATE.insightGroup = activeGroupId;
    var isDemo = Boolean(STATE.bundle && STATE.bundle.is_demo);
    var d = STATE.insightCache[dom];
    var meta = getModuleMeta(dom), fam = OD.family(dom);
    var pinned = getPins().indexOf(dom) >= 0;

    // One menu: every analysis in sight on a wide screen; on a phone the four areas and the open area's analyses.
    var explorerHtml = '<nav class="od-explorer exp2-cat-explorer" aria-label="' + esc(t3('Analizler', 'Insights', 'Analysen')) + '">' + INSIGHT_GROUPS.map(function (grp) {
      var on = grp.id === activeGroupId;
      return '<div class="od-cluster' + (on ? ' active' : '') + '"><button type="button" class="exp2-cat-group' + (on ? ' active' : '') + '" data-ins-group="' + grp.id + '" aria-pressed="' + on + '">' + esc(grp.title()) + '</button>' +
        '<div class="exp2-subtabs">' + grp.tabs.map(function (tid) {
          return '<button type="button" class="exp2-subtab' + (dom === tid ? ' active' : '') + '" data-fam="' + OD.family(tid) + '" data-ins-tab="' + tid + '"' + (dom === tid ? ' aria-current="page"' : '') + '>' + OD.icon(tid) + esc(getModuleMeta(tid).title) + '</button>';
        }).join('') + '</div></div>';
    }).join('') + '</nav>';

    var head = '<header class="od-page-head" data-fam="' + fam + '"><span class="od-badge od-badge-lg">' + OD.icon(dom) + '</span>' +
      '<div class="od-grow"><h1 class="exp2-h1">' + esc(meta.title) + '</h1><p class="exp2-subtitle">' + esc(meta.desc) + '</p></div>' +
      (dom !== 'stage3d' ? '<div class="od-head-side">' + (d ? sourceBadge(isDemo ? 'demo' : d.data_state) : '') + '<button type="button" class="exp2-pin-btn' + (pinned ? ' pinned' : '') + '" aria-pressed="' + pinned + '" data-pin-toggle="' + esc(dom) + '">' + OD.icon('pin') + esc(pinned ? t3('Sabitlendi', 'Pinned', 'Angeheftet') : t3('Sabitle', 'Pin', 'Anheften')) + '</button></div>' : '') +
    '</header>';

    if (dom === 'stage3d') return explorerHtml + head + insightVisual(dom, null).html + chartMeta(dom, { metrics: {} }) + '<div id="exp2-legacy-slot"></div>';

    if (shut(DOOR_OF[dom])) {
      setTimeout(function () { if (dom === 'financial') window.OPS_DOORS.records(doorTools(fam, meta)); }, 0);
      return explorerHtml + head + window.OPS_DOORS.insight(dom, doorTools(fam, meta)) + (dom === 'forecasting' ? '<div id="exp2-legacy-slot" data-fam="' + fam + '"></div>' : '');
    }
    vizMeta = chartMeta(dom, d);
    var viz = insightVisual(dom, d);
    vizMeta = '';
    var answers = d
      ? '<section class="od-answers">' +
          '<div><h3>' + esc(t3('Ne oluyor?', 'What is happening?', 'Was passiert?')) + '</h3><p class="lead">' + esc(humanText(d.what_happened)) + '</p></div>' +
          '<div><h3>' + esc(t3('Neden oluyor?', 'Why?', 'Warum?')) + '</h3><p>' + esc(viz.why || humanText(d.why_it_matters)) + '</p></div>' +
          '<div class="next"><h3>' + esc(t3('Şimdi ne yapmalısın?', 'What should you do now?', 'Was jetzt tun?')) + '</h3><p>' + esc(humanText(d.recommended_action)) + '</p>' +
            '<div class="od-btns">' +
              '<button type="button" class="exp2-btn exp2-btn-primary" data-create-action-title="' + esc(meta.title + ': ' + humanText(d.recommended_action).slice(0, 60)) + '" data-create-action-cat="' + esc(dom === 'tax' ? 'Risk' : 'Profit') + '" data-create-action-sug="' + esc(humanText(d.recommended_action)) + '">' + OD.icon('plus') + esc(t3('Aksiyonlarıma ekle', 'Add to my actions', 'Zu Aktionen')) + '</button>' +
              '<button type="button" class="exp2-btn exp2-btn-secondary" data-ask-q="' + esc(meta.title + ': ' + humanText(d.what_happened)) + '">' + OD.icon('ask') + esc(t3('OPS’a sor', 'Ask OPS', 'OPS fragen')) + '</button>' +
            '</div></div>' +
          '<details><summary>' + esc(t3('Nasıl hesaplandı?', 'How was this calculated?', 'Wie wurde das berechnet?')) + '</summary>' + (viz.why && d.why_it_matters ? '<p>' + esc(humanText(d.why_it_matters)) + '</p>' : '') + methodHtml(d.how_calculated) + '</details>' +
        '</section>'
      : STATE.insightFailed[dom]
      ? '<section class="od-answers"><div><h3>' + esc(t3('Bu analiz şu anda açılamadı', 'This analysis could not be opened right now', 'Diese Analyse konnte gerade nicht geöffnet werden')) + '</h3><p>' + esc(healthText({ issue: STATE.insightFailed[dom] })[0]) + '.</p><button type="button" class="exp2-btn exp2-btn-secondary" id="exp2-insight-retry">' + OD.icon('refresh') + esc(t3('Yeniden dene', 'Try again', 'Erneut versuchen')) + '</button></div></section>'
      : '<section class="od-answers" aria-busy="true"><div class="exp2-skeleton" style="width:70%"></div><div class="exp2-skeleton" style="width:45%"></div><div class="exp2-skeleton" style="width:60%"></div></section>';

    var plan = dom === 'simulator' && window.OPS_PLAN ? window.OPS_PLAN.render({
      apiGet: apiGet, apiSend: apiSend, t3: t3, esc: esc, lang: lang, renderMain: renderMain, live: function () { return liveNumbers().profit; },
      addAction: function (a) { safeRun(async function () { var made = await apiSend('POST', '/exp2/actions', a); await refreshBundle(); navigate('actions', { actionId: made.action && made.action.id }); }, t3('Aksiyon eklendi.', 'Action added.', 'Aktion hinzugefügt.')); },
    }) : '';
    var statement = dom === 'financial' && window.OPS_STATEMENT ? window.OPS_STATEMENT.render({ apiGet: apiGet, apiSend: apiSend, t3: t3, esc: esc, lang: lang }) + (window.OPS_ORDERS ? window.OPS_ORDERS.render({ apiGet: apiGet, t3: t3, esc: esc, lang: lang }) : '')
      : dom === 'inventory' && window.OPS_SUPPLY ? window.OPS_SUPPLY.render({ apiGet: apiGet, apiSend: apiSend, t3: t3, esc: esc, lang: lang, live: liveSkus })
      : (dom === 'customer' || dom === 'marketing') && window.OPS_CUSTOMER_VALUE ? window.OPS_CUSTOMER_VALUE[dom === 'customer' ? 'customers' : 'ads']({ t3: t3, esc: esc, lang: lang, live: liveNumbers().profit }) : '';
    return explorerHtml + head + plan + '<div class="od-insight' + (viz.html ? '' : ' solo') + '" data-fam="' + fam + '">' + (viz.html ? '<div class="od-insight-viz">' + viz.html + '</div>' : '') + answers + '</div>' + statement +
      (LEGACY_MOUNT_MAP['insights:' + dom] ? '<nav id="exp2-page-parts" class="od-parts" aria-label="' + esc(t3('Bu sayfada', 'On this page', 'Auf dieser Seite')) + '" hidden><h2>' + esc(t3('Ayrıntılar ve araçlar', 'Details and tools', 'Details und Werkzeuge')) + '</h2><div></div></nav>' : '') +
      '<div id="exp2-legacy-slot" data-fam="' + fam + '"></div>';
  }

  function doorTools(fam, meta) {
    return { fam: fam, title: meta.title, OD: OD, sampleMoney: typedMoney, money: function (v, c) { return fmtMoney(v, c); }, apiGet: apiGet, apiSend: apiSend };
  }

  // Method details in plain words; the full calculation data stays available as a file.
  function methodHtml(hc) {
    if (!hc || typeof hc !== 'object') return '';
    var vm = hc.validation_metrics || {}, rows = '', cur = liveNumbers().profit.currency;
    var add = function (k, v) { if (v !== null && v !== undefined && v !== '') rows += '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>'; };
    add(t3('Hesap', 'Calculation', 'Berechnung'), hc.formula && humanText(hc.formula));
    var lineName = { gross_revenue: t3('Brüt satış', 'Gross sales', 'Bruttoumsatz'), refunds: t3('İadeler', 'Refunds', 'Erstattungen'), net_sales: t3('Net satış', 'Net sales', 'Nettoumsatz'), product_costs: t3('Ürün maliyeti', 'Product costs', 'Warenkosten'), shipping: t3('Kargo', 'Shipping', 'Versand'), payment_fees: t3('Ödeme ve pazaryeri kesintisi', 'Payment and marketplace fees', 'Zahlungs- und Marktplatzgebühren'), ads: t3('Reklam', 'Ads', 'Werbung'), contribution: t3('Katkı kârı', 'Contribution profit', 'Deckungsbeitrag') };
    var basisName = { estimated: t3('tahmini', 'estimated', 'geschätzt'), partly_estimated: t3('kısmen tahmini', 'partly estimated', 'teils geschätzt'), unknown: t3('kaynağı bilinmiyor', 'source unknown', 'Herkunft unbekannt') };
    var exact = function (v, c) { return Number(v).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + c; };
    (hc.lines || []).forEach(function (l) {
      var known = l.amount !== null && l.amount !== undefined;
      add(lineName[l.key] || l.key, (known ? exact(l.amount, hc.currency) : t3('Bilinmiyor', 'Unknown', 'Unbekannt')) + (known && basisName[l.basis] && l.key !== 'ads' ? ' (' + basisName[l.basis] + ')' : '') + (l.notes && l.notes.length ? '. ' + l.notes.join(' ') : ''));
    });
    if (hc.methodology) add(t3('Yöntem', 'Method', 'Methode'), t3('Son 7 günün ortalaması alınır, geçmişteki her gün için ayrı ayrı sınanır.', 'The average of the last 7 days, tested against each past day.', 'Durchschnitt der letzten 7 Tage, an jedem vergangenen Tag geprüft.'));
    add(t3('Öncelik grupları', 'Priority groups', 'Prioritätsgruppen'), hc.abc_note);
    add(t3('Maliyetler', 'Costs', 'Kosten'), hc.cogs_note);
    add(t3('Ülke', 'Country', 'Land'), hc.jurisdiction);
    add(t3('Vergi yılı', 'Tax year', 'Steuerjahr'), hc.tax_year);
    add(t3('Kapsanan gün', 'Days covered', 'Erfasste Tage'), hc.sales_window_days ? Math.round(hc.sales_window_days) : hc.days_available);
    if (OD.num(vm.mae) !== null) add(t3('Günlük ortalama sapma', 'Average daily miss', 'Mittlere Tagesabweichung'), fmtMoney(vm.mae, cur));
    add(t3('Sınırı', 'Limitation', 'Einschränkung'), hc.limitation);
    return (rows ? '<dl class="od-method">' + rows + '</dl><button type="button" class="exp2-btn exp2-btn-sm od-method-file" data-method-file>' + OD.icon('down') + esc(t3('Bu hesabı indir (JSON)', 'Download this calculation (JSON)', 'Diese Berechnung laden (JSON)')) + '</button>' : '');
  }

  // ── OPS CIRCLE 2.0: SOCIAL FOUNDERS COMMUNITY + OPT-IN CHALLENGES ──
  // OPS Circle has its own files (ops-circle.js, ops-circle.css); this is all it needs from the shell.
  function renderCommunity() {
    return window.OPS_CIRCLE.render({ apiGet: apiGet, apiSend: apiSend, t3: t3, esc: esc, lang: lang, token: token, pageHead: pageHead, state: STATE, renderMain: renderMain });
  }

  // ── UX-219 & UX-220: SETTINGS HUB ──
  function segmented(key, label, hint, options, value) {
    return '<div class="od-pref"><div class="od-grow"><b id="od-pref-' + key + '">' + esc(label) + '</b><small>' + esc(hint) + '</small></div><div class="od-seg" role="group" aria-labelledby="od-pref-' + key + '">' + options.map(function (o) {
      return '<button type="button" data-pref="' + key + '" data-pref-value="' + o[0] + '" aria-pressed="' + (o[0] === value) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div></div>';
  }
  function setPref(key, value) {
    var sel = key === 'language' ? document.querySelector('header.top [data-language]') : (key === 'currency' ? document.querySelector('header.top [data-fx-select]') : null);
    if (sel) { sel.value = value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    if (key === 'theme') { applyTheme(value, value !== 'system'); if (value === 'system' && token()) apiSend('POST', '/exp2/preferences', { preferred_theme: 'system' }).catch(function () {}); }
    STATE.prefSaid = Date.now();
    renderMain(true);
    var again = document.querySelector('[data-pref="' + key + '"][aria-pressed="true"]');
    if (again) again.focus({ preventScroll: true });
  }

  // All stores together or one of them: the same choice for the overview and every analysis.
  function renderStorePick() {
    var L = window.opsStoreList && window.opsStoreList();
    if (!L || (L.channels || []).length < 2 || ['overview', 'insights'].indexOf(STATE.view) < 0) return '';
    var names = { shopify: 'Shopify', trendyol: 'Trendyol', amazon: 'Amazon', etsy: 'Etsy', hepsiburada: 'Hepsiburada', woocommerce: 'WooCommerce' }, rows = (L.parts && L.parts.rows) || [], cur = L.parts && L.parts.currency;
    var one = function (key, name, sub) {
      var on = L.selected === key;
      return '<button type="button" data-pick-shop="' + esc(key) + '" aria-pressed="' + on + '"><b>' + esc(name) + '</b><small>' + esc(sub) + '</small></button>';
    };
    return '<section class="od-stores" aria-label="' + esc(t3('Mağaza seçimi', 'Choose a store', 'Shop wählen')) + '"><div class="od-stores-row">' + one('', t3('Tüm mağazalar', 'All stores', 'Alle Shops'), t3(L.channels.length + ' mağaza birlikte', L.channels.length + ' stores together', L.channels.length + ' Shops zusammen')) +
      L.channels.map(function (c) {
        var part = rows.filter(function (r) { return r.key === c.key; })[0], name = String(c.label || c.channel).split(/\s*·\s*/).slice(1).join(' ').replace(/\.myshopify\.com$/, '');
        // A store without a figure of its own says which platform it is; it is not shown as zero.
        return one(c.key, name || names[c.channel] || c.channel, part ? fmtMoney(part.gross_revenue, cur) + ' · ' + OD.orders(part.total_orders, part.orders) : names[c.channel] || c.channel);
      }).join('') + '</div>' +
      (L.selected ? '<p class="od-note">' + esc(t3('Satış, kâr, ürün ve müşteri rakamları yalnız bu mağazanın. Hedefler, aksiyonlar, planlama ve vergi bütün işletmen içindir.', 'Sales, profit, products and customers are this store only. Goals, actions, planning and tax are for your whole business.', 'Umsatz, Gewinn, Produkte und Kunden gelten nur für diesen Shop. Ziele, Aktionen, Planung und Steuern gelten für Ihr ganzes Geschäft.')) + '</p>' : '') + '</section>';
  }

  // The stores of this account, one row each: the connection list knows most, the figures fill in while it is unread.
  function storeRows(h, conn) {
    var word = window.opsStoreActions ? window.opsStoreActions.scopeNames() : {};
    var off = function (channel) { return h.state === 'error' && (!(h.failing || []).length || h.failing.some(function (c) { return c.channel === channel; })); };
    var state = function (channel, status, reauth) {
      if (status !== 'connected') return ['bad', t3('Bağlantı kesik', 'Disconnected', 'Getrennt')];
      if (reauth) return ['warn', t3('İzin yenilenmeli', 'Permission needs renewing', 'Freigabe erneuern')];
      if (off(channel)) return ['bad', t3('Veri alınamıyor', 'No data arriving', 'Keine Daten')];
      return h.state === 'demo' ? ['', t3('Örnek', 'Sample', 'Beispiel')] : ['ok', t3('Bağlı', 'Connected', 'Verbunden')];
    };
    var num = function (v) { return Number(v).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')); };
    var rows = conn.stores.map(function (s) {
      var codes = String(s.scope || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      // What the last read really brought back. A granted permission alone proves nothing.
      var got = liveNumbers().profit.shopify_read, read = got && got.domain === s.domain ? got : null, may = s.has_customer_scope && s.customers_auth_ok !== false;
      var people = !may ? false : h.state === 'demo' ? true : !read ? null : read.customers === 'named' || read.customers === 'counts_only';
      return { channel: 'shopify', platform: 'Shopify', name: s.domain, domain: s.domain, linked: Boolean(s.linked_at) && s.status === 'connected', live: s.status === 'connected', when: s.last_synced_at || (read && read.at), state: state('shopify', s.status, s.needs_reauth),
        reads: [[t3('Siparişler', 'Orders', 'Bestellungen'), s.has_orders_scope], [t3('Ürünler ve stok', 'Products and stock', 'Produkte und Bestand'), s.has_products_scope], [t3('Müşteri sayıları', 'Customer counts', 'Kundenzahlen') + (people && read && read.customers_count !== null ? ': ' + num(read.customers_count) : ''), people]],
        tech: codes.map(function (c) { return (word[c] ? word[c] + ': ' : '') + c; }) };
    }).concat(conn.marketplaces.map(function (m) {
      return { channel: m.channel, platform: m.channel_name || m.channel, name: m.store_label || m.store_identifier || '', id: m.id, live: true, when: m.last_synced_at, state: m.last_error ? ['bad', t3('Veri alınamıyor', 'No data arriving', 'Keine Daten')] : state(m.channel, m.status || 'connected', false),
        note: m.last_synced_at ? t3('Son eşitlemede ' + num(m.last_orders_count || 0) + ' sipariş, ' + num(m.last_products_count || 0) + ' ürün', num(m.last_orders_count || 0) + ' orders and ' + num(m.last_products_count || 0) + ' products in the last sync', num(m.last_orders_count || 0) + ' Bestellungen, ' + num(m.last_products_count || 0) + ' Produkte beim letzten Abgleich') : '',
        tech: [m.credential_hint, m.currency, m.last_error].filter(Boolean) };
    }));
    (h.shops || []).forEach(function (c) {
      if (c.channel === 'shopify' ? conn.stores.length : (conn.marketplaces.length && !conn.marketplacesUnread)) return;
      var parts = String(c.label || c.channel).split(/\s*·\s*/);
      rows.push({ channel: c.channel, platform: parts[0], name: parts.slice(1).join(', '), live: false, state: state(c.channel, 'connected', false) });
    });
    return rows;
  }
  function renderStoreRow(r) {
    var pill = '<span class="od-state' + (r.state[0] ? ' ' + r.state[0] : '') + '">' + esc(r.state[1]) + '</span>';
    var when = r.when && !isNaN(Date.parse(r.when)) ? t3('Son eşitleme: ', 'Last synced: ', 'Letzter Abgleich: ') + clock(Date.parse(r.when)) : '';
    var act = function (what, label, cls) { return '<button type="button" class="exp2-btn exp2-btn-sm ' + cls + '" data-shop-act="' + what + '" data-shop-ref="' + esc(r.id || r.domain) + '" data-shop-name="' + esc(r.platform + ' · ' + r.name) + '">' + esc(label) + '</button>'; };
    var buttons = '';
    if (r.live && (r.id || r.domain)) buttons += act(r.id ? 'analyze-mp' : 'analyze', t3('Şimdi analiz et', 'Analyse now', 'Jetzt analysieren'), 'exp2-btn-secondary');
    if (r.domain) buttons += act('reconnect', t3('Yeniden bağlan', 'Reconnect', 'Neu verbinden'), 'exp2-btn-tertiary');
    if (r.linked) buttons += STATE.dropShop === r.domain ? act('detach', t3('Evet, mağazayı ayır', 'Yes, take it out', 'Ja, Shop lösen'), 'od-danger') + act('keep', t3('Vazgeç', 'Cancel', 'Abbrechen'), 'exp2-btn-tertiary') : act('ask-drop', t3('Çalışma alanından ayır', 'Take out of workspace', 'Aus Arbeitsbereich lösen'), 'exp2-btn-tertiary');
    if (r.id) buttons += STATE.dropShop === String(r.id) ? act('drop', t3('Evet, bağlantıyı kes', 'Yes, disconnect', 'Ja, trennen'), 'od-danger') + act('keep', t3('Vazgeç', 'Cancel', 'Abbrechen'), 'exp2-btn-tertiary') : act('ask-drop', t3('Bağlantıyı kes', 'Disconnect', 'Trennen'), 'exp2-btn-tertiary');
    return '<li><div class="od-shop-top"><span class="od-badge">' + OD.icon('product') + '</span><div class="od-grow"><b>' + esc(r.name || r.platform) + '</b><small>' + esc([r.platform, when].filter(Boolean).join(' · ')) + '</small></div>' + pill + '</div>' +
      (r.reads ? '<div class="od-reads" role="group" aria-label="' + esc(t3('OPS neleri okuyabiliyor?', 'What can OPS read?', 'Was darf OPS lesen?')) + '">' + r.reads.map(function (x) { return '<span class="' + (x[1] ? 'yes' : x[1] === null ? 'wait' : 'no') + '">' + (x[1] === null ? '' : OD.icon(x[1] ? 'check' : 'close')) + esc(x[0]) + (x[1] ? '' : ' <small>' + esc(x[1] === null ? t3('henüz okunmadı', 'not read yet', 'noch nicht gelesen') : t3('okunamıyor', 'not available', 'nicht lesbar')) + '</small>') + '</span>'; }).join('') + '</div>' : '') +
      (r.note ? '<p>' + esc(r.note) + '</p>' : '') +
      (buttons ? '<div class="od-btns">' + buttons + '</div>' : '') +
      (r.tech && r.tech.length ? '<details id="od-shop-tech-' + esc(r.id || r.domain) + '"><summary>' + esc(t3('Teknik ayrıntı', 'Technical details', 'Technische Details')) + '</summary><p>' + r.tech.map(esc).join('<br>') + '</p></details>' : '') + '</li>';
  }
  // The one place that says which stores are linked, how fresh they are, what OPS may read and what to do next.
  function storeSummary() {
    var p = liveNumbers().profit, h = storeHealth();
    var conn = (window.opsGetConnectionSnapshot && window.opsGetConnectionSnapshot()) || { stores: [], marketplaces: [] };
    var loading = h.state === 'checking' || (h.state === 'demo' && !p.connected_channels && !h.issue);
    var rows = loading ? [] : storeRows(h, conn);
    var title, note = '', main = '';
    var primary = function (attr, label) { return '<button type="button" class="exp2-btn exp2-btn-primary" ' + attr + '>' + esc(label) + '</button>'; };
    var retry = function (cls) { return '<button type="button" class="exp2-btn ' + cls + '" data-sync-retry' + (STATE.syncBusy ? ' disabled' : '') + '>' + OD.icon('refresh') + esc(STATE.syncBusy ? t3('Yenileniyor…', 'Refreshing…', 'Wird aktualisiert…') : h.issue || h.state === 'unknown' ? t3('Yeniden dene', 'Try again', 'Erneut versuchen') : t3('Verileri yenile', 'Refresh data', 'Daten aktualisieren')) + '</button>'; };
    var renew = rows.filter(function (r) { return r.domain && r.state[0]; }).concat(rows.filter(function (r) { return r.domain; }))[0];
    var renewBtn = renew ? primary('data-shop-act="reconnect" data-shop-ref="' + esc(renew.domain) + '"', t3('Shopify iznini yenile', 'Renew Shopify permission', 'Shopify-Freigabe erneuern')) : '';
    if (loading) title = t3('Mağaza bağlantın kontrol ediliyor…', 'Checking your store connection…', 'Ihre Shop-Verbindung wird geprüft…');
    else if (h.state === 'demo' && !h.issue) {
      title = t3('Örnek mağaza verisi', 'Sample store data', 'Beispieldaten');
      note = t3('Demodasın. Gerçek hesabın ve bağlı mağazaların bu ekranda yer almaz.', 'You are in the demo. Your real account and stores are not part of this screen.', 'Sie sind in der Demo. Ihr echtes Konto und Ihre Shops sind hier nicht enthalten.');
      main = primary('data-shop-act="connect"', t3('Kendi mağazanı bağla', 'Connect your own store', 'Eigenen Shop verbinden'));
    } else if (h.state === 'none') {
      title = t3('Henüz bağlı mağaza yok', 'No store connected yet', 'Noch kein Shop verbunden');
      note = t3('Bağladığında siparişlerin, ürünlerin ve stokların okunur, mağazanda hiçbir şey değiştirilmez.', 'Once connected, OPS reads your orders, products and stock and changes nothing in your store.', 'OPS liest Bestellungen, Produkte und Bestand und ändert nichts in Ihrem Shop.');
      main = primary('data-shop-act="connect"', t3('Shopify mağazanı bağla', 'Connect your Shopify store', 'Shopify-Shop verbinden'));
    } else if (h.state === 'unknown') {
      title = t3('Mağaza bağlantıların okunamadı', 'Your store connections could not be read', 'Shop-Verbindungen konnten nicht gelesen werden');
      note = t3('Bu, mağazan olmadığı anlamına gelmez.', 'This does not mean you have no store.', 'Das heißt nicht, dass kein Shop verbunden ist.');
      main = retry('exp2-btn-primary');
    } else if (h.issue) {
      var text = healthText(h);
      title = text[0]; note = text[1];
      main = h.reauth && renewBtn ? renewBtn + retry('exp2-btn-secondary') : retry('exp2-btn-primary');
    } else if (h.state === 'reauth') {
      title = t3('Mağaza izni yenilenmeli', 'The store permission needs renewing', 'Shop-Berechtigung erneuern');
      note = t3('OPS bazı verileri okuyamıyor. İzni Shopify’da bir kez onayladığında düzelir.', 'OPS cannot read some of your data. Approving it once in Shopify fixes this.', 'OPS kann einige Daten nicht lesen. Eine Bestätigung in Shopify behebt das.');
      main = renewBtn || retry('exp2-btn-primary');
    } else {
      var live = rows.filter(function (r) { return r.state[0] !== 'bad'; }).length;
      title = live > 1 ? t3(live + ' mağazan bağlı', live + ' stores connected', live + ' Shops verbunden') : t3('Mağazan bağlı', 'Your store is connected', 'Ihr Shop ist verbunden');
      note = p.freshness_at ? t3('Rakamların ' + clock(p.freshness_at) + ' tarihli.', 'Your figures are from ' + clock(p.freshness_at) + '.', 'Ihre Zahlen sind vom ' + clock(p.freshness_at) + '.') : '';
      main = retry('exp2-btn-primary');
    }
    var unread = h.state !== 'unknown' && (conn.state === 'error' || conn.marketplacesUnread)
      ? '<p class="od-shops-unread">' + esc(t3('Bağlantı listen şu anda tam okunamadı. Burada görmediğin bir mağaza, mağazan olmadığı anlamına gelmez.', 'Your connection list could not be read completely. A store missing here does not mean you have no store.', 'Ihre Verbindungsliste konnte nicht vollständig gelesen werden. Fehlt hier ein Shop, heißt das nicht, dass er nicht verbunden ist.')) + '</p>' : '';
    var q = conn.channelQuota || {}, used = conn.stores.filter(function (s) { return s.status === 'connected'; }).length + conn.marketplaces.length, max = Number(q.max_stores) || 0;
    var paying = conn.stores.filter(function (s) { return s.status === 'connected' && s.billing_provider === 'shopify' && s.billing_status === 'active' && s.billing_plan && s.billing_plan !== 'free'; });
    var twoPlans = paying.length > 1 ? '<p class="od-shops-unread">' + esc(t3(paying.length + ' mağazanda ayrı ayrı ücretli OPS paketi var. Ortak çalışma alanında yalnız en yükseği geçerli. Fazla olanı o mağazanın Shopify yönetiminden iptal edebilirsin.', paying.length + ' of your stores each pay for an OPS plan. The shared workspace uses only the highest one. You can cancel the other in that store’s Shopify admin.', paying.length + ' Ihrer Shops zahlen je einen OPS-Tarif. Im gemeinsamen Arbeitsbereich zählt nur der höchste. Den anderen können Sie im Shopify-Admin des Shops kündigen.')) + '</p>' : '';
    var plan = conn.state === 'ready' && max && h.state !== 'demo'
      ? '<div class="od-shops-plan"><span>' + esc(t3('Paketinde ' + max + ' mağaza hakkı var, ' + used + ' tanesi kullanılıyor.', 'Your plan covers ' + max + (max === 1 ? ' store' : ' stores') + ', ' + used + ' in use.', 'Ihr Tarif umfasst ' + max + (max === 1 ? ' Shop' : ' Shops') + ', ' + used + ' in Nutzung.')) + '</span><button type="button" class="exp2-btn exp2-btn-sm exp2-btn-tertiary" data-shop-act="plans">' + esc(t3('Paketleri gör', 'See plans', 'Tarife ansehen')) + '</button></div>' : '';
    return '<section class="exp2-card od-shops" data-store-state="' + h.state + '"><div class="od-shops-head"><div class="od-grow"><h2>' + esc(title) + '</h2>' + (note ? '<p>' + esc(note) + '</p>' : '') + '</div>' + (main ? '<div class="od-btns">' + main + '</div>' : '') + '</div>' +
      unread + (rows.length ? '<ul class="od-shop-list">' + rows.map(renderStoreRow).join('') + '</ul>' : '') + twoPlans + plan + '</section>' + linkCard(h, q, used, max);
  }
  // Another Shopify store joins with a one-time code: made here, typed in on the OPS page inside that store's admin.
  function linkCard(h, q, used, max) {
    if (h.state === 'demo' || !token()) return '';
    var c = STATE.linkCode || {}, live = c.code && Date.parse(c.expires_at) > Date.now(), full = max && used >= max;
    return '<section class="exp2-card od-join"><div class="od-section-head"><div class="od-grow"><h2>' + esc(t3('Başka bir Shopify mağazanı ekle', 'Add another Shopify store', 'Weiteren Shopify-Shop hinzufügen')) + '</h2><p>' + esc(t3('Mağaza limiti, analiz hakkı ve raporlar tek çalışma alanında toplanır.', 'Store limit, analyses and reports come together in one workspace.', 'Shop-Limit, Analysen und Berichte laufen in einem Arbeitsbereich zusammen.')) + '</p></div></div>' +
      '<ol class="od-join-steps"><li>' + esc(t3('Eklemek istediğin mağazanın Shopify yönetiminde OPS’u aç.', 'Open OPS in the Shopify admin of the store you want to add.', 'Öffnen Sie OPS im Shopify-Admin des neuen Shops.')) + '</li><li>' + esc(t3('“Ortak çalışma alanı” bölümüne buradaki kodu yaz.', 'Enter the code from here under “Shared workspace”.', 'Geben Sie den Code unter „Gemeinsamer Arbeitsbereich“ ein.')) + '</li><li>' + esc(t3('Açılan çalışma alanını kontrol edip onayla.', 'Check the workspace shown and confirm.', 'Prüfen und bestätigen Sie den Arbeitsbereich.')) + '</li></ol>' +
      (full ? '<p class="od-note"><b>' + esc(t3('Mağaza hakkın dolu (' + used + '/' + max + '). Eklediğin mağazanın kendi Shopify paketi daha büyük değilse önce paketini yükselt.', 'Your stores are full (' + used + ' of ' + max + '). Unless the new store brings a bigger Shopify plan, upgrade first.', 'Ihre Shops sind voll (' + used + ' von ' + max + '). Bringt der neue Shop keinen größeren Shopify-Tarif mit, erweitern Sie zuerst.')) + '</b></p>' : '') +
      (live ? '<p class="od-join-code"><output>' + esc(c.code) + '</output><small>' + esc(t3('Tek kullanımlık. ' + new Date(c.expires_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) + ' saatine kadar geçerli.', 'Works once, until ' + new Date(c.expires_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) + '.', 'Einmal gültig, bis ' + new Date(c.expires_at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr.')) + '</small></p>' : '') +
      (c.failed ? '<p class="od-note" role="alert">' + esc(c.failed) + '</p>' : '') +
      '<p class="od-note">' + esc(t3('Kodu yalnız kendi mağazanda kullan. Bağlanan mağazanın Shopify yönetiminde OPS’u açabilen herkes bu çalışma alanının tamamını görür.', 'Use the code only in your own store. Anyone who can open OPS in the linked store’s admin will see this whole workspace.', 'Nutzen Sie den Code nur im eigenen Shop. Wer OPS im Admin des verknüpften Shops öffnen kann, sieht diesen ganzen Arbeitsbereich.')) + '</p>' +
      '<div class="od-btns"><button type="button" class="exp2-btn exp2-btn-secondary" data-shop-act="link-code"' + (c.busy ? ' disabled' : '') + '>' + esc(live ? t3('Yeni kod oluştur', 'Create a new code', 'Neuen Code erstellen') : t3('Bağlantı kodu oluştur', 'Create a link code', 'Code erstellen')) + '</button></div></section>';
  }
  function storeAct(what, ref, name) {
    var A = window.opsStoreActions;
    if (what === 'plans') { navigate('settings', { settingTab: 'billing' }); return; }
    if (!A) return;
    if (what === 'ask-drop' && A.guide()) return; // the sample store explains instead of asking
    if (what === 'ask-drop' || what === 'keep') { STATE.dropShop = what === 'keep' ? '' : String(ref); renderMain(true); return; }
    if (what === 'detach') { STATE.dropShop = ''; A.detach(ref); renderMain(true); }
    else if (what === 'link-code') { STATE.linkCode = { busy: true }; renderMain(true); A.linkCode().then(function (d) { STATE.linkCode = d; }, function (e) { STATE.linkCode = { failed: e.message }; }).then(function () { renderMain(true); }); }
    else if (what === 'drop') { STATE.dropShop = ''; A.disconnect(ref); renderMain(true); }
    else if (what === 'connect') A.connectShopify();
    else if (what === 'reconnect') A.reconnect(ref);
    else if (what === 'analyze') A.analyzeShopify(ref);
    else if (what === 'analyze-mp') A.analyzeMarketplace(ref, name);
  }

  // Analyses of this month: what is left, what one costs, and where rights and bonuses came from and went.
  function loadRights() {
    var asked = token();
    if (!asked || (STATE.rights && STATE.rights.busy)) return;
    STATE.rights = { of: asked, busy: true, data: STATE.rights && STATE.rights.of === asked ? STATE.rights.data : null };
    apiGet('/auth/analysis-rights').then(function (d) { STATE.rights = { of: asked, data: d, at: Date.now() }; }, function () { STATE.rights = { of: asked, failed: true, at: Date.now() }; }).then(function () {
      if (STATE.view === 'settings' && STATE.settingTab === 'billing') renderMain(true);
    });
  }
  function rightsCard() {
    if (!STATE.rights || STATE.rights.of !== token()) { STATE.rights = null; loadRights(); }
    else if (STATE.rights.at && Date.now() - STATE.rights.at > 60000) loadRights();
    var R = STATE.rights || {}, r = R.data, costs = window.OPS_PLANS.costs;
    var head = function (title, sub) { return '<section class="exp2-card od-rights"><div class="od-section-head"><div class="od-grow"><h2>' + esc(title) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div></div>'; };
    var free = '<p class="od-note">' + esc(t3('Ana sayfa, veri yenileme, finans ve stok ekranları hak kullanmaz. Bir mağaza analizi ' + costs.analysis + ' hak kullanır. Başarısız analizin hakkı iade edilir.', 'The overview, data refresh, finance and stock use nothing. One store analysis uses ' + costs.analysis + '. A failed analysis is given back.', 'Übersicht, Aktualisierung, Finanzen und Bestand kosten nichts. Eine Shop-Analyse nutzt ' + costs.analysis + '. Fehlgeschlagene Analysen werden zurückgegeben.')) + '</p>';
    var mine = t3('Analiz hakların', 'Your analyses', 'Ihre Analysen');
    if (r && r.is_demo) return head(mine, t3('Demoda hak sayılmaz. Kendi hesabında kalan hakkın ve geçmişin burada görünür.', 'Nothing is counted in the demo. In your own account you see what is left and your history here.', 'In der Demo wird nichts gezählt. In Ihrem Konto sehen Sie hier Rest und Verlauf.')) + free + '</section>';
    if (!r) return head(mine, R.failed ? t3('Hakların şu an okunamadı. Bu, hakkın bitti demek değil.', 'Your analyses could not be read right now. That does not mean they are used up.', 'Ihre Analysen konnten gerade nicht gelesen werden. Das heißt nicht, dass sie aufgebraucht sind.') : loadingText()) + (R.failed ? '<div class="od-btns"><button type="button" class="exp2-btn exp2-btn-secondary" data-rights-retry>' + esc(t3('Yeniden dene', 'Try again', 'Erneut versuchen')) + '</button></div>' : '') + '</section>';
    var where = lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), day = function (iso, o) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(where, o); };
    var fig = function (n, label) { return '<div><b>' + Number(n).toLocaleString(where) + '</b><small>' + esc(label) + '</small></div>'; };
    var kinds = { analysis: t3('Shopify mağaza analizi', 'Shopify store analysis', 'Shopify-Shop-Analyse'), marketplace: t3('Pazaryeri analizi', 'Marketplace analysis', 'Marktplatz-Analyse'), upload: t3('Dosya analizi', 'File analysis', 'Datei-Analyse'), shopify_check: t3('Shopify içinde hızlı kontrol', 'Quick check inside Shopify', 'Schnellcheck in Shopify') };
    var reasons = { referral: t3('Davet ettiğin işletme katıldı', 'A business you invited joined', 'Ihre Einladung wurde angenommen'), award: t3('Geri bildirimin için', 'For your feedback', 'Für Ihr Feedback'), adjust: t3('OPS ekibinin düzeltmesi', 'Correction by the OPS team', 'Korrektur durch das OPS-Team'), clone: t3('Şablonun kullanıldı', 'Your template was used', 'Ihre Vorlage wurde genutzt'), memory: t3('OPS’a bir kural öğrettin', 'You taught OPS a rule', 'Sie haben OPS eine Regel beigebracht'), answer: t3('Circle’da kabul edilen cevabın', 'Your accepted answer in Circle', 'Ihre akzeptierte Antwort im Circle'), benchmark: t3('Sektör kıyasına katıldın', 'You joined the benchmark', 'Teilnahme am Branchenvergleich'), mission: t3('Tamamlanan görev', 'Completed mission', 'Erledigte Aufgabe'), mission_peer: t3('Görevin onaylandı', 'Your mission was approved', 'Ihre Aufgabe wurde bestätigt'), review: t3('Görev değerlendirdin', 'You reviewed a mission', 'Aufgabe bewertet') };
    var rows = (r.history || []).map(function (h) {
      var use = h.type === 'use', n = Number(h.amount) || 0, back = use ? h.status === 'released' : h.status === 'reversed';
      var text = use ? kinds[h.kind] || t3('Analiz', 'Analysis', 'Analyse') : reasons[h.reason] || t3('Bonus analiz', 'Bonus analyses', 'Bonusanalysen');
      var note = use ? (back ? t3('Tamamlanmadı, hak iade edildi', 'Not completed, given back', 'Nicht abgeschlossen, zurückgegeben') : h.status === 'reserved' ? t3('Sürüyor', 'Running', 'Läuft') : h.source === 'bonus' ? t3('Bonus hakkından', 'From your bonus', 'Vom Bonus') : t3('Paket hakkından', 'From your plan', 'Vom Tarif'))
        : back ? t3('Geri alındı', 'Reversed', 'Zurückgenommen') : h.status === 'queued' ? t3('Sırada, limit açılınca eklenir', 'Waiting, added when the limit allows', 'Wartet auf das nächste Limit') : t3('Bonus eklendi', 'Bonus added', 'Bonus gutgeschrieben');
      return '<li><span class="od-grow"><b>' + esc(text) + '</b><small>' + esc([day(h.created_at, { day: 'numeric', month: 'long' }), note].filter(Boolean).join(' · ')) + '</small></span><b class="od-right-n' + (back ? ' back' : '') + '">' + (use ? (back ? '0' : '−1') : (back ? '0' : (n > 0 ? '+' : '') + n)) + '</b></li>';
    });
    var share = r.plan_limit ? Math.min(100, r.plan_used / r.plan_limit * 100) : 0;
    return head(mine, t3('Hakların ' + day(r.renews_on + 'T12:00:00', { day: 'numeric', month: 'long' }) + ' tarihinde yenilenir. Bonus hakların silinmez.', 'Your plan’s analyses renew on ' + day(r.renews_on + 'T12:00:00', { day: 'numeric', month: 'long' }) + '. Bonus analyses do not expire.', 'Die Analysen Ihres Tarifs erneuern sich am ' + day(r.renews_on + 'T12:00:00', { day: 'numeric', month: 'long' }) + '. Bonusanalysen verfallen nicht.')) +
      '<div class="od-right-figs">' + fig(r.left, t3('kullanabileceğin hak', 'you can use', 'verfügbar')) + fig(r.plan_left, t3(r.plan_name + ' paketinden, ' + r.plan_limit + ' içinden', 'from ' + r.plan_name + ', of ' + r.plan_limit, 'aus ' + r.plan_name + ', von ' + r.plan_limit)) + fig(r.bonus_left, t3('bonus', 'bonus', 'Bonus')) + '</div>' +
      '<div class="od-right-bar" role="img" aria-label="' + esc(t3('Paket hakkı: ' + r.plan_used + '/' + r.plan_limit, 'Plan analyses used: ' + r.plan_used + ' of ' + r.plan_limit, 'Tarif: ' + r.plan_used + ' von ' + r.plan_limit)) + '"><i style="width:' + share + '%"></i></div>' + free +
      (r.left > 0 ? '' : '<p class="od-note"><b>' + esc(t3('Hakların bittiği için yapay zekâ yardımcıları durdu; OPS kendi hesabıyla cevap verir.', 'Your analyses are used up, so the AI helpers pause; OPS answers with its own calculations.', 'Ihre Analysen sind aufgebraucht, die KI-Helfer pausieren; OPS antwortet mit eigenen Berechnungen.')) + '</b></p>') +
      '<details class="od-right-log" id="od-right-log"' + (rows.length ? ' open' : '') + '><summary>' + esc(t3('Kullanım ve bonus geçmişi', 'Usage and bonus history', 'Nutzung und Bonusverlauf')) + '</summary>' +
      (r.history === null ? '<p class="od-note">' + esc(t3('Geçmiş şu an okunamadı.', 'The history could not be read right now.', 'Der Verlauf konnte gerade nicht gelesen werden.')) + '</p>' : rows.length ? '<ul>' + rows.join('') + '</ul>' : '<p class="od-note">' + esc(t3('Henüz analiz veya bonus yok.', 'No analyses or bonuses yet.', 'Noch keine Analysen oder Boni.')) + '</p>') + '</details></section>';
  }

  function renderSettings(b) {
    var tabs = [
      { id: 'connections', icon: 'product', label: t3('Mağaza Bağlantıları', 'Store Connections', 'Shop-Verbindungen'), sub: t3('Mağazaların ve izinler', 'Your stores and permissions', 'Shops und Berechtigungen') },
      { id: 'onboarding', icon: 'flag', label: t3('Kurulum Rehberi', 'Guided Onboarding', 'Einrichtung'), sub: t3('Kalan adımların', 'The steps left', 'Offene Schritte') },
      { id: 'preferences', icon: 'settings', label: t3('Tercihler ve Kişiselleştirme', 'Preferences and Theme', 'Präferenzen und Design'), sub: t3('Dil, para birimi, görünüm', 'Language, currency, look', 'Sprache, Währung, Design') },
      { id: 'billing', icon: 'gift', label: t3('Abonelik ve Planlar', 'Subscription and Billing', 'Abonnement'), sub: t3('Paketin ve davetlerin', 'Your plan and invites', 'Tarif und Einladungen') },
      { id: 'privacy', icon: 'vault', label: t3('Veri ve Gizlilik', 'Data and Privacy', 'Daten und Datenschutz'), sub: t3('Verini indir, izinlerini gör', 'Download and control your data', 'Daten laden und steuern') },
    ];
    var who = (b.user && (b.user.name || b.user.email)) || '';
    var tabsHtml = '<nav class="od-set-nav" aria-label="' + esc(t3('Ayar bölümleri', 'Settings sections', 'Einstellungsbereiche')) + '"><div>' + tabs.map(function (tb) {
      var on = STATE.settingTab === tb.id;
      return '<button type="button" class="exp2-subtab' + (on ? ' active' : '') + '" data-set-tab="' + tb.id + '"' + (on ? ' aria-current="page"' : '') + '>' + OD.icon(tb.icon) + '<span>' + esc(tb.label) + '<small>' + esc(tb.sub) + '</small></span></button>';
    }).join('') + '</div>' + (who ? '<section class="od-account"><small>' + esc(t3('Açık hesap', 'Signed in as', 'Angemeldet als')) + '</small><b>' + esc(who) + '</b>' + (!b.is_demo && b.user.email && b.user.email !== who ? '<small>' + esc(b.user.email) + '</small>' : '') + '<button type="button" class="exp2-btn exp2-btn-secondary" id="exp2-account-open">' + esc(t3('Hesap değiştir', 'Switch account', 'Konto wechseln')) + '</button></section>' : '') + '</nav>';

    var extra = '';
    if (STATE.settingTab === 'onboarding') {
      var ob = b.onboarding || { steps: [] };
      var obText = {
        connect_store: t3('Mağazanı bağla', 'Connect your store', 'Shop verbinden'),
        sync_data: t3('Siparişlerini ve ürünlerini eşitle', 'Sync your orders and products', 'Bestellungen und Produkte abgleichen'),
        complete_costs: t3('Ürün maliyetlerini gir', 'Enter your product costs', 'Produktkosten eintragen'),
        define_goals: t3('Hedeflerini belirle', 'Set your goals', 'Ziele festlegen'),
        first_insight: t3('İlk içgörünü incele', 'Review your first insight', 'Erste Erkenntnis ansehen'),
        accept_action: t3('Bir aksiyonu kabul et', 'Accept an action', 'Eine Aktion annehmen'),
      };
      var steps = ob.steps || [], done = steps.filter(function (x) { return x.done; }).length, nextStep = steps.filter(function (x) { return !x.done; })[0];
      var obGo = { connect_store: ['settings', { settingTab: 'connections' }], sync_data: ['settings', { settingTab: 'connections' }], complete_costs: ['insights', { insightDomain: 'product' }], define_goals: ['progress', {}], first_insight: ['insights', { insightDomain: 'financial' }], accept_action: ['actions', {}] };
      STATE.obGo = obGo;
      extra = '<section class="exp2-card od-setup-card"><h2>' + esc(!steps.length ? loadingText() : (nextStep ? t3(steps.length + ' adımın ' + done + ' tanesi tamam', done + ' of ' + steps.length + ' steps done', done + ' von ' + steps.length + ' Schritten erledigt') : t3('Kurulum tamam', 'You are all set', 'Alles eingerichtet'))) + '</h2>' +
        '<ol class="od-path long">' + steps.map(function (s) {
          var isNext = s === nextStep;
          return '<li class="' + (s.done ? 'done' : (isNext ? 'next' : '')) + '"><span class="od-step">' + (s.done ? OD.icon('check') : '') + '</span><div><b>' + esc(obText[s.key] || s.title || '') + '</b><small>' + esc(s.done ? t3('Tamamlandı', 'Completed', 'Fertig') : (isNext ? t3('Sıradaki adım', 'Next step', 'Nächster Schritt') : t3('Bekliyor', 'Pending', 'Ausstehend'))) + '</small>' +
            (isNext && obGo[s.key] ? '<button type="button" class="exp2-btn exp2-btn-primary" data-ob-go="' + esc(s.key) + '">' + esc(t3('Bu adıma git', 'Go to this step', 'Zu diesem Schritt')) + '</button>' : '') + '</div></li>';
        }).join('') + '</ol>' +
        '<div class="od-btns"><button type="button" class="exp2-btn exp2-btn-secondary" id="exp2-mark-onboard-done">' + esc(t3('Kurulumu tamamlandı say', 'Mark setup as complete', 'Einrichtung abschließen')) + '</button></div></section>';
    } else if (STATE.settingTab === 'connections') {
      extra = storeSummary();
    } else if (STATE.settingTab === 'billing') {
      extra = rightsCard();
    } else if (STATE.settingTab === 'preferences') {
      var hcOn = window.OPS_QUICK_NOTE && window.OPS_QUICK_NOTE.isHotCornerEnabled ? window.OPS_QUICK_NOTE.isHotCornerEnabled() : true;
      var saved = Date.now() - (STATE.prefSaid || 0) < 4000;
      extra = identityCard() + '<section class="exp2-card od-prefs"><div class="od-section-head"><div class="od-grow"><h2>' + esc(t3('Temel tercihler', 'The basics', 'Grundeinstellungen')) + '</h2><p>' + esc(t3('Seçtiğin an uygulanır, sayfadan ayrılman gerekmez.', 'Applied the moment you choose, without leaving the page.', 'Wirkt sofort, ohne die Seite zu verlassen.')) + '</p></div><span class="od-saved" role="status">' + (saved ? OD.icon('check') + esc(t3('Uygulandı', 'Applied', 'Übernommen')) : '') + '</span></div>' +
        segmented('language', t3('Dil', 'Language', 'Sprache'), t3('Ekranlar ve OPS’un cevapları', 'Screens and OPS’s answers', 'Ansichten und Antworten von OPS'), [['tr', 'Türkçe'], ['en', 'English'], ['de', 'Deutsch']], lang()) +
        segmented('currency', t3('Para birimi', 'Currency', 'Währung'), t3('Tutarlar güncel kurla çevrilir, kayıtların değişmez', 'Amounts are converted at the current rate; your records stay as they are', 'Beträge werden zum aktuellen Kurs umgerechnet'), [['TRY', '₺ TRY'], ['USD', '$ USD'], ['EUR', '€ EUR']], (window.opsFx && window.opsFx.currency && window.opsFx.currency()) || 'TRY') +
        segmented('theme', t3('Görünüm', 'Appearance', 'Darstellung'), t3('Cihaz seçeneği telefonunun veya bilgisayarının ayarını izler', 'Device follows the setting of your phone or computer', '„Gerät“ folgt Ihrer Systemeinstellung'), [['light', t3('Açık', 'Light', 'Hell')], ['dark', t3('Koyu', 'Dark', 'Dunkel')], ['system', t3('Cihaz', 'Device', 'Gerät')]], localStorage.getItem('ops-theme') || 'system') +
        '<div class="od-pref"><button type="button" class="od-switch" role="switch" aria-checked="' + hcOn + '" id="exp2-qn-hc-toggle"><i></i><span><b>' + esc(t3('Hızlı not köşesi', 'Quick note corner', 'Schnellnotiz-Ecke')) + '</b><small>' + esc(t3('İmleci sağ alt köşeye götürünce not penceresi açılır. Kapalıyken Alt+N ve kalem düğmesi çalışır.', 'Move the pointer to the bottom right corner to write a note. When off, Alt+N and the pencil still work.', 'Zeiger in die rechte untere Ecke bewegen, um eine Notiz zu öffnen. Alt+N und der Stift gehen immer.')) + '</small></span></button>' +
          '<button type="button" class="exp2-btn exp2-btn-secondary" id="exp2-qn-open-btn">' + esc(t3('Not yaz', 'Write a note', 'Notiz schreiben')) + '</button></div></section>';
    } else if (STATE.settingTab === 'privacy') {
      extra = '<section class="exp2-card od-prefs"><h2>' + esc(t3('Verilerin sana ait', 'Your data is yours', 'Ihre Daten gehören Ihnen')) + '</h2>' +
        '<div class="od-pref"><div class="od-grow"><b>' + esc(t3('Kim görebilir?', 'Who can see it?', 'Wer sieht sie?')) + '</b><small>' + esc(t3('Kayıtların yalnızca senin hesabına açıktır. OPS Circle’da bir rakam paylaşmadıkça başka işletmeler hiçbirini göremez.', 'Your records are open to your account only. Other businesses see nothing unless you share a figure in OPS Circle.', 'Ihre Daten sind nur für Ihr Konto sichtbar. Andere sehen nur, was Sie im OPS Circle teilen.')) + '</small></div></div>' +
        '<div class="od-pref"><div class="od-grow"><b>' + esc(t3('OPS senin hakkında ne biliyor?', 'What does OPS know about you?', 'Was weiß OPS über Sie?')) + '</b><small>' + esc(t3('Öğrendiklerini tek tek görebilir, düzeltebilir veya unutturabilirsin.', 'See each thing it learned, correct it or make it forget.', 'Sehen, korrigieren oder löschen Sie alles Gelernte.')) + '</small></div><button type="button" class="exp2-btn exp2-btn-secondary" data-nav="memory">' + esc(t3('İşletme Hafızasını aç', 'Open Business Memory', 'Business Memory öffnen')) + '</button></div>' +
        '<div class="od-pref"><div class="od-grow"><b>' + esc(t3('Verini yanında götür', 'Take your data with you', 'Daten mitnehmen')) + '</b><small>' + esc(t3('Çalışma alanı dosyasında ekranda gördüğün özet, hafıza, aksiyon, günlük ve hedefler var. Hesap dosyasında OPS’un senin için sakladığı bütün kayıtlar var. Shopify’dan yalnız okunan sipariş, ürün ve alıcı kayıtları OPS’ta saklanmadığı için ikisinde de yok.', 'The workspace file holds the summary on screen, memory, actions, journal and goals. The account file holds every record OPS keeps for you. Orders, products and buyers are only read from Shopify and not kept, so neither file has them.', 'Die Arbeitsbereich-Datei enthält die Übersicht, Memory, Aktionen, Journal und Ziele. Die Konto-Datei enthält alles, was OPS für Sie speichert. Bestellungen, Produkte und Käufer werden nur gelesen und fehlen daher in beiden.')) + '</small></div><button type="button" class="exp2-btn exp2-btn-primary" id="exp2-export-account-btn">' + OD.icon('down') + esc(t3('Hesap kayıtlarımı indir (JSON)', 'Download my account records (JSON)', 'Kontodaten laden (JSON)')) + '</button><button type="button" class="exp2-btn exp2-btn-secondary" id="exp2-export-all-btn">' + OD.icon('down') + esc(t3('Çalışma alanı verilerini indir (JSON)', 'Download workspace data (JSON)', 'Arbeitsbereich laden (JSON)')) + '</button></div>' +
        '<div class="od-btns"><a href="legal.html#privacy" class="exp2-btn exp2-btn-secondary">' + esc(t3('Gizlilik politikası', 'Privacy policy', 'Datenschutzerklärung')) + '</a><a href="support.html" class="exp2-btn exp2-btn-secondary">' + esc(t3('Destek', 'Support', 'Support')) + '</a></div></section>';
    }

    return pageHead('settings', 'reports', t3('Ayarlar', 'Settings', 'Einstellungen'), t3('Mağaza bağlantıların, planın, görünümün ve verilerin.', 'Your store connections, plan, appearance and data.', 'Shops, Tarif, Darstellung und Daten.')) +
      '<div class="od-set">' + tabsHtml + '<div class="od-set-body">' + extra + '<div id="exp2-legacy-slot"></div></div></div>';
  }

  // What the user has typed but not sent. A background refresh or a failed save must not wipe it.
  function captureTyped(root) {
    var out = { fields: [], focus: '', start: null, end: null, open: [] };
    root.querySelectorAll('details[open] > summary').forEach(function (el) {
      if (!el.closest('#exp2-legacy-slot')) out.open.push(el.parentNode.id || el.textContent);
    });
    root.querySelectorAll('input[id],textarea[id],select[id]').forEach(function (el) {
      if (/^(exp2-(c|na)|oc)-/.test(el.id)) return; // these forms already keep their draft in STATE
      if (el.closest('#exp2-legacy-slot') || el.type === 'password' || el.type === 'file') return;
      var box = el.type === 'checkbox' || el.type === 'radio';
      var dirty = box ? el.checked !== el.defaultChecked
        : el.tagName === 'SELECT' ? Array.prototype.some.call(el.options, function (o) { return o.defaultSelected; }) ? !(el.options[el.selectedIndex] || {}).defaultSelected : el.selectedIndex > 0
        : el.value !== el.defaultValue;
      if (dirty) out.fields.push([el.id, box ? el.checked : el.value, box]);
    });
    var a = document.activeElement;
    if (a && a.id && root.contains(a)) {
      out.focus = a.id;
      try { out.start = a.selectionStart; out.end = a.selectionEnd; } catch (_) {}
    }
    return out;
  }
  function restoreTyped(typed) {
    if (typed.open.length) {
      document.querySelectorAll('#exp2-root details > summary').forEach(function (el) {
        if (typed.open.indexOf(el.parentNode.id || el.textContent) !== -1) el.parentNode.open = true;
      });
    }
    typed.fields.forEach(function (f) {
      var el = document.getElementById(f[0]);
      if (el) { if (f[2]) el.checked = f[1]; else el.value = f[1]; }
    });
    var a = typed.focus && document.getElementById(typed.focus);
    if (a && a !== document.activeElement) {
      a.focus({ preventScroll: true });
      try { if (typed.start !== null) a.setSelectionRange(typed.start, typed.end); } catch (_) {}
    }
  }

  // A redraw must not take the keyboard away from whoever is on a button: go back to the same element, or to its twin in the new drawing.
  function holdFocus(root) {
    var a = document.activeElement;
    // Fields drawn here are restored by restoreTyped; the older screens' own fields only move and need the focus back.
    if (!a || a === document.body || !root.contains(a) || (/^(INPUT|TEXTAREA)$/.test(a.tagName) && !a.closest('#exp2-legacy-slot'))) return function () {};
    var attrs = Array.prototype.filter.call(a.attributes, function (x) { return x.name.indexOf('data-') === 0 && x.name !== 'data-fam'; });
    var sel = a.id ? '#' + CSS.escape(a.id) : (attrs.length ? a.tagName.toLowerCase() + attrs.map(function (x) { return '[' + x.name + '="' + CSS.escape(x.value) + '"]'; }).join('') : '');
    var nth = sel ? Array.prototype.indexOf.call(root.querySelectorAll(sel), a) : -1;
    return function () {
      if (document.activeElement && document.activeElement !== document.body) return;
      var again = a.isConnected ? a : (nth >= 0 ? root.querySelectorAll(sel)[nth] : null);
      if (again) again.focus({ preventScroll: true });
    };
  }

  // Sample data says so on every screen, with the way back beside it.
  function renderDemoBar(b) {
    return b.is_demo
      ? '<div class="exp2-demo-banner' + (STATE.view === 'overview' ? '' : ' od-slim') + '">' + // on a phone, one row everywhere but the overview
          '<div class="od-grow">' +
            '<strong>' + esc(t3('Örnek mağaza', 'Sample store', 'Beispiel-Shop')) + '<span class="od-more">: Aurellia Nordic Atelier</span></strong>' +
            '<p>' + esc(t3('12 aylık sentetik veri.', '12 months of synthetic data.', '12 Monate synthetische Daten.')) + '<span class="od-more"> ' + esc(t3('Gerçek hesabına dokunmaz.', 'Nothing touches your real account.', 'Ihr echtes Konto bleibt unberührt.')) + '</span></p>' +
          '</div>' +
          '<div class="exp2-demo-actions">' +
            (STATE.view === 'overview' ? '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-demo-hq-btn">' + esc(t3('HQ önizlemesi', 'HQ preview', 'HQ-Vorschau')) + '</button>' : '') +
            '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-demo-reset-btn">' + OD.icon('refresh') + '<span class="od-more">' + esc(t3('Baştan başlat', 'Start over', 'Neu starten')) + '</span></button>' +
            '<button type="button" class="exp2-btn exp2-btn-dark exp2-btn-sm" id="exp2-demo-exit-btn" aria-label="' + esc(t3('Kendi hesabıma dön', 'Back to my account', 'Zurück zu meinem Konto')) + '"><span class="od-more">' + esc(t3('Kendi hesabıma dön', 'Back to my account', 'Zurück zu meinem Konto')) + '</span><span class="od-less" aria-hidden="true">' + esc(t3('Hesabıma dön', 'My account', 'Zum Konto')) + '</span></button>' +
          '</div>' +
        '</div>' +
        (STATE.hqPreviewOpen && STATE.hqPreviewData
          ? '<div class="exp2-card exp2-card-compact exp2-stack-sm">' +
              '<div class="exp2-row"><strong>' + esc(t3('OPS HQ önizlemesi (sentetik veri, gerçek müşteri kaydı yok)', 'OPS HQ preview (synthetic data, no real customer records)', 'OPS HQ-Vorschau (synthetisch, keine echten Kundendaten)')) + '</strong><button type="button" class="exp2-btn exp2-btn-sm od-icon-btn" id="exp2-demo-hq-close" aria-label="' + esc(t3('Kapat', 'Close', 'Schließen')) + '">' + OD.icon('close') + '</button></div>' +
              '<div class="exp2-grid-4">' +
                '<div><span class="od-lbl">' + esc(t3('HQ modülü', 'HQ modules', 'HQ-Module')) + '</span><strong>' + esc(((STATE.hqPreviewData.ops_hq || {}).modules || []).length) + '</strong></div>' +
                '<div><span class="od-lbl">' + esc(t3('Takip edilen görev', 'Tracked tasks', 'Aufgaben')) + '</span><strong>' + esc(((STATE.hqPreviewData.ops_hq || {}).tasks || []).length) + '</strong></div>' +
                '<div><span class="od-lbl">' + esc(t3('Açık kalite bulgusu', 'Open quality findings', 'Offene Befunde')) + '</span><strong>' + esc((((STATE.hqPreviewData.ops_hq || {}).qa_summary || {}).open_defects) || 0) + '</strong></div>' +
                '<div><span class="od-lbl">' + esc(t3('Veri yalıtımı', 'Data isolation', 'Isolation')) + '</span><strong>' + esc(t3('Etkin', 'On', 'Aktiv')) + '</strong></div>' +
              '</div>' +
            '</div>'
          : '')
      : '';
  }

  // Replacing a button between the press and its click loses the click, so a redraw waits until the press is over.
  var pressing = false, heldDraw = null, pressTimer = null;
  function endPress() {
    clearTimeout(pressTimer);
    pressing = false;
    if (!heldDraw) return;
    setTimeout(function () { var held = heldDraw; if (held && !pressing) { heldDraw = null; renderMain(held.keep); } }, 0);
  }
  document.addEventListener('pointerdown', function (e) {
    pressing = Boolean(e.target.closest && e.target.closest('#exp2-root'));
    clearTimeout(pressTimer);
    if (pressing) pressTimer = setTimeout(endPress, 3000);
  }, true);
  document.addEventListener('click', endPress, true);
  document.addEventListener('pointerup', function () { if (pressing) { clearTimeout(pressTimer); pressTimer = setTimeout(endPress, 400); } }, true); // no click follows a drag
  document.addEventListener('pointercancel', endPress, true);

  function renderMain(keepTyped) {
    if (pressing) { heldDraw = { keep: keepTyped === true && (!heldDraw || heldDraw.keep) }; return; }
    heldDraw = null;
    ensureShellDOM();
    var root = document.getElementById('exp2-root');
    if (!root) return;
    var typed = keepTyped === true ? captureTyped(root) : null, backToFocus = holdFocus(root);
    // CRITICAL: Rescue any mounted legacy <section> & 3D card back into <main>/#overview BEFORE overwriting root.innerHTML
    var mainEl = document.querySelector('main');
    var existing3d = document.getElementById('ops-3d-cockpit') || document.getElementById('ops-3d-card');
    var ovSec = document.getElementById('overview');
    if (existing3d && ovSec && existing3d.parentNode && existing3d.parentNode.id === 'exp2-3d-slot') {
      ovSec.appendChild(existing3d);
    }
    var existingSlot = document.getElementById('exp2-legacy-slot');
    if (mainEl && existingSlot) {
      while (existingSlot.firstChild) {
        var rescued = existingSlot.firstChild;
        if (ovSec && rescued.classList && !rescued.classList.contains('section') && !rescued.classList.contains('page')) {
          ovSec.appendChild(rescued);
          continue;
        }
        if (rescued.classList) {
          rescued.classList.add('exp2-legacy-hidden');
          rescued.classList.remove('exp2-legacy-mounted');
          rescued.classList.remove('active');
        }
        mainEl.appendChild(rescued);
      }
    }
    var b = STATE.bundle || { user: { name: t3('Kurucu', 'Founder', 'Gründer') }, kpis: {}, daily_brief: { items: [] }, actions: [], memory: [], momentum: { goals: [] }, timeline: [], conversations: [], upcoming_events: [], onboarding: { steps: [], all_done: false } };

    var notifDrawer = STATE.notifOpen
      ? '<div class="exp2-card exp2-card-compact exp2-card-soft-gold">' +
          '<div class="exp2-row"><strong>' + esc(t3('Bildirimler & Güncel Durum', 'Notifications & Alerts', 'Benachrichtigungen')) + '</strong>' +
          '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-notif-close">×</button></div>' +
          '<div style="font-size:12.5px;margin-top:6px">' +
            ((b.daily_brief && b.daily_brief.items && b.daily_brief.items.length)
              ? b.daily_brief.items.map(function (i) { return '<div><b>' + esc(i.title) + '</b> — ' + esc(i.next_action) + '</div>'; }).join('')
              : esc(t3('Okunmamış bildirim yok.', 'No new notifications.', 'Keine Benachrichtigungen.'))) +
          '</div>' +
        '</div>'
      : '';

    var html = '';
    if (firstLoad() && ['overview', 'brief', 'actions', 'progress', 'memory'].indexOf(STATE.view) >= 0) html = renderFirstLoad();
    else if (STATE.view === 'overview') html = renderOverview(b);
    else if (STATE.view === 'brief') html = renderBrief(b);
    else if (STATE.view === 'ask') html = renderAskOps(b);
    else if (STATE.view === 'actions') html = renderActions(b);
    else if (STATE.view === 'progress') html = renderProgress(b);
    else if (STATE.view === 'memory') html = renderMemory(b);
    else if (STATE.view === 'journal') html = renderJournal(b);
    else if (STATE.view === 'insights') html = renderInsights();
    else if (STATE.view === 'settings') html = renderSettings(b);
    else if (STATE.view === 'community') html = renderCommunity();

    var statusBanner = (STATE.lastError || STATE.toast)
      ? '<div class="exp2-card exp2-card-compact ' + 'od-notice' + (STATE.lastError ? ' bad" role="alert">' : '" role="status">') +
          '<span>' + esc(STATE.lastError || STATE.toast) + '</span>' +
          '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-msg-close" aria-label="' + esc(t3('Kapat', 'Close', 'Schließen')) + '">' + OD.icon('close') + '</button>' +
        '</div>'
      : '';

    root.innerHTML = statusBanner + notifDrawer + renderDemoBar(b) + renderSyncLine() + renderStorePick() + html;
    placeNotice(root);
    syncLegacyContainers();
    watchSlot();
    bindViewEvents();
    if (typed) restoreTyped(typed);
    backToFocus();
  }

  // A message appears beside the part of the page that was used, in the flow: it is seen, and it never covers anything.
  var lastUsed = -1, noticeSeen = '';
  function placeNotice(root) {
    var note = root.querySelector('.od-notice'), text = STATE.lastError || STATE.toast || '';
    if (!note) { noticeSeen = ''; return; }
    var parts = Array.prototype.filter.call(root.children, function (x) { return x !== note && !x.classList.contains('od-sync'); });
    if (parts[lastUsed]) root.insertBefore(note, parts[lastUsed]);
    if (text === noticeSeen) return;
    noticeSeen = text;
    requestAnimationFrame(function () {
      var r = note.getBoundingClientRect();
      if (note.isConnected && (r.top < 70 || r.bottom > innerHeight - 90)) note.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }
  document.addEventListener('click', function (e) {
    var root = document.getElementById('exp2-root'), el = e.target && e.target.closest ? e.target.closest('#exp2-root > *') : null;
    if (!el || el.classList.contains('od-notice') || el.classList.contains('od-sync')) return;
    lastUsed = Array.prototype.filter.call(root.children, function (x) { return !x.classList.contains('od-notice') && !x.classList.contains('od-sync'); }).indexOf(el);
  }, true);

  async function safeRun(fn, okMsg) {
    STATE.lastError = '';
    try {
      await fn();
      if (okMsg) say(okMsg);
    } catch (err) {
      if (err && err.code === 'cancelled') return; // the account changed meanwhile; this message is not for the next one
      if (err && err.feature && window.OPS_DOORS) window.OPS_DOORS.explain(err.feature, err.message);
      else STATE.lastError = (err && err.message) ? err.message : t3('İşlem tamamlanamadı.', 'Action failed.', 'Aktion fehlgeschlagen.');
    }
    renderMain(true);
  }

  // Shopify Admin shows OPS in a frame that blocks data: links; a file made here from memory works in both places.
  function downloadJson(filename, obj) {
    if (!obj || (!Array.isArray(obj) && !Object.keys(obj).length)) throw new Error(t3('İndirilecek veri henüz yüklenmedi. Sayfayı yenileyip tekrar dene.', 'There is nothing loaded to download yet. Refresh the page and try again.', 'Es ist noch nichts geladen. Bitte Seite neu laden und erneut versuchen.'));
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function bindViewEvents() {
    var root = document.getElementById('exp2-root');
    if (!root) return;

    var mc = document.getElementById('exp2-msg-close');
    if (mc) mc.onclick = function () { STATE.toast = ''; STATE.lastError = ''; renderMain(); };

    root.querySelectorAll('[data-rights-retry]').forEach(function (el) { el.onclick = function () { STATE.rights = null; renderMain(true); }; });
    root.querySelectorAll('[data-shop-act]').forEach(function (el) { el.onclick = function () { storeAct(el.getAttribute('data-shop-act'), el.getAttribute('data-shop-ref'), el.getAttribute('data-shop-name')); }; });
    var picked = root.querySelector('[data-pick-shop][aria-pressed="true"]'); // on a phone the row scrolls sideways: keep the choice in sight
    if (picked) picked.parentNode.scrollLeft = picked.offsetLeft - picked.parentNode.offsetLeft - 12;
    root.querySelectorAll('[data-pick-shop]').forEach(function (el) { el.onclick = function () { var key = el.getAttribute('data-pick-shop'); window.opsSetShop(key); var again = document.querySelector('[data-pick-shop="' + key + '"]'); if (again) again.focus({ preventScroll: true }); }; });
    root.querySelectorAll('[data-sync-retry]').forEach(function (el) { el.onclick = retrySync; });
    var sc = document.getElementById('exp2-sync-close');
    if (sc) sc.onclick = function () { STATE.syncClosed = healthKey(storeHealth()); renderMain(true); };
    var sw = document.getElementById('exp2-stop-wait');
    if (sw) sw.onclick = function () { if (bundleFlight && bundleFlight.stop) bundleFlight.stop.abort(); };
    var ir = document.getElementById('exp2-insight-retry');
    if (ir) ir.onclick = function () { loadInsightDomain(STATE.insightDomain); renderMain(true); };

    var nc = document.getElementById('exp2-notif-close');
    if (nc) nc.onclick = function () { STATE.notifOpen = false; renderMain(); };

    root.querySelectorAll('[data-nav]').forEach(function (el) {
      el.onclick = function () { navigate(el.getAttribute('data-nav')); };
    });
    root.querySelectorAll('[data-go-ins]').forEach(function (el) {
      el.onclick = function () { navigate('insights', { insightDomain: el.getAttribute('data-go-ins') }); };
    });

    root.querySelectorAll('[data-ask-q]').forEach(function (el) {
      el.onclick = function () { askOpsSubmit(el.getAttribute('data-ask-q')); };
    });

    var ovBtn = document.getElementById('exp2-overview-ask-btn');
    var ovIn = document.getElementById('exp2-overview-ask-input');
    if (ovBtn && ovIn) {
      ovBtn.onclick = function () { askOpsSubmit(ovIn.value); };
      ovIn.onkeydown = function (e) { if (e.key === 'Enter') askOpsSubmit(ovIn.value); };
    }

    var chatBtn = document.getElementById('exp2-chat-send');
    var chatIn = document.getElementById('exp2-chat-input');
    if (chatBtn && chatIn) {
      chatBtn.onclick = function () { var v = chatIn.value; chatIn.value = ''; askOpsSubmit(v); };
      chatIn.onkeydown = function (e) { if (e.key === 'Enter') { var v = chatIn.value; chatIn.value = ''; askOpsSubmit(v); } };
    }

    var newChat = document.getElementById('exp2-new-chat');
    if (newChat) newChat.onclick = function () { STATE.activeConvId = '__NEW__'; renderMain(); };
    root.querySelectorAll('[data-conv-id]').forEach(function (el) {
      el.onclick = function () { STATE.activeConvId = el.getAttribute('data-conv-id'); renderMain(); };
    });

    root.querySelectorAll('[data-create-action-title]').forEach(function (btn) {
      btn.onclick = function () {
        safeRun(async function () {
          await apiSend('POST', '/exp2/actions', {
            title: btn.getAttribute('data-create-action-title'),
            category: btn.getAttribute('data-create-action-cat') || 'Profit',
            suggested_action: btn.getAttribute('data-create-action-sug') || '',
            target_page: btn.getAttribute('data-create-action-page') || '',
            description: btn.getAttribute('data-create-action-what') || '',
            evidence_text: btn.getAttribute('data-create-action-why') || '',
            status: 'New',
          });
          await refreshBundle();
          navigate('actions');
        }, t3('Aksiyon eklendi.', 'Action added.', 'Aktion hinzugefügt.'));
      };
    });

    root.querySelectorAll('[data-open-action]').forEach(function (el) {
      el.onclick = function () { navigate('actions', { actionId: el.getAttribute('data-open-action') }); };
    });
    root.querySelectorAll('[data-select-action]').forEach(function (el) {
      el.onclick = function () {
        STATE.selectedActionId = el.getAttribute('data-select-action');
        renderMain();
        // On narrow screens the details sit below the list, so take the reader there.
        var box = document.getElementById('exp2-act-detail');
        if (box && box.getBoundingClientRect().top > window.innerHeight * 0.6) box.scrollIntoView({ block: 'start' });
      };
    });
    root.querySelectorAll('[data-act-filter-st]').forEach(function (el) {
      el.onclick = function () { STATE.actionFilterStatus = el.getAttribute('data-act-filter-st'); renderMain(); };
    });

    var addActToggle = document.getElementById('exp2-add-action-toggle');
    if (addActToggle) addActToggle.onclick = function () {
      STATE.actionDraftOpen = !STATE.actionDraftOpen;
      if (STATE.actionDraftOpen && !STATE.actionDraft.client_request_id) {
        STATE.actionDraft.client_request_id = 'actreq-' + Date.now() + '-' + Math.random().toString(16).slice(2, 8);
      }
      var box = document.getElementById('exp2-new-action-box');
      if (box) box.style.display = STATE.actionDraftOpen ? 'block' : 'none';
    };

    var syncDraftInputs = function () {
      var t = document.getElementById('exp2-na-title');
      var c = document.getElementById('exp2-na-cat');
      var d = document.getElementById('exp2-na-due');
      var s = document.getElementById('exp2-na-sug');
      if (t) STATE.actionDraft.title = t.value || '';
      if (c) STATE.actionDraft.category = c.value || 'Profit';
      if (d) STATE.actionDraft.due_date = d.value || '';
      if (s) STATE.actionDraft.suggested_action = s.value || '';
    };
    ['exp2-na-title', 'exp2-na-cat', 'exp2-na-due', 'exp2-na-sug'].forEach(function (fid) {
      var fel = document.getElementById(fid);
      if (fel) {
        fel.oninput = syncDraftInputs;
        fel.onchange = syncDraftInputs;
      }
    });

    var refreshOnlyBtn = document.getElementById('exp2-refresh-only-btn');
    if (refreshOnlyBtn) refreshOnlyBtn.onclick = function () {
      STATE.lastError = '';
      STATE.toast = '';
      refreshBundle(false);
    };

    var naSave = document.getElementById('exp2-na-save');
    if (naSave) naSave.onclick = async function () {
      if (STATE.savingAction) return;
      var titleEl = document.getElementById('exp2-na-title');
      var catEl = document.getElementById('exp2-na-cat');
      var dueEl = document.getElementById('exp2-na-due');
      var sugEl = document.getElementById('exp2-na-sug');
      STATE.actionDraft.title = (titleEl && titleEl.value) || '';
      STATE.actionDraft.category = (catEl && catEl.value) || 'Profit';
      STATE.actionDraft.due_date = (dueEl && dueEl.value) || '';
      STATE.actionDraft.suggested_action = (sugEl && sugEl.value) || '';
      if (!STATE.actionDraft.title.trim()) {
        STATE.lastError = t3('Lütfen aksiyon başlığı girin.', 'Please enter an action title.', 'Bitte Aktionstitel eingeben.');
        renderMain();
        return;
      }
      if (!STATE.actionDraft.client_request_id) {
        STATE.actionDraft.client_request_id = 'actreq-' + Date.now() + '-' + Math.random().toString(16).slice(2, 8);
      }

      STATE.savingAction = true;
      STATE.lastError = '';
      STATE.toast = '';
      STATE.refreshFailedAfterSave = false;
      naSave.disabled = true;
      naSave.textContent = t3('Kaydediliyor…', 'Saving…', 'Speichern…');

      var savedRes = null;
      try {
        savedRes = await apiSend('POST', '/exp2/actions', {
          title: STATE.actionDraft.title.trim(),
          category: STATE.actionDraft.category,
          due_date: STATE.actionDraft.due_date,
          suggested_action: STATE.actionDraft.suggested_action,
          client_request_id: STATE.actionDraft.client_request_id,
        });
      } catch (err) {
        // Failed durable write: preserve draft + client_request_id cleanly for safe retry
        STATE.savingAction = false;
        if (err && err.code === 'cancelled') return;
        STATE.lastError = (err && err.message) ? err.message : t3('Kayıt başarısız.', 'Save failed.', 'Speichern fehlgeschlagen.');
        renderMain();
        return;
      }

      // Durable write succeeded -> clear draft & lock, merge saved record locally
      STATE.actionDraft = { title: '', category: 'Profit', due_date: '', suggested_action: '', client_request_id: '' };
      STATE.actionDraftOpen = false;
      STATE.savingAction = false;
      if (savedRes && savedRes.action && STATE.bundle && Array.isArray(STATE.bundle.actions)) {
        var idxExist = STATE.bundle.actions.findIndex(function (x) { return x.id === savedRes.action.id; });
        if (idxExist >= 0) STATE.bundle.actions[idxExist] = savedRes.action;
        else STATE.bundle.actions.unshift(savedRes.action);
        STATE.selectedActionId = savedRes.action.id;
      }

      try {
        await refreshBundle(true);
        say(t3('Yeni aksiyon kaydedildi.', 'Action created.', 'Aktion gespeichert.'));
      } catch (_) {
        STATE.refreshFailedAfterSave = true;
        say(t3('Kaydedildi; liste yenilenemedi.', 'Saved; list could not refresh.', 'Gespeichert; Liste konnte nicht aktualisiert werden.'));
      }
      renderMain(true);
    };

    var actSave = document.getElementById('exp2-act-save-btn');
    if (actSave) actSave.onclick = function () {
      var aid = actSave.getAttribute('data-aid');
      var st = (document.getElementById('exp2-act-status') || {}).value;
      var out = (document.getElementById('exp2-act-outcome') || {}).value || '';
      var src = (document.getElementById('exp2-act-source') || {}).value || 'self_reported';
      var snz = (document.getElementById('exp2-act-snooze') || {}).value || '';
      safeRun(async function () {
        await apiSend('POST', '/v2/coo/actions/' + encodeURIComponent(aid), {
          status: st,
          actual_outcome: out,
          measurement_source: src,
          snoozed_until: snz,
          lang: lang(),
        });
        await refreshBundle();
      }, t3('Aksiyon güncellendi.', 'Action updated.', 'Aktion aktualisiert.'));
    };

    var bf = document.getElementById('exp2-brief-freq');
    if (bf) bf.onchange = function () {
      safeRun(async function () {
        await apiSend('POST', '/exp2/preferences', { brief_frequency: bf.value });
        await refreshBundle();
      }, t3('Brifing sıklığı güncellendi.', 'Briefing frequency updated.', 'Häufigkeit aktualisiert.'));
    };

    root.querySelectorAll('[data-prog-tab]').forEach(function (el) {
      el.onclick = function () { STATE.progressTab = el.getAttribute('data-prog-tab'); renderMain(); };
    });

    var addGoalBtn = document.getElementById('exp2-add-goal-btn');
    if (addGoalBtn) addGoalBtn.onclick = function () {
      var gi = document.getElementById('exp2-new-goal-input');
      if (!gi || !gi.value.trim()) { STATE.lastError = t3('Lütfen hedef yazın.', 'Please enter an objective.', 'Bitte Ziel eingeben.'); renderMain(); return; }
      var val = gi.value.trim();
      safeRun(async function () {
        await apiSend('POST', '/v2/coo/momentum', { title: val, status: 'active' });
        await refreshBundle();
      }, t3('Hedef eklendi.', 'Objective added.', 'Ziel hinzugefügt.'));
    };
    root.querySelectorAll('[data-toggle-goal]').forEach(function (btn) {
      btn.onclick = function () {
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/momentum', {
            goal_id: btn.getAttribute('data-toggle-goal'),
            status: btn.getAttribute('data-next-st'),
          });
          await refreshBundle();
        }, t3('Hedef durumu güncellendi.', 'Objective updated.', 'Ziel aktualisiert.'));
      };
    });

    var tlAdd = document.getElementById('exp2-tl-add-btn');
    if (tlAdd) tlAdd.onclick = function () {
      var ti = (document.getElementById('exp2-tl-title') || {}).value || '';
      if (!ti.trim()) { STATE.lastError = t3('Lütfen karar başlığı girin.', 'Please enter a decision title.', 'Bitte Titel eingeben.'); renderMain(); return; }
      safeRun(async function () {
        await apiSend('POST', '/exp2/timeline', {
          title: ti.trim(),
          metric_before: (document.getElementById('exp2-tl-before') || {}).value || '',
          metric_after: (document.getElementById('exp2-tl-after') || {}).value || '',
        });
        await refreshBundle();
      }, t3('Zaman çizelgesine eklendi.', 'Added to timeline.', 'Zur Timeline hinzugefügt.'));
    };
    root.querySelectorAll('[data-del-tl]').forEach(function (btn) {
      btn.onclick = function () {
        safeRun(async function () {
          await apiSend('DELETE', '/exp2/timeline/' + encodeURIComponent(btn.getAttribute('data-del-tl')));
          await refreshBundle();
        }, t3('Kayıt silindi.', 'Entry deleted.', 'Gelöscht.'));
      };
    });
    var expTl = document.getElementById('exp2-export-tl-btn');
    if (expTl) expTl.onclick = function () { downloadJson('ops-growth-timeline.json', (STATE.bundle && STATE.bundle.timeline) || []); };

    var memAdd = document.getElementById('exp2-mem-add-btn');
    if (memAdd) memAdd.onclick = function () {
      var title = (document.getElementById('exp2-mem-title') || {}).value || '';
      var val = (document.getElementById('exp2-mem-val') || {}).value || '';
      var cat = (document.getElementById('exp2-mem-cat') || {}).value || 'business_profile';
      if (!title.trim() || !val.trim()) { STATE.lastError = t3('Başlık ve değer gereklidir.', 'Title and value are required.', 'Titel und Wert erforderlich.'); renderMain(); return; }
      safeRun(async function () {
        await apiSend('POST', '/v2/coo/memory', { category: cat, title: title.trim(), value_text: val.trim() });
        await refreshBundle();
      }, t3('Hafızaya kaydedildi.', 'Saved to Business Memory.', 'Im Memory gespeichert.'));
    };
    root.querySelectorAll('[data-del-mem]').forEach(function (btn) {
      btn.onclick = function () {
        safeRun(async function () {
          await apiSend('DELETE', '/v2/coo/memory/' + encodeURIComponent(btn.getAttribute('data-del-mem')));
          await refreshBundle();
        }, t3('Hafıza kaydı silindi.', 'Memory deleted.', 'Eintrag gelöscht.'));
      };
    });
    var memF = document.getElementById('exp2-mem-filter');
    if (memF) memF.onchange = function () { STATE.memoryCategoryFilter = memF.value; renderMain(); };
    var expMem = document.getElementById('exp2-export-mem-btn');
    if (expMem) expMem.onclick = function () { downloadJson('ops-business-memory.json', (STATE.bundle && STATE.bundle.memory) || []); };

    var autoToggle = document.getElementById('exp2-autolearn-toggle');
    if (autoToggle) autoToggle.onclick = function () {
      var curOn = !((STATE.bundle && STATE.bundle.living_memory && STATE.bundle.living_memory.auto_learn_enabled === false));
      safeRun(async function () {
        await apiSend('POST', '/v2/coo/memory/auto-learn', { enabled: !curOn });
        await refreshBundle();
      }, !curOn ? t3('Otomatik öğrenme açıldı.', 'Automatic learning enabled.', 'Auto-Lernen aktiviert.') : t3('Otomatik öğrenme kapatıldı.', 'Automatic learning paused.', 'Auto-Lernen pausiert.'));
    };
    var memSync = document.getElementById('exp2-mem-sync-btn');
    if (memSync) memSync.onclick = function () {
      safeRun(async function () {
        await apiSend('POST', '/v2/coo/memory/sync', {});
        await refreshBundle();
      }, t3('Mağaza verisine bakıldı. Yeni bir şey varsa yukarıda sorulur.', 'Your store data was checked. Anything new is asked above.', 'Ihre Shop-Daten wurden geprüft. Neues erscheint oben als Frage.'));
    };
    root.querySelectorAll('[data-mem-dec]').forEach(function (btn) {
      btn.onclick = function () {
        var mid = btn.getAttribute('data-mem-id');
        var dec = btn.getAttribute('data-mem-dec');
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/memory/' + encodeURIComponent(mid) + '/decision', { decision: dec });
          await refreshBundle();
        }, dec === 'approve' ? t3('Öğrenim onaylandı.', 'Suggestion approved.', 'Freigegeben.') : t3('Öneri reddedildi.', 'Suggestion dismissed.', 'Abgelehnt.'));
      };
    });
    root.querySelectorAll('[data-mem-edit]').forEach(function (btn) {
      btn.onclick = function () {
        STATE.memEditId = btn.getAttribute('data-mem-edit');
        renderMain();
        var box = document.getElementById('exp2-mem-edit-input');
        if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
      };
    });
    root.querySelectorAll('[data-mem-cancel]').forEach(function (btn) { btn.onclick = function () { STATE.memEditId = ''; renderMain(); }; });
    root.querySelectorAll('[data-mem-save]').forEach(function (btn) {
      btn.onclick = function () {
        var box = document.getElementById('exp2-mem-edit-input'), v = box ? box.value.trim() : '';
        if (!v) { if (box) box.focus(); return; }
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/memory/' + encodeURIComponent(btn.getAttribute('data-mem-save')) + '/decision', { decision: 'edit', title: btn.getAttribute('data-mem-title') || '', value_text: v });
          STATE.memEditId = '';
          await refreshBundle();
        }, t3('Düzeltildi. OPS bundan sonra bunu kullanır.', 'Corrected. OPS uses this from now on.', 'Korrigiert. OPS nutzt das ab jetzt.'));
      };
    });
    root.querySelectorAll('[data-mem-topic]').forEach(function (btn) { btn.onclick = function () { STATE.memoryCategoryFilter = btn.getAttribute('data-mem-topic'); renderMain(); }; });
    root.querySelectorAll('[data-mem-teach]').forEach(function (btn) {
      btn.onclick = function () {
        var box = document.getElementById('exp2-mem-teach'), sel = document.getElementById('exp2-mem-cat');
        if (!box) return;
        box.open = true;
        if (sel) sel.value = btn.getAttribute('data-mem-teach');
        box.scrollIntoView({ block: 'center' });
        document.getElementById('exp2-mem-title').focus({ preventScroll: true });
      };
    });
    root.querySelectorAll('[data-month]').forEach(function (btn) { btn.onclick = function () { STATE.progressMonth = btn.getAttribute('data-month'); renderMain(true); }; });

    root.querySelectorAll('[data-ins-tab]').forEach(function (btn) {
      btn.onclick = function () {
        STATE.insightDomain = btn.getAttribute('data-ins-tab');
        updateCrumb();
        renderMain();
        if (!STATE.insightCache[STATE.insightDomain]) loadInsightDomain(STATE.insightDomain);
      };
    });

    bindMyOps(root);
    root.querySelectorAll('[data-pref]').forEach(function (btn) { btn.onclick = function () { setPref(btn.getAttribute('data-pref'), btn.getAttribute('data-pref-value')); }; });
    root.querySelectorAll('[data-ob-go]').forEach(function (btn) { btn.onclick = function () { var to = (STATE.obGo || {})[btn.getAttribute('data-ob-go')]; if (to) navigate(to[0], to[1]); }; });
    var acct = document.getElementById('exp2-account-open');
    if (acct) acct.onclick = function (e) { e.stopPropagation(); var tr = document.querySelector('header.top .ops-acct-trigger'); if (tr) { tr.click(); tr.focus(); } };
    root.querySelectorAll('[data-brief-day]').forEach(function (btn) { btn.onclick = function () { STATE.briefDay = btn.getAttribute('data-brief-day'); renderMain(true); var again = document.querySelector('[data-brief-day="' + STATE.briefDay + '"]'); if (again) again.focus({ preventScroll: true }); }; });
    root.querySelectorAll('[data-brief-go]').forEach(function (btn) { btn.onclick = function () { navigate(btn.getAttribute('data-brief-go')); }; });
    root.querySelectorAll('[data-brief-sku]').forEach(function (btn) { btn.onclick = function () { if (window.OPS_PLAN) window.OPS_PLAN.choose(btn.getAttribute('data-brief-sku')); navigate('insights', { insightDomain: 'simulator' }); }; });
    root.querySelectorAll('[data-set-tab]').forEach(function (btn) {
      btn.onclick = function () {
        STATE.settingTab = btn.getAttribute('data-set-tab');
        updateCrumb();
        renderMain();
      };
    });

    root.querySelectorAll('[data-pin-toggle]').forEach(function (btn) {
      btn.onclick = function () { togglePin(btn.getAttribute('data-pin-toggle')); };
    });

    var autoFillBtn = document.getElementById('exp2-na-autofill');
    if (autoFillBtn) autoFillBtn.onclick = function () {
      var brief = (STATE.bundle && STATE.bundle.daily_brief && STATE.bundle.daily_brief.items) || [];
      var top = brief[0] || {};
      var mem = ((STATE.bundle && STATE.bundle.living_memory && STATE.bundle.living_memory.learned_facts) || [])[0] || null;
      var dueDt = new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10);
      STATE.actionDraft.title = top.title || t3('Haftalık Net Marj & Stok Kontrolü', 'Weekly Net Margin & Stock Check', 'Wöchentlicher Margen- & Bestandscheck');
      STATE.actionDraft.category = top.domain === 'inventory' ? 'Inventory' : (top.domain === 'tax' ? 'Risk' : 'Profit');
      STATE.actionDraft.due_date = dueDt;
      STATE.actionDraft.suggested_action = (top.next_action || t3('SKU birim maliyetini doğrula ve aksiyon sonrası marjı ölç.', 'Verify SKU COGS and measure post-action margin.', 'COGS prüfen und Marge messen.')) + (mem ? (' · ' + mem.title + ': ' + mem.value_text) : '');
      renderMain();
    };

    // Simulator reactive inputs
    ['exp2-sim-price', 'exp2-sim-cost', 'exp2-sim-disc', 'exp2-sim-fixed'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.onchange = function () {
        STATE.simTouched = true;
        STATE.simPrice = Number((document.getElementById('exp2-sim-price') || {}).value || 100);
        STATE.simCost = Number((document.getElementById('exp2-sim-cost') || {}).value || 60);
        STATE.simDiscount = Number((document.getElementById('exp2-sim-disc') || {}).value || 0);
        STATE.simFixed = Number((document.getElementById('exp2-sim-fixed') || {}).value || 1500);
        renderMain();
      };
    });

    var obDone = document.getElementById('exp2-mark-onboard-done');
    if (obDone) obDone.onclick = function () {
      safeRun(async function () {
        await apiSend('POST', '/exp2/preferences', { onboarding_completed: true, onboarding_step: 6 });
        await refreshBundle();
      }, t3('Kurulum tamamlandı.', 'Onboarding completed.', 'Onboarding abgeschlossen.'));
    };
    var expAll = document.getElementById('exp2-export-all-btn');
    if (expAll) expAll.onclick = function () { safeRun(async function () { downloadJson('ops-intelligence-workspace-export.json', STATE.bundle); }); };
    var expAccount = document.getElementById('exp2-export-account-btn');
    if (expAccount) expAccount.onclick = function () {
      expAccount.disabled = true;
      safeRun(async function () {
        // The answer is dropped when the account changes meanwhile, so a file never holds another account.
        var file = await apiGet('/account/export').catch(function (err) {
          if (!err || !err.status) throw err;
          throw new Error(err.status === 429 ? t3('Bir saatte en fazla 10 dosya indirebilirsin. Biraz sonra yeniden dene.', 'You can download up to 10 files an hour. Try again a little later.', 'Höchstens 10 Dateien pro Stunde. Bitte später erneut versuchen.') : t3('Kayıtların şu anda tam okunamadı, bu yüzden eksik bir dosya indirilmedi. Yeniden dene.', 'Your records could not be read in full, so no incomplete file was saved. Try again.', 'Ihre Daten konnten nicht vollständig gelesen werden, deshalb wurde keine unvollständige Datei gespeichert. Bitte erneut versuchen.'));
        });
        if (!file || file.format !== 'ops-account-export-1') throw new Error(t3('Dosya eksik geldi, indirilmedi. Yeniden dene.', 'The file arrived incomplete and was not saved. Try again.', 'Die Datei kam unvollständig an und wurde nicht gespeichert.'));
        downloadJson('ops-hesap-kayitlari-' + jrnFmtIso(new Date()) + '.json', file);
      }, t3('Dosya hazır, indirme başladı.', 'The file is ready, the download has started.', 'Die Datei ist fertig, der Download läuft.'));
    };
    root.querySelectorAll('[data-method-file]').forEach(function (btn) {
      btn.onclick = function () { safeRun(async function () {
        var dom = STATE.insightDomain, d = STATE.insightCache[dom];
        downloadJson('ops-hesap-' + dom + '.json', d && { domain: dom, as_of: new Date().toISOString(), data_state: d.data_state, metrics: d.metrics, calculation: d.how_calculated });
      }); };
    });

    // Journal & Quick Note event handlers
    document.querySelectorAll('[data-jrn-mode]').forEach(function (el) {
      el.onclick = function () {
        STATE.journalMode = el.getAttribute('data-jrn-mode') || 'month';
        renderMain();
      };
    });
    document.querySelectorAll('[data-jrn-day]').forEach(function (el) {
      el.onclick = function () {
        var d = el.getAttribute('data-jrn-day');
        if (d) {
          STATE.journalSelectedDate = d;
          STATE.journalMonth = d.slice(0, 7);
          STATE.journalSearch = '';
          STATE.journalCategory = 'all';
          STATE.journalDateFrom = '';
          STATE.journalDateTo = '';
          renderMain();
        }
      };
    });
    document.querySelectorAll('[data-jrn-shift]').forEach(function (el) {
      el.onclick = function () {
        var delta = Number(el.getAttribute('data-jrn-shift') || 0);
        var dt = jrnParseIso(STATE.journalSelectedDate || jrnFmtIso(new Date()));
        if (STATE.journalMode === 'month') {
          var mDt = new Date(dt.getFullYear(), dt.getMonth() + delta, 1);
          STATE.journalMonth = jrnFmtIso(mDt).slice(0, 7);
          STATE.journalSelectedDate = jrnFmtIso(mDt);
        } else if (STATE.journalMode === 'week') {
          dt.setDate(dt.getDate() + (delta * 7));
          STATE.journalSelectedDate = jrnFmtIso(dt);
          STATE.journalMonth = STATE.journalSelectedDate.slice(0, 7);
        } else {
          dt.setDate(dt.getDate() + delta);
          STATE.journalSelectedDate = jrnFmtIso(dt);
          STATE.journalMonth = STATE.journalSelectedDate.slice(0, 7);
        }
        renderMain();
      };
    });
    var jrnToday = document.getElementById('exp2-jrn-today-btn');
    if (jrnToday) jrnToday.onclick = function () {
      var td = jrnFmtIso(new Date());
      STATE.journalSelectedDate = td;
      STATE.journalMonth = td.slice(0, 7);
      renderMain();
    };
    var jrnSearch = document.getElementById('exp2-jrn-search');
    if (jrnSearch) {
      jrnSearch.oninput = function () {
        var pos = jrnSearch.selectionStart || jrnSearch.value.length;
        STATE.journalSearch = jrnSearch.value;
        renderMain();
        var next = document.getElementById('exp2-jrn-search');
        if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (_) {} }
      };
    }
    var jrnCat = document.getElementById('exp2-jrn-cat');
    if (jrnCat) jrnCat.onchange = function () { STATE.journalCategory = jrnCat.value; renderMain(); };
    var jrnFrom = document.getElementById('exp2-jrn-from');
    if (jrnFrom) jrnFrom.onchange = function () { STATE.journalDateFrom = jrnFrom.value; renderMain(); };
    var jrnTo = document.getElementById('exp2-jrn-to');
    if (jrnTo) jrnTo.onchange = function () { STATE.journalDateTo = jrnTo.value; renderMain(); };

    var openDay = function (d) {
      STATE.journalSelectedDate = d;
      STATE.journalMonth = d.slice(0, 7);
      renderMain();
    };
    var jrnGoto = document.getElementById('exp2-jrn-goto');
    if (jrnGoto) jrnGoto.onchange = function () { if (/^\d{4}-\d{2}-\d{2}$/.test(jrnGoto.value) && jrnGoto.value > '1990') openDay(jrnGoto.value); };
    var jrnFile = document.getElementById('exp2-jrn-file');
    if (jrnFile) jrnFile.onclick = function () {
      safeRun(async function () {
        var all = (await apiGet('/v2/coo/journal')).notes || [], yes = t3('evet', 'yes', 'ja'), no = t3('hayır', 'no', 'nein');
        var head = [t3('Tarih', 'Date', 'Datum'), t3('Saat', 'Time', 'Uhrzeit'), t3('Konu', 'Topic', 'Thema'), t3('Başlık', 'Title', 'Titel'), t3('Not', 'Note', 'Notiz'), t3('Tekrar', 'Repeats', 'Wiederholung'), t3('Tamamlandı', 'Done', 'Erledigt'), t3('OPS okuyabilir', 'OPS may read', 'OPS darf lesen'), t3('Eklendi', 'Added', 'Hinzugefügt')];
        var rep = { daily: t3('her gün', 'every day', 'täglich'), weekly: t3('her hafta', 'every week', 'wöchentlich'), monthly: t3('her ay', 'every month', 'monatlich') };
        var cell = function (v) { v = String(v === null || v === undefined ? '' : v); return '"' + (/^[=+\-@\t\r]/.test(v) ? "'" : '') + v.replace(/"/g, '""') + '"'; };
        var rows = all.map(function (n) { var rem = n.reminder_at || n.category === 'reminder'; return [n.target_date, n.target_time, jrnCatLabel(n.category), n.title, n.body, rep[n.recurrence] || '', rem ? (n.reminder_completed ? yes : no) : '', n.allow_ai_context ? yes : no, String(n.created_at || '').slice(0, 10)]; });
        var a = document.createElement('a'), url = URL.createObjectURL(new Blob(['\ufeff' + [head].concat(rows).map(function (r) { return r.map(cell).join(lang() === 'en' ? ',' : ';'); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
        a.href = url; a.download = t3('ops-gunluk-', 'ops-journal-', 'ops-journal-') + jrnFmtIso(new Date()) + '.csv';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      }, t3('Günlük indirildi.', 'Journal downloaded.', 'Journal heruntergeladen.'));
    };
    var jrnClear = document.getElementById('exp2-jrn-clear');
    if (jrnClear) jrnClear.onclick = function () {
      STATE.journalSearch = STATE.journalDateFrom = STATE.journalDateTo = '';
      STATE.journalCategory = 'all';
      renderMain();
    };
    var jot = document.getElementById('exp2-jrn-quick-save');
    if (jot) jot.onclick = function () {
      var box = document.getElementById('exp2-jrn-quick'), rem = document.getElementById('exp2-jrn-remind'), text = box ? box.value.trim() : '';
      if (!text) { if (box) box.focus(); return; }
      var day = STATE.journalSelectedDate || jrnFmtIso(new Date()), remind = Boolean(rem && rem.checked), first = text.split('\n')[0];
      var draftKey = day + '|' + remind + '|' + text;
      if (!STATE.jotRequest || STATE.jotRequest.key !== draftKey) STATE.jotRequest = { key: draftKey, id: 'jot-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) };
      jot.disabled = true;
      safeRun(async function () {
        await apiSend('POST', '/v2/coo/journal', {
          title: first.length > 80 ? first.slice(0, 79) + '…' : first, body: text === first && first.length <= 80 ? '' : text,
          category: remind ? 'reminder' : 'general', target_date: day, target_time: remind ? '09:00' : '', reminder_at: remind ? day + 'T09:00' : '',
          timezone_name: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul', allow_ai_context: false, client_request_id: STATE.jotRequest.id,
        });
        STATE.jotRequest = null;
        var now = document.getElementById('exp2-jrn-quick'), chk = document.getElementById('exp2-jrn-remind');
        if (now) now.value = '';
        if (chk) chk.checked = false;
        await refreshBundle();
      }, remind ? t3('Hatırlatıcı kaydedildi.', 'Reminder saved.', 'Erinnerung gespeichert.') : t3('Not kaydedildi.', 'Note saved.', 'Notiz gespeichert.'));
    };
    var jrnNewBtn = document.getElementById('exp2-jrn-new-btn');
    if (jrnNewBtn) jrnNewBtn.onclick = function () {
      if (window.OPS_QUICK_NOTE && window.OPS_QUICK_NOTE.open) {
        window.OPS_QUICK_NOTE.open({ targetDate: STATE.journalSelectedDate || jrnFmtIso(new Date()) });
      }
    };
    document.querySelectorAll('[data-jrn-edit]').forEach(function (el) {
      el.onclick = function () {
        var nid = el.getAttribute('data-jrn-edit');
        var list = (STATE.bundle && STATE.bundle.journal && STATE.bundle.journal.notes) || [];
        var found = list.find(function (x) { return x.id === nid; });
        if (found && window.OPS_QUICK_NOTE && window.OPS_QUICK_NOTE.open) {
          window.OPS_QUICK_NOTE.open({ editNote: found });
        }
      };
    });
    document.querySelectorAll('[data-jrn-complete-rem]').forEach(function (el) {
      el.onclick = function () {
        var nid = el.getAttribute('data-jrn-complete-rem');
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/journal/' + encodeURIComponent(nid) + '/complete-reminder', { completed: true });
          await refreshBundle();
        }, t3('Hatırlatıcı güncellendi.', 'Reminder updated.', 'Erinnerung aktualisiert.'));
      };
    });
    document.querySelectorAll('[data-jrn-toggle-pin]').forEach(function (el) {
      el.onclick = function () {
        var nid = el.getAttribute('data-jrn-toggle-pin');
        var nextPin = el.getAttribute('data-next-pin') === '1';
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/journal', { id: nid, pinned: nextPin });
          await refreshBundle();
        });
      };
    });
    document.querySelectorAll('[data-jrn-toggle-ai]').forEach(function (el) {
      el.onclick = function () {
        var nid = el.getAttribute('data-jrn-toggle-ai');
        var nextAi = el.getAttribute('data-next-ai') === '1';
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/journal', { id: nid, allow_ai_context: nextAi });
          await refreshBundle();
        }, nextAi ? t3('OPS bu notu artık kullanabilir.', 'OPS may use this note now.', 'OPS darf diese Notiz jetzt nutzen.') : t3('Not özel yapıldı.', 'Note made private.', 'Notiz ist privat.'));
      };
    });
    document.querySelectorAll('[data-jrn-promote]').forEach(function (el) {
      el.onclick = function () {
        var tgt = el.getAttribute('data-jrn-promote');
        var nid = el.getAttribute('data-note-id');
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/journal/' + encodeURIComponent(nid) + '/promote', { target: tgt });
          await refreshBundle();
        }, tgt === 'action' ? t3('Aksiyon Merkezine aktarıldı.', 'Sent to Action Center.', 'Ins Aktionszentrum übertragen.') : t3('İşletme Hafızasına eklendi.', 'Saved to Business Memory.', 'In Business Memory gespeichert.'));
      };
    });
    document.querySelectorAll('[data-jrn-del]').forEach(function (el) {
      el.onclick = function () {
        var nid = el.getAttribute('data-jrn-del');
        safeRun(async function () {
          await apiSend('DELETE', '/v2/coo/journal/' + encodeURIComponent(nid));
          await refreshBundle();
        }, t3('Not silindi.', 'Note deleted.', 'Notiz gelöscht.'));
      };
    });
    var hcBtn = document.getElementById('exp2-qn-hc-toggle');
    if (hcBtn) hcBtn.onclick = function () {
      if (window.OPS_QUICK_NOTE && window.OPS_QUICK_NOTE.setHotCornerEnabled) {
        var cur = window.OPS_QUICK_NOTE.isHotCornerEnabled();
        var nextHc = !cur;
        window.OPS_QUICK_NOTE.setHotCornerEnabled(nextHc);
        if (token()) apiSend('POST', '/exp2/preferences', { hot_corner_enabled: nextHc }).catch(function () {});
        renderMain();
      }
    };
    var qnOpenBtn = document.getElementById('exp2-qn-open-btn');
    if (qnOpenBtn) qnOpenBtn.onclick = function () {
      if (window.OPS_QUICK_NOTE && window.OPS_QUICK_NOTE.open) window.OPS_QUICK_NOTE.open();
    };

    // Experience 2.4 Demo, Category Explorer, Workflow Buttons, and OPS Circle 2.0 Events
    var entDemo = document.getElementById('exp2-enter-demo-btn');
    if (entDemo) entDemo.onclick = function () {
      if (typeof window.opsEnterDemo === 'function') window.opsEnterDemo();
    };
    var rstDemo = document.getElementById('exp2-demo-reset-btn');
    if (rstDemo) rstDemo.onclick = function () {
      STATE.myOps = null;
      if (typeof window.opsResetDemo === 'function') window.opsResetDemo();
    };
    var extDemo = document.getElementById('exp2-demo-exit-btn');
    if (extDemo) extDemo.onclick = function () {
      if (typeof window.opsExitDemo === 'function') window.opsExitDemo();
    };
    var hqDemoBtn = document.getElementById('exp2-demo-hq-btn');
    if (hqDemoBtn) hqDemoBtn.onclick = function () {
      safeRun(async function () {
        if (!STATE.hqPreviewData) STATE.hqPreviewData = await apiGet('/demo/hq-preview');
        STATE.hqPreviewOpen = !STATE.hqPreviewOpen;
        renderMain();
      });
    };
    var hqDemoClose = document.getElementById('exp2-demo-hq-close');
    if (hqDemoClose) hqDemoClose.onclick = function () {
      STATE.hqPreviewOpen = false;
      renderMain();
    };

    var unitSel = document.getElementById('exp2-unit-sku');
    if (unitSel) unitSel.onchange = function () { STATE.unitSku = unitSel.value; renderMain(true); var again = document.getElementById('exp2-unit-sku'); if (again) again.focus(); };
    var stockAll = document.getElementById('exp2-stock-all');
    if (stockAll) stockAll.onclick = function () { STATE.stockAll = !STATE.stockAll; renderMain(true); var again = document.getElementById('exp2-stock-all'); if (again) again.focus(); };
    root.querySelectorAll('[data-report-dl]').forEach(function (btn) { btn.onclick = function () { var real = document.getElementById('report-' + btn.getAttribute('data-report-dl')); if (real) real.click(); }; });
    root.querySelectorAll('[data-ins-group]').forEach(function (grpBtn) {
      grpBtn.onclick = function () {
        var gid = grpBtn.getAttribute('data-ins-group');
        var grp = INSIGHT_GROUPS.find(function (g) { return g.id === gid; });
        if (grp && grp.tabs.length) {
          STATE.insightGroup = gid;
          if (grp.tabs.indexOf(STATE.insightDomain) < 0) {
            STATE.insightDomain = grp.tabs[0];
          }
          updateCrumb();
          renderMain();
          if (STATE.insightDomain !== 'stage3d' && !STATE.insightCache[STATE.insightDomain]) {
            loadInsightDomain(STATE.insightDomain);
          }
        }
      };
    });

    root.querySelectorAll('[data-quick-act-id]').forEach(function (qbtn) {
      qbtn.onclick = function () {
        var aid = qbtn.getAttribute('data-quick-act-id');
        var st = qbtn.getAttribute('data-quick-act-st');
        var until = qbtn.getAttribute('data-quick-act-until');
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/actions/' + encodeURIComponent(aid), until ? { status: st, snoozed_until: until, lang: lang() } : { status: st, lang: lang() });
          STATE.selectedActionId = aid;
          await refreshBundle();
        }, st === 'In Progress' ? t3('Başladın. OPS bugünkü rakamları başlangıç olarak kaydetti.', 'Started. OPS saved today’s figures as the starting point.', 'Gestartet. OPS hat die heutigen Zahlen als Ausgangspunkt gespeichert.')
          : st === 'Completed' ? t3('Tamamlandı. Şimdi sonucu ölçebilirsin.', 'Done. You can now measure the result.', 'Erledigt. Jetzt können Sie das Ergebnis messen.')
          : st === 'Snoozed' ? t3('Ertelendi. Günü gelince yeniden göstereceğim.', 'Postponed. It will come back on that day.', 'Verschoben. Es erscheint an dem Tag wieder.')
          : t3('Aksiyon güncellendi.', 'Action updated.', 'Aktion aktualisiert.'));
      };
    });
    var actVerifyBtn = document.getElementById('exp2-act-verify-btn');
    if (actVerifyBtn) actVerifyBtn.onclick = function () {
      var aid = actVerifyBtn.getAttribute('data-aid');
      var out = ((document.getElementById('exp2-act-outcome') || {}).value || '').trim();
      var src = (document.getElementById('exp2-act-source') || {}).value || 'self_reported';
      if (!out) {
        STATE.lastError = t3('Doğrulamadan önce gözlemlediğiniz sonucu kısaca yazın.', 'Briefly describe what you observed before verifying.', 'Beschreiben Sie kurz Ihre Beobachtung vor der Verifizierung.');
        renderMain();
        return;
      }
      safeRun(async function () {
        await apiSend('POST', '/v2/coo/actions/' + encodeURIComponent(aid), {
          status: 'Verified',
          actual_outcome: out,
          measurement_source: src,
          lang: lang(),
        });
        await refreshBundle();
      }, t3('Aksiyon sonucu kanıtla doğrulandı.', 'Action outcome verified with evidence.', 'Ergebnis verifiziert.'));
    };

    if (STATE.view === 'community') window.OPS_CIRCLE.bind();
    if (window.OPS_PLAN) window.OPS_PLAN.bind();
    if (window.OPS_STATEMENT) window.OPS_STATEMENT.bind();
    if (window.OPS_ORDERS) window.OPS_ORDERS.bind();
    if (window.OPS_SUPPLY) window.OPS_SUPPLY.bind();
  }

  // Override BOTH legacy `go` and `goTo` cleanly so every module button routes into Experience 2.0
  function hookLegacyRouter() {
    if (window._exp2RouterHooked) return;
    var origGo = typeof window.go === 'function' ? window.go : null;
    window._exp2RouterHooked = true;
    window.go = window.goTo = function (id) {
      try { if (origGo) origGo(id); } catch (_) {}
      navigate(id);
    };
  }

  function applyTheme(mode, syncServer, fromServer) {
    try {
      if (mode && !fromServer) themeChosenHere = true;
      var m = String(mode || localStorage.getItem('ops-theme') || 'system').toLowerCase();
      if (m === 'dark' || m === 'light') {
        document.documentElement.setAttribute('data-theme', m);
        localStorage.setItem('ops-theme', m);
        if (syncServer && token()) {
          window.__opsLocalThemeLocked = true;
          apiSend('POST', '/exp2/preferences', { preferred_theme: m }).catch(function () {}).finally(function () {
            setTimeout(function () { window.__opsLocalThemeLocked = false; }, 1200);
          });
        }
      } else {
        // "System" follows the device. The answer is written on the page so every colour token resolves the same way.
        localStorage.removeItem('ops-theme');
        document.documentElement.setAttribute('data-theme', window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      }
    } catch (_) {}
  }

  window.OPS_EXP2 = {
    navigate: navigate,
    refresh: refreshBundle,
    loadInsight: loadInsightDomain,
    setTheme: applyTheme,
    state: STATE,
  };

  function boot() {
    applyTheme();
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (!localStorage.getItem('ops-theme')) applyTheme('system'); }); } catch (_) {}
    ensureShellDOM();
    hookLegacyRouter();
    renderMain();
    wantBundle();

    function onLangChange(ev) {
      if (ev && ev.detail && ev.detail.language) _explicitLang = String(ev.detail.language).toLowerCase();
      else _explicitLang = null;
      if (token() && _explicitLang) {
        apiSend('POST', '/exp2/preferences', { preferred_language: _explicitLang }).catch(function () {});
      }
      STATE.insightCache = {};
      STATE.insightFailed = {};
      dropInsightFlight();
      renderSidebar();
      syncHeaderUtilities();
      updateCrumb();
      renderMain();
      wantBundle(); // the key holds the language, so an answer in the old one is dropped
    }
    document.addEventListener('ops-language-change', onLangChange);
    document.addEventListener('ops-fx-change', function () { renderMain(); });
    window.addEventListener('ops-fx-change', function () { renderMain(); });
    document.addEventListener('ops-journal-changed', function (ev) {
      if (ev && ev.detail && ev.detail.note && ev.detail.note.target_date) {
        STATE.journalSelectedDate = String(ev.detail.note.target_date).slice(0, 10);
        STATE.journalMonth = STATE.journalSelectedDate.slice(0, 7);
      }
      refreshBundle();
    });
    // Cross-device sync on resume / tab focus / reconnect (throttled >= 15s)
    var lastSyncAt = Date.now();
    function maybeSyncWorkspace() {
      var now = Date.now();
      if (now - lastSyncAt < 15000) return;
      if (document.visibilityState === 'hidden' || navigator.onLine === false) return;
      if (!token() || document.documentElement.classList.contains('ops-auth-locked')) return;
      lastSyncAt = now;
      wantBundle(true);
      if (STATE.view === 'community') window.OPS_CIRCLE.load();
    }
    window.addEventListener('focus', maybeSyncWorkspace);
    window.addEventListener('online', maybeSyncWorkspace);
    document.addEventListener('visibilitychange', maybeSyncWorkspace);
    // Two devices open side by side never lose focus, so a visible page also looks by itself.
    setInterval(maybeSyncWorkspace, 60000);
    // Re-sync workspace immediately whenever auth token/user changes (e.g. Demo enter/exit/reset or account switch)
    var screenOwner = window.opsAccountOf ? window.opsAccountOf(token()) : token();
    function onAuthChanged(ev) {
      var u = ev && ev.detail && ev.detail.user;
      if (u && u.email) window.OPS_AUTH_EMAIL = u.email;
      // What one account was writing is not the next one's draft.
      var now = window.opsAccountOf ? window.opsAccountOf(token()) : token();
      if (now !== screenOwner) STATE.actionDraft = { title: '', category: 'Profit', due_date: '', suggested_action: '', client_request_id: '' };
      screenOwner = now;
      // Never show one account's figures to the next one while (or if) its own data is still loading.
      pressing = false; // and never wait for a finger to do it
      dropBundleFlight();
      STATE.bundle = null;
      STATE.activeConvId = null;
      STATE.selectedActionId = null;
      STATE.lastError = '';
      STATE.toast = '';
      STATE.insightCache = {};
      STATE.insightFailed = {};
      dropInsightFlight();
      STATE.loadIssue = '';
      STATE.loadedAt = 0;
      STATE.syncClosed = '';
      STATE.dropShop = '';
      STATE.linkCode = null;
      STATE.myOps = null;
      STATE.logo = null; STATE.logoAsked = ''; STATE.logoBusy = false;
      STATE.editHome = false;
      STATE.mySaid = 0;
      STATE.syncBusy = false;
      STATE.asking = false;
      STATE.askingText = '';
      STATE.notifOpen = false;
      STATE.hqPreviewOpen = false;
      STATE.hqPreviewData = null;
      window.OPS_CIRCLE.reset();
      if (token()) {
        refreshBundle();
        if (STATE.view === 'community') window.OPS_CIRCLE.load();
      } else {
        renderMain();
      }
    }
    document.addEventListener('ops-auth-changed', onAuthChanged);
    // The store lists and detailed figures arrive after the summary; draw again only if they change what is said about the store.
    var healthDrawn = '';
    document.addEventListener('ops-auth-changed', function () { healthDrawn = ''; });
    document.addEventListener('ops-rights-changed', function () { STATE.rights = null; if (STATE.view === 'settings' && STATE.settingTab === 'billing') loadRights(); });
    document.addEventListener('ops-stores-changed', function () { refreshBundle(false, true); });
    document.addEventListener('ops-shop-changed', function () {
      dropInsightFlight(); STATE.insightCache = {}; STATE.insightFailed = {}; STATE.bundle = null;
      refreshBundle();
      if (STATE.view === 'insights' && STATE.insightDomain) loadInsightDomain(STATE.insightDomain);
    });
    function onStoreNews() {
      var h = storeHealth(), key = healthKey(h) + '|' + (h.shops || []).length + '|' + Boolean(liveNumbers().profit.connected_channels) + '|' + JSON.stringify(((window.opsStoreList && window.opsStoreList().parts) || {}).rows || 0);
      // Settings lists the connections themselves, so there any change of one of them counts.
      if (STATE.view === 'settings' && STATE.settingTab === 'connections' && window.opsGetConnectionSnapshot) key += JSON.stringify(window.opsGetConnectionSnapshot());
      if (key === healthDrawn) return;
      healthDrawn = key;
      syncHeaderUtilities();
      renderMain(true);
    }
    document.addEventListener('ops-connections-updated', onStoreNews);
    document.addEventListener('ops-report-data-changed', onStoreNews);
    // The gate can also open without that event. Only locked to unlocked counts: other class changes are no reason to reload.
    var wasLocked = document.documentElement.classList.contains('ops-auth-locked');
    var obs = new MutationObserver(function () {
      var locked = document.documentElement.classList.contains('ops-auth-locked');
      if (wasLocked && !locked && !STATE.bundle) wantBundle();
      wasLocked = locked;
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
