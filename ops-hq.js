/* OPS HQ, the founder panel (admin.html). Every figure comes from the server:
 *   GET /admin/customers  -> customers, stores, refunds, feedback and `founder_pulse` (ops_hq_founder.py)
 *   GET /ops-hq/overview  -> tasks, risks, campaigns, Circle, site funnel;  GET /ops-hq/qa -> test runs, defects
 * A null figure means "not measured": it is written as "Veri yok" with its reason and never replaced by a default.
 * The server refuses everyone except the founder; hiding the page here is only courtesy.
 */
(function () {
  'use strict';
  var LOCAL = ['127.0.0.1', 'localhost'].indexOf(location.hostname) > -1;
  var API = LOCAL ? 'http://127.0.0.1:18442' : 'https://ops-intelligence-production.up.railway.app';
  window.opsLanguage = function () { return 'tr'; };
  var O = window.OPS_DESIGN, ico = O.icon, num = O.num, pct = O.pct;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var token = localStorage.getItem('ops_token') || sessionStorage.getItem('ops_account_session') || '';
  var S = null, HQ = null, QA = null, CQ = null, SG = null, FN = null, view = { days: 0, group: 'all', site: 30, member: '' }, REL = null, tab = 'overview', selected = null, brief = '', riskOn = null, taskFilter = 'open', shown = 50, storeCh = 'all';
  var sim = null, simDirty = {};

  /* ── Text and numbers ── */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function none(why) { return '<span class="hq-none">Veri yok</span>' + (why ? '<span class="hq-why">' + esc(why) + '</span>' : ''); }
  function n(v, d) { return num(v) === null ? 'Veri yok' : Number(v).toLocaleString('tr-TR', { maximumFractionDigits: d == null ? 1 : d }); }
  function usd(v) {
    v = num(v);
    if (v === null) return 'Veri yok';
    if (v !== 0 && Math.abs(v) < 0.01) return '0,01 $ altında';
    return v.toLocaleString('tr-TR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: v % 1 ? 2 : 0 }) + ' $';
  }
  function val(v, fmt, why) { return num(v) === null ? none(why) : esc((fmt || n)(v)); }
  function date(iso, time) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d)) return 'Tarih yok';
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) + (time ? ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : '');
  }
  var PLAN = { free: 'Ücretsiz', starter: 'Starter', growth: 'Growth', scale: 'Scale' };
  var CHANNEL = { shopify: 'Shopify', trendyol: 'Trendyol', amazon: 'Amazon', etsy: 'Etsy', hepsiburada: 'Hepsiburada', woocommerce: 'WooCommerce', ebay: 'eBay', walmart: 'Walmart' };
  var FEATURE = { ask_ops: "OPS'a sor", assistant: 'Asistan', workspace: 'Çalışma alanı', founder_brief: 'Kurucu özeti', invoice: 'Fatura okuma' };
  var KIND = { real: 'Gerçek müşteri', test: 'Test hesabı', demo: 'Demo', internal: 'Kurucu hesabı', linked: 'Mağazası başka hesaba bağlı' };
  var STATE = { Implemented: 'Geliştirildi', Planned: 'Planlandı', Approved: 'Onaylandı', Pending: 'Onay bekliyor', 'Pending Independent Review': 'Bağımsız inceleme bekliyor' };
  function word(map, k) { return map[k] || k || 'Belirtilmemiş'; }
  function who(c) { return c.name || c.email || 'İsimsiz hesap'; }
  function pill(text, cls) { return '<span class="exp2-pill ' + (cls || '') + '">' + esc(text) + '</span>'; }
  function badge(icon, fam) { return '<span class="od-badge" data-fam="' + fam + '">' + ico(icon) + '</span>'; }
  function btn(text, act, extra, cls) { return '<button type="button" class="exp2-btn exp2-btn-sm ' + (cls || '') + '" data-act="' + act + '" ' + (extra || '') + '>' + esc(text) + '</button>'; }
  function head(title, sub, side) { return '<div class="hq-head"><div class="od-grow"><h1 class="exp2-h1">' + esc(title) + '</h1><p class="exp2-subtitle">' + esc(sub) + '</p></div>' + (side || '') + '</div>'; }
  function panel(title, body, cls) { return '<div class="hq-panel ' + (cls || '') + '">' + (title ? '<h2>' + esc(title) + '</h2>' : '') + body + '</div>'; }
  function ledger(rows) { return '<dl class="od-ledger">' + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>'; }
  function answers(what, why, next, action) {
    return '<div class="od-answers"><div><h3>Ne oluyor</h3><p class="lead">' + esc(what) + '</p></div><div><h3>Neden</h3><p>' + esc(why) + '</p></div>' +
      '<div class="next"><h3>Şimdi ne yapmalı</h3><p>' + esc(next) + '</p>' + (action ? '<div class="od-btns">' + action + '</div>' : '') + '</div></div>';
  }
  function insight(viz, ans) { return '<div class="od-insight"><div class="od-insight-viz">' + viz + '</div>' + ans + '</div>'; }
  function empty(text) { return '<p class="od-empty">' + esc(text) + '</p>'; }
  function table(cols, rows, none_) {
    if (!rows.length) return empty(none_);
    return '<div class="exp2-table-wrap"><table class="exp2-table"><thead><tr>' + cols.map(function (c) { return '<th' + (c[1] ? ' class="' + c[1] + '"' : '') + '>' + esc(c[0]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (cell, i) { return '<td data-l="' + esc(cols[i][0]) + '"' + (cols[i][1] ? ' class="' + cols[i][1] + '"' : '') + '><div>' + cell + '</div></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function line(values, label, from, to) {
    var v = values.map(Number), hi = Math.max.apply(null, v.concat([0])), lo = Math.min.apply(null, v.concat([0])), span = hi - lo || 1;
    var X = function (i) { return (i / Math.max(1, v.length - 1) * 640).toFixed(1); }, Y = function (y) { return (190 - (y - lo) / span * 178).toFixed(1); };
    var d = v.map(function (y, i) { return (i ? 'L' : 'M') + X(i) + ' ' + Y(y); }).join('');
    return '<div class="od-outlook"><svg viewBox="0 0 640 200" preserveAspectRatio="none" role="img" aria-label="' + esc(label) + '"><path class="od-area" d="' + d + 'L640 ' + Y(0) + 'L0 ' + Y(0) + 'Z"/><path class="od-base" d="M0 ' + Y(0) + 'H640"/><path class="od-line" vector-effect="non-scaling-stroke" d="' + d + '"/></svg><div class="od-axis"><span>' + esc(from) + '</span><span>' + esc(to) + '</span></div></div>';
  }

  /* ── Talking to the server ── */
  function api(path, body) {
    return fetch(API + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
      body: body === undefined ? undefined : JSON.stringify(body),
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.ok) return data;
        var e = new Error(typeof data.detail === 'string' ? data.detail : 'Sunucu isteği kabul etmedi (' + res.status + ').');
        e.status = res.status;
        throw e;
      });
    }, function () { throw new Error('Sunucuya ulaşılamadı. Bağlantınızı kontrol edip yeniden deneyin.'); });
  }
  function notice(id, msg, type) { var el = $(id); el.hidden = !msg; el.className = 'hq-notice ' + (type || ''); el.textContent = msg || ''; if (msg && id === 'globalNotice') window.scrollTo({ top: 0 }); }
  // With `note` the dialog also asks for a reason and answers with { note }. note.min makes it compulsory.
  function ask(title, text, yes, note) {
    var d = $('confirmDialog'), box = $('confirmNote');
    var check = function () { box.setCustomValidity(note && note.min && box.value.trim().length < note.min ? 'En az ' + note.min + ' karakter yazın.' : ''); };
    $('confirmNoteField').hidden = !note; $('confirmNoteLabel').textContent = note ? note.label : ''; box.value = ''; box.oninput = check; check();
    $('confirmTitle').textContent = title; $('confirmText').textContent = text; $('confirmYes').textContent = yes;
    d.returnValue = 'no';
    d.showModal();
    return new Promise(function (done) { d.onclose = function () { done(d.returnValue === 'yes' && (note ? { note: box.value.trim() } : true)); }; });
  }
  // Pages whose frame is in admin.html. The others are drawn whole and are emptied whole when the founder is signed out.
  var STATIC = { customers: 1, stores: 1, notify: 1, feedback: 1, system: 1 };
  function gate(msg) {
    document.body.classList.add('hq-locked');
    S = HQ = QA = CQ = SG = FN = null; view.member = ''; brief = '';
    all('.hq-tab').forEach(function (s) { if (!STATIC[s.id.slice(4)]) s.innerHTML = ''; });
    ['campaignList', 'customersBody', 'storesBody', 'feedbackBody', 'modBox', 'circleBox', 'releaseNotesBox'].forEach(function (id) { $(id).innerHTML = ''; });
    $('hqAside').hidden = $('hqMain').hidden = true; $('loginGate').hidden = false;
    notice('gateNotice', msg, msg ? 'error' : '');
  }
  function load() {
    if (!token) { gate(); return Promise.resolve(false); }
    $('refreshBtn').disabled = true;
    // Asked together, customers first: they decide when the page can open, the rest fills in behind them.
    var customers = api('/admin/customers'), rest = Promise.all([
      api('/ops-hq/overview').then(function (r) { HQ = r.ops_hq; }, function (e) { HQ = { error: e.message }; }),
      api('/ops-hq/qa').then(function (r) { QA = r.qa; }, function (e) { QA = { error: e.message }; }),
      circleQueue(), signalList(), siteFunnel(),
      Promise.all([api('/version').catch(function () { return null; }), fetch('/release-manifest.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })]).then(function (r) { REL = r; }),
    ]);
    return customers.then(function (data) {
      S = data;
      document.body.classList.remove('hq-locked');
      $('loginGate').hidden = true; $('hqAside').hidden = $('hqMain').hidden = false;
      $('stamp').textContent = 'Son güncelleme ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      if (!S.founder_pulse) notice('globalNotice', 'Sunucu henüz bu panelin beklediği sürümde değil. Şirket göstergeleri sunucu güncellenince dolacak; yönetim işlemleri çalışır.', 'error');
      render();
      return rest.then(function () { if (S) render(); return true; });
    }, function (e) {
      if (e.status === 401) { token = ''; localStorage.removeItem('ops_token'); sessionStorage.removeItem('ops_account_session'); gate('Oturumunuzun süresi doldu. Yeniden giriş yapın.'); }
      // A customer who lands here keeps the session of their own panel.
      else if (e.status === 403) { token = ''; gate('Bu hesap kurucu hesabı değil. Kurucu e-postasıyla giriş yapın.'); }
      else if (S) notice('globalNotice', 'Veriler yenilenemedi, ekrandakiler bir önceki okumadan. ' + e.message, 'error');
      else gate('Veriler alınamadı. ' + e.message);
      return false;
    }).then(function (ok) { $('refreshBtn').disabled = false; return ok; });
  }

  function circleQueue() {
    return api('/ops-hq/circle/queue').then(function (r) { CQ = r; }, function (e) { CQ = { error: e.status === 404 ? 'Sunucu henüz Circle yönetimini içeren sürümde değil.' : 'Şikâyetler ve itirazlar okunamadı. Birkaç dakika sonra yenileyin.', down: e.status !== 404 }; });
  }
  function signalList() { return api('/ops-hq/circle/signals').then(function (r) { SG = r; }, function () { SG = { error: 'Ödül kayıtları incelenemedi. Birkaç dakika sonra yenileyin.' }; }); }
  function siteFunnel() {
    var days = view.site;
    return api('/ops-hq/funnel?days=' + days).then(function (r) { if (days === view.site) FN = r.conversion_funnel; }, function (e) { if (days === view.site) FN = { error: e.status === 404 ? 'Sunucu henüz bu sayacı içeren sürümde değil.' : e.message }; });
  }
  function circleWaiting() { return CQ && !CQ.error ? CQ.reports.length + CQ.appeals.length : 0; }

  /* ── What needs the founder today: one list, used by the overview and the risk page ── */
  function attention() {
    var P = S.founder_pulse, out = [], add = function (tone, icon, fam, title, sub, go) { out.push({ tone: tone, icon: icon, fam: fam, title: title, sub: sub, go: go }); };
    var refunds = pendingRefunds();
    if (P && !P.revenue.complete) add('critical', 'financial', 'finance', 'Stripe ödeme kayıtları okunamadı', 'Gelir toplamı eksik kalmasın diye gösterilmiyor. Sistem sayfasından Stripe bağlantısını kontrol edin.', 'system');
    if (P && P.revenue.past_due.length) add('critical', 'bell', 'tax', P.revenue.past_due.length + ' müşterinin ödemesi alınamadı', P.revenue.past_due.map(who).slice(0, 3).join(', '), 'revenue');
    if (refunds.length) add('critical', 'financial', 'finance', refunds.length + ' iade talebi yanıt bekliyor', refunds.map(function (r) { return r.user_email; }).slice(0, 2).join(', '), 'revenue');
    if (CQ && CQ.down) add('warning', 'ask', 'customers', 'Circle şikâyetleri okunamadı', 'Bekleyen bir şikâyet olup olmadığı şu an bilinmiyor.', 'feedback');
    if (circleWaiting()) add('warning', 'ask', 'customers', circleWaiting() + ' Circle kararı sizi bekliyor', [CQ.reports.length ? CQ.reports.length + ' şikâyet edilen içerik' : '', CQ.appeals.length ? CQ.appeals.length + ' görev itirazı' : ''].filter(Boolean).join(', '), 'feedback');
    if (SG && !SG.error && SG.signals.length) add('warning', 'gift', 'customers', SG.signals.length + ' ödül örüntüsüne bakılmalı', 'Kötüye kullanım olabilir, kanıt değildir.', 'feedback');
    if (P && P.revenue.canceling.length) add('warning', 'down', 'tax', P.revenue.canceling.length + ' abonelik dönem sonunda bitiyor', P.revenue.canceling.map(who).slice(0, 3).join(', '), 'revenue');
    var broken = stores().filter(function (s) { return s.problem && s.kind === 'real'; });
    if (broken.length) add('warning', 'building', 'products', broken.length + ' mağaza bağlantısı sorunlu', broken.map(function (s) { return s.name; }).slice(0, 2).join(', '), 'stores');
    if (P && P.revenue.unverified.length && P.revenue.complete) add('warning', 'note', 'customers', P.revenue.unverified.length + ' ücretli paketin ödeme kaydı yok', 'Paket elle açılmış olabilir. Gelire eklenmedi.', 'revenue');
    var today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), due = (HQ && HQ.risks || []).filter(function (r) { return r.status !== 'Closed' && r.review_on && r.review_on <= today; }), over = (HQ && HQ.campaigns || []).filter(function (c) { return c.status === 'Running' && c.over_budget; });
    if (over.length) add('critical', 'note', 'marketing', over.length + ' kampanya bütçe sınırını aştı', over.map(campaignName).slice(0, 2).join(', '), 'notify');
    if (due.length) add('warning', 'note', 'reports', due.length + ' riskin kontrol günü geldi', due.map(function (r) { return r.description; })[0], 'risks');
    if (P && P.goal && (P.goal.state === 'behind' || P.goal.state === 'missed')) add('warning', 'down', 'finance', P.goal.state === 'missed' ? 'Gelir hedefinin tarihi geçti' : 'Gelir hedefinin gerisindesiniz', 'Hedefe ' + usd(P.goal.gap_usd) + ' kaldı.', 'scenarios');
    if (QA && QA.open_defects_count) add('warning', 'stage3d', 'reports', QA.open_defects_count + ' açık yazılım hatası var', 'Son test koşumlarında bulundu.', 'opshq');
    // The overview shows only the first few: what is critical must not wait behind a reminder.
    return out.filter(function (a) { return a.tone === 'critical'; }).concat(out.filter(function (a) { return a.tone !== 'critical'; }));
  }
  // Reports about Circle content have their own list with decisions.
  function feedback() { return (S.feedback_submissions || []).filter(function (f) { return f.category !== 'moderation'; }); }
  function pendingRefunds() { return (S.refund_requests || []).filter(function (r) { return r.status === 'pending'; }); }
  function stores() {
    var kinds = {}; (S.customers || []).forEach(function (c) { kinds[String(c.email).toLowerCase()] = c.account_segment; });
    var rows = [];
    (S.customers || []).forEach(function (c) {
      (c.stores || []).forEach(function (s) {
        rows.push({ ch: s.platform || 'shopify', name: s.domain || 'Adı kayıtlı değil', owner: c.email, kind: c.account_segment, synced: s.last_synced_at, linked: s.updated_at || s.connected_at, detail: s.billing_plan ? word(PLAN, s.billing_plan) + ' paketi Shopify üzerinden' : '',
          problem: s.status !== 'connected' ? 'Bağlantı kopuk' : s.needs_reauth ? 'Yeniden izin gerekiyor' : '' });
      });
    });
    (S.marketplaces || []).forEach(function (m) {
      rows.push({ ch: String(m.channel || '').toLowerCase(), name: m.store_label || m.store_identifier, owner: m.user_email, kind: kinds[String(m.user_email).toLowerCase()] || 'real', synced: m.last_synced_at,
        detail: n(m.last_orders_count) + ' sipariş, ' + n(m.last_products_count) + ' ürün', problem: m.last_error || (m.status !== 'connected' ? 'Bağlantı kopuk' : '') });
    });
    return rows;
  }
  function attentionList(rows) {
    if (!rows.length) return empty('Bugün sizi bekleyen acil bir konu yok.');
    return '<ul class="od-next">' + rows.map(function (a) { return '<li><button type="button" data-go="' + a.go + '">' + badge(a.icon, a.fam) + '<span class="od-grow"><b>' + esc(a.title) + '</b><small>' + esc(a.sub) + '</small></span>' + ico('chevron') + '</button></li>'; }).join('') + '</ul>';
  }

  function chips(act, list, on) { return '<div class="exp2-subtabs" role="group">' + list.map(function (c) { return '<button type="button" class="exp2-subtab' + (String(c[0]) === String(on) ? ' active' : '') + '" aria-pressed="' + (String(c[0]) === String(on)) + '" data-act="' + act + '" data-v="' + esc(c[0]) + '">' + esc(c[1]) + '</button>'; }).join('') + '</div>'; }
  // Where the figures of a page come from. Shown closed at the end of the page.
  var STRIPE = ['Abonelik ve gelir', 'Stripe abonelikleri ve Shopify faturalama kaydı', 'Sayfa her açıldığında okunur'], USERS = ['Hesaplar', 'OPS kullanıcı kaydı, test ve demo hesapları ayrı', 'Sayfa her açıldığında okunur'], INPUT = ['Reklam, sabit gider, servis gideri ve kasa', 'Finansal senaryolar sayfasına sizin yazdığınız tutarlar', 'Siz değiştirince'], AI = ['Yapay zekâ maliyeti', 'Sağlayıcının bildirdiği kullanım ve yayınlanan fiyat', 'Son 30 gün'];
  var SOURCES = {
    overview: [STRIPE, USERS, INPUT], growth: [USERS, ['Site ziyareti', 'Ana sayfa ve kayıt ekranının sayacı, kişi bilgisi tutulmaz', 'Seçtiğiniz dönem']], revenue: [STRIPE, ['İade talepleri', 'Müşterinin panelden gönderdiği talep', 'Son 100 talep']],
    retention: [USERS, STRIPE, ['Kullanım günleri', 'Hesabın OPS’u açtığı günler', 'Günde bir kayıt'], INPUT, AI], ideal: [USERS, STRIPE], scenarios: [STRIPE, USERS, INPUT, AI], ai: [AI, STRIPE],
    risks: [['Bugünkü uyarılar', 'Ödeme, mağaza, Circle ve test kayıtları', 'Sayfa her açıldığında okunur'], ['Kayıtlı riskler', 'Ekibin 1 ile 5 arası değerlendirmesi, ölçüm değil', 'Siz değiştirince']],
    opshq: [['Test koşumları ve hatalar', 'Otomatik testlerin gönderdiği sonuçlar', 'Her test koşumunda'], ['İşler ve onaylar', 'Geliştirme planı ve sizin onaylarınız', 'Siz onaylayınca']],
  };
  function sources() {
    var list = SOURCES[tab], at = S.founder_pulse && S.founder_pulse.generated_at;
    return !list ? '' : '<details class="hq-gap hq-source"><summary>Bu sayılar nereden geliyor</summary><div class="hq-rows">' + list.map(function (s) { return '<div><span class="od-grow"><b>' + esc(s[0]) + '</b><small>' + esc(s[1]) + '</small></span><small>' + esc(s[2]) + '</small></div>'; }).join('') + '</div>' + (at ? '<p class="od-note">Son okuma ' + date(at, 1) + '. Para tutarları ABD dolarıdır.</p>' : '') + '</details>';
  }

  /* ── Records the founder writes: goal, risks, campaigns, market size ── */
  function entry(name, label, v, o) {
    o = o || {};
    var at = ' name="' + name + '" class="' + (o.pick ? 'exp2-select' : o.area ? 'exp2-textarea' : 'exp2-input') + '"' + (o.need ? ' required' : ''), has = v === null || v === undefined ? '' : esc(v);
    return '<label class="od-field' + (o.area ? ' wide' : '') + '"><span>' + esc(label) + '</span>' + (o.pick ? '<select' + at + '>' + o.pick.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(p[0]) === String(v) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'
      : o.area ? '<textarea' + at + ' rows="2" maxlength="400">' + has + '</textarea>' : '<input' + at + ' type="' + (o.type || 'text') + '"' + (o.type === 'number' ? ' min="' + (o.min || 0) + '" step="' + (o.step || '0.01') + '" inputmode="decimal"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + ' value="' + has + '" />') + '</label>';
  }
  function recordForm(kind, id, fields, save_) { return '<form class="hq-record" data-record="' + kind + '" data-id="' + esc(id || '') + '">' + fields.join('') + '<div class="wide od-btns"><button type="submit" class="exp2-btn exp2-btn-primary exp2-btn-sm">' + (save_ || 'Kaydet') + '</button></div><p class="wide od-note" role="status"></p></form>'; }
  function fold(title, body) { return '<details><summary>' + esc(title) + '</summary>' + body + '</details>'; }
  var GOAL = { reached: ['Hedefe ulaşıldı', 'live'], ahead: ['Hedefe uygun', 'live'], behind: ['Hedefin gerisinde', 'warning'], missed: ['Hedef tarihi geçti', 'critical'], unknown: ['Karşılaştırılamıyor', 'unavailable'] };
  function goalPanel(P) {
    var G = P.goal || { state: 'none' }, form = recordForm('goal', '', [entry('target_mrr_usd', 'Hedef aylık gelir, $', G.target_mrr_usd, { type: 'number', min: 1 }), entry('by', 'Hangi tarihe kadar', G.by, { type: 'date' })], 'Hedefi kaydet');
    if (G.state === 'unreadable') return panel('Hedef ve gerçekleşen', empty(G.reason + '.'));
    if (G.state === 'none') return panel('Hedef ve gerçekleşen', '<p class="hq-muted">Kayıtlı bir gelir hedefi yok. Tutarı ve tarihi yazınca bugünkü gelir, olması gereken gelir ve gereken aylık artış burada yan yana görünür.</p>' + form);
    var top = Math.max(G.target_mrr_usd, G.actual_mrr_usd || 0, G.expected_today_usd || 0), bar = function (label, v, cls) { return num(v) === null ? '' : '<div class="hq-bar ' + (cls || '') + '" style="--w:' + Math.max(0, v / top * 100) + '%"><span>' + label + '</span><b>' + usd(v) + '</b><i></i></div>'; }, per = function (v) { return usd(v) + ' / ay'; };
    return panel('Hedef ve gerçekleşen', '<p>' + pill(GOAL[G.state][0], GOAL[G.state][1]) + '</p><div class="hq-two even" style="margin-top:14px"><div class="hq-bars">' + bar('Bugünkü aylık gelir', G.actual_mrr_usd, 'top') + bar('Bugün olması gereken', G.expected_today_usd) + bar('Hedef, ' + date(G.by), G.target_mrr_usd) + '</div>' +
      ledger([['Kalan süre', n(G.days_left) + ' gün'], ['Hedefe kalan', num(G.gap_usd) === null ? none() : usd(Math.max(0, G.gap_usd))], ['Gereken aylık artış', G.state === 'reached' || G.state === 'missed' ? 'Yok' : val(G.needed_per_month_usd, per)], ['Ölçülen aylık artış', val(G.pace_per_month_usd, per, 'En az 14 günlük gelir kaydı gerekiyor')]]) + '</div>' +
      '<p class="od-note">' + (G.reason ? esc(G.reason) + '. ' : '') + 'Hedef ' + date(G.set_on) + ' tarihinde kondu' + (num(G.start_mrr_usd) === null ? '' : ', o gün gelir ' + usd(G.start_mrr_usd) + ' idi') + '. “Bugün olması gereken” eşit adımlarla ilerleme varsayar, tahmin değildir.</p>' +
      fold('Hedefi değiştir', '<p class="hq-muted">Kaydedince ilerleme bugünden yeniden sayılır. İki alanı da boş bırakırsanız hedef kalkar.</p>' + form));
  }
  var RSTAT = { Active: ['Açık', 'warning'], Reduced: ['Önlem alındı', 'live'], Closed: ['Kapandı', 'unavailable'] }, RCAT = { Compliance: 'Uyum', Security: 'Güvenlik', Competition: 'Rekabet', Trust: 'Güven', Conversion: 'Dönüşüm', Finance: 'Finans', Operations: 'Operasyon' };
  function pairs(map) { return Object.keys(map).map(function (k) { return [k, Array.isArray(map[k]) ? map[k][0] : map[k]]; }); }
  function riskForm(r) {
    var five = [1, 2, 3, 4, 5].map(function (i) { return [i, i]; }), own = !r || r.own; r = r || { probability: 3, impact: 3, status: 'Active' };
    return recordForm('risks', r.id, (own ? [entry('description', 'Risk nedir', r.description, { area: 1, need: 1 }), entry('category', 'Alan', r.category, { pick: pairs(RCAT) })] : []).concat([entry('status', 'Durum', r.status, { pick: pairs(RSTAT) }), entry('probability', 'Olasılık, 1 ile 5', r.probability, { pick: five }), entry('impact', 'Etki, 1 ile 5', r.impact, { pick: five }), entry('review_on', 'Ne zaman yeniden bakılacak', r.review_on, { type: 'date' }), entry('next_step', 'Sıradaki adım', r.next_step, { area: 1 }), entry('note', 'Not', r.note, { area: 1 })]));
  }
  var CSTAT = { Planned: ['Planlandı', ''], Running: ['Sürüyor', 'live'], Finished: ['Bitti', 'info'], Stopped: ['Durduruldu', 'unavailable'] };
  var CNAMES = { 'Your First AI COO': 'İlk yapay zekâ işletme müdürünüz', 'Hidden Profit Leaks': 'Gizli kâr kayıpları', 'Stop Guessing': 'Tahmin etmeyi bırakın' };
  function campaignName(c) { return CNAMES[c.name] || c.name; }
  function campaignForm(c) {
    c = c || { status: 'Planned' };
    return recordForm('campaigns', c.id, [entry('name', 'Ad', c.name, { need: 1, max: 120 }), entry('status', 'Durum', c.status, { pick: pairs(CSTAT) }), entry('audience', 'Hedef müşteri', c.audience, { area: 1 }), entry('channel', 'Kanal', c.channel, { max: 120 }), entry('budget_cap_usd', 'Bütçe üst sınırı, $', c.budget_cap_usd, { type: 'number' }), entry('hypothesis', 'Beklenti: ne olacağını düşünüyorsunuz', c.hypothesis, { area: 1 }), entry('measure', 'Hangi sayıyla ölçülecek', c.measure, { area: 1 }), entry('stop_rule', 'Hangi durumda durdurulacak', c.stop_rule, { area: 1 }), entry('spent_usd', 'Şimdiye kadar harcanan, $', c.spent_usd, { type: 'number' }), entry('result', 'Sonuç', c.result, { area: 1 })]);
  }

  /* ── Pages ── */
  var NOPULSE = 'Bu sayfa sunucu güncellendiğinde dolacak. Şu an gösterilecek ölçüm yok.';
  var PAGES = {};

  PAGES.overview = function (P) {
    var R = P.revenue, A = P.acquisition, U = P.unit_economics, st = A.steps, att = attention();
    var verdict = !R.complete ? 'Ödeme kayıtları okunamadı, gelir şu an bilinmiyor' : R.paying ? n(R.paying) + ' ödeyen müşteri ayda ' + usd(R.mrr_usd) + ' kazandırıyor' : st.accounts ? 'Henüz ödeyen müşteri yok, ' + n(st.accounts) + ' gerçek hesap var' : 'İlk gerçek müşteri bekleniyor';
    var pace = A.new_last_30d ? 'Son 30 günde ' + n(A.new_last_30d) + ' yeni kayıt geldi' : 'Son 30 günde yeni kayıt gelmedi';
    pace += A.new_prev_30d ? ', önceki 30 günde ' + n(A.new_prev_30d) + ' idi.' : '.';
    var hist = P.mrr_history || [], net = num(U.monthly_net_usd);
    var kpi = function (label, value, foot, go, fam, series) {
      return '<button type="button" class="od-kpi" data-go="' + go + '" data-fam="' + fam + '"><span class="od-kpi-top">' + esc(label) + '</span><span class="exp2-kpi-val">' + value + '</span><span class="od-kpi-foot"><span>' + esc(foot) + '</span>' + O.spark(series || [], label) + '</span></button>';
    };
    var max = Math.max(st.accounts, 1);
    var stairs = [['accounts', 'Kayıt oldu', 'growth', ''], ['connected', 'Mağaza bağladı', 'stores', 'kayıtların'], ['analysed', 'Analiz çalıştırdı', 'customers', 'kayıtların'], ['paying', 'Ödüyor', 'revenue', 'kayıtların']].map(function (s) {
      var v = st[s[0]];
      return '<button type="button" class="od-tower" data-go="' + s[2] + '" data-fam="' + (s[0] === 'paying' ? 'finance' : 'customers') + '"><svg viewBox="0 0 60 190" aria-hidden="true"><ellipse class="od-shadow" cx="30" cy="172" rx="28" ry="11"/>' + O.prism(30, 180, 46, Math.max(0.5, v / max * 142)) + '</svg>' +
        '<b>' + n(v) + '</b><span>' + s[1] + '</span><small>' + (s[3] && st.accounts ? s[3] + ' ' + pct(v / st.accounts * 100, 0) : '') + '</small></button>';
    }).join('');
    var qa = QA && QA.runs && QA.runs[0];
    var dir = [
      ['growth', 'marketing', 'marketing', 'Müşteri kazanımı', 'Kayıtlar, siteden gelenler ve büyüme adımları', n(A.new_last_7d) + ' kayıt bu hafta'],
      ['revenue', 'financial', 'finance', 'Gelir ve abonelik', 'Paketler, iadeler ve riskteki ödemeler', R.at_risk_usd ? usd(R.at_risk_usd) + ' riskte' : 'Riskte ödeme yok'],
      ['ideal', 'customer', 'customers', 'İdeal müşteri', 'Kimler ödemeye geçiyor', P.ideal_customer.ready ? strongest(P).label : n(P.ideal_customer.paying) + ' / ' + P.ideal_customer.needed + ' ödeyen müşteri'],
      ['market', 'market', 'market', 'Pazar ve rakipler', 'Fiyat konumunuz ve kaynakları', n(P.competitors.length) + ' rakip izleniyor'],
      ['scenarios', 'simulator', 'future', 'Finansal senaryolar', 'Hedef gelir ve 12 aylık deneme', P.forecast.ready ? '90 günlük beklenti hazır' : 'Beklenti için veri birikiyor'],
      ['risks', 'bell', 'tax', 'Riskler', 'Bugünkü uyarılar ve kayıtlı riskler', att.length ? n(att.length) + ' uyarı' : 'Uyarı yok'],
      ['ai', 'wand', 'inventory', 'Yapay zekâ maliyeti', 'Hangi özellik ne kadar harcıyor', P.ai_cost.available ? usd(P.ai_cost.cost_usd) + ' son 30 gün' : 'Veri yok'],
      ['opshq', 'stage3d', 'reports', 'Yazılım geliştirme', 'Sürüm, testler, hatalar ve onaylar', qa ? 'Son test ' + (qa.status === 'passed' ? 'geçti' : 'kaldı') : 'Test kaydı yok'],
    ];
    return '<div class="od-hero"><div class="od-hero-main"><h1 class="exp2-h1">' + esc(verdict) + '</h1><p class="exp2-subtitle">' + esc(pace) + '</p>' +
      '<div class="od-btns">' + '<button type="button" class="exp2-btn exp2-btn-primary" data-act="brief">' + ico('ask') + 'Durumu yorumlat</button><button type="button" class="exp2-btn" data-go="notify">Müşterilere yaz</button></div></div>' +
      '<div class="od-hero-next"><h2>Bugün bakmanız gerekenler</h2>' + attentionList(att.slice(0, 4)) + '</div></div>' +
      '<div id="briefBox" class="hq-panel hq-tint hq-brief" data-fam="finance" style="margin-bottom:20px" aria-live="polite"' + (brief ? '' : ' hidden') + '>' + brief + '</div>' +
      '<div class="od-kpis">' +
      kpi('Aylık düzenli gelir', val(R.mrr_usd, usd), R.complete ? 'Yıllık karşılığı ' + usd(R.arr_usd) : 'Stripe okunamadı', 'revenue', 'finance', hist.map(function (h) { return h.mrr_usd; })) +
      kpi('Müşteri başına gelir', val(R.arpa_usd, usd), R.arpa_usd === null ? 'Ödeyen müşteri gelince' : 'Ödeyen başına, aylık', 'revenue', 'customers') +
      kpi('Yeni kayıt, 30 gün', n(A.new_last_30d), num(A.change_pct) === null ? 'Oran için veri az' : 'Önceki döneme göre ' + (A.change_pct > 0 ? '+' : '') + pct(A.change_pct), 'growth', 'marketing', A.months.map(function (m) { return m.signups; })) +
      kpi('Aylık net sonuç', val(net, usd), net === null ? 'Giderlerinizi girin' : net >= 0 ? 'Gelir gideri karşılıyor' : 'Gider gelirden fazla', 'scenarios', 'future') + '</div>' +
      panel('Kayıttan gelire', '<div class="hq-stairs">' + stairs + '</div><p class="od-note">Yalnızca gerçek müşteriler. ' + others(P) + ' bu sayılara girmez. Bir basamağa dokunarak ayrıntısını açın.</p>') +
      '<h2 class="hq-gap">Şirketin bölümleri</h2><div class="od-dir">' + dir.map(function (d) {
        return '<div class="od-dir-item" data-fam="' + d[2] + '"><button type="button" class="od-dir-open" data-go="' + d[0] + '"><span class="od-badge">' + ico(d[1]) + '</span><b>' + esc(d[3]) + '</b><small>' + esc(d[4]) + '</small><em>' + esc(d[5]) + '</em></button></div>';
      }).join('') + '</div>';
  };
  function others(P) { var a = P.accounts; return n(a.test) + ' test, ' + n(a.demo) + ' demo ve ' + n(a.internal) + ' kurucu hesabı'; }
  function strongest(P) { return P.ideal_customer.groups.filter(function (g) { return g.key === P.ideal_customer.strongest; })[0] || { label: '' }; }

  function activation(P) {
    var V = P.activation;
    if (!V) return '';
    var v = V.views.filter(function (x) { return x.days === view.days && x.group === view.group; })[0], s = v.steps;
    var row = function (label, k, key) { var r = v.rates_pct[k]; return '<div class="hq-bar" style="--w:' + (s.accounts ? s[k] / s.accounts * 100 : 0) + '%"><span>' + label + '</span><b>' + n(s[k]) + '</b><i></i><small>' + (k === 'accounts' ? 'Başlangıç' : num(r) === null ? 'Oran için en az ' + V.min_sample + ' hesap gerekiyor' : 'Hesapların ' + pct(r)) + '</small></div>'; };
    return panel('Kayıttan ödemeye', '<div class="hq-pick">' + chips('v-days', [[0, 'Tüm zamanlar'], [30, 'Son 30 gün'], [90, 'Son 90 gün'], [365, 'Son 1 yıl']], view.days) + chips('v-group', V.views.filter(function (x) { return x.days === 0; }).map(function (x) { return [x.group, x.label]; }), view.group) + '</div>' +
      (s.accounts ? '<div class="hq-bars hq-steps">' + row('Kayıt oldu', 'accounts') + row('Mağaza bağladı', 'connected') + row('Analiz çalıştırdı', 'analysed') + row('Ödüyor', 'paying') + '</div>' : empty('Bu seçime uyan gerçek hesap yok.')) + '<p class="od-note">Dönem, kayıt tarihine göredir. Adımlar bugünkü durumu gösterir.</p>', 'hq-gap');
  }

  PAGES.growth = function (P) {
    var A = P.acquisition, st = A.steps, f = FN, c = (f && f.counts) || {}, r = (f && f.rates_pct) || {};
    var max = Math.max.apply(null, A.months.map(function (m) { return m.signups; }).concat([1])), total = A.months.reduce(function (a, m) { return a + m.signups; }, 0);
    var cols = '<div class="hq-cols" style="--n:12">' + A.months.map(function (m) {
      return '<div class="hq-col" title="' + esc(O.monthLabel(m.month) + ': ' + m.signups + ' kayıt, ' + m.paying + ' ödüyor') + '">' + (m.signups ? '<b>' + m.signups + '</b>' : '') + '<i style="height:' + (m.signups / max * 72) + '%;--p:' + (m.signups ? m.paying / m.signups * 100 : 0) + '%"></i><span>' + esc(O.monthLabel(m.month)) + '</span></div>';
    }).join('') + '</div><div class="hq-legend"><span><i></i>Kayıt</span><span><i class="full"></i>Bunlardan bugün ödeyen</span></div>' + (A.undated ? '<p class="od-note">' + n(A.undated) + ' hesabın kayıt tarihi yok, grafikte yer almıyor.</p>' : '');
    var losses = [['Mağaza bağlama', st.accounts - st.connected, 'mağazasını bağlamadı'], ['İlk analiz', st.connected - st.analysed, 'mağazasını bağladı ama analiz çalıştırmadı'], ['Ödeme', st.analysed - st.paying, 'analiz çalıştırdı ama ödemeye geçmedi']].sort(function (a, b) { return b[1] - a[1]; })[0];
    var step = losses[0] === 'İlk analiz' ? { text: 'Mağazasını bağlayıp analiz çalıştırmayan hesaplara yazın ve ilk sorularını birlikte sorun.', act: '<button type="button" class="exp2-btn exp2-btn-primary exp2-btn-sm" data-go="customers">Müşterileri aç</button>' }
      : (function (l) { return { text: l.title + '. ' + l.why, act: btn('E-postayı hazırla', 'lever', 'data-key="' + l.key + '"', 'exp2-btn-primary') }; })(P.levers[losses[0] === 'Ödeme' ? 1 : 0]);
    var siteRow = function (label, v, of, rate) { return '<div class="hq-bar" style="--w:' + (num(rate) === null ? 0 : Math.min(100, rate)) + '%"><span>' + label + '</span><b>' + n(v) + '</b><i></i><small>' + (num(rate) === null ? 'Oran için ziyaret kaydı yok' : of + ' ' + pct(rate)) + '</small></div>'; };
    return head('Müşteri kazanımı', 'Kaç kişi geliyor, nerede takılıyor ve hangi adım büyütür.') +
      insight(panel('Son 12 ayın kayıtları', total ? cols : empty('Son 12 ayda gerçek kayıt yok. Test ve demo hesapları burada sayılmaz.')),
        answers(A.new_last_30d ? 'Son 30 günde ' + A.new_last_30d + ' gerçek kayıt geldi.' : 'Son 30 günde gerçek kayıt gelmedi.',
          st.accounts ? 'En büyük kayıp ' + losses[0].toLocaleLowerCase('tr') + ' adımında: ' + n(Math.max(0, losses[1])) + ' hesap ' + losses[2] + '.' : 'Kayıt olmadan kaybın nerede olduğu ölçülemez.',
          st.accounts ? step.text : 'Siteye ziyaretçi getiren ilk kampanyayı başlatın.', st.accounts ? step.act : '<button type="button" class="exp2-btn exp2-btn-primary" data-go="notify">Kampanya planını aç</button>')) +
      activation(P) + '<div class="hq-two even hq-gap">' +
      panel('Siteden kayda', chips('v-site', [[7, '7 gün'], [30, '30 gün'], [90, '90 gün'], [365, '1 yıl']], view.site) + (!f ? empty('Yükleniyor') : f.error ? empty(f.error) : !(c.homepage_visit || c.demo_interaction || c.pricing_view || c.homepage_to_register_click || c.register_completed) ? empty(f.durable ? 'Bu dönemde site ziyareti kaydedilmedi.' : 'Sunucu son yeniden başladığından beri site ziyareti kaydedilmedi.') : '<div class="hq-bars">' + siteRow('Ana sayfayı açan', c.homepage_visit, 'Başlangıç', c.homepage_visit ? 100 : null) + siteRow('Demoyu deneyen', c.demo_interaction, 'Ziyaretlerin', r.demo_interaction) + siteRow('Fiyatlara bakan', c.pricing_view, 'Ziyaretlerin', r.pricing_view) + siteRow('Kayda tıklayan', c.homepage_to_register_click, 'Ziyaretlerin', r.homepage_to_register) + siteRow('Kaydını tamamlayan', c.register_completed, 'Kayıt sayfasını açanların', r.register_completion) + '</div><p class="od-note">' + (f.durable ? 'Her tarayıcı oturumu her adımda bir kez sayılır.' + (f.since ? ' Kayıt ' + date(f.since) + ' tarihinde başladı.' : '') : 'Kalıcı sayaç tablosu veritabanına henüz eklenmedi. Bu sayılar sunucu yeniden başlayınca sıfırlanır ve seçilen dönemi göstermez.') + '</p>')) +
      panel('Büyüme adımları', '<div class="hq-rows">' + P.levers.map(function (l) { return '<div><span class="od-grow"><b>' + esc(l.title) + '</b><small>' + esc(l.metric) + '</small></span>' + btn('E-postayı hazırla', 'lever', 'data-key="' + l.key + '"') + '</div>'; }).join('') + '</div>') + '</div>';
  };

  PAGES.retention = function (P) {
    var T = P.retention, L = P.lifetime, U = P.unit_economics;
    if (!T) return head('Elde tutma', 'Müşteriler kalıyor mu ve bir müşteri ne kadar değer getiriyor.') + empty(NOPULSE);
    var cell = function (v, p, of) { return !of ? '<td class="none">Kayıt yok</td>' : '<td style="--heat:' + (v / of * 62).toFixed(0) + '%"><b>' + (num(p) === null ? n(v) + ' / ' + n(of) : pct(p)) + '</b></td>'; };
    var any = T.cohorts.some(function (c) { return c.accounts; });
    var map = '<table class="hq-cohort"><thead><tr><th>Kayıt ayı</th><th>Hesap</th><th>Son 30 günde kullandı</th><th>Ödüyor</th></tr></thead><tbody>' + T.cohorts.map(function (c) { return '<tr><th scope="row">' + esc(O.monthLabel(c.month)) + '</th><td>' + n(c.accounts) + '</td>' + cell(c.active, c.active_pct, c.accounts) + cell(c.paying, c.paying_pct, c.accounts) + '</tr>'; }).join('') + '</tbody></table><p class="od-note">Kullanım, son analiz tarihine göredir. ' + T.min_sample + ' hesaptan küçük aylarda oran yerine sayı yazılır.</p>';
    var back = function (d, label) { return [label, num(d.rate_pct) !== null ? pct(d.rate_pct) + ' (' + n(d.returned) + ' / ' + n(d.eligible) + ')' : none(d.eligible ? 'Şu an ' + n(d.eligible) + ' hesap ölçülebiliyor, en az ' + T.min_sample + ' gerekiyor' : d.first_possible ? 'İlk ölçüm en erken ' + date(d.first_possible) : 'Kullanım günleri yeni kaydedilmeye başlandı')]; };
    var quiet = T.older_accounts - T.still_active;
    return head('Elde tutma', 'Müşteriler kalıyor mu ve bir müşteri ne kadar değer getiriyor.') +
      insight(panel('Kayıt aylarına göre kalanlar', any ? map : empty('Son 6 ayda gerçek kayıt yok.')),
        answers(T.older_accounts ? '30 günden eski ' + n(T.older_accounts) + ' hesabın ' + n(T.still_active) + ' tanesi OPS’u hâlâ kullanıyor.' : 'Henüz 30 günü dolduran gerçek hesap yok.',
          num(T.churn_pct) !== null ? 'Son 30 günde ' + n(T.canceled_last_30d) + ' ödeyen müşteri ayrıldı, aylık kayıp ' + pct(T.churn_pct) + '.' : T.canceled_last_30d === null ? 'Ödeme kayıtları okunamadığı için ayrılan müşteri sayısı bilinmiyor.' : 'Son 30 günde ' + n(T.canceled_last_30d) + ' ödeyen müşteri ayrıldı. Oran için en az ' + T.min_sample + ' ödeyen müşteri gerekiyor.',
          quiet > 0 ? 'Son 30 günde analiz çalıştırmayan ' + n(quiet) + ' hesaba neyin eksik kaldığını sorun.' : 'Kalan müşterilerin en çok kullandığı özelliği öğrenin.', quiet > 0 ? '<button type="button" class="exp2-btn exp2-btn-primary" data-act="winback">E-postayı hazırla</button>' : '')) +
      '<div class="hq-two even hq-gap">' +
      panel('Bir müşterinin değeri', '<div class="hq-big">' + val(L.ltv_usd, usd, L.reason) + '</div><p class="hq-muted">Bir müşterinin ayrılana kadar bırakacağı tahmini katkı.</p>' + ledger([['Müşteri başına aylık katkı', val(L.contribution_usd, usd)], ['Müşteri kazanma maliyeti', val(U.cac_usd, usd, U.cac_usd === null ? (U.new_paying_30d === 0 ? 'Son 30 günde yeni ödeyen müşteri yok' : 'Aylık reklam tutarını Finansal senaryolar sayfasına yazın') : '')], ['Değerin maliyete oranı', num(L.ltv_cac) === null ? none() : n(L.ltv_cac) + ' kat'], ['Maliyetin geri dönüş süresi', num(L.payback_months) === null ? none() : n(L.payback_months) + ' ay']]) + '<p class="od-note">Katkı, müşteri başına gelirden ' + (U.ai_cost_included ? 'yapay zekâ maliyeti düşülerek' : 'hiçbir gider düşülmeden') + ' bulunur. Ödeme komisyonu ve destek gideri ölçülmediği için dahil değildir. Değer, son 30 günün kaybı aynen sürerse geçerlidir.</p>') +
      panel('Geri dönenler', ledger([['Son 7 günde OPS’u açan', val(T.used_last_7d)], back(T.d7, '7 gün sonra dönen'), back(T.d30, '30 gün sonra dönen'), ['Son 30 günde ayrılan ödeyen', val(T.canceled_last_30d)], ['Aylık müşteri kaybı', val(T.churn_pct, pct)]]) + '<p class="od-note">Dönen sayılmak için o günle başlayan haftada en az bir gün OPS’u açmak gerekir.' + (T.measured_since ? ' Kullanım günleri ' + date(T.measured_since) + ' tarihinden beri kaydediliyor, öncesi için veri yok.' : '') + '</p>') + '</div>';
  };

  PAGES.revenue = function (P) {
    var R = P.revenue, plans = ['starter', 'growth', 'scale'], max = Math.max.apply(null, plans.map(function (p) { return R.by_plan[p].mrr_usd; }).concat([1]));
    var refunds = S.refund_requests || [], hist = P.mrr_history || [], pend = pendingRefunds();
    var risk = function (list, text, cls) { return list.map(function (c) { return [esc(who(c)) + (c.name ? '<small>' + esc(c.email) + '</small>' : ''), esc(PLAN[c.plan]), usd(c.monthly_usd), pill(text, cls) + (c.current_period_end ? '<small>' + date(c.current_period_end) + '</small>' : ''), btn('Aç', 'open', 'data-email="' + esc(c.email) + '"')]; }); };
    var rows = risk(R.past_due, 'Ödeme alınamadı', 'critical').concat(risk(R.canceling, 'Dönem sonunda bitiyor', 'warning'), risk(R.unverified, 'Ödeme kaydı yok', 'unavailable'));
    return head('Gelir ve abonelik', 'Yalnızca ödeme kaydı bulunan abonelikler gelir sayılır.') +
      insight(panel('Paketlere göre aylık gelir', (R.paying ? '<div class="hq-big">' + val(R.mrr_usd, usd) + '</div><div class="hq-bars" style="margin-top:22px">' + plans.map(function (p) { var b = R.by_plan[p]; return '<div class="hq-bar" style="--w:' + b.mrr_usd / max * 100 + '%"><span>' + PLAN[p] + ', ' + usd(P.plan_prices[p]) + '</span><b>' + usd(b.mrr_usd) + '</b><i></i><small>' + n(b.count) + ' müşteri</small></div>'; }).join('') + '</div>' : empty('Ödeme kaydı olan müşteri henüz yok.')) + (R.complete ? '' : '<p class="od-note">Stripe okunamadı. Aşağıda yalnızca doğrulanabilen ' + usd(R.confirmed_mrr_usd) + ' var, toplam bundan fazla olabilir.</p>')),
        answers(!R.complete ? 'Toplam gelir şu an bilinmiyor.' : R.paying ? R.paying + ' müşteri ayda ' + usd(R.mrr_usd) + ' ödüyor.' : 'Henüz düzenli gelir yok.',
          !R.complete ? 'Stripe ödeme kayıtlarına ulaşılamadı.' : R.at_risk_usd ? 'Ödemesi alınamayan ve bitecek aboneliklerin toplamı ' + usd(R.at_risk_usd) + '.' : R.paying ? 'Ödemesi alınamayan ya da bitecek abonelik yok.' : 'Ücretli paketi olan hesaplar ödeme kaydıyla eşleşmedikçe gelire eklenmez.',
          pend.length ? 'Önce bekleyen ' + pend.length + ' iade talebini yanıtlayın.' : R.past_due.length ? 'Ödemesi alınamayan müşterilere kart bilgisini yenilemelerini yazın.' : R.canceling.length ? 'Ayrılacak müşterilere neden ayrıldıklarını sorun.' : 'Mağazasını bağlamış ücretsiz hesaplara geçişi anlatın.',
          pend.length ? '' : R.past_due.length || R.canceling.length ? btn('İlk müşteriyi aç', 'open', 'data-email="' + esc((R.past_due[0] || R.canceling[0]).email) + '"', 'exp2-btn-primary') : btn('E-postayı hazırla', 'lever', 'data-key="free_to_paid"', 'exp2-btn-primary'))) +
      '<div class="hq-two hq-gap">' + panel('Gelirin seyri', hist.length > 2 ? line(hist.map(function (h) { return h.mrr_usd; }), 'Aylık düzenli gelirin günlük kaydı', date(hist[0].day), date(hist[hist.length - 1].day)) : empty('Gelir geçmişi bu panel açıldıkça günlük olarak birikir. ' + (hist.length ? hist.length + ' günlük kayıt var, çizgi 3 günde başlar.' : 'Henüz kayıt yok.'))) +
      panel('Ödeme kanalı', ledger([['Shopify', n(R.by_channel.shopify.count) + ' müşteri, ' + usd(R.by_channel.shopify.mrr_usd)], ['Stripe', R.complete ? n(R.by_channel.stripe.count) + ' müşteri, ' + usd(R.by_channel.stripe.mrr_usd) : none()], ['Deneme süresinde', n(R.trialing)], ['Müşteri başına gelir', val(R.arpa_usd, usd)]])) + '</div>' +
      panel('İlgilenilmesi gereken abonelikler', table([['Müşteri'], ['Paket'], ['Aylık', 'num'], ['Durum'], ['', 'act']], rows, 'Sorunlu abonelik yok.'), 'hq-gap') +
      panel('İade talepleri', table([['Müşteri'], ['Tutar', 'num'], ['Gerekçe'], ['Durum'], ['', 'act']], refunds.map(function (r) {
        var open = r.status === 'pending', id = 'data-id="' + esc(r.id) + '" data-email="' + esc(r.user_email) + '"';
        return [esc(r.user_email) + '<small>' + date(r.created_at) + '</small>', num(r.amount) ? n(r.amount, 2) + ' ' + esc(r.currency || '') : none(), esc(r.reason || 'Yazılmamış'), pill(open ? 'Yanıt bekliyor' : r.status === 'approved' ? 'Onaylandı' : 'Reddedildi', open ? 'warning' : r.status === 'approved' ? 'live' : ''), open ? btn('Onayla', 'refund', id + ' data-do="approve"', 'exp2-btn-primary') + ' ' + btn('Reddet', 'refund', id + ' data-do="reject"') : ''];
      }), 'İade talebi yok.'), 'hq-gap');
  };

  PAGES.ideal = function (P) {
    var I = P.ideal_customer, best = strongest(P);
    return head('İdeal müşteri', 'Hangi gruptaki kullanıcılar ödemeye geçiyor.') +
      insight(panel('Gruplara göre ödemeye geçiş', P.acquisition.steps.accounts ? '<div class="hq-bars">' + I.groups.map(function (g) { return '<div class="hq-bar' + (g.key === I.strongest ? ' top' : '') + '" style="--w:' + (num(g.rate_pct) === null ? 0 : g.rate_pct) + '%"><span>' + esc(g.label) + '</span><b>' + (num(g.rate_pct) === null ? 'Veri az' : pct(g.rate_pct)) + '</b><i></i><small>' + n(g.accounts) + ' hesabın ' + n(g.paying) + ' tanesi ödüyor</small></div>'; }).join('') + '</div><p class="od-note">Bir hesap birden fazla grupta olabilir. ' + I.needed + ' hesaptan küçük gruplarda oran yazılmaz.</p>' : empty('Gerçek müşteri kaydı geldikçe gruplar burada oluşur.')),
        answers(I.ready ? 'En çok ödemeye geçen grup: ' + best.label.toLocaleLowerCase('tr') + '.' : 'İdeal müşteri profili henüz çıkarılamaz.',
          I.ready ? 'Bu gruptaki ' + best.accounts + ' hesabın ' + best.paying + ' tanesi ödüyor.' : 'Sağlam bir sonuç için en az ' + I.needed + ' ödeyen müşteri gerekiyor, şu an ' + I.paying + '.',
          I.ready ? 'Yeni kampanyanızda bu gruba seslenin.' : 'Ödeyen her müşteriye OPS’u neden seçtiğini sorun ve yanıtı not edin.', '<button type="button" class="exp2-btn exp2-btn-primary" data-go="' + (I.ready ? 'notify' : 'customers') + '">' + (I.ready ? 'Kampanyaları aç' : 'Müşterileri aç') + '</button>'));
  };

  PAGES.market = function (P) {
    var priced = P.competitors.filter(function (c) { return num(c.entry_price_usd) !== null; }).sort(function (a, b) { return a.entry_price_usd - b.entry_price_usd; });
    var pr = P.plan_prices, max = Math.max.apply(null, priced.map(function (c) { return c.entry_price_usd; }).concat([pr.scale]));
    var pos = function (v) { return v <= 0 ? 0 : 12 + 88 * Math.log(Math.max(1, v / pr.starter)) / Math.log(max / pr.starter); };
    var pts = Object.keys(pr).map(function (k, i) { return '<div class="hq-price ops" style="--x:' + pos(pr[k]) + '%;--h:' + (i % 2 ? 62 : 14) + 'px"><span><b>' + usd(pr[k]) + '</b>OPS ' + PLAN[k] + '</span></div>'; })
      .concat(priced.map(function (c, i) { return '<div class="hq-price" style="--x:' + pos(c.entry_price_usd) + '%;--h:' + (i % 2 ? 14 : 62) + 'px"><span><b>' + (c.entry_price_usd ? usd(c.entry_price_usd) : 'Dahil') + '</b>' + esc(c.name) + '</span></div>'; }));
    var below = priced.filter(function (c) { return c.entry_price_usd > 0 && c.entry_price_usd < pr.growth; }).map(function (c) { return c.name; });
    var FS = { yes: ['Var', 'live'], partly: ['Kısmen', 'warning'], not_stated: ['Sayfasında yok', 'unavailable'] }, M = P.market_share || {}, src = P.feature_sources || [];
    var matrix = panel('Özellik karşılaştırması', '<div class="hq-matrix">' + table([['Özellik'], ['OPS']].concat(src.map(function (v) { return [v.name]; })), (P.features || []).map(function (f) { return ['<b>' + esc(f.label) + '</b>', pill(FS[f.ops][0], FS[f.ops][1]) + (f.ops_note ? '<small>' + esc(f.ops_note) + '</small>' : '')].concat(src.map(function (v) { var s = FS[f.vendors[v.key]]; return pill(s[0], s[1]); })); }), 'Sunucu henüz bu tabloyu içeren sürümde değil.') + '</div>' +
      '<p class="od-note">Rakip sütunları üreticinin kendi sayfasında yazana göredir. “Sayfasında yok”, özelliğin üründe bulunmadığını kanıtlamaz. OPS sütunu kendi değerlendirmemizdir. Kaynaklar: ' + src.map(function (v) { return v.urls.map(function (u, i) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(v.name) + (i ? ' ' + (i + 1) : '') + '</a>'; }).join(', ') + ' (' + date(v.checked_at) + ')'; }).join(', ') + '.</p>', 'hq-gap');
    var share = panel('Pazar payı', '<div class="hq-big">' + (num(M.share_pct) === null ? none() : M.share_pct > 0 && M.share_pct < 0.01 ? '%0,01 altında' : '%' + n(M.share_pct, 2)) + '</div><p class="hq-muted">' + (M.reason ? esc(M.reason) + '. ' : n(M.paying) + ' ödeyen müşteri, ' + n(M.stores) + ' mağaza içinde. Kapsam: ' + esc(M.scope) + '. <a href="' + esc(M.source_url) + '" target="_blank" rel="noopener noreferrer">Kaynağı aç</a> (' + date(M.checked_on) + '). ') + 'Hesap: ödeyen müşteri sayısı bölü kapsamdaki mağaza sayısı.</p>' +
      fold('Pazar büyüklüğünü yaz', recordForm('market', '', [entry('stores', 'Kapsamdaki mağaza sayısı', M.stores, { type: 'number', min: 1, step: 1 }), entry('checked_on', 'Kaynağın kontrol tarihi', M.checked_on, { type: 'date' }), entry('scope', 'Kapsam: hangi ülke, platform, büyüklük', M.scope, { area: 1 }), entry('source_url', 'Kaynak adresi, https://', M.source_url, { max: 300 })])), 'hq-gap');
    var X = P.expansion, XN = { activation: ['Kayıt olanların en az yarısı ilk analizini gördü', pct], churn: ['Aylık müşteri kaybı en çok %5', pct], net: ['Aylık gelir gideri karşılıyor', usd], support: ['Yanıt bekleyen iade talebi yok', n] };
    var gate_ = !X ? '' : panel('Shopify dışına açılmaya hazır mıyız', '<p>' + pill(X.open ? 'Koşullar tamam' : 'Henüz değil', X.open ? 'live' : 'warning') + '</p><div class="hq-rows">' + X.checks.map(function (c) { return '<div><span class="od-grow"><b>' + XN[c.key][0] + '</b><small>Bugün: ' + (num(c.value) === null ? 'Veri yok' : XN[c.key][1](c.value)) + '</small></span>' + pill(c.met === null ? 'Bilinmiyor' : c.met ? 'Tamam' : 'Eksik', c.met === null ? 'unavailable' : c.met ? 'live' : 'warning') + '</div>'; }).join('') + '</div><p class="od-note">Yarı ve %5 sınırları bir öneridir, sektör kuralı değildir. Bilinmeyen koşul tamam sayılmaz. Yeni platformdan önce bağlantının gerçek bir satıcı hesabıyla denenmesi de gerekir.</p>', 'hq-gap');
    return head('Pazar ve rakipler', 'Aylık başlangıç fiyatlarına göre konumunuz. Her satırın kaynağı ve kontrol tarihi var.') +
      panel('Başlangıç fiyatı, aylık', '<div class="hq-scale">' + pts.join('') + '</div><p class="od-note">Üstte OPS paketleri, altta rakipler. Aralıklar orana göredir, soldan sağa her adım fiyatı katlar.</p>') +
      '<div style="margin-top:20px">' + insight(panel('Karşılaştırma', table([['Ürün'], ['Başlangıç', 'num'], ['Shopify puanı', 'num'], ['Kaynak']], P.competitors.map(function (c) {
        return ['<b>' + esc(c.name) + '</b><small>' + esc(c.price_note) + '</small>', num(c.entry_price_usd) === null ? none() : c.entry_price_usd ? usd(c.entry_price_usd) : 'Dahil', num(c.rating) === null ? none() : n(c.rating) + '<small>' + n(c.reviews) + ' yorum</small>', '<a href="' + esc(c.source_url) + '" target="_blank" rel="noopener noreferrer">Kaynağı aç</a><small>' + date(c.checked_at) + (c.status === 'conflicting' ? ', kaynaklar çelişiyor' : '') + '</small>'];
      }), 'Rakip kaydı yok.')),
        answers('Shopify kendi yapay zekâ yardımcısını plan ücretine dahil ediyor.', 'Temel raporlar ücretsizleşiyor. ' + (below.length ? below.join(', ') + ' Growth paketinizden daha düşük fiyatla başlıyor. ' : '') + '' + (num(M.share_pct) === null ? 'Pazar payınız için veri yok, tahmini bir oran yazılmadı.' : ''), 'Satış anlatımını Shopify dışı pazaryerleri, vergi ve net kârı bir arada göstermeye dayandırın.', '<button type="button" class="exp2-btn exp2-btn-primary" data-go="notify">Kampanya planını aç</button>')) + '</div>' + matrix + gate_ + share;
  };

  /* 12-month what-if. Starts from what is measured; everything else is labelled as an assumption. */
  function simDefaults(P) {
    var m = P.forecast.measured, i = P.inputs || {}, R = P.revenue;
    var pick = function (v, assumed, src) { return num(v) === null ? { v: assumed, src: 'Varsayım, ölçüm yok' } : { v: Number(v), src: src }; };
    var cost = num(i.monthly_marketing_usd) === null && num(i.monthly_fixed_cost_usd) === null ? null : (num(i.monthly_marketing_usd) || 0) + (num(i.monthly_fixed_cost_usd) || 0);
    return { base: num(R.mrr_usd) === null ? null : R.paying, fresh: pick(m.new_per_month, 0, 'Son 30 günün kaydı'), conv: pick(m.conversion_pct, 5, 'Bugünkü oran'), churn: pick(m.churn_pct, 5, 'Son 30 günün kaybı'), arpa: pick(m.arpa_usd, P.plan_prices.growth, 'Bugünkü ortalama'), cost: cost === null ? { v: 0, src: 'Gider girilmedi' } : pick(cost, 0, 'Girdiğiniz gider') };
  }
  function simRun() {
    var paying = sim.base || 0, out = [paying * sim.arpa.v];
    for (var i = 0; i < 12; i++) { paying = paying * (1 - sim.churn.v / 100) + sim.fresh.v * sim.conv.v / 100; out.push(paying * sim.arpa.v); }
    return { mrr: out, paying: paying };
  }
  function simHtml() {
    var r = simRun(), end = r.mrr[12], even = sim.cost.v ? r.mrr.findIndex(function (v) { return v >= sim.cost.v; }) : -1;
    return '<div class="hq-big">' + usd(Math.round(end)) + '</div><p class="hq-muted">12. ayda aylık gelir, yaklaşık ' + n(Math.round(r.paying)) + ' ödeyen müşteriyle.' + (sim.cost.v ? even > 0 ? ' Gelir gideri ' + even + '. ayda karşılıyor.' : even === 0 ? ' Gelir gideri bugün de karşılıyor.' : ' Gelir 12 ay içinde gideri karşılamıyor.' : '') + '</p>' + line(r.mrr, 'On iki aylık gelir denemesi', 'Bugün', '12. ay');
  }
  PAGES.scenarios = function (P) {
    var F = P.forecast, U = P.unit_economics, i = P.inputs || {}, R = P.revenue;
    var fresh = simDefaults(P); Object.keys(simDirty).forEach(function (k) { fresh[k] = { v: simDirty[k], src: 'Sizin denemeniz' }; }); sim = fresh;
    var slider = function (k, label, max, step, fmt) { var top = Math.max(max, Math.ceil(sim[k].v * 2)); return '<label class="hq-slider"><span>' + label + '<output id="out-' + k + '">' + fmt(sim[k].v) + '</output></span><input type="range" data-sim="' + k + '" min="0" max="' + top + '" step="' + step + '" value="' + sim[k].v + '" /><small id="src-' + k + '">' + sim[k].src + '</small></label>'; };
    var net = num(U.monthly_net_usd), field = function (id, label, v) { return '<label class="od-field"><span>' + label + '</span><input class="exp2-input" id="' + id + '" type="number" min="0" step="0.01" inputmode="decimal" value="' + (num(v) === null ? '' : v) + '" /></label>'; };
    var mx = HQ && HQ.financial_scenarios && HQ.financial_scenarios.matrix || [];
    return head('Finansal senaryolar', 'Ölçülen tempo, sizin varsayımlarınız ve hedef gelir.') +
      goalPanel(P) + '<div class="hq-gap"></div>' +
      panel('Önümüzdeki 90 gün', F.ready ? table([['Süre'], ['Yavaşlarsa', 'num'], ['Aynı tempoda', 'num'], ['Hızlanırsa', 'num']], F.horizons.map(function (h) { var c = function (x) { return '<b>' + usd(x.mrr_usd) + '</b><small>' + n(x.paying) + ' ödeyen</small>'; }; return [h.days + ' gün', c(h.slow), c(h.same), c(h.faster)]; }), '') + '<p class="od-note">' + F.assumptions.map(esc).join(' ') + '</p>'
        : '<p class="hq-muted">Beklenti üretmek için ölçüm yeterli değil. Uydurma bir oran kullanılmadı. Eksik olanlar:</p><ul>' + F.missing.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>') +
      '<div class="hq-two">' + panel('12 ayı deneyin', '<div id="simOut">' + simHtml() + '</div><p class="od-note">Bu bir hesaplama, tahmin değil. ' + (sim.base === null ? 'Ödeyen müşteri sayısı okunamadığı için sıfırdan başlar.' : 'Bugünkü ' + n(sim.base) + ' ödeyen müşteriden başlar.') + '</p>') +
      panel('Varsayımlar', slider('fresh', 'Aylık yeni kayıt', 200, 1, n) + slider('conv', 'Ödemeye geçen', 50, 0.5, pct) + slider('churn', 'Aylık müşteri kaybı', 30, 0.5, pct) + slider('arpa', 'Müşteri başına aylık gelir', 150, 1, usd) + slider('cost', 'Aylık gider', 5000, 10, usd) + btn('Ölçülen değerlere dön', 'sim-reset'), 'hq-tint') + '</div>' +
      '<div class="hq-two even">' + panel('Hedef gelir için kaç müşteri', '<label class="od-field"><span>Hedef aylık gelir, $</span><input id="targetMrr" class="exp2-input" type="number" min="1" step="100" value="5000" /></label><div id="targetOut" style="margin-top:14px"></div>' + (mx.length ? '<details><summary>Tüm müşteri ve fiyat kombinasyonları</summary>' + table([['Müşteri']].concat(Object.keys(mx[0].mrr).map(function (k) { return [k.replace('plan_', '') + ' $', 'num']; })), mx.map(function (m) { return [n(m.customers)].concat(Object.keys(m.mrr).map(function (k) { return usd(m.mrr[k]); })); }), '') + '</details>' : '')) +
      panel('Şirketin kasası', ledger([['Aylık gelir', val(R.mrr_usd, usd)], ['Aylık gider', val(U.monthly_costs_usd, usd)], ['Aylık net sonuç', val(net, usd)], ['Kasanın yeteceği süre', num(U.runway_months) !== null ? n(U.runway_months) + ' ay' : net !== null && net >= 0 ? 'Gelir gideri karşılıyor' : none()], ['Bir müşteri kazanmanın maliyeti', val(U.cac_usd, usd)], ['Bir müşterinin değeri', P.lifetime ? val(P.lifetime.ltv_usd, usd) : none()], ['Brüt marj', P.gross_margin ? val(P.gross_margin.pct, pct, P.gross_margin.reason) : none()]]) + '<p class="od-note">Brüt marj, gelirden servis gideri ve ölçülen yapay zekâ maliyeti düşünce kalan orandır. Ödeme komisyonları ve Shopify payı ölçülmediği için düşülmedi.</p>' +
        '<form id="inputsForm"><h3>Yalnızca sizin bildiğiniz tutarlar</h3><div class="hq-inputs">' + field('inMarketing', 'Aylık reklam, $', i.monthly_marketing_usd) + field('inFixed', 'Aylık sabit gider, $', i.monthly_fixed_cost_usd) + field('inService', 'Sabit giderin sunucu ve servis payı, $', i.monthly_service_cost_usd) + field('inCash', 'Kasadaki para, $', i.cash_usd) + '</div><div class="od-btns"><button class="exp2-btn exp2-btn-primary" type="submit">Tutarları kaydet</button></div><p class="od-note" id="inputsNote" role="status">' + (i.updated_at ? 'Son kayıt ' + date(i.updated_at) + '.' : 'Boş bırakılan alan bilinmiyor sayılır.') + (U.ai_cost_included ? ' Yapay zekâ maliyeti gidere eklenir.' : ' Yapay zekâ maliyeti ölçülmediği için gidere eklenmedi.') + '</p></form>') + '</div>';
  };
  function target() {
    var out = $('targetOut'), t = num($('targetMrr').value), pr = S.founder_pulse.plan_prices;
    if (!out) return;
    out.innerHTML = t > 0 ? ledger(Object.keys(pr).map(function (p) { return ['Yalnızca ' + PLAN[p] + ' ile', n(Math.ceil(t / pr[p])) + ' müşteri']; })) : empty('Sıfırdan büyük bir tutar yazın.');
  }

  PAGES.risks = function () {
    var att = attention(), order = { Active: 0, Reduced: 1, Closed: 2 }, rs = (HQ && HQ.risks || []).slice().sort(function (a, b) { return order[a.status] - order[b.status] || b.risk_score - a.risk_score; }), live = rs.filter(function (r) { return r.status !== 'Closed'; });
    var no = {}; rs.forEach(function (r, i) { no[r.id] = i + 1; });
    var grid = '<span class="y">Olasılık arttıkça yukarı</span>';
    for (var p = 5; p >= 1; p--) for (var im = 1; im <= 5; im++) grid += '<div class="hq-cell" style="--heat:' + Math.round(p * im * 2.1) + '%">' + live.filter(function (r) { return r.probability === p && r.impact === im; }).map(function (r) { return '<button type="button" data-act="risk" data-id="' + esc(r.id) + '" aria-label="' + no[r.id] + '. risk: ' + esc(r.description) + '">' + no[r.id] + '</button>'; }).join('') + '</div>';
    var row = function (r) {
      return '<div class="' + (riskOn === r.id ? 'hit' : '') + '" id="risk-' + esc(r.id) + '"><span class="od-badge"><b>' + no[r.id] + '</b></span><span class="od-grow"><b>' + esc(r.description) + '</b><small>' + esc(word(RCAT, r.category)) + ', olasılık ' + r.probability + ', etki ' + r.impact + '</small>' +
        '<small>' + (r.next_step ? 'Sıradaki adım: ' + esc(r.next_step) : 'Sıradaki adım yazılmadı') + (r.review_on ? '. Kontrol ' + date(r.review_on) : '') + '</small>' + (r.note ? '<small>Not: ' + esc(r.note) + '</small>' : '') + fold('Düzenle', riskForm(r)) + '</span>' + pill(RSTAT[r.status][0], RSTAT[r.status][1]) + '</div>';
    };
    return head('Riskler', 'Bugün canlı verilerden gelen uyarılar ve şirketin kayıtlı riskleri.') +
      panel('Bugünkü uyarılar', attentionList(att)) +
      '<div class="hq-two even" style="margin-top:20px">' + panel('Olasılık ve etki', rs.length ? '<div class="hq-riskmap">' + grid + '<span class="x">Etki arttıkça sağa</span></div>' : empty(HQ && HQ.error || 'Yükleniyor')) +
      panel('Kayıtlı riskler', rs.length ? '<div class="hq-rows">' + rs.map(row).join('') + '</div>' + fold('Yeni risk ekle', riskForm()) + '<p class="od-note">Bu puanlar ölçüm değil, ekibin 1 ile 5 arası değerlendirmesidir. Kapanan risk haritadan çıkar, kaydı kalır.</p>' : empty(HQ && HQ.error || 'Yükleniyor')) + '</div>';
  };

  PAGES.ai = function (P) {
    var C = P.ai_cost, R = P.revenue;
    if (!C.available) return head('Yapay zekâ maliyeti', 'Hangi özellik ne kadar harcıyor.') + insight(panel('Son 30 gün', '<div class="hq-big">' + none(C.reason) + '</div>'),
      answers('Yapay zekâ gideri henüz ölçülmüyor.', C.reason + '.', C.calls === null ? 'Kayıt tablosu veritabanına eklendiğinde her çağrının maliyeti burada birikir. Geçmiş harcama için OpenAI hesabınıza bakın.' : 'İlk yapay zekâ çağrısından sonra bu sayfa dolar.', '<a class="exp2-btn exp2-btn-primary exp2-btn-sm" href="https://platform.openai.com/usage" target="_blank" rel="noopener noreferrer">OpenAI kullanımını aç</a>'));
    var max = Math.max.apply(null, C.features.map(function (f) { return f.cost_usd; }).concat([1e-9])), dmax = Math.max.apply(null, C.days.map(function (d) { return d.cost_usd; }).concat([1e-9])), share = R.mrr_usd ? C.cost_usd / R.mrr_usd * 100 : null, top = C.features[0];
    return head('Yapay zekâ maliyeti', 'Hangi özellik ne kadar harcıyor.') +
      insight(panel('Özelliklere göre, son 30 gün', '<div class="hq-big">' + usd(C.cost_usd) + '</div><div class="hq-bars" style="margin-top:22px">' + C.features.map(function (f) { return '<div class="hq-bar" style="--w:' + f.cost_usd / max * 100 + '%"><span>' + esc(word(FEATURE, f.feature)) + '</span><b>' + usd(f.cost_usd) + '</b><i></i><small>' + n(f.calls) + ' çağrı</small></div>'; }).join('') + '</div>' + (C.unpriced_models.length ? '<p class="od-note">Fiyatı bilinmeyen model toplama eklenmedi: ' + esc(C.unpriced_models.join(', ')) + '.</p>' : '')),
        answers(n(C.calls) + ' çağrı ' + usd(C.cost_usd) + ' tuttu.', 'En çok harcayan özellik ' + word(FEATURE, top.feature) + '. ' + (share === null ? 'Gelire oranı için ödeyen müşteri verisi yok.' : 'Toplam, aylık gelirin ' + pct(share) + ' kadarı.'), share !== null && share > 20 ? 'Ücretsiz hesapların analiz sınırını gözden geçirin.' : 'Harcama gelirle birlikte izlenmeye devam etsin; şu an bir işlem gerekmiyor.')) +
      panel('Günlere göre', '<div class="hq-cols" style="--n:' + C.days.length + '">' + C.days.map(function (d) { return '<div class="hq-col" title="' + esc(date(d.day) + ': ' + usd(d.cost_usd)) + '"><i style="height:' + d.cost_usd / dmax * 80 + '%"></i><span>' + Number(d.day.slice(8)) + '</span></div>'; }).join('') + '</div><p class="od-note">Kayıt ' + date(C.since) + ' tarihinde başladı. Tutarlar, <a href="' + esc(C.price_source.url) + '" target="_blank" rel="noopener noreferrer">OpenAI fiyat listesi</a> (' + date(C.price_source.checked_at) + ') ile hesaplandı; faturanız esastır.</p>', 'hq-gap');
  };

  PAGES.opshq = function () {
    var side = '<button type="button" class="exp2-btn" data-act="export">İnceleme paketini indir</button>', top = head('Yazılım geliştirme', 'Yayındaki sürüm, test sonuçları, hatalar ve onayınızı bekleyen işler.', side);
    if (!HQ || !QA) return top + empty('Yükleniyor');
    var ts = HQ.tasks || [], done = ts.filter(function (t) { return t.implementation_status !== 'Planned'; }), ok = ts.filter(function (t) { return t.founder_approval_status === 'Approved'; }), runs = QA.runs || [], last = runs[0], defects = QA.defects || [];
    var sec = function (r) { return r.summary && num(r.summary.duration_ms) !== null ? r.summary.duration_ms / 1000 : null; };
    var chart = runs.slice(0, 15).reverse(), max = Math.max.apply(null, chart.map(function (r) { return sec(r) || 0; }).concat([1]));
    var back = REL && REL[0], front = REL && REL[1], same = back && front && back.commit_sha === front.commit_sha && back.commit_sha !== 'unknown';
    var list = ts.filter(function (t) { return taskFilter === 'all' || (taskFilter === 'done' ? t.founder_approval_status === 'Approved' : t.founder_approval_status !== 'Approved'); });
    return top + insight(panel('Test koşumları', chart.length ? '<div class="hq-cols" style="--n:' + chart.length + '">' + chart.map(function (r) { return '<div class="hq-col ' + (r.status === 'passed' ? 'good' : 'bad') + '" title="' + esc(date(r.created_at, 1)) + '"><b>' + (r.status === 'passed' ? 'Geçti' : 'Kaldı') + '</b><i style="height:' + (sec(r) === null ? 4 : Math.max(4, sec(r) / max * 70)) + '%"></i><span>' + esc(date(r.created_at).replace(/ \d{4}$/, '')) + '</span></div>'; }).join('') + '</div><p class="od-note">Sütun yüksekliği koşumun süresidir.</p>' : empty(QA.error || 'Kayıtlı test koşumu yok.')),
      answers(last ? 'Son test koşumu ' + (last.status === 'passed' ? 'geçti.' : 'başarısız oldu.') : 'Henüz test koşumu kaydedilmedi.', n(QA.open_defects_count || 0) + ' açık hata var. ' + ts.length + ' işin ' + done.length + ' tanesi geliştirildi, ' + ok.length + ' tanesini onayladınız.', QA.open_defects_count ? 'Yeni özellikten önce açık hataları kapattırın.' : done.length > ok.length ? 'Geliştirilen işleri deneyip onaylayın.' : 'Şu an onay bekleyen iş yok.')) +
      '<div class="hq-two hq-gap">' + panel('Hatalar', table([['Hata'], ['Önem'], ['Durum'], ['', 'act']], defects.map(function (d) { var o = d.status === 'open'; return ['<b>' + esc(d.title) + '</b><small>' + esc([d.screen_id, d.detail].filter(Boolean).join(', ')) + '</small>', pill(word({ critical: 'Kritik', high: 'Yüksek', medium: 'Orta', low: 'Düşük' }, d.severity), /critical|high/.test(d.severity) ? 'critical' : ''), pill(o ? 'Açık' : 'Çözüldü', o ? 'warning' : 'live'), btn(o ? 'Çözüldü işaretle' : 'Yeniden aç', 'defect', 'data-id="' + esc(d.id) + '" data-next="' + (o ? 'resolved' : 'open') + '"')]; }), QA.error || 'Kayıtlı hata yok.')) +
      panel('Yayındaki sürüm', ledger([['Site', front ? esc(front.short_sha) : none()], ['Sunucu', back ? esc(back.short_sha) : none()], ['Sürüm', esc(back ? back.release_version : S.summary.current_app_version)], ['Shopify bağlantı sürümü', esc(S.summary.shopify_api_version)]]) + '<p class="od-note">' + (!back || !front ? 'Sürüm bilgisi okunamadı.' : same ? 'Site ve sunucu aynı sürümde.' : 'Site ve sunucu farklı sürümde. Biri henüz yayına alınmamış olabilir.') + '</p>') + '</div>' +
      (runs.length ? '<details class="hq-gap"><summary>Koşumların ayrıntısı</summary>' + table([['Tarih'], ['Kapsam'], ['Süre', 'num'], ['Ekran', 'num'], ['Sonuç']], runs.map(function (r) { var m = r.summary || {}; return [date(r.created_at, 1) + '<small>' + esc(r.run_source) + '</small>', esc(m.suite_tier || 'Belirtilmemiş'), sec(r) === null ? none() : n(sec(r)) + ' sn', num(m.screens_checked) === null ? none() : n(m.screens_checked), pill(r.status === 'passed' ? 'Geçti' : 'Kaldı', r.status === 'passed' ? 'live' : 'critical')]; }), '') + '</details>' : '') +
      '<h2 class="hq-gap">İşler ve onaylar</h2><div class="exp2-subtabs">' + [['open', 'Onay bekleyen'], ['done', 'Onaylanan'], ['all', 'Tümü']].map(function (f) { return '<button type="button" class="exp2-subtab' + (taskFilter === f[0] ? ' active' : '') + '" data-act="tasks" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      table([['İş'], ['Geliştirme'], ['İnceleme'], ['', 'act']], list.map(function (t) { var y = t.founder_approval_status === 'Approved'; return ['<span lang="en">' + esc(t.requirement) + '</span><small>' + esc(t.task_id) + ', öncelik ' + esc(t.priority) + '</small>', pill(word(STATE, t.implementation_status), t.implementation_status === 'Planned' ? '' : 'live'), esc(word(STATE, t.review_status)), y ? pill('Onayladınız', 'live') : t.implementation_status === 'Planned' ? '' : btn('Onayla', 'approve', 'data-id="' + esc(t.task_id) + '"')]; }), 'Bu listede iş yok.');
  };

  PAGES.customers = function () {
    var q = $('searchInput').value.trim().toLocaleLowerCase('tr'), seg = $('segmentFilter').value, plan = $('planFilter').value, ch = $('channelFilter').value, st = $('statusFilter').value;
    var rows = (S.customers || []).filter(function (c) {
      var hay = [c.name, c.email].concat((c.stores || []).map(function (s) { return s.domain; }), (c.marketplaces || []).map(function (m) { return m.store_label + ' ' + m.store_identifier; })).join(' ').toLocaleLowerCase('tr');
      return (!q || hay.indexOf(q) > -1) && (seg === 'all' || c.account_segment === seg) && (plan === 'all' || c.plan === plan) && (ch === 'all' || pay(c) === ch) && (st === 'all' || (st === 'active') === !!c.is_active);
    });
    $('customersBody').innerHTML = table([['Müşteri'], ['Paket'], ['Mağazalar'], ['Bu ay analiz', 'num'], ['Kayıt'], ['', 'act']], rows.slice(0, shown).map(function (c) {
      var places = (c.stores || []).map(function (s) { return s.domain || 'Adı kayıtlı değil'; }).concat((c.marketplaces || []).map(function (m) { return word(CHANNEL, m.channel) + ', ' + (m.store_label || m.store_identifier); })), p = pay(c);
      return ['<b>' + esc(who(c)) + '</b>' + (c.name ? '<small>' + esc(c.email) + '</small>' : '') + (c.account_segment === 'real' ? '' : pill(word(KIND, c.account_segment), 'info')) + (c.is_active ? '' : ' ' + pill('Askıda', 'critical')),
        esc(word(PLAN, c.plan)) + '<small>' + (p === 'free' ? '' : p === 'unverified' ? 'Ödeme kaydı yok' : word({ shopify: 'Shopify', stripe: 'Stripe' }, p) + (c.cancel_at_period_end ? ', bitiyor' : c.billing_status === 'past_due' ? ', ödeme alınamadı' : '')) + '</small>',
        places.length ? esc(places[0]) + (places.length > 1 ? '<small>ve ' + (places.length - 1) + ' bağlantı daha</small>' : '') : '<span class="hq-none">Bağlı değil</span>', n(c.analyses_this_month) + (c.bonus_analyses ? '<small>' + n(c.bonus_analyses) + ' ek hak</small>' : ''), date(c.created_at), btn('Yönet', 'open', 'data-email="' + esc(c.email) + '"')];
    }), 'Bu filtreye uyan hesap yok.') + (rows.length > shown ? '<div class="od-btns">' + btn('Daha fazla göster, ' + n(rows.length - shown) + ' hesap kaldı', 'more') + '</div>' : '');
  };
  function pay(c) { return c.plan === 'free' ? 'free' : c.payment_evidence === false ? 'unverified' : c.billing_channel; }

  PAGES.stores = function () {
    var q = $('globalSearchInput').value.trim().toLocaleLowerCase('tr'), rows = stores(), chs = rows.map(function (r) { return r.ch; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    $('storeChannelChips').innerHTML = ['all'].concat(chs).map(function (c) { return '<button type="button" class="exp2-subtab' + (storeCh === c ? ' active' : '') + '" data-act="channel" data-ch="' + esc(c) + '">' + (c === 'all' ? 'Tümü' : esc(word(CHANNEL, c))) + ' ' + n(c === 'all' ? rows.length : rows.filter(function (r) { return r.ch === c; }).length) + '</button>'; }).join('');
    $('storesBody').innerHTML = table([['Mağaza'], ['Kanal'], ['Sahibi'], ['Son eşitleme'], ['Durum']], rows.filter(function (r) { return (storeCh === 'all' || r.ch === storeCh) && (!q || (r.name + ' ' + r.owner).toLocaleLowerCase('tr').indexOf(q) > -1); }).sort(function (a, b) { return !!b.problem - !!a.problem; }).map(function (r) {
      return ['<b>' + esc(r.name) + '</b><small>' + esc(r.detail) + '</small>', esc(word(CHANNEL, r.ch)), '<button type="button" class="exp2-btn exp2-btn-sm exp2-btn-tertiary" data-act="open" data-email="' + esc(r.owner) + '">' + esc(r.owner) + '</button>' + (r.kind === 'real' ? '' : pill(word(KIND, r.kind), 'info')), r.synced ? date(r.synced, 1) : r.linked ? '<small>Bağlantı kaydı ' + date(r.linked, 1) + '</small>' : none(), r.problem ? pill('Sorunlu', 'critical') + '<small>' + esc(r.problem) + '</small>' : pill('Bağlı', 'live')];
    }), 'Bağlı mağaza yok.');
  };

  var TEMPLATES = [
    ['Yeni pazaryerleri', 'Trendyol, Amazon ve Etsy mağazalarınızı bağlayın', "Merhaba,\n\nOPS Intelligence Bağlantılar ekranından artık Shopify dışında Trendyol, Amazon, Etsy, Hepsiburada ve WooCommerce mağazalarınızı da tek panelde bağlayabilirsiniz.\n\nPanelinize girip yeni pazaryerinizi ekleyerek tüm kanallarınızın net kârını birlikte görebilirsiniz."],
    ['Hediye analiz hakkı', 'Hesabınıza hediye analiz hakkı tanımlandı', 'Merhaba,\n\nGeri bildiriminiz ve OPS Intelligence kullanımınız için teşekkür ederiz. Hesabınıza ek yapay zekâ analiz hakkı tanımladık.\n\nMağaza bağlantısı veya kâr hesabında desteğe ihtiyacınız olursa bu e-postayı yanıtlamanız yeterli.'],
    ['Ücretsiz sınır yaklaşıyor', 'Ücretsiz analiz hakkınız bitmek üzere', 'Merhaba,\n\nBu ayki ücretsiz analiz hakkınızın sonuna yaklaşıyorsunuz. Starter veya Growth paketine geçerek günlük sabah özeti, reklam getirisi ve vergi kasası özelliklerini açabilirsiniz.'],
  ];
  PAGES.notify = function () {
    var cs = HQ && HQ.campaigns, run = (cs || []).filter(function (c) { return c.status !== 'Planned'; }).length;
    $('campaignList').innerHTML = cs ? '<div class="hq-rows">' + cs.map(function (c) {
      var facts = [c.channel && 'Kanal: ' + c.channel, c.measure && 'Ölçüm: ' + c.measure, c.stop_rule && 'Durdurma koşulu: ' + c.stop_rule, num(c.budget_cap_usd) !== null && 'Bütçe: ' + (num(c.spent_usd) === null ? 'harcama girilmedi' : usd(c.spent_usd) + ' harcandı') + ', üst sınır ' + usd(c.budget_cap_usd), c.started_on && 'Başlangıç ' + date(c.started_on) + (c.ended_on ? ', bitiş ' + date(c.ended_on) : ''), c.result && 'Sonuç: ' + c.result].filter(Boolean);
      if (c.status !== 'Planned') { var w = c.visits; facts.push(w ? 'Bağlantıdan gelen: ' + n(w.visits) + ' ziyaret, ' + n(w.tried) + ' örnek mağaza denemesi, ' + n(w.registered) + ' kayıt' + (num(w.cost_per_registration_usd) === null ? '' : ', kayıt başına ' + usd(w.cost_per_registration_usd)) : 'Bağlantıdan gelen ziyaret şu an sayılamıyor'); }
      facts.push('Kampanya bağlantısı: https://opsintelligence.org/?k=' + c.id);
      if (c.proposal) facts.unshift('Öneri: ' + c.hypothesis + '. Kaydedince planınız olur.');
      return '<div id="camp-' + esc(c.id) + '"><span class="od-grow"><b>' + esc(campaignName(c)) + '</b>' + (CNAMES[c.name] ? '<small lang="en">' + esc(c.name) + '</small>' : '') + facts.map(function (f) { return '<small>' + esc(f) + '</small>'; }).join('') + (c.over_budget ? pill('Bütçe sınırı aşıldı', 'critical') : '') + fold('Düzenle', campaignForm(c)) + '</span>' + pill(CSTAT[c.status][0], CSTAT[c.status][1]) + '</div>';
    }).join('') + '</div>' + fold('Yeni kampanya ekle', campaignForm()) + '<p class="od-note">' + (run ? 'Ziyaret ve kayıtlar kampanya bağlantısından sayılır, kişi bilgisi tutulmaz. Harcama ve sonuç sizin yazdığınız kayıttır; ödeme yapan müşteriye kadar izlenmez.' : 'Henüz yayınlanan kampanya yok, bu yüzden sonuç ölçümü de yok. Reklamda ya da paylaşımda kampanyanın kendi bağlantısını kullanın.') + ' Bu kayıtlar reklam yayınlamaz ve para harcamaz.</p>' : empty(HQ && HQ.error || 'Yükleniyor');
    $('templateList').innerHTML = TEMPLATES.map(function (t, i) { return '<button type="button" data-act="template" data-i="' + i + '"><span class="od-grow"><b>' + esc(t[0]) + '</b><small>' + esc(t[1]) + '</small></span>' + ico('chevron') + '</button>'; }).join('');
  };

  /* ── Circle: reports, appeals, rewards ── */
  var CTYPE = { post: 'Paylaşım', comment: 'Yorum', question: 'Topluluk sorusu', answer: 'Topluluk yanıtı', template: 'Şablon' };
  var CSTATE = { visible: ['Yayında', ''], hidden: ['Kararınıza kadar gizli', 'critical'], cleared: ['Yayında, daha önce incelendi', ''], removed: ['Kaldırılmış', 'unavailable'], deleted: ['Sahibi silmiş', 'unavailable'], legacy: ['Yayında', ''] };
  var REWARD = { mission: 'Görev ilk kontrolden geçti', mission_peer: 'Görev topluluk onayı aldı', review: 'Başka üyenin katkısını değerlendirdi', answer: 'Yanıtı çözüm seçildi', clone: 'Şablonunu başka üye kullandı', memory: "OPS'a işiyle ilgili kural öğretti", manual: 'OPS ekibi ekledi' };
  var RSTATE = { applied: ['Hesaba eklendi', 'live'], pending: ['İşleniyor', ''], queued: ['Sınır nedeniyle sırada', ''], reversed: ['Geri alındı', 'unavailable'] };
  var AUDIT = { content_restore: 'Yayında bırakıldı', content_remove: 'Yayından kaldırıldı', report_close: 'Şikâyet kapatıldı', appeal_approve: 'İtiraz kabul edildi', appeal_reject: 'İtiraz reddedildi', reward_reversed: 'Ödül geri alındı' };
  var allRewards = false;
  function quote(text, none_) { return text ? '<blockquote class="hq-quote">' + esc(text) + '</blockquote>' : '<p class="hq-muted">' + esc(none_) + '</p>'; }
  function reportCase(r, i) {
    var st = CSTATE[r.status] || [r.status, ''], older = r.status === 'legacy', gone = r.status === 'deleted', at = 'data-i="' + i + '" data-do="';
    return '<article class="hq-case"><header><h3>' + esc(word(CTYPE, r.type)) + (r.author_handle ? ' <span class="hq-muted">' + esc(r.author_handle) + '</span>' : '') + '</h3>' + pill(st[0], st[1]) + '</header>' +
      (r.title ? '<b>' + esc(r.title) + '</b>' : '') + quote(r.body, r.title ? 'Açıklama yazılmamış.' : 'İçerik artık yok. Yalnızca şikâyet kaydı duruyor.') +
      '<p><b>' + n(r.reporters) + ' üye şikâyet etti.</b> ' + esc(r.reasons.filter(Boolean).join(', ')) + '<small class="hq-why">İlk şikâyet ' + date(r.first_at, 1) + (older ? '. Bu bölümde içeriği gizleme özelliği henüz yok; şikâyeti kapatmak içeriği yayında bırakır.' : '') + '</small></p>' +
      '<div class="od-btns">' + (older || gone ? btn('Şikâyeti kapat', 'moderate', at + 'close"') : btn(r.status === 'hidden' ? 'Yeniden yayınla' : 'Yayında bırak', 'moderate', at + 'restore"') + btn('Yayından kaldır', 'moderate', at + 'remove"', 'hq-danger')) + '</div></article>';
  }
  function appealCase(a, i) {
    return '<article class="hq-case"><header><h3>' + esc(a.mission) + ' <span class="hq-muted">' + esc('@uye-' + a.id.split(':')[0]) + '</span></h3><small class="hq-muted">' + date(a.at, 1) + '</small></header>' +
      '<div class="hq-sides"><div><b>Göreve verdiği yanıt</b>' + quote(a.answer, 'Yanıt kaydı bulunamadı.') + '</div><div><b>İtiraz nedeni</b>' + quote(a.reason, 'Neden yazılmamış.') + '</div></div>' +
      '<div class="od-btns">' + btn('İtirazı kabul et', 'appeal', 'data-i="' + i + '" data-do="approve"') + btn('İtirazı reddet', 'appeal', 'data-i="' + i + '" data-do="reject"', 'hq-danger') + '</div></article>';
  }
  function auditTarget(a) {
    var parts = String(a.target || '').split(':');
    if (a.action === 'reward_reversed') { var row = CQ.ledger.filter(function (l) { return l.id === a.target; })[0]; return row ? row.member + ', ' + n(row.amount) + ' analiz hakkı' : 'Daha eski bir ödül'; }
    return /^appeal/.test(a.action) ? '@uye-' + parts[0] : word(CTYPE, parts[0]);
  }
  var SIGNAL = {
    same_answer: ['Aynı görev yanıtı', function (f) { return n(f.count) + ' üye aynı metni gönderdi: ' + f.text; }], mutual: ['Karşılıklı ödül', function (f) { return 'İki üye birbirine toplam ' + n(f.count) + ' ödül kazandırdı.'; }],
    one_source: ['Ödüller hep aynı üyeden', function (f) { return 'Başka üyeden gelen ' + n(f.of) + ' ödülün ' + n(f.count) + ' tanesi aynı kişiden.'; }], new_account: ['Yeni hesapta hızlı kazanç', function (f) { return 'İlk 7 günde ' + n(f.amount) + ' analiz hakkı kazandı.'; }],
    daily_limit: ['Günlük sınıra sık ulaşıyor', function (f) { return n(f.days) + ' ayrı günde ' + n(f.limit) + ' hak sınırına ulaştı.'; }], reversed_before: ['Daha önce geri alınan ödüller', function (f) { return n(f.count) + ' ödülü geri alınmış.'; }],
  };
  function signals() {
    if (!SG || SG.error) return empty(SG ? SG.error : 'Yükleniyor');
    var note = '<p class="od-note">Son ' + n(SG.days) + ' günün ' + n(SG.checked_rewards) + ' ödülü ve ' + n(SG.checked_answers) + ' görev yanıtı incelendi. Bunlar bakılması gereken örüntülerdir, kanıt değildir. Hiçbir ödül kendiliğinden geri alınmaz.</p>';
    return (SG.signals.length ? '<div class="hq-cases">' + SG.signals.map(function (s) {
      var k = SIGNAL[s.kind];
      return '<article class="hq-case"><header><h3>' + k[0] + '</h3></header><p>' + esc(k[1](s.facts)) + '</p><div class="od-btns">' + s.members.slice(0, 4).map(function (m) { return btn(m + ' ödülleri', 'member', 'data-v="' + esc(m) + '"'); }).join('') + '</div></article>';
    }).join('') + '</div>' : empty('Kötüye kullanım belirtisi bulunmadı.')) + note;
  }
  // The queue holds the latest 100 rewards; a signal can point at older ones.
  function rewardRows() {
    var seen = {}, all_ = CQ.ledger.slice();
    all_.forEach(function (l) { seen[l.id] = 1; });
    (SG && SG.signals || []).forEach(function (s) { s.rewards.forEach(function (l) { if (!seen[l.id]) { seen[l.id] = 1; all_.push(l); } }); });
    return view.member ? all_.filter(function (l) { return l.member === view.member; }) : CQ.ledger;
  }
  function moderation() {
    if (!CQ || CQ.error) return empty(CQ ? CQ.error : 'Yükleniyor');
    var R = CQ.reports, A = CQ.appeals, L = rewardRows(), b = CQ.budget, hidden = R.filter(function (r) { return r.status === 'hidden'; }).length, seen = {};
    var used = b.month_limit ? Math.min(100, b.month_spent / b.month_limit * 100) : 100;
    var what = R.length || A.length ? [R.length ? n(R.length) + ' içerik şikâyet edildi' : '', A.length ? n(A.length) + ' üye görev sonucuna itiraz etti' : ''].filter(Boolean).join(', ') + '.' : 'Karar bekleyen şikâyet veya itiraz yok.';
    var next = R.length ? 'Önce gizli duran içeriklere bakın, sahipleri kararınızı bekliyor.' : A.length ? 'Yanıtı ve itiraz nedenini okuyup karar verin.' : b.month_spent >= b.month_limit ? 'Aylık ödül sınırı doldu. Yeni ödüller sırada bekliyor.' : 'Şimdilik yapmanız gereken bir şey yok.';
    return insight(panel('Karar bekleyenler', '<div class="hq-sides hq-counts"><div><span class="hq-big">' + n(R.length) + '</span><small class="hq-why">şikâyet edilen içerik</small></div><div><span class="hq-big">' + n(A.length) + '</span><small class="hq-why">görev itirazı</small></div></div>' +
        '<div class="hq-bars hq-budget"><div class="hq-bar top" style="--w:' + used.toFixed(1) + '%"><span>Bu ay verilen ödül</span><b>' + n(b.month_spent) + ' / ' + n(b.month_limit) + '</b><i></i><small>Analiz hakkı olarak. Sınıra ulaşılınca yeni ödüller sonraki aya kadar sırada bekler.</small></div></div>', 'hq-tint'),
      answers(what, hidden ? 'Üç farklı üyenin şikâyet ettiği içerik kendiliğinden gizlenir. Şu an ' + n(hidden) + ' içerik bu durumda.' : 'Bir içerik üç farklı üye şikâyet edince kendiliğinden gizlenir. Şu an gizlenen içerik yok.', next)) +
      '<h2 class="hq-gap">Şikâyet edilen içerikler</h2>' + (R.length ? '<div class="hq-cases">' + R.map(reportCase).join('') + '</div>' : empty('Bekleyen şikâyet yok.')) +
      '<h2 class="hq-gap">Görev itirazları</h2>' + (A.length ? '<div class="hq-cases">' + A.map(appealCase).join('') + '</div>' : empty('Bekleyen itiraz yok.')) +
      '<h2 class="hq-gap">Kötüye kullanım belirtileri</h2>' + signals() +
      '<h2 class="hq-gap" id="rewardList">Ödül kayıtları</h2>' + (view.member ? '<div class="hq-filters"><span class="exp2-pill">Yalnızca ' + esc(view.member) + '</span>' + btn('Tüm üyeleri göster', 'member', 'data-v=""') + '</div>' : '') + table([['Üye'], ['Ne için'], ['Analiz hakkı', 'num'], ['Durum'], ['', 'act']], (allRewards ? L : L.slice(0, 8)).map(function (l) {
        var st = RSTATE[l.status] || [l.status, ''];
        return [esc(l.member) + '<small>' + date(l.at, 1) + '</small>', esc(REWARD[l.kind] || l.reason) + (l.note ? '<small>' + esc(l.note) + '</small>' : ''), n(l.amount), pill(st[0], st[1]), l.status === 'reversed' ? '' : btn('Geri al', 'reverse', 'data-id="' + esc(l.id) + '"', 'hq-danger')];
      }), 'Henüz ödül verilmedi.') + (L.length > 8 ? '<div class="od-btns">' + btn(allRewards ? 'Daha az göster' : 'Son ' + n(L.length) + ' kaydı göster', 'rewards') + '</div>' : '') +
      '<details class="hq-gap"><summary>Karar geçmişi, son ' + n(CQ.audit.length) + ' kayıt</summary>' + (CQ.audit.length ? '<div class="hq-rows">' + CQ.audit.map(function (a) {
        // Only the latest decision about a piece of content can be undone.
        var first = !seen[a.target]; seen[a.target] = 1;
        return '<div><span class="od-grow"><b>' + esc(word(AUDIT, a.action)) + '</b><small>' + esc(auditTarget(a)) + ', ' + date(a.created_at, 1) + (a.note ? '. ' + esc(a.note) : '') + '</small></span>' + (first && a.action === 'content_remove' ? btn('Yeniden yayınla', 'unremove', 'data-target="' + esc(a.target) + '"') : '') + '</div>';
      }).join('') + '</div>' : empty('Henüz karar verilmedi.')) + '</details>';
  }
  // After every answer, a refusal included, the queue is read again: another tab may have decided first.
  function decide(el, path, body, done) {
    var fail = '';
    return busy(el, api('/ops-hq/circle/' + path, body).catch(function (e) { fail = e.message; }).then(function (r) {
      return Promise.all([circleQueue(), signalList()]).then(function () { if (!S) return; render(); notice('globalNotice', fail || done(r), fail ? 'error' : 'ok'); });
    }));
  }

  PAGES.feedback = function () {
    var T = S.founder_pulse && S.founder_pulse.retention, c = HQ && HQ.circle_telemetry, past = $('modBox').querySelector('details'), wasOpen = past && past.open;
    $('modBox').innerHTML = moderation();
    if (wasOpen && (past = $('modBox').querySelector('details'))) past.open = true;
    $('circleBox').innerHTML = !c ? empty(HQ && HQ.error || 'Yükleniyor') : '<div class="hq-two even">' + panel('Topluluk', ledger([['Katkı veren kişi', val(c.active_contributors)], ['Faydalı bulunan yanıt', val(c.helpful_answer_rate_pct, pct)], ['Karşılaştırmaya katılan', val(c.cohort_opt_in_count)], ['7 ve 30 gün sonra dönen', T ? val(T.d7.rate_pct, pct) + ' / ' + val(T.d30.rate_pct, pct) : none()]])) +
      panel('Görevler ve ödüller', ledger([['Alınan, biten, onaylanan', n(c.missions_claimed) + ' / ' + n(c.missions_submitted) + ' / ' + n(c.missions_approved)], ['Bekleyen itiraz', CQ && !CQ.error ? n(CQ.appeals.length) : none()], ['Açık şikâyet', n(c.open_moderation_reports)], ['Verilen ek analiz', n(c.reward_credits_granted)], ['Ödüllerin yaklaşık maliyeti', val(c.estimated_reward_cost_usd, usd)]]) + '<p class="od-note">Maliyet, analiz başına 0,02 $ varsayımıyla hesaplanır.</p>') + '</div>';
    $('feedbackBody').innerHTML = table([['Yazan'], ['Mesaj'], ['Puan', 'num'], ['Verilen hak', 'num'], ['', 'act']], feedback().map(function (f) {
      var id = 'data-id="' + esc(f.id) + '" data-email="' + esc(f.user_email) + '"';
      return [esc(f.user_name || f.user_email) + '<small>' + (f.kind === 'task' ? 'Görev gönderimi' : 'Geri bildirim') + ', ' + date(f.created_at) + '</small>', '<b>' + esc(f.title) + '</b><small>' + esc(f.message) + '</small>', num(f.rating) === null ? none() : n(f.rating) + ' / 5', n(f.bonus_awarded || 0), btn('5 hak ver', 'award', id + ' data-amt="5"') + ' ' + btn('15 hak ver', 'award', id + ' data-amt="15"')];
    }), 'Henüz geri bildirim yok.');
  };

  PAGES.system = function () {
    var s = S.system || {};
    $('systemGrid').innerHTML = [['OpenAI', s.openai_configured, 'Asistan ve analizler', 'wand'], ['Stripe', s.stripe_configured, 'Kartlı abonelik ve iade', 'financial'], ['Resend', s.resend_configured, 'E-posta gönderimi', 'note'], ['Shopify', s.shopify_oauth_configured, 'Mağaza bağlantısı', 'building'], ['Meta reklamları', s.meta_oauth_configured, 'Kampanya harcaması', 'marketing'], ['Google reklamları', s.google_ads_configured, 'Kampanya harcaması', 'marketing'], ['TikTok reklamları', s.tiktok_ads_configured, 'Kampanya harcaması', 'marketing'], ['Sabah özeti', num(s.active_digests) > 0, n(s.active_digests || 0) + ' kullanıcıda açık', 'clock']].map(function (r) {
      return '<div>' + badge(r[3], 'reports') + '<span class="od-grow"><b>' + r[0] + '</b><small>' + r[2] + '</small></span>' + pill(r[1] ? (r[3] === 'clock' ? 'Açık' : 'Anahtar tanımlı') : r[3] === 'clock' ? 'Kullanan yok' : 'Anahtar yok', r[1] ? 'live' : 'unavailable') + '</div>';
    }).join('');
    $('releaseNotesBox').innerHTML = panel('Bu oturum', ledger([['Kurucu hesabı', esc(S.admin)], ['Uygulama sürümü', esc(S.summary.current_app_version)], ['Shopify bağlantı sürümü', esc(S.summary.shopify_api_version)], ['Bağlı kanal', n(S.summary.connected_shops + S.summary.connected_marketplaces)]]) + '<p class="od-note">Anahtarın tanımlı olması servisin o an çalıştığını kanıtlamaz; canlı sorunlar Riskler sayfasındaki uyarılarda görünür.</p>');
  };

  function render() {
    var P = S.founder_pulse, real = (S.customers || []).filter(function (c) { return c.account_segment === 'real'; }).length, pend = pendingRefunds().length;
    $('navCustCount').textContent = real || ''; $('navStoreCount').textContent = stores().length || ''; var wait = circleWaiting();
    $('navFbCount').textContent = wait ? '' : feedback().length || ''; $('navModCount').hidden = !wait; $('navModCount').textContent = wait; $('navModCount').setAttribute('aria-label', wait + ' Circle kararı bekliyor');
    $('navRefundCount').hidden = !pend; $('navRefundCount').textContent = pend; $('navRefundCount').setAttribute('aria-label', pend + ' iade talebi bekliyor');
    var html = STATIC[tab] ? PAGES[tab]() : (P || tab === 'opshq' || tab === 'risks') ? PAGES[tab](P) : head('OPS HQ', 'Kurucu yönetim merkezi') + empty(NOPULSE);
    if (html !== undefined) $('tab-' + tab).innerHTML = html + sources();
    if (tab === 'scenarios' && P) target();
  }
  function go(next, keep) {
    if (!PAGES[next]) next = 'overview';
    tab = next;
    all('.hq-tab').forEach(function (s) { s.hidden = s.id !== 'tab-' + tab; });
    all('#sbNav [data-tab]').forEach(function (b) { var on = b.dataset.tab === tab; b.classList.toggle('active', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    drawer(false);
    if (location.hash.slice(1) !== tab) history.pushState(null, '', '#' + tab);
    if (S) render();
    if (!keep) window.scrollTo({ top: 0 });
  }
  function drawer(open) { document.body.classList.toggle('exp2-drawer-open', open); $('menuBtn').setAttribute('aria-expanded', String(open)); }

  /* ── Customer drawer ── */
  function openCustomer(email) {
    var c = (S.customers || []).filter(function (u) { return String(u.email).toLowerCase() === String(email).toLowerCase(); })[0];
    if (!c) { notice('globalNotice', email + ' için hesap kaydı bulunamadı.', 'error'); return; }
    selected = c;
    notice('drawerNotice');
    $('drawerName').textContent = who(c); $('drawerEmail').textContent = c.email; $('drawerNameInput').value = c.name || ''; $('drawerPlanSelect').value = c.plan || 'free';
    var p = pay(c);
    $('drawerStats').innerHTML = ledger([['Hesap türü', esc(word(KIND, c.account_segment))], ['Ödeme', p === 'free' ? 'Ücretsiz' : p === 'unverified' ? 'Ödeme kaydı yok' : esc(p === 'stripe' ? 'Stripe' : word(CHANNEL, p)) + (num(c.subscription_monthly_usd) === null ? '' : ', ' + usd(c.subscription_monthly_usd))], ['Dönem sonu', c.current_period_end ? date(c.current_period_end) : none()], ['Bu ay analiz', n(c.analyses_this_month)], ['Ek hak', n(c.bonus_analyses)], ['Üyelik süresi', num(c.tenure_days) === null ? none() : n(c.tenure_days) + ' gün'], ['Son analiz', c.last_analysis ? date(c.last_analysis) : 'Yok']]).replace(/^<dl[^>]*>|<\/dl>$/g, '');
    $('toggleActiveBtn').textContent = c.is_active ? 'Hesabı askıya al' : 'Hesabı yeniden aç';
    var mine = stores().filter(function (s) { return String(s.owner).toLowerCase() === String(c.email).toLowerCase(); });
    $('drawerConnections').innerHTML = mine.length ? '<div class="hq-rows">' + mine.map(function (s) { return '<div><span class="od-grow"><b>' + esc(s.name) + '</b><small>' + esc([word(CHANNEL, s.ch), s.detail].filter(Boolean).join(', ')) + '</small></span>' + pill(s.problem || 'Bağlı', s.problem ? 'critical' : 'live') + '</div>'; }).join('') + '</div>' : '<p class="hq-muted">Bağlı mağaza yok.</p>';
    if (!$('customerDrawer').open) { $('drawerMailSubject').value = $('drawerMailBody').value = ''; $('customerDrawer').showModal(); }
  }
  function manage(payload, done) {
    var email = selected.email;
    return api('/admin/customers/manage', Object.assign({ email: email }, payload)).then(load).then(function (ok) { if (ok) { openCustomer(email); notice('drawerNotice', done, 'ok'); } }).catch(function (e) { notice('drawerNotice', e.message, 'error'); });
  }
  function busy(el, p) { el.disabled = true; return p.catch(function (e) { notice('globalNotice', e.message, 'error'); }).then(function () { el.disabled = false; }); }
  function save(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); }
  function ago(v) { return v ? Math.floor((Date.now() - new Date(v)) / 864e5) : null; }
  function compose(seg, subject, message) { go('notify'); $('notifySegment').value = seg; $('notifySegment').dispatchEvent(new Event('change')); $('notifySubject').value = subject; $('notifyMessage').value = message; $('notifySubject').focus(); }
  function digest(el) {
    return ask('Sabah özetleri şimdi gönderilsin mi?', n((S.system || {}).active_digests || 0) + ' kullanıcının özeti açık. Bugünkü özeti almış olanlar ikinci kez alabilir.', 'Özetleri gönder').then(function (yes) {
      if (yes) return busy(el, api('/admin/digests/trigger', {}).then(function (r) { notice('globalNotice', n(r.enabled_users) + ' kullanıcıdan ' + n(r.sent) + ' tanesine özet gönderildi.', r.sent === r.enabled_users ? 'ok' : 'error'); }));
    });
  }

  var ACT = {
    open: function (el) { openCustomer(el.dataset.email); },
    more: function () { shown += 50; render(); },
    channel: function (el) { storeCh = el.dataset.ch; render(); },
    tasks: function (el) { taskFilter = el.dataset.f; render(); },
    template: function (el) { var t = TEMPLATES[el.dataset.i]; $('notifySubject').value = t[1]; $('notifyMessage').value = t[2]; },
    lever: function (el) { var l = S.founder_pulse.levers.filter(function (x) { return x.key === el.dataset.key; })[0]; compose(l.action_segment, l.action_subject, l.action_message); },
    risk: function (el) { riskOn = el.dataset.id; render(); $('risk-' + riskOn).scrollIntoView({ block: 'nearest' }); },
    'sim-reset': function () { simDirty = {}; render(); },
    approve: function (el) { busy(el, api('/ops-hq/tasks/' + encodeURIComponent(el.dataset.id), { status: 'Approved', actor_role: 'founder' }).then(function () { return api('/ops-hq/overview'); }).then(function (r) { HQ = r.ops_hq; render(); })); },
    defect: function (el) { busy(el, api('/ops-hq/qa/defects/' + encodeURIComponent(el.dataset.id), { status: el.dataset.next }).then(function () { return api('/ops-hq/qa'); }).then(function (r) { QA = r.qa; render(); })); },
    award: function (el) { busy(el, api('/admin/feedback/award', { feedback_id: Number(el.dataset.id), email: el.dataset.email, bonus_amount: Number(el.dataset.amt) }).then(load).then(function () { notice('globalNotice', el.dataset.email + ' hesabına ' + el.dataset.amt + ' ek analiz hakkı eklendi.', 'ok'); })); },
    export: function (el) { busy(el, api('/ops-hq/export/review-package').then(function (r) { save('ops-hq-inceleme-' + new Date().toISOString().slice(0, 10) + '.md', r.markdown + '\n\n---\n\n' + JSON.stringify(r.snapshot, null, 2), 'text/markdown;charset=utf-8'); })); },
    refund: function (el) {
      var yes = el.dataset.do === 'approve', mail = el.dataset.email;
      ask(yes ? 'İade onaylansın mı?' : 'İade talebi reddedilsin mi?', yes ? mail + '\n\nStripe üzerindeki son ödemenin tamamı iade edilir, aboneliği hemen iptal edilir ve paketi ücretsize döner. Bu işlem geri alınamaz.' : mail + ' adresine talebin onaylanmadığı yazılır.', yes ? 'İadeyi onayla' : 'Talebi reddet').then(function (ok) {
        if (!ok) return;
        busy(el, api('/admin/customers/refund-approve', { request_id: Number(el.dataset.id), email: mail, action: el.dataset.do }).then(function (r) {
          return load().then(function () { notice('globalNotice', !yes ? 'Talep reddedildi ve müşteriye yazıldı.' : r.refunded ? n(r.amount, 2) + ' ' + r.currency + ' iade edildi, paket ücretsize döndü.' : 'Talep onaylandı ve paket ücretsize döndü, ancak Stripe’ta iade edilecek ödeme bulunamadı. Para iadesini Stripe veya Shopify üzerinden kontrol edin.', yes && !r.refunded ? 'error' : 'ok'); });
        }));
      });
    },
    'v-days': function (el) { view.days = Number(el.dataset.v); render(); },
    'v-group': function (el) { view.group = el.dataset.v; render(); },
    'v-site': function (el) { view.site = Number(el.dataset.v); FN = null; render(); siteFunnel().then(function () { if (S) render(); }); },
    member: function (el) { view.member = el.dataset.v; render(); if (view.member) $('rewardList').scrollIntoView({ block: 'start' }); },
    winback: function () { compose('inactive', 'OPS’ta neyi bulamadınız?', 'Merhaba,\n\nBir süredir OPS’u açmadığınızı gördük. Aradığınız ama bulamadığınız bir şey varsa bu e-postayı yanıtlayarak yazabilir misiniz?\n\nMağazanızı bağladıysanız son satışlarınız ve net kârınız panelde sizi bekliyor.'); },
    rewards: function () { allRewards = !allRewards; render(); },
    moderate: function (el) {
      var r = CQ.reports[el.dataset.i], act = el.dataset.do, what = word(CTYPE, r.type).toLocaleLowerCase('tr'), hidden = r.status === 'hidden';
      var T = { restore: [hidden ? 'Yeniden yayınlansın mı?' : 'Yayında kalsın mı?', 'Bu ' + what + ' herkese görünür ve bekleyen şikâyetler kapanır.' + (hidden ? ' Sahibine bildirim gider.' : ''), hidden ? 'Yeniden yayınla' : 'Yayında bırak', 'İçerik yayında, şikâyetler kapandı.'],
        remove: ['Yayından kaldırılsın mı?', 'Bu ' + what + ' kimseye görünmez ve sahibine bildirim gider. Kararı karar geçmişinden geri çevirebilirsiniz.', 'Yayından kaldır', 'İçerik yayından kaldırıldı ve sahibine bildirildi.'],
        close: ['Şikâyet kapatılsın mı?', r.status === 'deleted' ? 'İçerik zaten yok. Yalnızca şikâyet kaydı listeden kalkar.' : 'İçerik yayında kalır, şikâyet listeden kalkar.', 'Şikâyeti kapat', 'Şikâyet kapatıldı.'] }[act];
      ask(T[0], T[1], T[2], { label: 'Not (isteğe bağlı, yalnızca bu panelde görünür)' }).then(function (ok) {
        if (ok) decide(el, 'moderate', { target_type: r.type, target_id: r.id, decision: act, note: ok.note }, function () { return T[3]; });
      });
    },
    unremove: function (el) {
      var t = el.dataset.target, cut = t.indexOf(':');
      ask('Yeniden yayınlansın mı?', 'İçerik yeniden herkese görünür ve sahibine bildirim gider.', 'Yeniden yayınla', { label: 'Not (isteğe bağlı, yalnızca bu panelde görünür)' }).then(function (ok) {
        if (ok) decide(el, 'moderate', { target_type: t.slice(0, cut), target_id: t.slice(cut + 1), decision: 'restore', note: ok.note }, function () { return 'İçerik yeniden yayında.'; });
      });
    },
    appeal: function (el) {
      var a = CQ.appeals[el.dataset.i], yes = el.dataset.do === 'approve';
      ask(yes ? 'İtiraz kabul edilsin mi?' : 'İtiraz reddedilsin mi?', a.mission + '\n\n' + (yes ? 'Görev onaylanır, üyeye ödülü verilir ve bildirim gider.' : 'Görev reddedilmiş kalır ve üyeye bildirim gider.'), yes ? 'İtirazı kabul et' : 'İtirazı reddet', { label: 'Not (isteğe bağlı, yalnızca bu panelde görünür)' }).then(function (ok) {
        if (ok) decide(el, 'appeal', { appeal_id: a.id, decision: el.dataset.do, note: ok.note }, function (r) { return !yes ? 'İtiraz reddedildi ve üyeye bildirildi.' : r.paid ? 'İtiraz kabul edildi, üyeye ' + n(r.paid) + ' analiz hakkı eklendi.' : 'İtiraz kabul edildi. Ödül şu an hesaba eklenmedi, durumunu ödül kayıtlarında görebilirsiniz.'; });
      });
    },
    reverse: function (el) {
      var l = rewardRows().filter(function (x) { return x.id === el.dataset.id; })[0], paid = l.status === 'applied';
      ask('Ödül geri alınsın mı?', l.member + ', ' + n(l.amount) + ' analiz hakkı\n\n' + (paid ? 'Bu miktar üyenin ek hakkından düşülür. Üye hakkını kullandıysa bakiyesi sıfırın altına inmez.' : 'Ödül henüz hesaba eklenmedi ve artık eklenmeyecek.') + ' Geri alınan ödül yeniden verilemez.', 'Ödülü geri al', { label: 'Neden (zorunlu, yalnızca bu panelde görünür)', min: 5 }).then(function (ok) {
        if (ok) decide(el, 'rewards/' + encodeURIComponent(l.id) + '/reverse', { note: ok.note }, function () { return paid ? 'Ödül geri alındı ve üyenin ek hakkından düşüldü.' : 'Sıradaki ödül iptal edildi.'; });
      });
    },
    brief: function (el) {
      var P = S.founder_pulse, box = $('briefBox');
      box.hidden = false; box.innerHTML = '<p>Rakamlarınız okunuyor.</p>'; el.disabled = true;
      // Aggregates only: names and e-mail addresses stay out of the AI request.
      api('/admin/ai-brief', { summary: { mrr_usd: P.revenue.mrr_usd, paying: P.revenue.paying, arpa_usd: P.revenue.arpa_usd, by_plan: P.revenue.by_plan, past_due: P.revenue.past_due.length, canceling: P.revenue.canceling.length, at_risk_usd: P.revenue.at_risk_usd, steps: P.acquisition.steps, new_last_30d: P.acquisition.new_last_30d, new_prev_30d: P.acquisition.new_prev_30d, churn_pct: P.forecast.measured.churn_pct, unit_economics: P.unit_economics, ai_cost_usd: P.ai_cost.cost_usd } }).then(function (r) {
        var b = r.result || {}, list = function (v) { return [].concat(v || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join(''); };
        brief = '<h2>' + esc(b.headline || 'Durum özeti') + '</h2><p>' + esc(b.mrr_note) + '</p><h3>Fırsatlar</h3><ul>' + list(b.opportunities) + '</ul><h3>Dikkat edilecekler</h3><ul>' + list(b.churn_watch) + '</ul><p class="od-note">Yapay zekâ yorumu. Yalnızca bu sayfadaki toplamlar gönderildi, müşteri adı ve e-postası gönderilmedi.</p>';
        box.innerHTML = brief;
      }).catch(function (e) { brief = ''; box.innerHTML = '<p>' + esc(e.message) + '</p>'; }).then(function () { el.disabled = false; });
    },
  };

  /* ── Events ── */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-go], [data-act], [data-tab]');
    if (el) { if (el.dataset.act) ACT[el.dataset.act](el); else go(el.dataset.go || el.dataset.tab); } else if (document.body.classList.contains('exp2-drawer-open') && !e.target.closest('#hqAside, #menuBtn')) drawer(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('exp2-drawer-open')) { drawer(false); $('menuBtn').focus(); } });
  document.addEventListener('input', function (e) {
    var k = e.target.dataset && e.target.dataset.sim;
    if (k) { simDirty[k] = Number(e.target.value); sim[k] = { v: simDirty[k], src: 'Sizin denemeniz' }; $('out-' + k).textContent = (k === 'arpa' || k === 'cost' ? usd : k === 'fresh' ? n : pct)(sim[k].v); $('src-' + k).textContent = sim[k].src; $('simOut').innerHTML = simHtml(); }
    if (e.target.id === 'targetMrr') target();
  });
  document.addEventListener('submit', function (e) {
    var kind = e.target.dataset.record;
    if (kind) {
      e.preventDefault();
      var f = e.target, box = f.querySelector('[role="status"]'), b = f.querySelector('[type="submit"]'), body = f.dataset.id ? { id: f.dataset.id } : {};
      new FormData(f).forEach(function (v, k) { body[k] = v === '' ? null : v; });
      b.disabled = true; box.textContent = '';
      api('/ops-hq/records/' + kind, body).then(function (r) { return load().then(function () { notice('globalNotice', r.durable ? 'Kaydedildi.' : 'Yalnızca geçici olarak tutuluyor, veritabanına yazılamadı.', r.durable ? 'ok' : 'error'); }); }).catch(function (err) { box.textContent = err.message; b.disabled = false; });
      return;
    }
    if (e.target.id !== 'inputsForm') return;
    e.preventDefault();
    var v = function (id) { return $(id).value === '' ? null : Number($(id).value); };
    api('/ops-hq/inputs', { monthly_marketing_usd: v('inMarketing'), monthly_fixed_cost_usd: v('inFixed'), monthly_service_cost_usd: v('inService'), cash_usd: v('inCash') }).then(function (r) { return load().then(function () { $('inputsNote').textContent = r.durable ? 'Tutarlar kaydedildi.' : 'Tutarlar yalnızca geçici olarak tutuluyor, veritabanına yazılamadı.'; }); }).catch(function (err) { $('inputsNote').textContent = err.message; });
  });
  ['searchInput', 'segmentFilter', 'planFilter', 'channelFilter', 'statusFilter'].forEach(function (id) { $(id).addEventListener('input', function () { shown = 50; PAGES.customers(); }); });
  $('globalSearchInput').addEventListener('input', function (e) {
    if (tab === 'stores') { render(); return; }
    $('searchInput').value = e.target.value;
    // Search looks at every account, whatever the list was filtered to.
    if (e.target.value.trim()) { ['planFilter', 'channelFilter', 'statusFilter', 'segmentFilter'].forEach(function (id) { $(id).value = 'all'; }); if (tab !== 'customers') { go('customers', true); return; } }
    if (tab === 'customers') PAGES.customers();
  });
  $('exportCsvBtn').addEventListener('click', function () {
    // A cell that starts with = + - @ would run as a formula in Excel.
    var cell = function (v) { v = String(v == null ? '' : v); return '"' + (/^[=+\-@\t\r]/.test(v) ? "'" : '') + v.replace(/"/g, '""') + '"'; };
    var rows = [['Ad', 'E-posta', 'Hesap türü', 'Paket', 'Ödeme', 'Abonelik başlangıcı', 'Kayıt', 'Bu ay analiz', 'Ek hak', 'Durum', 'Shopify', 'Pazaryerleri']].concat((S.customers || []).map(function (c) {
      return [c.name, c.email, word(KIND, c.account_segment), word(PLAN, c.plan), pay(c), c.purchased_at, c.created_at, c.analyses_this_month, c.bonus_analyses, c.is_active ? 'Açık' : 'Askıda', (c.stores || []).map(function (s) { return s.domain; }).join(' | '), (c.marketplaces || []).map(function (m) { return m.channel + ':' + m.store_identifier; }).join(' | ')];
    }));
    save('ops-musteriler-' + new Date().toISOString().slice(0, 10) + '.csv', '\ufeff' + rows.map(function (r) { return r.map(cell).join(','); }).join('\r\n'), 'text/csv;charset=utf-8');
  });
  $('menuBtn').addEventListener('click', function () { drawer(!document.body.classList.contains('exp2-drawer-open')); });
  $('refreshBtn').addEventListener('click', function () { notice('globalNotice'); load(); });
  $('sysTriggerDigestBtn').addEventListener('click', function (e) { digest(e.currentTarget); });
  $('signOutBtn').addEventListener('click', function () { token = ''; localStorage.removeItem('ops_token'); sessionStorage.removeItem('ops_account_session'); gate(); notice('gateNotice', 'Çıkış yapıldı.', 'ok'); });
  $('togglePwBtn').addEventListener('click', function (e) { var i = $('loginPassword'), s = i.type === 'password'; i.type = s ? 'text' : 'password'; e.currentTarget.textContent = s ? 'Gizle' : 'Göster'; });
  $('adminLoginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = $('loginSubmitBtn'); b.disabled = true; notice('gateNotice');
    api('/auth/login', { email: $('loginEmail').value.trim(), password: $('loginPassword').value }).then(function (r) {
      token = r.token;
      return load().then(function (ok) { if (ok) { localStorage.setItem('ops_token', r.token); sessionStorage.setItem('ops_account_session', r.token); $('loginPassword').value = ''; } });
    }).catch(function (err) { notice('gateNotice', err.status === 401 ? 'E-posta veya şifre hatalı.' : err.message, 'error'); }).then(function () { b.disabled = false; });
  });
  $('notifySegment').addEventListener('change', function (e) { $('notifySingleEmailWrap').hidden = e.target.value !== 'single'; });
  $('notifyForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var seg = $('notifySegment').value, email = $('notifyEmail').value.trim(), b = $('notifySubmitBtn'), subject = $('notifySubject').value.trim(), message = $('notifyMessage').value.trim();
    if (seg === 'single' && !email) { notice('notifyResult', 'Alıcının e-postasını yazın.', 'error'); return; }
    var hit = (S.customers || []).filter(function (c) { return c.is_active && (seg === 'all' || (seg === 'inactive' ? c.account_segment === 'real' && ago(c.created_at) >= 30 && (!c.last_analysis || ago(c.last_analysis) >= 30) : seg === 'paid' ? c.plan !== 'free' : c.plan === seg)); }), odd = hit.filter(function (c) { return c.account_segment !== 'real'; }).length;
    (seg === 'single' ? Promise.resolve(true) : ask('Bu e-posta gruba gönderilsin mi?', 'Yaklaşık ' + n(Math.min(100, hit.length)) + ' alıcı var' + (odd ? ', bunların ' + n(odd) + ' tanesi test, demo veya kurucu hesabı' : '') + '. Tek seferde en fazla 100 kişiye gider ve gönderilen e-posta geri alınamaz.\n\nKonu: ' + subject, 'Gruba gönder')).then(function (yes) {
      if (!yes) return;
      b.disabled = true;
      return api('/admin/customers/notify', { segment: seg, email: seg === 'single' ? email : undefined, subject: subject, message: message }).then(function (r) { notice('notifyResult', n(r.targeted) + ' alıcıdan ' + n(r.sent) + ' tanesine gönderildi.', r.sent === r.targeted ? 'ok' : 'error'); }).catch(function (err) { notice('notifyResult', err.message, 'error'); }).then(function () { b.disabled = false; });
    });
  });
  $('closeDrawerBtn').addEventListener('click', function () { $('customerDrawer').close(); });
  $('customerDrawer').addEventListener('click', function (e) { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('saveCustomerBtn').addEventListener('click', function () { var p = { name: $('drawerNameInput').value.trim() }; if ($('drawerPlanSelect').value !== selected.plan) p.plan = $('drawerPlanSelect').value; manage(p, 'Değişiklikler kaydedildi.'); });
  $('resetQuotaBtn').addEventListener('click', function () { manage({ reset_analyses: true }, 'Aylık analiz sayacı sıfırlandı.'); });
  $('toggleActiveBtn').addEventListener('click', function () {
    var on = selected.is_active;
    (on ? ask('Hesap askıya alınsın mı?', selected.email + ' panelini kullanamaz. Hesabı buradan yeniden açabilirsiniz; aboneliği bu işlemle iptal olmaz.', 'Askıya al') : Promise.resolve(true)).then(function (yes) { if (yes) manage({ is_active: !on }, on ? 'Hesap askıya alındı.' : 'Hesap yeniden açıldı.'); });
  });
  all('[data-delta]').forEach(function (b) { b.addEventListener('click', function () { manage({ bonus_delta: Number(b.dataset.delta), request_id: crypto.randomUUID() }, 'Ek analiz hakkı güncellendi.'); }); });
  $('drawerSendMailBtn').addEventListener('click', function (e) {
    var s = $('drawerMailSubject').value.trim(), m = $('drawerMailBody').value.trim(), b = e.currentTarget, tell = function (t, k) { notice('drawerNotice', t, k); $('drawerNotice').scrollIntoView({ block: 'nearest' }); };
    if (!s || !m) { tell('Konu ve mesajı yazın.', 'error'); return; }
    b.disabled = true;
    api('/admin/customers/notify', { segment: 'single', email: selected.email, subject: s, message: m }).then(function (r) { if (!r.sent) throw new Error('E-posta gönderilemedi. Sistem sayfasından e-posta servisini kontrol edin.'); $('drawerMailSubject').value = $('drawerMailBody').value = ''; tell('E-posta gönderildi.', 'ok'); }).catch(function (err) { tell(err.message, 'error'); }).then(function () { b.disabled = false; });
  });
  function themeIcon() { $('themeBtn').innerHTML = ico(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'); }
  $('themeBtn').addEventListener('click', function () { var t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('ops-theme', t); themeIcon(); });

  all('[data-ico]').forEach(function (el) { el.insertAdjacentHTML('afterbegin', ico(el.dataset.ico)); });
  themeIcon();
  window.addEventListener('popstate', function () { go(location.hash.slice(1), true); });
  go(location.hash.slice(1) || 'overview');
  load();
})();
