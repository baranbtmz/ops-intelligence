/* The OPS home inside Shopify Admin (page: shopify_home.py).
 * It feeds the product's own 3D building and mind map (visual-3d.js) with this store's figures and opens every module inside the
 * Shopify frame. A figure that did not arrive says "no data"; it is never shown as zero.
 */
(() => {
  // Some browsers refuse storage inside a frame; the shared drawings read it directly, so give them a stand-in for this visit.
  ['localStorage', 'sessionStorage'].forEach((name) => {
    try { window[name].setItem('__ops', '1'); window[name].removeItem('__ops'); } catch (_) {
      const m = new Map();
      try { Object.defineProperty(window, name, { configurable: true, value: { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } } }); } catch (e) { /* nothing left to try */ }
    }
  });

  const S = window.OPS_SHOPIFY, $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const lang = () => document.documentElement.lang;
  const locale = () => ({ tr: 'tr-TR', de: 'de-DE' }[lang()] || 'en-US');
  const t = (k) => (S.texts[lang()] || S.texts.en)[k] || S.texts.en[k] || k;
  const icon = (n) => window.OPS_DESIGN.icon(n);
  const count = (v) => (num(v) === null ? t('noData') : num(v).toLocaleString(locale()));
  function money(v, cur) {
    if (num(v) === null) return t('noData');
    if (!cur) return num(v).toLocaleString(locale(), { maximumFractionDigits: 2 });
    const digits = Math.abs(v) >= 1000 ? 0 : 2;
    try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: digits }).format(v); } catch (_) { return `${count(v)} ${cur}`; }
  }
  // Server sentences carry amounts as "54,280 TRY" or "54.280 TRY"; show them like the figures next to them.
  // A separator is a decimal point only when it cannot be a thousands group.
  const amount = (n) => (/^\d{1,3}([.,]\d{3})+$/.test(n) ? Number(n.replace(/[.,]/g, '')) : (/^\d+([.,]\d+)?$/.test(n) ? Number(n.replace(',', '.')) : NaN));
  const sentence = (s) => String(s ?? '').replace(/(\d(?:[\d.,]*\d)?)\s?\(?(TRY|USD|EUR|GBP)\b\)?/g, (m, n, c) => (Number.isFinite(amount(n)) ? money(amount(n), c) : m));

  /* ── What visual-3d.js expects from its page ── */
  const state = { bundle: null, goalElsewhere: true };
  let ads = null, mode = 'loading', stale = false, overviewRun = 0, checkRun = null, stopSteps = () => {}, result = { kind: 'idle' };
  window.opsLanguage = lang;
  window.opsFx = { currency: () => state.bundle?.currency || '', convert: (n, from, to) => (from === to ? n : null), format: (n, c) => money(n, c) };
  window.opsGetAdsSnapshot = () => ads;
  window.opsMyOps = () => ({ name: state.bundle?.business_name || '', logoData: state.bundle?.business_logo || '' });
  window.go = (page) => window.openOpsDashboard(page);
  window.OPS_EXP2 = { state, navigate: (view, o) => window.openOpsDashboard({ financial: 'finance', product: 'sku-profit', customer: 'customers', marketing: 'ads', inventory: 'inventory', forecasting: 'insights', simulator: 'simulator', market: 'benchmark' }[o?.insightDomain] || view) };

  /* ── Talking to the server ── */
  async function post(path, body, ms) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (window.shopify && typeof shopify.idToken === 'function') headers.Authorization = `Bearer ${await shopify.idToken()}`;
      const res = await fetch(path, { method: 'POST', headers, signal: stop.signal, body: JSON.stringify({ shop: S.shop, app_token: S.appToken, lang: lang(), ...body }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) { const err = new Error(window.readApiError(data, '')); err.status = res.status; throw err; }
      return data;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error(t('timeout'));
      if (e.name === 'TypeError') throw new Error('');
      throw e;
    } finally { clearTimeout(timer); }
  }
  // The page's own pass lasts half an hour. After that it asks Shopify again instead of failing.
  const opened = Date.now();
  const expired = (e) => { if (e.status !== 401 || Date.now() - opened < 25 * 60000) return false; const u = new URL(location.href); u.searchParams.delete('session'); location.replace(u); return true; };

  async function loadOverview() {
    const mine = ++overviewRun;
    if (!state.bundle) { mode = 'loading'; paint(); }
    try {
      const d = await post('/shopify/app/overview', {}, 60000);
      if (mine !== overviewRun) return;
      state.bundle = d.bundle; ads = d.ads || null; stale = false;
      if (num(d.bundle.kpis?.orders) === 0) d.bundle.kpis.margin_pct = null; // a share of no sales is unknown, not 0%
      mode = d.bundle.sync_error || !d.bundle.connected ? 'error' : (num(d.bundle.kpis?.total_orders ?? d.bundle.kpis?.orders) === 0 ? 'empty' : 'live');
    } catch (e) {
      if (mine !== overviewRun || expired(e)) return;
      if (window.OPS_LEAVING && !e.status && !e.message) return; // cancelled because a module is opening: no error on the way out
      // A refresh that fails (Safari also cancels it when a module is opened) does not take away figures already read.
      if (state.bundle && mode !== 'error') stale = true; else mode = 'error';
    }
    paint();
    document.dispatchEvent(new Event('ops-bundle-updated'));
  }

  /* ── Drawing ── */
  function kpi(o) {
    const has = o.value !== null, up = o.delta > 0;
    const delta = has && o.delta ? `<span class="od-delta ${up ? 'up' : 'down'}">${icon(up ? 'up' : 'down')}${esc(o.points ? `${Math.abs(o.delta).toLocaleString(locale(), { maximumFractionDigits: 1 })} ${t('points')}` : window.OPS_DESIGN.pct(Math.abs(o.delta)))}</span>${esc(t('vsPrevious'))}` : '';
    return `<button type="button" class="od-kpi${has ? '' : ' na'}" data-fam="${o.fam}" data-open="${o.open}"><span class="od-kpi-top">${esc(o.label)}</span><span class="exp2-kpi-val">${esc(has ? o.text : t('noData'))}</span><span class="od-kpi-foot"><span>${delta || esc(o.note || '')}</span></span></button>`;
  }
  // A figure the package does not include names the package that opens it; the server sends none of it.
  const closedKpi = (o, plan) => `<button type="button" class="od-kpi od-kpi-door" data-fam="${o.fam}" data-open="${o.open}"><span class="od-kpi-top">${esc(o.label)}</span><span class="exp2-kpi-val">${esc(window.OPS_PLANS?.plans?.[plan]?.name || plan[0].toUpperCase() + plan.slice(1))}</span><span class="od-kpi-foot"><span>${esc(t('opensWith'))}</span></span></button>`;
  function paint() {
    const b = state.bundle, k = b?.connected ? b.kpis || {} : {}, cur = b?.currency, pct = window.OPS_DESIGN.pct;
    $('sh-status').dataset.t = { loading: 'heroLoading', live: 'heroLive', empty: 'heroEmpty', error: 'heroError' }[mode];
    $('sh-status').textContent = t($('sh-status').dataset.t);
    $('sh-retry').hidden = mode !== 'error' && !stale;
    const box = $('sh-kpis'), shut = b?.rights?.closed || {}, profitKpi = (o) => (shut.profit ? closedKpi(o, shut.profit) : kpi(o));
    box.setAttribute('aria-busy', String(mode === 'loading'));
    box.innerHTML = mode === 'loading' ? '<div class="od-kpi"><div class="sh-wait"></div></div>'.repeat(4) : [
      kpi({ label: t('kRevenue'), value: num(k.revenue), text: money(k.revenue, cur), delta: num(k.revenue_delta_pct), fam: 'products', open: 'finance' }),
      profitKpi({ label: t('kProfit'), value: num(k.net_profit), text: money(k.net_profit, cur), delta: num(k.profit_delta_pct), fam: 'finance', open: 'finance' }),
      profitKpi({ label: t('kMargin'), value: num(k.margin_pct), text: pct(k.margin_pct), delta: num(k.margin_delta_pp), points: true, fam: 'finance', open: 'finance' }),
      kpi({ label: t('kOrders'), value: num(k.orders), text: count(k.total_orders ?? k.orders), note: num(k.total_orders) > num(k.orders) ? `${t('notRefunded')}: ${count(k.orders)}` : '', fam: 'customers', open: 'customers' }),
    ].join('');
    $('sh-kpi-note').hidden = !(b?.connected && cur); $('sh-kpi-note').textContent = t(b?.rights?.window_days ? 'kpiNoteMonth' : 'kpiNote').replace('{cur}', cur || '');

    const steps = (mode === 'live' || mode === 'empty') && Array.isArray(b?.steps) ? b.steps : [];
    if (mode !== 'loading') {
      $('sh-next').innerHTML = steps.length ? `<ol class="od-next">${steps.map((s) => {
        const page = { tax: ['tax', 'tax'], inventory: ['inventory', 'inventory'], 'sku-profit': ['products', 'product'], ads: ['marketing', 'marketing'], customers: ['customers', 'customer'] }[s.page] || ['finance', 'financial'];
        return `<li><button type="button" data-fam="${page[0]}" data-open="${esc(s.page || 'actions')}"><span class="od-badge">${icon(page[1])}</span><span class="od-grow"><b>${esc(sentence(s.title))}</b><small>${esc(sentence(s.why))}</small></span>${icon('chevron')}</button></li>`;
      }).join('')}</ol>` : `<p class="od-empty">${esc(t('nextEmpty'))}</p>`;
    }
    document.querySelectorAll('[data-open]').forEach((el) => { el.onclick = () => window.openOpsDashboard(el.dataset.open); });
    paintStore(); paintResult(); paintLink();
  }
  const fill = (key, o) => Object.entries(o).reduce((s, [k, v]) => s.replace(`{${k}}`, v), t(key));
  function when(iso) {
    const d = new Date(iso || '');
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  }
  // What OPS has read so far. A figure that was not read keeps the plain "can be read".
  function paintStore() {
    const f = (mode === 'live' || mode === 'empty') && state.bundle?.facts || {}, n = (k) => num(f[k]);
    const put = (id, text) => { const el = $(`sh-src-${id}`); if (!el.closest('.off')) el.textContent = text ?? t('canRead'); };
    const known = (k) => (n(k) === null ? null : count(n(k)));
    put('orders', known('orders')); put('products', known('products')); put('customers', known('customers'));
    put('inventory', n('stock_out') === null || n('stock_low') === null || !n('products') ? null : n('stock_out') && n('stock_low') ? fill('stockBoth', { n: count(n('stock_out') + n('stock_low')) }) : n('stock_out') ? fill('stockOut', { n: count(n('stock_out')) }) : n('stock_low') ? fill('stockLow', { n: count(n('stock_low')) }) : n('stock_unknown') ? fill('stockUnknown', { n: count(n('stock_unknown')) }) : t('stockFine'));
    $('sh-read-at').textContent = when(f.read_at) ? fill('readAt', { t: when(f.read_at) }) : '';
    document.querySelector('.sh-usage u').style.width = `${Math.min(100, S.used / S.limit * 100)}%`;
    $('sh-left').textContent = count(Math.max(0, S.limit - S.used));
    document.querySelectorAll('[data-check-cost]').forEach((el) => { el.textContent = S.used < S.limit ? fill('cost', { c: S.checkCost, n: count(S.limit - S.used) }) : t('costOut'); });
    $('sh-used').textContent = fill('usage', { n: count(S.used), m: count(S.limit) });

    const path = $('sh-path'), all = n('cost_items'), est = n('estimated_costs'), orders = n('orders');
    path.hidden = !all || est === null || orders === null;
    if (path.hidden) return;
    const real = Math.max(0, all - est);
    const steps = [[1, t('pStore')], [1, fill('pProducts', { n: count(n('products')) })], [real / all, fill('pCosts', { n: count(real), m: count(all) })], [orders > 0 ? 1 : 0, orders > 0 ? fill('pOrders', { n: count(orders) }) : t('pFirst')]];
    path.innerHTML = `<h2>${esc(t('pathHead'))}</h2><ol>${steps.map(([part, text]) => `<li class="${part >= 1 ? 'done' : ''}"><i><u style="width:${Math.round(part * 100)}%"></u></i><span>${part >= 1 ? icon('check') : ''}${esc(text)}</span></li>`).join('')}</ol>`;
  }
  function score(value, label, noOrders) {
    return noOrders ? `<h4>${esc(t('noScore'))}</h4><p>${esc(t('noScoreCopy'))}</p>` : `<div class="sh-score">${window.OPS_DESIGN.ring(value, value === null ? '–' : String(value))}<span><b>${esc(label)}</b><small>${value === null ? esc(t('noData')) : `${esc(value)}/100`}</small></span></div>`;
  }
  function paintResult() {
    const box = $('result'), r = result;
    $('sh-check').disabled = r.kind === 'busy';
    if (r.kind !== 'busy') stopSteps();
    if (r.kind === 'idle') {
      const last = num(S.lastScore), at = when(S.lastCheckAt);
      const list = `<ul class="sh-looks">${[['financial', 'kRevenue'], ['customer', 'aov'], ['inventory', 'critical'], ['shield', 'health']].map(([i, k]) => `<li>${icon(i)}${esc(t(k))}</li>`).join('')}</ul>`;
      box.innerHTML = `${last === null ? `<h4>${esc(t('resTitle'))}</h4>` : score(last, t('health'), mode === 'empty')}${last !== null && at ? `<p>${esc(fill('checkedAt', { t: at }))}</p>` : ''}<p>${esc(t('resCopy'))}</p>${last === null ? list : ''}`;
    } else if (r.kind === 'busy') {
      box.innerHTML = `<h4>${esc(t('checking'))}</h4><p>${esc(t('checkingCopy'))}</p><div class="sh-steps"></div>`;
      stopSteps(); stopSteps = window.OPS_DESIGN.steps(box.querySelector('.sh-steps'), () => post('/shopify/app/analyze/step', { request_id: r.id }, 8000), r.at);
    } else if (r.kind === 'failed') {
      box.innerHTML = `<h4>${esc(t('checkFailed'))}</h4><p>${esc(r.message)}</p><p>${esc(t('checkFailedCopy'))}</p>`;
    } else {
      const d = r.data, rev = d.metrics?.revenue || {}, cur = d.currency || (state.bundle?.connected ? state.bundle.currency : ''), value = num(d.analysis?.overall_health_score);
      const notes = (Array.isArray(d.analysis?.findings) ? d.analysis.findings : []).filter((f) => f && f.title).slice(0, 3);
      const fig = (label, v) => `<div><span>${esc(label)}</span><b>${esc(v)}</b></div>`;
      box.innerHTML = `${score(value, t('health'), num(rev.orders) === 0)}
        <p>${esc(sentence(d.analysis?.executive_summary))}</p>${d.warning ? `<p class="sh-warn">${esc(d.warning)}</p>` : ''}
        ${notes.length ? `<ul class="sh-notes">${notes.map((f) => `<li class="${f.severity === 'critical' ? 'bad' : f.severity === 'warning' ? 'warn' : ''}"><b>${esc(sentence(f.title))}</b><span>${esc(sentence(f.recommendation || f.root_cause))}</span></li>`).join('')}</ul>` : ''}
        <div class="sh-figs">${fig(t('kRevenue'), money(rev.total, cur))}${fig(t('kOrders'), count(rev.orders))}${fig(t('products'), count(d.record_counts?.products))}${fig(t('aov'), money(rev.aov, cur))}${fig(t('critical'), count(d.metrics?.inventory?.critical_count))}</div>
        <button type="button" class="exp2-btn exp2-btn-sm" data-open="sku-profit">${esc(t('openProducts'))}</button>`;
      box.querySelector('[data-open]').onclick = () => window.openOpsDashboard('sku-profit');
    }
  }

  /* ── One workspace for several stores: the code comes from the other workspace, Shopify confirms this store ── */
  const link = { step: '', error: '', code: '', found: null };
  function paintLink() {
    const box = $('sh-link'), L = S.link;
    if (!box || !L) return;
    const typing = box.querySelector('input');
    if (typing) link.code = typing.value; // a repaint while figures load must not empty the field
    const focused = typing && document.activeElement === typing;
    const p = (text, cls = 'sh-sub') => `<p class="${cls}">${esc(text)}</p>`;
    const btn = (act, key, cls = '') => `<button type="button" class="exp2-btn ${cls}" data-link="${act}">${esc(t(key))}</button>`;
    const stores = (list) => (list.length ? p(fill('linkStores', { list: list.join(', ') }), 'od-note') : '');
    const wrong = link.error ? `<p class="sh-notice" role="alert">${esc(link.error)}</p>` : '';
    if (link.step === 'busy') box.innerHTML = p(t(link.text));
    else if (L.state === 'linked') box.innerHTML = p(fill('linkOn', { name: L.name })) + stores(L.stores) + wrong + (link.step === 'out' ? p(t('linkOutAsk'), 'od-note') : '') + `<div class="sh-row sh-link-row">${link.step === 'out' ? btn('leave', 'linkOutYes') + btn('cancel', 'linkCancel', 'exp2-btn-tertiary') : btn('ask', 'linkOut')}</div>`;
    else if (L.state === 'holds') box.innerHTML = p(fill('linkHolds', { name: L.name })) + stores(L.stores);
    else if (link.step === 'found') box.innerHTML = `<h3 class="exp2-h3">${esc(fill('linkFound', { name: link.found.workspace }))}</h3>` + stores(link.found.stores) + p(fill('linkRoom', { n: count(link.found.used), m: count(link.found.room) }), 'od-note') + p(t('linkWarn'), 'od-note') + wrong + `<div class="sh-row sh-link-row">${btn('join', 'linkConfirm', 'exp2-btn-primary')}${btn('cancel', 'linkCancel', 'exp2-btn-tertiary')}</div>`;
    else box.innerHTML = p(t('linkSub')) + wrong + `<form class="sh-row sh-link-row"><label class="sh-vh" for="sh-link-code">${esc(t('linkCode'))}</label><input id="sh-link-code" class="exp2-input" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="XXXXX-XXXXX" value="${esc(link.code)}"><button type="submit" class="exp2-btn">${esc(t('linkCheck'))}</button></form>` + p(t('linkWhere'), 'od-note');
    const form = box.querySelector('form');
    if (form) form.onsubmit = (e) => { e.preventDefault(); link.code = box.querySelector('input').value.trim(); if (link.code) send('/shopify/app/link', { code: link.code }, 'linkChecking'); else box.querySelector('input').focus(); };
    if (focused && form) box.querySelector('input').focus();
    box.querySelectorAll('[data-link]').forEach((el) => { el.onclick = () => ({
      ask: () => step('out'), cancel: () => { link.code = ''; step(''); },
      join: () => send('/shopify/app/link', { code: link.code, confirm: true }, 'linkMoving'),
      leave: () => send('/shopify/app/unlink', {}, 'linkOuting'),
    })[el.dataset.link](); });
  }
  const step = (next, error = '') => { link.step = next; link.error = error; paintLink(); };
  async function send(path, body, text) {
    link.text = text; step('busy');
    try {
      const d = await post(path, body, 60000);
      if (d.linked === false) { link.found = d; step('found'); return; }
      // The store now belongs to another workspace, so the page starts again with a new pass from Shopify.
      const u = new URL(location.href); ['session', 'billing_return'].forEach((k) => u.searchParams.delete(k)); location.replace(u);
    } catch (e) { if (!expired(e)) step('', e.message || t('linkFailed')); }
  }

  /* ── Buttons on the page ── */
  const toast = (text, isError) => { try { if (window.shopify && shopify.toast) shopify.toast.show(text, { isError }); } catch (_) { /* the result is on the page as well */ } };
  window.runAnalysis = () => {
    if (checkRun) return checkRun;
    const id = crypto.randomUUID();
    result = { kind: 'busy', id, at: Date.now() }; paintResult();
    $('sync-card').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    checkRun = post('/shopify/app/analyze', { request_id: id }, 150000).then((data) => {
      result = { kind: 'done', data }; if (data.counted) { S.used += 1; paintStore(); } toast(t('checkDone'), false); loadOverview();
    }).catch((e) => {
      if (expired(e)) return;
      result = { kind: 'failed', message: e.message || t('heroError') }; toast(t('checkFailed'), true);
    }).finally(() => { checkRun = null; paintResult(); });
    return checkRun;
  };
  // Shopify's own pages (permissions, plans) cannot be shown inside the frame.
  const leaveShopifyFrame = (url) => { try { if (window.top && window.top !== window) { window.top.location.href = url; return; } } catch (_) { /* fall through */ } location.href = url; };
  window.reinstallPermissions = () => leaveShopifyFrame(S.installUrl);
  window.startBilling = async (plan) => {
    const note = $('sh-bill-note'); note.textContent = t('billOpening');
    try { leaveShopifyFrame((await post('/shopify/app/billing', { plan }, 45000)).confirmation_url); } catch (e) { if (!expired(e)) note.textContent = `${t('billFailed')} ${e.message}`; }
  };

  function setLang(next) {
    document.documentElement.lang = next;
    localStorage.setItem('ops-language', next);
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    $('embLang').value = next;
    const sample = new URL($('sh-sample').href); sample.searchParams.set('lang', next); $('sh-sample').href = sample;
  }
  window.addEventListener('pageshow', (e) => { if (e.persisted) { window.OPS_LEAVING = false; loadOverview(); } }); // back from a module
  window.OPS_SHOPIFY_START = () => {
    try { sessionStorage.removeItem('ops-boot'); } catch (_) { /* only a counter */ }
    document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
    // OPS opens in the admin's language. Only a language picked here is remembered, and only for the admin language it was picked in,
    // so an earlier opening in another language never decides how OPS opens now.
    const [admin, picked] = String(localStorage.getItem('ops-embedded-choice') || '').split(':');
    setLang(admin === S.lang && S.texts[picked] ? picked : S.lang);
    $('embLang').onchange = (e) => { localStorage.setItem('ops-embedded-choice', `${S.lang}:${e.target.value}`); setLang(e.target.value); paint(); document.dispatchEvent(new Event('ops-language-change')); loadOverview(); };
    $('sh-retry').onclick = loadOverview;
    paint();
    document.dispatchEvent(new Event('ops-language-change'));
    loadOverview();
  };
})();
