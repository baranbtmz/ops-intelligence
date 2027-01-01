/* OPS design language, runtime half (the visual half lives in ops-design.css).
 *
 * One idea holds the system together: every part of the business owns one colour, and that colour
 * follows it everywhere — sidebar icon, page header, chart, building floor, mind-map node.
 *
 * Rules for every drawing in this file:
 *   1. A shape's size is proportional to a number the caller passed in. No minimum heights that lie.
 *   2. A missing number is drawn as missing (dashed, unlit), never as zero.
 *   3. Colour comes from CSS variables only, so light, dark and accent themes need no redraw.
 */
(function () {
  'use strict';

  // Who a session token belongs to. A renewed token for the same person still counts as the same account.
  function accountOf(tok) {
    try { return JSON.parse(decodeURIComponent(escape(atob(String(tok).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))).sub || String(tok); } catch (_) { return String(tok || ''); }
  }
  window.opsAccountOf = accountOf;
  // Every data layer passes its answers through this: one that was asked for by another account is refused, however late it lands.
  window.opsSameAccount = function (askedWith, now) {
    return accountOf(askedWith) === accountOf(now);
  };

  // One way to ask the server, for every data layer. Same call and answer as fetch(), with four promises added:
  //   – a read ends: 20 s for ordinary ones, 45 s where the server may first have to download from the shop;
  //   – a read belongs to the account that asked, and is dropped the moment the account changes;
  //   – only a read is repeated, once, and only after a passing fault (never after a refusal, a cancel or a time-out);
  //   – a write is never repeated or called undone: when nobody answers, the message says the result is not known.
  // Errors carry .code: timeout | offline | network | cancelled | unconfirmed.
  var HEAVY = /\/(exp2\/bundle|exp2\/insights|profit\/overview|alerts\/live|v2\/circle\/compare)/;
  var reads = [];
  function failure(code) {
    var e = new Error(code === 'timeout' ? t3('Veriler beklenenden uzun sürüyor. Yeniden deneyebilirsin.', 'This is taking longer than expected. You can try again.', 'Das dauert länger als erwartet. Sie können es erneut versuchen.')
      : code === 'offline' ? t3('İnternet bağlantın yok. Bağlanınca yeniden dene.', 'You are offline. Try again once you are connected.', 'Sie sind offline. Versuchen Sie es mit Verbindung erneut.')
      : code === 'network' ? t3('Sunucuya ulaşılamadı. Yeniden deneyebilirsin.', 'The server could not be reached. You can try again.', 'Der Server ist nicht erreichbar. Sie können es erneut versuchen.')
      : code === 'unconfirmed' ? t3('Sunucudan onay gelmedi; işlemin tamamlanıp tamamlanmadığı bilinmiyor. Tekrarlamadan önce sayfayı yenileyip kontrol et.', 'The server did not confirm this, so it may or may not have gone through. Reload and check before you repeat it.', 'Der Server hat nicht bestätigt; es ist offen, ob der Vorgang ausgeführt wurde. Bitte neu laden und prüfen, bevor Sie ihn wiederholen.')
      : t3('İstek durduruldu.', 'The request was stopped.', 'Die Anfrage wurde gestoppt.'));
    e.code = code;
    return e;
  }
  window.opsFailure = failure;
  window.opsFetch = async function (url, init, opts) {
    init = init || {};
    opts = opts || {};
    var reading = !init.method || String(init.method).toUpperCase() === 'GET';
    var stop = new AbortController(), why = '';
    var end = function (code) { if (!why) { why = code; stop.abort(); } };
    var outer = init.signal, onOuter = function () { end('cancelled'); };
    if (outer) { if (outer.aborted) throw failure('cancelled'); outer.addEventListener('abort', onOuter); }
    if (reading) reads.push(end);
    var timer = setTimeout(function () { end('timeout'); }, opts.timeout || (!reading ? 120000 : HEAVY.test(url) ? 45000 : 20000));
    var settings = Object.assign({}, init, { signal: stop.signal });
    try {
      for (var attempt = 0; ; attempt++) {
        var res = null, wait = 500 + Math.random() * 400;
        try {
          res = await fetch(url, settings);
          var body = await res.arrayBuffer(); // an answer that stops halfway is covered by the same clock
        } catch (err) {
          if (!why && navigator.onLine === false) why = reading ? 'offline' : 'unconfirmed';
          if (why || !reading || attempt) throw err;
        }
        if (res && body) {
          var asked = Number(res.headers.get('Retry-After')) || 0;
          var passing = [502, 503, 504].indexOf(res.status) >= 0 || (res.status === 429 && asked > 0);
          if (!reading || attempt || !passing || asked > 10) return new Response([204, 205, 304].indexOf(res.status) >= 0 ? null : body, { status: res.status, statusText: res.statusText, headers: res.headers });
          wait = Math.max(wait, asked * 1000);
        }
        await new Promise(function (ok) { setTimeout(ok, wait); });
        if (why) throw failure(why);
      }
    } catch (err) {
      throw failure(!reading && why !== 'cancelled' ? 'unconfirmed' : (why || 'network'));
    } finally {
      clearTimeout(timer);
      if (outer) outer.removeEventListener('abort', onOuter);
      reads = reads.filter(function (x) { return x !== end; });
    }
  };

  // The critical summary comes first. Work for screens that are not open yet waits here until the summary has
  // arrived (or failed), so it does not compete for the same connection and server.
  var waiting = {}, summarySettled = false, giveUp = 0;
  function flushWaiting() {
    clearTimeout(giveUp);
    giveUp = 0;
    var jobs = waiting;
    waiting = {};
    Object.keys(jobs).forEach(function (k) { try { jobs[k](); } catch (_) {} });
  }
  window.opsAfterSummary = function (name, job) {
    if (summarySettled) { job(); return; }
    waiting[name] = job; // asked twice, runs once
    if (!giveUp) giveUp = setTimeout(flushWaiting, 8000);
  };
  document.addEventListener('ops-summary-settled', function () { summarySettled = true; flushWaiting(); });
  // Registered before every data layer, so what they ask for on this event belongs to the new account.
  document.addEventListener('ops-auth-changed', function () { summarySettled = false; waiting = {}; clearTimeout(giveUp); giveUp = 0; reads.slice().forEach(function (end) { end('cancelled'); }); });

  function lang() {
    var l = 'tr';
    try { l = String((window.opsLanguage && window.opsLanguage()) || localStorage.getItem('ops-language') || 'tr').toLowerCase(); } catch (_) {}
    return l === 'en' || l === 'de' ? l : 'tr';
  }
  function t3(tr, en, de) { var l = lang(); return l === 'de' ? de : (l === 'en' ? en : tr); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function num(v) { return v === null || v === undefined || v === '' || !isFinite(Number(v)) ? null : Number(v); }
  function pctText(v, digits) {
    var n = num(v);
    if (n === null) return t3('Veri yok', 'No data', 'Keine Daten');
    var s = n.toLocaleString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { maximumFractionDigits: digits == null ? 1 : digits });
    return lang() === 'tr' ? '%' + s : (lang() === 'de' ? s + ' %' : s + '%');
  }

  /* ── Icons: 24px grid, 1.6 stroke, round joins, one small filled accent per icon ── */
  var ICONS = {
    overview: '<path d="M4 11.2 12 4.5l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M9.5 20.5V15a2.5 2.5 0 0 1 5 0v5.5"/>',
    ask: '<path d="M4.5 12a7.5 7.5 0 1 1 3.4 6.3L4.5 19.5l1-3.4A7.4 7.4 0 0 1 4.5 12z"/><path d="M12 8.6c.4 2 1.4 3 3.4 3.4-2 .4-3 1.4-3.4 3.4-.4-2-1.4-3-3.4-3.4 2-.4 3-1.4 3.4-3.4z" class="od-fill"/>',
    actions: '<circle cx="12" cy="12" r="8"/><path d="m8.6 12.2 2.3 2.3 4.6-4.8"/>',
    insights: '<path d="M4.5 19.5h15"/><path d="M7 16v-4M12 16V6.5M17 16v-6"/><circle cx="12" cy="4.6" r="1.1" class="od-fill"/>',
    stage3d: '<path d="m12 3.5 7.5 4.2v8.6L12 20.5l-7.5-4.2V7.7z"/><path d="M4.5 7.7 12 12l7.5-4.3M12 12v8.5"/><path d="m14.6 14.2 2.4-1.4" class="od-strong"/>',
    progress: '<path d="M4.5 19.5h4v-4h4v-4h4v-4h3"/><circle cx="18.2" cy="4.6" r="1.3" class="od-fill"/>',
    memory: '<path d="M6.5 4.5h9.2a2 2 0 0 1 2 2v13H7.6a2.1 2.1 0 0 1-2.1-2.1V5.5a1 1 0 0 1 1-1z"/><path d="M5.5 17.4a2.1 2.1 0 0 1 2.1-2.1h10.1"/><path d="M9.2 8.4h5M9.2 11.4h3"/>',
    journal: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10.5h16"/><circle cx="12" cy="15" r="1.2" class="od-fill"/>',
    community: '<circle cx="12" cy="12" r="2.6"/><circle cx="5.6" cy="7" r="1.8"/><circle cx="18.4" cy="7" r="1.8"/><circle cx="12" cy="19.4" r="1.8"/><path d="m7.1 8.1 2.7 2.2M16.9 8.1l-2.7 2.2M12 14.6v3"/>',
    settings: '<path d="M4 8h9M17.5 8H20M4 16h3M11.5 16H20"/><circle cx="15.2" cy="8" r="2.2"/><circle cx="9.2" cy="16" r="2.2"/>',
    financial: '<path d="M4 7.5h13.5A2.5 2.5 0 0 1 20 10v7.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 7.5a2 2 0 0 1 2-2h10v2"/><circle cx="16" cy="13.6" r="1.3" class="od-fill"/>',
    tax: '<rect x="4" y="4.5" width="16" height="14" rx="2.5"/><circle cx="12" cy="11.5" r="3.4"/><path d="M12 8.1v1.6M15.4 11.5h-1.6M12 14.9v-1.6M8.6 11.5h1.6M7 18.5V20M17 18.5V20"/>',
    product: '<path d="M4.8 11.6V5.8a1 1 0 0 1 1-1h5.8l8 8a1.4 1.4 0 0 1 0 2l-4.9 4.9a1.4 1.4 0 0 1-2 0z"/><circle cx="8.7" cy="8.7" r="1.3" class="od-fill"/>',
    inventory: '<path d="M4 20V5M20 20V5M4 11h16M4 18h16"/><path d="M7 11V7.5h4V11M13.5 18v-4H17v4M7.5 18v-2.5H11V18"/>',
    customer: '<circle cx="9.5" cy="8.4" r="3.1"/><path d="M4 19c.3-3.4 2.4-5.2 5.5-5.2S14.700 15.600 15 19"/><path d="M15.200 5.700a3 3 0 0 1 0 5.400M17.200 14.300c1.600.7 2.600 2.200 2.800 4.700"/>',
    marketing: '<path d="M4.500 10.200v3.600a1 1 0 0 0 1 1H8l7.500 3.700v-13L8 9.200H5.500a1 1 0 0 0-1 1z"/><path d="M8.200 14.800 9.400 19.500h2"/><path d="M18.400 9.400a4 4 0 0 1 0 5.200"/>',
    market: '<circle cx="12" cy="12" r="8"/><path d="m15.400 8.600-2 4.800-4.800 2 2-4.800z"/>',
    forecasting: '<path d="M4 17.500c2.600 0 3.400-6 6-6 1.600 0 2 1.800 3 1.800"/><path d="M13 13.300c2.200 0 2.800-6.300 6.500-7" stroke-dasharray="1.600 2.600"/><path d="M4 20.500h16"/>',
    simulator: '<path d="M7 4.500v15M12 4.500v15M17 4.500v15"/><circle cx="7" cy="14.500" r="2.100" class="od-bg"/><circle cx="12" cy="8.500" r="2.100" class="od-bg"/><circle cx="17" cy="12.500" r="2.100" class="od-bg"/>',
    reports: '<path d="M6.500 3.800h7.300L18 8v11.200a1 1 0 0 1-1 1H6.500a1 1 0 0 1-1-1V4.800a1 1 0 0 1 1-1z"/><path d="M13.600 3.800V8.200H18M8.600 16.500v-2.300M11.700 16.500v-4.800M14.800 16.500v-3.200"/>',
    bell: '<path d="M17.600 10a5.600 5.600 0 0 0-11.200 0c0 5-1.900 6.300-1.900 6.300h15s-1.900-1.300-1.900-6.300z"/><path d="M10.300 19a2 2 0 0 0 3.400 0"/>',
    sun: '<circle cx="12" cy="12" r="3.800"/><path d="M12 3.500v1.800M12 18.700v1.800M3.500 12h1.800M18.700 12h1.800M6 6l1.300 1.300M16.700 16.700 18 18M18 6l-1.300 1.300M7.300 16.700 6 18"/>',
    moon: '<path d="M19.500 14.200A8 8 0 0 1 9.800 4.500a8 8 0 1 0 9.700 9.700z"/>',
    panel: '<rect x="3.500" y="5" width="17" height="14" rx="3.500"/><path d="M9.500 5v14"/>',
    refresh: '<path d="M19 12a7 7 0 1 1-2.200-5.100M19 4.500v4h-4"/>',
    menu: '<path d="M4.500 8h15M4.500 16h10"/>',
    pin: '<path d="M9 4.500h6l-.8 5 2.800 3.200H7l2.800-3.200z"/><path d="M12 12.700v6.800"/>',
    chevron: '<path d="m9.500 6.500 5.500 5.500-5.500 5.500"/>',
    back: '<path d="M14.500 6.500 9 12l5.500 5.500"/>',
    up: '<path d="M12 19V5.500M6.500 11 12 5.500 17.500 11"/>',
    down: '<path d="M12 5v13.500M6.500 13 12 18.500 17.500 13"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>',
    close: '<path d="m7 7 10 10M17 7 7 17"/>',
    check: '<path d="m5.500 12.500 4.200 4.200 8.800-9.200"/>',
    play: '<path d="M8.500 5.800v12.400l9.500-6.200z"/>',
    plus: '<path d="M12 5.500v13M5.500 12h13"/>',
    note: '<path d="M5 19.200l1-4.200L15.700 5.300a1.800 1.800 0 0 1 2.600 0l.900.900a1.800 1.800 0 0 1 0 2.600L9.400 18.300z"/><path d="M14 7l3.500 3.500"/>',
    wand: '<path d="m5 19 9.500-9.500"/><path d="M16.500 4.500c.3 1.700 1.200 2.600 3 3-1.800.4-2.700 1.300-3 3-.4-1.700-1.300-2.600-3-3 1.700-.4 2.600-1.300 3-3z" class="od-fill"/>',
    building: '<path d="M6 20V6l7-2.500V20M13 9l5 2v9M4 20h16"/><path d="M8.500 8.500h1.800M8.500 12h1.800M8.500 15.500h1.800"/>',
    mind: '<circle cx="12" cy="12" r="2.400" class="od-fill"/><circle cx="5.500" cy="6.500" r="1.900"/><circle cx="18.500" cy="6.500" r="1.900"/><circle cx="5.500" cy="17.500" r="1.900"/><circle cx="18.500" cy="17.500" r="1.900"/><path d="m7 7.700 3.200 2.800M17 7.700l-3.200 2.800M7 16.300l3.200-2.800M17 16.300l-3.200-2.800"/>',
    vault: '<rect x="4" y="4.500" width="16" height="14" rx="2.500"/><circle cx="12" cy="11.500" r="3.400"/><path d="M12 8.100v1.600M15.400 11.500h-1.600M12 14.900v-1.600M8.600 11.500h1.600M7 18.500V20M17 18.500V20"/>',
    heart: '<path d="M12 19.500S4.500 15 4.500 9.600A3.900 3.900 0 0 1 12 8a3.900 3.900 0 0 1 7.500 1.600C19.500 15 12 19.500 12 19.500z"/>',
    comment: '<path d="M5.500 5h13A1.500 1.500 0 0 1 20 6.500v8.500a1.500 1.500 0 0 1-1.500 1.500H11l-4.500 3.500v-3.500h-1A1.500 1.500 0 0 1 4 15V6.500A1.500 1.500 0 0 1 5.500 5z"/><path d="M8 9.200h8M8 12.300h5"/>',
    bookmark: '<path d="M7 4.500h10a1 1 0 0 1 1 1V20l-6-4.200L6 20V5.500a1 1 0 0 1 1-1z"/>',
    flag: '<path d="M6 20.500V4.500"/><path d="M6 5.500c4-2 7 2 12 0v8.500c-5 2-8-2-12 0"/>',
    gift: '<path d="M5 11h14v8.500a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM4 7.500h16V11H4zM12 7.500v13"/><path d="M12 7.500C8 7.500 7.500 3.800 9.700 3.800c1.600 0 2.300 2 2.300 3.700 0-1.700.7-3.700 2.300-3.700 2.200 0 1.700 3.700-2.300 3.700z"/>',
    trophy: '<path d="M8 4.500h8v5.500a4 4 0 0 1-8 0zM12 14v3.500M8.500 20h7"/><path d="M8 6H5c0 3 1 4.500 3 4.800M16 6h3c0 3-1 4.500-3 4.800"/>',
    shield: '<path d="M12 3.800 19 6.200v5.300c0 4.300-2.900 7.300-7 8.700-4.100-1.400-7-4.400-7-8.700V6.200z"/><path d="m9 11.800 2.200 2.200 3.900-4.100"/>',
    more: '<circle cx="5.500" cy="12" r="1.300" class="od-fill"/><circle cx="12" cy="12" r="1.300" class="od-fill"/><circle cx="18.500" cy="12" r="1.300" class="od-fill"/>',
    towers: '<path d="M4 20h16M6 20v-7h3.500v7M10.300 20V5h3.500v15M14.600 20v-4.500H18V20"/>',
  };
  function icon(name, cls) {
    return '<svg class="od-ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || ICONS.insights) + '</svg>';
  }

  /* Which colour family each screen or module belongs to (families are defined in ops-design.css). */
  var FAMILY = {
    financial: 'finance', tax: 'tax', reports: 'reports', marketing: 'marketing', customer: 'customers', market: 'market',
    product: 'products', inventory: 'inventory', forecasting: 'future', simulator: 'future', stage3d: 'finance',
    finance: 'finance', products: 'products', customers: 'customers', operations: 'inventory', economy: 'market', future: 'future',
  };
  function family(id) { return FAMILY[id] || 'finance'; }

  /* Backend action categories arrive in English or Turkish; map them to a family and a readable label. */
  var CATEGORY = {
    profit: ['finance', 'Kârlılık', 'Profit', 'Gewinn'], 'kârlılık': ['finance', 'Kârlılık', 'Profit', 'Gewinn'],
    revenue: ['finance', 'Gelir', 'Revenue', 'Umsatz'], pricing: ['products', 'Fiyat', 'Pricing', 'Preis'],
    inventory: ['inventory', 'Stok', 'Inventory', 'Bestand'], 'stok riski': ['inventory', 'Stok', 'Inventory', 'Bestand'],
    marketing: ['marketing', 'Reklam', 'Marketing', 'Marketing'], customers: ['customers', 'Müşteri', 'Customers', 'Kunden'],
    risk: ['tax', 'Risk', 'Risk', 'Risiko'],
  };
  function category(raw) {
    var key = String(raw || '').trim().toLocaleLowerCase(lang() === 'tr' ? 'tr' : 'en');
    var row = CATEGORY[key] || CATEGORY[String(raw || '').trim().toLowerCase()];
    if (!row) {
      var s = String(raw || '').toLowerCase();
      var fam = /stok|invent|bestand/.test(s) ? 'inventory' : /vergi|tax|steuer/.test(s) ? 'tax' : /reklam|market|roas/.test(s) ? 'marketing' : /müşteri|customer|kund/.test(s) ? 'customers' : 'finance';
      return { family: fam, label: raw || '' };
    }
    return { family: row[0], label: t3(row[1], row[2], row[3]) };
  }

  /* ── Drawings ── */

  /* Sparkline from a real series. Fewer than three points is not a trend, so nothing is drawn. */
  function spark(values, label) {
    var v = (values || []).map(num).filter(function (x) { return x !== null; });
    if (v.length < 3) return '';
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), span = hi - lo || 1;
    var pts = v.map(function (y, i) { return [(i / (v.length - 1)) * 100, 26 - ((y - lo) / span) * 22]; });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    return '<svg class="od-spark" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="' + esc(label || t3('Eğilim', 'Trend', 'Trend')) + '">' +
      '<path class="od-spark-area" d="' + line + 'L100 30L0 30Z"/><path class="od-spark-line" vector-effect="non-scaling-stroke" d="' + line + '"/></svg>';
  }

  /* Money flow: one stream enters on the left and divides on the right; stream width = amount. */
  function flow(total, parts, fmt) {
    var tot = num(total);
    var list = (parts || []).filter(function (p) { return num(p.value) !== null && num(p.value) > 0; });
    if (!tot || tot <= 0 || !list.length) return '';
    var sum = list.reduce(function (a, p) { return a + Number(p.value); }, 0);
    var base = Math.max(tot, sum), K = 250, gap = 8, minRow = 38;
    var y = 0, src = 0, h = 0;
    var rows = list.map(function (p) {
      var th = (Number(p.value) / base) * K;
      var rowH = Math.max(minRow, th + gap);
      var r = { p: p, th: th, top: y, h: rowH, mid: y + rowH / 2, src: src };
      y += rowH; src += th;
      return r;
    });
    h = y;
    var off = (h - src) / 2;
    var ribbons = rows.map(function (r) {
      var a = off + r.src, b = a + r.th, c = r.mid - r.th / 2, d = r.mid + r.th / 2;
      return '<path class="od-tone-' + esc(r.p.tone || 'cost') + '" d="M0 ' + a.toFixed(1) + 'C45 ' + a.toFixed(1) + ' 55 ' + c.toFixed(1) + ' 100 ' + c.toFixed(1) + 'L100 ' + d.toFixed(1) + 'C55 ' + d.toFixed(1) + ' 45 ' + b.toFixed(1) + ' 0 ' + b.toFixed(1) + 'Z"><title>' + esc(r.p.label + ': ' + fmt(r.p.value)) + '</title></path>';
    }).join('');
    return '<div class="od-flow">' +
      '<div class="od-flow-src" style="height:' + src.toFixed(0) + 'px"><span>' + esc(t3('Net satış', 'Net sales', 'Nettoumsatz')) + '</span><b>' + esc(fmt(tot)) + '</b></div>' +
      '<svg class="od-flow-svg" style="height:' + h.toFixed(0) + 'px" viewBox="0 0 100 ' + h.toFixed(1) + '" preserveAspectRatio="none" role="img" aria-label="' + esc(t3('Satışın gider ve kâra dağılımı', 'How sales split into costs and profit', 'Aufteilung des Umsatzes')) + '">' + ribbons + '</svg>' +
      '<ul class="od-flow-list">' + rows.map(function (r) {
        return '<li class="od-tone-' + esc(r.p.tone || 'cost') + '" style="height:' + r.h.toFixed(1) + 'px"><span>' + esc(r.p.label) + '</span><b>' + esc(fmt(r.p.value)) + '</b><i>' + esc(pctText((Number(r.p.value) / tot) * 100)) + '</i></li>';
      }).join('') + '</ul></div>';
  }

  /* Squarified mosaic: tile area = share of revenue. */
  function mosaic(items, opts) {
    var list = (items || []).filter(function (d) { return num(d.value) > 0; }).sort(function (a, b) { return b.value - a.value; });
    if (!list.length) return '';
    var W = 100, H = (opts && opts.ratio) || 46;
    var total = list.reduce(function (a, d) { return a + Number(d.value); }, 0);
    var cells = list.map(function (d) { return { d: d, a: (Number(d.value) / total) * W * H }; });
    var x = 0, y = 0, w = W, h = H, out = [];
    function worst(row, side) {
      var s = row.reduce(function (a, c) { return a + c.a; }, 0), mx = 0;
      row.forEach(function (c) { var r = Math.max((side * side * c.a) / (s * s), (s * s) / (side * side * c.a)); if (r > mx) mx = r; });
      return mx;
    }
    function lay(row) {
      var s = row.reduce(function (a, c) { return a + c.a; }, 0);
      if (w >= h) {
        var cw = s / h, cy = y;
        row.forEach(function (c) { var ch = c.a / cw; out.push([c.d, x, cy, cw, ch]); cy += ch; });
        x += cw; w -= cw;
      } else {
        var rh = s / w, cx = x;
        row.forEach(function (c) { var rw = c.a / rh; out.push([c.d, cx, y, rw, rh]); cx += rw; });
        y += rh; h -= rh;
      }
    }
    var row = [];
    while (cells.length) {
      var side = Math.min(w, h), next = cells[0];
      if (!row.length || worst(row.concat([next]), side) <= worst(row, side)) { row.push(cells.shift()); } else { lay(row); row = []; }
    }
    if (row.length) lay(row);
    return '<div class="od-mosaic" style="aspect-ratio:' + W + '/' + H + '">' + out.map(function (c) {
      var d = c[0], small = c[3] < 14 || c[4] / H < 0.16;
      return '<button type="button" class="od-tile od-tier-' + esc(String(d.tier || '').toLowerCase()) + (small ? ' small' : '') + '"' + (d.attr || '') + ' title="' + esc(d.label + ' · ' + d.text + ' · ' + d.share) + '" style="left:' + c[1].toFixed(3) + '%;top:' + ((c[2] / H) * 100).toFixed(3) + '%;width:' + c[3].toFixed(3) + '%;height:' + ((c[4] / H) * 100).toFixed(3) + '%"><span>' +
        '<b>' + esc(d.label) + '</b><em>' + esc(d.text) + '</em><i>' + esc(d.share) + '</i></span></button>';
    }).join('') + '</div>';
  }

  /* Stock shelves: one box = one product. */
  function shelves(groups) {
    var total = groups.reduce(function (a, g) { return a + (num(g.count) || 0); }, 0);
    if (!total) return '';
    var per = Math.max(1, Math.ceil(total / 60));
    return '<div class="od-shelves">' + groups.map(function (g) {
      var n = num(g.count) || 0, boxes = Math.ceil(n / per), html = '';
      for (var i = 0; i < boxes; i++) html += '<i style="--i:' + (i % 4) + '"></i>';
      return '<div class="od-shelf od-shelf-' + esc(g.tone) + '"><div class="od-shelf-boxes" aria-hidden="true">' + html + '</div><div class="od-shelf-lbl"><b>' + n + '</b><span>' + esc(g.label) + '</span></div></div>';
    }).join('') + '</div>' + (per > 1 ? '<p class="od-note">' + esc(t3('Bir kutu ' + per + ' ürünü gösterir.', 'One box stands for ' + per + ' products.', 'Eine Kiste steht für ' + per + ' Produkte.')) + '</p>' : '');
  }

  /* Customer constellation: one dot = one customer, dot area = what they spent, cluster = how often they buy. */
  function constellation(customers) {
    var groups = [
      { id: 'one', label: t3('Tek sipariş', 'One order', 'Eine Bestellung'), cx: 118, cy: 116, list: [] },
      { id: 'few', label: t3('2–3 sipariş', '2–3 orders', '2–3 Bestellungen'), cx: 320, cy: 96, list: [] },
      { id: 'many', label: t3('4 ve üzeri', '4 or more', '4 und mehr'), cx: 522, cy: 116, list: [] },
    ];
    var maxSpent = 0;
    (customers || []).forEach(function (c) {
      var n = num(c.orders !== undefined ? c.orders : c.orders_count);
      if (n === null || n < 1) return;
      maxSpent = Math.max(maxSpent, num(c.total_spent) || 0);
      groups[n >= 4 ? 2 : (n >= 2 ? 1 : 0)].list.push(c);
    });
    var all = groups.reduce(function (a, g) { return a + g.list.length; }, 0);
    if (!all) return null;
    var body = groups.map(function (g) {
      var list = g.list.slice().sort(function (a, b) { return (num(b.total_spent) || 0) - (num(a.total_spent) || 0); }).slice(0, 60);
      var dots = list.map(function (c, i) {
        var r = maxSpent > 0 ? Math.max(1.6, Math.sqrt((num(c.total_spent) || 0) / maxSpent) * 13) : 4;
        var ang = i * 2.39996, d = i === 0 ? 0 : 11.500 * Math.sqrt(i) + 4;
        return '<circle cx="' + (g.cx + Math.cos(ang) * d).toFixed(1) + '" cy="' + (g.cy + Math.sin(ang) * d * 0.82).toFixed(1) + '" r="' + r.toFixed(1) + '"/>';
      }).join('');
      return '<g class="od-cl od-cl-' + g.id + '">' + dots + '</g>';
    }).join('');
    return {
      groups: groups.map(function (g) { return { id: g.id, label: g.label, count: g.list.length }; }), total: all,
      svg: '<svg class="od-constellation" viewBox="0 0 640 220" role="img" aria-label="Customer Network Graph"><path class="od-cl-path" d="M118 116C190 60 250 60 320 96S450 170 522 116"/>' + body + '</svg>',
    };
  }

  /* Isometric prism standing on baseline (x, y): the shared building block of towers and skyline. */
  function prism(x, y, w, h, cls) {
    var dx = w * 0.5, dy = w * 0.26, top = y - h;
    var P = function (a) { return a.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' '); };
    return '<g class="od-prism ' + (cls || '') + '">' +
      '<polygon class="od-l" points="' + P([[x - dx, y - dy], [x, y], [x, top], [x - dx, top - dy]]) + '"/>' +
      '<polygon class="od-r" points="' + P([[x, y], [x + dx, y - dy], [x + dx, top - dy], [x, top]]) + '"/>' +
      '<polygon class="od-t" points="' + P([[x, top], [x + dx, top - dy], [x, top - 2 * dy], [x - dx, top - dy]]) + '"/></g>';
  }

  /* Towers on one shared scale: heights are directly comparable. */
  function towers(items, opts) {
    var o = opts || {}, H = o.height || 168, list = (items || []);
    var max = Math.max.apply(null, list.map(function (i) { return num(i.value) || 0; }).concat([0]));
    if (!(max > 0)) return '';
    var w = o.width || 46;
    return '<div class="od-towers" style="--n:' + list.length + '">' + list.map(function (it, i) {
      var v = num(it.value), h = v === null ? 0 : (v / max) * H;
      return '<' + (it.attr ? 'button type="button"' : 'div') + ' class="od-tower' + (it.cls ? ' ' + it.cls : '') + '"' + (it.attr || '') + (it.fam ? ' data-fam="' + esc(it.fam) + '"' : '') + ' style="--i:' + i + '">' +
        '<svg viewBox="0 0 ' + (w + 14) + ' ' + (H + 40) + '" aria-hidden="true">' +
        '<ellipse class="od-shadow" cx="' + (w + 14) / 2 + '" cy="' + (H + 24) + '" rx="' + (w * 0.62) + '" ry="' + (w * 0.24) + '"/>' +
        (v === null
          ? '<polygon class="od-missing" points="' + [[(w + 14) / 2, H + 34], [(w + 14) / 2 + w / 2, H + 34 - w * 0.26], [(w + 14) / 2, H + 34 - w * 0.52], [(w + 14) / 2 - w / 2, H + 34 - w * 0.26]].map(function (p) { return p.join(','); }).join(' ') + '"/>'
          : prism((w + 14) / 2, H + 34, w, Math.max(0.5, h), it.tone ? 'od-p-' + it.tone : '')) + '</svg>' +
        '<b>' + esc(it.text) + '</b><span>' + esc(it.label) + '</span></' + (it.attr ? 'button' : 'div') + '>';
    }).join('') + '</div>';
  }

  /* Past sales plus the projected range. */
  function outlook(actuals, o) {
    var v = (actuals || []).map(function (d) { return num(d.revenue); });
    if (v.filter(function (x) { return x !== null; }).length < 3 || num(o.avg) === null) return '';
    var horizon = Math.max(1, num(o.horizon) || 30), err = num(o.mae) || 0, n = v.length, N = n + horizon;
    var hi = Math.max.apply(null, v.concat([o.avg + err])) * 1.08;
    var X = function (i) { return ((i / (N - 1)) * 640).toFixed(1); }, Y = function (y) { return (190 - (y / hi) * 180).toFixed(1); };
    var line = '';
    v.forEach(function (y, i) { if (y !== null) line += (line ? 'L' : 'M') + X(i) + ' ' + Y(y); });
    var a = X(n - 1), z = X(N - 1);
    return '<div class="od-outlook"><svg viewBox="0 0 640 200" preserveAspectRatio="none" role="img" aria-label="' + esc(t3('Gerçekleşen satış ve beklenen aralık', 'Actual sales and expected range', 'Umsatz und erwartete Spanne')) + '">' +
      '<path class="od-base" d="M0 190H640"/>' +
      '<path class="od-area" d="' + line + 'L' + a + ' 190L0 190Z"/>' +
      '<rect class="od-band" x="' + a + '" width="' + (z - a).toFixed(1) + '" y="' + Y(o.avg + err) + '" height="' + (Y(Math.max(0, o.avg - err)) - Y(o.avg + err)).toFixed(1) + '"/>' +
      '<path class="od-line" vector-effect="non-scaling-stroke" d="' + line + '"/>' +
      '<path class="od-line od-dash" vector-effect="non-scaling-stroke" d="M' + a + ' ' + Y(o.avg) + 'L' + z + ' ' + Y(o.avg) + '"/></svg>' +
      '<div class="od-axis"><span>' + esc(o.from || '') + '</span><span style="left:' + ((n - 1) / (N - 1) * 100).toFixed(1) + '%">' + esc(t3('Bugün', 'Today', 'Heute')) + '</span><span>' + esc(t3(horizon + ' gün sonra', 'In ' + horizon + ' days', 'In ' + horizon + ' Tagen')) + '</span></div></div>';
  }

  /* Profit against units sold, before and after a discount. */
  function breakeven(o, fmt) {
    var fix = num(o.fixed) || 0, m0 = num(o.marginNow), m1 = num(o.marginAfter);
    if (m0 === null || m1 === null) return '';
    var be0 = m0 > 0 ? fix / m0 : null, be1 = m1 > 0 ? fix / m1 : null;
    var maxU = Math.max(10, (be1 || be0 || 100) * 1.7);
    if (be0 && be1 && be1 > be0 * 6) maxU = be0 * 6;
    var top = Math.max(m0 * maxU - fix, fix * 0.6, 1), bot = Math.min(-fix, m1 * maxU - fix, 0), span = top - bot || 1;
    var Y = function (v) { return (8 + ((top - v) / span) * 184); };
    var seg = function (m, cls) { return '<path class="od-line ' + cls + '" vector-effect="non-scaling-stroke" d="M0 ' + Y(-fix).toFixed(1) + 'L640 ' + Y(m * maxU - fix).toFixed(1) + '"/>'; };
    var mark = function (be, cls, lbl) {
      if (!be || be > maxU) return '';
      return '<span class="od-be ' + cls + '" style="left:' + ((be / maxU) * 100).toFixed(1) + '%;top:' + (Y(0) / 2).toFixed(1) + '%"><b>' + Math.ceil(be).toLocaleString() + '</b> ' + esc(lbl) + '</span>';
    };
    return '<div class="od-curve"><svg viewBox="0 0 640 200" preserveAspectRatio="none" role="img" aria-label="' + esc(t3('Satış adedine göre kâr', 'Profit by units sold', 'Gewinn nach Menge')) + '">' +
      '<rect class="od-loss" x="0" y="' + Y(0).toFixed(1) + '" width="640" height="' + (200 - Y(0)).toFixed(1) + '"/><path class="od-base" d="M0 ' + Y(0).toFixed(1) + 'H640"/>' + seg(m0, 'od-now') + seg(m1, 'od-after') + '</svg>' +
      mark(be0, 'now', t3('adet, bugünkü fiyat', 'units, current price', 'Stück, aktueller Preis')) + mark(be1, 'after', t3('adet, indirimle', 'units, discounted', 'Stück, mit Rabatt')) +
      '<div class="od-axis"><span>0</span><span>' + esc(Math.round(maxU).toLocaleString() + ' ' + t3('adet', 'units', 'Stück')) + '</span></div></div>';
  }

  /* Revenue columns with the profit share filled in. */
  function months(series, fmt, picked) {
    var rows = (series || []).slice(-12);
    var max = Math.max.apply(null, rows.map(function (r) { return num(r.revenue) || 0; }).concat([0]));
    if (!(max > 0)) return '';
    return rows.map(function (r) {
      var rev = num(r.revenue) || 0, pr = num(r.net_profit);
      return '<button type="button" class="exp2-bar-col' + (r.month === picked ? ' on' : '') + '" data-month="' + esc(r.month) + '" aria-label="' + esc(monthLabel(r.month) + ' ' + String(r.month).slice(0, 4) + ': ' + fmt(rev) + (pr === null ? '' : ' / ' + t3('Katkı kârı', 'Contribution profit', 'Deckungsbeitrag') + ' ' + fmt(pr))) + '">' +
        '<div class="exp2-bar-track"><div class="exp2-bar-fill" style="height:' + ((rev / max) * 100).toFixed(1) + '%">' + (pr > 0 && rev > 0 ? '<i style="height:' + Math.min(100, (pr / rev) * 100).toFixed(1) + '%"></i>' : '') + '</div></div>' +
        '<span class="exp2-bar-lbl">' + esc(monthLabel(r.month)) + '</span></button>';
    }).join('');
  }
  function monthLabel(ym) {
    var m = /^(\d{4})-(\d{2})/.exec(String(ym || ''));
    if (!m) return String(ym || '');
    try { return new Date(Date.UTC(+m[1], +m[2] - 1, 1)).toLocaleDateString(lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR'), { month: 'short', timeZone: 'UTC' }); } catch (_) { return m[2]; }
  }

  function ring(pct, text) {
    var p = num(pct), C = 2 * Math.PI * 42;
    return '<div class="od-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/>' +
      (p === null || p <= 0 ? '' : '<circle class="od-ring-v" cx="50" cy="50" r="42" stroke-dasharray="' + (Math.min(100, p) / 100 * C).toFixed(1) + ' ' + C.toFixed(1) + '"/>') + '</svg><b>' + esc(text) + '</b></div>';
  }

  // "3 orders", or "3 orders (2 not refunded)": the first number is what the store counts, the second what the sales are made of.
  function orders(total, kept) {
    var k = num(kept), n = num(total) === null ? k : num(total), loc = lang() === 'en' ? 'en-US' : (lang() === 'de' ? 'de-DE' : 'tr-TR');
    if (n === null) return '—';
    return n.toLocaleString(loc) + ' ' + t3('sipariş', n === 1 ? 'order' : 'orders', n === 1 ? 'Bestellung' : 'Bestellungen') + (k !== null && k < n ? ' (' + k.toLocaleString(loc) + ' ' + t3('iade edilmemiş', 'not refunded', 'nicht erstattet') + ')' : '');
  }

  // A long analysis: the steps the server says it has reached, and the seconds that have really passed. No percentage is guessed.
  function steps(box, ask, since) {
    var started = since || Date.now(), reached = null, stopped = false, timer = null, tick = null, names = ['read', 'write', 'finish'];
    function draw() {
      var at = names.indexOf(reached), label = {
        read: t3('Mağaza verileri okunuyor', 'Reading the store data', 'Shop-Daten werden gelesen'),
        write: t3('Analiz yazılıyor', 'Writing the analysis', 'Analyse wird geschrieben'),
        finish: t3('Sonuç hazırlanıyor', 'Preparing the result', 'Ergebnis wird vorbereitet') };
      box.innerHTML = '<ol class="od-steps-run">' + names.map(function (n, i) {
        return '<li class="' + (i < at ? 'done' : (i === at ? 'now' : '')) + '"' + (i === at ? ' aria-current="step"' : '') + '><i aria-hidden="true">' + (i < at ? '✓' : i + 1) + '</i><span>' + label[n] +
          (n === 'write' && i === at ? '<small>' + t3('En uzun adım bu, çoğunlukla yarım dakika sürer.', 'This is the longest step, usually half a minute.', 'Das ist der längste Schritt, meist eine halbe Minute.') + '</small>' : '') + '</span></li>';
      }).join('') + '</ol><p class="od-steps-time" aria-hidden="true"></p>';
      time();
    }
    function time() { var el = box.querySelector('.od-steps-time'), s = Math.round((Date.now() - started) / 1000); if (el) el.textContent = t3(s + ' saniye geçti', s + (s === 1 ? ' second' : ' seconds') + ' so far', s + (s === 1 ? ' Sekunde' : ' Sekunden') + ' bisher'); }
    // A step that cannot be asked for leaves the last one that was heard of; the analysis itself goes on.
    function next() {
      if (stopped) return;
      Promise.resolve().then(ask).then(function (d) {
        if (!stopped && d && names.indexOf(d.step) > names.indexOf(reached)) { reached = d.step; draw(); }
      }).catch(function () {}).then(function () { if (!stopped) timer = setTimeout(next, 2500); });
    }
    draw(); timer = setTimeout(next, 700); tick = setInterval(time, 1000);
    return function () { stopped = true; clearTimeout(timer); clearInterval(tick); };
  }

  window.OPS_DESIGN = {
    icon: icon, family: family, category: category, pct: pctText, num: num, monthLabel: monthLabel, prism: prism,
    spark: spark, flow: flow, mosaic: mosaic, shelves: shelves, constellation: constellation, towers: towers,
    outlook: outlook, breakeven: breakeven, months: months, ring: ring, orders: orders, steps: steps,
  };
})();
