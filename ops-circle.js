/* OPS Circle: the community screen (server side: ops_circle.py, look: ops-circle.css).
 *
 * ops-exp2.js owns the page and calls render() and bind(). Everything a member does here is handled by one
 * listener per event type, and only this part of the page is redrawn afterwards. What is being typed is kept
 * in `drafts`, so a like, a refresh or a language change never wipes it. */
(function () {
  'use strict';

  const OD = window.OPS_DESIGN;
  let X = null; // what ops-exp2.js hands over: apiGet, apiSend, t3, esc, lang, token, pageHead, state, renderMain, navigate
  const t = (tr, en, de) => X.t3(tr, en, de);
  const esc = (s) => X.esc(s);
  const icon = (name, cls) => OD.icon(name, cls);

  const fresh = () => ({ data: null, failed: false, loading: false, mode: 'feed', sector: '', topic: '', drafts: {}, open: {}, kept: {}, slide: {}, busy: {}, note: null, wins: null, now: null, sheet: null, member: null, mission: '', confirm: '', cmp: null, cmpFailed: false, cmpFresh: false, ratio: null, industry: '' });
  let S = fresh();
  let seq = 0;

  const TOPIC_FAM = { 'Kârlılık': 'finance', 'Fiyatlama': 'products', 'Reklam': 'marketing', 'Stok': 'inventory', 'Kargo': 'tax', 'İade': 'reports', 'Müşteri': 'customers', 'Vergi': 'tax', 'Genel': 'market' };
  const SECTOR = {
    'Kozmetik & Bakım': ['customers', '<path d="M12 4s5.500 5.800 5.500 10a5.500 5.500 0 0 1-11 0C6.500 9.800 12 4 12 4z"/><path d="M9.500 14.500a2.600 2.600 0 0 0 2.500 2.500"/>'],
    'Moda & Tekstil': ['market', '<path d="M9 4.500 4.500 7l1.700 4L8 10.200V19.500h8v-9.300l1.800.8 1.700-4L15 4.500a3 3 0 0 1-6 0z"/>'],
    'Ev & Yaşam': ['products', '<path d="M8.500 4.500h7l2.500 7H6z"/><path d="M12 11.500v7.500M8.500 19.500h7"/>'],
    'Teknoloji & Aksesuar': ['marketing', '<path d="M5 15v-3a7 7 0 0 1 14 0v3"/><path d="M5 14h2.500v5H6a1 1 0 0 1-1-1zM19 14h-2.500v5H18a1 1 0 0 0 1-1z"/>'],
    'Gıda & Takviye': ['inventory', '<path d="M6 18.500C5 10 10 5.500 19 5c.3 9-4.500 14-13 13.500z"/><path d="M5 19.500 13 11.500"/>'],
    'Genel E-Ticaret': ['finance', '<path d="M5.500 8.500h13l-1 11h-11z"/><path d="M9 11V7.500a3 3 0 0 1 6 0V11"/>'],
  };
  const FAMS = ['finance', 'customers', 'inventory', 'marketing', 'market', 'products', 'tax', 'future'];
  const fam = (topic) => TOPIC_FAM[topic] || 'market';
  const sectorFam = (name) => (SECTOR[name] || SECTOR['Genel E-Ticaret'])[0];
  const sectorIcon = (name) => '<svg class="od-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (SECTOR[name] || SECTOR['Genel E-Ticaret'])[1] + '</svg>';
  const loc = () => ({ tr: 'tr-TR', en: 'en-US', de: 'de-DE' })[X.lang()];
  const num = (n, d) => Number(n).toLocaleString(loc(), { maximumFractionDigits: d === undefined ? 1 : d });
  const tab = () => X.state.circleTab;

  // ── Small pieces ────────────────────────────────────────────────────────────────────────────────
  function ago(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (!isFinite(s)) return '';
    const f = new Intl.RelativeTimeFormat(loc(), { numeric: 'auto' });
    if (s < 90) return t('az önce', 'just now', 'gerade eben');
    if (s < 5400) return f.format(-Math.round(s / 60), 'minute');
    if (s < 129600) return f.format(-Math.round(s / 3600), 'hour');
    if (s < 2592000) return f.format(-Math.round(s / 86400), 'day');
    return new Date(iso).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function dayLabel(iso) { return new Date(iso + 'T12:00:00').toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' }); }

  /* A member is a soft disc in a colour of their own, taken from the handle, so the same person always looks the same. */
  function avatar(name, handle, cls) {
    let h = 0;
    for (const c of String(handle || name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const plain = /^OPS (Üyesi|Member)\b|^OPS-Mitglied/i.test(name || '');
    const words = String(name || '').replace(/^(Örnek Üye|Sample Member|Beispielmitglied)\s*·?\s*/i, '').split(/\s+/).filter(Boolean);
    const ini = ((words[0] || name || 'O')[0] + (words[1] ? words[1][0] : '')).toLocaleUpperCase(loc());
    return '<span class="oc-avatar ' + (cls || '') + '" data-fam="' + FAMS[h % FAMS.length] + '" aria-hidden="true">' + (plain ? icon('customer') : esc(ini)) + '</span>';
  }

  /* The ring is this screen's own sign: arcs that close one by one. `total` arcs, `done` of them filled. */
  function ring(done, total, size, inner, cls) {
    const r = 46, gap = total > 1 ? 0.16 : 0;
    let arcs = '';
    for (let i = 0; i < total; i++) {
      const a = -Math.PI / 2 + (i / total) * 2 * Math.PI + gap / 2, b = -Math.PI / 2 + ((i + 1) / total) * 2 * Math.PI - gap / 2;
      const p = (x) => (50 + r * Math.cos(x)).toFixed(2) + ' ' + (50 + r * Math.sin(x)).toFixed(2);
      arcs += '<path class="' + (i < done ? 'on' : '') + '" d="M' + p(a) + ' A' + r + ' ' + r + ' 0 ' + (b - a > Math.PI ? 1 : 0) + ' 1 ' + p(total === 1 ? b - 0.001 : b) + '"/>';
    }
    return '<span class="oc-ring ' + (cls || '') + '" style="--s:' + size + 'px"><svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' + arcs + '</svg><span>' + inner + '</span></span>';
  }

  const btn = (label, act, attrs, cls) => '<button type="button" class="exp2-btn ' + (cls || '') + '" data-oc="' + act + '" ' + (attrs || '') + '>' + label + '</button>';
  const field = (id, label, control, hint) => '<div class="oc-field"><label for="' + id + '">' + esc(label) + '</label>' + control + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</div>';
  const options = (list, cur) => list.map((o) => '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('');
  const draft = (key) => (S.drafts[key] === undefined ? '' : S.drafts[key]);
  const toggle = (id, on, title, text) => '<label class="oc-switch" for="' + id + '"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><i aria-hidden="true"></i><span><b>' + esc(title) + '</b><small>' + esc(text) + '</small></span></label>';

  function empty(ic, title, text, action) {
    return '<div class="oc-empty">' + ring(0, 6, 92, icon(ic)) + '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (action || '') + '</div>';
  }

  // ── A verified or stated result ─────────────────────────────────────────────────────────────────
  function winText(w) {
    const v = num(w.value);
    if (w.unit === 'points') return '+' + v + ' ' + t('puan', 'points', 'Punkte');
    if (w.unit === 'percent') return '+' + OD.pct(w.value);
    return v;
  }
  function winName(w) {
    return ({
      margin_up: t('Kâr marjı yükseldi', 'Profit margin went up', 'Gewinnmarge gestiegen'),
      orders_up: t('Sipariş sayısı arttı', 'More orders came in', 'Mehr Bestellungen'),
      profit_up: t('Net kâr arttı', 'Net profit grew', 'Reingewinn gestiegen'),
      actions_done: t('Aksiyon tamamlandı', 'Actions completed', 'Aktionen abgeschlossen'),
    })[w.key] || '';
  }
  function winPanel(w, topic) {
    const both = w.before !== undefined && w.after !== undefined;
    const top = w.unit === 'points' ? 100 : Math.max(w.after || 1, w.before || 1) * 1.15;
    const arc = (r, v, cls) => { const c = 2 * Math.PI * r; return '<circle class="bg" cx="60" cy="60" r="' + r + '"/><circle class="' + cls + '" cx="60" cy="60" r="' + r + '" stroke-dasharray="' + (Math.max(0.02, Math.min(1, v / top)) * c).toFixed(1) + ' ' + c.toFixed(1) + '"/>'; };
    return '<div class="oc-win" data-fam="' + fam(topic || w.topic) + '">' +
      (both ? '<svg class="oc-win-ring" viewBox="0 0 120 120" aria-hidden="true">' + arc(52, w.after, 'now') + arc(39, w.before, 'was') + '</svg>' : ring(Math.min(6, w.value), 6, 120, icon('actions'), 'oc-win-count')) +
      '<div><p class="oc-win-name">' + esc(winName(w)) + '</p><p class="oc-win-value">' + esc(winText(w)) + '</p>' +
      (both && w.unit === 'points' ? '<p class="oc-win-from"><span><i class="was"></i>' + esc(t('Önce', 'Before', 'Vorher') + ' ' + OD.pct(w.before)) + '</span><span><i class="now"></i>' + esc(t('Sonra', 'After', 'Nachher') + ' ' + OD.pct(w.after)) + '</span></p>' : '') +
      '<p class="oc-seal">' + icon('shield') + esc((w.sample ? t('Örnek veriden hesaplandı', 'Calculated from sample data', 'Aus Beispieldaten berechnet') : t('OPS mağaza kaydından hesapladı', 'Calculated by OPS from shop records', 'Von OPS aus Shopdaten berechnet')) + ' · ' + t('son 30 gün', 'last 30 days', 'letzte 30 Tage')) + '</p></div></div>';
  }

  function slidesPanel(p) {
    const at = Math.min(S.slide[p.id] || 0, p.slides.length - 1), s = p.slides[at], many = p.slides.length > 1;
    return '<div class="oc-slides" data-fam="' + fam(p.tag) + '" data-oc-swipe="' + esc(p.id) + '" role="group" aria-roledescription="carousel" aria-label="' + esc(t('Anlatım kartları', 'Story cards', 'Erzählkarten')) + '">' +
      (many ? '<div class="oc-slides-bar" aria-hidden="true">' + p.slides.map((_, i) => '<i class="' + (i <= at ? 'on' : '') + '"></i>').join('') + '</div>' : '') +
      '<div class="oc-slide" aria-live="polite"><span class="oc-slide-no">' + (at + 1) + '</span><div>' + (s.title ? '<h4>' + esc(s.title) + '</h4>' : '') + '<p>' + esc(s.text) + '</p></div></div>' +
      (many ? '<div class="oc-slides-nav"><span>' + (at + 1) + ' / ' + p.slides.length + '</span>' +
        '<button type="button" data-oc="slide" data-id="' + esc(p.id) + '" data-to="' + (at - 1) + '"' + (at ? '' : ' disabled') + ' aria-label="' + esc(t('Önceki kart', 'Previous card', 'Vorherige Karte')) + '">' + icon('back') + '</button>' +
        '<button type="button" data-oc="slide" data-id="' + esc(p.id) + '" data-to="' + (at + 1) + '"' + (at < p.slides.length - 1 ? '' : ' disabled') + ' aria-label="' + esc(t('Sonraki kart', 'Next card', 'Nächste Karte')) + '">' + icon('chevron') + '</button></div>' : '') + '</div>';
  }

  // ── A post ──────────────────────────────────────────────────────────────────────────────────────
  function comment(p, c, depth) {
    const accepted = p.accepted_comment_id === c.id, replies = p.comments.filter((x) => x.parent_id === c.id);
    const canAccept = p.kind === 'question' && p.is_mine && !c.is_mine && !p.accepted_comment_id && !p.preview;
    return '<li class="oc-comment' + (accepted ? ' accepted' : '') + '" data-circle-comment="' + esc(c.id) + '">' + avatar(c.author_name, c.author_handle, 'sm') +
      '<div class="oc-comment-main"><p class="oc-comment-by"><button type="button" class="oc-link" data-oc="member" data-handle="' + esc(c.author_handle) + '">' + esc(c.author_name) + '</button><span>' + esc(ago(c.created_at)) + '</span>' +
      (accepted ? '<b class="oc-solved">' + icon('check') + esc(t('Çözüm', 'Solution', 'Lösung')) + '</b>' : '') + '</p><p class="oc-text">' + esc(c.body) + '</p><div class="oc-comment-acts">' +
      (c.is_mine ? (c.helpful_count ? '<span>' + c.helpful_count + ' ' + esc(t('kişi faydalı buldu', 'found it helpful', 'fanden es hilfreich')) + '</span>' : '')
        : '<button type="button" data-oc="helpful" data-id="' + esc(c.id) + '" data-post="' + esc(p.id) + '" aria-pressed="' + c.helpful_by_me + '">' + esc(t('Faydalı', 'Helpful', 'Hilfreich')) + (c.helpful_count ? ' · ' + c.helpful_count : '') + '</button>') +
      '<button type="button" data-oc="reply" data-id="' + esc(c.id) + '" data-post="' + esc(p.id) + '">' + esc(t('Yanıtla', 'Reply', 'Antworten')) + '</button>' +
      (canAccept ? '<button type="button" class="strong" data-oc="accept" data-id="' + esc(c.id) + '" data-post="' + esc(p.id) + '">' + esc(t('Çözüm olarak seç', 'Pick as solution', 'Als Lösung wählen')) + '</button>' : '') +
      (c.is_mine || p.is_mine ? '<button type="button" data-oc="comment-delete" data-id="' + esc(c.id) + '" data-post="' + esc(p.id) + '">' + esc(S.confirm === c.id ? t('Silmeyi onayla', 'Confirm', 'Bestätigen') : t('Sil', 'Delete', 'Löschen')) + '</button>' : '') +
      (c.is_mine ? '' : '<button type="button" data-oc="comment-report" data-id="' + esc(c.id) + '">' + esc(t('Bildir', 'Report', 'Melden')) + '</button>') +
      '</div>' + (!depth && replies.length ? '<ul>' + replies.map((r) => comment(p, r, 1)).join('') + '</ul>' : '') + '</div></li>';
  }

  function comments(p) {
    const roots = p.comments.filter((c) => !c.parent_id).sort((a, b) => (b.id === p.accepted_comment_id) - (a.id === p.accepted_comment_id));
    const open = S.open['c:' + p.id], shown = open ? roots : roots.slice(0, p.kind === 'question' ? 2 : 1);
    const hidden = p.comments.length - shown.reduce((n, c) => n + 1 + p.comments.filter((x) => x.parent_id === c.id).length, 0);
    const to = S.open['r:' + p.id] && p.comments.find((c) => c.id === S.open['r:' + p.id]);
    const id = 'oc-say-' + p.id;
    return (shown.length ? '<ul class="oc-comments">' + shown.map((c) => comment(p, c, 0)).join('') + '</ul>' : '') +
      (hidden > 0 ? '<button type="button" class="oc-more-comments" data-oc="comments" data-id="' + esc(p.id) + '">' + esc(t('{n} yorum daha göster', 'Show {n} more comments', '{n} weitere Kommentare').replace('{n}', hidden)) + '</button>' : '') +
      (to ? '<p class="oc-replying">' + esc(t('Yanıtlanan: ', 'Replying to ', 'Antwort an ') + to.author_name) + '<button type="button" data-oc="reply-cancel" data-post="' + esc(p.id) + '" aria-label="' + esc(t('Yanıtı bırak', 'Cancel reply', 'Antwort abbrechen')) + '">' + icon('close') + '</button></p>' : '') +
      '<form class="oc-say" data-oc-form="comment" data-post="' + esc(p.id) + '"><label class="oc-hide" for="' + esc(id) + '">' + esc(t('Yorumun', 'Your comment', 'Dein Kommentar')) + '</label>' +
      '<input id="' + esc(id) + '" maxlength="800" autocomplete="off" data-draft="' + esc(id) + '" value="' + esc(draft(id)) + '" placeholder="' + esc(p.kind === 'question' ? t('Sen ne yapıyorsun?', 'What do you do?', 'Wie machst du es?') : t('Bir şey sor veya ekle', 'Ask or add something', 'Frage oder ergänze etwas')) + '">' +
      '<button type="submit" data-circle-comment-send="' + esc(p.id) + '" aria-label="' + esc(t('Gönder', 'Send', 'Senden')) + '">' + icon('up') + '</button></form>';
  }

  function menu(p) {
    const own = p.is_mine;
    return '<details class="oc-menu" data-keep="' + esc(p.id) + '"' + (S.kept[p.id] ? ' open' : '') + '><summary aria-label="' + esc(t('Diğer seçenekler', 'More options', 'Weitere Optionen')) + '">' + icon('more') + '</summary><div>' +
      (own ? '<button type="button" data-oc="delete" data-circle-delete="' + esc(p.id) + '">' + esc(S.confirm === p.id ? t('Silmeyi onayla', 'Confirm delete', 'Löschen bestätigen') : t('Paylaşımı sil', 'Delete post', 'Beitrag löschen')) + '</button>'
        : '<button type="button" data-oc="report" data-circle-report="' + esc(p.id) + '">' + icon('flag') + esc(t('Bildir', 'Report', 'Melden')) + '</button>' +
          '<button type="button" data-oc="block" data-circle-block="' + esc(p.author_handle) + '">' + icon('close') + esc(t('Bu üyeyi engelle', 'Block this member', 'Mitglied blockieren')) + '</button>') + '</div></details>';
  }

  function post(p) {
    const follows = ((S.data && S.data.profile.following_handles) || []).includes(p.author_handle);
    const kind = ({ win: t('Başarı', 'Win', 'Erfolg'), question: t('Soru', 'Question', 'Frage'), lesson: t('Deneyim', 'Experience', 'Erfahrung') })[p.kind];
    const act = (name, on, ic, label, count, extra) => '<button type="button" class="' + (on ? 'on' : '') + '" data-oc="' + name + '" data-post="' + esc(p.id) + '" ' + (extra || '') + ' aria-pressed="' + !!on + '" aria-label="' + esc(label + (count ? ', ' + count : '')) + '">' + icon(ic) + '<span>' + (count || esc(label)) + '</span></button>';
    return '<article class="oc-post is-' + p.kind + (S.open['c:' + p.id] ? ' talking' : '') + '" data-fam="' + fam(p.tag) + '"' + (p.preview ? '' : ' data-circle-post="' + esc(p.id) + '"') + '>' +
      '<header>' + avatar(p.author_name, p.author_handle) + '<div class="oc-by"><button type="button" class="oc-link" ' + (p.preview ? 'disabled' : 'data-oc="member" data-handle="' + esc(p.author_handle) + '"') + '>' + esc(p.author_name) + '</button><p>' + esc(ago(p.created_at)) + ' · ' + esc(p.sector_label) + '</p></div>' +
      (p.preview ? '' : (p.is_mine ? '' : '<button type="button" class="oc-follow' + (follows ? ' on' : '') + '" data-oc="follow" data-circle-follow="' + esc(p.author_handle) + '" aria-pressed="' + follows + '">' + esc(follows ? t('Takiptesin', 'Following', 'Du folgst') : t('Takip et', 'Follow', 'Folgen')) + '</button>') + menu(p)) + '</header>' +
      (p.hidden ? '<p class="oc-hidden">' + icon('shield') + esc(t('Bu paylaşım bildirildi. İnceleme bitene kadar yalnızca sen görüyorsun.', 'This post was reported. Only you can see it until the review is done.', 'Dieser Beitrag wurde gemeldet. Bis zur Prüfung siehst nur du ihn.')) + '</p>' : '') +
      '<p class="oc-kind"><b>' + esc(kind) + '</b><span>' + esc(p.tag_label) + '</span>' + (p.kind === 'question' && p.accepted_comment_id ? '<span class="oc-solved">' + icon('check') + esc(t('Çözüldü', 'Solved', 'Gelöst')) + '</span>' : '') + '</p>' +
      '<h3>' + esc(p.title) + '</h3>' + (p.verified ? winPanel(p.verified, p.tag) : '') + (p.slides.length ? slidesPanel(p) : '') +
      (p.body && p.body !== p.title ? '<p class="oc-text">' + esc(p.body) + '</p>' : '') +
      (p.metric_badge ? '<p class="oc-stated"><b>' + esc(p.metric_badge) + '</b>' + esc(t('Üyenin kendi beyanı', "The member's own statement", 'Eigene Angabe des Mitglieds')) + '</p>' : '') +
      (p.preview ? '' : '<footer>' + act('like', p.liked_by_me, 'heart', t('Beğen', 'Like', 'Gefällt mir'), p.likes_count, 'data-circle-react="like" data-post-id="' + esc(p.id) + '"') +
        act('comment-focus', false, 'comment', t('Yorum', 'Comment', 'Kommentar'), p.comments_count) + act('save', p.saved_by_me, 'bookmark', p.saved_by_me ? t('Kaydedildi', 'Saved', 'Gemerkt') : t('Kaydet', 'Save', 'Merken'), 0, 'data-circle-react="save" data-post-id="' + esc(p.id) + '"') +
        (p.is_mine || p.kind === 'question' ? '' : act('try', S.open['t:' + p.id], 'journal', S.open['t:' + p.id] ? t('Günlüğünde', 'In your journal', 'Im Journal') : t('Ben de deneyeceğim', 'I will try this', 'Ich probiere das'), 0)) +
        (p.why ? '<em>' + esc(p.why) + '</em>' : '') + '</footer>' + comments(p)) + '</article>';
  }

  // ── Tabs ────────────────────────────────────────────────────────────────────────────────────────
  function tabs() {
    const d = S.data, open = d ? d.challenges.filter((c) => c.my_entry && c.my_entry.steps_done < 3).length : 0;
    const list = [['feed', t('Akış', 'Feed', 'Feed'), 'community'], ['challenges', t('Yarışmalar', 'Challenges', 'Challenges'), 'flag', open], ['missions', t('Görevler ve ödüller', 'Missions and rewards', 'Missionen & Belohnungen'), 'gift'], ['compare', t('Karşılaştırma', 'Comparison', 'Vergleich'), 'market'], ['templates', t('Şablonlar', 'Templates', 'Vorlagen'), 'reports'], ['profile', t('Profil', 'Profile', 'Profil'), 'trophy']];
    return '<nav class="oc-tabs" aria-label="OPS Circle">' + list.map((x) => '<button type="button" class="' + (tab() === x[0] ? 'active' : '') + '" data-oc="tab" data-circle-tab="' + x[0] + '"' + (tab() === x[0] ? ' aria-current="page"' : '') + '>' + icon(x[2]) + esc(x[1]) + (x[3] ? '<i>' + x[3] + '</i>' : '') + '</button>').join('') + '</nav>';
  }

  function circles() {
    return '<section class="oc-circles" aria-label="' + esc(t('Sektör toplulukları', 'Sector communities', 'Branchen-Communities')) + '">' +
      '<button type="button" class="' + (S.sector ? '' : 'active') + '" data-oc="sector" data-name="" data-fam="finance" aria-pressed="' + !S.sector + '">' + ring(Math.min(6, S.data.pulse.posts), 6, 74, icon('community')) + '<b>' + esc(t('Herkes', 'Everyone', 'Alle')) + '</b></button>' +
      S.data.sectors.map((s) => '<button type="button" class="' + (S.sector === s.name ? 'active' : '') + '" data-oc="sector" data-name="' + esc(s.name) + '" data-fam="' + sectorFam(s.name) + '" aria-pressed="' + (S.sector === s.name) + '" title="' + esc(t('Bu hafta {n} paylaşım', '{n} posts this week', '{n} Beiträge diese Woche').replace('{n}', s.posts_week)) + '">' +
        ring(Math.min(6, s.posts_week), 6, 74, sectorIcon(s.name)) + '<b>' + esc(s.label) + '</b></button>').join('') + '</section>';
  }

  function composerLine() {
    const pr = S.data.profile;
    return '<div class="oc-start">' + avatar(pr.display_name, pr.handle) + '<button type="button" class="oc-start-main" data-oc="compose" data-kind="lesson">' + esc(t('Bu hafta işinde ne öğrendin?', 'What did you learn in your business this week?', 'Was hast du diese Woche gelernt?')) + '</button>' +
      '<div><button type="button" data-oc="compose" data-kind="win" data-fam="inventory">' + icon('trophy') + esc(t('Başarı', 'Win', 'Erfolg')) + '</button><button type="button" data-oc="compose" data-kind="question" data-fam="marketing">' + icon('ask') + esc(t('Soru', 'Question', 'Frage')) + '</button></div></div>';
  }

  function nextStep() {
    const n = S.data.next_step, W = {
      profile: ['customer', t('Kendini tanıt', 'Introduce yourself', 'Stell dich vor'), t('Bir ad ve tek cümle yeter. Üyeler kime yanıt verdiğini bilsin.', 'A name and one sentence are enough, so members know who they are answering.', 'Ein Name und ein Satz genügen, damit andere wissen, wem sie antworten.'), t('Profilini tamamla', 'Complete your profile', 'Profil ergänzen')],
      challenge: ['flag', t('Yarışman seni bekliyor', 'Your challenge is waiting', 'Deine Challenge wartet'), (n.label || '') + '. ' + t('Sıradaki adım: ', 'Next step: ', 'Nächster Schritt: ') + stepName(n.step), t('Devam et', 'Continue', 'Weiter')],
      answer: ['ask', t('Birinin yanıta ihtiyacı var', 'Someone needs an answer', 'Jemand braucht eine Antwort'), n.label || '', t('Soruya git', 'Open the question', 'Zur Frage')],
      review: ['check', t('{n} katkı değerlendirme bekliyor', '{n} contributions wait for a review', '{n} Beiträge warten auf Prüfung').replace('{n}', n.count), t('İki dakikanı ayır, hem üyeye hem kendine hak kazandır.', 'Two minutes earn credits for the member and for you.', 'Zwei Minuten bringen dir und dem Mitglied Guthaben.'), t('Değerlendir', 'Review', 'Prüfen')],
      mission: ['gift', n.label || '', t('{m} dakika, {r} analiz hakkı.', '{m} minutes, {r} analyses.', '{m} Minuten, {r} Analysen.').replace('{m}', n.minutes).replace('{r}', n.reward), t('Göreve bak', 'See the mission', 'Mission ansehen')],
      share: ['wand', t('Sıra sende', 'Your turn', 'Du bist dran'), t('Bu hafta denediğin küçük bir şeyi paylaş.', 'Share one small thing you tried this week.', 'Teile etwas Kleines, das du ausprobiert hast.'), t('Paylaş', 'Share', 'Teilen')],
    }[n.key];
    return '<section class="oc-next"><span class="od-badge">' + icon(W[0]) + '</span><div><small>' + esc(t('Senin için sıradaki', 'Next for you', 'Als Nächstes für dich')) + '</small><h3>' + esc(W[1]) + '</h3><p>' + esc(W[2]) + '</p>' + btn(esc(W[3]), 'next', '', 'exp2-btn-dark exp2-btn-sm') + '</div></section>';
  }

  function pulse() {
    const p = S.data.pulse;
    const row = (n, label) => '<li><b>' + n + '</b><span>' + esc(label) + '</span></li>';
    return '<section class="oc-pulse"><h2>' + esc(t('Bu hafta toplulukta', 'This week in the community', 'Diese Woche in der Community')) + '</h2>' + (p.posts ? '<ul>' + row(p.posts, t('paylaşım', 'posts', 'Beiträge')) + row(p.questions, t('açık soru', 'open questions', 'offene Fragen')) + (p.members ? row(p.members, t('paylaşan üye', 'members sharing', 'aktive Mitglieder')) : '') + '</ul>' : '<p>' + esc(t('Henüz bir paylaşım yok. İlk söz sende.', 'Nothing shared yet. You can speak first.', 'Noch nichts geteilt. Du kannst den Anfang machen.')) + '</p>') + '</section>';
  }

  function feedTab() {
    const d = S.data, modes = [['feed', t('Sana özel', 'For you', 'Für dich')], ['following', t('Takip', 'Following', 'Folge ich')], ['explore', t('Keşfet', 'Explore', 'Entdecken')], ['saved', t('Kaydettiklerin', 'Saved', 'Gemerkt')]];
    const none = {
      feed: ['community', t('Burası yeni açıldı', 'This place has just opened', 'Dieser Ort ist ganz neu'), t('Henüz gerçek bir paylaşım yok ve boşluğu sahte paylaşımla doldurmuyoruz. İlk deneyimi sen yazabilirsin.', 'There are no real posts yet, and we do not fill the gap with made-up ones. You can write the first.', 'Es gibt noch keine echten Beiträge, und wir erfinden keine. Du kannst den ersten schreiben.')],
      following: ['customer', t('Kimseyi takip etmiyorsun', 'You follow no one yet', 'Du folgst noch niemandem'), t('Bir paylaşımdaki "Takip et" düğmesi, o üyeyi buraya getirir.', '"Follow" on a post brings that member here.', '"Folgen" bei einem Beitrag bringt das Mitglied hierher.')],
      explore: ['market', t('Bu seçimde paylaşım yok', 'No posts for this selection', 'Keine Beiträge für diese Auswahl'), t('Başka bir konu veya sektör dene.', 'Try another topic or sector.', 'Versuche ein anderes Thema.')],
      saved: ['bookmark', t('Kaydettiğin paylaşım yok', 'Nothing saved yet', 'Noch nichts gemerkt'), t('Denemek istediğin fikirleri kaydet, burada seni beklesin.', 'Save ideas you want to try and they wait for you here.', 'Merke dir Ideen, sie warten hier auf dich.')],
    }[S.sector || S.topic ? 'explore' : S.mode];
    const people = S.mode === 'explore' && d.people && d.people.length ? '<section class="oc-people"><h2>' + esc(t('Tanışabileceğin üyeler', 'Members you may want to meet', 'Mitglieder zum Kennenlernen')) + '</h2><ul>' + d.people.map((m) => '<li>' + avatar(m.name, m.handle, 'lg') + '<button type="button" class="oc-link" data-oc="member" data-handle="' + esc(m.handle) + '">' + esc(m.name) + '</button><p>' + esc(m.sector_label) + '</p>' + btn(esc(t('Takip et', 'Follow', 'Folgen')), 'follow', 'data-circle-follow="' + esc(m.handle) + '"', 'exp2-btn-sm') + '</li>').join('') + '</ul></section>' : '';
    const sec = S.sector && d.sectors.find((s) => s.name === S.sector);
    return circles() + '<div class="oc-layout"><div class="oc-main">' + composerLine() +
      '<div class="oc-filter"><div role="group" aria-label="' + esc(t('Akış görünümü', 'Feed view', 'Feed-Ansicht')) + '">' + modes.map((m) => '<button type="button" class="' + (S.mode === m[0] ? 'active' : '') + '" data-oc="mode" data-mode="' + m[0] + '" aria-pressed="' + (S.mode === m[0]) + '">' + esc(m[1]) + '</button>').join('') + '</div>' +
      '<label class="oc-hide" for="oc-topic">' + esc(t('Konu', 'Topic', 'Thema')) + '</label><select id="oc-topic" class="exp2-select" data-oc-change="topic">' + options([['', t('Tüm konular', 'All topics', 'Alle Themen')]].concat(d.topics.map((x) => [x.name, x.label])), S.topic) + '</select></div>' +
      (sec ? '<div class="oc-sector" data-fam="' + sectorFam(sec.name) + '"><span class="od-badge">' + sectorIcon(sec.name) + '</span><div><h2>' + esc(sec.label) + '</h2><p>' + esc((sec.members ? t('{n} üye. ', '{n} members. ', '{n} Mitglieder. ').replace('{n}', sec.members) : '') + t('Katılırsan bu sektörün paylaşımları akışında öne çıkar.', 'If you join, posts from this sector move up in your feed.', 'Nach dem Beitritt stehen Beiträge dieser Branche weiter oben.')) + '</p></div>' + btn(esc(sec.joined ? t('Ayrıl', 'Leave', 'Verlassen') : t('Topluluğa katıl', 'Join community', 'Beitreten')), 'join-sector', 'data-name="' + esc(sec.name) + '"', 'exp2-btn-sm') + '</div>' : '') +
      people + '<div class="oc-posts">' + (d.posts.length ? d.posts.map(post).join('') : empty(none[0], none[1], none[2], S.mode === 'feed' && !S.sector && !S.topic ? btn(esc(t('İlk paylaşımı yaz', 'Write the first post', 'Ersten Beitrag schreiben')), 'compose', 'data-kind="lesson"', 'exp2-btn-primary') : '')) + '</div>' +
      (d.next_before ? '<div class="oc-load">' + btn(esc(S.busy.more ? t('Yükleniyor', 'Loading', 'Lädt') : t('Daha fazla göster', 'Show more', 'Mehr anzeigen')), 'more', S.busy.more ? 'disabled' : '') + '</div>' : '') +
      '</div><div class="oc-side" role="complementary">' + nextStep() + pulse() + challengeTeaser() + '<p class="oc-promise">' + icon('shield') + esc(t('Ciron, kârın ve e-posta adresin burada görünmez. Bir rakam ancak sen izin verirsen, yalnızca yüzde olarak paylaşılır.', 'Your revenue, profit and e-mail are never shown here. A figure is shared only if you allow it, and only as a percentage.', 'Umsatz, Gewinn und E-Mail sind hier nie sichtbar. Zahlen teilst nur du, und nur als Prozent.')) + '</p></div></div>';
  }

  function challengeTeaser() {
    const c = S.data.challenges.find((x) => x.joined) || S.data.challenges[0], done = c.my_entry ? c.my_entry.steps_done : 0;
    return '<section class="oc-teaser" data-fam="' + c.fam + '"><button type="button" data-oc="tab" data-circle-tab="challenges">' + ring(done, 3, 62, icon(c.icon)) + '<span><small>' + esc(c.period) + '</small><b>' + esc(c.title) + '</b><em>' + esc(c.joined ? t('{n} / 3 adım', '{n} of 3 steps', '{n} von 3 Schritten').replace('{n}', done) : t('İsteğe bağlı', 'Optional', 'Freiwillig')) + '</em></span>' + icon('chevron') + '</button></section>';
  }

  const stepName = (n) => [t('ne deneyeceğini yaz', 'write what you will try', 'schreibe, was du ausprobierst'), t('ne olduğunu yaz', 'write what happened', 'schreibe, was passiert ist'), t('öğrendiğini paylaş', 'share what you learned', 'teile, was du gelernt hast')][(n || 1) - 1];

  function challengeCard(c, i, all) {
    const main = !i && !all.some((x) => x.joined); // one main button per screen
    const e = c.my_entry, done = e ? e.steps_done : 0;
    const now = S.now && S.now[c.id];
    const step = (n, title, body) => '<li class="' + (n <= done ? 'done' : n === done + 1 ? 'now' : '') + '"><span aria-hidden="true">' + (n <= done ? icon('check') : n) + '</span><div><b>' + esc(title) + '</b>' + body + '</div></li>';
    const form = (key, hint, label) => { const id = 'oc-step-' + key + '-' + c.id; return '<form data-oc-form="step" data-id="' + c.id + '" data-step="' + key + '"><label class="oc-hide" for="' + id + '">' + esc(label) + '</label><textarea id="' + id + '" rows="2" maxlength="400" data-draft="' + id + '" placeholder="' + esc(hint) + '">' + esc(draft(id)) + '</textarea>' + '<button type="submit" class="exp2-btn exp2-btn-dark exp2-btn-sm">' + esc(t('Kaydet', 'Save', 'Speichern')) + '</button></form>'; };
    return '<article class="oc-challenge' + (c.joined ? ' joined' : '') + '" data-fam="' + c.fam + '" data-challenge="' + c.id + '"><div class="oc-challenge-ring">' + ring(done, 3, c.joined ? 132 : 104, icon(c.icon)) + '<p>' + esc(c.joined ? (done === 3 ? t('Tamamladın', 'Completed', 'Geschafft') : t('{n} / 3 adım', '{n} of 3 steps', '{n} von 3 Schritten').replace('{n}', done)) : c.period) + '</p></div>' +
      '<div class="oc-challenge-main"><h3>' + esc(c.title) + '</h3><p>' + esc(c.why) + '</p>' +
      (!c.joined ? '' : '<ol class="oc-steps">' +
        step(1, t('Ne deneyeceksin?', 'What will you try?', 'Was probierst du aus?'), e.plan ? '<p>' + esc(e.plan) + '</p>' : form('plan', c.plan_hint, t('Ne deneyeceksin?', 'What will you try?', 'Was probierst du aus?'))) +
        step(2, t('Ne oldu?', 'What happened?', 'Was ist passiert?'), e.result ? '<p>' + esc(e.result) + '</p>' : done >= 1 ? form('result', t('İşe yaradı mı? Yaramadıysa neden?', 'Did it work? If not, why?', 'Hat es geklappt? Wenn nicht, warum?'), t('Ne oldu?', 'What happened?', 'Was ist passiert?')) : '') +
        step(3, t('Öğrendiğini paylaş', 'Share what you learned', 'Teile, was du gelernt hast'), e.post_id ? '<p>' + esc(t('Paylaştın. Teşekkürler.', 'Shared. Thank you.', 'Geteilt. Danke.')) + '</p>' : done >= 2 ? btn(esc(t('Paylaşımı hazırla', 'Prepare the post', 'Beitrag vorbereiten')), 'compose', 'data-kind="lesson" data-challenge-id="' + c.id + '"', 'exp2-btn-primary exp2-btn-sm') : '') + '</ol>') +
      '<div class="oc-challenge-foot">' + (c.joined && e.start_value !== null && e.start_value !== undefined ? '<p class="oc-own"><b>' + esc(t('Yalnızca sen görürsün', 'Only you can see this', 'Nur für dich sichtbar')) + '</b>' + esc(t('Net marj başlarken ', 'Net margin at the start ', 'Nettomarge zu Beginn ') + OD.pct(e.start_value) + (now === null || now === undefined ? '' : t(', şimdi ', ', now ', ', jetzt ') + OD.pct(now))) + '</p>' : '') +
      '<p>' + icon('clock') + esc(t('Son gün ', 'Ends ', 'Endet ') + dayLabel(c.ends_on)) + '</p><p>' + icon('customer') + esc(c.participants ? t('{n} üye katıldı, %{p} bitirdi', '{n} members joined, {p}% finished', '{n} Mitglieder dabei, {p} % fertig').replace('{n}', c.participants).replace('{p}', c.finished_pct) : t('Katılım 5 kişiyi geçince sayı görünür', 'Numbers appear once 5 members have joined', 'Zahlen erscheinen ab 5 Mitgliedern')) + '</p>' +
      btn(esc(c.joined ? t('Ayrıl', 'Leave', 'Verlassen') : t('Katıl', 'Join', 'Teilnehmen')), 'challenge', 'data-circle-join-ch="' + c.id + '" aria-pressed="' + c.joined + '"', c.joined ? 'exp2-btn-tertiary exp2-btn-sm' : main ? 'exp2-btn-dark' : '') + '</div></div></article>';
  }

  function challengesTab() {
    const d = S.data, list = d.challenges.slice().sort((a, b) => b.joined - a.joined);
    return '<section class="oc-intro"><h2>' + esc(t('Rakibin geçen haftaki halin', 'You compete with last week', 'Du trittst gegen die Vorwoche an')) + '</h2><p>' + esc(t('Kimsenin cirosu sıralanmaz. Bir şey dener, sonucunu yazar, öğrendiğini paylaşırsın. Katılmak isteğe bağlıdır ve katılmamak hiçbir hakkını azaltmaz.', 'Nobody’s revenue is ranked. You try something, write down the result and share what you learned. Joining is optional, and not joining costs you nothing.', 'Niemand wird nach Umsatz sortiert. Du probierst etwas aus, hältst das Ergebnis fest und teilst, was du gelernt hast. Die Teilnahme ist freiwillig, ohne Nachteile.')) + '</p></section>' +
      '<div class="oc-challenges">' + list.map(challengeCard).join('') + '</div>' +
      '<section class="oc-lessons"><h2>' + esc(t('Yarışmalardan çıkan dersler', 'Lessons from the challenges', 'Erkenntnisse aus den Challenges')) + '</h2>' + (d.posts.length ? '<div class="oc-posts oc-posts-two">' + d.posts.map(post).join('') + '</div>' : '<p class="od-empty">' + esc(t('Bu dönem henüz ders paylaşılmadı.', 'No lessons shared in this period yet.', 'In diesem Zeitraum wurde noch nichts geteilt.')) + '</p>') + '</section>';
  }

  // ── Missions ────────────────────────────────────────────────────────────────────────────────────
  /* The same three checks the server makes (check_mission_answer), shown while writing. */
  function checks(text) {
    const v = String(text || ''), words = v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter((w) => w.length > 1);
    return [
      [v.trim().length >= 30 && words.length >= 5 && new Set(words).size >= 4, t('En az 30 karakter ve 5 kelime', 'At least 30 characters and 5 words', 'Mindestens 30 Zeichen und 5 Wörter')],
      [v.trim().length > 0 && !/[\w.+-]+@[\w-]+\.\w{2,}|(?:\+?\d[\s().-]?){10,}|[₺$€£]\s?\d|\d[\d.,]*\s?(?:[₺$€£]|(?:tl|try|usd|eur|gbp|lira|dolar|euro)\b)/i.test(v), t('E-posta, telefon veya para tutarı yok', 'No e-mail, phone number or amount of money', 'Keine E-Mail, Telefonnummer oder Geldbeträge')],
    ];
  }
  const checkList = (text) => checks(text).map((c) => '<li class="' + (c[0] ? 'ok' : '') + '">' + icon(c[0] ? 'check' : 'clock') + esc(c[1]) + '</li>').join('');

  function mission(m) {
    const st = { open: ['', ''], taken: ['info', t('Başladın', 'Started', 'Begonnen')], in_review: ['warning', t('Topluluk değerlendiriyor', 'In community review', 'In Prüfung')], approved: ['positive', t('Onaylandı', 'Approved', 'Bestätigt')], rejected: ['critical', t('Geliştirilmeli', 'Needs work', 'Nacharbeit nötig')] }[m.status];
    const open = S.mission === m.id, id = 'oc-answer-' + m.id, sent = !['open', 'taken'].includes(m.status), appealed = m.appeal === 'pending_review';
    const row = (label, text) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(text) + '</dd></div>';
    return '<li class="oc-mission' + (open ? ' open' : '') + '" data-fam="' + m.fam + '" data-mission="' + m.id + '"><button type="button" class="oc-mission-head" data-oc="mission" data-id="' + m.id + '" aria-expanded="' + open + '"><span class="od-badge">' + icon(m.icon) + '</span><span class="oc-mission-title"><b>' + esc(m.title) + '</b><small>' + esc(t('{n} dakika', '{n} minutes', '{n} Minuten').replace('{n}', m.minutes)) + '</small></span>' +
      (st[1] ? '<span class="exp2-pill ' + st[0] + '">' + esc(st[1]) + '</span>' : '') + '<span class="oc-credit"><b>+' + (m.status === 'approved' ? m.reward + m.peer_bonus : m.reward) + '</b>' + esc(t('hak', 'credits', 'Guthaben')) + '</span>' + icon('chevron') + '</button>' +
      (!open ? '' : '<div class="oc-mission-body"><p class="oc-ask">' + esc(m.ask) + '</p><dl>' + row(t('Neden soruyoruz', 'Why we ask', 'Warum wir fragen'), m.purpose) + row(t('Ne paylaşılır', 'What is shared', 'Was geteilt wird'), m.shares) + row(t('Nasıl kabul edilir', 'How it is accepted', 'So wird es angenommen'), t('İlk kontrol hemen yapılır: +{a} hak. İki üye faydalı bulursa +{b} daha.', 'The first check is immediate: +{a}. If two members find it helpful, +{b} more.', 'Die erste Prüfung erfolgt sofort: +{a}. Finden zwei Mitglieder es hilfreich, +{b} dazu.').replace('{a}', m.reward).replace('{b}', m.peer_bonus)) + '</dl>' +
        (sent ? '<blockquote>' + esc(m.my_answer) + '</blockquote>' + (m.status === 'in_review' ? '<p class="oc-votes">' + ring(Math.min(2, m.helpful_votes), 2, 34, '') + esc(t('{n} / 2 üye faydalı buldu', '{n} of 2 members found it helpful', '{n} von 2 fanden es hilfreich').replace('{n}', Math.min(2, m.helpful_votes))) + '</p>' : '') +
          (m.status === 'rejected' ? (appealed ? '<p class="od-note">' + esc(t('İtirazın OPS ekibinde inceleniyor.', 'Your appeal is with the OPS team.', 'Dein Einspruch liegt beim OPS-Team.')) + '</p>' : m.appeal === 'rejected' ? '<p class="od-note">' + esc(t('İtirazın incelendi, ilk karar korundu.', 'Your appeal was reviewed and the decision stands.', 'Dein Einspruch wurde geprüft, die Entscheidung bleibt.')) + '</p>' : '<form data-oc-form="appeal" data-id="' + m.id + '">' + field('oc-appeal-' + m.id, t('Karara katılmıyorsan nedenini yaz', 'If you disagree, tell us why', 'Wenn du nicht zustimmst, sag uns warum'), '<textarea id="oc-appeal-' + m.id + '" rows="2" maxlength="500" data-draft="oc-appeal-' + m.id + '">' + esc(draft('oc-appeal-' + m.id)) + '</textarea>') + '<button type="submit" class="exp2-btn exp2-btn-sm">' + esc(t('İtiraz et', 'Appeal', 'Einspruch einlegen')) + '</button></form>') : '')
          : '<form data-oc-form="mission" data-id="' + m.id + '"><label class="oc-hide" for="' + id + '">' + esc(t('Yanıtın', 'Your answer', 'Deine Antwort')) + '</label><textarea id="' + id + '" rows="4" maxlength="1500" data-draft="' + id + '" data-oc-checks="' + m.id + '" placeholder="' + esc(t('Kendi deneyiminden yaz', 'Write from your own experience', 'Schreibe aus eigener Erfahrung')) + '">' + esc(draft(id)) + '</textarea><div class="oc-send"><ul class="oc-checks" id="oc-checks-' + m.id + '">' + checkList(draft(id)) + '</ul><button type="submit" class="exp2-btn exp2-btn-primary"' + (checks(draft(id)).every((c) => c[0]) ? '' : ' disabled') + '>' + esc(t('Gönder', 'Send', 'Senden')) + '</button></div></form>') + '</div>') + '</li>';
  }

  function rewardsPanel() {
    const r = S.data.rewards, pct = Math.min(100, Math.round((r.earned_week / r.weekly_limit) * 100)), have = r.balance === null ? r.earned_total : r.balance;
    return '<section class="oc-purse"><div class="oc-purse-now"><p>' + esc(t('Kullanabileceğin ek analiz', 'Extra analyses you can use', 'Verfügbare Zusatzanalysen')) + '</p><b>' + num(have, 0) + '</b></div>' +
      '<div class="oc-purse-week"><div class="oc-purse-bar"><i style="width:' + pct + '%"></i></div><small>' + esc(t('Bu hafta {a} / {b} hak kazandın', '{a} of {b} credits earned this week', '{a} von {b} Guthaben diese Woche').replace('{a}', r.earned_week).replace('{b}', r.weekly_limit)) + '</small><small>' + esc(t('Toplam kazanılan {a}, kullanılan {b}', '{a} earned in total, {b} used', 'Insgesamt {a} verdient, {b} verwendet').replace('{a}', r.earned_total).replace('{b}', r.used_total)) + '</small>' +
      (r.queued ? '<small>' + esc(t('{n} hak sınır yenilenince eklenecek.', '{n} credits are added when the limit renews.', '{n} folgen, sobald das Limit erneuert ist.').replace('{n}', r.queued)) + '</small>' : '') + '</div><p class="oc-fine">' + esc(t('Planındaki aylık analizler bitince bu haklar devreye girer. Para değildir ve görevler iş sözleşmesi sayılmaz.', 'These credits are used once the monthly analyses of your plan run out. They are not money, and missions are not employment.', 'Dieses Guthaben gilt, sobald die monatlichen Analysen deines Tarifs verbraucht sind. Es ist kein Geld, und Missionen sind kein Arbeitsverhältnis.')) + '</p></section>';
  }

  function ledger() {
    const r = S.data.rewards, state = { queued: t('sırada', 'queued', 'vorgemerkt'), reversed: t('geri alındı', 'reversed', 'zurückgenommen') };
    return '<section class="oc-ledger"><h2>' + esc(t('Hak hareketlerin', 'Your credit history', 'Dein Guthabenverlauf')) + '</h2>' + (r.history.length ? '<ul>' + r.history.map((h) => '<li class="' + (h.amount < 0 ? 'spent' : h.status) + '"><span><b>' + esc(h.label) + '</b><small>' + esc(ago(h.at)) + (state[h.status] ? ' · ' + esc(state[h.status]) : '') + '</small></span><em>' + (h.amount < 0 ? '−' : '+') + Math.abs(h.amount) + '</em></li>').join('') + '</ul>' : '<p class="od-empty">' + esc(t('Henüz kazanılmış hak yok. İlk görev iki dakika sürer.', 'No credits earned yet. The first mission takes two minutes.', 'Noch kein Guthaben. Die erste Mission dauert zwei Minuten.')) + '</p>') + '</section>';
  }

  function missionsTab() {
    const d = S.data, q = d.peer_queue[0], M = q && d.missions.find((m) => m.id === q.task_id);
    return '<section class="oc-intro"><h2>' + esc(t('Küçük bir yardım, ek analiz hakkı', 'A small favour, extra analyses', 'Kleine Hilfe, zusätzliche Analysen')) + '</h2><p>' + esc(t('Görevler gönüllüdür. Yanıtın OPS’u herkes için iyileştirir; karşılığında analiz hakkı kazanırsın.', 'Missions are voluntary. Your answer improves OPS for everyone and earns you analyses.', 'Missionen sind freiwillig. Deine Antwort verbessert OPS für alle und bringt dir Analysen.')) + '</p></section>' +
      rewardsPanel() + '<div class="oc-layout"><div class="oc-main"><ul class="oc-missions">' + d.missions.map(mission).join('') + '</ul>' + ledger() + '</div><div class="oc-side" role="complementary">' +
      '<section class="oc-review"><h2>' + esc(t('Bir katkıyı değerlendir', 'Review a contribution', 'Einen Beitrag prüfen')) + '</h2>' + (q ? '<p class="oc-review-task">' + esc(M ? M.title : '') + '</p><blockquote>' + esc(q.message) + '</blockquote><p class="oc-review-by">' + avatar(q.author_label, q.author_handle, 'sm') + esc(q.author_label) + '</p><div>' + btn(icon('check') + esc(t('İşe yarar', 'Helpful', 'Hilfreich')), 'review', 'data-id="' + esc(q.id) + '" data-decision="helpful"', 'exp2-btn-sm') + btn(esc(t('Geliştirilmeli', 'Needs work', 'Nacharbeit nötig')), 'review', 'data-id="' + esc(q.id) + '" data-decision="needs_work"', 'exp2-btn-tertiary exp2-btn-sm') + '</div><small>' + esc(t('Hangisini seçersen seç +2 hak. Karşılıklı onaylar sayılmaz.', '+2 credits whichever you choose. Approving each other in turn does not count.', '+2 Guthaben, egal was du wählst. Gegenseitige Bestätigungen zählen nicht.')) + '</small>' : '<p>' + esc(t('Şu anda değerlendirme bekleyen katkı yok.', 'No contributions are waiting for a review right now.', 'Gerade warten keine Beiträge auf Prüfung.')) + '</p>') + '</section></div></div>';
  }

  // ── Profile ─────────────────────────────────────────────────────────────────────────
  function profileTab() {
    const d = S.data, p = d.profile, r = d.rewards, a = d.achievements || [], edit = S.open.edit || p.is_new;
    const next = a.find((x) => !x.earned);
    return '<section class="oc-me">' + avatar(p.display_name, p.handle, 'xl') + '<div class="oc-me-main"><h2>' + esc(p.display_name) + '</h2><p>' + esc(p.handle) + ' · ' + esc((d.sectors.find((s) => s.name === p.sector) || {}).label || '') + '</p>' + (p.bio ? '<p class="oc-me-bio">' + esc(p.bio) + '</p>' : '') + '<ul><li><b>' + d.posts.length + '</b> ' + esc(t('paylaşım', 'posts', 'Beiträge')) + '</li><li><b>' + (d.followers || 0) + '</b> ' + esc(t('takipçi', 'followers', 'Follower')) + '</li><li><b>' + p.following_handles.length + '</b> ' + esc(t('takip', 'following', 'folge ich')) + '</li></ul></div>' + (p.is_new ? '' : btn(icon('note') + esc(t('Düzenle', 'Edit', 'Bearbeiten')), 'edit', 'aria-expanded="' + !!edit + '"', 'exp2-btn-sm')) + '</section>' +
      (edit ? '<form class="oc-edit" data-oc-form="profile"><div>' + field('oc-p-name', t('Görünen ad', 'Display name', 'Anzeigename'), '<input id="oc-p-name" class="exp2-input" maxlength="60" data-draft="p-name" value="' + esc(S.drafts['p-name'] === undefined ? p.display_name : S.drafts['p-name']) + '">', t('Mağaza adın veya bir takma ad olabilir.', 'Your shop name or a nickname.', 'Dein Shopname oder ein Spitzname.')) +
        field('oc-p-sector', t('Sektörün', 'Your sector', 'Deine Branche'), '<select id="oc-p-sector" class="exp2-select" data-draft="p-sector">' + options(d.sectors.map((s) => [s.name, s.label]), S.drafts['p-sector'] || p.sector) + '</select>') +
        field('oc-p-bio', t('Bir cümleyle işin', 'Your business in one sentence', 'Dein Geschäft in einem Satz'), '<textarea id="oc-p-bio" class="exp2-input" rows="2" maxlength="240" data-draft="p-bio">' + esc(S.drafts['p-bio'] === undefined ? p.bio : S.drafts['p-bio']) + '</textarea>') + '<button type="submit" class="exp2-btn exp2-btn-primary">' + esc(t('Kaydet', 'Save', 'Speichern')) + '</button></div></form>' : '') +
      '<section class="oc-achievements"><h2>' + esc(t('Sana ait başarılar', 'Your achievements', 'Deine Erfolge')) + '</h2>' + (next ? '<p>' + esc(t('En yakın olduğun: ', 'Closest to you: ', 'Am nächsten: ') + next.title + '. ' + next.desc + '.') + '</p>' : '') +
        '<ul>' + a.slice().sort((x, y) => y.earned - x.earned).map((x) => '<li class="' + (x.earned ? 'earned' : '') + '">' + ring(x.have, x.need, 88, icon(x.icon)) + '<b>' + esc(x.title) + '</b><span>' + esc(x.desc) + '</span><small>' + esc(x.earned ? t('Kazanıldı', 'Earned', 'Erreicht') : x.have + ' / ' + x.need) + '</small></li>').join('') + '</ul></section>' +
      '<div class="oc-layout"><div class="oc-main">' +
        (d.posts.length ? '<section><h2 class="oc-h2">' + esc(t('Paylaşımların', 'Your posts', 'Deine Beiträge')) + '</h2><div class="oc-posts">' + d.posts.map(post).join('') + '</div></section>' : '<section><h2 class="oc-h2">' + esc(t('Paylaşımların', 'Your posts', 'Deine Beiträge')) + '</h2><p class="od-empty">' + esc(t('Henüz bir paylaşımın yok. Akış’taki kutudan ilkini yazabilirsin.', 'You have not posted yet. You can write your first post from the feed.', 'Noch keine Beiträge. Den ersten schreibst du im Feed.')) + '</p></section>') + '</div><div class="oc-side" role="complementary">' +
        '<section class="oc-teaser" data-fam="finance"><button type="button" data-oc="tab" data-circle-tab="missions">' + ring(Math.min(6, Math.ceil((r.earned_week / r.weekly_limit) * 6)), 6, 62, icon('gift')) + '<span><b>' + esc(t('{n} ek analiz hakkın var', 'You have {n} extra analyses', 'Du hast {n} Zusatzanalysen').replace('{n}', num(r.balance === null ? r.earned_total : r.balance, 0))) + '</b><em>' + esc(t('Görevler ve ödüller', 'Missions and rewards', 'Missionen & Belohnungen')) + '</em></span>' + icon('chevron') + '</button></section>' +
        '<section class="oc-privacy"><h2>' + esc(t('Gizlilik senin elinde', 'Your privacy, your choice', 'Deine Privatsphäre, deine Wahl')) + '</h2>' +
          toggle('oc-t-fin', !p.hide_financials, t('Rakam paylaşımına izin ver', 'Allow sharing figures', 'Zahlen teilen erlauben'), t('Kapalıyken paylaşımlarına tutar yazılamaz.', 'While off, amounts cannot be posted.', 'Solange aus, sind keine Beträge möglich.')) +
          toggle('oc-t-find', p.discoverable !== false, t('Keşfet’te önerilebilirim', 'I may be suggested in Explore', 'Ich darf vorgeschlagen werden'), t('Kapalıyken yalnızca paylaşımlarından bulunursun.', 'While off, people find you only through your posts.', 'Solange aus, findet man dich nur über Beiträge.')) +
          toggle('oc-t-ach', !!p.show_achievements, t('Başarılarım profilimde görünsün', 'Show my achievements on my profile', 'Erfolge im Profil zeigen'), t('Kapalıyken yalnızca sen görürsün.', 'While off, only you see them.', 'Solange aus, siehst nur du sie.')) +
          (d.blocked_members.length ? '<h3>' + esc(t('Engellediğin üyeler', 'Members you blocked', 'Blockierte Mitglieder')) + '</h3><ul>' + d.blocked_members.map((m) => '<li><span>' + esc(m.name) + '</span>' + btn(esc(t('Engeli kaldır', 'Unblock', 'Entsperren')), 'unblock', 'data-circle-unblock="' + esc(m.handle) + '"', 'exp2-btn-sm') + '</li>').join('') + '</ul>' : '') +
          '<details class="oc-leave" data-keep="leave"' + (S.kept.leave ? ' open' : '') + '><summary>' + esc(t('Circle’dan ayrıl', 'Leave Circle', 'Circle verlassen')) + '</summary><p>' + esc(t('Paylaşımların, yorumların, takiplerin ve profilin kalıcı olarak silinir. OPS hesabın ve kazandığın haklar kalır.', 'Your posts, comments, follows and profile are deleted for good. Your OPS account and earned credits stay.', 'Beiträge, Kommentare, Follows und Profil werden endgültig gelöscht. OPS-Konto und Guthaben bleiben.')) + '</p>' + btn(esc(S.confirm === 'leave' ? t('Evet, her şeyi sil', 'Yes, delete everything', 'Ja, alles löschen') : t('Sil ve ayrıl', 'Delete and leave', 'Löschen und verlassen')), 'leave', '', 'exp2-btn-sm') + '</details></section></div></div>';
  }

  // ── Sector comparison ───────────────────────────────────────────────────────────────────────────
  const INDUSTRY = () => [['general', t('Genel e-ticaret', 'General e-commerce', 'E-Commerce allgemein')], ['fashion', t('Moda ve tekstil', 'Fashion', 'Mode')], ['beauty', t('Kozmetik ve bakım', 'Beauty and care', 'Kosmetik und Pflege')], ['home', t('Ev ve yaşam', 'Home and living', 'Haus und Wohnen')], ['electronics', t('Teknoloji ve aksesuar', 'Electronics', 'Technik und Zubehör')], ['food', t('Gıda ve takviye', 'Food and supplements', 'Lebensmittel und Nahrungsergänzung')], ['sports', t('Spor', 'Sports', 'Sport')]];
  const BANDS = () => [['0_5k', t('Ayda 5.000 $ altı', 'Under $5,000 a month', 'Unter 5.000 $ im Monat')], ['5k_25k', '5.000 – 25.000 $'], ['25k_100k', '25.000 – 100.000 $'], ['100k_plus', t('100.000 $ üstü', 'Over $100,000', 'Über 100.000 $')]];
  const RATIO = () => ({
    profit_margin: { fam: 'finance', topic: 'Kârlılık', to: 'product', name: t('Net kâr marjı', 'Net profit margin', 'Nettomarge'), what: t('Satışın her 100’ünden sana kalan pay.', 'What you keep of every 100 you sell.', 'Was dir von 100 Umsatz bleibt.'), why: t('Marj düşükse satış artsa bile kasada fark hissedilmez.', 'With a low margin, more sales hardly show in your account.', 'Bei niedriger Marge bringt mehr Umsatz kaum mehr auf dem Konto.'), act: t('Marjı düşüren ürünleri gör', 'See the products that lower it', 'Produkte ansehen, die sie drücken') },
    repeat_rate: { fam: 'customers', topic: 'Müşteri', to: 'customer', name: t('Tekrar sipariş oranı', 'Repeat order rate', 'Wiederkaufrate'), what: t('Müşterilerinden kaçı ikinci kez alışveriş yaptı.', 'How many of your customers bought again.', 'Wie viele Kunden wieder gekauft haben.'), why: t('Geri gelen müşteri için yeniden reklam parası ödemezsin.', 'You do not pay for ads again when a customer comes back.', 'Für wiederkehrende Kunden zahlst du keine neue Werbung.'), act: t('Geri dönmeyen müşterilere bak', 'See who has not come back', 'Kunden ansehen, die nicht zurückkamen') },
    refund_rate: { fam: 'reports', topic: 'İade', to: 'product', name: t('İade oranı', 'Return rate', 'Retourenquote'), what: t('Satışlarının iade edilen kısmı.', 'The part of your sales that is returned.', 'Der Teil deines Umsatzes, der zurückkommt.'), why: t('Her iade hem satışı hem de iki yönlü kargoyu götürür.', 'Every return costs you the sale and shipping both ways.', 'Jede Retoure kostet den Verkauf und zweimal Versand.'), act: t('İade getiren ürünleri gör', 'See the products behind returns', 'Produkte mit Retouren ansehen') },
    ad_spend_ratio: { fam: 'marketing', topic: 'Reklam', to: 'marketing', name: t('Reklamın satıştaki payı', 'Ads as a share of sales', 'Werbeanteil am Umsatz'), what: t('Satışlarının ne kadarını reklama ayırdığın.', 'How much of your sales goes into ads.', 'Wie viel vom Umsatz in Werbung fließt.'), why: t('Pay büyüdükçe kâr, reklamın iyi günlerine bağlı kalır.', 'The larger it is, the more profit depends on good ad days.', 'Je größer, desto mehr hängt der Gewinn an guten Werbetagen.'), act: t('Reklam kanallarını incele', 'Look at your ad channels', 'Werbekanäle ansehen') },
  });
  /* Members count as the yardstick only when they are from the same sector; a mixed group is shown but never judged against. */
  function reading(c) {
    const k = S.cmp, v = c.own === null || c.own === undefined ? c.shared : c.own, base = k.same_sector && c.peer_avg !== null ? c.peer_avg : c.ref_avg, sign = c.higher_is_better ? 1 : -1;
    if (v === null || v === undefined) return { v: null, state: 'none', gap: Infinity, base };
    return { v, base, gap: (sign * (v - base)) / Math.max(1, c.range_high - c.range_low), state: sign * (v - c.ref_top25) >= 0 ? 'top' : sign * (v - base) >= 0 ? 'good' : 'below' };
  }

  function ratioRow(c, r, open, main) {
    const R = RATIO()[c.key], all = [c.range_low, c.range_high, c.ref_top25].concat(r.v === null ? [] : [r.v], c.peer_avg === null ? [] : [c.peer_avg]);
    const pad = (Math.max(...all) - Math.min(...all)) * 0.14, lo = Math.min(...all) - pad, hi = Math.max(...all) + pad;
    const at = (v) => { const x = ((v - lo) / (hi - lo)) * 100; return (c.higher_is_better ? x : 100 - x).toFixed(1) + '%'; }; // right is always the good side
    const [from, to] = [at(c.range_low), at(c.range_high)].sort((a, b) => parseFloat(a) - parseFloat(b));
    const word = { top: t('En iyi çeyrekte', 'In the best quarter', 'Im besten Viertel'), good: t('Ortalamanın iyi tarafında', 'On the good side of average', 'Besser als der Schnitt'), below: t('Ortalamanın gerisinde', 'Behind the average', 'Hinter dem Schnitt'), none: t('Veri yok', 'No data', 'Keine Daten') }[r.state];
    const said = R.name + ': ' + (r.v === null ? word : OD.pct(r.v) + ', ' + word) + '. ' + t('Ortalama', 'Average', 'Schnitt') + ' ' + OD.pct(c.ref_avg) + ', ' + t('en iyi çeyrek', 'best quarter', 'bestes Viertel') + ' ' + OD.pct(c.ref_top25) + '.';
    return '<li class="oc-ratio is-' + r.state + (open ? ' open' : '') + '" data-fam="' + R.fam + '" data-ratio="' + c.key + '"><button type="button" class="oc-ratio-head" data-oc="ratio" data-key="' + c.key + '" aria-expanded="' + open + '"><span><b>' + esc(R.name) + '</b><small>' + esc(R.what) + '</small></span><span class="oc-ratio-v"><b>' + (r.v === null ? '–' : esc(OD.pct(r.v))) + '</b><small>' + esc(word) + '</small></span>' + icon('chevron') + '</button>' +
      '<div class="oc-track' + (S.cmpFresh ? ' fresh' : '') + '" role="img" aria-label="' + esc(said) + '" style="--avg:' + at(c.ref_avg) + '"><i class="band" style="left:' + from + ';width:' + (parseFloat(to) - parseFloat(from)).toFixed(1) + '%"></i>' +
        '<span class="tick" style="left:' + at(c.ref_avg) + '"><small>' + esc(t('Ortalama', 'Average', 'Schnitt')) + '</small>' + esc(OD.pct(c.ref_avg)) + '</span><span class="tick best" style="left:' + at(c.ref_top25) + '"><small>' + esc(t('En iyi çeyrek', 'Best quarter', 'Bestes Viertel')) + '</small>' + esc(OD.pct(c.ref_top25)) + '</span>' +
        (c.peer_avg === null ? '' : '<i class="peer" style="left:' + at(c.peer_avg) + '"></i>') + (r.v === null ? '' : '<i class="me" style="left:' + at(r.v) + '"></i>') + '</div>' +
      (!open ? '' : '<div class="oc-ratio-body"><p>' + esc(r.v === null ? t('OPS bu oranı kayıtlarından henüz okuyamıyor.', 'OPS cannot read this from your records yet.', 'OPS kann diesen Wert noch nicht aus deinen Daten lesen.') + ' ' + R.why : R.why) + '</p>' +
        (c.peer_avg === null ? '' : '<p class="oc-peer-line"><i></i>' + esc((S.cmp.same_sector ? t('Sektöründeki katılan üyelerin ortalaması ', 'Average of members in your sector ', 'Schnitt der Mitglieder deiner Branche ') : t('Bütün sektörlerden katılan üyelerin ortalaması ', 'Average of members from all sectors ', 'Schnitt der Mitglieder aller Branchen ')) + OD.pct(c.peer_avg)) + '</p>') +
        '<div>' + btn(esc(R.act), 'ratio-go', 'data-to="' + R.to + '"', main ? 'exp2-btn-dark' : '') + '<button type="button" class="oc-link" data-oc="ratio-talk" data-topic="' + esc(R.topic) + '">' + esc(t('Üyeler bu konuda ne yazmış?', 'What have members written about this?', 'Was schreiben Mitglieder dazu?')) + '</button></div></div>') + '</li>';
  }

  function joinPanel(reads) {
    const k = S.cmp, open = S.open.join, R = RATIO();
    const shares = '<ul class="oc-shares"><li class="yes">' + icon('check') + esc(t('Dört yüzde, sektörün ve ciro aralığın saklanır.', 'Four percentages, your sector and a revenue range are stored.', 'Gespeichert werden vier Prozentwerte, Branche und Umsatzspanne.')) + '</li><li class="yes">' + icon('check') + esc(t('Yalnızca en az {n} kişilik bir grubun ortalamasında yer alır. Ortalama her yeni üyede değil, {n} üyede bir yenilenir; tek kişinin oranı anlaşılmaz.', 'They appear only in the average of a group of at least {n}. The average is renewed for every {n} members, not for each one, so nobody’s figure can be worked out.', 'Sie erscheinen nur im Schnitt einer Gruppe ab {n}. Der Schnitt ändert sich erst nach je {n} Mitgliedern, damit niemand einzelne Werte ableiten kann.').replaceAll('{n}', k.min_peers)) + '</li><li>' + icon('close') + esc(t('Adın, mağazan, cironun tutarı ve e-postan görünmez.', 'Your name, shop, exact revenue and e-mail are not shown.', 'Name, Shop, genauer Umsatz und E-Mail bleiben unsichtbar.')) + '</li></ul>';
    const say = (x, y) => (S.drafts[x] === undefined ? y : S.drafts[x]);
    const form = '<form data-oc-form="join-compare" class="oc-join">' + S.cmp.cards.map((c, i) => { const id = 'oc-j-' + c.key, lock = k.locked.includes(c.key), v = reads[i].v; return field(id, R[c.key].name + ' (%)', '<input id="' + id + '" class="exp2-input" type="number" inputmode="decimal" min="0" max="100" step="0.1" required data-draft="' + id + '" value="' + esc(say(id, v === null ? '' : v)) + '"' + (lock ? ' readonly' : '') + '>', lock ? t('Mağaza kaydından, değiştirilemez.', 'From your shop records, cannot be changed.', 'Aus den Shopdaten, nicht änderbar.') : v === null ? t('Kayıtlarında yok, bildiğin oranı yaz.', 'Not in your records, enter what you know.', 'Nicht in deinen Daten, bitte selbst eintragen.') : ''); }).join('') +
      field('oc-j-band', t('Aylık ciro aralığın', 'Your monthly revenue range', 'Monatliche Umsatzspanne'), '<select id="oc-j-band" class="exp2-select" data-draft="oc-j-band"' + (k.locked.includes('revenue_band') ? ' disabled' : '') + '>' + options(BANDS(), say('oc-j-band', k.revenue_band)) + '</select>') +
      '<label class="oc-consent" for="oc-j-ok"><input type="checkbox" id="oc-j-ok" required' + (S.open.consent ? ' checked' : '') + '><span>' + esc(t('Bu oranların anonim ortalamaya katılmasına açıkça izin veriyorum. İstediğim an geri alabilirim.', 'I explicitly allow these percentages to count towards the anonymous average. I can take this back at any time.', 'Ich willige ausdrücklich ein, dass diese Prozentwerte in den anonymen Schnitt eingehen. Ich kann das jederzeit widerrufen.')) + '</span></label>' +
      '<div><button type="submit" class="exp2-btn exp2-btn-primary"' + (S.busy.join ? ' disabled' : '') + '>' + esc(k.opted_in ? t('Güncelle', 'Update', 'Aktualisieren') : t('Karşılaştırmaya katıl', 'Join the comparison', 'Am Vergleich teilnehmen')) + '</button><button type="button" class="oc-link" data-oc="join-open">' + esc(t('Vazgeç', 'Cancel', 'Abbrechen')) + '</button></div></form>';
    const changed = k.opted_in && k.cards.some((c) => c.own !== null && Math.abs(c.own - c.shared) >= 1);
    if (open) return '<section class="oc-pact"><h2>' + esc(t('Neyi paylaşıyorsun?', 'What do you share?', 'Was teilst du?')) + '</h2>' + shares + form + '</section>';
    if (!k.opted_in) return '<section class="oc-pact"><h2>' + esc(t('Üyelerle karşılaştır', 'Compare with members', 'Mit Mitgliedern vergleichen')) + '</h2><p>' + esc(t('İsteğe bağlı. Katılmasan da bu sayfa çalışır; oranlarını şu anda yalnızca sen görüyorsun.', 'Optional. This page works without it; right now only you can see your figures.', 'Freiwillig. Die Seite funktioniert auch so; deine Werte siehst gerade nur du.')) + '</p>' + shares + btn(esc(t('Katılımı incele', 'See how to join', 'Teilnahme ansehen')), 'join-open') + '</section>';
    return '<section class="oc-pact joined"><h2>' + icon('shield') + esc(t('Karşılaştırmaya katılıyorsun', 'You take part in the comparison', 'Du nimmst am Vergleich teil')) + '</h2><p>' + esc(t('{d} tarihinden beri. ', 'Since {d}. ', 'Seit {d}. ').replace('{d}', new Date(k.since + 'T12:00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' })) + (k.peers === null ? t('Grup, senden başka {n} üyeye ulaşınca üyelerin ortalaması da görünür.', 'The members’ average appears once {n} others take part.', 'Ab {n} anderen Mitgliedern erscheint auch ihr Schnitt.').replace('{n}', k.min_peers) : k.rank !== null && k.same_sector ? t('{p} üye arasında en iyi yüzde {r} içindesin.', 'You are in the best {r}% of {p} members.', 'Du gehörst zu den besten {r} % von {p} Mitgliedern.').replace('{r}', k.rank).replace('{p}', k.peers + 1) : t('Ortalama, senden başka {p} üyenin.', 'The average is that of {p} other members.', 'Der Schnitt stammt von {p} anderen Mitgliedern.').replace('{p}', k.peers))) + '</p>' +
      (changed ? '<p>' + esc(t('Oranların o günden beri değişti.', 'Your figures have changed since then.', 'Deine Werte haben sich seitdem geändert.')) + '</p>' : '') + '<div>' + btn(esc(t('Oranlarımı güncelle', 'Update my figures', 'Werte aktualisieren')), 'join-open', '', 'exp2-btn-sm') + btn(esc(S.confirm === 'withdraw' ? t('Evet, oranlarımı sil', 'Yes, delete my figures', 'Ja, Werte löschen') : t('Katılımdan çık', 'Stop taking part', 'Teilnahme beenden')), 'withdraw', '', 'exp2-btn-tertiary exp2-btn-sm') + '</div></section>';
  }

  function compareTab() {
    const k = S.cmp;
    if (!k) return S.cmpFailed ? '<div class="oc-empty">' + ring(0, 6, 92, icon('market')) + '<h3>' + esc(t('Karşılaştırma şu anda açılamıyor', 'The comparison cannot be opened right now', 'Der Vergleich ist gerade nicht verfügbar')) + '</h3><p>' + esc(t('Oranların ve seçimin olduğu gibi duruyor.', 'Your figures and your choice are unchanged.', 'Deine Werte und deine Wahl sind unverändert.')) + '</p>' + btn(esc(t('Tekrar dene', 'Try again', 'Erneut versuchen')), 'compare-retry', '', 'exp2-btn-dark') + '</div>' : '<div class="oc-loading" role="status"><i></i><i></i><i></i><span class="oc-hide">' + esc(t('Oranların okunuyor', 'Reading your figures', 'Deine Werte werden gelesen')) + '</span></div>';
    const reads = k.cards.map(reading), known = reads.filter((r) => r.v !== null), weak = known.length ? reads.reduce((m, r, i) => (r.gap < reads[m].gap ? i : m), 0) : -1, R = RATIO();
    const behind = known.filter((r) => r.state === 'below').length, w = weak < 0 ? null : R[k.cards[weak].key], open = S.ratio === null ? (weak < 0 ? '' : k.cards[weak].key) : S.ratio;
    const title = !known.length ? t('Oranların henüz okunamıyor', 'Your figures cannot be read yet', 'Deine Werte sind noch nicht lesbar') : !behind && known.length === 4 ? t('Dört oranın dördü de ortalamanın iyi tarafında', 'All four figures are on the good side of average', 'Alle vier Werte liegen besser als der Schnitt') : !behind ? t('Okunabilen oranların ortalamanın iyi tarafında', 'Every figure we can read is on the good side of average', 'Alle lesbaren Werte liegen besser als der Schnitt') : t('En çok yer: {x}', 'Most room to improve: {x}', 'Größter Spielraum: {x}').replace('{x}', w.name);
    const text = !known.length ? t('Mağazanı bağladığında dört oranı kayıtlarından hesaplar, sektörün aralığına yerleştiririz.', 'Once your shop is connected, we work out four ratios and place them in the range of your sector.', 'Sobald dein Shop verbunden ist, berechnen wir vier Werte und ordnen sie deiner Branche zu.') : (behind ? t('{n} oranından {b} tanesi ortalamanın gerisinde. ', '{b} of {n} figures are behind the average. ', '{b} von {n} Werten liegen hinter dem Schnitt. ').replace('{n}', known.length).replace('{b}', behind) : t('Ortalamaya en yakın olan: {x}. ', 'Closest to the average: {x}. ', 'Am nächsten am Schnitt: {x}. ').replace('{x}', w.name)) + w.why;
    const out = '<section class="oc-cmp-head"><div class="oc-intro"><h2>' + esc(title) + '</h2><p>' + esc(text) + '</p>' + (known.length ? '' : btn(esc(t('Mağazanı bağla', 'Connect your shop', 'Shop verbinden')), 'connect', '', 'exp2-btn-dark')) + '</div>' + field('oc-industry', t('Karşılaştırılan sektör', 'Sector to compare with', 'Vergleichsbranche'), '<select id="oc-industry" class="exp2-select" data-oc-change="industry">' + options(INDUSTRY(), k.industry) + '</select>') + '</section>' +
      '<div class="oc-layout"><div class="oc-main"><div class="oc-key" aria-hidden="true"><span><i class="me"></i>' + esc(t('Sen', 'You', 'Du')) + '</span>' + (k.peers === null ? '' : '<span><i class="peer"></i>' + esc(t('Üyeler', 'Members', 'Mitglieder')) + '</span>') + '<span><i class="band"></i>' + esc(t('Olağan aralık', 'Usual range', 'Üblicher Bereich')) + '</span><em>' + esc(t('Sağ taraf her zaman daha iyi', 'Further right is always better', 'Weiter rechts ist immer besser')) + icon('chevron') + '</em></div>' +
      '<ul class="oc-ratios">' + k.cards.map((c, i) => ratioRow(c, reads[i], open === c.key, !S.open.join)).join('') + '</ul></div><div class="oc-side" role="complementary">' + joinPanel(reads) +
      '<p class="oc-promise">' + icon('reports') + esc((k.sample ? t('Oranlar örnek mağazadan. ', 'Figures come from the sample shop. ', 'Die Werte stammen aus dem Beispielshop. ') : k.days ? t('Oranların son {n} günlük mağaza kayıtlarından. ', 'Your figures come from the last {n} days of shop records. ', 'Deine Werte stammen aus den Shopdaten der letzten {n} Tage. ').replace('{n}', k.days) : '') + t('Ortalama ve en iyi çeyrek, OPS’un başlangıç için belirlediği referans değerlerdir; resmî istatistik değildir.', 'Average and best quarter are reference values set by OPS as a starting point, not official statistics.', 'Schnitt und bestes Viertel sind von OPS gesetzte Startwerte, keine amtliche Statistik.')) + '</p></div></div>';
    S.cmpFresh = false;
    return out;
  }

  // This shop's four ratios came with the first load. Asking again would work out the whole profit statement a second time.
  const ownRatios = () => (X.state.bundle && !X.state.bundle.sync_error && X.state.bundle.own_ratios) || null;
  function withOwn(k) {
    const own = ownRatios();
    return own ? { ...k, sample: own.sample, days: own.days, cards: k.cards.map((c) => (c.own === null ? { ...c, own: own.values[c.key] ?? null } : c)) } : k;
  }

  async function loadCompare() {
    const mine = X.token(), ask = S.industry, q = [ask && 'industry=' + ask, ownRatios() && 'own=0'].filter(Boolean).join('&');
    S.cmpFailed = false;
    try { const d = await X.apiGet('/v2/circle/compare' + (q ? '?' + q : '')); if (X.token() !== mine || ask !== S.industry) return; S.cmpFresh = !S.cmp; S.cmp = withOwn(d.compare); } catch (_) { if (X.token() !== mine) return; S.cmpFailed = true; if (S.cmp) say(t('Karşılaştırma yenilenemedi. Son hâlini görüyorsun.', 'The comparison was not refreshed. You see the last version.', 'Der Vergleich wurde nicht aktualisiert. Du siehst den letzten Stand.'), 'bad'); }
    if (tab() === 'compare') redraw();
  }

  // ── Page ────────────────────────────────────────────────────────────────────────────────────────
  function inner() {
    const d = S.data;
    if (S.failed && !d) return tabs() + '<div class="oc-empty">' + ring(0, 6, 92, icon('community')) + '<h3>' + esc(t('Topluluğa şu anda ulaşılamıyor', 'The community cannot be reached right now', 'Die Community ist gerade nicht erreichbar')) + '</h3><p>' + esc(t('Paylaşımların kaybolmadı. Birazdan tekrar deneyebilirsin.', 'Your posts are not lost. Try again in a moment.', 'Deine Beiträge sind nicht verloren. Versuche es gleich noch einmal.')) + '</p>' + btn(esc(t('Tekrar dene', 'Try again', 'Erneut versuchen')), 'retry', 'id="exp2-c-retry"', 'exp2-btn-dark') + '</div>';
    const legacy = '<div class="oc-workshop"><section class="oc-intro"><h2>' + esc(t('Hazır düzenler, kurallar ve otomasyonlar', 'Ready layouts, rules and automations', 'Fertige Layouts, Regeln und Automationen')) + '</h2><p>' + esc(t('Bir üyenin düzenini al, OPS’a kendi kuralını öğret veya bir uyarı kur.', 'Take a member’s layout, teach OPS your own rule or set up an alert.', 'Übernimm ein Layout, bring OPS eine Regel bei oder richte eine Warnung ein.')) + '</p></section><div id="exp2-legacy-slot"></div></div>';
    if (!d) return tabs() + (tab() === 'templates' ? legacy : '<div class="oc-loading" role="status"><i></i><i></i><i></i><span class="oc-hide">' + esc(t('Topluluk yükleniyor', 'Loading the community', 'Community wird geladen')) + '</span></div>');
    return tabs() + (S.note ? '<div class="oc-note ' + S.note.kind + '" role="' + (S.note.kind === 'bad' ? 'alert' : 'status') + '">' + icon(S.note.icon || (S.note.kind === 'bad' ? 'flag' : 'check')) + '<span>' + esc(S.note.text) + '</span><button type="button" data-oc="note-close" aria-label="' + esc(t('Kapat', 'Close', 'Schließen')) + '">' + icon('close') + '</button></div>' : '') +
      ({ feed: feedTab, challenges: challengesTab, missions: missionsTab, compare: compareTab, templates: () => legacy, profile: profileTab }[tab()] || feedTab)();
  }

  function render(ctx) {
    X = ctx;
    if (!['feed', 'challenges', 'missions', 'compare', 'templates', 'profile'].includes(tab())) X.state.circleTab = 'feed';
    // First visit, or the language changed: the server writes the labels.
    if (((!S.data && !S.failed) || (S.data && S.lang !== X.lang())) && !S.loading && X.token()) setTimeout(load, 0);
    const unread = S.data ? S.data.unread : 0;
    return '<div class="oc" id="ops-circle">' + X.pageHead('community', 'finance', 'OPS Circle', t('İşletme sahiplerinin deneyimlerini, sorularını ve küçük kazanımlarını paylaştığı yer.', 'Where shop owners share experience, questions and small wins.', 'Wo Shop-Inhaber Erfahrungen, Fragen und kleine Erfolge teilen.'),
      (S.data && S.data.is_demo ? '<span class="exp2-pill sample">' + esc(t('Örnek topluluk', 'Sample community', 'Beispiel-Community')) + '</span>' : '') +
      '<button type="button" class="oc-bell" data-oc="notes" aria-label="' + esc(t('Circle bildirimleri', 'Circle notifications', 'Circle-Mitteilungen') + (unread ? ', ' + unread + ' ' + t('yeni', 'new', 'neu') : '')) + '">' + icon('bell') + (unread ? '<i>' + unread + '</i>' : '') + '</button>') +
      '<div id="oc-body">' + inner() + '</div></div>';
  }

  // On a phone the tabs scroll sideways; the open one must be in sight.
  function showTab(root) { const bar = root.querySelector('.oc-tabs'), on = bar.querySelector('.active'); if (on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }

  /* Redraw this screen only, keeping the cursor where it was. */
  // A press lasts until its click arrives, or shortly after the finger leaves when no click follows.
  let pressed = false, later = false;
  const release = () => { pressed = false; if (later) { later = false; setTimeout(redraw, 0); } };
  document.addEventListener('pointerdown', (e) => { pressed = Boolean(e.target.closest && e.target.closest('#ops-circle')); }, true);
  document.addEventListener('click', release, true);
  document.addEventListener('pointerup', () => { if (pressed) setTimeout(release, 400); }, true);
  document.addEventListener('pointercancel', release, true);

  function redraw() {
    const root = document.getElementById('ops-circle');
    if (!root || !X) return;
    if (pressed) { later = true; return; } // replacing a button in the middle of a press loses that press
    if (tab() === 'templates') return; // the workshop tools live in that slot and redraw themselves
    const act = document.activeElement, id = act && root.contains(act) ? act.id : '', pos = id && 'selectionStart' in act ? act.selectionStart : null;
    const key = act && root.contains(act) && !id && act.dataset.oc ? act.dataset : null;
    const same = key ? [...root.querySelectorAll('[data-oc="' + key.oc + '"]')].indexOf(act) : -1;
    const head = document.createElement('div');
    head.innerHTML = render(X);
    root.innerHTML = head.firstChild.innerHTML;
    showTab(root);
    const back = id ? document.getElementById(id) : same >= 0 ? root.querySelectorAll('[data-oc="' + key.oc + '"]')[same] : null;
    if (back) { back.focus({ preventScroll: true }); if (pos !== null) try { back.setSelectionRange(pos, pos); } catch (_) {} }
  }

  async function load() {
    if (!X || !X.token()) return;
    const mine = ++seq, lang = X.lang(), which = tab() === 'feed' || tab() === 'templates' ? S.mode : tab();
    S.loading = true;
    try {
      const d = await X.apiGet('/v2/circle?tab=' + which + '&sector=' + encodeURIComponent(tab() === 'feed' ? S.sector : '') + '&topic=' + encodeURIComponent(tab() === 'feed' ? S.topic : '') + '&lang=' + X.lang());
      if (mine !== seq) return;
      S.data = d; S.lang = lang; S.failed = false;
      if (S.note && S.note.outage) S.note = null;
    } catch (_) {
      if (mine !== seq) return;
      S.failed = true; // an outage must not look like an empty community
      if (S.data) S.note = { kind: 'bad', outage: true, text: t('Topluluğa şu anda ulaşılamıyor. Son yüklenen hâli görüyorsun.', 'The community cannot be reached. You see the last loaded version.', 'Die Community ist nicht erreichbar. Du siehst den letzten Stand.') };
    } finally { if (mine === seq) S.loading = false; }
    if (X.state.view === 'community') redraw();
    if (tab() === 'compare' && !S.cmp) loadCompare();
    if (tab() === 'challenges' && S.data && S.data.challenges.some((c) => c.my_entry && c.my_entry.start_value != null) && !S.now) loadWins();
  }

  async function loadWins() {
    try { const w = await X.apiGet('/v2/circle/wins'); S.wins = w.wins; S.now = w.challenge_now; } catch (_) { S.wins = S.wins || false; }
    redraw(); drawSheet();
  }

  const send = (method, path, body) => X.apiSend(method, path + (path.includes('?') ? '&' : '?') + 'lang=' + X.lang(), body);
  const say = (text, kind, ic) => { S.note = text ? { text, kind: kind || 'good', icon: ic } : null; };
  function swap(p) { // put the server's version of one post in place of ours
    if (S.data) S.data.posts = S.data.posts.map((x) => (x.id === p.id ? { ...p, why: x.why } : x));
    if (S.member) S.member.posts = S.member.posts.map((x) => (x.id === p.id ? p : x));
  }
  async function run(key, job) {
    if (S.busy[key]) return;
    S.busy[key] = true;
    try { await job(); } catch (e) { say(e && e.message && !/^HTTP|fetch/i.test(e.message) ? e.message : t('Kaydedilemedi. Bağlantını kontrol edip tekrar dene.', 'Not saved. Check your connection and try again.', 'Nicht gespeichert. Prüfe die Verbindung und versuche es erneut.'), 'bad'); }
    delete S.busy[key];
    redraw(); drawSheet();
    const bad = document.querySelector('.oc-note.bad');
    if (bad && !sheet().open) bad.scrollIntoView({ block: 'nearest' });
  }

  // ── The sheet: composing, a member's page, notifications ────────────────────────────────────────
  function sheet() {
    let el = document.getElementById('ops-circle-sheet');
    if (!el) {
      el = document.createElement('dialog');
      el.id = 'ops-circle-sheet';
      el.className = 'oc-sheet';
      el.addEventListener('close', () => { S.sheet = null; S.member = null; });
      el.addEventListener('click', (e) => { if (e.target === el) el.close(); });
      wire(el);
      document.body.appendChild(el);
    }
    return el;
  }
  function openSheet(name) { S.sheet = name; say(''); drawSheet(); const el = sheet(); if (!el.open) el.showModal(); }
  function close() { const el = document.getElementById('ops-circle-sheet'); if (el && el.open) el.close(); }

  const C = () => S.drafts.post || (S.drafts.post = { kind: 'lesson', title: '', body: '', tag: 'Genel', sector: '', slides: [], verified_key: '', metric_badge: '', figures: null, challenge_id: '' });
  function previewPost() {
    const c = C(), p = S.data.profile, w = (S.wins || []).find((x) => x.key === c.verified_key), sec = c.sector || p.sector;
    return { preview: true, id: 'preview', kind: c.kind, author_name: p.display_name, author_handle: p.handle, sector_label: (S.data.sectors.find((s) => s.name === sec) || {}).label || sec, tag: c.tag, tag_label: (S.data.topics.find((x) => x.name === c.tag) || {}).label || c.tag,
      title: c.title || t('Başlığın burada görünecek', 'Your title appears here', 'Dein Titel erscheint hier'), body: c.body, slides: c.slides.filter((s) => s.title || s.text), verified: c.kind === 'win' && w ? w : null, metric_badge: figuresOn() ? c.metric_badge : '', comments: [], created_at: new Date().toISOString(), accepted_comment_id: '' };
  }
  const figuresOn = () => (C().figures === null ? !S.data.profile.hide_financials : C().figures);

  function composeSheet() {
    const c = C(), d = S.data, kinds = [['lesson', 'note', t('Deneyim', 'Experience', 'Erfahrung')], ['win', 'trophy', t('Başarı', 'Win', 'Erfolg')], ['question', 'ask', t('Soru', 'Question', 'Frage')]];
    const ch = d.challenges.find((x) => x.id === c.challenge_id);
    const wins = S.wins || [];
    return '<form data-oc-form="post" class="oc-compose"><div class="oc-compose-write"><header><h2>' + esc(t('Yeni paylaşım', 'New post', 'Neuer Beitrag')) + '</h2><button type="button" class="oc-x" data-oc="sheet-close" aria-label="' + esc(t('Kapat', 'Close', 'Schließen')) + '">' + icon('close') + '</button></header>' +
      '<div class="oc-kinds" role="group" aria-label="' + esc(t('Paylaşım türü', 'Type of post', 'Art des Beitrags')) + '">' + kinds.map((k) => '<button type="button" class="' + (c.kind === k[0] ? 'active' : '') + '" data-oc="kind" data-kind="' + k[0] + '" aria-pressed="' + (c.kind === k[0]) + '">' + icon(k[1]) + esc(k[2]) + '</button>').join('') + '</div>' +
      (S.note && S.note.kind === 'bad' ? '<p class="oc-note bad" role="alert">' + icon('flag') + '<span>' + esc(S.note.text) + '</span></p>' : '') +
      (ch ? '<p class="oc-linked">' + icon(ch.icon) + esc(ch.title) + '</p>' : '') +
      (c.kind === 'win' ? '<fieldset class="oc-wins"><legend>' + esc(t('OPS’un doğruladığı sonuçlar', 'Results verified by OPS', 'Von OPS bestätigte Ergebnisse')) + '</legend>' + (S.wins === null ? '<p>' + esc(t('Kayıtların okunuyor', 'Reading your records', 'Deine Daten werden gelesen')) + '</p>' : S.wins === false ? '<p>' + esc(t('Kayıtlarına şu anda ulaşılamıyor. Sonucu kendi sözlerinle anlatabilirsin.', 'Your records cannot be read right now. You can describe the result in your own words.', 'Deine Daten sind gerade nicht erreichbar. Beschreibe das Ergebnis selbst.')) + '</p>' : wins.length ? wins.map((w) => '<button type="button" class="' + (c.verified_key === w.key ? 'active' : '') + '" data-oc="win" data-key="' + w.key + '" aria-pressed="' + (c.verified_key === w.key) + '"><b>' + esc(winText(w)) + '</b><span>' + esc(winName(w)) + '</span>' + (w.financial ? '<small>' + esc(t('Rakam izni ister', 'Needs figures allowed', 'Zahlenfreigabe nötig')) + '</small>' : '') + '</button>').join('') : '<p>' + esc(t('Son 30 günde kayıtlarından doğrulanabilen bir artış yok. Yine de deneyimini paylaşabilirsin.', 'Your records show no verifiable increase in the last 30 days. You can still share your experience.', 'In den letzten 30 Tagen gibt es keinen belegbaren Anstieg. Du kannst trotzdem berichten.')) + '</p>') + '</fieldset>' : '') +
      field('exp2-c-title', c.kind === 'question' ? t('Sorun', 'Your question', 'Deine Frage') : t('Başlık', 'Title', 'Titel'), '<input id="exp2-c-title" class="exp2-input" maxlength="140" data-post-draft="title" value="' + esc(c.title) + '" placeholder="' + esc(c.kind === 'question' ? t('İade nedenini nasıl soruyorsunuz?', 'How do you ask for the return reason?', 'Wie fragt ihr nach dem Retourengrund?') : t('Kargoyu nasıl hafiflettik', 'How we made shipping lighter', 'Wie wir den Versand entlastet haben')) + '">') +
      field('exp2-c-body', t('Anlat', 'Tell us', 'Erzähle'), '<textarea id="exp2-c-body" class="exp2-input" rows="4" maxlength="1500" data-post-draft="body" placeholder="' + esc(c.kind === 'question' ? t('Ne denedin, nerede takıldın?', 'What did you try and where are you stuck?', 'Was hast du versucht, wo hängst du?') : t('Ne yaptın, ne değişti, tekrar yapar mısın?', 'What did you do, what changed, would you do it again?', 'Was hast du getan, was hat sich geändert, würdest du es wieder tun?')) + '">' + esc(c.body) + '</textarea>') +
      (c.kind === 'question' ? '' : '<div class="oc-slide-edit">' + c.slides.map((s, i) => '<fieldset><legend>' + esc(t('Kart', 'Card', 'Karte')) + ' ' + (i + 1) + '</legend><input class="exp2-input" id="oc-s-t-' + i + '" maxlength="60" data-slide="' + i + '" data-part="title" value="' + esc(s.title) + '" aria-label="' + esc(t('Kart başlığı', 'Card title', 'Kartentitel')) + '" placeholder="' + esc([t('Önce', 'First', 'Zuerst'), t('Sonra', 'Then', 'Dann'), t('Sonuç', 'Result', 'Ergebnis')][i] || t('Başlık', 'Title', 'Titel')) + '"><textarea class="exp2-input" id="oc-s-x-' + i + '" rows="2" maxlength="220" data-slide="' + i + '" data-part="text" placeholder="' + esc(t('Bir iki cümle', 'One or two sentences', 'Ein bis zwei Sätze')) + '" aria-label="' + esc(t('Kart metni', 'Card text', 'Kartentext')) + '">' + esc(s.text) + '</textarea><button type="button" data-oc="slide-remove" data-i="' + i + '" aria-label="' + esc(t('Kartı kaldır', 'Remove card', 'Karte entfernen')) + '">' + icon('close') + '</button></fieldset>').join('') +
        (c.slides.length < 6 ? '<button type="button" class="oc-add" data-oc="slide-add">' + icon('plus') + esc(c.slides.length ? t('Kart ekle', 'Add a card', 'Karte hinzufügen') : t('Adım adım görsel karta dönüştür', 'Turn it into step-by-step cards', 'In Schritt-für-Schritt-Karten verwandeln')) + '</button>' : '') + '</div>') +
      '<div class="oc-two">' + field('exp2-c-tag', t('Konu', 'Topic', 'Thema'), '<select id="exp2-c-tag" class="exp2-select" data-post-draft="tag">' + options(d.topics.map((x) => [x.name, x.label]), c.tag) + '</select>') + field('exp2-c-sector', t('Topluluk', 'Community', 'Community'), '<select id="exp2-c-sector" class="exp2-select" data-post-draft="sector">' + options(d.sectors.map((x) => [x.name, x.label]), c.sector || d.profile.sector) + '</select>') + '</div>' +
      toggle('oc-c-fin', figuresOn(), t('Bu paylaşımda rakam olabilir', 'This post may contain figures', 'Dieser Beitrag darf Zahlen enthalten'), t('Kapalıyken para tutarı paylaşılamaz.', 'While off, amounts of money cannot be shared.', 'Solange aus, sind keine Geldbeträge möglich.')) +
      (c.kind === 'win' && figuresOn() && !c.verified_key ? field('exp2-c-metric', t('Kendi beyanın (isteğe bağlı)', 'Your own statement (optional)', 'Eigene Angabe (optional)'), '<input id="exp2-c-metric" class="exp2-input" maxlength="64" data-post-draft="metric_badge" value="' + esc(c.metric_badge) + '" placeholder="' + esc(t('İade oranı 2 puan düştü', 'Return rate down 2 points', 'Retourenquote 2 Punkte niedriger')) + '">', t('"Üyenin kendi beyanı" notuyla görünür.', 'Shown with the note "the member\'s own statement".', 'Erscheint mit dem Hinweis "eigene Angabe".')) : '') +
      '<footer><button type="submit" class="exp2-btn exp2-btn-primary" id="exp2-c-publish-btn"' + (S.busy.post ? ' disabled' : '') + '>' + esc(t('Paylaş', 'Share', 'Teilen')) + '</button></footer></div><div class="oc-compose-see" aria-hidden="true"><p>' + esc(t('Topluluk böyle görecek', 'How the community will see it', 'So sieht es die Community')) + '</p><div id="oc-preview">' + post(previewPost()) + '</div></div></form>';
  }

  function memberSheet() {
    const m = S.member;
    if (!m) return '<div class="oc-loading"><i></i><i></i></div>';
    return '<div class="oc-member"><header>' + avatar(m.name, m.handle, 'xl') + '<div><h2>' + esc(m.name) + '</h2><p>' + esc(m.handle) + ' · ' + esc(m.sector_label) + '</p></div><button type="button" class="oc-x" data-oc="sheet-close" aria-label="' + esc(t('Kapat', 'Close', 'Schließen')) + '">' + icon('close') + '</button></header>' + (m.bio ? '<p class="oc-me-bio">' + esc(m.bio) + '</p>' : '') +
      '<div class="oc-member-row"><span><b>' + m.posts.length + '</b> ' + esc(t('paylaşım', 'posts', 'Beiträge')) + '</span><span><b>' + m.followers + '</b> ' + esc(t('takipçi', 'followers', 'Follower')) + '</span>' + (m.is_me ? '' : btn(esc(m.following ? t('Takiptesin', 'Following', 'Du folgst') : t('Takip et', 'Follow', 'Folgen')), 'follow', 'data-circle-follow="' + esc(m.handle) + '" aria-pressed="' + m.following + '"', m.following ? 'exp2-btn-sm' : 'exp2-btn-primary exp2-btn-sm')) + '</div>' +
      (m.achievements.length ? '<ul class="oc-mini">' + m.achievements.map((a) => '<li>' + ring(1, 1, 44, icon(a.icon)) + '<span>' + esc(a.title) + '</span></li>').join('') + '</ul>' : '') + '<div class="oc-posts">' + (m.posts.map(post).join('') || '<p class="od-empty">' + esc(t('Henüz paylaşımı yok.', 'No posts yet.', 'Noch keine Beiträge.')) + '</p>') + '</div></div>';
  }

  function notesSheet() {
    const IC = { like: 'heart', comment: 'comment', answer: 'comment', reply: 'comment', helpful: 'heart', accepted: 'check', follow: 'customer', reward: 'gift', hidden: 'shield', removed: 'shield', restored: 'shield' };
    return '<div class="oc-notes"><header><h2>' + esc(t('Bildirimler', 'Notifications', 'Mitteilungen')) + '</h2><button type="button" class="oc-x" data-oc="sheet-close" aria-label="' + esc(t('Kapat', 'Close', 'Schließen')) + '">' + icon('close') + '</button></header>' + (S.data && S.data.notifications.length ? '<ul>' + S.data.notifications.map((n) => { const inner = '<span class="od-badge">' + icon(IC[n.kind] || 'gift') + '</span><span>' + esc(n.text) + '<small>' + esc(ago(n.at)) + '</small></span>'; return '<li class="' + (n.read ? '' : 'new') + '">' + (/^(cp-|demo-post)/.test(n.target_id) ? '<button type="button" data-oc="open-post" data-id="' + esc(n.target_id) + '">' + inner + '</button>' : n.target_id[0] === '@' ? '<button type="button" data-oc="member" data-handle="' + esc(n.target_id) + '">' + inner + '</button>' : '<div>' + inner + '</div>') + '</li>'; }).join('') + '</ul>' : '<p class="od-empty">' + esc(t('Yeni bir şey yok. Biri sana yanıt verdiğinde burada görürsün.', 'Nothing new. You will see it here when someone answers you.', 'Nichts Neues. Antworten erscheinen hier.')) + '</p>') + '</div>';
  }

  function postSheet() {
    return '<div class="oc-member oc-one"><header><h2>' + esc(t('Paylaşım', 'Post', 'Beitrag')) + '</h2><button type="button" class="oc-x" data-oc="sheet-close" aria-label="' + esc(t('Kapat', 'Close', 'Schließen')) + '">' + icon('close') + '</button></header>' + (S.member ? post(S.member.posts[0]) : '<div class="oc-loading"><i></i></div>') + '</div>';
  }

  function drawSheet() {
    if (!S.sheet || !S.data) return;
    const el = sheet(), act = document.activeElement, id = act && el.contains(act) ? act.id : '', pos = id && 'selectionStart' in act ? act.selectionStart : null, top = (el.querySelector('.oc-compose-write') || el).scrollTop;
    el.classList.toggle('wide', S.sheet === 'compose');
    el.innerHTML = { compose: composeSheet, member: memberSheet, notes: notesSheet, post: postSheet }[S.sheet]();
    el.setAttribute('aria-label', (el.querySelector('h2') || {}).textContent || 'OPS Circle');
    (el.querySelector('.oc-compose-write') || el).scrollTop = top;
    const back = id && document.getElementById(id);
    if (back) { back.focus({ preventScroll: true }); if (pos !== null) try { back.setSelectionRange(pos, pos); } catch (_) {} }
  }

  function go(name) {
    X.state.circleTab = name;
    say('');
    close();
    X.renderMain();
    if (name === 'templates') document.dispatchEvent(new CustomEvent('ops-community-open', { detail: { subTab: 'templates' } }));
    load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function compose(kind, challengeId) {
    if (!S.data) return;
    const c = C();
    c.kind = kind || c.kind;
    if (challengeId) {
      const e = S.data.challenges.find((x) => x.id === challengeId).my_entry;
      c.challenge_id = challengeId;
      if (!c.title && !c.body) { c.slides = [{ title: t('Denedik', 'We tried', 'Ausprobiert'), text: e.plan.slice(0, 220) }, { title: t('Sonuç', 'Result', 'Ergebnis'), text: e.result.slice(0, 220) }]; }
    }
    openSheet('compose');
    const f = document.getElementById('exp2-c-title');
    if (f) f.focus();
    if (S.wins === null) loadWins();
  }
  async function openMember(handle) { S.member = null; openSheet('member'); try { S.member = (await X.apiGet('/v2/circle/members/' + encodeURIComponent(handle) + '?lang=' + X.lang())).member; } catch (_) { close(); say(t('Bu profil artık görüntülenemiyor.', 'This profile is no longer available.', 'Dieses Profil ist nicht mehr verfügbar.'), 'bad'); redraw(); } drawSheet(); }
  async function openPost(id) { S.member = null; S.open['c:' + id] = true; openSheet('post'); try { S.member = { posts: [(await X.apiGet('/v2/circle/posts/' + encodeURIComponent(id) + '?lang=' + X.lang())).post] }; } catch (_) { close(); say(t('Bu paylaşım artık yok.', 'This post no longer exists.', 'Dieser Beitrag existiert nicht mehr.'), 'bad'); redraw(); } drawSheet(); }

  const find = (id) => (S.data ? S.data.posts : []).concat(S.member ? S.member.posts : []).find((p) => p.id === id);
  const confirmFirst = (key) => { if (S.confirm === key) { S.confirm = ''; return true; } S.confirm = key; redraw(); drawSheet(); return false; };
  const quote = (n) => '+' + n + ' ' + t('analiz hakkı hesabına eklendi.', 'analyses added to your account.', 'Analysen gutgeschrieben.');

  const ACT = {
    tab: (e) => go(e.circleTab),
    retry: () => { S.failed = false; redraw(); load(); },
    'note-close': () => { say(''); redraw(); },
    mode: (e) => { S.mode = e.mode; redraw(); load(); },
    sector: (e) => { S.sector = e.name === S.sector ? '' : e.name; if (S.mode !== 'saved' && S.mode !== 'following') S.mode = S.sector ? 'explore' : 'feed'; redraw(); load(); },
    'join-sector': (e) => run('sector', async () => { await send('POST', '/v2/circle/profile', { toggle_sector: e.name }); await load(); }),
    more: () => run('more', async () => { const d = await X.apiGet('/v2/circle?tab=' + (tab() === 'feed' ? S.mode : tab()) + '&sector=' + encodeURIComponent(S.sector) + '&topic=' + encodeURIComponent(S.topic) + '&before=' + encodeURIComponent(S.data.next_before) + '&lang=' + X.lang()); const have = new Set(S.data.posts.map((p) => p.id)); S.data.posts = S.data.posts.concat(d.posts.filter((p) => !have.has(p.id))); S.data.next_before = d.next_before; }),
    slide: (e) => { S.slide[e.id] = Math.max(0, Number(e.to)); redraw(); drawSheet(); },
    like: (e) => react(e.post, 'like'),
    save: (e) => react(e.post, 'save'),
    follow: (e) => run('follow', async () => { const h = e.circleFollow; await send('POST', '/v2/circle/profile', { toggle_follow: h }); const l = S.data.profile.following_handles; S.data.profile.following_handles = l.includes(h) ? l.filter((x) => x !== h) : l.concat(h); if (S.member && S.member.handle === h) { S.member.following = !S.member.following; S.member.followers += S.member.following ? 1 : -1; } if (S.mode === 'explore' && S.data.people) S.data.people = S.data.people.filter((p) => p.handle !== h); if (S.mode === 'following') await load(); }),
    'comment-focus': (e) => { S.open['c:' + e.post] = true; redraw(); drawSheet(); const f = [...document.querySelectorAll('#' + CSS.escape('oc-say-' + e.post))].pop(); if (f) f.focus(); },
    comments: (e) => { S.open['c:' + e.id] = true; redraw(); drawSheet(); },
    reply: (e) => { S.open['r:' + e.post] = e.id; S.open['c:' + e.post] = true; redraw(); drawSheet(); const f = [...document.querySelectorAll('#' + CSS.escape('oc-say-' + e.post))].pop(); if (f) f.focus(); },
    'reply-cancel': (e) => { delete S.open['r:' + e.post]; redraw(); drawSheet(); },
    helpful: (e, el) => run('h' + e.id, async () => swap((await send('POST', '/v2/circle/comments/' + encodeURIComponent(e.id) + '/helpful', { on: el.getAttribute('aria-pressed') !== 'true' })).post)),
    accept: (e) => run('a' + e.post, async () => { const r = await send('POST', '/v2/circle/posts/' + encodeURIComponent(e.post) + '/accept', { comment_id: e.id }); swap(r.post); say(r.reward ? t('Çözüm seçildi. Yanıtı veren üye {n} analiz hakkı kazandı.', 'Solution picked. The member earned {n} analyses.', 'Lösung gewählt. Das Mitglied erhält {n} Analysen.').replace('{n}', r.reward) : t('Çözüm seçildi.', 'Solution picked.', 'Lösung gewählt.')); }),
    'comment-delete': (e) => { if (confirmFirst(e.id)) run('d' + e.id, async () => swap((await send('DELETE', '/v2/circle/comments/' + encodeURIComponent(e.id))).post)); },
    'comment-report': (e) => run('r' + e.id, async () => { await send('POST', '/v2/circle/comments/' + encodeURIComponent(e.id) + '/report', {}); say(t('Bildirimin OPS ekibine iletildi.', 'Your report was sent to the OPS team.', 'Deine Meldung ging an das OPS-Team.')); }),
    report: (e) => run('r' + e.circleReport, async () => { S.kept = {}; await send('POST', '/v2/circle/posts/' + encodeURIComponent(e.circleReport) + '/report', {}); say(t('Bildirimin OPS ekibine iletildi.', 'Your report was sent to the OPS team.', 'Deine Meldung ging an das OPS-Team.')); }),
    block: (e) => run('block', async () => { S.kept = {}; await send('POST', '/cobuild/block', { author_handle: e.circleBlock, block: true }); close(); await load(); say(t('Bu üyeyi artık görmeyeceksin. Profilinden geri alabilirsin.', 'You will no longer see this member. You can undo this in your profile.', 'Du siehst dieses Mitglied nicht mehr. Rückgängig im Profil.')); }),
    unblock: (e) => run('block', async () => { await send('POST', '/cobuild/block', { author_handle: e.circleUnblock, block: false }); await load(); }),
    delete: (e) => { const id = e.circleDelete; if (confirmFirst(id)) run('d' + id, async () => { await send('DELETE', '/v2/circle/posts/' + encodeURIComponent(id)); if (S.sheet === 'post') close(); await load(); say(t('Paylaşımın silindi.', 'Your post was deleted.', 'Dein Beitrag wurde gelöscht.')); }); },
    try: (e) => run('t' + e.post, async () => { const p = find(e.post); if (S.open['t:' + e.post] || !p) return; const day = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10); await send('POST', '/v2/coo/journal', { title: (t('Denenecek: ', 'To try: ', 'Ausprobieren: ') + p.title).slice(0, 120), body: p.body.slice(0, 600), category: 'idea', target_date: day, client_request_id: 'circle-' + p.id }); S.open['t:' + e.post] = true; say(t('Bir hafta sonrası için İşletme Günlüğü’ne eklendi.', 'Added to your Business Journal for a week from now.', 'Für in einer Woche ins Journal eingetragen.'), 'good', 'journal'); }),
    member: (e) => { if (e.handle) openMember(e.handle); },
    'open-post': (e) => openPost(e.id),
    notes: () => { if (!S.data) return; openSheet('notes'); if (S.data.unread) send('POST', '/v2/circle/notifications/read').then(() => { S.data.unread = 0; redraw(); S.data.notifications.forEach((n) => { n.read = true; }); }, () => {}); },
    'sheet-close': close,
    compose: (e) => compose(e.kind, e.challengeId),
    kind: (e) => { C().kind = e.kind; drawSheet(); if (e.kind === 'win' && S.wins === null) loadWins(); },
    win: (e) => { const c = C(), w = S.wins.find((x) => x.key === e.key); c.verified_key = c.verified_key === e.key ? '' : e.key; if (c.verified_key) { c.tag = w.topic; if (w.financial) c.figures = true; } drawSheet(); },
    'slide-add': () => { C().slides.push({ title: '', text: '' }); drawSheet(); const f = document.getElementById('oc-s-t-' + (C().slides.length - 1)); if (f) f.focus(); },
    'slide-remove': (e) => { C().slides.splice(Number(e.i), 1); drawSheet(); },
    challenge: (e) => run('ch', async () => { await send('POST', '/v2/circle/profile', { toggle_challenge_id: e.circleJoinCh }); S.now = null; await load(); }),
    mission: (e) => { S.mission = S.mission === e.id ? '' : e.id; redraw(); const m = S.data.missions.find((x) => x.id === e.id); if (S.mission && m.status === 'open') { m.status = 'taken'; send('POST', '/cobuild/missions/claim', { task_id: e.id }).catch(() => {}); } },
    review: (e) => run('rev', async () => { const r = await send('POST', '/cobuild/peer-review', { submission_id: Number(e.id), decision: e.decision }); await load(); say(r.reviewer_bonus ? quote(r.reviewer_bonus) : r.counted ? t('Değerlendirmen kaydedildi. Bugünkü değerlendirme hakkın doldu.', 'Review saved. You reached today’s limit for paid reviews.', 'Prüfung gespeichert. Das Tageslimit ist erreicht.') : t('Değerlendirmen kaydedildi ama karara sayılmadı: karşılıklı onay veya çok yeni hesap.', 'Review saved but not counted: mutual approval or a very new account.', 'Prüfung gespeichert, aber nicht gezählt: gegenseitig oder sehr neues Konto.'), 'good', 'gift'); }),
    ratio: (e) => { const cur = document.querySelector('.oc-ratio.open'); S.ratio = cur && cur.dataset.ratio === e.key ? '' : e.key; redraw(); },
    'ratio-go': (e) => window.OPS_EXP2.navigate('insights', { insightDomain: e.to }),
    'ratio-talk': (e) => { S.topic = e.topic; S.sector = ''; S.mode = 'explore'; go('feed'); },
    connect: () => window.OPS_EXP2.navigate('settings', { settingTab: 'connections' }),
    'compare-retry': () => { S.cmpFailed = false; redraw(); loadCompare(); },
    'join-open': () => { S.open.join = !S.open.join; S.confirm = ''; redraw(); const f = document.querySelector('.oc-pact'); if (f) f.scrollIntoView({ block: 'nearest' }); },
    withdraw: () => { if (confirmFirst('withdraw')) run('withdraw', async () => { await send('POST', '/cobuild/benchmark/withdraw', {}); await loadCompare(); say(t('Katılımın bitti ve paylaştığın oranlar silindi.', 'You no longer take part and your figures were deleted.', 'Deine Teilnahme ist beendet, die Werte sind gelöscht.')); }); },
    edit: () => { S.open.edit = !S.open.edit; redraw(); },
    leave: () => { if (confirmFirst('leave')) run('leave', async () => { await send('DELETE', '/v2/circle/me'); const keep = X; S = fresh(); X = keep; X.state.circleTab = 'feed'; await load(); X.renderMain(); say(t('Circle’daki her şeyin silindi.', 'Everything you had in Circle was deleted.', 'Alles aus Circle wurde gelöscht.')); }); },
    next: () => { const n = S.data.next_step; if (n.target === 'compose') compose('lesson'); else if (n.target === 'post') openPost(n.id); else { if (n.key === 'mission') S.mission = n.id; if (n.key === 'profile') S.open.edit = true; go(n.target); } },
  };

  function react(id, kind) {
    const p = find(id);
    if (!p) return;
    const flag = kind === 'like' ? 'liked_by_me' : 'saved_by_me', on = !p[flag], ours = { ...p, [flag]: on, likes_count: p.likes_count + (kind === 'like' ? (on ? 1 : -1) : 0) };
    swap(ours); redraw(); drawSheet(); // shown at once; the server's answer or the old state follows
    run(kind + id, async () => { try { swap((await send('POST', '/v2/circle/posts/' + encodeURIComponent(id) + '/react', { action: kind, on })).post); } catch (err) { swap(p); throw err; } });
  }

  const SUBMIT = {
    comment: (f) => { const id = f.post, key = 'oc-say-' + id, text = draft(key).trim(); if (text) run('say' + id, async () => { swap((await send('POST', '/v2/circle/posts/' + encodeURIComponent(id) + '/comment', { body: text, parent_id: S.open['r:' + id] || '' })).post); S.drafts[key] = ''; delete S.open['r:' + id]; S.open['c:' + id] = true; say(''); }); },
    step: (f) => { const key = 'oc-step-' + f.step + '-' + f.id; run('step', async () => { await send('POST', '/v2/circle/challenges/' + f.id + '/step', { step: f.step, text: draft(key) }); S.drafts[key] = ''; await load(); }); },
    mission: (f) => { const key = 'oc-answer-' + f.id; run('m' + f.id, async () => { const r = await send('POST', '/feedback', { kind: 'task', task_id: f.id, message: draft(key), category: 'mission' }); S.drafts[key] = ''; await load(); say(r.bonus_awarded ? t('Teşekkürler. ', 'Thank you. ', 'Danke. ') + quote(r.bonus_awarded) : r.reward_status === 'queued' ? t('Teşekkürler. Bugünkü sınırın dolduğu için hakkın sıraya alındı.', 'Thank you. You reached today’s limit, so the credits are queued.', 'Danke. Das Tageslimit ist erreicht, das Guthaben ist vorgemerkt.') : t('Yanıtın kaydedildi.', 'Your answer was saved.', 'Deine Antwort wurde gespeichert.'), 'good', 'gift'); }); },
    'join-compare': () => run('join', async () => {
      const v = (k) => Number(document.getElementById('oc-j-' + k).value), body = { consent_accepted: document.getElementById('oc-j-ok').checked, industry: S.cmp.industry, revenue_band: document.getElementById('oc-j-band').value };
      S.cmp.cards.forEach((c) => { body[c.key] = v(c.key); });
      const r = await send('POST', '/cobuild/benchmark/consent', body);
      S.open.join = S.open.consent = false;
      Object.keys(S.drafts).filter((k) => k.startsWith('oc-j-')).forEach((k) => delete S.drafts[k]);
      await Promise.all([loadCompare(), r.bonus_awarded ? load() : null]);
      say(t('Karşılaştırmaya katıldın. ', 'You joined the comparison. ', 'Du nimmst am Vergleich teil. ') + (r.bonus_awarded ? quote(r.bonus_awarded) : ''));
    }),
    appeal: (f) => { const key = 'oc-appeal-' + f.id; run('ap', async () => { await send('POST', '/cobuild/missions/appeal', { task_id: f.id, reason: draft(key) }); S.drafts[key] = ''; await load(); }); },
    profile: () => run('profile', async () => { const p = S.data.profile, v = (k, d) => (S.drafts[k] === undefined ? d : S.drafts[k]); await send('POST', '/v2/circle/profile', { display_name: v('p-name', p.display_name), sector: v('p-sector', p.sector), bio: v('p-bio', p.bio) }); ['p-name', 'p-sector', 'p-bio'].forEach((k) => delete S.drafts[k]); S.open.edit = false; await load(); say(t('Profilin kaydedildi.', 'Profile saved.', 'Profil gespeichert.')); }),
    post: () => run('post', async () => {
      const c = C();
      say('');
      await send('POST', '/v2/circle/posts', { kind: c.kind, title: c.title, body: c.body, tag: c.tag, sector: c.sector || S.data.profile.sector, slides: c.kind === 'question' ? [] : c.slides, verified_key: c.kind === 'win' ? c.verified_key : '', metric_badge: c.kind === 'win' && !c.verified_key ? c.metric_badge : '', hide_financials: !figuresOn(), challenge_id: c.challenge_id });
      delete S.drafts.post;
      close();
      if (tab() === 'feed') { S.mode = 'feed'; S.sector = ''; S.topic = ''; }
      await load();
      say(t('Paylaşıldı.', 'Shared.', 'Geteilt.'));
    }),
  };
  const SWITCH = { 'oc-t-fin': ['hide_financials', true], 'oc-t-find': ['discoverable'], 'oc-t-ach': ['show_achievements'] };

  function wire(root) {
    // An open menu stays open when a refresh redraws the page around it.
    root.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.keep; if (k && e.target.isConnected) S.kept[k] = e.target.open; }, true);
    root.addEventListener('click', (e) => { const el = e.target.closest('[data-oc]'); if (el && root.contains(el) && ACT[el.dataset.oc]) ACT[el.dataset.oc](el.dataset, el); });
    root.addEventListener('submit', (e) => { const f = e.target.closest('[data-oc-form]'); if (f) { e.preventDefault(); SUBMIT[f.dataset.ocForm](f.dataset); } });
    root.addEventListener('input', (e) => {
      const el = e.target, d = el.dataset;
      if (d.draft) S.drafts[d.draft] = el.value;
      if (d.postDraft) C()[d.postDraft] = el.value;
      if (d.slide) C().slides[Number(d.slide)][d.part] = el.value;
      if (d.postDraft || d.slide) { const box = document.getElementById('oc-preview'); if (box) box.innerHTML = post(previewPost()); }
      if (d.ocChecks) { const list = document.getElementById('oc-checks-' + d.ocChecks); list.innerHTML = checkList(el.value); el.form.querySelector('[type=submit]').disabled = !checks(el.value).every((c) => c[0]); }
    });
    root.addEventListener('change', (e) => {
      const el = e.target;
      if (el.dataset.ocChange === 'topic') { S.topic = el.value; if (S.topic && S.mode === 'feed') S.mode = 'explore'; redraw(); load(); }
      if (el.dataset.ocChange === 'industry') { S.industry = el.value; loadCompare(); }
      if (el.id === 'oc-j-ok') S.open.consent = el.checked;
      if (el.id === 'oc-c-fin') { C().figures = el.checked; const w = (S.wins || []).find((x) => x.key === C().verified_key); if (!el.checked && w && w.financial) C().verified_key = ''; drawSheet(); }
      const sw = SWITCH[el.id];
      if (sw) run('sw', async () => { await send('POST', '/v2/circle/profile', { [sw[0]]: sw[1] ? !el.checked : el.checked }); await load(); });
    });
    root.addEventListener('keydown', (e) => { // arrow keys turn the story cards
      const box = e.target.closest('[data-oc-swipe]');
      if (box && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) turn(box.dataset.ocSwipe, e.key === 'ArrowRight' ? 1 : -1);
    });
    let x0 = null, y0 = 0;
    root.addEventListener('touchstart', (e) => { const box = e.target.closest('[data-oc-swipe]'); x0 = box ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
    root.addEventListener('touchend', doubleTap, { passive: true });
    root.addEventListener('touchend', (e) => { const box = x0 !== null && e.target.closest('[data-oc-swipe]'); if (!box) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(box.dataset.ocSwipe, dx < 0 ? 1 : -1); }, { passive: true });
  }
  /* Two quick taps on a post like it, as people expect on a phone. It never takes a like away. */
  let tap = { at: 0 };
  function doubleTap(e) {
    const card = e.target.closest('[data-circle-post]'), p = e.changedTouches[0];
    if (!card || e.target.closest('button, a, input, textarea, summary, form, .oc-comments')) { tap = { at: 0 }; return; }
    const twice = e.timeStamp - tap.at < 320 && tap.id === card.dataset.circlePost && Math.hypot(p.clientX - tap.x, p.clientY - tap.y) < 28;
    if (!twice) { tap = { at: e.timeStamp, id: card.dataset.circlePost, x: p.clientX, y: p.clientY }; return; }
    tap = { at: 0 };
    const own = find(card.dataset.circlePost);
    if (own && !own.liked_by_me) react(own.id, 'like');
    const heart = document.createElement('span');
    heart.className = 'oc-burst'; heart.setAttribute('aria-hidden', 'true'); heart.innerHTML = icon('heart');
    heart.style.left = p.clientX + 'px'; heart.style.top = p.clientY + 'px';
    (card.closest('dialog') || document.body).appendChild(heart);
    setTimeout(() => heart.remove(), 700);
  }
  function turn(id, by) { const p = find(id); if (!p) return; const to = (S.slide[id] || 0) + by; if (to >= 0 && to < p.slides.length) ACT.slide({ id, to }); }

  // Outside clicks close an open menu. A button that has just been redrawn is no longer in the page and is not an outside click.
  document.addEventListener('click', (e) => { if (!e.target.isConnected) return; document.querySelectorAll('.oc-menu[open]').forEach((m) => { if (!m.contains(e.target)) { m.open = false; S.confirm = ''; } }); });

  window.OPS_CIRCLE = {
    render,
    bind: () => { const root = document.getElementById('ops-circle'); if (root) { wire(root); showTab(root); } },
    load: () => { if (X) return load(); },
    close,
    reset: () => { seq++; close(); S = fresh(); },
  };
})();
