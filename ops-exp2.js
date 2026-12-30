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

  function fmtMoney(val, sourceCur) {
    if (val === null || val === undefined || val === '') return t3('Veri yok', 'Unavailable', 'Nicht verfügbar');
    var n = Number(val);
    if (!isFinite(n)) return t3('Veri yok', 'Unavailable', 'Nicht verfügbar');
    var target = cur();
    try {
      if (window.opsFx && typeof window.opsFx.convert === 'function' && typeof window.opsFx.format === 'function') {
        return window.opsFx.format(window.opsFx.convert(n, sourceCur || target, target), target);
      }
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

  async function apiGet(path) {
    var r, asked = token();
    try {
      r = await fetch(API + path, { headers: apiHeaders() });
    } catch (_) {
      // A dropped connection is common on phones; reading again is safe, so try once more before saying it failed.
      await new Promise(function (res) { setTimeout(res, 600); });
      r = await fetch(API + path, { headers: apiHeaders() });
    }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var d = await r.json();
    if (window.opsSameAccount && !window.opsSameAccount(asked, token())) throw new Error('account_changed');
    return d;
  }

  async function apiSend(method, path, body) {
    var r = await fetch(API + path, {
      method: method,
      headers: apiHeaders(),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    var d = {};
    try { d = await r.json(); } catch (_) {}
    if (!r.ok) throw new Error(d.detail || ('HTTP ' + r.status));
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
    circleSectorFilter: 'all',
    circleBundle: null,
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
    cobuild: { view: 'community', circleTab: 'missions' },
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
    out = out.replace(/(^|[^\d.,])(\d{4,}(?:\.\d+)?)(?=\s+(?:net satış|net kâr|net sales|net profit|Nettoumsatz|Nettogewinn))/g, function (m, p, n) { return p + fmtMoney(Number(n), (STATE.bundle || {}).currency); });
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

    // Render Experience 2.0 sidebar inside <aside>
    renderSidebar();
    syncHeaderUtilities();
  }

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
      var b = STATE.bundle;
      var isDemo = !!(b && b.is_demo);
      var connected = !!(b && b.connected);
      var reauth = !!(b && b.needs_reauth);
      var arriving = firstLoad();
      var dotCls = isDemo || arriving ? 'exp2-dot' : (connected ? (reauth ? 'exp2-dot warn' : 'exp2-dot') : 'exp2-dot off');
      var lbl = arriving
        ? t3('Bağlanıyor', 'Connecting', 'Verbindet')
        : isDemo
        ? t3('Örnek veri', 'Sample data', 'Beispieldaten')
        : connected
          ? (reauth ? t3('Shopify izni yenilenmeli', 'Shopify needs reconnecting', 'Shopify neu verbinden') : t3('Shopify canlı', 'Shopify live', 'Shopify live'))
          : t3('Mağaza bağlı değil', 'No store connected', 'Kein Shop verbunden');
      sp.innerHTML = '<span class="' + dotCls + '"></span><span>' + esc(lbl) + '</span>';
    }

    // Attach notification handler to existing topbar bell cleanly without creating a second bell
    var existingBell = topRight.querySelector('#ops-bell-btn, .ops-bell-btn, button[aria-label*="Bildirim"], button[aria-label*="Notification"]');
    if (existingBell) {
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

  function renderSidebar() {
    var aside = document.querySelector('aside');
    if (!aside) return;
    var open = openActionCount();
    var pins = getPins();
    var modules = pins.concat(['stage3d', 'financial', 'tax', 'product', 'inventory', 'customer', 'marketing', 'market', 'forecasting', 'simulator', 'reports'].filter(function (m) { return pins.indexOf(m) < 0; }));

    var scroller = aside.querySelector('.exp2-nav');
    var keepScroll = scroller ? scroller.scrollTop : 0;

    aside.innerHTML =
      '<div class="exp2-brand-head">' +
        '<div class="exp2-brand-mark">OPS<span>.</span></div>' +
      '</div>' +
      '<nav class="exp2-nav" aria-label="' + esc(t3('Ana gezinme', 'Primary navigation', 'Hauptnavigation')) + '">' +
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
        '<div class="exp2-nav-divider"></div>' +
        '<button type="button" class="exp2-nav-btn' + (STATE.view === 'settings' ? ' active' : '') + '" data-exp2-nav="settings">' + OD.icon('settings') + '<span>' + esc(t3('Ayarlar ve mağaza', 'Settings & store', 'Einstellungen')) + '</span></button>' +
      '</nav>' +
      '<div class="exp2-side-footer">' +
        '<div class="exp2-side-motto">Understand. Act. Grow.</div>' +
        '<div class="exp2-side-legal">' +
          '<a href="legal.html#privacy">' + esc(t3('Gizlilik', 'Privacy', 'Datenschutz')) + '</a>' +
          '<a href="legal.html#terms">' + esc(t3('Koşullar', 'Terms', 'AGB')) + '</a>' +
          '<a href="index.html">' + esc(t3('Ana sayfa', 'Home page', 'Startseite')) + '</a>' +
        '</div>' +
      '</div>';
    scroller = aside.querySelector('.exp2-nav');
    if (scroller) scroller.scrollTop = keepScroll;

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
  }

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
      : (STATE.view === 'settings' ? ('settings:' + STATE.settingTab) : (STATE.view === 'community' && STATE.circleTab === 'missions' ? 'community' : ''));
    var mountedLegacyId = LEGACY_MOUNT_MAP[activeLegacyKey] || '';

    var adopted = ADOPTED_BLOCKS[activeLegacyKey] || ADOPTED_BLOCKS[STATE.view] || [];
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
    cr.textContent = map[STATE.view] || 'OPS';
  }

  function navigate(dest, opts) {
    opts = opts || {};
    var mapped = LEGACY_TO_EXP2[dest] || { view: dest };
    STATE.view = mapped.view || 'overview';
    if (opts.insightDomain || mapped.insightDomain) STATE.insightDomain = opts.insightDomain || mapped.insightDomain;
    if (opts.settingTab || mapped.settingTab) STATE.settingTab = opts.settingTab || mapped.settingTab;
    if (opts.circleTab || mapped.circleTab) STATE.circleTab = opts.circleTab || mapped.circleTab;
    if (STATE.view === 'settings' && STATE.settingTab === 'goals') STATE.view = 'community';
    if (opts.actionId !== undefined) STATE.selectedActionId = opts.actionId;
    renderSidebar();
    updateCrumb();
    renderMain();
    if (STATE.view === 'community') document.dispatchEvent(new CustomEvent('ops-community-open'));
    if (STATE.view === 'insights' && STATE.insightDomain !== 'stage3d' && !STATE.insightCache[STATE.insightDomain]) {
      loadInsightDomain(STATE.insightDomain);
    }
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) {}
  }

  var bundleSeq = 0;
  // Signed in, but this account's figures have not arrived yet. Not the same as having no data, so nothing may say "no data".
  function firstLoad() { return Boolean(STATE.loading && !STATE.bundle && token()); }
  function loadingText() { return t3('Verilerin getiriliyor…', 'Getting your data…', 'Ihre Daten werden geladen…'); }
  function renderFirstLoad() {
    return '<section class="exp2-card od-first-load" role="status" aria-busy="true"><p>' + esc(loadingText()) + '</p>' +
      '<div class="exp2-skeleton" style="width:46%"></div><div class="exp2-skeleton" style="width:72%"></div><div class="exp2-skeleton" style="width:60%"></div></section>';
  }

  var serverTheme = null;       // the account's theme as last received
  var themeChosenHere = false;  // a theme was picked on this page
  async function refreshBundle(throwOnError, background) {
    if (!token()) return;
    // Refreshes can overlap (save, tab focus, language change). Only the newest answer may be shown,
    // otherwise a slow older one brings back the state from before the last save.
    var seq = ++bundleSeq;
    STATE.loading = true;
    if (firstLoad()) syncHeaderUtilities();
    if (!background) renderMain(); // the form that was just sent is empty again; anything typed from here on is kept
    try {
      var data = await apiGet('/exp2/bundle?lang=' + encodeURIComponent(lang()));
      if (seq !== bundleSeq) return;
      STATE.bundle = data;
      STATE.refreshFailedAfterSave = false;
      if (data && data.sync_error) {
        STATE.lastError = t3('Mağaza rakamları şu anda hesaplanamadı. Bağlantınız duruyor; birazdan yeniden denenecek.', 'Store figures could not be calculated right now. Your connection is intact; OPS will try again shortly.', 'Die Shop-Zahlen konnten gerade nicht berechnet werden. Ihre Verbindung besteht weiter; OPS versucht es gleich erneut.');
      }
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
      // Offline / unauthenticated safe fallback without fabricating revenue figures
      if (!STATE.bundle) {
        STATE.bundle = {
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
      if (throwOnError) throw err;
    } finally {
      if (seq === bundleSeq) {
        STATE.loading = false;
        syncHeaderUtilities();
        renderSidebar();
        renderMain(true);
      }
    }
  }

  async function loadInsightDomain(domain) {
    if (!token()) return;
    try {
      var d = await apiGet('/exp2/insights/' + encodeURIComponent(domain) + '?lang=' + encodeURIComponent(lang()));
      if (d && d.insight) {
        STATE.insightCache[domain] = d.insight;
        if (STATE.view === 'insights' && STATE.insightDomain === domain) renderMain();
      }
    } catch (_) {}
  }

  async function askOpsSubmit(questionText) {
    var q = (questionText || '').trim();
    if (!q) return;
    STATE.view = 'ask';
    STATE.asking = true;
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
      STATE.lastError = t3('OPS yanıtı alınamadı: ', 'Unable to reach Ask OPS: ', 'Fehler bei Ask OPS: ') + err.message;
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
  function periodChange(k) {
    var known = function (v) { return v !== null && v !== undefined; };
    var signed = function (v, text) { return (Number(v) > 0 ? '+' : (Number(v) < 0 ? '−' : '')) + text; };
    if (!k.period_comparison_available) return {
      title: t3('Önceki dönem birikimi bekleniyor', 'Awaiting prior period', 'Vorperiode ausstehend'),
      detail: t3('En az iki aylık veya mağaza verisi biriktiğinde kıyas otomatik görünür.', 'Unlocks automatically once two periods exist.', 'Automatisch ab zwei Perioden verfügbar.'),
    };
    var parts = [];
    if (known(k.profit_delta_pct)) parts.push(t3('Net kâr: ', 'Net profit: ', 'Nettogewinn: ') + signed(k.profit_delta_pct, OD.pct(Math.abs(k.profit_delta_pct))));
    if (known(k.margin_delta_pp)) parts.push(t3('Kâr marjı: ', 'Profit margin: ', 'Gewinnmarge: ') + signed(k.margin_delta_pp, OD.num(Math.abs(k.margin_delta_pp)).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')) + ' ' + t3('puan', 'pts', 'Pkt.')));
    return {
      title: t3('Gelir: ', 'Revenue: ', 'Umsatz: ') + (known(k.revenue_delta_pct) ? signed(k.revenue_delta_pct, OD.pct(Math.abs(k.revenue_delta_pct))) : t3('bilinmiyor', 'unknown', 'unbekannt')),
      detail: parts.length ? parts.join(' · ') : t3('Kârın değişimi eldeki verilerle bilinmiyor.', 'The change in profit is unknown from the data so far.', 'Die Gewinnänderung ist mit den vorhandenen Daten nicht bekannt.'),
    };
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

  // ── UX-201: OVERVIEW ──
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

    var demoBannerHtml = isDemo
      ? '<div class="exp2-demo-banner">' +
          '<div class="od-grow">' +
            '<strong>' + esc(t3('Örnek mağazayı geziyorsun: Aurellia Nordic Atelier', 'You are exploring a sample store: Aurellia Nordic Atelier', 'Sie sehen einen Beispiel-Shop: Aurellia Nordic Atelier')) + '</strong>' +
            '<p>' + esc(t3('12 aylık sentetik veri. Her şey çalışır, gerçek hesabına dokunmaz.', '12 months of synthetic data. Everything works and nothing touches your real account.', '12 Monate synthetische Daten. Ihr echtes Konto bleibt unberührt.')) + '</p>' +
          '</div>' +
          '<div class="exp2-demo-actions">' +
            '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-demo-hq-btn">' + esc(t3('HQ önizlemesi', 'HQ preview', 'HQ-Vorschau')) + '</button>' +
            '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-demo-reset-btn">' + esc(t3('Baştan başlat', 'Start over', 'Neu starten')) + '</button>' +
            '<button type="button" class="exp2-btn exp2-btn-dark exp2-btn-sm" id="exp2-demo-exit-btn">' + esc(t3('Kendi hesabıma dön', 'Back to my account', 'Zurück zu meinem Konto')) + '</button>' +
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

    var demoBtn = !isDemo && !b.connected
      ? '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-enter-demo-btn">' + esc(t3('12 aylık demoyu gez', 'Explore the 12-month demo', '12-Monate-Demo ansehen')) + '</button>' : '';
    var steps = Math.max(1, Number(ob.total_steps) || 6);
    var onboardHtml = !ob.all_done
      ? '<div class="od-setup">' +
          '<div class="od-setup-bar" role="img" aria-label="' + esc(ob.completed_count + ' / ' + steps) + '">' + Array.apply(null, { length: steps }).map(function (_, i) { return '<i' + (i < Number(ob.completed_count) ? ' class="on"' : '') + '></i>'; }).join('') + '</div>' +
          '<div class="od-grow">' + esc(t3('Kurulumda ' + (steps - ob.completed_count) + ' adım kaldı. Tamamladıkça OPS daha kesin konuşur.', (steps - ob.completed_count) + ' setup steps left. Each one makes OPS more precise.', 'Noch ' + (steps - ob.completed_count) + ' Schritte. Jeder macht OPS genauer.')) + '</div>' +
          '<div class="exp2-demo-actions">' + demoBtn + '<button type="button" class="exp2-btn exp2-btn-sm" data-nav="onboarding">' + esc(t3('Kuruluma devam et', 'Continue setup', 'Setup fortsetzen')) + '</button></div>' +
        '</div>'
      : (demoBtn ? '<div class="od-setup"><div class="od-grow">' + esc(t3('Mağazanı bağlamadan önce her şeyi örnek veriyle deneyebilirsin.', 'Try everything with sample data before you connect a store.', 'Testen Sie alles mit Beispieldaten, bevor Sie einen Shop verbinden.')) + '</div>' + demoBtn + '</div>' : '');

    var flowSteps = [
      { label: t3('Veri al', 'Sync data', 'Daten'), val: isDemo ? t3('12 aylık örnek', '12-month sample', '12M-Beispiel') : (b.connected ? t3('Mağaza bağlı', 'Store connected', 'Shop verbunden') : t3('Elle giriş', 'Manual entry', 'Manuell')), state: (b.connected || isDemo) ? 'done' : 'active' },
      { label: t3('Analiz et', 'Analyze', 'Analysieren'), val: k.net_profit !== null && k.net_profit !== undefined ? t3('Net kâr hesaplandı', 'Net profit computed', 'Gewinn berechnet') : t3('Veri bekleniyor', 'Waiting for data', 'Wartet auf Daten'), state: k.net_profit !== null && k.net_profit !== undefined ? 'done' : '' },
      { label: t3('Açıkla', 'Explain', 'Erklären'), val: (brief.items || []).length + ' ' + t3('bulgu', 'findings', 'Befunde'), state: (brief.items || []).length ? 'done' : '' },
      { label: t3('Öner', 'Recommend', 'Empfehlen'), val: actions.length + ' ' + t3('öncelik', 'priorities', 'Prioritäten'), state: actions.length ? 'done' : '' },
      { label: t3('Uygula', 'Act', 'Handeln'), val: (b.actions || []).filter(function (a) { return a.status === 'In Progress'; }).length + ' ' + t3('sürüyor', 'in progress', 'laufend'), state: actions.length ? 'active' : '' },
      { label: t3('Sonucu ölç', 'Measure', 'Messen'), val: (mom.verified_count || 0) + ' ' + t3('doğrulandı', 'verified', 'verifiziert'), state: (mom.verified_count || 0) > 0 ? 'done' : '' },
    ];

    var cmp = Boolean(k.period_comparison_available);
    var vs = t3('önceki döneme göre', 'vs prior period', 'ggü. Vorperiode');
    var has = function (v) { return v !== null && v !== undefined; };
    var none = t3('Veri yok', 'No data', 'Keine Daten');

    return demoBannerHtml +
      '<div class="od-hero">' +
        '<div class="od-hero-main">' +
          '<h1 class="exp2-h1">' + esc(t3('Günaydın, ', 'Good morning, ', 'Guten Morgen, ')) + esc(name) + '.</h1>' +
          '<p class="exp2-subtitle">' + esc(humanText((brief.items && brief.items[0] && brief.items[0].what_happened) || brief.headline || t3('Günlük özetin hazır.', 'Your daily summary is ready.', 'Ihr Tagesüberblick ist bereit.'))) + '</p>' +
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

      '<div class="od-kpis">' +
        kpiCell({ fam: 'finance', go: 'financial', label: t3('Gelir', 'Revenue', 'Umsatz'), value: has(k.revenue) ? fmtMoney(k.revenue) : none, missing: !has(k.revenue), delta: cmp ? k.revenue_delta_pct : null, note: cmp && has(k.revenue_delta_pct) ? vs : t3('Önceki dönem verisi birikiyor', 'Prior period still building', 'Vorperiode baut sich auf'), series: col('revenue') }) +
        kpiCell({ fam: 'inventory', go: 'financial', label: t3('Net kâr', 'Net profit', 'Nettogewinn'), value: has(k.net_profit) ? fmtMoney(k.net_profit) : none, missing: !has(k.net_profit), delta: cmp ? k.profit_delta_pct : null, note: cmp && has(k.profit_delta_pct) ? vs : t3('Bilinen giderler düşüldü', 'After known costs', 'Nach bekannten Kosten'), series: col('net_profit') }) +
        kpiCell({ fam: 'products', go: 'product', label: t3('Kâr marjı', 'Profit margin', 'Gewinnmarge'), value: has(k.margin_pct) ? OD.pct(k.margin_pct) : none, missing: !has(k.margin_pct), delta: cmp ? k.margin_delta_pp : null, deltaUnit: 'pp', note: cmp && has(k.margin_delta_pp) ? vs : t3('Her 100 birim satıştan kalan', 'Kept from every 100 sold', 'Bleibt von je 100 Umsatz'), series: col('margin_pct') }) +
        kpiCell({ fam: 'customers', go: 'customer', label: t3('Sipariş', 'Orders', 'Bestellungen'), value: has(k.orders) ? Number(k.orders).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')) : none, missing: !has(k.orders), delta: null, note: has(k.orders) && Number(k.orders) > 0 && has(k.revenue) ? t3('Ortalama sepet ', 'Average basket ', 'Ø Warenkorb ') + fmtMoney(Math.round(k.revenue / k.orders)) : t3('Mağaza bağlanınca görünür', 'Appears once a store is connected', 'Erscheint nach Shop-Verbindung'), series: col('orders') }) +
      '</div>' +

      '<div id="exp2-3d-slot"></div>' +

      '<section class="od-section">' +
        '<div class="od-section-head"><h2>' + esc(t3('İşletmenin her parçası', 'Every part of your business', 'Jeder Teil Ihres Geschäfts')) + '</h2><p>' + esc(t3('Sık baktıklarını sabitle, menünün başına gelsin.', 'Pin what you check often and it moves to the top of the menu.', 'Angeheftete Bereiche stehen oben im Menü.')) + '</p></div>' +
        '<div class="od-dir">' + moduleDirectory() + '</div>' +
      '</section>' +

      '<div class="od-split">' +
        '<section class="exp2-card">' +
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
        '</section>' +
        '<section class="exp2-card">' +
          '<div class="od-section-head"><h2>' + esc(t3('OPS arka planda ne yapıyor?', 'What OPS does in the background', 'Was OPS im Hintergrund tut')) + '</h2></div>' +
          '<ol class="exp2-auto-loop" aria-label="Automated OPS Loop">' +
            flowSteps.map(function (st) { return '<li class="exp2-loop-step ' + st.state + '"><b>' + esc(st.label) + '</b><span>' + esc(st.val) + '</span></li>'; }).join('') +
          '</ol>' +
        '</section>' +
      '</div>';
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
      financial: has(k.net_profit) ? fmtMoney(k.net_profit) + ' ' + t3('net kâr', 'net profit', 'Gewinn') : '',
      tax: has(k.cash_reserve) ? fmtMoney(k.cash_reserve) + ' ' + t3('ayrıldı', 'set aside', 'zurückgelegt') : '',
      product: skus ? skus + ' ' + t3('ürün', 'products', 'Produkte') : (has(m('product').sku_count) ? m('product').sku_count + ' ' + t3('ürün', 'products', 'Produkte') : ''),
      inventory: has(m('inventory').critical_stock_skus) ? m('inventory').critical_stock_skus + ' ' + t3('üründe risk', 'at risk', 'gefährdet') : '',
      customer: has(m('customer').customers_count) ? m('customer').customers_count + ' ' + t3('müşteri', 'customers', 'Kunden') : '',
      marketing: Number(adSum.roas || adSum.blended_roas) > 0 ? Number(adSum.roas || adSum.blended_roas).toFixed(1) + '× ROAS' : (Number(L.pnl.blended_roas) > 0 ? Number(L.pnl.blended_roas).toFixed(1) + '× ROAS' : (channels ? channels + ' ' + t3('kanal', 'channels', 'Kanäle') : '')),
      market: '', forecasting: has(m('forecasting').projected_horizon_total) ? fmtMoney(m('forecasting').projected_horizon_total) : '', simulator: '', reports: 'PDF, Excel, JSON',
    };
    return ['stage3d', 'financial', 'tax', 'product', 'inventory', 'customer', 'marketing', 'market', 'forecasting', 'simulator', 'reports'].map(function (id) {
      var meta = getModuleMeta(id), pinned = pins.indexOf(id) >= 0;
      var pinLbl = pinned ? t3('Sabitlemeyi kaldır', 'Unpin', 'Lösen') : t3('Sabitle', 'Pin', 'Anheften');
      return '<div class="od-dir-item" data-fam="' + OD.family(id) + '">' +
        '<button type="button" class="od-dir-open" data-go-ins="' + id + '"><span class="od-badge">' + OD.icon(id) + '</span><b>' + esc(meta.title) + '</b><small>' + esc(meta.desc) + '</small>' + (fig[id] ? '<em>' + esc(fig[id]) + '</em>' : '') + '</button>' +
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
    if (!(Number(y.orders) > 0)) return head + '<p class="od-foot-note">' + esc(t3('Dün sipariş gelmedi.', 'No orders came in yesterday.', 'Gestern gab es keine Bestellungen.')) + '</p>';
    var row = function (l, v) { return '<div><dt>' + esc(l) + '</dt><dd>' + esc(v) + '</dd></div>'; };
    return head + '<dl class="od-facts od-yesterday">' +
      row(t3('Sipariş', 'Orders', 'Bestellungen'), Number(y.orders).toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'))) +
      row(t3('Satış', 'Sales', 'Umsatz'), fmtMoney(y.net_sales, p.currency)) + '</dl>';
  }

  function renderBrief(b) {
    var name = (b.user && b.user.name) || t3('Kurucu', 'Founder', 'Gründer');
    var k = b.kpis || {};
    var brief = b.daily_brief || { items: [] };
    var events = b.upcoming_events || [];
    var actions = (b.actions || []).slice(0, 3);
    var freq = (b.preferences && b.preferences.brief_frequency) || 'daily';

    var has = function (v) { return v !== null && v !== undefined; };
    var freqSelect = '<select id="exp2-brief-freq" class="exp2-select" style="width:auto" aria-label="' + esc(t3('Özet sıklığı', 'Brief frequency', 'Häufigkeit')) + '">' +
      '<option value="daily"' + (freq === 'daily' ? ' selected' : '') + '>' + esc(t3('Her gün', 'Every day', 'Täglich')) + '</option>' +
      '<option value="weekly"' + (freq === 'weekly' ? ' selected' : '') + '>' + esc(t3('Haftada bir', 'Once a week', 'Wöchentlich')) + '</option>' +
      '<option value="off"' + (freq === 'off' ? ' selected' : '') + '>' + esc(t3('Kapalı', 'Paused', 'Pausiert')) + '</option></select>';
    var stories = (brief.items || []).map(function (it) {
      var c = OD.category(it.category || it.title);
      return '<li data-fam="' + c.family + '"><span class="od-badge">' + OD.icon(famIcon(c.family)) + '</span><div class="od-grow">' +
        '<h3>' + esc(humanText(it.title)) + '</h3>' +
        '<p>' + esc(humanText(it.what_happened, true)) + (it.why_it_matters ? ' ' + esc(humanText(it.why_it_matters)) : '') + '</p>' +
        (it.next_action ? '<p class="od-story-next"><b>' + esc(t3('Sıradaki adım', 'Next step', 'Nächster Schritt')) + '</b> ' + esc(humanText(it.next_action)) + '</p>' : '') +
        '</div></li>';
    }).join('');

    return pageHead('sun', 'finance', t3('Günaydın, ', 'Good morning, ', 'Guten Morgen, ') + name + '.', t3('Bugün işletmende ne oldu, neden oldu ve önce neye bakmalısın.', 'What happened in your business, why, and what to look at first.', 'Was passiert ist, warum, und was zuerst zählt.'), freqSelect) +

      '<div class="od-kpis">' +
        kpiCell({ fam: 'products', go: 'financial', label: t3('Gelir', 'Revenue', 'Umsatz'), value: fmtMoney(k.revenue), missing: !has(k.revenue), note: t3('Bu dönem', 'This period', 'Dieser Zeitraum') }) +
        kpiCell({ fam: 'finance', go: 'financial', label: t3('Net kâr', 'Net profit', 'Nettogewinn'), value: fmtMoney(k.net_profit), missing: !has(k.net_profit), note: t3('Bilinen giderler düşüldü', 'After known costs', 'Nach bekannten Kosten') }) +
        kpiCell({ fam: 'finance', go: 'financial', label: t3('Kâr marjı', 'Profit margin', 'Marge'), value: has(k.margin_pct) ? OD.pct(k.margin_pct) : t3('Veri yok', 'No data', 'Keine Daten'), missing: !has(k.margin_pct), note: t3('Her 100 birim satıştan kalan', 'Kept from every 100 in sales', 'Von je 100 Umsatz') }) +
        kpiCell({ fam: 'tax', go: 'tax', label: t3('Vergi için ayrılan', 'Set aside for tax', 'Steuerrücklage'), value: fmtMoney(k.cash_reserve), missing: !has(k.cash_reserve), note: t3('Vergi kasanda', 'In your tax vault', 'Im Steuertresor') }) +
      '</div>' +

      '<div class="od-brief">' +
        '<article class="exp2-card od-letter">' +
          '<h2>' + esc(humanText(brief.headline)) + '</h2>' +
          (stories ? '<ol class="od-stories">' + stories + '</ol>' : '<p class="od-empty">' + esc(t3('Bugün acil bir risk görünmüyor.', 'Nothing urgent today.', 'Heute nichts Dringendes.')) + '</p>') +
        '</article>' +
        '<aside class="exp2-card exp2-stack-sm">' +
          '<h3 class="od-h3">' + esc(t3('Önce bunları yap', 'Do these first', 'Zuerst erledigen')) + '</h3>' +
          (actions.length ? '<ol class="od-next">' + actions.map(function (a) {
            var c = OD.category(a.category);
            return '<li><button type="button" data-fam="' + c.family + '" data-open-action="' + esc(a.id) + '"><span class="od-badge">' + OD.icon(famIcon(c.family)) + '</span><span class="od-grow"><b>' + esc(humanText(a.title)) + '</b><small>' + esc(c.label) + '</small></span>' + OD.icon('chevron') + '</button></li>';
          }).join('') + '</ol><button type="button" class="exp2-btn exp2-btn-primary" data-nav="actions">' + esc(t3('Aksiyon Merkezini aç', 'Open Action Center', 'Aktionszentrum öffnen')) + '</button>'
          : '<p class="od-empty">' + esc(t3('Bekleyen aksiyon yok.', 'No open actions.', 'Keine offenen Aktionen.')) + '</p>') +
          yesterdayNote() +
        '</aside>' +
      '</div>' +

      '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><h3 style="margin:0;font-size:15px">' + esc(t3('Yaklaşan tarihler ve hatırlatıcılar', 'Upcoming dates and reminders', 'Termine und Erinnerungen')) + '</h3>' +
        '<button type="button" class="exp2-btn exp2-btn-sm" data-nav="journal">' + esc(t3('Günlüğü aç', 'Open journal', 'Journal öffnen')) + '</button></div>' +
        ((brief.due_reminders && brief.due_reminders.length)
          ? '<div class="exp2-stack-sm">' + brief.due_reminders.map(function (r) {
              return '<div class="exp2-action-row" style="cursor:default">' +
                '<div style="min-width:0;flex:1">' +
                  '<div class="exp2-eyebrow">' + esc((r.target_date || '') + (r.target_time ? (' · ' + r.target_time) : '') + (r.recurrence && r.recurrence !== 'none' ? (' · ' + r.recurrence) : '')) + '</div>' +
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
            ? '<p style="margin:0;color:var(--ops-muted);font-size:13px">' + esc(t3('Henüz vergi takvimi, hatırlatıcı veya aksiyon bitiş tarihi yok. Hızlı Not veya Günlük üzerinden ekleyebilirsiniz.', 'No upcoming tax deadlines, reminders, or action due dates yet.', 'Keine anstehenden Termine oder Erinnerungen vorhanden.')) + '</p>'
            : '')) +
      '</div>';
  }

  // ── UX-203: ASK OPS ──
  function renderAskOps(b) {
    var convs = b.conversations || [];
    var active = (STATE.activeConvId === '__NEW__') ? null : (convs.find(function (c) { return c.id === STATE.activeConvId; }) || convs[0] || null);
    if (active && !STATE.activeConvId) STATE.activeConvId = active.id;

    var msgsHtml = '';
    if (active && active.messages && active.messages.length) {
      msgsHtml = active.messages.map(function (m) {
        if (m.role === 'user') {
          return '<div class="exp2-card exp2-card-compact" style="background:var(--ops-gold-soft);color:var(--ops-ink);margin-left:auto;max-width:85%">' +
            '<div style="font-size:13.5px;font-weight:500">' + esc(m.text) + '</div>' +
          '</div>';
        }
        var metricsHtml = (m.inline_metrics || []).map(function (im) {
          return '<div style="padding:10px 12px;border:1px solid var(--ops-border);border-radius:10px;background:var(--ops-bg)">' +
            '<div style="font-size:11.5px;color:var(--ops-muted)">' + esc(im.label) + '</div>' +
            '<div style="font-size:16px;font-weight:700;margin-top:2px" class="tabular-nums">' + esc(humanText(im.value)) + '</div>' +
          '</div>';
        }).join('');
        var recHtml = (m.recommended_actions || []).map(function (ra, idx) {
          return '<div class="exp2-row" style="padding:8px 0;border-bottom:1px solid rgba(201,150,58,0.2)">' +
            '<div><b>' + (idx + 1) + '. ' + esc(ra.title) + '</b><div style="font-size:12px;color:var(--ops-muted)">' + esc(ra.suggested_action) + '</div></div>' +
            '<button type="button" class="exp2-btn exp2-btn-sm" data-create-action-title="' + esc(ra.title) + '" data-create-action-cat="' + esc(ra.category) + '" data-create-action-sug="' + esc(ra.suggested_action) + '">+ ' + esc(t3('Aksiyona Ekle', 'Add Action', 'Als Aktion')) + '</button>' +
          '</div>';
        }).join('');
        var srcHtml = (m.sources || []).map(function (s) {
          return '<span class="exp2-pill">' + esc(s.name) + ' · ' + esc(s.status) + '</span>';
        }).join(' ');
        var fuHtml = (m.follow_ups || []).map(function (f) {
          return '<button type="button" class="exp2-prompt-chip" data-ask-q="' + esc(f) + '">' + esc(f) + '</button>';
        }).join('');

        var gr = m.grounding || {};
        var badgeLabel = gr.advisor_badge || gr.fallback_label || (b && b.is_demo ? t3('Demo Veri Analizi', 'Demo Analysis', 'Demo-Analyse') : t3('Akıllı İş Analizi', 'Smart Business Analysis', 'Smarte Analyse'));
        var modeBadge = '<span class="exp2-pill ' + (gr.used_fallback ? 'warning' : 'verified') + '">' + esc(badgeLabel) + '</span>';
        return '<div class="exp2-card exp2-stack-sm">' +
          '<div class="exp2-row"><div style="font-weight:700;font-size:16px">' + esc(humanText(m.headline)) + '</div>' + modeBadge + '</div>' +
          '<p style="margin:0;color:var(--ops-muted)">' + esc(humanText(m.summary)) + '</p>' +
          '<div class="exp2-grid-4">' + metricsHtml + '</div>' +
          (m.findings && m.findings.length ? '<div><strong>' + esc(t3('Bunu nereden biliyorum?', 'How I know', 'Woher ich das weiß')) + '</strong><ul style="margin:6px 0 0;padding-left:18px">' + m.findings.map(function (f) { return '<li>' + esc(humanText(f)) + '</li>'; }).join('') + '</ul></div>' : '') +
          '<div class="exp2-card-soft-gold" style="padding:14px 16px"><div class="exp2-eyebrow">' + esc(t3('OPS ne öneriyor?', 'What OPS suggests', 'Was OPS empfiehlt')) + '</div>' + recHtml + '</div>' +
          '<div><div style="font-size:12px;color:var(--ops-muted);margin-bottom:6px">' + esc(t3('Baktığım veriler', 'Data I checked', 'Geprüfte Daten')) + '</div><div style="display:flex;gap:6px;flex-wrap:wrap">' + srcHtml + '</div></div>' +
          '<div class="exp2-chip-row">' + fuHtml + '</div>' +
        '</div>';
      }).join('');
    } else {
      var asks = [
        ['finance', t3('Kârlılık ve marj durumum nedir?', 'What is my net profit & margin status?', 'Wie ist mein Nettogewinn?')],
        ['products', t3('%20 indirim başabaş adetimi nasıl etkiler?', 'Can I run a 20% discount safely?', 'Kann ich sicher 20% Rabatt geben?')],
        ['inventory', t3('Hangi ürünleri yeniden stoklamalıyım?', 'Which products need restocking?', 'Welche Produkte muss ich nachbestellen?')],
        ['marketing', t3('Reklam harcamam kendini çıkarıyor mu?', 'Is my ad spend paying for itself?', 'Rechnet sich meine Werbung?')],
        ['tax', t3('Vergi için yeterince para ayırdım mı?', 'Have I set enough aside for tax?', 'Habe ich genug für Steuern zurückgelegt?')],
        ['customers', t3('Müşterilerim neden geri dönmüyor?', 'Why are customers not coming back?', 'Warum kommen Kunden nicht zurück?')],
      ];
      msgsHtml = '<div class="od-ask-start"><p>' + esc(t3('OPS önce mağaza verine, defterine ve hafızana bakar, sonra cevap verir. Bilmediği bir rakamı uydurmaz, eksik olduğunu söyler.', 'OPS checks your store data, ledger and memory before it answers. If a number is missing it says so instead of guessing.', 'OPS prüft zuerst Ihre Daten. Fehlt eine Zahl, sagt OPS das.')) + '</p>' +
        '<div class="od-asks">' + asks.map(function (q) {
          return '<button type="button" data-fam="' + q[0] + '" data-ask-q="' + esc(q[1]) + '"><span class="od-badge">' + OD.icon(famIcon(q[0])) + '</span><span>' + esc(q[1]) + '</span></button>';
        }).join('') + '</div></div>';
    }

    return pageHead('ask', 'finance', t3('OPS’a sor', 'Ask OPS', 'OPS fragen'), t3('İşletmenin operasyon direktörüyle konuşur gibi, kendi cümlelerinle sor.', 'Ask in your own words, as you would ask a chief operating officer.', 'Fragen Sie in eigenen Worten, wie einen COO.')) +
      '<div class="exp2-ask-layout">' +
        '<div class="exp2-conv-sidebar">' +
          '<div class="exp2-row" style="margin-bottom:10px"><strong>' + esc(t3('Sohbetler', 'Conversations', 'Gespräche')) + '</strong><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-new-chat">+ ' + esc(t3('Yeni', 'New', 'Neu')) + '</button></div>' +
          (convs.length ? convs.map(function (c) {
            var isA = active && active.id === c.id;
            return '<button type="button" class="exp2-conv-item' + (isA ? ' active' : '') + '" data-conv-id="' + esc(c.id) + '">' +
              '<div style="font-weight:600;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(c.title) + '</div>' +
              '<div style="font-size:11px;color:var(--ops-muted)">' + esc((c.updated_at || '').slice(0, 10)) + '</div>' +
            '</button>';
          }).join('') : '<div style="font-size:12px;color:var(--ops-muted)">' + esc(t3('Henüz sohbet yok.', 'No saved conversations yet.', 'Noch keine Gespräche.')) + '</div>') +
        '</div>' +
        '<div class="exp2-stack-sm">' +
          (STATE.asking ? '<div class="exp2-card"><div class="exp2-skeleton" style="width:60%;margin-bottom:10px"></div><div class="exp2-skeleton" style="width:90%"></div></div>' : msgsHtml) +
          '<div class="exp2-ask-box">' +
            '<input id="exp2-chat-input" type="text" placeholder="' + esc(t3('İşletmenle ilgili dilediğin soruyu sor...', 'Ask any question about your store...', 'Stellen Sie Ihre Geschäftsfrage...')) + '" />' +
            '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-chat-send">' + esc(t3('Sor', 'Ask', 'Fragen')) + '</button>' +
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
    var filtered = actions.filter(function (a) {
      var okS = STATE.actionFilterStatus === 'all' || a.status === STATE.actionFilterStatus;
      var okC = STATE.actionFilterCategory === 'all' || a.category === STATE.actionFilterCategory;
      return okS && okC;
    });
    var selected = actions.find(function (a) { return a.id === STATE.selectedActionId; }) || filtered[0] || null;
    var statuses = ['New', 'Reviewing', 'Accepted', 'In Progress', 'Completed', 'Measuring', 'Verified', 'Snoozed', 'Dismissed'];

    var workflowButtonsHtml = '';
    if (selected) {
      var sst = selected.status;
      workflowButtonsHtml = '<div class="exp2-step-actions">';
      if (sst === 'New' || sst === 'Reviewing' || sst === 'Accepted' || sst === 'Snoozed') {
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="In Progress">' + OD.icon('play') + esc(t3('Başla', 'Start', 'Starten')) + '</button>';
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="Snoozed">' + OD.icon('clock') + esc(t3('Ertele', 'Snooze', 'Verschieben')) + '</button>';
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="Dismissed">' + OD.icon('close') + esc(t3('Reddet', 'Dismiss', 'Ablehnen')) + '</button>';
      } else if (sst === 'In Progress') {
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="Completed">' + OD.icon('check') + esc(t3('Tamamladım', 'Mark Completed', 'Erledigt')) + '</button>';
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="Snoozed">' + OD.icon('clock') + esc(t3('Ertele', 'Snooze', 'Verschieben')) + '</button>';
      }
      workflowButtonsHtml += '</div>';
    }

    // Where every decision stands, from suggestion to measured result. Counts are exact.
    var stageOf = { New: 0, Reviewing: 0, Accepted: 0, Snoozed: 0, 'In Progress': 1, Completed: 2, Measuring: 2, Verified: 3 };
    var stages = [
      [t3('Karar bekliyor', 'To decide', 'Offen'), 'New'], [t3('Yapılıyor', 'In progress', 'In Arbeit'), 'In Progress'],
      [t3('Ölçülecek', 'To measure', 'Zu messen'), 'Completed'], [t3('Sonucu kanıtlandı', 'Proven result', 'Belegt'), 'Verified'],
    ].map(function (x, i) { return { label: x[0], st: x[1], n: actions.filter(function (a) { return stageOf[a.status] === i; }).length }; });
    var track = function (st) {
      var at = stageOf[st];
      return at === undefined ? '' : '<ol class="od-track" aria-label="' + esc(actionStatusLabel(st)) + '">' + stages.map(function (x, i) { return '<li class="' + (i < at ? 'done' : (i === at ? 'now' : '')) + '">' + esc(x.label) + '</li>'; }).join('') + '</ol>';
    };

    return pageHead('actions', 'finance', t3('Aksiyon Merkezi', 'Action Center', 'Aktionszentrum'), t3('OPS önerir, sen karar verirsin, sonucu birlikte ölçeriz.', 'OPS suggests, you decide, and we measure the result together.', 'OPS schlägt vor, Sie entscheiden, wir messen gemeinsam.')) +
      '<div class="od-lane">' + stages.map(function (x) {
        return '<button type="button" class="' + (STATE.actionFilterStatus === x.st ? 'active' : '') + (x.n ? '' : ' zero') + '" data-act-filter-st="' + x.st + '"><b>' + x.n + '</b><span>' + esc(x.label) + '</span></button>';
      }).join('') + '</div>' +

      '<div class="exp2-card exp2-card-compact">' +
        '<div class="exp2-row">' +
          '<div class="od-acts-filter" style="display:flex;gap:8px;flex-wrap:wrap">' +
            ['all', 'New', 'In Progress', 'Completed', 'Verified'].map(function (st) {
              return '<button type="button" class="exp2-subtab' + (STATE.actionFilterStatus === st ? ' active' : '') + '" data-act-filter-st="' + st + '">' + esc(actionStatusLabel(st)) + '</button>';
            }).join('') +
          '</div>' +
          '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-add-action-toggle">+ ' + esc(t3('Yeni Aksiyon', 'New Action', 'Neue Aktion')) + '</button>' +
        '</div>' +
        (STATE.refreshFailedAfterSave ? '<div class="exp2-card-soft-gold exp2-row" style="margin-top:12px;padding:10px 14px"><span>' + esc(t3('Kaydedildi; liste yenilenemedi.', 'Saved; list could not refresh.', 'Gespeichert; Liste nicht aktualisiert.')) + '</span><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-refresh-only-btn">' + esc(t3('Listeyi Yenile', 'Refresh list', 'Aktualisieren')) + '</button></div>' : '') +
        '<div id="exp2-new-action-box" style="display:' + (STATE.actionDraftOpen ? 'block' : 'none') + ';margin-top:14px;padding-top:14px;border-top:1px solid var(--ops-border)">' +
          '<div class="exp2-grid-3">' +
            '<input id="exp2-na-title" class="exp2-input" value="' + esc(STATE.actionDraft.title || '') + '" placeholder="' + esc(t3('Aksiyon başlığı', 'Action title', 'Aktionstitel')) + '" />' +
            '<select id="exp2-na-cat" class="exp2-select">' + ['Profit', 'Inventory', 'Revenue', 'Marketing', 'Customers', 'Pricing', 'Risk'].map(function (c) {
              return '<option value="' + c + '"' + ((STATE.actionDraft.category || 'Profit') === c ? ' selected' : '') + '>' + esc(OD.category(c).label) + '</option>';
            }).join('') + '</select>' +
            '<input id="exp2-na-due" class="exp2-input" type="date" value="' + esc(STATE.actionDraft.due_date || '') + '" aria-label="Due date" />' +
          '</div>' +
          '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' +
            '<input id="exp2-na-sug" class="exp2-input" style="flex:1;min-width:200px" value="' + esc(STATE.actionDraft.suggested_action || '') + '" placeholder="' + esc(t3('Önerilen adım & ölçüm planı', 'Suggested step & measurement plan', 'Empfohlener Schritt')) + '" />' +
            '<button type="button" class="exp2-btn exp2-btn-secondary exp2-btn-sm" id="exp2-na-autofill">' + OD.icon('wand') + esc(t3('Veriden Doldur', 'Auto-fill', 'Auto-Füllen')) + '</button>' +
            '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-na-save"' + (STATE.savingAction ? ' disabled' : '') + '>' + esc(STATE.savingAction ? t3('Kaydediliyor…', 'Saving…', 'Speichern…') : t3('Kaydet', 'Save', 'Speichern')) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="exp2-grid-2">' +
        '<div class="exp2-card exp2-stack-sm">' +
          '<h3 style="margin:0;font-size:15px">' + esc(t3('Öncelik sırasıyla', 'In order of priority', 'Nach Priorität')) + '</h3>' +
          (filtered.length ? filtered.map(function (a, i) {
            var isSel = selected && selected.id === a.id;
            return '<div class="exp2-action-row" style="' + (isSel ? 'border-color:var(--ops-gold);background:var(--ops-gold-soft)' : '') + '" data-select-action="' + esc(a.id) + '">' +
              '<div style="display:flex;align-items:center;gap:10px;min-width:0">' +
                '<span class="od-badge" data-fam="' + OD.category(a.category).family + '">' + OD.icon(famIcon(OD.category(a.category).family)) + '</span>' +
                '<div style="min-width:0"><div style="font-weight:600;font-size:14.5px">' + esc(humanText(a.title)) + '</div>' +
                '<div style="font-size:11.5px;color:var(--ops-muted)">' + esc(t3('Öncelik', 'Priority', 'Priorität')) + ' ' + esc(Math.round(Number(a.priority_score) || 0)) + ', ' + esc(OD.category(a.category).label) + '</div></div>' +
              '</div>' +
              '<span class="exp2-pill ' + (a.status === 'Verified' ? 'verified' : (a.status === 'Dismissed' ? 'critical' : (a.status === 'In Progress' || a.status === 'Completed' ? 'info' : ''))) + '">' + esc(actionStatusLabel(a.status)) + '</span>' +
            '</div>';
          }).join('') : '<p style="color:var(--ops-muted)">' + esc(t3('Bu filtrede aksiyon bulunamadı.', 'No actions in this filter.', 'Keine Aktionen in diesem Filter.')) + '</p>') +
        '</div>' +

        // Action Detail
        '<div class="exp2-card">' +
          (selected ? '<div class="exp2-stack-sm">' +
            '<div class="exp2-row"><span class="exp2-pill ' + (selected.status === 'Verified' ? 'verified' : 'info') + '">' + esc(actionStatusLabel(selected.status)) + '</span><span class="exp2-pill">' + esc(t3('Öncelik', 'Priority', 'Priorität')) + ' ' + esc(Math.round(Number(selected.priority_score) || 0)) + '</span></div>' +
            '<h3 style="margin:0;font-size:21px;line-height:1.3">' + esc(humanText(selected.title)) + '</h3>' + track(selected.status) +
            '<p style="margin:0;font-size:13px;color:var(--ops-muted)">' + esc(humanText(selected.description)) + '</p>' +
            '<div style="padding:12px;border-radius:14px;background:var(--ops-bg);border:1px solid var(--ops-border)">' +
              '<div style="font-size:11.5px;font-weight:700">' + esc(t3('Neden önemli?', 'Why it matters', 'Warum es zählt')) + '</div>' +
              '<div style="font-size:12.5px;margin-top:4px">' + esc(humanText(selected.evidence_text || selected.suggested_action)) + '</div>' +
            '</div>' +
            '<div class="exp2-grid-2" style="gap:10px">' +
              '<div><div style="font-size:11px;color:var(--ops-muted)">' + esc(t3('Tahmini Etki', 'Estimated Impact', 'Geschätzter Effekt')) + '</div><div style="font-size:12.5px;font-weight:600">' + esc(selected.estimated_impact || '—') + '</div></div>' +
              '<div><div style="font-size:11px;color:var(--ops-muted)">' + esc(t3('Ölçüm Planı', 'Measurement Plan', 'Messplan')) + '</div><div style="font-size:12.5px;font-weight:600">' + esc(selected.measurement_plan || t3('14 günlük karşılaştırma', '14-day comparison', '14-Tage-Vergleich')) + '</div></div>' +
            '</div>' +
            workflowButtonsHtml +
            '<div class="exp2-evidence-box">' +
              '<strong style="font-size:12.5px">' + esc(t3('Sonuç Ölçümü & Doğrulama', 'Outcome Measurement & Verification', 'Ergebnismessung & Verifizierung')) + '</strong>' +
              '<div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">' + esc(t3('Ölçüm Kaynağı', 'Measurement Source', 'Messquelle')) + '</label>' +
                '<select id="exp2-act-source" class="exp2-select">' +
                  [['self_reported', t3('Kendi Beyanım', 'Self-reported', 'Selbstbericht')], ['live_sync', t3('Canlı Mağaza Senkronizasyonu', 'Live Store Sync', 'Live-Shop-Sync')], ['ledger_audit', t3('Gelir-Gider Defteri Doğrulaması', 'Ledger Verification', 'Kontobuch-Prüfung')]].map(function (opt) {
                    return '<option value="' + opt[0] + '"' + ((selected.measurement_source || 'self_reported') === opt[0] ? ' selected' : '') + '>' + esc(opt[1]) + '</option>';
                  }).join('') + '</select></div>' +
              '<div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">' + esc(t3('Gözlemlediğiniz Sonuç / Ret Nedeni', 'What You Observed / Reason', 'Ihre Beobachtung / Grund')) + '</label>' +
                '<input id="exp2-act-outcome" class="exp2-input" value="' + esc(selected.actual_outcome || '') + '" placeholder="' + esc(t3('Örn: Yeni ambalaj kargo maliyetini düşürdü', 'e.g. New packaging lowered shipping cost', 'z.B. Neue Verpackung senkte Versandkosten')) + '" /></div>' +
              (selected.verified_measurement ? '<div class="exp2-measured"><b>' + esc(t3('OPS ölçümü', 'Measured by OPS', 'Von OPS gemessen')) + ':</b> ' + esc(selected.verified_measurement) + '</div>' : '') +
              '<p style="margin:0;font-size:11.5px;color:var(--ops-muted)">' + esc(t3('Doğrulama rakamlarını siz yazmazsınız; OPS aksiyon başladığındaki değerlerle bugünküleri kendisi karşılaştırır.', 'You do not type the verified figures; OPS compares the values at the start of the action with today itself.', 'Die verifizierten Werte geben nicht Sie ein; OPS vergleicht die Werte bei Aktionsstart selbst mit heute.')) + '</p>' +
              '<div class="exp2-step-actions">' +
                '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-act-verify-btn" data-aid="' + esc(selected.id) + '">' + OD.icon('check') + esc(t3('Sonucu İncele & Doğrula', 'Verify with Evidence', 'Mit Beleg verifizieren')) + '</button>' +
                '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-act-save-btn" data-aid="' + esc(selected.id) + '">' + esc(t3('Sonucu Kaydet', 'Save Outcome', 'Speichern')) + '</button>' +
              '</div>' +
            '</div>' +
            '<details style="font-size:12px;color:var(--ops-muted)"><summary style="cursor:pointer;font-weight:600">' + esc(t3('Gelişmiş Durum & Erteleme Seçenekleri', 'Advanced Status & Snooze Controls', 'Erweiterte Statusoptionen')) + '</summary>' +
              '<div class="exp2-stack-sm" style="margin-top:10px">' +
                '<div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">' + esc(t3('Durum Seç', 'Status', 'Status')) + '</label>' +
                  '<select id="exp2-act-status" class="exp2-select">' + statuses.map(function (s) {
                    return '<option value="' + s + '"' + (selected.status === s ? ' selected' : '') + '>' + esc(actionStatusLabel(s)) + '</option>';
                  }).join('') + '</select></div>' +
                '<div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">' + esc(t3('Erteleme Tarihi', 'Snooze Until', 'Erinnerung am')) + '</label>' +
                  '<input id="exp2-act-snooze" type="date" class="exp2-input" value="' + esc((selected.snoozed_until || '').slice(0, 10)) + '" /></div>' +
              '</div>' +
            '</details>' +
          '</div>' : '<p style="color:var(--ops-muted)">' + esc(t3('Detay görmek için bir aksiyon seçin.', 'Select an action to inspect evidence and outcome tracking.', 'Wählen Sie eine Aktion zur Detailansicht.')) + '</p>') +
        '</div>' +
      '</div>';
  }

  // ── UX-206 & UX-207: MY PROGRESS (OPS MOMENTUM + GROWTH TIMELINE) ──
  function renderProgress(b) {
    var mom = b.momentum || {};
    var tl = b.timeline || [];
    var k = b.kpis || {};
    var pct = mom.progress_pct;
    var tab = STATE.progressTab || 'momentum';

    var subnav = '<div class="exp2-subtabs">' +
      '<button type="button" class="exp2-subtab' + (tab === 'momentum' ? ' active' : '') + '" data-prog-tab="momentum">' + esc(t3('Bu hafta ve bu ay', 'This week and month', 'Woche und Monat')) + '</button>' +
      '<button type="button" class="exp2-subtab' + (tab === 'timeline' ? ' active' : '') + '" data-prog-tab="timeline">' + esc(t3('Gelişim Zaman Çizelgesi', 'Growth Timeline', 'Wachstums-Timeline')) + '</button>' +
    '</div>';

    if (tab === 'timeline') {
      return pageHead('progress', 'future', t3('Gelişim yolculuğun', 'Your growth journey', 'Ihre Wachstumsreise'), t3('Aldığın kararlar, dönüm noktaları ve kanıtlanan sonuçlar.', 'The decisions you made, milestones and proven results.', 'Entscheidungen, Meilensteine und belegte Ergebnisse.')) + subnav +
        '<div class="exp2-card-soft-gold exp2-row">' +
          '<div><div class="exp2-eyebrow">' + esc(t3('Bugün buradasın', 'Where you are today', 'Ihr Stand heute')) + '</div>' +
          '<div style="font-size:14px">' + esc('') + '<b>' + esc(fmtMoney(k.revenue)) + '</b> ' + esc(t3('gelir', 'revenue', 'Umsatz')) + ' · <b>' + esc(fmtMoney(k.net_profit)) + '</b> ' + esc(t3('net kâr', 'net profit', 'Gewinn')) + '</div></div>' +
          '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-export-tl-btn">' + esc(t3('JSON Dışa Aktar', 'Export Timeline JSON', 'JSON Export')) + '</button>' +
        '</div>' +
        '<div class="exp2-grid-2">' +
          '<div class="exp2-card exp2-stack-sm">' +
            '<h3 style="margin:0;font-size:16px">' + esc(t3('Önemli Karar veya Dönüm Noktası Ekle', 'Log Decision or Milestone', 'Entscheidung erfassen')) + '</h3>' +
            '<input id="exp2-tl-title" class="exp2-input" placeholder="' + esc(t3('Karar başlığı (ör: Kargo sözleşmesi yenilendi)', 'Decision title (e.g. Renegotiated shipping rates)', 'Titel der Entscheidung')) + '" />' +
            '<div class="exp2-grid-2" style="gap:8px"><input id="exp2-tl-before" class="exp2-input" placeholder="' + esc(t3('Önceki metrik', 'Before', 'Vorher')) + '" /><input id="exp2-tl-after" class="exp2-input" placeholder="' + esc(t3('Sonraki metrik', 'After', 'Nachher')) + '" /></div>' +
            '<button type="button" class="exp2-btn exp2-btn-dark exp2-btn-sm" id="exp2-tl-add-btn">+ ' + esc(t3('Zaman Çizelgesine Ekle', 'Add to Growth Timeline', 'Zur Timeline hinzufügen')) + '</button>' +
          '</div>' +
          '<div class="exp2-card-obsidian">' +
            
            '<h3 style="margin:4px 0 8px;font-family:var(--ops-font-serif);font-size:24px;font-weight:400">' + esc(t3('OPS Büyüme Hikâyen', 'Your Growth Story', 'Ihre Wachstumsgeschichte')) + '</h3>' +
            '<p style="margin:0;color:#D6CEBD;font-size:13.5px">' + esc(t3(
              'Kayıtlı ' + tl.length + ' kilometre taşı ve karar üzerinden performansınız takip ediliyor. OPS yalnızca doğrulanan verileri hikâyeye dahil eder; tahminleri gerçek sonuç gibi yazmaz.',
              'Tracking ' + tl.length + ' verified baseline & milestone record(s). OPS only narrates verified events and separates observed progress from causal proof.',
              tl.length + ' verifizierte Meilensteine erfasst. OPS trennt beobachteten Fortschritt sauber von Kausalitätsbehauptungen.'
            )) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="exp2-card exp2-stack-sm">' +
          '<h3 style="margin:0;font-size:16px">' + esc(t3('Gelişim Zaman Çizelgesi', 'Growth Timeline', 'Wachstums-Timeline')) + '</h3>' +
          tl.map(function (ev) {
            return '<div class="exp2-action-row" style="cursor:default">' +
              '<div><div class="exp2-eyebrow">' + esc(shortDay(ev.event_date)) + '</div>' +
              '<div style="font-weight:600">' + esc(ev.id === 'tl-baseline-init' ? t3('OPS ile başlangıç noktan', 'Your starting point with OPS', 'Ihr Startpunkt mit OPS') : ev.title) + '</div>' +
              '<div style="font-size:12px;color:var(--ops-muted)">' + esc(ev.id === 'tl-baseline-init' ? t3('Sonraki gelişmeler bu güne göre karşılaştırılır.', 'Later progress is compared with this day.', 'Spätere Fortschritte werden mit diesem Tag verglichen.') : humanText(ev.summary || ev.evidence_text)) + (ev.metric_before || ev.metric_after ? (' (' + esc(ev.metric_before) + ' › ' + esc(ev.metric_after) + ')') : '') + '</div></div>' +
              '<div style="display:flex;gap:6px;align-items:center"><span class="exp2-pill">' + esc({ verified: t3('Doğrulandı', 'Verified', 'Verifiziert'), observed: t3('Gözlendi', 'Observed', 'Beobachtet'), self_reported: t3('Senin notun', 'Your note', 'Ihre Notiz') }[String(ev.verification_status || '').toLowerCase()] || ev.verification_status || '') + '</span>' +
              (ev.id !== 'tl-baseline-init' ? '<button type="button" class="exp2-btn exp2-btn-sm" data-del-tl="' + esc(ev.id) + '">×</button>' : '') + '</div>' +
            '</div>';
          }).join('') +
        '</div>';
    }

    // OPS Momentum — Automatic Weekly & Monthly Progress Digest
    var change = periodChange(k);
    var series = Array.isArray(b.monthly_series) ? b.monthly_series : [];
    var completedActs = (b.actions || []).filter(function (a) { return a.status === 'Completed' || a.status === 'Measuring'; });
    var verifiedActs = (b.actions || []).filter(function (a) { return a.status === 'Verified'; });

    var barsHtml = series.length
      ? '<div class="exp2-card exp2-stack-sm">' +
          '<div class="exp2-row"><h3 style="margin:0;font-size:16px">' + esc(series.some(function (r) { return r.net_profit !== null && r.net_profit !== undefined; }) ? t3('Aylara göre gelir, içinde kâr', 'Revenue by month, with profit inside', 'Umsatz nach Monat, darin der Gewinn') : t3('Aylara göre gelir', 'Revenue by month', 'Umsatz nach Monat')) + '</h3>' +
            '<span class="exp2-pill ' + (b.is_demo ? 'demo' : 'live') + '">' + esc(b.is_demo ? t3('Demo 12 Ay', 'Demo 12-Mo', 'Demo 12M') : t3('Gerçek Tarihçe', 'Observed History', 'Beobachtet')) + '</span></div>' +
          '<div class="exp2-progress-bars">' +
            OD.months(series, fmtMoney) +
          '</div>' +
        '</div>'
      : '';

    return pageHead('progress', 'future', t3('Gelişimim', 'My progress', 'Mein Fortschritt'), t3('Ne yaptın, ne değişti ve hangisi gerçekten kanıtlandı.', 'What you did, what changed, and what was actually proven.', 'Was Sie taten, was sich änderte, was belegt ist.')) + subnav +
      '<div class="exp2-grid-3">' +
        '<div class="exp2-card-obsidian od-momentum" data-fam="finance">' + OD.ring(pct, pct !== null && pct !== undefined ? OD.pct(pct, 0) : '—') +
          '<div class="od-grow"><strong>' + esc(t3('Bu haftaki hedeflerin', 'This week’s goals', 'Wochenziele')) + '</strong>' +
          '<div style="color:var(--ops-muted);font-size:14px;margin-top:4px">' + esc((mom.weekly_objectives_total || 0) + t3(' hedeften ', ' planned, ', ' geplant, ') + (mom.weekly_objectives_completed || 0) + t3(' tanesi tamam', ' done', ' erledigt')) + '</div></div>' +
        '</div>' +
        '<div class="exp2-card exp2-stack-sm">' +
          '<div class="exp2-eyebrow">' + esc(t3('Önceki döneme göre', 'Compared with last period', 'Zum Vorzeitraum')) + '</div>' +
          '<strong style="font-size:20px" class="tabular-nums">' + esc(change.title) + '</strong>' +
          '<div style="font-size:12.5px;color:var(--ops-muted)">' + esc(change.detail) + '</div>' +
        '</div>' +
        '<div class="exp2-card exp2-stack-sm">' +
          '<div class="exp2-eyebrow">' + esc(t3('Yaptıkların ne getirdi?', 'What your work brought', 'Was es gebracht hat')) + '</div>' +
          '<div style="font-size:13px;line-height:1.5">' +
            '<div><b>' + verifiedActs.length + '</b> ' + esc(t3('Doğrulanmış Etki (ölçüldü)', 'Verified Impact (measured)', 'Verifizierte Effekte')) + '</div>' +
            '<div><b>' + completedActs.length + '</b> ' + esc(t3('Tamamlandı (ölçüm bekleniyor)', 'Completed (awaiting measurement)', 'Erledigt (Messung offen)')) + '</div>' +
            '<div style="color:var(--ops-muted);font-size:12px;margin-top:4px">' + esc(t3('Ölçülmemiş finansal artış uydurulmaz.', 'Unmeasured financial uplift is never fabricated.', 'Ungemessene Zuwächse werden nie erfunden.')) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      barsHtml +
      '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><h3 style="margin:0;font-size:16px">' + esc(t3('Bu haftanın hedefleri', 'Goals for this week', 'Ziele dieser Woche')) + '</h3></div>' +
        '<div style="display:flex;gap:8px">' +
          '<input id="exp2-new-goal-input" class="exp2-input" placeholder="' + esc(t3('İsteğe bağlı kişisel hedef ekle...', 'Optional personal objective...', 'Optionales persönliches Ziel...')) + '" />' +
          '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-add-goal-btn">' + esc(t3('Ekle', 'Add', 'Hinzufügen')) + '</button>' +
        '</div>' +
        '<div class="exp2-stack-sm">' +
        (mom.goals || []).map(function (g) {
          var done = g.status === 'completed';
          return '<div class="exp2-action-row" style="cursor:default">' +
            '<div><div style="font-weight:600;font-size:13px">' + esc(g.title) + '</div><div style="font-size:11.5px;color:var(--ops-muted)">' + esc(g.evidence_type === 'system_verified' ? t3('Sistem Verisinden Doğrulandı', 'System Verified', 'Systemverifiziert') : t3('Kendi Takibiniz', 'Self Tracked', 'Eigene Verfolgung')) + '</div></div>' +
            '<button type="button" class="exp2-btn exp2-btn-sm" data-toggle-goal="' + esc(g.id) + '" data-next-st="' + (done ? 'active' : 'completed') + '">' + esc(done ? t3('Tamamlandı', 'Done', 'Erledigt') : t3('Tamamla', 'Complete', 'Abschließen')) + '</button>' +
          '</div>';
        }).join('') +
        '</div>' +
      '</div>';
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
      high: ['Veri Desteği: Yüksek','Evidence: Strong','Beleg: Stark'],
      medium: ['Veri Desteği: Orta','Evidence: Moderate','Beleg: Mittel'],
      low: ['Veri Desteği: Sınırlı','Evidence: Limited','Beleg: Begrenzt']
    };
    var label = labels[value] || (kind === 'confidence' ? ['Veri Desteği: Değerlendiriliyor','Evidence: Evaluating','Beleg: Offen'] : ['Diğer Bilgi','Other note','Sonstiges']);
    return t3(label[0], label[1], label[2]);
  }
  function renderMemory(b) {
    var lm = b.living_memory || {};
    var mem = lm.visible_records || b.memory || [];
    var pending = lm.pending_suggestions || mem.filter(function (m) { return m.approval_status === 'pending_review'; });
    var approvedFacts = mem.filter(function (m) { return m.approval_status !== 'pending_review'; });
    var recentChanges = lm.recent_changes || [];
    var impactChanges = lm.impact_changes || [];
    var autoOn = lm.auto_learn_enabled !== false;
    var cats = ['all','business_profile','business_goals','communication_preferences','operational_constraints','supplier_lead_times','financial_targets','campaign_history','seasonal_patterns','decision_history','action_history','verified_outcomes','model_performance'];
    var filtered = approvedFacts.filter(function (m) { return STATE.memoryCategoryFilter === 'all' || m.category === STATE.memoryCategoryFilter; });

    var memSide = '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button type="button" class="exp2-btn exp2-btn-sm ' + (autoOn ? 'exp2-btn-primary' : '') + '" id="exp2-autolearn-toggle">' + esc(autoOn ? t3('Otomatik Öğrenme: Açık', 'Auto-Learn: On', 'Auto-Lernen: Ein') : t3('Otomatik Öğrenme: Kapalı', 'Auto-Learn: Off', 'Auto-Lernen: Aus')) + '</button>' +
        '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-mem-sync-btn">' + esc(t3('Veriden Güncelle', 'Sync from Data', 'Daten prüfen')) + '</button>' +
        '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-export-mem-btn">' + esc(t3('Bilgilerimi İndir', 'Download My Data', 'Daten laden')) + '</button>' +
    '</div>';
    return pageHead('memory', 'future', t3('OPS işletmeni nasıl tanıyor?', 'How OPS knows your business', 'Wie OPS Ihr Geschäft kennt'), t3('Form doldurmana gerek yok. OPS verinden kendisi öğrenir, sen sadece onaylarsın.', 'No forms to fill in. OPS learns from your data and you just approve.', 'Keine Formulare. OPS lernt aus Ihren Daten, Sie bestätigen nur.'), memSide) +

    // Core 3 Questions (#18)
    '<div class="exp2-mem-q-grid">' +
      '<div class="exp2-mem-q-card">' +
        
        '<div class="ops-memory-number">' + approvedFacts.length + '</div>' +
        '<strong>' + esc(t3('OPS işletmem hakkında ne öğrendi?', 'What has OPS learned about my business?', 'Was hat OPS gelernt?')) + '</strong>' +
        '<p style="margin:0;font-size:12.5px;color:var(--ops-muted)">' + esc(t3(approvedFacts.filter(function (m) { return m.provenance !== 'merchant_provided'; }).length + ' kural mağaza verisinden otomatik çıkarıldı; ' + approvedFacts.filter(function (m) { return m.provenance === 'merchant_provided'; }).length + ' kural sizin tarafınızdan eklendi.', approvedFacts.filter(function (m) { return m.provenance !== 'merchant_provided'; }).length + ' learned automatically; ' + approvedFacts.filter(function (m) { return m.provenance === 'merchant_provided'; }).length + ' added by you.', 'Automatische und eigene Regeln kombiniert.')) + '</p>' +
      '</div>' +
      '<div class="exp2-mem-q-card">' +
        
        '<strong>' + esc(t3('Bu bilgi bana nasıl fayda sağlıyor?', 'How does this memory benefit me?', 'Welchen Nutzen bringt das?')) + '</strong>' +
        '<p style="margin:0;font-size:12.5px;color:var(--ops-muted)">' + esc(approvedFacts.length ? (approvedFacts[0].benefit_summary || t3('Sipariş, reklam bütçesi ve kâr uyarılarını şirketinizin gerçek marj ve tedarik sınırlarına göre uyarlar.', 'Tailors restock, ad budget and profit advice to your exact margin & lead-time constraints.', 'Passt Empfehlungen exakt an Ihre Margen und Lieferzeiten an.')) : t3('İlk öğrenim onaylandığında tüm öneriler işletmenize özel kalibre edilir.', 'Once approved, recommendations calibrate directly to your store rules.', 'Nach Freigabe werden alle Tipps kalibriert.')) + '</p>' +
      '</div>' +
      '<div class="exp2-mem-q-card" style="border-color:var(--ops-gold)">' +
        
        '<strong>' + esc(t3('OPS bundan sonra hangi önerilerini değiştirecek?', 'What will OPS adjust next?', 'Was passt OPS als Nächstes an?')) + '</strong>' +
        '<div style="font-size:12.5px;color:var(--ops-muted);display:grid;gap:5px">' +
          (impactChanges.length
            ? impactChanges.slice(0, 3).map(function (ic) { return '<div><b>' + esc(ic.rule) + ':</b> ' + esc(ic.next_adjustment) + '</div>'; }).join('')
            : esc(t3('Onaylanan kurallar Daily Brief, Stok Koruması ve OPS Asistan yanıtlarına anında yansır.', 'Approved rules shape Daily Brief, Inventory Alerts & Ask OPS advice immediately.', 'Freigegebene Regeln fließen direkt in Briefings ein.'))) +
        '</div>' +
      '</div>' +
    '</div>' +

    (pending.length ? '<div class="exp2-card-soft-gold exp2-stack-sm">' +
      '<div class="exp2-row"><h3 style="margin:0;font-size:16px">' + esc(t3('Onayını Bekleyen Öğrenimler (' + pending.length + ')', 'Pending OPS Suggestions (' + pending.length + ')', 'Offene Vorschläge (' + pending.length + ')')) + '</h3><span class="exp2-pill warning">' + esc(t3('Kararın Bekleniyor', 'Needs Review', 'Prüfung nötig')) + '</span></div>' +
      pending.map(function (m) {
        return '<div class="exp2-action-row" style="cursor:default;background:var(--ops-surface)">' +
          '<div style="min-width:0;flex:1"><small style="color:var(--ops-gold);font-weight:700">' + esc(m.source_friendly || memoryLabel('source', m.provenance)) + ' · ' + esc(memoryLabel('category', m.category)) + '</small>' +
            '<div style="font-weight:600;margin-top:2px">' + esc(m.title) + '</div>' +
            '<div style="font-size:13px;color:var(--ops-muted)">' + esc(humanText(m.value_text)) + '</div>' +
            (m.benefit_summary ? '<div style="font-size:12px;color:var(--ops-positive);margin-top:4px">' + esc(m.benefit_summary) + '</div>' : '') +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-mem-dec="approve" data-mem-id="' + esc(m.id) + '">' + esc(t3('Onayla', 'Approve', 'Freigeben')) + '</button>' +
            '<button type="button" class="exp2-btn exp2-btn-sm" data-mem-dec="reject" data-mem-id="' + esc(m.id) + '">' + esc(t3('Reddet', 'Dismiss', 'Ablehnen')) + '</button>' +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>' : '') +

    '<div class="exp2-card"><div class="exp2-row" style="margin-bottom:16px"><h3 style="margin:0">' + esc(t3('Onaylı İşletme Bilgileri', 'Approved Business Knowledge', 'Bestätigtes Geschäftswissen')) + ' (' + filtered.length + ')</h3><select aria-label="' + esc(t3('Bilgi kategorisi','Information category','Informationskategorie')) + '" id="exp2-mem-filter" class="exp2-select" style="width:auto">' + cats.map(function (c) { return '<option value="' + c + '"' + (STATE.memoryCategoryFilter === c ? ' selected' : '') + '>' + esc(memoryLabel('category',c)) + '</option>'; }).join('') + '</select></div>' +
    '<div class="exp2-stack-sm">' + (filtered.length ? filtered.map(function (m) {
      var aff = Array.isArray(m.affects_recommendations) ? m.affects_recommendations : [];
      return '<div class="exp2-action-row" style="cursor:default">' +
        '<div style="min-width:0;flex:1">' +
          '<small style="color:var(--ops-muted)">' + esc(memoryLabel('category', m.category)) + ' · ' + esc(m.source_friendly || memoryLabel('source', m.provenance)) + '</small>' +
          '<div style="font-weight:600">' + esc(m.title) + '</div>' +
          '<div style="font-size:13px;color:var(--ops-muted)">' + esc(humanText(m.value_text)) + '</div>' +
          (m.benefit_summary ? '<div style="font-size:12px;color:var(--ops-gold);margin-top:4px">' + esc(m.benefit_summary) + '</div>' : '') +
          (aff.length ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + aff.map(function (a) { return '<span class="exp2-pill info">' + esc(a) + '</span>'; }).join('') + '</div>' : '') +
        '</div>' +
        '<div style="display:flex;gap:6px"><button type="button" class="exp2-btn exp2-btn-sm" data-mem-edit="' + esc(m.id) + '" data-mem-title="' + esc(m.title) + '" data-mem-val="' + esc(m.value_text) + '">' + esc(t3('Düzenle', 'Edit', 'Bearbeiten')) + '</button><button type="button" class="exp2-btn exp2-btn-sm" data-del-mem="' + esc(m.id) + '">' + esc(t3('Unut', 'Forget', 'Vergessen')) + '</button></div>' +
      '</div>';
    }).join('') : '<p style="color:var(--ops-muted)">' + esc(t3('Henüz bu kategoride bilgi yok. Mağazanı bağladığında OPS ilk verilerini öğrenecek veya aşağıdan bir hedef paylaşabilirsin.', 'No records in this category yet. Connect a store so OPS can learn safely, or add a goal below.', 'Noch keine Einträge in dieser Kategorie.')) + '</p>') + '</div></div>' +

    (recentChanges.length ? '<details class="exp2-card"><summary style="font-weight:600;cursor:pointer">' + esc(t3('Son Değişen Bilgiler (' + recentChanges.length + ')', 'Recent Memory Changes (' + recentChanges.length + ')', 'Letzte Änderungen (' + recentChanges.length + ')')) + '</summary><div class="exp2-stack-sm" style="margin-top:12px">' + recentChanges.slice(0, 6).map(function (ch) { return '<div style="font-size:12.5px;color:var(--ops-muted)"><b>' + esc(ch.title || ch.action) + '</b> — ' + esc(String(ch.at || '').slice(0, 16).replace('T', ' ')) + '</div>'; }).join('') + '</div></details>' : '') +

    '<details id="exp2-mem-teach" class="exp2-card"><summary style="font-weight:600;cursor:pointer">' + esc(t3('OPS’a yeni bir bilgi veya hedef öğret (İsteğe Bağlı)', 'Teach OPS something new (Optional)', 'OPS etwas Neues beibringen')) + '</summary><div class="exp2-stack-sm" style="margin-top:16px"><div class="exp2-grid-3"><select id="exp2-mem-cat" class="exp2-select" aria-label="' + esc(t3('Bilgi türü','Information type','Informationstyp')) + '">' + cats.filter(function(c){return c !== 'all';}).map(function(c){return '<option value="' + c + '">' + esc(memoryLabel('category',c)) + '</option>';}).join('') + '</select><input id="exp2-mem-title" class="exp2-input" aria-label="' + esc(t3('Başlık','Title','Titel')) + '" placeholder="' + esc(t3('Örn. Minimum kâr marjım','e.g. Minimum net margin','z. B. Mindestmarge')) + '"><input id="exp2-mem-val" class="exp2-input" aria-label="' + esc(t3('Bilgi','Information','Information')) + '" placeholder="' + esc(t3('Örn. En az %25','e.g. At least 25%','z. B. Mindestens 25%')) + '"></div><div><button type="button" class="exp2-btn exp2-btn-primary" id="exp2-mem-add-btn">' + esc(t3('Kaydet','Save','Speichern')) + '</button></div></div></details>';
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
      all: ['Tüm Kategoriler', 'All Categories', 'Alle Kategorien'],
      general: ['Genel Not', 'General Note', 'Allgemeine Notiz'],
      decision: ['Karar', 'Decision', 'Entscheidung'],
      reminder: ['Hatırlatıcı', 'Reminder', 'Erinnerung'],
      finance: ['Finans & Nakit', 'Finance', 'Finanzen'],
      product: ['Ürün & Maliyet', 'Product', 'Produkt'],
      marketing: ['Pazarlama & ROAS', 'Marketing', 'Marketing'],
      inventory: ['Stok & Tedarik', 'Inventory', 'Bestand'],
      tax: ['Vergi & Kasa', 'Tax Vault', 'Steuertresor'],
    };
    var row = map[c] || map.general;
    return t3(row[0], row[1], row[2]);
  }
  function renderJournal(b) {
    var jrn = b.journal || { notes: [], due_reminders: [], decision_comparisons: [] };
    var allNotes = Array.isArray(jrn.notes) ? jrn.notes : [];
    var selIso = STATE.journalSelectedDate || jrnFmtIso(new Date());
    var selDt = jrnParseIso(selIso);
    var curMonthIso = STATE.journalMonth || selIso.slice(0, 7);
    var ym = curMonthIso.split('-');
    var yr = Number(ym[0]) || selDt.getFullYear();
    var mo = (Number(ym[1]) || (selDt.getMonth() + 1)) - 1;

    var countByDate = {};
    allNotes.forEach(function (n) {
      var td = String(n.target_date || '').slice(0, 10);
      if (td) countByDate[td] = (countByDate[td] || 0) + 1;
    });

    var q = String(STATE.journalSearch || '').toLowerCase().trim();
    var catFilter = STATE.journalCategory || 'all';
    var dFrom = String(STATE.journalDateFrom || '').trim();
    var dTo = String(STATE.journalDateTo || '').trim();
    var hasGlobalFilter = Boolean(q || catFilter !== 'all' || dFrom || dTo);

    var filteredNotes = allNotes.filter(function (n) {
      var td = String(n.target_date || '').slice(0, 10);
      if (catFilter !== 'all' && n.category !== catFilter) return false;
      if (dFrom && td < dFrom) return false;
      if (dTo && td > dTo) return false;
      if (q) {
        var hay = (String(n.title || '') + ' ' + String(n.body || '') + ' ' + String(n.linked_entity_label || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      if (!hasGlobalFilter && td !== selIso) return false;
      return true;
    });

    var modeTabs = '<div class="exp2-subtabs" style="margin-bottom:0">' +
      [
        { id: 'month', label: t3('Aylık Takvim', 'Month', 'Monat') },
        { id: 'week', label: t3('Haftalık', 'Week', 'Woche') },
        { id: 'day', label: t3('Günlük', 'Day', 'Tag') },
      ].map(function (m) {
        return '<button type="button" class="exp2-subtab' + (STATE.journalMode === m.id ? ' active' : '') + '" data-jrn-mode="' + m.id + '">' + esc(m.label) + '</button>';
      }).join('') +
    '</div>';

    var calendarHtml = '';
    var todayIso = jrnFmtIso(new Date());
    if (STATE.journalMode === 'month') {
      var firstDay = new Date(yr, mo, 1);
      var startOffset = (firstDay.getDay() + 6) % 7; // Mon=0..Sun=6
      var daysInMonth = new Date(yr, mo + 1, 0).getDate();
      var weekHeaders = [t3('Pzt','Mon','Mo'), t3('Sal','Tue','Di'), t3('Çar','Wed','Mi'), t3('Per','Thu','Do'), t3('Cum','Fri','Fr'), t3('Cmt','Sat','Sa'), t3('Paz','Sun','So')];
      var cells = '';
      for (var blank = 0; blank < startOffset; blank++) cells += '<div style="min-height:46px"></div>';
      for (var dnum = 1; dnum <= daysInMonth; dnum++) {
        var cellIso = yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(dnum).padStart(2, '0');
        var cnt = countByDate[cellIso] || 0;
        var isSel = cellIso === selIso;
        var isToday = cellIso === todayIso;
        cells += '<button type="button" data-jrn-day="' + cellIso + '" style="min-height:46px;border-radius:12px;border:1px solid ' + (isSel ? 'var(--ops-gold)' : (isToday ? 'var(--ops-ink)' : 'var(--ops-border)')) + ';background:' + (isSel ? 'var(--ops-soft-gold)' : 'var(--ops-surface)') + ';color:var(--ops-ink);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font:600 13px/1 var(--ops-font-sans);position:relative" aria-label="' + esc(cellIso + ' (' + cnt + ' not)') + '">' +
          '<span>' + dnum + '</span>' +
          (cnt > 0 ? '<span class="ops-jrn-dot" style="width:6px;height:6px;border-radius:50%;background:var(--ops-gold);display:inline-block"></span>' : '<span style="height:6px"></span>') +
        '</button>';
      }
      var monthLabel = firstDay.toLocaleDateString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { month: 'long', year: 'numeric' });
      calendarHtml = '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><strong style="font-size:15px;text-transform:capitalize">' + esc(monthLabel) + '</strong>' +
          '<div style="display:flex;gap:6px"><button type="button" class="exp2-btn exp2-btn-sm" data-jrn-shift="-1">‹</button><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-jrn-today-btn">' + esc(t3('Bugün', 'Today', 'Heute')) + '</button><button type="button" class="exp2-btn exp2-btn-sm" data-jrn-shift="1">›</button></div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;font-size:11px;color:var(--ops-muted);font-weight:700">' + weekHeaders.map(function (h) { return '<div>' + esc(h) + '</div>'; }).join('') + '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px">' + cells + '</div>' +
      '</div>';
    } else if (STATE.journalMode === 'week') {
      var wOffset = (selDt.getDay() + 6) % 7;
      var monDt = new Date(selDt.getFullYear(), selDt.getMonth(), selDt.getDate() - wOffset);
      var wCells = '';
      for (var wi = 0; wi < 7; wi++) {
        var wd = new Date(monDt.getFullYear(), monDt.getMonth(), monDt.getDate() + wi);
        var wIso = jrnFmtIso(wd);
        var wCnt = countByDate[wIso] || 0;
        var wSel = wIso === selIso;
        wCells += '<button type="button" data-jrn-day="' + wIso + '" style="padding:12px 8px;border-radius:14px;border:1px solid ' + (wSel ? 'var(--ops-gold)' : 'var(--ops-border)') + ';background:' + (wSel ? 'var(--ops-soft-gold)' : 'var(--ops-surface)') + ';color:var(--ops-ink);cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px">' +
          '<span style="font-size:11px;color:var(--ops-muted)">' + esc(wd.toLocaleDateString(lang() === 'en' ? 'en-US' : 'tr-TR', { weekday: 'short' })) + '</span>' +
          '<strong style="font-size:16px">' + wd.getDate() + '</strong>' +
          (wCnt > 0 ? '<span class="ops-jrn-dot" style="width:7px;height:7px;border-radius:50%;background:var(--ops-gold)"></span>' : '<span style="font-size:10px;color:var(--ops-muted)">—</span>') +
        '</button>';
      }
      calendarHtml = '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><strong>' + esc(t3('Haftalık Görünüm', 'Weekly Schedule', 'Wochenansicht')) + '</strong>' +
          '<div style="display:flex;gap:6px"><button type="button" class="exp2-btn exp2-btn-sm" data-jrn-shift="-1">‹</button><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-jrn-today-btn">' + esc(t3('Bugün', 'Today', 'Heute')) + '</button><button type="button" class="exp2-btn exp2-btn-sm" data-jrn-shift="1">›</button></div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px">' + wCells + '</div>' +
      '</div>';
    } else {
      calendarHtml = '<div class="exp2-card exp2-row">' +
        '<div><div class="exp2-eyebrow">' + esc(t3('Seçili gün', 'Selected day', 'Gewählter Tag')) + '</div><strong style="font-size:18px">' + esc(selIso) + '</strong></div>' +
        '<div style="display:flex;gap:6px"><button type="button" class="exp2-btn exp2-btn-sm" data-jrn-shift="-1">‹ ' + esc(t3('Önceki Gün', 'Prev Day', 'Vortag')) + '</button><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-jrn-today-btn">' + esc(t3('Bugün', 'Today', 'Heute')) + '</button><button type="button" class="exp2-btn exp2-btn-sm" data-jrn-shift="1">' + esc(t3('Sonraki Gün', 'Next Day', 'Nächster Tag')) + ' ›</button></div>' +
      '</div>';
    }

    var notesHtml = filteredNotes.length
      ? filteredNotes.map(function (n) {
          var isRem = Boolean(n.reminder_at) || n.category === 'reminder';
          return '<div class="exp2-card exp2-card-compact exp2-stack-sm" data-jrn-note-id="' + esc(n.id) + '" style="border-left:3px solid ' + (n.pinned ? 'var(--ops-gold)' : 'var(--ops-border)') + '">' +
            '<div class="exp2-row">' +
              '<div>' +
                '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
                  '<span class="exp2-pill info">' + esc(jrnCatLabel(n.category)) + '</span>' +
                  '<span style="font-size:11.5px;color:var(--ops-muted)">' + esc(n.target_date || '') + (n.target_time ? (' · ' + n.target_time) : '') + '</span>' +
                  (n.recurrence && n.recurrence !== 'none' ? '<span class="exp2-pill warning">' + esc(n.recurrence) + '</span>' : '') +
                  (n.pinned ? '<span class="exp2-pill verified">' + esc(t3('Sabit', 'Pinned', 'Fixiert')) + '</span>' : '') +
                  (n.allow_ai_context ? '<span class="exp2-pill verified">AI: ' + esc(t3('Açık', 'Opt-in', 'Aktiv')) + '</span>' : '<span class="exp2-pill" style="background:rgba(120,120,120,.1);color:var(--ops-muted)">' + esc(t3('Özel Not', 'Private', 'Privat')) + '</span>') +
                '</div>' +
                '<div style="font-weight:700;font-size:15px;margin-top:6px">' + esc(n.title || '(Başlıksız)') + '</div>' +
              '</div>' +
              '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
                '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-edit="' + esc(n.id) + '">' + esc(t3('Düzenle', 'Edit', 'Bearbeiten')) + '</button>' +
                '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-toggle-pin="' + esc(n.id) + '" data-next-pin="' + (n.pinned ? '0' : '1') + '">' + (n.pinned ? t3('Kaldır', 'Unpin', 'Lösen') : t3('Sabitle', 'Pin', 'Anheften')) + '</button>' +
                '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-del="' + esc(n.id) + '">×</button>' +
              '</div>' +
            '</div>' +
            (n.body ? '<p style="margin:0;font-size:13px;line-height:1.55;white-space:pre-wrap">' + esc(n.body) + '</p>' : '') +
            '<div style="font-size:11px;color:var(--ops-muted);display:flex;gap:12px;flex-wrap:wrap">' +
              '<span>' + esc(t3('Oluşturma:', 'Created:', 'Erstellt:')) + ' ' + esc(String(n.created_at || '').slice(0, 16).replace('T', ' ')) + '</span>' +
              (n.linked_entity_label ? '<span>' + esc(n.linked_entity_label) + '</span>' : '') +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:4px">' +
              (isRem && !n.reminder_completed ? '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-jrn-complete-rem="' + esc(n.id) + '">' + OD.icon('check') + esc(t3('Hatırlatıcıyı Tamamla', 'Complete Reminder', 'Erledigen')) + '</button>' : '') +
              '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-toggle-ai="' + esc(n.id) + '" data-next-ai="' + (n.allow_ai_context ? '0' : '1') + '">' + esc(n.allow_ai_context ? t3('AI İznini Kapat', 'Revoke AI Access', 'KI-Zugriff entziehen') : t3('OPS Asistanına İzin Ver', 'Allow OPS AI Access', 'Für KI freigeben')) + '</button>' +
              (!n.converted_action_id ? '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-promote="action" data-note-id="' + esc(n.id) + '">' + esc(t3('Aksiyon Merkezine Aktar', 'Send to Action Center', 'Ins Aktionszentrum')) + '</button>' : '<span class="exp2-pill verified">' + esc(t3('Aksiyona eklendi', 'Added to actions', 'Als Aktion')) + '</span>') +
              (!n.converted_memory_id ? '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-promote="memory" data-note-id="' + esc(n.id) + '">' + esc(t3('İşletme Hafızasına Aktar', 'Save to Business Memory', 'In Business Memory')) + '</button>' : '<span class="exp2-pill verified">' + esc(t3('Hafızaya eklendi', 'Added to memory', 'Im Gedächtnis')) + '</span>') +
            '</div>' +
          '</div>';
        }).join('')
      : '<div class="exp2-card"><p style="margin:0;color:var(--ops-muted);font-size:13px">' + esc(hasGlobalFilter
          ? t3('Arama veya tarih aralığı filtresine uyan kayıt bulunamadı.', 'No notes matched your filter.', 'Keine passenden Einträge.')
          : t3(selIso + ' tarihi için henüz not veya hatırlatıcı yok. Sağ alttan Hızlı Not veya yukarıdaki butonla geçmiş/gelecek bir tarihe kayıt ekleyebilirsiniz.', 'No journal notes for ' + selIso + ' yet. Use Quick Note or "+ Add Note for Date" for any past or future date.', 'Noch keine Einträge für ' + selIso + '.')) + '</p></div>';

    var comps = Array.isArray(jrn.decision_comparisons) ? jrn.decision_comparisons : [];
    var compHtml = comps.length
      ? '<div class="exp2-card exp2-stack-sm">' +
          '<h3 style="margin:0;font-size:15.5px">' + esc(t3('Geçmiş Kararlar & Gerçekleşen Sonuç Karşılaştırması', 'Past Decisions vs. Realized Business Snapshot', 'Vergangene Entscheidungen vs. Ergebnisse')) + '</h3>' +
          comps.slice(0, 6).map(function (c) {
            var snap = c.realized_snapshot || {};
            return '<div class="exp2-action-row" style="cursor:default">' +
              '<div><div class="exp2-eyebrow">' + esc(c.decision_date + ' · ' + jrnCatLabel(c.category)) + (c.linked_entity ? (' · ' + esc(c.linked_entity)) : '') + '</div><strong>' + esc(c.decision_title) + '</strong></div>' +
              '<div style="text-align:right;font-size:12.5px">' +
                (snap.connected
                  ? '<div>' + esc(t3('Güncel Gelir:', 'Current Revenue:', 'Aktueller Umsatz:')) + ' <b>' + esc(fmtMoney(snap.revenue, snap.currency)) + '</b></div>' +
                    '<div style="color:var(--ops-muted)">' + esc(t3('Net Kâr:', 'Net Profit:', 'Nettogewinn:')) + ' ' + esc(fmtMoney(snap.net_profit, snap.currency)) + (snap.margin_pct !== null ? (' (%' + snap.margin_pct + ')') : '') + '</div>'
                  : '<span style="color:var(--ops-muted)">' + esc(t3('Mağaza bağlı değil (finansal kıyas beklemede)', 'Connect store to compare realized metrics', 'Shop verbinden für Ergebnisvergleich')) + '</span>') +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>'
      : '';

    return pageHead('journal', 'tax', t3('İşletme Günlüğü', 'Business Journal', 'Business-Journal'), t3('Kararların, notların ve hatırlatıcıların. Sen izin vermedikçe OPS okumaz.', 'Your decisions, notes and reminders. OPS cannot read them unless you allow it.', 'Ihre Entscheidungen, Notizen und Erinnerungen. OPS liest sie nur mit Ihrer Erlaubnis.')) +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' + modeTabs +
        '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-jrn-new-btn">+ ' + esc(t3('Tarihe Not Ekle', 'Add Note for Date', 'Notiz hinzufügen')) + '</button>' +
      '</div>' +
      '<div class="exp2-card exp2-card-compact exp2-grid-4">' +
        '<input id="exp2-jrn-search" class="exp2-input" value="' + esc(STATE.journalSearch) + '" placeholder="' + esc(t3('Not veya bağlantılı ürün ara...', 'Search notes or linked entity...', 'Notizen durchsuchen...')) + '">' +
        '<select id="exp2-jrn-cat" class="exp2-select">' +
          ['all','general','decision','reminder','finance','product','marketing','inventory','tax'].map(function (c) {
            return '<option value="' + c + '"' + (catFilter === c ? ' selected' : '') + '>' + esc(jrnCatLabel(c)) + '</option>';
          }).join('') +
        '</select>' +
        '<input id="exp2-jrn-from" type="date" class="exp2-input" value="' + esc(dFrom) + '" title="' + esc(t3('Başlangıç tarihi', 'From date', 'Von')) + '">' +
        '<input id="exp2-jrn-to" type="date" class="exp2-input" value="' + esc(dTo) + '" title="' + esc(t3('Bitiş tarihi', 'To date', 'Bis')) + '">' +
      '</div>' +
      '<div class="exp2-grid-2">' + calendarHtml +
        '<div class="exp2-stack-sm">' +
          '<div class="exp2-row"><strong style="font-size:15px">' + esc(hasGlobalFilter ? t3('Filtrelenen Kayıtlar (' + filteredNotes.length + ')', 'Filtered Notes (' + filteredNotes.length + ')', 'Gefilterte Notizen') : (selIso + ' · ' + t3('Günün Kayıtları', 'Entries for Day', 'Tageseinträge'))) + '</strong></div>' +
          notesHtml +
        '</div>' +
      '</div>' +
      compHtml;
  }

  // ── UX-209 .. UX-218: INSIGHTS HUB (4-Group Category Explorer + Preserved All 11 Modules) ──
  var INSIGHT_GROUPS = [
    { id: 'finance', title: function () { return t3('Para', 'Money', 'Geld'); }, tabs: ['financial', 'tax', 'reports'] },
    { id: 'growth', title: function () { return t3('Büyüme', 'Growth', 'Wachstum'); }, tabs: ['marketing', 'customer', 'market'] },
    { id: 'ops', title: function () { return t3('Ürün ve stok', 'Products & stock', 'Produkte & Bestand'); }, tabs: ['product', 'inventory'] },
    { id: 'decision', title: function () { return t3('Karar', 'Decisions', 'Entscheidungen'); }, tabs: ['forecasting', 'simulator', 'stage3d'] },
  ];
  function groupForDomain(dom) {
    for (var i = 0; i < INSIGHT_GROUPS.length; i++) {
      if (INSIGHT_GROUPS[i].tabs.indexOf(dom) >= 0) return INSIGHT_GROUPS[i].id;
    }
    return 'finance';
  }

  function vizCard(o) {
    return '<section class="exp2-card od-viz">' +
      '<div class="od-section-head"><div class="od-grow"><h2>' + esc(o.title) + '</h2>' + (o.sub ? '<p>' + esc(o.sub) + '</p>' : '') + '</div>' + (o.side || '') + '</div>' +
      (o.body || '<p class="od-empty">' + esc(firstLoad() ? loadingText() : o.empty) + '</p>') + (o.body && o.note ? '<p class="od-note">' + esc(o.note) + '</p>' : '') +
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
        if (profit > 0) parts.unshift({ label: t3('Sana kalan net kâr', 'Net profit you keep', 'Ihr Nettogewinn'), value: profit, tone: 'keep' });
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
        return { label: it.sku, value: it.revenue, tier: it.abc_tier, text: money(it.revenue), share: OD.pct(it.revenue_share_pct), attr: ' data-ask-q="' + esc(t3(it.sku + ' ürününün kârlılığı nasıl, ne yapmalıyım?', 'How profitable is ' + it.sku + ' and what should I do?', 'Wie rentabel ist ' + it.sku + '?')) + '"' };
      }));
      return {
        why: A.length ? t3(A.length + ' ürün cironun ' + OD.pct(aShare) + ' kadarını taşıyor. Bu ürünlerde bir aksama tüm işletmeyi etkiler.', A.length + ' products carry ' + OD.pct(aShare) + ' of revenue, so any disruption there hits the whole business.', A.length + ' Produkte tragen ' + OD.pct(aShare) + ' des Umsatzes.') : '',
        html: vizCard({
          title: t3('Ciroyu taşıyan ürünler', 'Products that carry your revenue', 'Umsatzträger'), sub: t3('Alan büyüdükçe cirodaki payı büyür. Bir ürüne dokun, OPS’a sor.', 'Bigger area, bigger share of revenue. Tap a product to ask OPS.', 'Größere Fläche, größerer Umsatzanteil. Antippen, um OPS zu fragen.'),
          side: '<div class="od-legend"><span class="od-tier-a">' + esc(t3('A: vazgeçilmez', 'A: essential', 'A: unverzichtbar')) + '</span><span class="od-tier-b">' + esc(t3('B: destek', 'B: support', 'B: Stütze')) + '</span><span class="od-tier-c">' + esc(t3('C: uzun kuyruk', 'C: long tail', 'C: Rest')) + '</span></div>',
          body: body, empty: t3('Henüz ürün satışı eşitlenmedi. Mağazanı bağladığında ürün haritan burada oluşur.', 'No product sales synced yet. Your product map appears once a store is connected.', 'Noch keine Produktverkäufe synchronisiert.'),
        }),
      };
    }

    if (dom === 'inventory') {
      var tot = N(m.sku_count) || 0, crit = N(m.critical_stock_skus) || 0, oos = N(m.out_of_stock_skus) || 0;
      return {
        why: oos + crit > 0 ? t3('Satış hızı, tedarik süresine göre stoktan hızlı ilerliyor. Tükenen ürün satış ve reklam parası kaybettirir.', 'Sales run faster than your lead time covers. A product that is out of stock loses sales and ad money.', 'Der Verkauf ist schneller als die Wiederbeschaffung.') : '',
        html: vizCard({
          title: t3('Rafın bugünkü hali', 'Your shelf today', 'Ihr Regal heute'), sub: t3('Her kutu bir ürün.', 'Each box is one product.', 'Jede Kiste ist ein Produkt.'),
          body: tot ? OD.shelves([
            { tone: 'ok', count: Math.max(0, tot - crit), label: t3('Stoku yeterli', 'Well stocked', 'Ausreichend') },
            { tone: 'low', count: Math.max(0, crit - oos), label: t3('Bitmek üzere', 'Running low', 'Wird knapp') },
            { tone: 'out', count: oos, label: t3('Tükendi', 'Out of stock', 'Ausverkauft') },
          ]) : '',
          empty: t3('Henüz stok verisi yok. Mağazanı bağladığında rafın burada görünür.', 'No stock data yet. Your shelf appears once a store is connected.', 'Noch keine Bestandsdaten.'),
        }) + abcTable((hc.abc_pareto && hc.abc_pareto.items) || [], money),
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
          sub: (partial ? t3('En çok harcayan ' + net.total + ' müşterin çizildi. ', 'Showing your top ' + net.total + ' spenders. ', 'Ihre ' + net.total + ' umsatzstärksten Kunden. ') : '') + t3('Her nokta bir müşteri. Büyük nokta daha çok harcamış, sağdaki küme daha sık dönmüş demek.', 'Each dot is a customer. Bigger dots spent more; clusters to the right came back more often.', 'Jeder Punkt ist ein Kunde. Größer = mehr Umsatz, rechts = häufiger.'),
          side: count !== null ? '<div class="od-figure"><b>' + count.toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR')) + '</b><span>' + esc(t3('müşteri', 'customers', 'Kunden')) + '</span></div>' : '',
          body: (net ? net.svg : OD_EMPTY_NETWORK) + '<div class="od-cl-legend">' + (net ? net.groups.map(function (g) { return '<div class="od-cl-' + g.id + '"><b>' + g.count + '</b><span>' + esc(g.label) + '</span></div>'; }).join('') : '<p class="od-note">' + esc(count ? t3('Müşteri sayısı biliniyor, sipariş geçmişi geldiğinde kümeler çizilir.', 'The customer count is known; clusters are drawn once order history arrives.', 'Cluster erscheinen mit der Bestellhistorie.') : t3('Müşteri verisi geldiğinde ağ burada çizilir.', 'The network is drawn once customer data arrives.', 'Das Netzwerk erscheint mit Kundendaten.')) + '</p>') + '</div>',
        }),
      };
    }

    if (dom === 'marketing') {
      var chs = (Array.isArray(m.channels) && m.channels.length ? m.channels : (Array.isArray(L.ads.channels) ? L.ads.channels : [])).filter(function (c) { return N(c.spend) > 0; });
      var spend = N(m.ad_spend) !== null ? N(m.ad_spend) : N(m.total_spend), roas = N(m.roas);
      var adCur = m.currency, tw, sub, best = null;
      if (chs.length) {
        tw = [];
        chs.slice(0, 5).forEach(function (c) {
          var r = N(c.roas) !== null ? N(c.roas) : (N(c.revenue) !== null ? N(c.revenue) / N(c.spend) : null), nm = String(c.channel || '').replace(/^./, function (x) { return x.toUpperCase(); });
          if (r !== null && (!best || r > best.r)) best = { r: r, n: nm };
          tw.push({ label: nm + ' · ' + t3('harcama', 'spend', 'Ausgaben'), value: c.spend, text: fmtMoney(c.spend, c.currency || adCur), tone: 'mute' });
          tw.push({ label: nm + ' · ' + t3('gelir', 'revenue', 'Umsatz') + (r !== null ? ' · ' + r.toFixed(1) + '×' : ''), value: N(c.revenue) !== null ? c.revenue : (r !== null ? c.spend * r : null), text: N(c.revenue) !== null || r !== null ? fmtMoney(N(c.revenue) !== null ? c.revenue : c.spend * r, c.currency || adCur) : t3('Veri yok', 'No data', 'Keine Daten') });
        });
      } else if (spend > 0 && roas !== null) {
        tw = [{ label: t3('Harcadığın', 'You spent', 'Ausgegeben'), value: spend, text: money(spend), tone: 'mute' }, { label: t3('Reklamdan gelen', 'Ads brought in', 'Durch Werbung'), value: spend * roas, text: money(spend * roas) }];
      }
      sub = t3('Kuleler aynı ölçekte: ne kadar yüksekse tutar o kadar büyük.', 'All towers share one scale: taller means more money.', 'Alle Türme haben denselben Maßstab.');
      return {
        why: best && chs.length > 1 ? t3('En verimli kanal ' + best.n + ': harcanan her 1 birim ' + best.r.toFixed(1) + ' birim satış getiriyor.', best.n + ' is your most efficient channel: every 1 spent returns ' + best.r.toFixed(1) + ' in sales.', best.n + ' ist am effizientesten: ' + best.r.toFixed(1) + '× zurück.') : (roas !== null ? t3('Reklama giden her 1 birim ' + roas.toFixed(1) + ' birim satış getiriyor. Bu satışın kâr bırakması için marjının ' + OD.pct(100 / roas) + ' üzerinde olması gerekir.', 'Every 1 spent on ads returns ' + roas.toFixed(1) + ' in sales. Those sales only pay off if your margin before ads is above ' + OD.pct(100 / roas) + '.', 'Jeder Werbe-Euro bringt ' + roas.toFixed(1) + ' Umsatz; rentabel ab ' + OD.pct(100 / roas) + ' Marge vor Werbung.') : ''),
        html: vizCard({
          title: t3('Reklam parası ne getiriyor?', 'What your ad money brings back', 'Was Ihre Werbung bringt'), sub: sub,
          side: roas !== null ? '<div class="od-figure"><b>' + roas.toFixed(1) + '×</b><span>ROAS</span></div>' : '',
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
            '</dl>' + (hc.limitation ? '<p class="od-note">' + esc(humanText(hc.limitation)) + '</p>' : '') +
          '</div></section>',
      };
    }

    if (dom === 'forecasting') {
      var act = (L.profit.demand_forecast && L.profit.demand_forecast.daily_actuals) || [], mae = N((m.validation_metrics || {}).mae), avg = N(m.projected_daily_avg);
      var body2 = OD.outlook(act.slice(-45), { avg: avg, mae: mae, horizon: m.horizon_days, from: act.length ? shortDay(act.slice(-45)[0].date) : '' });
      return {
        why: avg !== null ? t3('Tahmin, son günlerin ortalama satışına dayanıyor' + (mae !== null ? ' ve geçmişte günde ortalama ' + money(mae) + ' şaşmış' : '') + '.', 'The outlook follows your recent daily average' + (mae !== null ? ' and has missed by ' + money(mae) + ' a day on average' : '') + '.', 'Basis ist der jüngste Tagesdurchschnitt' + (mae !== null ? ', mittlere Abweichung ' + money(mae) + ' pro Tag' : '') + '.') : '',
        html: vizCard({
          title: t3('Önümüzdeki ' + (m.horizon_days || 30) + ' gün', 'The next ' + (m.horizon_days || 30) + ' days', 'Die nächsten ' + (m.horizon_days || 30) + ' Tage'), sub: t3('Dolu alan gerçekleşen satış, açık bant beklenen aralık.', 'Solid area is actual sales, the light band is the expected range.', 'Fläche = Ist-Umsatz, Band = erwartete Spanne.'),
          side: N(m.projected_horizon_total) !== null ? '<div class="od-figure"><b>' + esc(money(m.projected_horizon_total)) + '</b><span>' + esc(t3('beklenen satış', 'expected sales', 'erwartet')) + '</span></div>' : '',
          body: body2, empty: t3('Tahmin için en az birkaç günlük satış geçmişi gerekiyor.', 'A forecast needs at least a few days of sales history.', 'Für eine Prognose sind einige Tage Verlauf nötig.'),
        }),
      };
    }

    if (dom === 'simulator') return { why: '', html: simulatorTool() };
    if (dom === 'stage3d') return { why: '', html: '<div id="exp2-3d-slot"></div>' };
    return { why: '', html: '' };
  }
  var OD_EMPTY_NETWORK = '<svg class="od-constellation empty" viewBox="0 0 640 220" role="img" aria-label="Customer Network Graph"><path class="od-cl-path" d="M118 116C190 60 250 60 320 96S450 170 522 116"/><circle cx="118" cy="116" r="42"/><circle cx="320" cy="96" r="42"/><circle cx="522" cy="116" r="42"/></svg>';

  function shortDay(iso) {
    try { return new Date(iso).toLocaleDateString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { day: 'numeric', month: 'short', timeZone: 'UTC' }); } catch (_) { return String(iso || ''); }
  }

  function abcTable(items, money) {
    if (!items.length) return '';
    return '<div class="exp2-card"><div class="od-section-head"><h2>' + esc(t3('Önce hangisini stokta tutmalı?', 'What to keep in stock first', 'Was zuerst auf Lager?')) + '</h2></div>' +
      '<div class="exp2-table-wrap"><table class="exp2-table"><thead><tr><th>' + esc(t3('Ürün', 'Product', 'Produkt')) + '</th><th>' + esc(t3('Öncelik', 'Priority', 'Priorität')) + '</th><th class="num">' + esc(t3('Ciro', 'Revenue', 'Umsatz')) + '</th><th class="num">' + esc(t3('Pay', 'Share', 'Anteil')) + '</th></tr></thead><tbody>' +
      items.slice(0, 10).map(function (it) {
        return '<tr><td><b>' + esc(it.sku) + '</b></td><td><span class="exp2-pill od-tier-' + esc(String(it.abc_tier || '').toLowerCase()) + '">' + esc(it.abc_tier) + '</span></td><td class="num">' + esc(money(it.revenue)) + '</td><td class="num">' + esc(OD.pct(it.revenue_share_pct)) + '</td></tr>';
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
      '</div><div class="od-grow">' + OD.breakeven({ fixed: fix, marginNow: baseCM, marginAfter: newCM }, fmtMoney) + '</div></div>' +
      '<dl class="od-ledger od-ledger-row">' +
        '<div><dt>' + esc(t3('Bugün ürün başına kalan', 'Kept per unit today', 'Heute je Stück')) + '</dt><dd>' + esc(fmtMoney(baseCM)) + '</dd></div>' +
        '<div class="' + (newCM > 0 ? 'good' : 'bad') + '"><dt>' + esc(t3('İndirimden sonra kalan', 'Kept after discount', 'Nach Rabatt')) + '</dt><dd>' + esc(fmtMoney(newCM)) + '</dd></div>' +
        '<div><dt>' + esc(t3('Gereken satış artışı', 'Extra sales needed', 'Nötige Mehrmenge')) + '</dt><dd>' + esc(reqLift !== null ? OD.pct(reqLift) : t3('Mümkün değil', 'Not possible', 'Nicht möglich')) + '</dd></div>' +
        '<div><dt>' + esc(t3('Başabaş adedi', 'Break-even units', 'Break-even-Menge')) + '</dt><dd>' + esc(beUnits !== null ? beUnits.toLocaleString() : '—') + '</dd></div>' +
      '</dl><p class="od-note">' + esc(t3('Birim maliyetin sabit kaldığını varsayar; mevsim ve talep değişimini hesaba katmaz.', 'Assumes unit cost stays constant; does not model season or demand shifts.', 'Nimmt konstante Stückkosten an; ohne Saison- oder Nachfrageeffekte.')) + '</p></section>';
  }

  function renderInsights() {
    var dom = STATE.insightDomain || 'financial';
    var activeGroupId = groupForDomain(dom);
    STATE.insightGroup = activeGroupId;
    var activeGroup = INSIGHT_GROUPS.find(function (g) { return g.id === activeGroupId; }) || INSIGHT_GROUPS[0];
    var isDemo = Boolean(STATE.bundle && STATE.bundle.is_demo);
    var d = STATE.insightCache[dom];
    var meta = getModuleMeta(dom), fam = OD.family(dom);
    var pinned = getPins().indexOf(dom) >= 0;

    var explorerHtml = '<div class="od-explorer" role="group" aria-label="' + esc(t3('Analiz grupları', 'Insight groups', 'Analysegruppen')) + '">' +
      '<div class="exp2-cat-explorer">' + INSIGHT_GROUPS.map(function (grp) {
        return '<button type="button" class="exp2-cat-group' + (grp.id === activeGroupId ? ' active' : '') + '" data-ins-group="' + grp.id + '" aria-pressed="' + (grp.id === activeGroupId) + '">' + esc(grp.title()) + '</button>';
      }).join('') + '</div>' +
      '<div class="exp2-subtabs">' + activeGroup.tabs.map(function (tid) {
        return '<button type="button" class="exp2-subtab' + (dom === tid ? ' active' : '') + '" data-fam="' + OD.family(tid) + '" data-ins-tab="' + tid + '"' + (dom === tid ? ' aria-current="page"' : '') + '>' + OD.icon(tid) + esc(getModuleMeta(tid).title) + '</button>';
      }).join('') + '</div></div>';

    var head = '<header class="od-page-head" data-fam="' + fam + '"><span class="od-badge od-badge-lg">' + OD.icon(dom) + '</span>' +
      '<div class="od-grow"><h1 class="exp2-h1">' + esc(meta.title) + '</h1><p class="exp2-subtitle">' + esc(meta.desc) + '</p></div>' +
      (dom !== 'stage3d' ? '<div class="od-head-side">' + (d ? sourceBadge(isDemo ? 'demo' : d.data_state) : '') + '<button type="button" class="exp2-pin-btn' + (pinned ? ' pinned' : '') + '" aria-pressed="' + pinned + '" data-pin-toggle="' + esc(dom) + '">' + OD.icon('pin') + esc(pinned ? t3('Sabitlendi', 'Pinned', 'Angeheftet') : t3('Sabitle', 'Pin', 'Anheften')) + '</button></div>' : '') +
    '</header>';

    if (dom === 'stage3d') return explorerHtml + head + insightVisual(dom, null).html + '<div id="exp2-legacy-slot"></div>';

    var viz = insightVisual(dom, d);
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
      : '<section class="od-answers" aria-busy="true"><div class="exp2-skeleton" style="width:70%"></div><div class="exp2-skeleton" style="width:45%"></div><div class="exp2-skeleton" style="width:60%"></div></section>';

    return explorerHtml + head + '<div class="od-insight' + (viz.html ? '' : ' solo') + '" data-fam="' + fam + '">' + (viz.html ? '<div class="od-insight-viz">' + viz.html + '</div>' : '') + answers + '</div><div id="exp2-legacy-slot" data-fam="' + fam + '"></div>';
  }

  // Method details as readable label/value pairs; nested data stays available in full below them.
  function methodHtml(hc) {
    if (!hc || typeof hc !== 'object') return '';
    var LBL = { formula: ['Formül', 'Formula', 'Formel'], cogs_note: ['Maliyet notu', 'Cost note', 'Kostenhinweis'], jurisdiction: ['Ülke', 'Country', 'Land'], tax_year: ['Vergi yılı', 'Tax year', 'Steuerjahr'], limitation: ['Sınırı', 'Limitation', 'Einschränkung'], methodology: ['Yöntem', 'Method', 'Methode'], eoq_note: ['Sipariş miktarı', 'Order quantity', 'Bestellmenge'], source: ['Kaynak', 'Source', 'Quelle'] };
    var rows = '', nested = {};
    Object.keys(hc).forEach(function (key) {
      var v = hc[key];
      if (v === null || v === undefined || v === '') return;
      if (typeof v === 'object') { nested[key] = v; return; }
      var l = LBL[key];
      rows += '<div><dt>' + esc(l ? t3(l[0], l[1], l[2]) : key.replace(/_/g, ' ')) + '</dt><dd>' + esc(humanText(v)) + '</dd></div>';
    });
    return (rows ? '<dl class="od-method">' + rows + '</dl>' : '') + (Object.keys(nested).length ? '<details><summary>' + esc(t3('Ham hesap verisi', 'Raw calculation data', 'Rohdaten')) + '</summary><pre>' + esc(JSON.stringify(nested, null, 2)) + '</pre></details>' : '');
  }

  // ── OPS CIRCLE 2.0: SOCIAL FOUNDERS COMMUNITY + OPT-IN CHALLENGES ──
  var circleSeq = 0;
  async function loadCircleBundle() {
    if (!token()) return;
    var seq = ++circleSeq;
    try {
      var tab = STATE.circleTab === 'missions' ? 'feed' : (STATE.circleTab || 'feed');
      var sec = STATE.circleSectorFilter || 'all';
      var res = await apiGet('/v2/circle?tab=' + encodeURIComponent(tab) + '&sector=' + encodeURIComponent(sec) + '&lang=' + encodeURIComponent(lang()));
      if (seq !== circleSeq) return;
      STATE.circleBundle = res;
      STATE.circleFailed = false;
    } catch (_) {
      if (seq !== circleSeq) return;
      STATE.circleFailed = true; // an outage must not look like an empty community
    }
    if (STATE.view === 'community') renderMain(true);
  }

  function circleHandle(h) { return '@' + String(h || '').replace(/^@+/, ''); }

  function renderCommunity(b) {
    var cb = STATE.circleBundle;
    if (!cb && token() && !STATE.circleFailed) setTimeout(loadCircleBundle, 20);
    var cData = cb || { is_demo: Boolean(b && b.is_demo) };
    var tab = STATE.circleTab || 'feed';
    var posts = Array.isArray(cData.posts) ? cData.posts : [];
    var challenges = Array.isArray(cData.challenges) ? cData.challenges : [];
    var sectors = (Array.isArray(cData.sectors) ? cData.sectors : []).map(function (s) { return [s.name, s.label || s.name]; });
    var prof = cData.profile || {};
    var following = Array.isArray(prof.following_handles) ? prof.following_handles : [];
    var notes = Array.isArray(cData.notifications) ? cData.notifications : [];
    var blocked = Array.isArray(cData.blocked_authors) ? cData.blocked_authors : [];
    var draft = STATE.circleDraft || {};
    var opts = function (list, cur) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
    var same = function (list) { return list.map(function (x) { return [x, x]; }); };

    var navHtml = '<div class="exp2-subtabs">' +
      [
        { id: 'feed', label: t3('Akış', 'Feed', 'Feed') },
        { id: 'following', label: t3('Takip Edilenler', 'Following', 'Folge ich') },
        { id: 'explore', label: t3('Keşfet & Sektörler', 'Explore', 'Entdecken') },
        { id: 'challenges', label: t3('Mücadeleler', 'Challenges', 'Challenges') },
        { id: 'saved', label: t3('Kaydedilenler', 'Saved', 'Gespeichert') },
        { id: 'missions', label: t3('OPS Missions (+Kredi)', 'OPS Missions', 'OPS Missions') },
      ].map(function (t) {
        return '<button type="button" class="exp2-subtab' + (tab === t.id ? ' active' : '') + '" data-circle-tab="' + t.id + '">' + esc(t.label) + '</button>';
      }).join('') +
    '</div>';

    var demoNotice = cData.is_demo
      ? '<div class="exp2-demo-banner"><div><strong>' + esc(t3('Örnek Demo Topluluk Ortamı', 'Sample Demo Community', 'Demo-Community')) + '</strong> · <span style="font-size:12.5px">' + esc(t3('Demo modundaki paylaşımlar ve meydan okumalar örnek veridir; gerçek mağaza sahiplerinin verisiyle karışmaz.', 'Posts and challenges in demo mode are illustrative samples and stay isolated from live founders.', 'Beiträge im Demo-Modus sind isoliert.')) + '</span></div></div>'
      : '';

    if (tab === 'missions') {
      return '<div class="ops-circle2-shell">' +
        '<div>' +
        '<h1 class="exp2-h1">' + esc(t3('Birlikte büyüyelim & Görevlerle kredi kazan.', 'Grow together & earn credits.', 'Gemeinsam wachsen & Guthaben verdienen.')) + '</h1>' +
        '<p class="exp2-subtitle">' + esc(t3('Topluluk soruları, isteğe bağlı faydalı OPS Missions görevleri ve doğrulanmış analiz kredileri.', 'Founder Q&A, optional helpful OPS Missions & verified analysis credits.', 'Community-Q&A und optionale OPS Missions.')) + '</p></div>' +
        demoNotice + navHtml + '<div id="exp2-legacy-slot"></div>' +
      '</div>';
    }

    var composerHtml = '<div class="exp2-card exp2-stack-sm">' +
      '<div class="exp2-row"><strong>' + esc(t3('Kurucu Paylaşımı Oluştur', 'Share a Founder Playbook or Question', 'Beitrag teilen')) + '</strong><span class="exp2-pill info">' + esc(t3('Kişisel Veri Korunur', 'PII Protected', 'Datenschutz aktiv')) + '</span></div>' +
      '<input id="exp2-c-title" class="exp2-input" value="' + esc(draft.title || '') + '" placeholder="' + esc(t3('Kısa başlık (ör. İade oranını %2.4 düşürdüğümüz yöntem)', 'Headline (e.g. How we trimmed return rate by 2.4%)', 'Titel')) + '" />' +
      '<textarea id="exp2-c-body" class="exp2-input" rows="3" placeholder="' + esc(t3('Deneyimini veya sorunu paylaş… (Varsayılan olarak ciro/finansal tutarlar gizli kalır)', 'Share lessons learned or ask other Shopify founders…', 'Erfahrung oder Frage teilen…')) + '">' + esc(draft.body || '') + '</textarea>' +
      '<div class="exp2-grid-3">' +
        '<select id="exp2-c-sector" class="exp2-select">' + opts(sectors, draft.sector || prof.sector) + '</select>' +
        '<select id="exp2-c-tag" class="exp2-select">' + opts([['Ders', t3('Deneyim / Ders', 'Lesson Learned', 'Erfahrung')], ['Soru', t3('Topluluk Sorusu', 'Question', 'Frage')], ['İpucu', t3('ROAS & Marj İpucu', 'ROAS & Margin Tip', 'Tipp')]], draft.tag) + '</select>' +
        '<select id="exp2-c-challenge" class="exp2-select">' + opts([['', t3('Mücadeleye bağlama', 'No challenge', 'Keine Challenge')]].concat(challenges.filter(function (c) { return c.joined; }).map(function (c) { return [c.id, c.title]; })), draft.challenge_id || '') + '</select>' +
        '<input id="exp2-c-metric" class="exp2-input" maxlength="64" value="' + esc(draft.metric_badge || '') + '" placeholder="' + esc(t3('İsteğe bağlı sonuç (ör. marj +3 puan)', 'Optional result (e.g. margin +3 pts)', 'Optionales Ergebnis (z. B. Marge +3 Pp.)')) + '" />' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer"><input id="exp2-c-hide-fin" type="checkbox"' + ((draft.hide_financials === undefined ? prof.hide_financials !== false : draft.hide_financials) ? ' checked' : '') + ' /> ' + esc(t3('Finansal rakamları gizle', 'Hide financials (Recommended)', 'Finanzen verbergen')) + '</label>' +
      '</div>' +
      '<div><button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-c-publish-btn">' + esc(t3('OPS Circle’da Paylaş', 'Publish to OPS Circle', 'Veröffentlichen')) + '</button></div>' +
    '</div>';

    var postsHtml = STATE.circleFailed
      ? '<div class="exp2-card exp2-row"><span>' + esc(t3('Topluluk akışına şu anda ulaşılamıyor.', 'The community feed cannot be reached right now.', 'Der Community-Feed ist gerade nicht erreichbar.')) + '</span><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-c-retry">' + esc(t3('Tekrar dene', 'Try again', 'Erneut versuchen')) + '</button></div>'
      : !cb
      ? '<div class="exp2-card"><p style="margin:0;color:var(--ops-muted)">' + esc(t3('Paylaşımlar yükleniyor…', 'Loading posts…', 'Beiträge werden geladen…')) + '</p></div>'
      : posts.length
      ? posts.map(function (p) {
          var isFollowing = p.author_handle && following.indexOf(p.author_handle) >= 0;
          var initials = String(p.author_name || 'OP').slice(0, 2).toUpperCase();
          var comms = Array.isArray(p.comments) ? p.comments : [];
          return '<div class="ops-circle2-post" data-circle-post="' + esc(p.id) + '">' +
            '<div class="ops-circle2-head">' +
              '<div class="ops-circle2-author">' +
                '<div class="ops-circle2-avatar">' + esc(initials) + '</div>' +
                '<div style="min-width:0">' +
                  '<div style="font-weight:700;font-size:14px">' + esc(p.author_name || p.author_handle) + ' <span style="font-weight:400;color:var(--ops-muted);font-size:12px">' + esc(circleHandle(p.author_handle)) + '</span></div>' +
                  '<div style="font-size:11.5px;color:var(--ops-muted)">' + esc(p.sector_label || p.sector || 'E-Commerce') + ' · ' + esc(String(p.created_at || '').slice(0, 10)) + '</div>' +
                '</div>' +
              '</div>' +
              '<div style="display:flex;gap:6px;align-items:center">' +
                '<span class="exp2-pill info">' + esc(p.tag || 'Playbook') + '</span>' +
                (p.author_handle && !p.is_mine
                  ? '<button type="button" class="exp2-btn exp2-btn-sm ' + (isFollowing ? 'exp2-btn-primary' : '') + '" data-circle-follow="' + esc(p.author_handle) + '">' + esc(isFollowing ? t3('Takip Ediliyor', 'Following', 'Folge ich') : t3('Takip Et', 'Follow', 'Folgen')) + '</button>'
                  : '') +
              '</div>' +
            '</div>' +
            (p.title ? '<div style="font-weight:700;font-size:15.5px">' + esc(p.title) + '</div>' : '') +
            '<p style="margin:0;font-size:13.5px;line-height:1.55">' + esc(p.body) + '</p>' +
            (p.metric_badge ? '<div class="exp2-pill verified">' + esc(p.metric_badge) + '</div>' : '') +
            '<div class="ops-circle2-actions">' +
              '<button type="button" class="exp2-btn exp2-btn-sm ' + (p.liked_by_me ? 'exp2-btn-primary' : '') + '" data-circle-react="like" data-post-id="' + esc(p.id) + '">' + esc(t3('Beğen', 'Like', 'Gefällt mir')) + ' ' + esc(p.likes_count || 0) + '</button>' +
              '<button type="button" class="exp2-btn exp2-btn-sm ' + (p.saved_by_me ? 'exp2-btn-primary' : '') + '" data-circle-react="save" data-post-id="' + esc(p.id) + '">' + esc(t3('Kaydet', 'Save', 'Merken')) + ' ' + esc(p.saves_count || 0) + '</button>' +
              (p.is_mine
                ? '<button type="button" class="exp2-btn exp2-btn-sm" data-circle-delete="' + esc(p.id) + '">' + esc(STATE.circleConfirmDelete === p.id ? t3('Silmeyi onayla', 'Confirm delete', 'Löschen bestätigen') : t3('Sil', 'Delete', 'Löschen')) + '</button>'
                : '<button type="button" class="exp2-btn exp2-btn-sm" data-circle-report="' + esc(p.id) + '">' + esc(t3('Bildir', 'Report', 'Melden')) + '</button>' +
                  '<button type="button" class="exp2-btn exp2-btn-sm" data-circle-block="' + esc(p.author_handle) + '">' + esc(t3('Engelle', 'Block', 'Blockieren')) + '</button>') +
            '</div>' +
            (comms.length ? '<div class="exp2-stack-sm">' + comms.map(function (cm) {
              return '<div class="ops-circle2-comment"><b>' + esc(circleHandle(cm.author_handle)) + ':</b> ' + esc(cm.body) + '</div>';
            }).join('') + '</div>' : '') +
            '<div style="display:flex;gap:8px">' +
              '<input id="exp2-cc-' + esc(p.id) + '" class="exp2-input" placeholder="' + esc(t3('Yorum ekle…', 'Add a comment…', 'Kommentar…')) + '" />' +
              '<button type="button" class="exp2-btn exp2-btn-sm" data-circle-comment-send="' + esc(p.id) + '">' + esc(t3('Gönder', 'Reply', 'Senden')) + '</button>' +
            '</div>' +
          '</div>';
        }).join('')
      : '<div class="exp2-card"><p style="margin:0;color:var(--ops-muted)">' + esc(t3('Bu görünümde henüz paylaşım yok. İlk deneyimi sen paylaşabilir veya Demo modunda örnek topluluğu inceleyebilirsin.', 'No posts in this view yet. Share the first founder lesson above or try Demo mode.', 'Noch keine Beiträge.')) + '</p></div>';

    var sideHtml = '<div class="exp2-stack-sm">' +
      '<div class="exp2-card exp2-stack-sm">' +
        '<strong>' + esc(t3('Profilin & Gizlilik', 'Your Circle Profile', 'Dein Profil')) + '</strong>' +
        '<div style="font-size:12.5px;color:var(--ops-muted)">' + esc(circleHandle(prof.handle)) + '</div>' +
        '<input id="exp2-cp-name" class="exp2-input" maxlength="60" value="' + esc(prof.display_name || '') + '" aria-label="' + esc(t3('Görünen ad', 'Display name', 'Anzeigename')) + '" />' +
        '<select id="exp2-cp-sector" class="exp2-select" aria-label="' + esc(t3('Sektörün', 'Your sector', 'Deine Branche')) + '">' + opts(sectors, prof.sector) + '</select>' +
        '<textarea id="exp2-cp-bio" class="exp2-input" rows="2" maxlength="240" placeholder="' + esc(t3('Kısa tanıtım (isteğe bağlı)', 'Short bio (optional)', 'Kurzprofil (optional)')) + '">' + esc(prof.bio || '') + '</textarea>' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer"><input id="exp2-cp-hide" type="checkbox"' + (prof.hide_financials !== false ? ' checked' : '') + ' /> ' + esc(t3('Rakamlarımı varsayılan olarak gizle', 'Hide my figures by default', 'Meine Zahlen standardmäßig verbergen')) + '</label>' +
        '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-cp-save">' + esc(t3('Profili Kaydet', 'Save profile', 'Profil speichern')) + '</button>' +
        (blocked.length ? '<div style="font-size:12.5px;color:var(--ops-muted)">' + esc(t3('Engellediklerin', 'Blocked members', 'Blockierte Mitglieder')) + '</div>' + blocked.map(function (h) {
          return '<div class="exp2-row"><span>' + esc(circleHandle(h)) + '</span><button type="button" class="exp2-btn exp2-btn-sm" data-circle-unblock="' + esc(h) + '">' + esc(t3('Engeli kaldır', 'Unblock', 'Entsperren')) + '</button></div>';
        }).join('') : '') +
      '</div>' +
      (notes.length ? '<div class="exp2-card exp2-stack-sm"><strong>' + esc(t3('Bildirimler', 'Notifications', 'Mitteilungen')) + '</strong>' + notes.slice(0, 8).map(function (n) {
        return '<div style="font-size:12.5px">' + esc(n.text) + ' <span style="color:var(--ops-muted)">' + esc(String(n.at || '').slice(0, 10)) + '</span></div>';
      }).join('') + '</div>' : '') +
      '<div class="exp2-card exp2-stack-sm">' +
        '<strong>' + esc(t3('Sektöre göre süz', 'Filter by sector', 'Nach Branche filtern')) + '</strong>' +
        '<select id="exp2-c-sector-filter" class="exp2-select">' +
          '<option value="all">' + esc(t3('Tüm Sektörler', 'All Sectors', 'Alle Branchen')) + '</option>' +
          opts(sectors, STATE.circleSectorFilter) +
        '</select>' +
      '</div>' +
      '<div class="exp2-card exp2-stack-sm">' +
        '<strong>' + esc(t3('İsteğe Bağlı Haftalık Mücadeleler', 'Opt-in Weekly Challenges', 'Optionale Challenges')) + '</strong>' +
        challenges.map(function (ch) {
          var joined = !!ch.joined;
          return '<div class="ops-circle2-challenge">' +
            '<div style="font-weight:700;font-size:13.5px">' + esc(ch.title) + '</div>' +
            '<div style="font-size:12px;color:var(--ops-muted)">' + esc(ch.desc) + '</div>' +
            '<button type="button" class="exp2-btn exp2-btn-sm ' + (joined ? 'exp2-btn-primary' : '') + '" data-circle-join-ch="' + esc(ch.id) + '">' + esc(joined ? t3('Katıldın', 'Joined', 'Dabei') : t3('İsteğe Bağlı Katıl', 'Join Challenge', 'Teilnehmen')) + '</button>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>';

    return '<div class="ops-circle2-shell">' +
      '<div>' +
      '<h1 class="exp2-h1">' + esc(t3('Shopify kurucularıyla güvenli büyüme ağı.', 'Independent founder social space.', 'Unabhängiges Gründer-Netzwerk.')) + '</h1>' +
      '<p class="exp2-subtitle">' + esc(t3('Sektör bazlı deneyimler, takip ettiğin kurucular ve gizlilik korumalı haftalık gelişim mücadeleleri.', 'Follow founders by sector, share operational playbooks cleanly, and join optional privacy-first challenges.', 'Folgen Sie Gründern, teilen Sie Playbooks und wachsen Sie gemeinsam.')) + '</p></div>' +
      demoNotice + navHtml + composerHtml +
      '<div class="ops-circle2-grid"><div class="exp2-stack-sm">' + postsHtml + '</div>' + sideHtml + '</div>' +
    '</div>';
  }

  // ── UX-219 & UX-220: SETTINGS HUB ──
  function renderSettings(b) {
    var tabs = [
      { id: 'connections', label: t3('Mağaza Bağlantıları', 'Store Connections', 'Shop-Verbindungen') },
      { id: 'onboarding', label: t3('Kurulum Rehberi', 'Guided Onboarding', 'Einrichtung') },
      { id: 'billing', label: t3('Abonelik & Planlar', 'Subscription & Billing', 'Abonnement') },
      { id: 'preferences', label: t3('Tercihler & Kişiselleştirme', 'Preferences & Theme', 'Präferenzen & Design') },
      { id: 'privacy', label: t3('Veri & Gizlilik', 'Data & Privacy', 'Datenschutz') },
    ];
    var tabsHtml = '<div class="exp2-subtabs">' + tabs.map(function (tb) {
      return '<button type="button" class="exp2-subtab' + (STATE.settingTab === tb.id ? ' active' : '') + '" data-set-tab="' + tb.id + '">' + esc(tb.label) + '</button>';
    }).join('') + '</div>';

    var extra = '';
    if (STATE.settingTab === 'onboarding') {
      var ob = b.onboarding || { steps: [] };
      var obText = {
        connect_store: t3('Mağazanı bağla', 'Connect your store', 'Verbinde deinen Shop'),
        sync_data: t3('Siparişlerini ve ürünlerini eşitle', 'Sync your orders and products', 'Synchronisiere Bestellungen und Produkte'),
        complete_costs: t3('Ürün maliyetlerini gir', 'Enter your product costs', 'Trage deine Produktkosten ein'),
        define_goals: t3('Hedeflerini belirle', 'Set your goals', 'Lege deine Ziele fest'),
        first_insight: t3('İlk içgörünü incele', 'Review your first insight', 'Sieh dir deine erste Erkenntnis an'),
        accept_action: t3('Bir aksiyonu kabul et', 'Accept an action', 'Nimm eine Aktion an'),
      };
      extra = '<div class="exp2-card exp2-stack-sm">' +
        '<h3 style="margin:0;font-size:17px">' + esc(t3('6 Adımlı İlk Değer Kurulumu', '6-Step First-Value Onboarding', '6-Schritte-Einrichtung')) + '</h3>' +
        (ob.steps || []).map(function (s) {
          return '<div class="exp2-action-row" style="cursor:default">' +
            '<div><b>' + s.step + '.</b> ' + esc(obText[s.key] || s.key) + '</div>' +
            '<span class="exp2-pill ' + (s.done ? 'verified' : 'warning') + '">' + esc(s.done ? t3('Tamamlandı', 'Completed', 'Fertig') : t3('Bekliyor', 'Pending', 'Ausstehend')) + '</span>' +
          '</div>';
        }).join('') +
        '<div><button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-mark-onboard-done">' + esc(t3('Kurulum Tamamlandı İşaretle', 'Mark Onboarding Complete', 'Setup abschließen')) + '</button></div>' +
      '</div>';
    } else if (STATE.settingTab === 'preferences') {
      var hcOn = window.OPS_QUICK_NOTE && window.OPS_QUICK_NOTE.isHotCornerEnabled ? window.OPS_QUICK_NOTE.isHotCornerEnabled() : true;
      extra = '<div class="exp2-card exp2-stack-sm">' +
        '<h3 style="margin:0;font-size:17px">' + esc(t3('OPS Quick Note & Hızlı Köşe', 'OPS Quick Note & Hot Corner', 'OPS Quick Note & Aktive Ecke')) + '</h3>' +
        '<p style="margin:0;color:var(--ops-muted);font-size:13px">' + esc(t3('Ekranın sağ alt köşesine imlecinizi götürdüğünüzde hızlı not penceresi açılır. İsteğe bağlı olarak kapatabilirsiniz (Alt+N ve buton her zaman çalışır).', 'Hover or tap the bottom-right corner to open Quick Note from any screen. Toggle off anytime (Alt+N and button remain active).', 'Fahre in die untere rechte Ecke, um Quick Note zu öffnen.')) + '</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button type="button" class="exp2-btn exp2-btn-sm ' + (hcOn ? 'exp2-btn-primary' : '') + '" id="exp2-qn-hc-toggle">' + esc(hcOn ? t3('Hızlı Köşe: Açık (Kapatmak için tıkla)', 'Hot Corner: On (Click to disable)', 'Aktive Ecke: Ein') : t3('Hızlı Köşe: Kapalı (Açmak için tıkla)', 'Hot Corner: Off (Click to enable)', 'Aktive Ecke: Aus')) + '</button>' +
          '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-qn-open-btn">' + esc(t3('Hızlı Notu Şimdi Aç', 'Open Quick Note Now', 'Quick Note öffnen')) + '</button>' +
        '</div>' +
      '</div>';
    } else if (STATE.settingTab === 'privacy') {
      extra = '<div class="exp2-card exp2-stack-sm">' +
        '<h3 style="margin:0;font-size:17px">' + esc(t3('Veri Taşınabilirliği & Gizlilik', 'Data Portability & Privacy', 'Datenportabilität & Datenschutz')) + '</h3>' +
        '<p style="margin:0;color:var(--ops-muted);font-size:13px">' + esc(t3('Tüm hafıza, aksiyon ve zaman çizelgesi kayıtlarınız Supabase üzerinde kiracı-izole (RLS) tutulur ve tek tıkla JSON olarak indirilebilir.', 'All Business Memory, Actions, and Timeline records are tenant-isolated under RLS and can be exported anytime.', 'Alle Daten sind mandantenisoliert (RLS) und jederzeit exportierbar.')) + '</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-export-all-btn">' + esc(t3('Tüm OPS Verisini Dışa Aktar (JSON)', 'Export Full Workspace JSON', 'Alles exportieren (JSON)')) + '</button>' +
          '<a href="legal.html#privacy" class="exp2-btn exp2-btn-sm">' + esc(t3('Gizlilik Politikası', 'Privacy Policy', 'Datenschutz')) + '</a>' +
          '<a href="support.html" class="exp2-btn exp2-btn-sm">' + esc(t3('Destek', 'Support', 'Support')) + '</a>' +
        '</div>' +
      '</div>';
    }

    return pageHead('settings', 'reports', t3('Ayarlar', 'Settings', 'Einstellungen'), t3('Mağaza bağlantıların, planın, görünümün ve verilerin.', 'Your store connections, plan, appearance and data.', 'Shops, Tarif, Darstellung und Daten.')) +
      tabsHtml + extra + '<div id="exp2-legacy-slot"></div>';
  }

  // What the user has typed but not sent. A background refresh or a failed save must not wipe it.
  function captureTyped(root) {
    var out = { fields: [], focus: '', start: null, end: null, open: [] };
    root.querySelectorAll('details[open] > summary').forEach(function (el) {
      if (!el.closest('#exp2-legacy-slot')) out.open.push(el.parentNode.id || el.textContent);
    });
    root.querySelectorAll('input[id],textarea[id],select[id]').forEach(function (el) {
      if (/^exp2-(c|na)-/.test(el.id)) return; // these forms already keep their draft in STATE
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

  function renderMain(keepTyped) {
    ensureShellDOM();
    var root = document.getElementById('exp2-root');
    if (!root) return;
    var typed = keepTyped === true ? captureTyped(root) : null;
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
    else if (STATE.view === 'community') html = renderCommunity(b);

    var statusBanner = (STATE.lastError || STATE.toast)
      ? '<div class="exp2-card exp2-card-compact ' + (STATE.lastError ? 'exp2-pill critical' : 'exp2-card-soft-gold') + '" style="display:flex;align-items:center;justify-content:space-between;gap:12px">' +
          '<span>' + esc(STATE.lastError || STATE.toast) + '</span>' +
          '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-msg-close">×</button>' +
        '</div>'
      : '';

    root.innerHTML = statusBanner + notifDrawer + html;
    syncLegacyContainers();
    bindViewEvents();
    if (typed) restoreTyped(typed);
  }

  async function safeRun(fn, okMsg) {
    STATE.lastError = '';
    try {
      await fn();
      if (okMsg) STATE.toast = okMsg;
    } catch (err) {
      STATE.lastError = (err && err.message) ? err.message : t3('İşlem tamamlanamadı.', 'Action failed.', 'Aktion fehlgeschlagen.');
    }
    renderMain(true);
  }

  function downloadJson(filename, obj) {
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
      el.onclick = function () { STATE.selectedActionId = el.getAttribute('data-select-action'); renderMain(); };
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
        STATE.toast = t3('Yeni aksiyon kaydedildi.', 'Action created.', 'Aktion gespeichert.');
      } catch (_) {
        STATE.refreshFailedAfterSave = true;
        STATE.toast = t3('Kaydedildi; liste yenilenemedi.', 'Saved; list could not refresh.', 'Gespeichert; Liste konnte nicht aktualisiert werden.');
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
      }, t3('Hafıza mağaza verisinden güncellendi.', 'Memory synced from store context.', 'Memory aktualisiert.'));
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
        var mid = btn.getAttribute('data-mem-edit');
        var curV = btn.getAttribute('data-mem-val') || '';
        var nextV = window.prompt(t3('Hafıza kuralını düzenleyin:', 'Edit memory rule:', 'Regel bearbeiten:'), curV);
        if (!nextV || !nextV.trim()) return;
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/memory/' + encodeURIComponent(mid) + '/decision', {
            decision: 'edit',
            title: btn.getAttribute('data-mem-title') || '',
            value_text: nextV.trim(),
          });
          await refreshBundle();
        }, t3('Hafıza kuralı güncellendi.', 'Memory rule updated.', 'Regel aktualisiert.'));
      };
    });

    root.querySelectorAll('[data-ins-tab]').forEach(function (btn) {
      btn.onclick = function () {
        STATE.insightDomain = btn.getAttribute('data-ins-tab');
        updateCrumb();
        renderMain();
        if (!STATE.insightCache[STATE.insightDomain]) loadInsightDomain(STATE.insightDomain);
      };
    });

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
      var mem = (STATE.bundle && STATE.bundle.memory && STATE.bundle.memory[0]) || null;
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
    if (expAll) expAll.onclick = function () { downloadJson('ops-intelligence-workspace-export.json', STATE.bundle || {}); };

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
        }, nextAi ? t3('OPS Asistanı izni açıldı.', 'OPS AI opt-in enabled.', 'KI-Zugriff aktiviert.') : t3('Not gizlendi (AI kapalı).', 'Note set private.', 'Notiz privat.'));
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
        safeRun(async function () {
          await apiSend('POST', '/v2/coo/actions/' + encodeURIComponent(aid), { status: st });
          await refreshBundle();
        }, t3('Aksiyon adımı güncellendi.', 'Action step updated.', 'Schritt aktualisiert.'));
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

    // Circle 2.0 handlers
    root.querySelectorAll('[data-circle-tab]').forEach(function (ctab) {
      ctab.onclick = function () {
        STATE.circleTab = ctab.getAttribute('data-circle-tab') || 'feed';
        if (STATE.circleTab === 'missions') {
          renderMain();
          document.dispatchEvent(new CustomEvent('ops-community-open'));
        } else {
          loadCircleBundle();
          renderMain();
        }
      };
    });
    var cSecFilter = document.getElementById('exp2-c-sector-filter');
    if (cSecFilter) cSecFilter.onchange = function () {
      STATE.circleSectorFilter = cSecFilter.value || 'all';
      loadCircleBundle();
    };
    var cRetry = document.getElementById('exp2-c-retry');
    if (cRetry) cRetry.onclick = function () { STATE.circleFailed = false; STATE.circleBundle = null; renderMain(); };
    // Keep what the member is writing: a like or a follow re-renders this view.
    var cField = function (id) { return document.getElementById(id) || {}; };
    ['title', 'body', 'sector', 'tag', 'challenge', 'metric', 'hide-fin'].forEach(function (k) {
      var el = document.getElementById('exp2-c-' + k);
      if (el) el.oninput = el.onchange = function () {
        STATE.circleDraft = {
          title: cField('exp2-c-title').value, body: cField('exp2-c-body').value, sector: cField('exp2-c-sector').value, tag: cField('exp2-c-tag').value,
          challenge_id: cField('exp2-c-challenge').value, metric_badge: cField('exp2-c-metric').value, hide_financials: cField('exp2-c-hide-fin').checked,
        };
      };
    });
    var cpSave = document.getElementById('exp2-cp-save');
    if (cpSave) cpSave.onclick = function () {
      var body = { display_name: cField('exp2-cp-name').value, sector: cField('exp2-cp-sector').value, bio: cField('exp2-cp-bio').value, hide_financials: cField('exp2-cp-hide').checked };
      safeRun(async function () {
        await apiSend('POST', '/v2/circle/profile', body);
        await loadCircleBundle();
      }, t3('Profilin kaydedildi.', 'Profile saved.', 'Profil gespeichert.'));
    };
    [['data-circle-block', true], ['data-circle-unblock', false]].forEach(function (pair) {
      root.querySelectorAll('[' + pair[0] + ']').forEach(function (btn) {
        btn.onclick = function () {
          safeRun(async function () {
            await apiSend('POST', '/cobuild/block', { author_handle: btn.getAttribute(pair[0]), block: pair[1] });
            await loadCircleBundle();
          }, pair[1] ? t3('Bu üyenin paylaşımlarını artık görmeyeceksin.', 'You will no longer see posts from this member.', 'Beiträge dieses Mitglieds werden ausgeblendet.') : t3('Engel kaldırıldı.', 'Member unblocked.', 'Mitglied entsperrt.'));
        };
      });
    });
    root.querySelectorAll('[data-circle-report]').forEach(function (btn) {
      btn.onclick = function () {
        safeRun(async function () {
          await apiSend('POST', '/v2/circle/posts/' + encodeURIComponent(btn.getAttribute('data-circle-report')) + '/report', {});
        }, t3('Bildirimin moderasyona iletildi.', 'Your report was sent to moderation.', 'Deine Meldung wurde an die Moderation gesendet.'));
      };
    });
    root.querySelectorAll('[data-circle-delete]').forEach(function (btn) {
      btn.onclick = function () {
        var pid = btn.getAttribute('data-circle-delete');
        if (STATE.circleConfirmDelete !== pid) { STATE.circleConfirmDelete = pid; renderMain(); return; }
        STATE.circleConfirmDelete = null;
        safeRun(async function () {
          await apiSend('DELETE', '/v2/circle/posts/' + encodeURIComponent(pid));
          await loadCircleBundle();
        }, t3('Paylaşımın silindi.', 'Your post was deleted.', 'Dein Beitrag wurde gelöscht.'));
      };
    });
    var cPubBtn = document.getElementById('exp2-c-publish-btn');
    if (cPubBtn) cPubBtn.onclick = function () {
      var title = ((document.getElementById('exp2-c-title') || {}).value || '').trim();
      var body = ((document.getElementById('exp2-c-body') || {}).value || '').trim();
      var sector = (document.getElementById('exp2-c-sector') || {}).value || 'Genel E-Ticaret';
      var tag = (document.getElementById('exp2-c-tag') || {}).value || 'Ders';
      var hideFinEl = document.getElementById('exp2-c-hide-fin');
      var hideFin = hideFinEl ? hideFinEl.checked : true;
      if (!body || body.length < 4) {
        STATE.lastError = t3('Paylaşmak için kısa bir metin yazın.', 'Write a short lesson or question before publishing.', 'Bitte Text eingeben.');
        renderMain();
        return;
      }
      safeRun(async function () {
        await apiSend('POST', '/v2/circle/posts', { title: title, body: body, sector: sector, tag: tag, hide_financials: hideFin, challenge_id: cField('exp2-c-challenge').value || '', metric_badge: cField('exp2-c-metric').value || '' });
        STATE.circleDraft = null;
        await loadCircleBundle();
      }, t3('OPS Circle’da paylaşıldı.', 'Published to OPS Circle.', 'Veröffentlicht.'));
    };
    root.querySelectorAll('[data-circle-follow]').forEach(function (fbtn) {
      fbtn.onclick = function () {
        var h = fbtn.getAttribute('data-circle-follow');
        safeRun(async function () {
          await apiSend('POST', '/v2/circle/profile', { toggle_follow: h });
          await loadCircleBundle();
        });
      };
    });
    root.querySelectorAll('[data-circle-react]').forEach(function (rbtn) {
      rbtn.onclick = function () {
        var act = rbtn.getAttribute('data-circle-react');
        var pid = rbtn.getAttribute('data-post-id');
        safeRun(async function () {
          await apiSend('POST', '/v2/circle/posts/' + encodeURIComponent(pid) + '/react', { action: act });
          await loadCircleBundle();
        });
      };
    });
    root.querySelectorAll('[data-circle-comment-send]').forEach(function (cbtn) {
      cbtn.onclick = function () {
        var pid = cbtn.getAttribute('data-circle-comment-send');
        var inp = document.getElementById('exp2-cc-' + pid);
        var txt = (inp && inp.value || '').trim();
        if (!txt) return;
        safeRun(async function () {
          await apiSend('POST', '/v2/circle/posts/' + encodeURIComponent(pid) + '/comment', { body: txt });
          inp.value = '';
          await loadCircleBundle();
        });
      };
    });
    root.querySelectorAll('[data-circle-join-ch]').forEach(function (jbtn) {
      jbtn.onclick = function () {
        var cid = jbtn.getAttribute('data-circle-join-ch');
        safeRun(async function () {
          await apiSend('POST', '/v2/circle/profile', { toggle_challenge_id: cid });
          await loadCircleBundle();
        }, t3('Mücadele tercihiniz güncellendi.', 'Challenge preference updated.', 'Challenge-Status aktualisiert.'));
      };
    });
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

  function watchReading() {
    var last = window.scrollY, tick = false;
    window.addEventListener('scroll', function () {
      if (tick) return;
      tick = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        if (Math.abs(y - last) > 10) { document.body.classList.toggle('od-reading', y > last && y > 160); last = y; }
        tick = false;
      });
    }, { passive: true });
  }

  function boot() {
    applyTheme();
    watchReading();
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (!localStorage.getItem('ops-theme')) applyTheme('system'); }); } catch (_) {}
    ensureShellDOM();
    hookLegacyRouter();
    renderMain();
    refreshBundle();

    function onLangChange(ev) {
      if (ev && ev.detail && ev.detail.language) _explicitLang = String(ev.detail.language).toLowerCase();
      else _explicitLang = null;
      if (token() && _explicitLang) {
        apiSend('POST', '/exp2/preferences', { preferred_language: _explicitLang }).catch(function () {});
      }
      STATE.insightCache = {};
      renderSidebar();
      syncHeaderUtilities();
      updateCrumb();
      renderMain();
      refreshBundle();
    }
    document.addEventListener('ops-language-change', onLangChange);
    window.addEventListener('ops-language-change', onLangChange);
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
      if (document.visibilityState === 'hidden') return;
      if (!token() || document.documentElement.classList.contains('ops-auth-locked')) return;
      lastSyncAt = now;
      refreshBundle(false, true);
      if (STATE.view === 'community' && STATE.circleTab !== 'missions') loadCircleBundle();
    }
    window.addEventListener('focus', maybeSyncWorkspace);
    window.addEventListener('online', maybeSyncWorkspace);
    document.addEventListener('visibilitychange', maybeSyncWorkspace);
    // Two devices open side by side never lose focus, so a visible page also looks by itself.
    setInterval(maybeSyncWorkspace, 60000);
    // Re-sync workspace immediately whenever auth token/user changes (e.g. Demo enter/exit/reset or account switch)
    function onAuthChanged(ev) {
      var u = ev && ev.detail && ev.detail.user;
      if (u && u.email) window.OPS_AUTH_EMAIL = u.email;
      // Never show one account's figures to the next one while (or if) its own data is still loading.
      bundleSeq++;
      STATE.bundle = null;
      STATE.activeConvId = null;
      STATE.selectedActionId = null;
      STATE.lastError = '';
      STATE.toast = '';
      STATE.insightCache = {};
      STATE.circleBundle = null;
      STATE.circleFailed = false;
      STATE.circleDraft = null;
      if (token()) {
        refreshBundle();
        if (STATE.view === 'community' && STATE.circleTab !== 'missions') loadCircleBundle();
      } else {
        renderMain();
      }
    }
    document.addEventListener('ops-auth-changed', onAuthChanged);
    window.addEventListener('ops-auth-changed', onAuthChanged);
    // Observe unlock of auth gate to fetch real merchant data immediately after login
    var obs = new MutationObserver(function () {
      if (!document.documentElement.classList.contains('ops-auth-locked') && token()) {
        refreshBundle();
      }
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
