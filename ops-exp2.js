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
    var r;
    try {
      r = await fetch(API + path, { headers: apiHeaders() });
    } catch (_) {
      // A dropped connection is common on phones; reading again is safe, so try once more before saying it failed.
      await new Promise(function (res) { setTimeout(res, 600); });
      r = await fetch(API + path, { headers: apiHeaders() });
    }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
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
      stage3d: { title: t3('3D İşletme Sahnesi', '3D Business Stage', '3D-Geschäftsbühne'), desc: t3('Apartman katları, büyüme merdiveni ve 3D ROAS kuleleri.', 'Interactive 3D profit floors, ladder & ROAS towers.', 'Interaktive 3D-Gewinnebenen & ROAS-Türme.'), nav: { view: 'insights', insightDomain: 'stage3d' } },
      financial: { title: t3('Finansal Zekâ', 'Financial Intelligence', 'Finanzintelligenz'), desc: t3('Gerçek katkı marjı, gider dağılımı ve net kâr defteri.', 'True contribution margin, ledger & net profit flow.', 'Deckungsbeitrag, Buchungen & Nettogewinn.'), nav: { view: 'insights', insightDomain: 'financial' } },
      product: { title: t3('Ürün Kârlılığı', 'Product Profitability', 'Produktrentabilität'), desc: t3('Hangi SKU’nun kazandırdığını ve ABC önceliğini görün.', 'SKU-level COGS, margins & ABC revenue priorities.', 'SKU-Kosten, Margen & ABC-Prioritäten.'), nav: { view: 'insights', insightDomain: 'product' } },
      inventory: { title: t3('Stok Zekâsı', 'Inventory Intelligence', 'Bestandsintelligenz'), desc: t3('Akıllı yeniden stok, güvenlik stoğu ve EOQ hedefleri.', 'Safety stock, reorder points & EOQ math.', 'Sicherheitsbestand, Meldebestand & EOQ.'), nav: { view: 'insights', insightDomain: 'inventory' } },
      customer: { title: t3('Müşteri Ağı', 'Customer Network', 'Kundennetzwerk'), desc: t3('Sadık/VIP segmentler ve tekrar satın alma kohortları.', 'Customer segments, loyalty clusters & repeat rate.', 'Kundensegmente & Wiederkaufrate.'), nav: { view: 'insights', insightDomain: 'customer' } },
      marketing: { title: t3('Reklam & ROAS Kuleleri', 'Ads & ROAS Towers', 'Werbung & ROAS-Türme'), desc: t3('Kanal bazlı harcama, CPC ve canlı 3D ROAS karşılaştırması.', 'Channel spend, CPC & interactive ROAS towers.', 'Kanalausgaben, CPC & ROAS-Türme.'), nav: { view: 'insights', insightDomain: 'marketing' } },
      tax: { title: t3('Banka Tipi Vergi Kasası', 'Bank-Grade Tax Vault', 'Steuer-Tresor'), desc: t3('Tahmini vergi rezervi, kalan açık ve ödeme takvimi.', 'Liquid reserve fill chamber, gap & tax calendar.', 'Liquide Steuerrücklage, Lücke & Fälligkeiten.'), nav: { view: 'insights', insightDomain: 'tax' } },
      simulator: { title: t3('What-if Simülatör', 'What-if Simulator', 'What-if-Simulator'), desc: t3('İndirim ve fiyat değişiminin başabaş etkisini ölçün.', 'Model discount margins & break-even unit targets.', 'Rabattmargen & Break-even simulieren.'), nav: { view: 'insights', insightDomain: 'simulator' } },
      forecasting: { title: t3('Satış Görünümü', 'Sales Forecasting', 'Umsatzprognose'), desc: t3('WAPE/MAE doğrulamalı 30 günlük talep tahmini.', '30-day demand outlook with error telemetry.', '30-Tage-Prognose mit WAPE/MAE-Metriken.'), nav: { view: 'insights', insightDomain: 'forecasting' } },
      market: { title: t3('Pazar & Rekabet', 'Market Intelligence', 'Markt & Wettbewerb'), desc: t3('Sektör kıyaslamaları, fiyat konumlandırması ve fırsatlar.', 'Sector benchmarks, pricing position & market signals.', 'Branchenbenchmarks & Marktchancen.'), nav: { view: 'insights', insightDomain: 'market' } },
      reports: { title: t3('Raporlar & Dışa Aktarım', 'Reports & Exports', 'Berichte & Export'), desc: t3('Tek tıkla yönetici PDF, Excel ve JSON veri paketi.', 'Executive PDF, Excel & structured JSON exports.', 'PDF-, Excel- & JSON-Exporte.'), nav: { view: 'insights', insightDomain: 'reports' } },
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

  function iconSvg(name) {
    var paths = {
      community: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/><circle cx="9" cy="7" r="4"/>',
      overview: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z"/>',
      ask: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>',
      actions: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 10l2.5 2.5L16 7.5"/>',
      insights: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20v-4"/>',
      progress: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
      memory: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.66 3.58 3 8 3s8-1.34 8-3V6"/><path d="M4 12v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/>',
      journal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><circle cx="12" cy="15" r="1.5"/>',
      settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (paths[name] || '') + '</svg>';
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
      mbtn.setAttribute('aria-label', 'Menu');
      mbtn.innerHTML = '&#9776;';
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
      var dotCls = isDemo ? 'exp2-dot' : (connected ? (reauth ? 'exp2-dot warn' : 'exp2-dot') : 'exp2-dot off');
      var lbl = isDemo
        ? t3('Örnek Demo • 12 Ay', 'Demo Sample • 12 Mo', 'Demo-Daten • 12 Mon.')
        : connected
          ? (reauth ? t3('Shopify • Yenileme Gerekli', 'Shopify • Reauth Required', 'Shopify • Neu autorisieren') : t3('Shopify • Canlı', 'Shopify • Live', 'Shopify • Live'))
          : t3('Mağaza Bağlı Değil', 'No Live Store', 'Kein Live-Shop');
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
      nb.textContent = '🔔';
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
      tb.textContent = curT === 'dark' ? '☀' : '☾';
      tb.setAttribute('aria-label', t3('Temayı değiştir (Açık / Koyu)', 'Toggle theme (Light / Dark)', 'Design wechseln (Hell / Dunkel)'));
      tb.onclick = function () {
        var now = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(now, true);
        tb.textContent = now === 'dark' ? '☀' : '☾';
      };
      topRight.appendChild(tb);
    }
  }

  function renderSidebar() {
    var aside = document.querySelector('aside');
    if (!aside) return;
    var b = STATE.bundle || {};
    var openActions = (b.actions || []).filter(function (a) {
      return a.status !== 'Completed' && a.status !== 'Verified' && a.status !== 'Dismissed';
    }).length;

    var items = [
      { id: 'overview', icon: 'overview', label: t3('Genel Bakış', 'Overview', 'Übersicht') },
      { id: 'ask', icon: 'ask', label: t3('OPS’a Sor', 'Ask OPS', 'OPS fragen') },
      { id: 'actions', icon: 'actions', label: t3('Aksiyon Merkezi', 'Action Center', 'Aktionszentrum'), badge: openActions || null },
      { id: 'stage3d_nav', navDest: 'insights', navOpts: { insightDomain: 'stage3d' }, icon: 'insights', label: t3('3D İşletme Sahnesi', '3D Business Stage', '3D-Bühne') },
      { id: 'insights', icon: 'insights', label: t3('İçgörüler & Analizler', 'Insights Hub', 'Erkenntnisse') },
      { id: 'progress', icon: 'progress', label: t3('Gelişimim', 'My Progress', 'Mein Fortschritt') },
      { id: 'memory', icon: 'memory', label: t3('İşletme Hafızası', 'Business Memory', 'Business Memory') },
      { id: 'journal', icon: 'journal', label: t3('İşletme Günlüğü', 'Business Journal', 'Business Journal') },
      { id: 'community', icon: 'community', label: t3('OPS Circle', 'OPS Circle', 'OPS Circle') },
      { id: 'divider' },
      { id: 'settings', icon: 'settings', label: t3('Ayarlar & Mağaza', 'Settings', 'Einstellungen') },
    ];
    var pins = getPins().filter(function (pid) { return pid !== 'stage3d'; });

    aside.innerHTML =
      '<div class="exp2-brand-head">' +
        '<div class="exp2-brand-mark">OPS<span>.</span></div>' +
        '<div class="exp2-brand-sub">LIVING INTELLIGENCE</div>' +
      '</div>' +
      '<nav class="exp2-nav" aria-label="Primary Navigation">' +
        items.map(function (it) {
          if (it.id === 'divider') {
            var pinHtml = pins.length
              ? '<div class="exp2-pin-section-label">' + esc(t3('SABİTLENENLER', 'PINNED', 'ANGEHEFTET')) + '</div>' +
                pins.map(function (pid) {
                  var meta = getModuleMeta(pid);
                  var isPinAct = STATE.view === 'insights' && STATE.insightDomain === pid;
                  return '<button type="button" class="exp2-nav-btn' + (isPinAct ? ' active' : '') + '" data-exp2-pin-nav="' + esc(pid) + '">' +
                    '<span style="color:var(--ops-gold);font-size:12px">◆</span>' +
                    '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(meta.title) + '</span>' +
                  '</button>';
                }).join('')
              : '';
            return pinHtml + '<div class="exp2-nav-divider"></div>';
          }
          var isAct = it.id === 'stage3d_nav'
            ? (STATE.view === 'insights' && STATE.insightDomain === 'stage3d')
            : (STATE.view === it.id && !(STATE.view === 'insights' && STATE.insightDomain === 'stage3d')) || (STATE.view === 'brief' && it.id === 'overview');
          var navAttrs = it.navDest
            ? ('data-exp2-pin-nav="stage3d"')
            : ('data-exp2-nav="' + it.id + '"');
          return '<button type="button" class="exp2-nav-btn' + (isAct ? ' active' : '') + '" ' + navAttrs + '>' +
            iconSvg(it.icon) +
            '<span>' + esc(it.label) + '</span>' +
            (it.badge ? '<span class="exp2-nav-badge">' + esc(it.badge) + '</span>' : '') +
          '</button>';
        }).join('') +
      '</nav>' +
      '<div class="exp2-side-footer">' +
        'Understand.<br>Act.<br>Grow.' +
        '<div class="exp2-side-legal">' +
          '<a href="legal.html#privacy">' + esc(t3('Gizlilik', 'Privacy', 'Datenschutz')) + '</a>' +
          '<a href="legal.html#terms">' + esc(t3('Koşullar', 'Terms', 'AGB')) + '</a>' +
          '<a href="index.html">← ' + esc(t3('Site', 'Home', 'Start')) + '</a>' +
        '</div>' +
      '</div>';

    aside.querySelectorAll('[data-exp2-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.body.classList.remove('exp2-drawer-open');
        navigate(btn.getAttribute('data-exp2-nav'));
      });
    });
    aside.querySelectorAll('[data-exp2-pin-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.body.classList.remove('exp2-drawer-open');
        var dom = btn.getAttribute('data-exp2-pin-nav');
        if (dom === 'marketing' || dom === 'ads') navigate('insights', { insightDomain: 'marketing' });
        else navigate('insights', { insightDomain: dom });
      });
    });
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
      brief: t3('Günlük Brifing (Daily Brief)', 'Daily Brief', 'Tägliches Briefing'),
      ask: t3('OPS’a Sor (Ask OPS)', 'Ask OPS', 'OPS fragen'),
      actions: t3('Aksiyon Merkezi', 'Action Center', 'Aktionszentrum'),
      insights: t3('İçgörüler', 'Insights', 'Erkenntnisse') + ' / ' + esc(STATE.insightDomain),
      progress: t3('Gelişimim', 'My Progress', 'Mein Fortschritt'),
      memory: t3('İşletme Hafızası', 'Business Memory', 'Business Memory'),
      journal: t3('İşletme Günlüğü', 'Business Journal', 'Business Journal'),
      community: t3('OPS Circle', 'OPS Circle', 'OPS Circle'),
      settings: t3('Ayarlar', 'Settings', 'Einstellungen') + ' / ' + esc(STATE.settingTab),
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
  var serverTheme = null;       // the account's theme as last received
  var themeChosenHere = false;  // a theme was picked on this page
  async function refreshBundle(throwOnError, background) {
    if (!token()) return;
    // Refreshes can overlap (save, tab focus, language change). Only the newest answer may be shown,
    // otherwise a slow older one brings back the state from before the last save.
    var seq = ++bundleSeq;
    STATE.loading = true;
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

  // Minimal clean sparkline SVG
  function sparkSvg(color) {
    return '<svg width="74" height="24" viewBox="0 0 74 24" aria-hidden="true">' +
      '<polyline fill="none" stroke="' + (color || '#C9963A') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="2,18 14,15 26,16 38,11 50,12 62,7 72,5"/>' +
      '</svg>';
  }

  function sourceBadge(src) {
    var labels = {
      live: ['Canlı', 'Live', 'Live'],
      demo: ['Örnek Demo', 'Demo Sample', 'Demo-Daten'],
      sample: ['Örnek Demo', 'Demo Sample', 'Demo-Daten'],
      manual: ['Manuel Defter', 'Manual Ledger', 'Manuell'],
      estimated: ['Tahmini', 'Estimated', 'Geschätzt'],
      verified: ['Doğrulanmış', 'Verified', 'Verifiziert'],
      unavailable: ['Veri Yok', 'No Data', 'Keine Daten'],
    };
    var row = labels[src] || labels.unavailable;
    var text = row[lang() === 'en' ? 1 : (lang() === 'de' ? 2 : 0)];
    return '<span class="exp2-pill ' + esc(src || 'unavailable') + '">' + esc(text) + '</span>';
  }

  // ── UX-201: OVERVIEW ──
  function renderOverview(b) {
    var name = (b.user && b.user.name) || t3('Kurucu', 'Founder', 'Gründer');
    var k = b.kpis || {};
    var isDemo = Boolean(b.is_demo || k.source === 'demo');
    var ob = b.onboarding || { completed_count: 0, total_steps: 6, all_done: false, steps: [] };
    var brief = b.daily_brief || { items: [] };
    var actions = (b.actions || []).filter(function (a) { return a.status !== 'Dismissed'; }).slice(0, 3);
    var mom = b.momentum || {};
    var pct = mom.progress_pct;

    var quickPrompts = [
      t3('Kârım neden değişti?', 'Why did my profit change?', 'Warum hat sich mein Gewinn verändert?'),
      t3('Hangi ürünleri yeniden stoklamalıyım?', 'Which products to reorder?', 'Welche Produkte nachbestellen?'),
      t3('%20 indirim yapabilir miyim?', 'Can I run a 20% discount?', 'Kann ich 20% Rabatt geben?'),
    ];

    var demoBannerHtml = isDemo
      ? '<div class="exp2-demo-banner">' +
          '<div style="min-width:0">' +
            '<div class="exp2-eyebrow" style="margin-bottom:2px">' + esc(t3('ÖRNEK DEMO ÇALIŞMA ALANI · 12 AYLIK SENTETİK VERİ', 'LIVE DEMO WORKSPACE · 12-MONTH SYNTHETIC STORE', 'LIVE-DEMO · 12 MONATE SYNTHETISCHE DATEN')) + '</div>' +
            '<div style="font-size:13px;font-weight:600">' + esc(t3('Mağaza: Aurellia Nordic Atelier (Örnek). Tüm filtreler, analizler ve AI önerileri interaktif çalışır; gerçek veriye dokunmaz.', 'Store: Aurellia Nordic Atelier (Sample). All math engines, filters, and OPS AI are live without affecting real accounts.', 'Beispiel-Shop: Aurellia Nordic Atelier. Alle Analysen sind interaktiv und isoliert.')) + '</div>' +
          '</div>' +
          '<div class="exp2-demo-actions">' +
            '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-demo-hq-btn">' + esc(t3('HQ Demo Önizlemesi', 'HQ Demo Preview', 'HQ-Demo-Vorschau')) + '</button>' +
            '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-demo-reset-btn">' + esc(t3('Demoyu Sıfırla', 'Reset Demo', 'Demo zurücksetzen')) + '</button>' +
            '<button type="button" class="exp2-btn exp2-btn-dark exp2-btn-sm" id="exp2-demo-exit-btn">' + esc(t3('Gerçek Çalışma Alanına Dön', 'Exit Demo Mode', 'Zurück zum echten Konto')) + '</button>' +
          '</div>' +
        '</div>' +
        (STATE.hqPreviewOpen && STATE.hqPreviewData
          ? '<div class="exp2-card exp2-card-compact exp2-stack-sm">' +
              '<div class="exp2-row"><strong>' + esc(t3('OPS HQ Demo Önizlemesi (Sentetik Veri — Gerçek Müşteri Verisi Yok)', 'OPS HQ Demo Preview (Synthetic Data — Zero Live Customer Records)', 'OPS HQ Demo-Vorschau (Synthetisch)')) + '</strong><button type="button" class="exp2-btn exp2-btn-sm" id="exp2-demo-hq-close">×</button></div>' +
              '<div class="exp2-grid-4">' +
                '<div><div class="exp2-eyebrow">HQ Modules</div><strong>' + esc(((STATE.hqPreviewData.ops_hq || {}).modules || []).length) + '</strong></div>' +
                '<div><div class="exp2-eyebrow">Tracked Tasks</div><strong>' + esc(((STATE.hqPreviewData.ops_hq || {}).tasks || []).length) + '</strong></div>' +
                '<div><div class="exp2-eyebrow">Open QA Defects</div><strong>' + esc((((STATE.hqPreviewData.ops_hq || {}).qa_summary || {}).open_defects) || 0) + '</strong></div>' +
                '<div><div class="exp2-eyebrow">Demo Isolation</div><strong>' + esc(t3('Aktif (Korumalı)', 'Isolated (Safe)', 'Isoliert')) + '</strong></div>' +
              '</div>' +
            '</div>'
          : '')
      : '';

    var onboardHtml = (!ob.all_done)
      ? '<div class="exp2-card exp2-card-compact exp2-card-soft-gold">' +
          '<div class="exp2-row">' +
            '<div>' +
              '<div class="exp2-eyebrow">ONBOARDING · ' + esc(ob.completed_count) + '/' + esc(ob.total_steps) + '</div>' +
              '<strong style="font-size:14px">' + esc(t3('İlk doğrulanmış OPS içgörünüz için kurulumu tamamlayın', 'Complete guided setup to unlock verified insights', 'Schließen Sie das Setup für verifizierte Erkenntnisse ab')) + '</strong>' +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              (!isDemo && !b.connected ? '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-enter-demo-btn">' + esc(t3('12 Aylık Canlı Demoyu Dene →', 'Try 12-Month Live Demo →', '12-Monate-Demo testen →')) + '</button>' : '') +
              '<button type="button" class="exp2-btn exp2-btn-dark exp2-btn-sm" data-nav="onboarding">' + esc(t3('Kuruluma Git →', 'Continue Setup →', 'Zum Setup →')) + '</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      : (!isDemo && !b.connected
        ? '<div class="exp2-demo-banner">' +
            '<div><strong>' + esc(t3('Mağaza bağlamadan tam deneyimi test edin', 'Explore full analytics before connecting Shopify', 'Alle Analysen ohne Shop-Verbindung testen')) + '</strong></div>' +
            '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-enter-demo-btn">' + esc(t3('12 Aylık Canlı Demoyu Başlat →', 'Launch 12-Month Live Demo →', '12-Monate-Demo starten →')) + '</button>' +
          '</div>'
        : '');

    var ringDeg = pct !== null && pct !== undefined ? Math.min(100, Math.max(0, Number(pct))) : 0;
    var ringText = (pct !== null && pct !== undefined) ? ('%' + pct) : t3('Hedef yok', 'No goals', 'Keine Ziele');

    var pins = getPins();
    var flowSteps = [
      { n: '1', label: t3('Veri Al', 'Sync Data', 'Daten'), val: isDemo ? t3('12 Aylık Demo', '12-Mo Demo', '12M-Demo') : (b.connected ? t3('Canlı Akış', 'Live Sync', 'Live') : t3('Manuel', 'Manual', 'Manuell')), state: (b.connected || isDemo) ? 'done' : 'active' },
      { n: '2', label: t3('Analiz Et', 'Analyze', 'Analysieren'), val: t3('Net Kâr & Stok', 'Profit & Stock', 'Gewinn & Bestand'), state: 'done' },
      { n: '3', label: t3('Açıkla', 'Explain', 'Erklären'), val: (brief.items && brief.items.length) ? (brief.items.length + ' ' + t3('bulgu', 'findings', 'Befunde')) : t3('Hazır', 'Ready', 'Bereit'), state: 'done' },
      { n: '4', label: t3('Öneri Üret', 'Recommend', 'Empfehlen'), val: actions.length + ' ' + t3('öncelik', 'priorities', 'Prioritäten'), state: actions.length ? 'active' : 'done' },
      { n: '5', label: t3('Aksiyon Al', 'Act', 'Handeln'), val: t3('Tek Tıkla Başlat', '1-Click Queue', '1-Klick-Start'), state: 'active' },
      { n: '6', label: t3('Sonucu İzle', 'Track Impact', 'Messen'), val: (mom.verified_count || 0) + ' ' + t3('doğrulandı', 'verified', 'verifiziert'), state: (mom.verified_count || 0) > 0 ? 'done' : '' },
    ];

    var revDeltaText = k.period_comparison_available && k.revenue_delta_pct !== null && k.revenue_delta_pct !== undefined
      ? ((k.revenue_delta_pct >= 0 ? '↗ +%' : '↘ %') + k.revenue_delta_pct + ' ' + t3('önceki döneme göre', 'vs prior period', 'vs. Vorperiode'))
      : t3('Dönem karşılaştırması veri birikince açılır', 'Prior-period delta unlocks with history', 'Vorperiodenvergleich folgt mit Verlauf');
    var profDeltaText = k.period_comparison_available && k.profit_delta_pct !== null && k.profit_delta_pct !== undefined
      ? ((k.profit_delta_pct >= 0 ? '↗ +%' : '↘ %') + k.profit_delta_pct + ' ' + t3('önceki döneme göre', 'vs prior period', 'vs. Vorperiode'))
      : t3('Bilinen COGS ve giderler düşüldü', 'After known COGS & expenses', 'Nach bekannten COGS & Kosten');
    var marDeltaText = k.period_comparison_available && k.margin_delta_pp !== null && k.margin_delta_pp !== undefined
      ? ((k.margin_delta_pp >= 0 ? '↗ +' : '↘ ') + k.margin_delta_pp + ' pp ' + t3('marj farkı', 'margin delta', 'Margenänderung'))
      : t3('Eksik değerler sıfır sayılmaz', 'Missing inputs never treated as zero', 'Fehlende Werte nie als Null gewertet');

    return demoBannerHtml + onboardHtml +
      '<div class="exp2-row">' +
        '<div>' +
          '<h1 class="exp2-h1">Understand. Act. Grow.</h1>' +
          '<p class="exp2-subtitle">' + esc(t3('İşletmeni ileri taşıyan canlı yapay zekâ operasyon ortamı.', 'Your living AI Chief Operating Officer workspace.', 'Ihr lebendiger KI-COO-Arbeitsbereich.')) + '</p>' +
        '</div>' +
        '<span class="exp2-living-badge"><i></i> OPS Living Interface</span>' +
      '</div>' +

      // Automated 6-Step Operations Loop
      '<div class="exp2-auto-loop" aria-label="Automated OPS Loop">' +
        flowSteps.map(function (st) {
          return '<div class="exp2-loop-step ' + esc(st.state) + '">' +
            '<div style="font-weight:700;color:var(--ops-ink)">' + esc(st.n) + '. ' + esc(st.label) + '</div>' +
            '<div style="color:var(--ops-muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(st.val) + '</div>' +
          '</div>';
        }).join('') +
      '</div>' +

      // Hero Daily Brief + Ask OPS (Reference A)
      '<div class="exp2-hero-card">' +
        '<div>' +
          '<div class="exp2-eyebrow">YOUR DAILY BRIEF</div>' +
          '<h2 style="font-family:var(--ops-font-serif);font-size:28px;font-weight:400;margin:4px 0 8px">' + esc(t3('Günaydın, ', 'Good morning, ', 'Guten Morgen, ')) + esc(name) + '.</h2>' +
          '<p style="margin:0 0 14px;color:var(--ops-muted);font-size:13.5px">' + esc(brief.headline || t3('Günlük özet hazır.', 'Your daily operations summary is ready.', 'Ihr täglicher Überblick ist bereit.')) + '</p>' +
          '<button type="button" class="exp2-btn exp2-btn-secondary exp2-btn-sm" data-nav="brief">' + esc(t3('Günlük Brifingi Aç →', 'Open Daily Brief →', 'Briefing öffnen →')) + '</button>' +
        '</div>' +
        '<div>' +
          '<div class="exp2-ask-box">' +
            '<input id="exp2-overview-ask-input" type="text" placeholder="' + esc(t3('İşletmen hakkında herhangi bir şey sor...', 'Ask anything about your business...', 'Fragen Sie etwas über Ihr Geschäft...')) + '" />' +
            '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-overview-ask-btn">Ask OPS ↗</button>' +
          '</div>' +
          '<div class="exp2-chip-row">' +
            quickPrompts.map(function (q) {
              return '<button type="button" class="exp2-prompt-chip" data-ask-q="' + esc(q) + '">' + esc(q) + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>' +

      // 4 Essential Metric Cards
      '<div class="exp2-grid-4">' +
        '<div class="exp2-card exp2-card-compact">' +
          '<div class="exp2-kpi-label"><span>' + esc(t3('Gelir', 'Revenue', 'Umsatz')) + '</span>' + sourceBadge(isDemo ? 'demo' : k.source) + '</div>' +
          '<div class="exp2-kpi-val">' + esc(fmtMoney(k.revenue)) + '</div>' +
          '<div class="exp2-row"><span style="font-size:12px;color:var(--ops-muted)">' + esc(revDeltaText) + '</span>' + sparkSvg('#287A46') + '</div>' +
        '</div>' +
        '<div class="exp2-card exp2-card-compact">' +
          '<div class="exp2-kpi-label"><span>' + esc(t3('Net / Katkı Kârı', 'Net Profit', 'Nettogewinn')) + '</span>' + sourceBadge(isDemo ? 'demo' : k.source) + '</div>' +
          '<div class="exp2-kpi-val">' + esc(fmtMoney(k.net_profit)) + '</div>' +
          '<div class="exp2-row"><span style="font-size:12px;color:var(--ops-muted)">' + esc(profDeltaText) + '</span>' + sparkSvg('#287A46') + '</div>' +
        '</div>' +
        '<div class="exp2-card exp2-card-compact">' +
          '<div class="exp2-kpi-label"><span>' + esc(t3('Kâr Marjı', 'Profit Margin', 'Gewinnmarge')) + '</span>' + sourceBadge(k.margin_pct !== null && k.margin_pct !== undefined ? (isDemo ? 'demo' : k.source) : 'unavailable') + '</div>' +
          '<div class="exp2-kpi-val">' + esc(k.margin_pct !== null && k.margin_pct !== undefined ? ('%' + k.margin_pct) : t3('Veri yok', 'Unavailable', 'Nicht verfügbar')) + '</div>' +
          '<div class="exp2-row"><span style="font-size:12px;color:var(--ops-muted)">' + esc(marDeltaText) + '</span></div>' +
        '</div>' +
        '<div class="exp2-card exp2-card-compact">' +
          '<div class="exp2-kpi-label"><span>' + esc(t3('Siparişler', 'Orders', 'Bestellungen')) + '</span>' + sourceBadge(k.orders !== null && k.orders !== undefined ? (isDemo ? 'demo' : 'live') : 'unavailable') + '</div>' +
          '<div class="exp2-kpi-val">' + esc(k.orders !== null && k.orders !== undefined ? k.orders : t3('Senkron yok', 'Not synced', 'Nicht synchron')) + '</div>' +
          '<div class="exp2-row"><span style="font-size:12px;color:var(--ops-muted)">' + esc(isDemo ? t3('12 aylık örnek sipariş akışı', '12-month sample order flow', '12M-Beispielbestellungen') : t3('Canlı mağaza sipariş akışı', 'Synced store order flow', 'Synchronisierte Bestellungen')) + '</span>' + sparkSvg('#C9963A') + '</div>' +
        '</div>' +
      '</div>' +

      // Prominent Living 3D Business Stage Right on Overview
      '<div id="exp2-3d-slot"></div>' +

      // Bottom 2-Column Split: Your Next Best Actions + OPS Momentum
      '<div class="exp2-grid-2">' +
        '<div class="exp2-card">' +
          '<div class="exp2-row" style="margin-bottom:14px">' +
            '<div>' +
              '<h3 style="margin:0;font-size:17px">' + esc(t3('Sıradaki En İyi Aksiyonlar', 'Your Next Best Actions', 'Ihre nächsten Best-Actions')) + '</h3>' +
              '<p style="margin:4px 0 0;font-size:12.5px;color:var(--ops-muted)">' + esc(t3('Ölçülebilir kâr ve stok etkisine göre önceliklendirildi.', 'Prioritized by measurable profit and risk impact.', 'Priorisiert nach messbarem Gewinn- und Risiko-Einfluss.')) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="exp2-stack-sm">' +
            (actions.length ? actions.map(function (a, i) {
              return '<div class="exp2-action-row" data-open-action="' + esc(a.id) + '">' +
                '<div style="display:flex;align-items:center;gap:12px;min-width:0">' +
                  '<span class="exp2-num-badge">' + (i + 1) + '</span>' +
                  '<div style="min-width:0">' +
                    '<div style="font-weight:600;font-size:13.5px">' + esc(a.title) + '</div>' +
                    '<div style="font-size:12px;color:var(--ops-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(a.suggested_action || a.description) + '</div>' +
                  '</div>' +
                '</div>' +
                '<span class="exp2-pill">' + esc(a.category) + '</span>' +
              '</div>';
            }).join('') : '<p style="color:var(--ops-muted);margin:0">' + esc(t3('Henüz aktif öneri yok.', 'No active recommendations yet.', 'Noch keine aktiven Empfehlungen.')) + '</p>') +
          '</div>' +
          '<div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="exp2-btn exp2-btn-primary" data-nav="actions">' + esc(t3('Aksiyon Merkezini Aç', 'Take action', 'Aktionen öffnen')) + '</button>' +
            '<button type="button" class="exp2-btn exp2-btn-tertiary" data-nav="brief">' + esc(t3('Günlük Brifingi Gör →', 'View Daily Brief →', 'Briefing ansehen →')) + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="exp2-card">' +
          '<div class="exp2-row" style="margin-bottom:14px">' +
            '<div>' +
              '<h3 style="margin:0;font-size:17px">OPS Momentum</h3>' +
              '<p style="margin:4px 0 0;font-size:12.5px;color:var(--ops-muted)">' + esc(t3('Bu haftaki doğrulanmış operasyon ilerlemen.', 'Your verified weekly business progress.', 'Ihr verifizierter Wochenfortschritt.')) + '</p>' +
            '</div>' +
            '<span class="exp2-pill">' + esc(t3('Bu Hafta', 'This Week', 'Diese Woche')) + '</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap">' +
            '<div style="width:94px;height:94px;border-radius:50%;background:conic-gradient(#C9963A ' + ringDeg + '%, var(--ops-surface-muted) 0);display:flex;align-items:center;justify-content:center;flex-shrink:0">' +
              '<div style="width:72px;height:72px;border-radius:50%;background:var(--ops-surface);color:var(--ops-ink);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px">' + esc(ringText) + '</div>' +
            '</div>' +
            '<div style="flex:1;min-width:180px">' +
              '<div style="font-weight:600;margin-bottom:8px">' +
                esc(t3(
                  (mom.weekly_objectives_completed || 0) + ' / ' + (mom.weekly_objectives_total || 0) + ' haftalık hedef tamamlandı',
                  (mom.weekly_objectives_completed || 0) + ' of ' + (mom.weekly_objectives_total || 0) + ' weekly goals completed',
                  (mom.weekly_objectives_completed || 0) + ' von ' + (mom.weekly_objectives_total || 0) + ' Wochenzielen erreicht'
                )) +
              '</div>' +
              '<div class="exp2-stack-sm">' +
                (mom.goals || []).slice(0, 4).map(function (g) {
                  var done = g.status === 'completed';
                  return '<div style="font-size:12.5px;display:flex;align-items:center;gap:8px">' +
                    '<span style="color:' + (done ? 'var(--ops-positive)' : 'var(--ops-muted)') + '">' + (done ? '●' : '○') + '</span>' +
                    '<span>' + esc(g.title) + '</span>' +
                  '</div>';
                }).join('') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="exp2-card-soft-gold" style="margin-top:16px;padding:12px 14px">' +
            '<div style="font-size:11.5px;font-weight:700;color:var(--ops-gold)">From OPS</div>' +
            '<div style="font-size:12.5px;margin-top:2px">' + esc(mom.attribution_note || t3('Doğrulanmış ilerleme kayıtların burada birikir.', 'Progress tracks verified goals separately from estimated impacts.', 'Fortschritte trennen verifizierte Ziele von Schätzungen.')) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      // Direct Quick Access Modules (synchronized with sidebar Pinned list, zero duplication)
      '<div class="exp2-card">' +
        '<div class="exp2-row" style="margin-bottom:12px">' +
          '<div>' +
            '<h3 style="margin:0;font-size:16px">' + esc(t3('Hızlı Modül Erişimi', 'Direct Module Access', 'Direktzugriff')) + '</h3>' +
            '<div style="font-size:12px;color:var(--ops-muted)">' + esc(t3('Yıldızla işaretlediğin modüller sol menüdeki Sabitlenenler listesiyle senkronize kalır.', 'Starred modules sync automatically with your sidebar Pinned section.', 'Markierte Module werden mit der Seitenleiste synchronisiert.')) + '</div>' +
          '</div>' +
          '<button type="button" class="exp2-btn exp2-btn-secondary exp2-btn-sm" data-nav="insights">' + esc(t3('Kategori Gezginini Aç →', 'Open Category Explorer →', 'Kategorien öffnen →')) + '</button>' +
        '</div>' +
        '<div class="exp2-grid-4">' +
          ['financial', 'product', 'customer', 'marketing', 'tax', 'simulator', 'forecasting', 'reports'].map(function (mid) {
            var meta = getModuleMeta(mid);
            var isPin = pins.indexOf(mid) >= 0;
            return '<div class="exp2-card exp2-card-compact" style="padding:14px;display:flex;flex-direction:column;justify-content:space-between;gap:10px">' +
              '<div>' +
                '<div class="exp2-row" style="margin-bottom:4px">' +
                  '<strong style="font-size:13.5px">' + esc(meta.title) + '</strong>' +
                  '<button type="button" class="exp2-pin-btn' + (isPin ? ' pinned' : '') + '" data-pin-toggle="' + esc(mid) + '" aria-label="Pin ' + esc(meta.title) + '">' + (isPin ? '📌' : '☆') + '</button>' +
                '</div>' +
                '<div style="font-size:12px;color:var(--ops-muted);line-height:1.45">' + esc(meta.desc) + '</div>' +
              '</div>' +
              '<div><button type="button" class="exp2-btn exp2-btn-secondary exp2-btn-sm" data-go-ins="' + esc(mid) + '">' + esc(t3('Aç →', 'Open →', 'Öffnen →')) + '</button></div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';
  }

  // ── UX-202: DAILY BRIEF ──
  function renderBrief(b) {
    var name = (b.user && b.user.name) || t3('Kurucu', 'Founder', 'Gründer');
    var k = b.kpis || {};
    var brief = b.daily_brief || { items: [] };
    var events = b.upcoming_events || [];
    var actions = (b.actions || []).slice(0, 3);
    var freq = (b.preferences && b.preferences.brief_frequency) || 'daily';

    return '<div class="exp2-row">' +
        '<div>' +
          '<div class="exp2-eyebrow">DAILY BRIEF</div>' +
          '<h1 class="exp2-h1">' + esc(t3('Günaydın, ', 'Good morning, ', 'Guten Morgen, ')) + esc(name) + '.</h1>' +
          '<p class="exp2-subtitle">' + esc(t3('Bugün işletmende doğrulanan gelişmeler, riskler ve sıradaki adımlar.', 'What changed in your business, verified risks, and what to focus on next.', 'Was sich heute geändert hat, Risiken und nächste Schritte.')) + '</p>' +
        '</div>' +
        '<div style="display:flex;gap:8px;align-items:center">' +
          '<select id="exp2-brief-freq" class="exp2-select" style="width:auto" aria-label="Briefing frequency">' +
            '<option value="daily"' + (freq === 'daily' ? ' selected' : '') + '>' + esc(t3('Günlük Brifing', 'Daily Brief', 'Täglich')) + '</option>' +
            '<option value="weekly"' + (freq === 'weekly' ? ' selected' : '') + '>' + esc(t3('Haftalık Özet', 'Weekly Digest', 'Wöchentlich')) + '</option>' +
            '<option value="off"' + (freq === 'off' ? ' selected' : '') + '>' + esc(t3('Sessiz', 'Paused', 'Pausiert')) + '</option>' +
          '</select>' +
          '<button type="button" class="exp2-btn exp2-btn-sm" data-nav="overview">← ' + esc(t3('Genel Bakış', 'Overview', 'Übersicht')) + '</button>' +
        '</div>' +
      '</div>' +

      '<div class="exp2-card-soft-gold exp2-row">' +
        '<div style="flex:1;min-width:240px">' +
          '<div class="exp2-eyebrow">' + esc(t3('YÖNETİCİ ÖZETİ', 'Executive Summary', 'Zusammenfassung')) + '</div>' +
          '<div style="font-family:var(--ops-font-serif);font-size:24px;line-height:1.25;margin-top:4px">' + esc(brief.headline) + '</div>' +
        '</div>' +
        '<button type="button" class="exp2-btn exp2-btn-primary" data-nav="actions">' + esc(t3('Aksiyon Al →', 'Take action →', 'Handeln →')) + '</button>' +
      '</div>' +

      '<div class="exp2-grid-4">' +
        '<div class="exp2-card exp2-card-compact"><div class="exp2-kpi-label"><span>' + esc(t3('Gelir', 'Revenue', 'Umsatz')) + '</span>' + sourceBadge(k.source) + '</div><div class="exp2-kpi-val">' + esc(fmtMoney(k.revenue)) + '</div></div>' +
        '<div class="exp2-card exp2-card-compact"><div class="exp2-kpi-label"><span>' + esc(t3('Net Kâr', 'Net Profit', 'Nettogewinn')) + '</span>' + sourceBadge(k.source) + '</div><div class="exp2-kpi-val">' + esc(fmtMoney(k.net_profit)) + '</div></div>' +
        '<div class="exp2-card exp2-card-compact"><div class="exp2-kpi-label"><span>' + esc(t3('Kâr Marjı', 'Profit Margin', 'Marge')) + '</span>' + sourceBadge(k.margin_pct !== null ? k.source : 'unavailable') + '</div><div class="exp2-kpi-val">' + esc(k.margin_pct !== null && k.margin_pct !== undefined ? ('%' + k.margin_pct) : t3('Veri yok', 'Unavailable', 'Nicht verfügbar')) + '</div></div>' +
        '<div class="exp2-card exp2-card-compact"><div class="exp2-kpi-label"><span>' + esc(t3('Vergi Rezervi / Kasa', 'Tax Cash Reserve', 'Steuerreserve')) + '</span>' + sourceBadge(k.cash_reserve !== null && k.cash_reserve !== undefined ? 'manual' : 'unavailable') + '</div><div class="exp2-kpi-val">' + esc(fmtMoney(k.cash_reserve)) + '</div></div>' +
      '</div>' +

      '<div class="exp2-grid-3">' +
        '<div class="exp2-card">' +
          '<h3 style="margin:0 0 10px;font-size:15px">' + esc(t3('Dünden Beri Değişimler', 'Changes Since Prior Period', 'Veränderungen')) + '</h3>' +
          '<p style="margin:0;color:var(--ops-muted);font-size:13px">' + esc(t3('Kesin gün-gün karşılaştırma için tarih damgalı ardışık sipariş veya defter geçmişi biriktikçe bu tablo otomatik açılır (asla uydurma yüzdeler gösterilmez).', 'Day-over-day comparison activates once consecutive timestamped order/ledger snapshots exist (OPS never invents deltas).', 'Tagesvergleiche erscheinen, sobald aufeinanderfolgende Bestell-/Buchungsverläufe vorliegen.')) + '</p>' +
        '</div>' +

        '<div class="exp2-card">' +
          '<h3 style="margin:0 0 10px;font-size:15px">' + esc(t3('Önemli Bulgular & Uyarılar', 'Urgent Alerts & Findings', 'Wichtige Hinweise')) + '</h3>' +
          '<div class="exp2-stack-sm">' +
            ((brief.items || []).map(function (it) {
              return '<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--ops-border);background:var(--ops-bg)">' +
                '<div style="font-weight:600;font-size:13px">' + esc(it.title) + '</div>' +
                '<div style="font-size:12px;color:var(--ops-muted);margin-top:2px">' + esc(it.what_happened) + '</div>' +
                '<div style="font-size:11.5px;color:var(--ops-gold);margin-top:4px">' + esc(it.next_action) + '</div>' +
              '</div>';
            }).join('') || '<p style="color:var(--ops-muted);margin:0">' + esc(t3('Aktif risk sinyali yok.', 'No urgent verified risks.', 'Keine akuten Risiken.')) + '</p>') +
          '</div>' +
        '</div>' +

        '<div class="exp2-card">' +
          '<h3 style="margin:0 0 10px;font-size:15px">' + esc(t3('Önerilen Öncelikler', 'Recommended Priorities', 'Empfohlene Prioritäten')) + '</h3>' +
          '<div class="exp2-stack-sm">' +
            (actions.map(function (a, i) {
              return '<div class="exp2-action-row" data-open-action="' + esc(a.id) + '">' +
                '<span><b>' + (i + 1) + '.</b> ' + esc(a.title) + '</span>' +
                '<span>›</span>' +
              '</div>';
            }).join('') || '<p style="color:var(--ops-muted);margin:0">—</p>') +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><h3 style="margin:0;font-size:15px">' + esc(t3('Yaklaşan Doğrulanmış Tarihler & Hatırlatıcılar', 'Upcoming Verified Schedule & Reminders', 'Anstehende Termine & Erinnerungen')) + '</h3>' +
        '<button type="button" class="exp2-btn exp2-btn-sm" data-nav="journal">' + esc(t3('İşletme Günlüğünü Aç →', 'Open Business Journal →', 'Journal öffnen →')) + '</button></div>' +
        ((brief.due_reminders && brief.due_reminders.length)
          ? '<div class="exp2-stack-sm">' + brief.due_reminders.map(function (r) {
              return '<div class="exp2-action-row" style="cursor:default">' +
                '<div style="min-width:0;flex:1">' +
                  '<div class="exp2-eyebrow">' + esc((r.target_date || '') + (r.target_time ? (' · ' + r.target_time) : '') + (r.recurrence && r.recurrence !== 'none' ? (' · ' + r.recurrence) : '')) + '</div>' +
                  '<div style="font-weight:600;font-size:13px">' + esc(r.title || (r.body || '').slice(0, 60)) + '</div>' +
                  (r.linked_entity_label ? '<div style="font-size:11.5px;color:var(--ops-muted)">' + esc(r.linked_entity_label) + '</div>' : '') +
                '</div>' +
                '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-jrn-complete-rem="' + esc(r.id) + '">✓ ' + esc(t3('Tamamla', 'Complete', 'Erledigt')) + '</button>' +
              '</div>';
            }).join('') + '</div>'
          : '') +
        (events.length
          ? '<div class="exp2-grid-4">' + events.map(function (ev) {
              return '<div style="padding:12px;border:1px solid var(--ops-border);border-radius:10px;background:var(--ops-bg)">' +
                '<div class="exp2-eyebrow">' + esc(ev.date || 'Scheduled') + '</div>' +
                '<div style="font-weight:600;font-size:13px">' + esc(ev.title) + '</div>' +
                '<div style="font-size:11.5px;color:var(--ops-muted)">' + esc(ev.category) + '</div>' +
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
            '<div style="font-size:16px;font-weight:700;margin-top:2px" class="tabular-nums">' + esc(im.value) + '</div>' +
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
          '<div class="exp2-row"><div style="font-weight:700;font-size:16px">' + esc(m.headline) + '</div>' + modeBadge + '</div>' +
          '<p style="margin:0;color:var(--ops-muted)">' + esc(m.summary) + '</p>' +
          '<div class="exp2-grid-4">' + metricsHtml + '</div>' +
          (m.findings && m.findings.length ? '<div><strong>' + esc(t3('Detaylı Bulgular', 'Detailed Findings', 'Detaillierte Befunde')) + '</strong><ul style="margin:6px 0 0;padding-left:18px">' + m.findings.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>' : '') +
          '<div class="exp2-card-soft-gold" style="padding:14px 16px"><div class="exp2-eyebrow">' + esc(t3('OPS ÖNERİSİ', 'OPS RECOMMENDATION', 'OPS EMPFEHLUNG')) + '</div>' + recHtml + '</div>' +
          '<div><div style="font-size:12px;color:var(--ops-muted);margin-bottom:6px">' + esc(t3('Kaynaklar & Veri', 'Sources & Data', 'Quellen & Daten')) + '</div><div style="display:flex;gap:6px;flex-wrap:wrap">' + srcHtml + '</div></div>' +
          '<div class="exp2-chip-row">' + fuHtml + '</div>' +
        '</div>';
      }).join('');
    } else {
      msgsHtml = '<div class="exp2-card">' +
        '<h3 style="margin:0 0 8px">' + esc(t3('Doğrulanmış Mağaza Verinle Sor', 'Ask With Verified Store Math', 'Mit verifizierten Shop-Daten fragen')) + '</h3>' +
        '<p style="margin:0 0 12px;color:var(--ops-muted)">' + esc(t3('OPS, canlı Shopify/Defter verini ve İşletme Hafızanı okuyarak deterministik yanıtlar üretir.', 'OPS queries deterministic accounting, IE inventory math, and Business Memory without guessing.', 'OPS nutzt deterministische Berechnungen und Ihr Business Memory ohne Schätzungen.')) + '</p>' +
        '<div class="exp2-chip-row">' +
          '<button type="button" class="exp2-prompt-chip" data-ask-q="' + esc(t3('Kârlılık ve marj durumum nedir?', 'What is my net profit & margin status?', 'Wie ist mein Nettogewinn?')) + '">' + esc(t3('Kârlılık ve marj durumum nedir?', 'What is my net profit & margin status?', 'Wie ist mein Nettogewinn?')) + '</button>' +
          '<button type="button" class="exp2-prompt-chip" data-ask-q="' + esc(t3('%20 indirim başabaş adetimi nasıl etkiler?', 'Can I run a 20% discount safely?', 'Kann ich sicher 20% Rabatt geben?')) + '">' + esc(t3('%20 indirim başabaş adetimi nasıl etkiler?', 'Can I run a 20% discount safely?', 'Kann ich sicher 20% Rabatt geben?')) + '</button>' +
          '<button type="button" class="exp2-prompt-chip" data-ask-q="' + esc(t3('Hangi ürünleri yeniden stoklamalıyım?', 'Which products need restocking?', 'Welche Produkte muss ich nachbestellen?')) + '">' + esc(t3('Hangi ürünleri yeniden stoklamalıyım?', 'Which products need restocking?', 'Welche Produkte muss ich nachbestellen?')) + '</button>' +
        '</div>' +
      '</div>';
    }

    return '<div>' +
        '<div class="exp2-eyebrow">' + esc(t3('OPS YAPAY ZEKÂ ASİSTANI', 'OPS AI ASSISTANT', 'OPS KI-ASSISTENT')) + '</div>' +
        '<h1 class="exp2-h1">' + esc(t3('OPS’a Sor. Netleş. Harekete Geç.', 'Ask OPS. Get clarity. Take action.', 'OPS fragen. Klarheit gewinnen. Handeln.')) + '</h1>' +
        '<p class="exp2-subtitle">' + esc(t3('Finans, stok, müşteri ve büyüme için yapay zekâ operasyon direktörün.', 'Your AI Chief Operating Officer for finance, marketing, products, customers and growth.', 'Ihr KI-COO für Finanzen, Produkte, Kunden und Wachstum.')) + '</p>' +
      '</div>' +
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
            '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-chat-send">Ask OPS ↗</button>' +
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
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="In Progress">▶ ' + esc(t3('Başla', 'Start Action', 'Starten')) + '</button>';
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="Snoozed">⏰ ' + esc(t3('Ertele', 'Snooze', 'Verschieben')) + '</button>';
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="Dismissed">✕ ' + esc(t3('Reddet', 'Dismiss', 'Ablehnen')) + '</button>';
      } else if (sst === 'In Progress') {
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="Completed">✓ ' + esc(t3('Tamamladım', 'Mark Completed', 'Erledigt')) + '</button>';
        workflowButtonsHtml += '<button type="button" class="exp2-btn exp2-btn-sm" data-quick-act-id="' + esc(selected.id) + '" data-quick-act-st="Snoozed">⏰ ' + esc(t3('Ertele', 'Snooze', 'Verschieben')) + '</button>';
      }
      workflowButtonsHtml += '</div>';
    }

    return '<div class="exp2-row">' +
        '<div>' +
          '<div class="exp2-eyebrow">' + esc(t3('AKSİYON MERKEZİ', 'ACTION CENTER', 'AKTIONSZENTRUM')) + '</div>' +
          '<h1 class="exp2-h1">' + esc(t3('İçgörüleri somut sonuca dönüştür.', 'Turn insights into results.', 'Erkenntnisse in Ergebnisse umsetzen.')) + '</h1>' +
          '<p class="exp2-subtitle">' + esc(t3('Önce aksiyonu başlatın ve tamamlayın; ardından gerçek sonucu ölçerek Doğrulandı durumuna taşıyın.', 'Start and complete actions first, then record measured outcomes before marking Verified.', 'Aktion starten, abschließen und mit echtem Ergebnis verifizieren.')) + '</p>' +
        '</div>' +
      '</div>' +

      '<div class="exp2-card exp2-card-compact">' +
        '<div class="exp2-row">' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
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
              return '<option' + ((STATE.actionDraft.category || 'Profit') === c ? ' selected' : '') + '>' + c + '</option>';
            }).join('') + '</select>' +
            '<input id="exp2-na-due" class="exp2-input" type="date" value="' + esc(STATE.actionDraft.due_date || '') + '" aria-label="Due date" />' +
          '</div>' +
          '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' +
            '<input id="exp2-na-sug" class="exp2-input" style="flex:1;min-width:200px" value="' + esc(STATE.actionDraft.suggested_action || '') + '" placeholder="' + esc(t3('Önerilen adım & ölçüm planı', 'Suggested step & measurement plan', 'Empfohlener Schritt')) + '" />' +
            '<button type="button" class="exp2-btn exp2-btn-secondary exp2-btn-sm" id="exp2-na-autofill">⚡ ' + esc(t3('Veriden Doldur', 'Auto-fill', 'Auto-Füllen')) + '</button>' +
            '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-na-save"' + (STATE.savingAction ? ' disabled' : '') + '>' + esc(STATE.savingAction ? t3('Kaydediliyor…', 'Saving…', 'Speichern…') : t3('Kaydet', 'Save', 'Speichern')) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="exp2-grid-2">' +
        '<div class="exp2-card exp2-stack-sm">' +
          '<h3 style="margin:0;font-size:15px">' + esc(t3('Öncelikli Aksiyon Listesi', 'Prioritized Actions', 'Priorisierte Aktionen')) + '</h3>' +
          (filtered.length ? filtered.map(function (a, i) {
            var isSel = selected && selected.id === a.id;
            return '<div class="exp2-action-row" style="' + (isSel ? 'border-color:var(--ops-gold);background:var(--ops-gold-soft)' : '') + '" data-select-action="' + esc(a.id) + '">' +
              '<div style="display:flex;align-items:center;gap:10px;min-width:0">' +
                '<span class="exp2-num-badge">' + (i + 1) + '</span>' +
                '<div style="min-width:0"><div style="font-weight:600;font-size:13.5px">' + esc(a.title) + '</div>' +
                '<div style="font-size:11.5px;color:var(--ops-muted)">' + esc(t3('Öncelik', 'Priority', 'Priorität')) + ' ' + esc(a.priority_score) + ' · ' + esc(a.category) + '</div></div>' +
              '</div>' +
              '<span class="exp2-pill ' + (a.status === 'Verified' ? 'verified' : (a.status === 'Dismissed' ? 'critical' : (a.status === 'In Progress' || a.status === 'Completed' ? 'info' : ''))) + '">' + esc(actionStatusLabel(a.status)) + '</span>' +
            '</div>';
          }).join('') : '<p style="color:var(--ops-muted)">' + esc(t3('Bu filtrede aksiyon bulunamadı.', 'No actions in this filter.', 'Keine Aktionen in diesem Filter.')) + '</p>') +
        '</div>' +

        // Action Detail
        '<div class="exp2-card">' +
          (selected ? '<div class="exp2-stack-sm">' +
            '<div class="exp2-row"><span class="exp2-pill ' + (selected.status === 'Verified' ? 'verified' : 'info') + '">' + esc(actionStatusLabel(selected.status)) + '</span><span class="exp2-pill">' + esc(t3('Öncelik', 'Priority', 'Priorität')) + ' ' + esc(selected.priority_score) + '</span></div>' +
            '<h3 style="margin:0;font-size:18px">' + esc(selected.title) + '</h3>' +
            '<p style="margin:0;font-size:13px;color:var(--ops-muted)">' + esc(selected.description) + '</p>' +
            '<div style="padding:12px;border-radius:14px;background:var(--ops-bg);border:1px solid var(--ops-border)">' +
              '<div style="font-size:11.5px;font-weight:700">' + esc(t3('Kanıt & Önemi', 'Supporting Evidence & Why It Matters', 'Beleg & Bedeutung')) + '</div>' +
              '<div style="font-size:12.5px;margin-top:4px">' + esc(selected.evidence_text || selected.suggested_action) + '</div>' +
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
                '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-act-verify-btn" data-aid="' + esc(selected.id) + '">✓ ' + esc(t3('Sonucu İncele & Doğrula', 'Verify with Evidence', 'Mit Beleg verifizieren')) + '</button>' +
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
      '<button type="button" class="exp2-subtab' + (tab === 'momentum' ? ' active' : '') + '" data-prog-tab="momentum">OPS Momentum</button>' +
      '<button type="button" class="exp2-subtab' + (tab === 'timeline' ? ' active' : '') + '" data-prog-tab="timeline">' + esc(t3('Gelişim Zaman Çizelgesi', 'Growth Timeline', 'Wachstums-Timeline')) + '</button>' +
    '</div>';

    if (tab === 'timeline') {
      return '<div class="exp2-row"><div><div class="exp2-eyebrow">' + esc(t3('GELİŞİMİM · BÜYÜME YOLCULUĞU', 'MY PROGRESS · TIMELINE', 'MEIN FORTSCHRITT')) + '</div>' +
        '<h1 class="exp2-h1">' + esc(t3('İşletmemin Gelişim Yolculuğu.', 'Your Business Growth Journey.', 'Ihre Wachstumsreise.')) + '</h1>' +
        '<p class="exp2-subtitle">' + esc(t3('Hedeflerin, önemli kararların ve doğrulanmış sonuçların zamana yayılan şeffaf kaydı.', 'Historical baseline, merchant decisions, and observed improvements separated cleanly from causal claims.', 'Historische Basis, Entscheidungen und beobachtete Verbesserungen.')) + '</p>' +
        '</div></div>' + subnav +
        '<div class="exp2-card-soft-gold exp2-row">' +
          '<div><div class="exp2-eyebrow">' + esc(t3('DÖNEM ÖZETİ', 'Period Summary', 'Periodenzusammenfassung')) + '</div>' +
          '<div style="font-size:14px">' + esc(t3('Mevcut veri durumu: ', 'Current observed baseline: ', 'Aktuelle Basis: ')) + '<b>' + esc(fmtMoney(k.revenue)) + '</b> ' + esc(t3('gelir', 'revenue', 'Umsatz')) + ' · <b>' + esc(fmtMoney(k.net_profit)) + '</b> ' + esc(t3('net kâr', 'net profit', 'Gewinn')) + '</div></div>' +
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
            '<div class="exp2-eyebrow">OPS GROWTH NARRATIVE</div>' +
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
              '<div><div class="exp2-eyebrow">' + esc(ev.event_date) + ' · ' + esc(ev.event_type) + '</div>' +
              '<div style="font-weight:600">' + esc(ev.title) + '</div>' +
              '<div style="font-size:12px;color:var(--ops-muted)">' + esc(ev.summary || ev.evidence_text) + (ev.metric_before || ev.metric_after ? (' (' + esc(ev.metric_before) + ' → ' + esc(ev.metric_after) + ')') : '') + '</div></div>' +
              '<div style="display:flex;gap:6px;align-items:center"><span class="exp2-pill">' + esc(ev.verification_status) + '</span>' +
              (ev.id !== 'tl-baseline-init' ? '<button type="button" class="exp2-btn exp2-btn-sm" data-del-tl="' + esc(ev.id) + '">×</button>' : '') + '</div>' +
            '</div>';
          }).join('') +
        '</div>';
    }

    // OPS Momentum — Automatic Weekly & Monthly Progress Digest
    var series = Array.isArray(b.monthly_series) ? b.monthly_series : [];
    var maxRev = series.reduce(function (mx, row) { return Math.max(mx, Number(row.revenue || 0)); }, 1);
    var completedActs = (b.actions || []).filter(function (a) { return a.status === 'Completed' || a.status === 'Measuring'; });
    var verifiedActs = (b.actions || []).filter(function (a) { return a.status === 'Verified'; });

    var barsHtml = series.length
      ? '<div class="exp2-card exp2-stack-sm">' +
          '<div class="exp2-row"><h3 style="margin:0;font-size:16px">' + esc(t3('12 Aylık Gelir & Net Kâr Trendi', '12-Month Revenue & Profit Trend', '12-Monats-Umsatz- & Gewinntrend')) + '</h3>' +
            '<span class="exp2-pill ' + (b.is_demo ? 'demo' : 'live') + '">' + esc(b.is_demo ? t3('Demo 12 Ay', 'Demo 12-Mo', 'Demo 12M') : t3('Gerçek Tarihçe', 'Observed History', 'Beobachtet')) + '</span></div>' +
          '<div class="exp2-progress-bars">' +
            series.map(function (row) {
              var hPct = Math.max(8, Math.round((Number(row.revenue || 0) / maxRev) * 100));
              return '<div class="exp2-bar-col" title="' + esc(row.month + ': ' + fmtMoney(row.revenue) + ' / Net: ' + fmtMoney(row.net_profit)) + '">' +
                '<div class="exp2-bar-track"><div class="exp2-bar-fill" style="height:' + hPct + '%"></div></div>' +
                '<span class="exp2-bar-lbl">' + esc(String(row.month || '').slice(5)) + '</span>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>'
      : '';

    return '<div class="exp2-row"><div><div class="exp2-eyebrow">OPS MOMENTUM</div>' +
      '<h1 class="exp2-h1">' + esc(t3('Otomatik Haftalık & Aylık Gelişim Özeti.', 'Automatic Weekly & Monthly Business Digest.', 'Automatischer Wochen- & Monatsbericht.')) + '</h1>' +
      '<p class="exp2-subtitle">' + esc(t3('Gerçekleşen mağaza performansı, tamamlanan aksiyonlar ve kanıtlanmış etkiler otomatik özetlenir.', 'Observed store performance, completed actions, and evidence-backed outcomes separated cleanly.', 'Beobachtete Leistung, erledigte Aktionen und nachgewiesene Effekte.')) + '</p>' +
      '</div></div>' + subnav +
      '<div class="exp2-grid-3">' +
        '<div class="exp2-card-obsidian">' +
          '<div class="exp2-eyebrow">' + esc(t3('BU HAFTAKİ İLERLEMEN', 'THIS WEEK’S EXECUTION', 'WOCHENFORTSCHRITT')) + '</div>' +
          '<div style="font-size:44px;font-weight:700;margin:6px 0" class="tabular-nums">' + esc(pct !== null && pct !== undefined ? ('%' + pct) : '—') + '</div>' +
          '<div style="color:#D6CEBD;font-size:13px">' + esc((mom.weekly_objectives_completed || 0) + ' / ' + (mom.weekly_objectives_total || 0)) + ' ' + esc(t3('hedef tamamlandı', 'objectives completed', 'Ziele abgeschlossen')) + '</div>' +
        '</div>' +
        '<div class="exp2-card exp2-stack-sm">' +
          '<div class="exp2-eyebrow">' + esc(t3('DÖNEMSEL PERFORMANS', 'PERIOD PERFORMANCE', 'PERIODENLEISTUNG')) + '</div>' +
          '<strong style="font-size:20px" class="tabular-nums">' + esc(k.period_comparison_available ? ((k.revenue_delta_pct >= 0 ? '+%' : '%') + k.revenue_delta_pct + ' ' + t3('Gelir', 'Revenue', 'Umsatz')) : t3('Önceki dönem birikimi bekleniyor', 'Awaiting prior period', 'Vorperiode ausstehend')) + '</strong>' +
          '<div style="font-size:12.5px;color:var(--ops-muted)">' + esc(k.period_comparison_available ? (t3('Net Kâr değişimi: ', 'Net Profit change: ', 'Nettogewinn: ') + (k.profit_delta_pct >= 0 ? '+%' : '%') + k.profit_delta_pct + ' · Marj: ' + (k.margin_delta_pp >= 0 ? '+' : '') + k.margin_delta_pp + ' pp') : t3('En az iki aylık veya mağaza verisi biriktiğinde kıyas otomatik görünür.', 'Unlocks automatically once two periods exist.', 'Automatisch ab zwei Perioden verfügbar.')) + '</div>' +
        '</div>' +
        '<div class="exp2-card exp2-stack-sm">' +
          '<div class="exp2-eyebrow">' + esc(t3('KANITLANMIŞ ETKİ AYRIMI', 'VERIFIED VS. COMPLETED', 'NACHGEWIESENE EFFEKTE')) + '</div>' +
          '<div style="font-size:13px;line-height:1.5">' +
            '<div>• <b>' + verifiedActs.length + '</b> ' + esc(t3('Doğrulanmış Etki (ölçüldü)', 'Verified Impact (measured)', 'Verifizierte Effekte')) + '</div>' +
            '<div>• <b>' + completedActs.length + '</b> ' + esc(t3('Tamamlandı (ölçüm bekleniyor)', 'Completed (awaiting measurement)', 'Erledigt (Messung offen)')) + '</div>' +
            '<div style="color:var(--ops-muted);font-size:12px;margin-top:4px">' + esc(t3('Ölçülmemiş finansal artış uydurulmaz.', 'Unmeasured financial uplift is never fabricated.', 'Ungemessene Zuwächse werden nie erfunden.')) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      barsHtml +
      '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><h3 style="margin:0;font-size:16px">' + esc(t3('Haftalık Öncelikler & Kişisel Hedefler', 'Weekly Objectives & Milestones', 'Wochenziele & Meilensteine')) + '</h3></div>' +
        '<div style="display:flex;gap:8px">' +
          '<input id="exp2-new-goal-input" class="exp2-input" placeholder="' + esc(t3('İsteğe bağlı kişisel hedef ekle...', 'Optional personal objective...', 'Optionales persönliches Ziel...')) + '" />' +
          '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-add-goal-btn">+</button>' +
        '</div>' +
        '<div class="exp2-stack-sm">' +
        (mom.goals || []).map(function (g) {
          var done = g.status === 'completed';
          return '<div class="exp2-action-row" style="cursor:default">' +
            '<div><div style="font-weight:600;font-size:13px">' + esc(g.title) + '</div><div style="font-size:11.5px;color:var(--ops-muted)">' + esc(g.evidence_type === 'system_verified' ? t3('Sistem Verisinden Doğrulandı', 'System Verified', 'Systemverifiziert') : t3('Kendi Takibiniz', 'Self Tracked', 'Eigene Verfolgung')) + '</div></div>' +
            '<button type="button" class="exp2-btn exp2-btn-sm" data-toggle-goal="' + esc(g.id) + '" data-next-st="' + (done ? 'active' : 'completed') + '">' + esc(done ? t3('Tamamlandı ✓', 'Completed ✓', 'Erledigt ✓') : t3('Tamamla', 'Complete', 'Abschließen')) + '</button>' +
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

    return '<div class="exp2-row">' +
      '<div>' +
        '<div class="exp2-eyebrow">' + esc(t3('YAŞAYAN İŞLETME HAFIZASI', 'OPS LIVING MEMORY', 'LEBENDIGES GEDÄCHTNIS')) + '</div>' +
        '<h1 class="exp2-h1">' + esc(t3('OPS işletmeni nasıl tanıyor?', 'How OPS knows your business.', 'Wie OPS Ihr Geschäft kennt.')) + '</h1>' +
        '<p class="exp2-subtitle">' + esc(t3('Burada hiçbir manuel form doldurmak zorunda değilsin. OPS mağaza verilerinden öğrendiklerini, sana ne fayda sağladığını ve bir sonraki önerisini şeffafça gösterir.', 'OPS learns automatically from store data, campaigns & approved outcomes — showing what it learned, how it helps you, and what changes next.', 'OPS lernt automatisch aus Ihren Daten und zeigt klar den Nutzen.')) + '</p>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button type="button" class="exp2-btn exp2-btn-sm ' + (autoOn ? 'exp2-btn-primary' : '') + '" id="exp2-autolearn-toggle">' + esc(autoOn ? t3('Otomatik Öğrenme: Açık', 'Auto-Learn: On', 'Auto-Lernen: Ein') : t3('Otomatik Öğrenme: Kapalı', 'Auto-Learn: Off', 'Auto-Lernen: Aus')) + '</button>' +
        '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-mem-sync-btn">' + esc(t3('Veriden Güncelle', 'Sync from Data', 'Daten prüfen')) + '</button>' +
        '<button type="button" class="exp2-btn exp2-btn-sm" id="exp2-export-mem-btn">' + esc(t3('Bilgilerimi İndir', 'Download My Data', 'Daten laden')) + '</button>' +
      '</div>' +
    '</div>' +

    // Core 3 Questions (#18)
    '<div class="exp2-mem-q-grid">' +
      '<div class="exp2-mem-q-card">' +
        '<div class="exp2-eyebrow">1 / ' + esc(t3('NE ÖĞRENDİM?', 'WHAT I LEARNED', 'WAS ICH GELERNT HABE')) + '</div>' +
        '<div class="ops-memory-number">' + approvedFacts.length + '</div>' +
        '<strong>' + esc(t3('OPS işletmem hakkında ne öğrendi?', 'What has OPS learned about my business?', 'Was hat OPS gelernt?')) + '</strong>' +
        '<p style="margin:0;font-size:12.5px;color:var(--ops-muted)">' + esc(t3(approvedFacts.filter(function (m) { return m.provenance !== 'merchant_provided'; }).length + ' kural mağaza verisinden otomatik çıkarıldı; ' + approvedFacts.filter(function (m) { return m.provenance === 'merchant_provided'; }).length + ' kural sizin tarafınızdan eklendi.', approvedFacts.filter(function (m) { return m.provenance !== 'merchant_provided'; }).length + ' learned automatically; ' + approvedFacts.filter(function (m) { return m.provenance === 'merchant_provided'; }).length + ' added by you.', 'Automatische und eigene Regeln kombiniert.')) + '</p>' +
      '</div>' +
      '<div class="exp2-mem-q-card">' +
        '<div class="exp2-eyebrow">2 / ' + esc(t3('FAYDASI NEDİR?', 'HOW IT HELPS', 'WIE ES HILFT')) + '</div>' +
        '<strong>' + esc(t3('Bu bilgi bana nasıl fayda sağlıyor?', 'How does this memory benefit me?', 'Welchen Nutzen bringt das?')) + '</strong>' +
        '<p style="margin:0;font-size:12.5px;color:var(--ops-muted)">' + esc(approvedFacts.length ? (approvedFacts[0].benefit_summary || t3('Sipariş, reklam bütçesi ve kâr uyarılarını şirketinizin gerçek marj ve tedarik sınırlarına göre uyarlar.', 'Tailors restock, ad budget and profit advice to your exact margin & lead-time constraints.', 'Passt Empfehlungen exakt an Ihre Margen und Lieferzeiten an.')) : t3('İlk öğrenim onaylandığında tüm öneriler işletmenize özel kalibre edilir.', 'Once approved, recommendations calibrate directly to your store rules.', 'Nach Freigabe werden alle Tipps kalibriert.')) + '</p>' +
      '</div>' +
      '<div class="exp2-mem-q-card" style="border-color:var(--ops-gold)">' +
        '<div class="exp2-eyebrow">3 / ' + esc(t3('NELERİ DEĞİŞTİRECEK?', 'NEXT ADAPTATION', 'NÄCHSTE ANPASSUNG')) + '</div>' +
        '<strong>' + esc(t3('OPS bundan sonra hangi önerilerini değiştirecek?', 'What will OPS adjust next?', 'Was passt OPS als Nächstes an?')) + '</strong>' +
        '<div style="font-size:12.5px;color:var(--ops-muted);display:grid;gap:5px">' +
          (impactChanges.length
            ? impactChanges.slice(0, 3).map(function (ic) { return '<div>→ <b>' + esc(ic.rule) + ':</b> ' + esc(ic.next_adjustment) + '</div>'; }).join('')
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
            '<div style="font-size:13px;color:var(--ops-muted)">' + esc(m.value_text) + '</div>' +
            (m.benefit_summary ? '<div style="font-size:12px;color:var(--ops-positive);margin-top:4px">✓ ' + esc(m.benefit_summary) + '</div>' : '') +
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
          '<div style="font-size:13px;color:var(--ops-muted)">' + esc(m.value_text) + '</div>' +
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
          (cnt > 0 ? '<span class="ops-jrn-dot" style="width:6px;height:6px;border-radius:50%;background:#C9963A;display:inline-block"></span>' : '<span style="height:6px"></span>') +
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
          (wCnt > 0 ? '<span class="ops-jrn-dot" style="width:7px;height:7px;border-radius:50%;background:#C9963A"></span>' : '<span style="font-size:10px;color:var(--ops-muted)">—</span>') +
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
        '<div><div class="exp2-eyebrow">' + esc(t3('SEÇİLİ GÜN', 'SELECTED DAY', 'GEWÄHLTER TAG')) + '</div><strong style="font-size:18px">' + esc(selIso) + '</strong></div>' +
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
                  (n.pinned ? '<span class="exp2-pill verified">📌</span>' : '') +
                  (n.allow_ai_context ? '<span class="exp2-pill verified">AI: ' + esc(t3('Açık', 'Opt-in', 'Aktiv')) + '</span>' : '<span class="exp2-pill" style="background:rgba(120,120,120,.1);color:var(--ops-muted)">🔒 ' + esc(t3('Özel Not', 'Private', 'Privat')) + '</span>') +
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
              (n.linked_entity_label ? '<span>🔗 ' + esc(n.linked_entity_label) + '</span>' : '') +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:4px">' +
              (isRem && !n.reminder_completed ? '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-jrn-complete-rem="' + esc(n.id) + '">✓ ' + esc(t3('Hatırlatıcıyı Tamamla', 'Complete Reminder', 'Erledigen')) + '</button>' : '') +
              '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-toggle-ai="' + esc(n.id) + '" data-next-ai="' + (n.allow_ai_context ? '0' : '1') + '">' + esc(n.allow_ai_context ? t3('AI İznini Kapat', 'Revoke AI Access', 'KI-Zugriff entziehen') : t3('OPS Asistanına İzin Ver', 'Allow OPS AI Access', 'Für KI freigeben')) + '</button>' +
              (!n.converted_action_id ? '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-promote="action" data-note-id="' + esc(n.id) + '">→ ' + esc(t3('Aksiyon Merkezine Aktar', 'Send to Action Center', 'Ins Aktionszentrum')) + '</button>' : '<span class="exp2-pill verified">✓ Action</span>') +
              (!n.converted_memory_id ? '<button type="button" class="exp2-btn exp2-btn-sm" data-jrn-promote="memory" data-note-id="' + esc(n.id) + '">→ ' + esc(t3('İşletme Hafızasına Aktar', 'Save to Business Memory', 'In Business Memory')) + '</button>' : '<span class="exp2-pill verified">✓ Memory</span>') +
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

    return '<div class="exp2-row"><div><div class="exp2-eyebrow">OPS BUSINESS JOURNAL</div>' +
      '<h1 class="exp2-h1">' + esc(t3('İşletme Günlüğü & Hatırlatıcılar', 'Business Journal & Reminders', 'Business-Journal & Erinnerungen')) + '</h1>' +
      '<p class="exp2-subtitle">' + esc(t3('Geçmiş kararlarınız, günlük notlarınız ve tekrarlanan hatırlatıcılarınız — varsayılan olarak size özel, izninizle OPS ile bağlantılı.', 'Past decisions, daily notes, and recurring reminders — private by default, opt-in for OPS AI context.', 'Ihre Notizen, Entscheidungen und Erinnerungen — standardmäßig privat.')) + '</p></div>' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' + modeTabs +
        '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" id="exp2-jrn-new-btn">+ ' + esc(t3('Tarihe Not Ekle', 'Add Note for Date', 'Notiz hinzufügen')) + '</button>' +
      '</div></div>' +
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

  // ── UX-209 .. UX-218: INSIGHTS HUB ──
  // ── UX-209 .. UX-218: INSIGHTS HUB (4-Group Category Explorer + Preserved All 11 Modules) ──
  var INSIGHT_GROUPS = [
    {
      id: 'finance',
      icon: '◈',
      title: function () { return t3('Finans', 'Finance', 'Finanzen'); },
      desc: function () { return t3('Net kâr, vergi rezervi ve yönetici raporları.', 'Net profit, Tax Vault & executive exports.', 'Nettogewinn, Steuer-Tresor & Berichte.'); },
      tabs: ['financial', 'tax', 'reports'],
    },
    {
      id: 'growth',
      icon: '↗',
      title: function () { return t3('Büyüme', 'Growth', 'Wachstum'); },
      desc: function () { return t3('Reklam ROAS, müşteri ağı ve pazar konumlaması.', 'Ad ROAS, customer network & benchmarks.', 'ROAS, Kundennetzwerk & Wettbewerb.'); },
      tabs: ['marketing', 'customer', 'market'],
    },
    {
      id: 'ops',
      icon: '⊞',
      title: function () { return t3('Operasyon', 'Operations', 'Betrieb'); },
      desc: function () { return t3('Ürün kârlılığı, ABC önceliği ve akıllı stok.', 'SKU unit economics, ABC tiers & restock.', 'SKU-Margen, ABC-Analyse & Bestand.'); },
      tabs: ['product', 'inventory'],
    },
    {
      id: 'decision',
      icon: '✦',
      title: function () { return t3('Karar Merkezi', 'Decision Hub', 'Entscheidungszentrum'); },
      desc: function () { return t3('Satış tahmini, indirim simülatörü ve 3D sahne.', 'Forecasting, pricing simulator & 3D stage.', 'Prognose, Rabatt-Simulator & 3D-Bühne.'); },
      tabs: ['forecasting', 'simulator', 'stage3d'],
    },
  ];
  function groupForDomain(dom) {
    for (var i = 0; i < INSIGHT_GROUPS.length; i++) {
      if (INSIGHT_GROUPS[i].tabs.indexOf(dom) >= 0) return INSIGHT_GROUPS[i].id;
    }
    return 'finance';
  }
  function renderInsights() {
    var activeGroupId = groupForDomain(STATE.insightDomain || 'financial');
    STATE.insightGroup = activeGroupId;
    var activeGroup = INSIGHT_GROUPS.find(function (g) { return g.id === activeGroupId; }) || INSIGHT_GROUPS[0];
    var allTabs = {
      financial: t3('Finansal Zekâ', 'Financial', 'Finanzen'),
      product: t3('Ürün Kârlılığı', 'Products', 'Produkte'),
      inventory: t3('Stok Zekâsı', 'Inventory', 'Bestand'),
      customer: t3('Müşteri Sadakati', 'Customers', 'Kunden'),
      marketing: t3('Pazarlama & ROAS', 'Marketing', 'Marketing'),
      market: t3('Pazar & Rekabet', 'Market', 'Markt'),
      forecasting: t3('Satış Görünümü', 'Forecasting', 'Prognose'),
      simulator: t3('What-if Simülatör', 'Simulator', 'Simulator'),
      tax: t3('Vergi & Kasa', 'Tax & Cash', 'Steuern'),
      reports: t3('Raporlar', 'Reports', 'Berichte'),
      stage3d: t3('3D İşletme Sahnesi', '3D Stage', '3D-Bühne'),
    };
    var bKpis = (STATE.bundle && STATE.bundle.kpis) || {};
    var groupKpiSummary = {
      finance: bKpis.net_profit !== null && bKpis.net_profit !== undefined ? fmtMoney(bKpis.net_profit) : t3('Kâr & Kasa', 'Profit & Vault', 'Gewinn'),
      growth: (STATE.bundle && STATE.bundle.connected) || (STATE.bundle && STATE.bundle.is_demo) ? t3('ROAS & Sadakat', 'ROAS & Cohort', 'ROAS & Kunden') : t3('Kanal Analizi', 'Channels', 'Kanäle'),
      ops: t3('SKU & Stok', 'SKU & Restock', 'SKU & Bestand'),
      decision: t3('30G Tahmin & 3D', 'Forecast & 3D', 'Prognose & 3D'),
    };

    var d = STATE.insightCache[STATE.insightDomain];
    if (STATE.insightDomain === 'stage3d') {
      d = {
        data_state: (STATE.bundle && STATE.bundle.is_demo) ? 'demo' : ((STATE.bundle && STATE.bundle.connected) ? 'live' : 'sample'),
        what_happened: t3('3D İşletme Sahnesi: Gelir, Net Kâr, Vergi Kasası ve Kanal Kuleleri interaktif görünümde hazır.', '3D Business Stage: Revenue, Net Profit, Tax Vault and Channel Towers active.', '3D-Geschäftsbühne: Umsatz, Gewinn, Steuer-Tresor und Kanaltürme interaktiv.'),
        why_it_matters: t3('Katları ve kuleleri tıklayarak rakamların ardındaki yapısal kâr dağılımını görebilirsiniz.', 'Click any floor or tower to inspect structural profit allocation.', 'Klicken Sie auf Ebenen oder Türme zur Detailansicht.'),
        recommended_action: t3('Düşük marjlı katmanları belirleyip Aksiyon Merkezi üzerinden görev oluşturun.', 'Identify thin-margin layers and queue a task in Action Center.', 'Identifizieren Sie schwache Margenschichten im Aktionszentrum.'),
        how_calculated: { source: 'live_profit + tax_summary + ads_summary', interactive_modes: ['Apartment Floors', 'Growth Ladder', '3D Vault', 'Channel Towers'] },
      };
    }

    var explorerHtml = '<div class="exp2-cat-explorer">' + INSIGHT_GROUPS.map(function (grp) {
      var isAct = grp.id === activeGroupId;
      return '<button type="button" class="exp2-cat-group' + (isAct ? ' active' : '') + '" data-ins-group="' + grp.id + '">' +
        '<div class="exp2-cat-group-top"><span>' + grp.icon + ' ' + esc(grp.title()) + '</span><span class="exp2-cat-group-kpi">' + esc(groupKpiSummary[grp.id] || '') + '</span></div>' +
        '<div class="exp2-cat-group-desc">' + esc(grp.desc()) + '</div>' +
      '</button>';
    }).join('') + '</div>';

    var tabsHtml = '<div class="exp2-subtabs" style="margin-top:4px">' + activeGroup.tabs.map(function (tid) {
      return '<button type="button" class="exp2-subtab' + (STATE.insightDomain === tid ? ' active' : '') + '" data-ins-tab="' + tid + '">' + esc(allTabs[tid] || tid) + '</button>';
    }).join('') + '</div>';

    var curMeta = getModuleMeta(STATE.insightDomain);
    var isCurPinned = getPins().indexOf(STATE.insightDomain) >= 0;
    var headerStrip = '<div class="exp2-row" style="margin-bottom:4px">' +
      '<div style="font-size:12.5px;color:var(--ops-muted)">' + esc(curMeta.desc) + '</div>' +
      (STATE.insightDomain !== 'stage3d'
        ? '<button type="button" class="exp2-pin-btn' + (isCurPinned ? ' pinned' : '') + '" data-pin-toggle="' + esc(STATE.insightDomain) + '">' + (isCurPinned ? '📌 ' + esc(t3('Sabitlendi', 'Pinned', 'Angeheftet')) : '☆ ' + esc(t3('Sabitle', 'Pin to Sidebar', 'Anheften'))) + '</button>'
        : '') +
    '</div>';

    var interpCard = d
      ? '<div class="exp2-card-soft-gold exp2-stack-sm">' +
          '<div class="exp2-row"><span class="exp2-eyebrow">' + esc(t3('SONUÇ & OPS ÖNERİSİ', 'RESULT & NEXT STEP', 'ERGEBNIS & EMPFEHLUNG')) + '</span>' + sourceBadge((STATE.bundle && STATE.bundle.is_demo) ? 'demo' : d.data_state) + '</div>' +
          '<div style="font-weight:700;font-size:15.5px">' + esc(d.what_happened) + '</div>' +
          '<div style="font-size:13px;color:var(--ops-muted)">' + esc(d.why_it_matters) + '</div>' +
          '<div style="font-size:13px;font-weight:600;color:var(--ops-ink)">→ ' + esc(d.recommended_action) + '</div>' +
          '<details><summary style="cursor:pointer;font-size:12px;color:var(--ops-gold);font-weight:600">' + esc(t3('Hesaplama yöntemi ve kanıt ayrıntıları (İsteğe bağlı)', 'Methodology & supporting numbers (Optional)', 'Berechnungsmethode & Details')) + '</summary>' +
            '<pre style="white-space:pre-wrap;font-size:11.5px;background:var(--ops-surface);color:var(--ops-ink);padding:10px;border-radius:12px;border:1px solid var(--ops-border);margin-top:8px">' + esc(JSON.stringify(d.how_calculated, null, 2)) + '</pre>' +
          '</details>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-ask-q="' + esc((curMeta.title || STATE.insightDomain) + ': ' + d.what_happened) + '">' + esc(t3('OPS Asistanına Sor →', 'Ask OPS →', 'OPS fragen →')) + '</button>' +
            '<button type="button" class="exp2-btn exp2-btn-secondary exp2-btn-sm" data-create-action-title="' + esc(curMeta.title + ': ' + String(d.recommended_action || '').slice(0, 60)) + '" data-create-action-cat="' + esc(STATE.insightDomain === 'tax' ? 'Risk' : 'Profit') + '" data-create-action-sug="' + esc(d.recommended_action || '') + '">+ ' + esc(t3('Tek Tıkla Aksiyon Al', 'Queue 1-Click Action', '1-Klick-Aktion')) + '</button>' +
          '</div>' +
        '</div>'
      : '<div class="exp2-card exp2-card-compact"><div class="exp2-skeleton" style="width:70%;margin-bottom:8px"></div><div class="exp2-skeleton" style="width:45%"></div></div>';

    // Interactive What-if Simulator (UX-216), Bank-Vault Tax Chamber (UX-217), 3D ROAS Towers (UX-213) & Customer Network (UX-212)
    var customTool = '';
    if (STATE.insightDomain === 'simulator') {
      var bKpi = (STATE.bundle && STATE.bundle.kpis) || {};
      if (!STATE.simTouched && Number(bKpi.expenses || 0) > 0) {
        STATE.simFixed = Math.round(Number(bKpi.expenses));
      }
      var p = Number(STATE.simPrice || 100);
      var c = Number(STATE.simCost || 60);
      var disc = Number(STATE.simDiscount || 0);
      var fix = Number(STATE.simFixed || 1500);
      var newP = p * (1 - disc / 100);
      var baseCM = p - c;
      var newCM = newP - c;
      var reqLift = (baseCM > 0 && newCM > 0) ? ((baseCM / newCM - 1) * 100) : null;
      var beUnits = newCM > 0 ? Math.ceil(fix / newCM) : null;
      customTool = '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><h3 style="margin:0;font-size:17px">' + esc(t3('OPS Fiyat, İndirim & Senaryo Simülatörü', 'OPS Pricing & Break-even Simulator', 'OPS Preis- & Szenariosimulator')) + '</h3><span class="exp2-pill">' + esc(STATE.simTouched ? t3('Manuel Ayar', 'Custom Inputs', 'Manuell') : t3('Defterden Ön-Dolduruldu', 'Auto-Prefilled', 'Vorausgefüllt')) + '</span></div>' +
        '<div class="exp2-grid-4">' +
          '<div><label style="font-size:12px">' + esc(t3('Satış Fiyatı', 'Unit Price', 'Verkaufspreis')) + '</label><input id="exp2-sim-price" type="number" class="exp2-input" value="' + p + '"/></div>' +
          '<div><label style="font-size:12px">' + esc(t3('Birim Değişken Maliyet', 'Unit Variable Cost', 'Stückkosten')) + '</label><input id="exp2-sim-cost" type="number" class="exp2-input" value="' + c + '"/></div>' +
          '<div><label style="font-size:12px">' + esc(t3('İndirim %', 'Discount %', 'Rabatt %')) + '</label><input id="exp2-sim-disc" type="number" min="0" max="80" class="exp2-input" value="' + disc + '"/></div>' +
          '<div><label style="font-size:12px">' + esc(t3('Sabit Gider / Hedef', 'Fixed Monthly Costs', 'Fixkosten')) + '</label><input id="exp2-sim-fixed" type="number" class="exp2-input" value="' + fix + '"/></div>' +
        '</div>' +
        '<div class="exp2-grid-4">' +
          '<div class="exp2-card exp2-card-compact"><div class="exp2-kpi-label">' + esc(t3('Mevcut Katkı Kârı', 'Current Unit Margin', 'Aktueller Deckungsbeitrag')) + '</div><div class="exp2-kpi-val">' + esc(fmtMoney(baseCM)) + '</div></div>' +
          '<div class="exp2-card exp2-card-compact"><div class="exp2-kpi-label">' + esc(t3('İndirim Sonrası', 'Post-Discount Margin', 'Nach Rabatt')) + '</div><div class="exp2-kpi-val" style="color:' + (newCM > 0 ? 'var(--ops-positive)' : 'var(--ops-critical)') + '">' + esc(fmtMoney(newCM)) + '</div></div>' +
          '<div class="exp2-card exp2-card-compact"><div class="exp2-kpi-label">' + esc(t3('Gereken Satış Artışı', 'Required Volume Lift', 'Nötige Mengensteigerung')) + '</div><div class="exp2-kpi-val">' + esc(reqLift !== null ? ('%' + reqLift.toFixed(1)) : t3('Kâr Erir', 'Unprofitable', 'Unrentabel')) + '</div></div>' +
          '<div class="exp2-card exp2-card-compact"><div class="exp2-kpi-label">' + esc(t3('Başabaş Adedi', 'Break-even Units', 'Break-even-Menge')) + '</div><div class="exp2-kpi-val">' + esc(beUnits !== null ? beUnits : '—') + '</div></div>' +
        '</div>' +
        '<p style="margin:0;font-size:12px;color:var(--ops-muted)">' + esc(t3('Not: Sabit birim maliyet varsayar; mevsimsellik gibi karıştırıcı değişkenleri hesaba katmaz.', 'Assumes constant unit variable cost; non-causal mathematical threshold check.', 'Nimmt konstante Stückkosten an; keine kausale Elastizitätsschätzung.')) + '</p>' +
      '</div>';
    } else if (STATE.insightDomain === 'tax' && d && d.metrics) {
      var tm = d.metrics || {};
      var hc = d.how_calculated || {};
      var tp = (tm.reserve_progress_pct !== null && tm.reserve_progress_pct !== undefined) ? Math.min(100, Math.max(0, Number(tm.reserve_progress_pct))) : 0;
      customTool = '<div class="exp2-card-obsidian">' +
        '<div style="display:flex;align-items:center;gap:28px;flex-wrap:wrap">' +
          '<div class="exp2-vault-chamber" aria-label="Bank Vault Fill Chamber">' +
            '<div class="exp2-vault-liquid" style="height:' + Math.max(8, tp) + '%"></div>' +
            '<div class="exp2-vault-center">' +
              '<div style="font-size:10px;letter-spacing:.14em;color:#F5E9CF">VAULT</div>' +
              '<div style="font-size:28px;font-weight:700" class="tabular-nums">%' + esc(tp.toFixed(0)) + '</div>' +
              '<div style="font-size:11px;color:#DCD3C1">' + esc(t3('Rezerv', 'Reserved', 'Reserviert')) + '</div>' +
            '</div>' +
          '</div>' +
          '<div style="flex:1;min-width:220px" class="exp2-stack-sm">' +
            '<div class="exp2-eyebrow">BANK-GRADE TAX VAULT · ' + esc(hc.jurisdiction || 'TR') + ' (' + esc(hc.tax_year || '2026') + ')</div>' +
            '<div class="exp2-grid-3">' +
              '<div><span style="color:#A8A090;font-size:12px">' + esc(t3('Tahmini Vergi Hedefi', 'Estimated Reserve Target', 'Geschätztes Steuerziel')) + '</span><div style="font-size:20px;font-weight:700" class="tabular-nums">' + esc(fmtMoney(tm.estimated_tax_due, tm.currency)) + '</div></div>' +
              '<div><span style="color:#A8A090;font-size:12px">' + esc(t3('Ayrılan Rezerv', 'Reserved Balance', 'Reserviert')) + '</span><div style="font-size:20px;font-weight:700;color:#C9963A" class="tabular-nums">' + esc(fmtMoney(tm.reserve_saved, tm.currency)) + '</div></div>' +
              '<div><span style="color:#A8A090;font-size:12px">' + esc(t3('Kalan İhtiyaç', 'Remaining Gap', 'Offene Lücke')) + '</span><div style="font-size:20px;font-weight:700" class="tabular-nums">' + esc(fmtMoney(tm.reserve_gap, tm.currency)) + '</div></div>' +
            '</div>' +
            '<div style="font-size:12px;color:#CFC7B5">' + esc(hc.limitation || '') + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    } else if (STATE.insightDomain === 'marketing' && d && d.metrics) {
      var mm = d.metrics || {};
      var chs = mm.channels || [];
      var maxSpend = Math.max(1, Number(mm.total_spend || 1));
      customTool = '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><h3 style="margin:0;font-size:16px">' + esc(t3('3D ROAS & Reklam Kuleleri', '3D ROAS & Channel Spend Towers', '3D ROAS- & Kanaltürme')) + '</h3><span class="exp2-pill live">Blended ROAS: ' + esc(mm.roas || '—') + '×</span></div>' +
        '<div class="exp2-roas-towers">' +
          (chs.length ? chs : [{ channel: 'meta', spend: 21000, roas: 3.6 }, { channel: 'google', spend: 10200, roas: 3.1 }]).map(function (c, i) {
            var pctH = Math.max(28, Math.min(115, Math.round((Number(c.spend || 0) / maxSpend) * 120) + 32));
            var grad = i === 0 ? 'linear-gradient(180deg,#F5E9CF,#C9963A)' : 'linear-gradient(180deg,#8CE0A8,#287A46)';
            return '<div class="exp2-tower-col">' +
              '<div style="font-size:11.5px;color:#FAF7F2;font-weight:700">' + esc(fmtMoney(c.spend)) + '</div>' +
              '<div class="exp2-tower-bar" style="height:' + pctH + 'px;background:' + grad + '">' + esc((c.roas || mm.roas || '3.0') + '×') + '</div>' +
              '<div style="font-size:11px;color:#B8B1A3;text-transform:uppercase;letter-spacing:.08em">' + esc(c.channel) + '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';
    } else if (STATE.insightDomain === 'customer' && d && d.metrics) {
      var cm = d.metrics || {};
      customTool = '<div class="exp2-card-obsidian">' +
        '<div class="exp2-row" style="margin-bottom:10px">' +
          '<div><div class="exp2-eyebrow">' + esc(t3('OPS MÜŞTERİ AĞI', 'OPS CUSTOMER NETWORK', 'KUNDENNETZWERK')) + '</div><h3 style="margin:2px 0;font-size:17px">' + esc(t3('Müşteri Ağı & Sadakat Kümeleri', 'Customer Loyalty Cluster Topology', 'Kundennetzwerk-Topologie')) + '</h3></div>' +
          '<span class="exp2-pill" style="background:rgba(201,150,58,.2);border-color:#C9963A;color:#F5E9CF">' + esc((cm.total_customers || 0) + ' ' + t3('Müşteri', 'Customers', 'Kunden')) + '</span>' +
        '</div>' +
        '<svg viewBox="0 0 600 210" style="width:100%;max-height:210px;display:block" role="img" aria-label="Customer Network Graph">' +
          '<line x1="300" y1="105" x2="120" y2="55" stroke="#4BA96B" stroke-width="2" stroke-opacity="0.7"/>' +
          '<line x1="300" y1="105" x2="480" y2="55" stroke="#60A5FA" stroke-width="2" stroke-opacity="0.7"/>' +
          '<line x1="300" y1="105" x2="135" y2="165" stroke="#D4A248" stroke-width="2" stroke-opacity="0.7"/>' +
          '<line x1="300" y1="105" x2="465" y2="165" stroke="#E06B64" stroke-width="2" stroke-opacity="0.7"/>' +
          '<circle cx="120" cy="55" r="24" fill="#287A46" stroke="#8CE0A8" stroke-width="2"/><text x="120" y="59" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">' + esc(t3('Sadık', 'Loyal', 'Loyal')) + '</text>' +
          '<circle cx="480" cy="55" r="22" fill="#2563EB" stroke="#93C5FD" stroke-width="2"/><text x="480" y="59" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">' + esc(t3('Aktif', 'Active', 'Aktiv')) + '</text>' +
          '<circle cx="135" cy="165" r="22" fill="#B7791F" stroke="#F5E9CF" stroke-width="2"/><text x="135" y="169" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">' + esc(t3('Yeni', 'New', 'Neu')) + '</text>' +
          '<circle cx="465" cy="165" r="20" fill="#B83C36" stroke="#FCA5A5" stroke-width="2"/><text x="465" y="169" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">' + esc(t3('Risk', 'Risk', 'Risiko')) + '</text>' +
          '<circle cx="300" cy="105" r="38" fill="#141310" stroke="#C9963A" stroke-width="3"/><text x="300" y="102" text-anchor="middle" fill="#FAF7F2" font-size="14" font-weight="700">OPS.</text><text x="300" y="118" text-anchor="middle" fill="#C9963A" font-size="9">STORE HUB</text>' +
        '</svg>' +
      '</div>';
    } else if ((STATE.insightDomain === 'product' || STATE.insightDomain === 'inventory') && d && d.metrics) {
      var im = d.metrics || {};
      var abc = (d.how_calculated && d.how_calculated.abc_pareto) || {};
      var abcItems = abc.items || [];
      customTool = '<div class="exp2-card exp2-stack-sm">' +
        '<div class="exp2-row"><h3 style="margin:0;font-size:16px">' + esc(STATE.insightDomain === 'product' ? t3('Öncelikli Ürünler & Kârlılık', 'Product Priorities', 'Produktprioritäten') : t3('Akıllı Stok Koruması & Yeniden Stok', 'Inventory Protection & Smart Restock', 'Bestandsschutz & Nachbestellung')) + '</h3>' +
        '<span class="exp2-pill">SKUs: ' + esc(im.sku_count || 0) + ' · Critical: ' + esc(im.critical_stock_skus || 0) + '</span></div>' +
        (abcItems.length ? '<div class="exp2-table-wrap"><table class="exp2-table"><thead><tr><th>SKU</th><th>ABC Tier</th><th>Revenue</th><th>Share %</th></tr></thead><tbody>' +
          abcItems.slice(0, 10).map(function (it) {
            return '<tr><td><b>' + esc(it.sku) + '</b></td><td><span class="exp2-pill">' + esc(it.abc_tier) + '</span></td><td class="tabular-nums">' + esc(fmtMoney(it.revenue)) + '</td><td class="tabular-nums">' + esc(it.revenue_share_pct) + '%</td></tr>';
          }).join('') +
        '</tbody></table></div>' : '<p style="margin:0;color:var(--ops-muted)">' + esc(t3('Henüz senkronize SKU satırı yok.', 'No synced SKU records yet.', 'Noch keine synchronisierten SKU-Daten.')) + '</p>') +
      '</div>';
    } else if (STATE.insightDomain === 'stage3d') {
      customTool = '<div id="exp2-3d-slot"></div>';
    }
    return '<div><div class="exp2-eyebrow">' + esc(t3('ANALİZ & KARAR MERKEZİ', 'INTELLIGENCE SUITE', 'ANALYSE-SUITE')) + '</div>' +
      '<h1 class="exp2-h1">' + esc(t3('İş Zekâsı & Operasyonel Analizler', 'Operational & Financial Intelligence', 'Betriebliche & finanzielle Intelligenz')) + '</h1></div>' +
      explorerHtml + tabsHtml + headerStrip + interpCard + customTool + '<div id="exp2-legacy-slot"></div>';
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
        '<div><div class="exp2-eyebrow">OPS CIRCLE · MISSIONS</div>' +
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
              '<button type="button" class="exp2-btn exp2-btn-sm ' + (p.liked_by_me ? 'exp2-btn-primary' : '') + '" data-circle-react="like" data-post-id="' + esc(p.id) + '">♥ ' + esc(p.likes_count || 0) + '</button>' +
              '<button type="button" class="exp2-btn exp2-btn-sm ' + (p.saved_by_me ? 'exp2-btn-primary' : '') + '" data-circle-react="save" data-post-id="' + esc(p.id) + '">🔖 ' + esc(p.saves_count || 0) + '</button>' +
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
            '<button type="button" class="exp2-btn exp2-btn-sm ' + (joined ? 'exp2-btn-primary' : '') + '" data-circle-join-ch="' + esc(ch.id) + '">' + esc(joined ? t3('Katıldın ✓', 'Joined ✓', 'Dabei ✓') : t3('İsteğe Bağlı Katıl', 'Join Challenge', 'Teilnehmen')) + '</button>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>';

    return '<div class="ops-circle2-shell">' +
      '<div><div class="exp2-eyebrow">OPS CIRCLE 2.0</div>' +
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

    return '<div><div class="exp2-eyebrow">SETTINGS & CONNECTIONS</div>' +
      '<h1 class="exp2-h1">' + esc(t3('Ayarlar & Mağaza Sağlığı', 'Settings & Integrations', 'Einstellungen & Integrationen')) + '</h1></div>' +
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
              ? b.daily_brief.items.map(function (i) { return '<div>• <b>' + esc(i.title) + '</b> — ' + esc(i.next_action) + '</div>'; }).join('')
              : esc(t3('Okunmamış bildirim yok.', 'No new notifications.', 'Keine Benachrichtigungen.'))) +
          '</div>' +
        '</div>'
      : '';

    var html = '';
    if (STATE.view === 'overview') html = renderOverview(b);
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
        document.documentElement.removeAttribute('data-theme');
        localStorage.removeItem('ops-theme');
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
