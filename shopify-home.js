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
  let ads = null, mode = 'loading', overviewRun = 0, checkRun = null, result = { kind: 'idle' };
  window.opsLanguage = lang;
  window.opsFx = { currency: () => state.bundle?.currency || '', convert: (n, from, to) => (from === to ? n : null), format: (n, c) => money(n, c) };
  window.opsGetAdsSnapshot = () => ads;
  window.opsMyOps = () => ({ name: state.bundle?.business_name || '' });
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
      state.bundle = d.bundle; ads = d.ads || null;
      mode = d.bundle.sync_error || !d.bundle.connected ? 'error' : (num(d.bundle.kpis?.orders) === 0 ? 'empty' : 'live');
    } catch (e) {
      if (mine !== overviewRun || expired(e)) return;
      mode = 'error';
    }
    paint();
    document.dispatchEvent(new Event('ops-bundle-updated'));
  }

  /* ── Drawing ── */
  function kpi(o) {
    const has = o.value !== null, up = o.delta > 0;
    const delta = has && o.delta ? `<span class="od-delta ${up ? 'up' : 'down'}">${icon(up ? 'up' : 'down')}${esc(o.points ? `${Math.abs(o.delta).toLocaleString(locale(), { maximumFractionDigits: 1 })} ${t('points')}` : window.OPS_DESIGN.pct(Math.abs(o.delta)))}</span>${esc(t('vsPrevious'))}` : '';
    return `<button type="button" class="od-kpi${has ? '' : ' na'}" data-fam="${o.fam}" data-open="${o.open}"><span class="od-kpi-top">${esc(o.label)}</span><span class="exp2-kpi-val">${esc(has ? o.text : t('noData'))}</span><span class="od-kpi-foot"><span>${delta}</span></span></button>`;
  }
  function paint() {
    const b = state.bundle, k = b?.connected ? b.kpis || {} : {}, cur = b?.currency, pct = window.OPS_DESIGN.pct;
    $('sh-status').dataset.t = { loading: 'heroLoading', live: 'heroLive', empty: 'heroEmpty', error: 'heroError' }[mode];
    $('sh-status').textContent = t($('sh-status').dataset.t);
    $('sh-retry').hidden = mode !== 'error'; $('sh-sample').hidden = mode !== 'empty';
    const box = $('sh-kpis');
    box.setAttribute('aria-busy', String(mode === 'loading'));
    box.innerHTML = mode === 'loading' ? '<div class="od-kpi"><div class="sh-wait"></div></div>'.repeat(4) : [
      kpi({ label: t('kRevenue'), value: num(k.revenue), text: money(k.revenue, cur), delta: num(k.revenue_delta_pct), fam: 'products', open: 'finance' }),
      kpi({ label: t('kProfit'), value: num(k.net_profit), text: money(k.net_profit, cur), delta: num(k.profit_delta_pct), fam: 'finance', open: 'finance' }),
      kpi({ label: t('kMargin'), value: num(k.margin_pct), text: pct(k.margin_pct), delta: num(k.margin_delta_pp), points: true, fam: 'finance', open: 'finance' }),
      kpi({ label: t('kOrders'), value: num(k.orders), text: count(k.orders), fam: 'customers', open: 'customers' }),
    ].join('');
    $('sh-kpi-note').hidden = !(b?.connected && cur); $('sh-kpi-note').textContent = t('kpiNote').replace('{cur}', cur || '');

    const steps = (mode === 'live' || mode === 'empty') && Array.isArray(b?.steps) ? b.steps : [];
    if (mode !== 'loading') {
      $('sh-next').innerHTML = steps.length ? `<ol class="od-next">${steps.map((s) => {
        const page = { tax: ['tax', 'tax'], inventory: ['inventory', 'inventory'], 'sku-profit': ['products', 'product'], ads: ['marketing', 'marketing'], customers: ['customers', 'customer'] }[s.page] || ['finance', 'financial'];
        return `<li><button type="button" data-fam="${page[0]}" data-open="${esc(s.page || 'actions')}"><span class="od-badge">${icon(page[1])}</span><span class="od-grow"><b>${esc(sentence(s.title))}</b><small>${esc(sentence(s.why))}</small></span>${icon('chevron')}</button></li>`;
      }).join('')}</ol>` : `<p class="od-empty">${esc(t('nextEmpty'))}</p>`;
    }
    document.querySelectorAll('[data-open]').forEach((el) => { el.onclick = () => window.openOpsDashboard(el.dataset.open); });
    paintResult();
  }
  function paintResult() {
    const box = $('result'), r = result;
    $('sh-check').disabled = r.kind === 'busy';
    if (r.kind === 'idle') {
      box.innerHTML = num(S.lastScore) === null ? `<h3>${esc(t('resTitle'))}</h3><p>${esc(t('resCopy'))}</p>` : `<div class="sh-score"><b>${esc(S.lastScore)}/100</b><span>${esc(t('lastCheck'))}</span></div><p>${esc(t('resCopy'))}</p>`;
    } else if (r.kind === 'busy') {
      box.innerHTML = `<h3>${esc(t('checking'))}</h3><p>${esc(t('checkingCopy'))}</p><div class="sh-wait" style="margin-top:14px"></div>`;
    } else if (r.kind === 'failed') {
      box.innerHTML = `<h3>${esc(t('checkFailed'))}</h3><p>${esc(r.message)}</p><p>${esc(t('checkFailedCopy'))}</p>`;
    } else {
      const d = r.data, rev = d.metrics?.revenue || {}, cur = state.bundle?.connected ? state.bundle.currency : '', score = num(d.analysis?.overall_health_score);
      const fig = (label, v) => `<div><span>${esc(label)}</span><b>${esc(v)}</b></div>`;
      box.innerHTML = `<div class="sh-score"><b>${score === null ? esc(t('noData')) : esc(score) + '/100'}</b><span>${esc(t('health'))}</span></div>
        <p>${esc(sentence(d.analysis?.executive_summary))}</p>${d.warning ? `<p class="sh-warn">${esc(d.warning)}</p>` : ''}
        <div class="sh-figs">${fig(t('kRevenue'), money(rev.total, cur))}${fig(t('kOrders'), count(rev.orders))}${fig(t('products'), count(d.record_counts?.products))}${fig(t('aov'), money(rev.aov, cur))}${fig(t('critical'), count(d.metrics?.inventory?.critical_count))}</div>
        <button type="button" class="exp2-btn exp2-btn-sm" data-open="sku-profit">${esc(t('openProducts'))}</button>`;
      box.querySelector('[data-open]').onclick = () => window.openOpsDashboard('sku-profit');
    }
  }

  /* ── Buttons on the page ── */
  const toast = (text, isError) => { try { if (window.shopify && shopify.toast) shopify.toast.show(text, { isError }); } catch (_) { /* the result is on the page as well */ } };
  window.runAnalysis = () => {
    if (checkRun) return checkRun;
    result = { kind: 'busy' }; paintResult();
    $('sync-card').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    checkRun = post('/shopify/app/analyze', {}, 150000).then((data) => {
      result = { kind: 'done', data }; toast(t('checkDone'), false); loadOverview();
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
    localStorage.setItem('ops-embedded-lang', next); localStorage.setItem('ops-language', next);
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    $('embLang').value = next;
  }
  window.OPS_SHOPIFY_START = () => {
    try { sessionStorage.removeItem('ops-boot'); } catch (_) { /* only a counter */ }
    document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
    // The admin's language wins; a language picked here is kept while the admin is in English.
    const stored = localStorage.getItem('ops-embedded-lang');
    setLang(S.lang !== 'en' ? S.lang : (S.texts[stored] ? stored : 'en'));
    $('embLang').onchange = (e) => { setLang(e.target.value); paint(); document.dispatchEvent(new Event('ops-language-change')); loadOverview(); };
    $('sh-retry').onclick = loadOverview;
    paint();
    document.dispatchEvent(new Event('ops-language-change'));
    loadOverview();
  };
})();
