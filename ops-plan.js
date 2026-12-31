// "Sen karar ver, OPS hesaplasın": the owner changes a product's numbers, the server works out the month. Nothing is applied to the store.
// While one store is chosen, parts that hold costs of the whole business say so.
window.opsAllStoresNote = (t) => (window.opsShopFilter && window.opsShopFilter() ? ' · ' + t('Tüm mağazalar', 'All stores', 'Alle Shops') : '');

(function () {
  'use strict';
  const fresh = () => ({ sku: '', plan: {}, res: null, busy: false, failed: '', saved: null, savedFailed: false, id: '', name: '', confirm: '', note: '', bad: false });
  let S = fresh(), X = null, seq = 0, timer = 0;
  const t = (a, b, c) => X.t3(a, b, c), esc = (s) => X.esc(s);
  const locale = () => ({ tr: 'tr-TR', de: 'de-DE' }[X.lang()] || 'en-US');
  const num = (n) => (n === null || n === undefined ? t('Bilinmiyor', 'Unknown', 'Unbekannt') : Number(n).toLocaleString(locale(), { maximumFractionDigits: 1 }));
  // The owner types in the store's currency, so the answer stays in it too.
  const money = (n) => {
    if (n === null || n === undefined) return t('Bilinmiyor', 'Unknown', 'Unbekannt');
    try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: cur(), currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: Math.abs(n) >= 1000 || Number.isInteger(n) ? 0 : 2 }).format(n); } catch (_) { return num(n) + ' ' + cur(); }
  };
  const live = () => X.live() || {};
  const cur = () => (S.res && S.res.currency) || live().currency || '';
  const skus = () => (Array.isArray(live().skus) ? live().skus : []).filter((s) => s && s.sku_key);
  const FIELDS = () => [
    ['price', t('Satış fiyatı', 'Selling price', 'Verkaufspreis'), cur()],
    ['unit_cost', t('Ürün maliyeti', 'Cost per unit', 'Stückkosten'), cur()],
    ['units_month', t('Ayda kaç satış bekliyorsun?', 'Sales you expect a month', 'Erwartete Verkäufe im Monat'), ''],
    ['ads_month', t('Ek aylık reklam', 'Extra ads a month', 'Zusätzliche Werbung im Monat'), cur()],
  ];
  const SUPPLY = () => [
    ['lead_days', t('Tedarik süresi (gün)', 'Delivery time (days)', 'Lieferzeit (Tage)')],
    ['on_order', t('Yolda olan adet', 'Already on the way', 'Bereits unterwegs')],
    ['min_order', t('En az sipariş adedi', 'Smallest order', 'Mindestbestellung')],
    ['pack_size', t('Koli içi adet', 'Units per box', 'Stück pro Karton')],
  ];
  const LIMIT = () => ({
    no_sales: t('Bu üründe satış yok, bugünkü kâr bilinmiyor. Kargo ve ödeme kesintisi plana eklenemedi.', 'This product has no sales, so today’s profit is unknown. Shipping and payment fees could not be included.', 'Keine Verkäufe, daher ist der heutige Gewinn unbekannt. Versand und Zahlungsgebühren fehlen im Plan.'),
    few_sales: t('10’dan az satış var, sonuç kolay değişir.', 'Fewer than 10 sales, so this can change easily.', 'Weniger als 10 Verkäufe, das Ergebnis schwankt leicht.'),
    short_history: t('İki haftadan kısa geçmişe dayanıyor.', 'Based on less than two weeks.', 'Beruht auf weniger als zwei Wochen.'),
    cost_unknown: t('Ürün maliyeti bilinmiyor. Yazarsan kâr hesaplanır.', 'The product cost is unknown. Enter it to see the profit.', 'Stückkosten unbekannt. Mit Eingabe wird der Gewinn berechnet.'),
    cost_estimated: t('Bugünkü maliyet bir tahmin. Gerçek maliyeti yazarsan sonuç netleşir.', 'Today’s cost is an estimate. Enter the real one for a clearer result.', 'Die heutigen Kosten sind geschätzt. Mit echten Kosten wird es genauer.'),
    demand_assumed: t('Beklenen satış senin tahminin.', 'The expected sales are your own estimate.', 'Die erwarteten Verkäufe sind Ihre Schätzung.'),
    demand_unchanged: t('Satış adedi aynı kalır varsayıldı. Değişmesini bekliyorsan yaz.', 'Sales are assumed to stay the same. Enter a number if you expect a change.', 'Gleichbleibende Verkäufe angenommen. Tragen Sie eine Zahl ein, wenn Sie eine Änderung erwarten.'),
  });

  const field = (key, label, unit, base) => '<label class="od-field"><span>' + esc(label + (unit ? ' (' + unit + ')' : '')) + '</span><input id="od-plan-' + key + '" data-plan="' + key + '" class="exp2-input" type="number" inputmode="decimal" min="0" step="any" value="' + esc(S.plan[key] === undefined ? '' : S.plan[key]) + '" placeholder="' + esc(base === null || base === undefined ? '' : t('Bugün ', 'Today ', 'Heute ') + num(base)) + '"></label>';

  function verdict(r) {
    const d = r.profit_delta;
    if (d === null) return t('Kâr için eksik bilgi var', 'Profit needs one more figure', 'Für den Gewinn fehlt eine Angabe');
    if (!Object.keys(r.plan).length || !d) return t('Bir değeri değiştir, etkisini gör', 'Change a value to see its effect', 'Wert ändern und Wirkung sehen');
    return d > 0 ? t('Ayda ' + money(d) + ' daha fazla kâr', money(d) + ' more profit a month', money(d) + ' mehr Gewinn im Monat') : t('Ayda ' + money(-d) + ' daha az kâr', money(-d) + ' less profit a month', money(-d) + ' weniger Gewinn im Monat');
  }

  function stockText(r) {
    const s = r.stock;
    if (s.status === 'needs_sales') return t('Satış adedi bilinmeden sipariş zamanı hesaplanamaz.', 'Order timing needs a number of sales.', 'Für den Bestellzeitpunkt fehlt die Verkaufszahl.');
    if (s.status !== 'ok') return t('Tedarik süresini yaz, ne zaman ve kaç adet sipariş vereceğini gör.', 'Enter the delivery time to see when to order and how many.', 'Lieferzeit eingeben, um Zeitpunkt und Menge zu sehen.');
    if (!s.order_qty) return t('Şimdilik sipariş gerekmiyor. Stok ve yoldaki ürün yeterli.', 'No order needed for now. Stock and goods on the way are enough.', 'Derzeit keine Bestellung nötig. Bestand und Lieferung reichen.');
    const when = s.order_in_days ? t(s.order_in_days + ' gün içinde', 'within ' + s.order_in_days + ' days', 'innerhalb von ' + s.order_in_days + ' Tagen') : t('bugün', 'today', 'heute');
    const cost = s.order_cost === null ? '' : t(', yaklaşık ', ', about ', ', etwa ') + money(s.order_cost);
    return (s.runs_out_before_delivery ? t('Stok, yeni ürün gelmeden bitebilir. ', 'Stock may run out before a delivery arrives. ', 'Der Bestand kann vor der Lieferung ausgehen. ') : '') +
      t(num(s.order_qty) + ' adet siparişi ' + when + ' ver' + cost + '.', 'Order ' + num(s.order_qty) + ' units ' + when + cost + '.', num(s.order_qty) + ' Stück ' + when + ' bestellen' + cost + '.');
  }

  function result() {
    if (S.failed) return '<div role="alert" class="od-plan-bad"><p>' + esc(S.failed) + '</p><button type="button" class="exp2-btn exp2-btn-sm" data-plan-do="retry">' + esc(t('Yeniden dene', 'Try again', 'Erneut versuchen')) + '</button></div>';
    const r = S.res;
    if (!r) return '<div aria-busy="true"><div class="exp2-skeleton" style="width:60%"></div><div class="exp2-skeleton" style="width:80%"></div><div class="exp2-skeleton" style="width:45%"></div></div>';
    const a = r.today, b = r.planned;
    const row = (label, x, y, strong) => '<tr' + (strong ? ' class="strong"' : '') + '><th scope="row">' + esc(label) + '</th><td>' + esc(x) + '</td><td>' + esc(y) + '</td></tr>';
    const conf = { high: t('Güven yüksek', 'High confidence', 'Hohe Sicherheit'), medium: t('Güven orta', 'Medium confidence', 'Mittlere Sicherheit'), low: t('Güven düşük', 'Low confidence', 'Geringe Sicherheit') }[r.confidence];
    const L = LIMIT(), s = r.stock;
    return '<h3 class="od-plan-verdict' + (r.profit_delta > 0 ? ' good' : r.profit_delta < 0 ? ' bad' : '') + '" role="status">' + esc(verdict(r)) + '</h3>' +
      '<table class="od-plan-table"><thead><tr><td></td><th scope="col">' + esc(t('Bugün', 'Today', 'Heute')) + '</th><th scope="col">' + esc(t('Planın', 'Your plan', 'Ihr Plan')) + '</th></tr></thead><tbody>' +
        row(t('Aylık satış', 'Sales a month', 'Verkäufe im Monat'), num(a.units), num(b.units)) +
        row(t('Satış başına kalan', 'Kept per sale', 'Bleibt je Verkauf'), money(a.per_unit), money(b.per_unit)) +
        row(t('Aylık ciro', 'Revenue a month', 'Umsatz im Monat'), money(a.revenue), money(b.revenue)) +
        row(t('Aylık katkı kârı', 'Contribution profit a month', 'Deckungsbeitrag im Monat'), money(a.profit), money(b.profit), true) + '</tbody></table>' +
      (b.per_unit !== null && b.per_unit <= 0 ? '<p class="od-plan-line">' + esc(t('Bu fiyatla her satışta zarar edersin, daha çok satmak bunu düzeltmez.', 'At this price every sale loses money. Selling more does not repair that.', 'Zu diesem Preis verliert jeder Verkauf Geld. Mehr Verkäufe ändern das nicht.')) + '</p>'
        : r.units_to_match !== null && Object.keys(r.plan).length ? '<p class="od-plan-line">' + esc(t('Bugünkü kârı korumak için ayda ' + num(r.units_to_match) + ' satış gerekir.', num(r.units_to_match) + ' sales a month are needed to keep today’s profit.', num(r.units_to_match) + ' Verkäufe im Monat sind für den heutigen Gewinn nötig.')) + '</p>' : '') +
      '<div class="od-plan-stock"><b>' + esc(t('Sipariş zamanı', 'When to order', 'Wann bestellen')) + '</b><p>' + esc(stockText(r)) + '</p>' +
        (s.status === 'ok' ? '<small>' + esc(t('Stokta ' + num(s.on_hand) + ', günde ' + num(s.daily_sales) + ' satış, ' + num(s.safety_stock) + ' adet yedek pay.', num(s.on_hand) + ' in stock, ' + num(s.daily_sales) + ' sold a day, ' + num(s.safety_stock) + ' kept as reserve.', num(s.on_hand) + ' auf Lager, ' + num(s.daily_sales) + ' Verkäufe am Tag, ' + num(s.safety_stock) + ' als Reserve.')) + '</small>' : '') +
        (s.order_qty ? '<button type="button" class="exp2-btn exp2-btn-sm" data-plan-do="draft">' + esc(t('Sipariş taslağını indir', 'Download order draft', 'Bestellentwurf laden')) + '</button>' : '') + '</div>' +
      '<details class="od-plan-why"><summary>' + esc(conf + '. ' + t('Neye dayanıyor?', 'What is it based on?', 'Worauf beruht das?')) + '</summary><ul>' +
        '<li>' + esc(t('Bugün: son ' + num(r.window_days) + ' gündeki ' + num(r.units_sold) + ' satış, 30 güne çevrildi.', 'Today: ' + num(r.units_sold) + ' sales in the last ' + num(r.window_days) + ' days, scaled to 30 days.', 'Heute: ' + num(r.units_sold) + ' Verkäufe in ' + num(r.window_days) + ' Tagen, auf 30 Tage umgerechnet.')) + '</li>' +
        r.limits.map((c) => (L[c] ? '<li>' + esc(L[c]) + '</li>' : '')).join('') +
        '<li>' + esc(t('Kargo ve ödeme kesintisi düşülür. Mevcut reklam, sabit gider ve vergi dahil değildir.', 'Shipping and payment fees are taken off. Current ads, fixed costs and tax are not included.', 'Versand und Zahlungsgebühren sind abgezogen. Laufende Werbung, Fixkosten und Steuern fehlen.')) + '</li>' +
        (s.status === 'ok' ? '<li>' + esc(t('Günlük satış dalgalanması ortalamadan tahmin edildi.', 'Day-to-day variation is estimated from the average.', 'Die Tagesschwankung ist aus dem Mittelwert geschätzt.')) + '</li>' : '') + '</ul></details>';
  }

  function outcome(p) {
    const o = p.outcome;
    if (!o) return '';
    const line = o.planned_units === null || o.planned_units === undefined ? t('Kaydettiğinden beri ayda ' + num(o.units_month) + ' satış hızı', 'Since you saved it: ' + num(o.units_month) + ' sales a month', 'Seit dem Speichern: ' + num(o.units_month) + ' Verkäufe im Monat')
      : t('Planın ayda ' + num(o.planned_units) + ' satıştı, gerçekleşen hız ' + num(o.units_month), 'Planned ' + num(o.planned_units) + ' sales a month, actual pace ' + num(o.units_month), 'Geplant ' + num(o.planned_units) + ' Verkäufe im Monat, tatsächlich ' + num(o.units_month));
    const kept = o.planned_kept === null ? '' : t(' Reklam öncesi kalan: plan ' + money(o.planned_kept) + ', gerçekleşen ' + money(o.kept_month) + '.', ' Kept before ads: planned ' + money(o.planned_kept) + ', actual ' + money(o.kept_month) + '.', ' Rest vor Werbung: geplant ' + money(o.planned_kept) + ', tatsächlich ' + money(o.kept_month) + '.');
    return '<small class="od-plan-real">' + esc(line + '.' + kept + ' ' + t(o.days + ' güne göre', 'Based on ' + o.days + ' days', 'Basis: ' + o.days + ' Tage') + (o.early ? t(', henüz erken.', ', still early.', ', noch früh.') : '.')) + '</small>';
  }

  function savedList() {
    if (S.savedFailed) return '<p class="od-note">' + esc(t('Kayıtlı planların şu anda okunamadı.', 'Your saved plans could not be read right now.', 'Gespeicherte Pläne sind gerade nicht lesbar.')) + '</p>';
    if (!S.saved || !S.saved.length) return '';
    return '<div class="od-plan-saved"><h3>' + esc(t('Kayıtlı planların', 'Your saved plans', 'Ihre gespeicherten Pläne')) + '</h3><ul>' + S.saved.map((p) => {
      const gone = !skus().some((s) => String(s.sku_key) === p.sku_key);
      return '<li' + (p.id === S.id ? ' class="on"' : '') + '><div class="od-grow"><b>' + esc(p.name) + '</b><small>' + esc(gone ? t('Bu ürün artık mağazada yok', 'This product is no longer in the store', 'Produkt nicht mehr im Shop') : p.title) + '</small>' + outcome(p) + '</div>' +
        (gone ? '' : '<button type="button" class="exp2-btn exp2-btn-sm" data-plan-do="open" data-id="' + esc(p.id) + '" aria-label="' + esc(t('Aç: ', 'Open: ', 'Öffnen: ') + p.name) + '">' + esc(t('Aç', 'Open', 'Öffnen')) + '</button>') +
        '<button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-plan-do="delete" data-id="' + esc(p.id) + '" aria-label="' + esc((S.confirm === p.id ? t('Evet, sil: ', 'Yes, delete: ', 'Ja, löschen: ') : t('Sil: ', 'Delete: ', 'Löschen: ')) + p.name) + '">' + esc(S.confirm === p.id ? t('Evet, sil', 'Yes, delete', 'Ja, löschen') : t('Sil', 'Delete', 'Löschen')) + '</button></li>';
    }).join('') + '</ul></div>';
  }

  function foot() {
    const ready = S.res && !S.busy && !S.failed && Object.keys(S.plan).length;
    return '<form class="od-plan-save" id="od-plan-save"><label class="od-field od-grow"><span>' + esc(t('Planın adı', 'Name of the plan', 'Name des Plans')) + '</span><input id="od-plan-name" class="exp2-input" type="text" maxlength="60" autocomplete="off" value="' + esc(S.name) + '" placeholder="' + esc(t('Yaz indirimi', 'Summer sale', 'Sommeraktion')) + '"></label>' +
      '<div class="od-btns"><button type="submit" class="exp2-btn exp2-btn-primary" aria-disabled="' + !ready + '">' + esc(S.id ? t('Değişikliği kaydet', 'Save changes', 'Änderungen speichern') : t('Planı kaydet', 'Save plan', 'Plan speichern')) + '</button>' +
      '<button type="button" class="exp2-btn" data-plan-do="action" aria-disabled="' + !ready + '">' + esc(t('Aksiyonlarıma ekle', 'Add to my actions', 'Zu Aktionen')) + '</button>' +
      (Object.keys(S.plan).length || S.id ? '<button type="button" class="exp2-btn exp2-btn-tertiary" data-plan-do="clear">' + esc(t('Bugüne dön', 'Back to today', 'Zurück zu heute')) + '</button>' : '') + '</div></form>' +
      '<p class="od-plan-note' + (S.bad ? ' bad' : '') + '" role="' + (S.bad ? 'alert' : 'status') + '">' + esc(S.note) + '</p>';
  }

  function render(x) {
    X = x;
    const list = skus();
    if (!list.length) return '';
    if (!list.some((s) => String(s.sku_key) === S.sku)) { S = Object.assign(fresh(), { saved: S.saved, savedFailed: S.savedFailed }); S.sku = String(list[0].sku_key); }
    const b = (S.res && S.res.baseline) || {};
    return '<section class="exp2-card od-plan" id="od-plan" aria-labelledby="od-plan-h"><div class="od-section-head"><div class="od-grow"><h2 id="od-plan-h">' + esc(t('Sen karar ver, OPS hesaplasın', 'You decide, OPS does the maths', 'Sie entscheiden, OPS rechnet')) + '</h2><p>' + esc(t('Boş bıraktığın her değer bugünkü gibi kalır. Mağazanda hiçbir şey değişmez, sipariş verilmez.', 'Anything left empty stays as it is today. Nothing changes in your store and nothing is ordered.', 'Leere Felder bleiben wie heute. In Ihrem Shop ändert sich nichts, es wird nichts bestellt.')) + '</p></div></div>' +
      '<div class="od-plan-grid"><div class="od-plan-in"><label class="od-field"><span>' + esc(t('Ürün', 'Product', 'Produkt')) + '</span><select id="od-plan-sku" class="exp2-select">' + list.map((s) => '<option value="' + esc(s.sku_key) + '"' + (String(s.sku_key) === S.sku ? ' selected' : '') + '>' + esc(s.title || s.sku) + '</option>').join('') + '</select></label>' +
        '<div class="od-plan-fields">' + FIELDS().map((f) => field(f[0], f[1], f[2], b[f[0]])).join('') + '</div>' +
        '<h3>' + esc(t('Tedarik', 'Supply', 'Beschaffung')) + '</h3><div class="od-plan-fields">' + SUPPLY().map((f) => field(f[0], f[1], '', null)).join('') +
          '<label class="od-field"><span>' + esc(t('Stokta bulunma hedefi', 'How often it must be in stock', 'Gewünschte Verfügbarkeit')) + '</span><select id="od-plan-service_level" data-plan="service_level" class="exp2-select">' + [90, 95, 98].map((v) => '<option value="' + v + '"' + (v === (S.plan.service_level || 95) ? ' selected' : '') + '>' + esc(t('100 günün ' + v + '’inde', v + ' of 100 days', v + ' von 100 Tagen')) + '</option>').join('') + '</select></label></div></div>' +
      '<div class="od-plan-out" id="od-plan-out">' + result() + '</div></div><div id="od-plan-foot">' + foot() + '</div><div id="od-plan-list">' + savedList() + '</div></section>';
  }

  function paint() {
    const put = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    put('od-plan-out', result());
    put('od-plan-list', savedList());
    // The name field keeps its text and focus while the answer arrives.
    const name = document.getElementById('od-plan-name');
    if (name && document.activeElement === name) {
      const ready = S.res && !S.busy && !S.failed && Object.keys(S.plan).length;
      document.querySelectorAll('#od-plan-foot [aria-disabled]').forEach((b) => b.setAttribute('aria-disabled', String(!ready)));
    } else {
      const act = document.activeElement, was = act && act.closest('#od-plan-foot') ? act.getAttribute('data-plan-do') || act.type : '';
      put('od-plan-foot', foot());
      const back = was && document.querySelector('#od-plan-foot ' + (was === 'submit' ? '[type="submit"]' : '[data-plan-do="' + was + '"]'));
      if (back) back.focus({ preventScroll: true });
    }
    const b = (S.res && S.res.baseline) || {};
    FIELDS().forEach((f) => { const el = document.getElementById('od-plan-' + f[0]); if (el && b[f[0]] !== undefined && b[f[0]] !== null) el.placeholder = t('Bugün ', 'Today ', 'Heute ') + num(b[f[0]]); });
  }
  const whole = () => X.renderMain();

  function why(e) {
    if (e && e.status === 400) return t('Bu değerlerden biri mümkün değil. Eksi, sıfır fiyat veya çok büyük sayı olmasın.', 'One of these values is not possible. Avoid negative or very large numbers and a price of zero.', 'Einer der Werte ist nicht möglich. Keine negativen oder sehr großen Zahlen und kein Preis von null.');
    if (e && e.status === 404) return t('Bu ürün mağazanda bulunamadı.', 'This product was not found in your store.', 'Dieses Produkt wurde nicht gefunden.');
    return t('Hesap şu anda yapılamadı. Yazdıkların duruyor.', 'This could not be worked out right now. Your values are kept.', 'Die Berechnung ist gerade nicht möglich. Ihre Werte bleiben erhalten.');
  }
  async function work() {
    const mine = ++seq;
    S.busy = true;
    try {
      const d = await X.apiSend('POST', '/exp2/plan', { sku_key: S.sku, plan: S.plan });
      if (mine !== seq) return;
      S.res = d.result; S.failed = '';
    } catch (e) {
      if (mine !== seq || (e && e.code === 'cancelled')) return;
      S.failed = why(e); // an old answer must not stand next to new values
    }
    S.busy = false;
    paint();
  }
  async function loadSaved() {
    const mine = S;
    try { const d = await X.apiGet('/exp2/scenarios'); if (mine === S) { S.saved = d.scenarios || []; S.savedFailed = false; } } catch (e) { if (mine !== S || (e && e.code === 'cancelled')) return; S.savedFailed = true; }
    if (mine === S) paint();
  }
  const say = (text, bad) => { S.note = text; S.bad = Boolean(bad); };

  async function save() {
    if (!S.res || S.busy || S.failed || !Object.keys(S.plan).length) return;
    const mine = S;
    S.busy = true;
    try {
      const d = await X.apiSend('POST', '/exp2/scenarios', { sku_key: S.sku, plan: S.plan, name: S.name, id: S.id });
      if (mine !== S) return;
      S.id = d.scenario.id; S.name = d.scenario.name;
      S.saved = [d.scenario].concat((S.saved || []).filter((p) => p.id !== d.scenario.id));
      say(t('Plan kaydedildi. Açtığında o günkü rakamlarınla yeniden hesaplanır.', 'Plan saved. Opening it works it out again with that day’s figures.', 'Plan gespeichert. Beim Öffnen wird er mit den dann aktuellen Zahlen neu berechnet.'));
    } catch (e) {
      if (mine !== S || (e && e.code === 'cancelled')) return;
      say(e && e.status === 409 ? t('En fazla 20 plan saklanır. Yenisi için birini sil.', 'Up to 20 plans are kept. Delete one to add another.', 'Es werden bis zu 20 Pläne gespeichert. Löschen Sie einen für einen neuen.')
        : e && e.code === 'unconfirmed' ? t('Kaydın sonucu bilinmiyor. Yeniden denemeden önce listeye bak.', 'It is not known whether this was saved. Check the list before trying again.', 'Unklar, ob gespeichert wurde. Prüfen Sie zuerst die Liste.')
        : t('Plan kaydedilemedi. Değerlerin duruyor, yeniden deneyebilirsin.', 'The plan was not saved. Your values are kept, you can try again.', 'Der Plan wurde nicht gespeichert. Ihre Werte bleiben, versuchen Sie es erneut.'), true);
      if (e && e.code === 'unconfirmed') loadSaved();
    }
    S.busy = false;
    paint();
  }

  const DO = {
    retry: () => { S.failed = ''; S.res = null; paint(); work(); },
    clear: () => { S.plan = {}; S.id = ''; S.name = ''; say(''); whole(); work(); },
    open: (id) => { const p = (S.saved || []).find((x) => x.id === id); if (!p) return; S.sku = p.sku_key; S.plan = Object.assign({}, p.plan); S.id = p.id; S.name = p.name; S.res = null; S.failed = ''; S.confirm = ''; say(''); whole(); work(); const h = document.getElementById('od-plan-sku'); if (h) h.focus(); },
    delete: async (id) => {
      if (S.confirm !== id) { S.confirm = id; paint(); const b = document.querySelector('#od-plan-list [data-plan-do="delete"][data-id="' + id + '"]'); if (b) b.focus(); return; }
      const mine = S;
      S.confirm = '';
      try {
        await X.apiSend('DELETE', '/exp2/scenarios/' + encodeURIComponent(id));
        if (mine !== S) return;
        S.saved = S.saved.filter((p) => p.id !== id);
        if (S.id === id) S.id = '';
        say(t('Plan silindi.', 'Plan deleted.', 'Plan gelöscht.'));
      } catch (e) { if (mine !== S || (e && e.code === 'cancelled')) return; say(t('Plan silinemedi.', 'The plan was not deleted.', 'Der Plan wurde nicht gelöscht.'), true); loadSaved(); }
      paint();
    },
    // A file for the owner to check and send. OPS sends nothing to a supplier.
    draft: () => {
      const r = S.res, q = r && r.stock;
      if (!q || !q.order_qty || S.busy) return;
      const comma = X.lang() !== 'en', n = (v) => (v === null ? t('Bilinmiyor', 'Unknown', 'Unbekannt') : comma ? String(v).replace('.', ',') : String(v));
      const cell = (v) => { const x = String(v); return '"' + (/^[=+\-@\t\r]/.test(x) ? "'" : '') + x.replace(/"/g, '""') + '"'; };
      const by = new Date(Date.now() + q.order_in_days * 864e5);
      const hit = skus().find((x) => String(x.sku_key) === S.sku) || {};
      const rows = [[t('Sipariş taslağı', 'Order draft', 'Bestellentwurf'), t('Gönderilmedi, önce kontrol et', 'Not sent, check it first', 'Nicht gesendet, bitte zuerst prüfen')], [t('En geç sipariş tarihi', 'Order by', 'Spätestens bestellen am'), by.toLocaleDateString(locale())], [t('Tedarik süresi (gün)', 'Delivery time (days)', 'Lieferzeit (Tage)'), n(q.lead_days)], [''],
        [t('Ürün', 'Product', 'Produkt'), t('Stok kodu', 'Stock code', 'Artikelnummer'), t('Adet', 'Units', 'Menge'), t('Birim maliyet', 'Unit cost', 'Stückkosten') + ' (' + r.currency + ')', t('Toplam', 'Total', 'Summe') + ' (' + r.currency + ')'],
        [r.title, hit.sku || '', n(q.order_qty), n(r.planned.unit_cost), n(q.order_cost)]];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((x) => x.map(cell).join(comma ? ';' : ',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = t('ops-siparis-taslagi-', 'ops-order-draft-', 'ops-bestellentwurf-') + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    action: () => {
      if (!S.res || S.busy || S.failed || !Object.keys(S.plan).length) return;
      const r = S.res, words = FIELDS().filter((f) => S.plan[f[0]] !== undefined).map((f) => f[1] + ': ' + (f[2] ? money(S.plan[f[0]]) : num(S.plan[f[0]])));
      if (r.stock.status === 'ok') words.push(stockText(r));
      X.addAction({ title: (r.title + ': ' + (S.name || verdict(r))).slice(0, 140), category: 'Profit', suggested_action: words.join('. '), target_page: 'simulator', description: verdict(r), evidence_text: t('Kendi planından eklendi. Sonuç bir tahmindir.', 'Added from your own plan. The result is an estimate.', 'Aus Ihrem eigenen Plan. Das Ergebnis ist eine Schätzung.'), status: 'New' });
    },
  };

  function bind() {
    const root = document.getElementById('od-plan');
    if (!root) return;
    if (!S.res && !S.busy && !S.failed) work();
    if (S.saved === null && !S.savedFailed && !S.asked) { S.asked = true; loadSaved(); }
    if (root.dataset.wired) return;
    root.dataset.wired = '1';
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-plan-do]'); if (b) DO[b.dataset.planDo](b.dataset.id); });
    root.addEventListener('submit', (e) => { e.preventDefault(); save(); });
    root.addEventListener('input', (e) => {
      const key = e.target.dataset.plan;
      if (e.target.id === 'od-plan-name') { S.name = e.target.value; return; }
      if (!key) return;
      const v = e.target.value;
      if (v === '' || !Number.isFinite(Number(v))) delete S.plan[key]; else S.plan[key] = Number(v);
      say('');
      S.busy = true; seq++;
      clearTimeout(timer); timer = setTimeout(work, 350);
    });
    root.addEventListener('change', (e) => { if (e.target.id === 'od-plan-sku') { const keep = { saved: S.saved, savedFailed: S.savedFailed, asked: S.asked }; seq++; S = Object.assign(fresh(), keep, { sku: e.target.value }); whole(); } });
  }

  document.addEventListener('ops-auth-changed', () => { seq++; clearTimeout(timer); S = fresh(); });
  // Another screen sends the owner here for one product; the numbers typed for the previous one do not follow.
  function choose(key) { if (!key || key === S.sku) return; seq++; S = Object.assign(fresh(), { saved: S.saved, savedFailed: S.savedFailed, asked: S.asked, sku: String(key) }); }
  window.OPS_PLAN = { render, bind, choose };
})();

// Profit statement with the owner's regular fixed costs, as a table and as a file.
(function () {
  'use strict';
  const fresh = () => ({ d: null, busy: false, failed: false, asked: false, at: 0, edit: '', draft: { name: '', amount: '', every: 'month' }, confirm: '', note: '', bad: false, open: false });
  let S = fresh(), X = null;
  const t = (a, b, c) => X.t3(a, b, c), esc = (s) => X.esc(s);
  const locale = () => ({ tr: 'tr-TR', de: 'de-DE' }[X.lang()] || 'en-US');
  const none = () => t('Bilinmiyor', 'Unknown', 'Unbekannt');
  const money = (n, c) => { try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n); } catch (_) { return Math.round(n).toLocaleString(locale()) + ' ' + c; } };
  const LINE = () => ({
    gross_revenue: t('Brüt satış', 'Gross sales', 'Bruttoumsatz'), refunds: t('İadeler', 'Refunds', 'Erstattungen'), net_sales: t('Net satış', 'Net sales', 'Nettoumsatz'),
    product_costs: t('Ürün maliyeti', 'Product costs', 'Warenkosten'), shipping: t('Kargo', 'Shipping', 'Versand'), payment_fees: t('Ödeme ve pazaryeri kesintisi', 'Payment and marketplace fees', 'Zahlungs- und Marktplatzgebühren'),
    ads: t('Reklam', 'Ads', 'Werbung'), contribution: t('Katkı kârı', 'Contribution profit', 'Deckungsbeitrag'), fixed_costs: t('Sabit giderler', 'Fixed costs', 'Fixkosten'), after_fixed: t('Sabit giderlerden sonra kalan', 'Left after fixed costs', 'Bleibt nach Fixkosten'),
  });
  const EVERY = () => ({ month: t('her ay', 'every month', 'jeden Monat'), quarter: t('üç ayda bir', 'every quarter', 'jedes Quartal'), year: t('her yıl', 'every year', 'jedes Jahr') });
  const SUM = ['net_sales', 'contribution', 'after_fixed'];

  function notes(s) {
    const L = {}; s.lines.forEach((l) => { L[l.key] = l.amount; });
    return [
      L.contribution === null && t('Reklam harcamasının bir kısmı bu güne ayrılamıyor, bu yüzden katkı kârı bilinmiyor.', 'Part of the ad spend cannot be assigned to these days, so contribution profit is unknown.', 'Ein Teil der Werbeausgaben lässt sich diesen Tagen nicht zuordnen, daher ist der Deckungsbeitrag unbekannt.'),
      L.fixed_costs === null && !s.left_out.length && t('Sabit giderlerini eklersen gerçekte ne kaldığını görürsün.', 'Add your fixed costs to see what is really left.', 'Mit Ihren Fixkosten sehen Sie, was wirklich bleibt.'),
      s.left_out.length && t('Başka para birimindeki giderler dahil değil: ', 'Not included, in another currency: ', 'Nicht enthalten, andere Währung: ') + s.left_out.join(', ') + '.',
      s.estimated_costs && t('Satılan ' + s.estimated_costs + ' üründe maliyet tahmini.', 'Costs are estimated for ' + s.estimated_costs + ' products that were sold.', 'Bei ' + s.estimated_costs + ' verkauften Produkten sind die Kosten geschätzt.'),
      t('Vergi dahil değildir. Kayıtlarına elle girdiğin gelir ve giderler bu tabloya eklenmez.', 'Tax is not included. Income and expenses you entered by hand in your records are not added here.', 'Ohne Steuern. Von Hand erfasste Einnahmen und Ausgaben sind hier nicht enthalten.'),
    ].filter(Boolean);
  }

  function body() {
    if (S.failed) return '<div role="alert" class="od-plan-bad"><p>' + esc(t('Kâr zarar tablosu şu anda okunamadı.', 'The profit statement could not be read right now.', 'Die Gewinnübersicht ist gerade nicht lesbar.')) + '</p><button type="button" class="exp2-btn exp2-btn-sm" data-st="retry">' + esc(t('Yeniden dene', 'Try again', 'Erneut versuchen')) + '</button></div>';
    if (!S.d) return '<div aria-busy="true"><div class="exp2-skeleton" style="width:70%"></div><div class="exp2-skeleton" style="width:50%"></div></div>';
    const s = S.d.statement, c = s.currency, L = LINE(), E = EVERY();
    if (!s.available) return '<p class="od-note">' + esc(t('Mağazanı bağladığında tablo burada açılır.', 'The statement opens here once a store is connected.', 'Die Übersicht erscheint, sobald ein Shop verbunden ist.')) + '</p>';
    const table = '<table class="od-plan-table od-st-table"><thead><tr><td></td><th scope="col">' + esc(t('Son ' + Math.round(s.days) + ' gün', 'Last ' + Math.round(s.days) + ' days', 'Letzte ' + Math.round(s.days) + ' Tage')) + '</th><th scope="col">' + esc(t('Net satışın yüzdesi', 'Share of net sales', 'Anteil am Nettoumsatz')) + '</th></tr></thead><tbody>' + s.lines.map((l) =>
      '<tr data-line="' + l.key + '"' + (SUM.includes(l.key) ? ' class="strong"' : '') + '><th scope="row">' + esc(L[l.key]) + '</th><td>' + esc(l.amount === null ? (l.key === 'fixed_costs' && !s.left_out.length ? t('Girilmedi', 'Not entered', 'Nicht erfasst') : none()) : money(l.amount, c)) + '</td><td>' + (l.share_pct === null ? '' : esc((l.share_pct / 100).toLocaleString(locale(), { style: 'percent', maximumFractionDigits: 1 }))) + '</td></tr>').join('') + '</tbody></table>';
    const D = S.draft;
    const form = '<form class="od-st-form"><label class="od-field"><span>' + esc(t('Gider', 'Cost', 'Kosten')) + '</span><input id="od-st-name" class="exp2-input" maxlength="60" required autocomplete="off" value="' + esc(D.name) + '" placeholder="' + esc(t('Kira', 'Rent', 'Miete')) + '"></label><label class="od-field"><span>' + esc(t('Tutar', 'Amount', 'Betrag') + ' (' + c + ')') + '</span><input id="od-st-amount" class="exp2-input" type="number" inputmode="decimal" min="0.01" step="any" required value="' + esc(D.amount) + '"></label><label class="od-field"><span>' + esc(t('Ne sıklıkta?', 'How often?', 'Wie oft?')) + '</span><select id="od-st-every" class="exp2-select">' + Object.keys(E).map((k) => '<option value="' + k + '"' + (k === D.every ? ' selected' : '') + '>' + esc(E[k]) + '</option>').join('') + '</select></label><div class="od-btns"><button type="submit" class="exp2-btn exp2-btn-primary"' + (S.busy ? ' disabled' : '') + '>' + esc(S.edit ? t('Kaydet', 'Save', 'Speichern') : t('Gideri ekle', 'Add cost', 'Hinzufügen')) + '</button>' + (S.edit ? '<button type="button" class="exp2-btn exp2-btn-tertiary" data-st="cancel">' + esc(t('Vazgeç', 'Cancel', 'Abbrechen')) + '</button>' : '') + '</div></form>';
    const list = S.d.fixed_costs.length ? '<ul>' + S.d.fixed_costs.map((f) => '<li><div class="od-grow"><b>' + esc(f.name) + '</b><small>' + esc(money(f.amount, f.currency) + ', ' + E[f.every]) + '</small></div><button type="button" class="exp2-btn exp2-btn-sm" data-st="edit" data-id="' + esc(f.id) + '" aria-label="' + esc(t('Düzelt: ', 'Edit: ', 'Ändern: ') + f.name) + '">' + esc(t('Düzelt', 'Edit', 'Ändern')) + '</button><button type="button" class="exp2-btn exp2-btn-tertiary exp2-btn-sm" data-st="delete" data-id="' + esc(f.id) + '" aria-label="' + esc((S.confirm === f.id ? t('Evet, sil: ', 'Yes, delete: ', 'Ja, löschen: ') : t('Sil: ', 'Delete: ', 'Löschen: ')) + f.name) + '">' + esc(S.confirm === f.id ? t('Evet, sil', 'Yes, delete', 'Ja, löschen') : t('Sil', 'Delete', 'Löschen')) + '</button></li>').join('') + '</ul>' : '';
    return table + (s.sales_to_cover_fixed_month !== null ? '<p class="od-plan-line">' + esc(t('Sabit giderlerini karşılamak için ayda ' + money(s.sales_to_cover_fixed_month, c) + ' net satış gerekir.', 'You need ' + money(s.sales_to_cover_fixed_month, c) + ' of net sales a month to cover your fixed costs.', 'Zur Deckung der Fixkosten sind ' + money(s.sales_to_cover_fixed_month, c) + ' Nettoumsatz im Monat nötig.')) + '</p>' : '') +
      '<ul class="od-st-notes">' + notes(s).map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>' +
      '<details class="od-plan-why od-plan-saved" id="od-st-costs"' + (S.open ? ' open' : '') + '><summary>' + esc(t('Sabit giderlerin', 'Your fixed costs', 'Ihre Fixkosten') + (s.fixed_monthly === null ? '' : ': ' + money(s.fixed_monthly, c) + t(' / ay', ' a month', ' im Monat'))) + '</summary>' + list + form + '</details>' +
      '<p class="od-plan-note' + (S.bad ? ' bad' : '') + '" role="' + (S.bad ? 'alert' : 'status') + '">' + esc(S.note) + '</p>';
  }

  function render(x) {
    X = x;
    return '<section class="exp2-card od-plan od-st" id="od-st" aria-labelledby="od-st-h"><div class="od-section-head"><div class="od-grow"><h2 id="od-st-h">' + esc(t('Kâr zarar tablon', 'Your profit statement', 'Ihre Gewinnübersicht')) + '</h2><p>' + esc(t('Satıştan cebine kalana, adım adım.', 'From sales to what you keep, step by step.', 'Vom Umsatz bis zu dem, was bleibt.') + window.opsAllStoresNote(t)) + '</p></div><button type="button" class="exp2-btn exp2-btn-sm" data-st="file">' + esc(t('Excel için indir (CSV)', 'Download for Excel (CSV)', 'Für Excel laden (CSV)')) + '</button></div><div id="od-st-body">' + body() + '</div></section>';
  }
  function paint() {
    const el = document.getElementById('od-st-body');
    if (!el) return;
    const act = document.activeElement, id = act && el.contains(act) ? act.id : '';
    el.innerHTML = body();
    if (id && document.getElementById(id)) document.getElementById(id).focus({ preventScroll: true });
  }
  const say = (text, bad) => { S.note = text; S.bad = Boolean(bad); };

  async function load() {
    const mine = S;
    try { const d = await X.apiGet('/exp2/profit-statement'); if (mine !== S) return; S.d = d; S.failed = false; } catch (e) { if (mine !== S) return; if (e && e.code === 'cancelled') { S.asked = false; return; } S.failed = true; }
    paint();
  }
  async function send(method, path, data, done) {
    if (S.busy) return;
    const mine = S;
    S.busy = true;
    try {
      const d = await X.apiSend(method, path, data);
      if (mine !== S) return;
      S.d = d; S.edit = ''; S.draft = fresh().draft; say(done);
    } catch (e) {
      if (mine !== S || (e && e.code === 'cancelled')) return;
      say(e && e.status === 400 ? t('Bir ad ve sıfırdan büyük bir tutar yaz.', 'Enter a name and an amount above zero.', 'Bitte Name und Betrag über null eingeben.')
        : e && e.status === 409 ? t('En fazla 40 sabit gider saklanır.', 'Up to 40 fixed costs are kept.', 'Es werden bis zu 40 Fixkosten gespeichert.')
        : t('Kaydedilemedi. Yazdıkların duruyor, yeniden deneyebilirsin.', 'Not saved. What you typed is kept, you can try again.', 'Nicht gespeichert. Ihre Eingaben bleiben, versuchen Sie es erneut.'), true);
      if (e && e.code === 'unconfirmed') load();
    }
    S.busy = false;
    paint();
  }

  // Excel in Turkish and German reads ";" between columns and "," in numbers. A name can never become a formula.
  function csv() {
    const s = S.d.statement, L = LINE(), E = EVERY(), comma = X.lang() !== 'en', sep = comma ? ';' : ',';
    const n = (v) => (v === null ? none() : comma ? v.toFixed(2).replace('.', ',') : v.toFixed(2));
    const text = (v) => { const x = String(v); return '"' + (/^[=+\-@\t\r]/.test(x) ? "'" : '') + x.replace(/"/g, '""') + '"'; };
    const cell = (v) => (typeof v === 'number' || v === null ? (v === null ? text(none()) : n(v)) : text(v));
    const rows = [[t('Kâr zarar tablosu', 'Profit statement', 'Gewinnübersicht'), t('Son ' + Math.round(s.days) + ' gün', 'Last ' + Math.round(s.days) + ' days', 'Letzte ' + Math.round(s.days) + ' Tage') + ', ' + new Date().toLocaleDateString(locale())], ['', s.currency, t('Net satışın yüzdesi', 'Share of net sales', 'Anteil am Nettoumsatz')]]
      .concat(s.lines.map((l) => [L[l.key], l.amount, l.share_pct === null ? '' : l.share_pct]), [['']], S.d.fixed_costs.map((f) => [f.name, f.amount, f.currency + ', ' + E[f.every]]), [['']], notes(s).map((x) => [x]));
    return '\ufeff' + rows.map((r) => r.map(cell).join(sep)).join('\r\n');
  }

  const DO = {
    retry: () => { S.failed = false; paint(); load(); },
    file: () => {
      if (!S.d || !S.d.statement.available) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv;charset=utf-8' }));
      a.download = t('ops-kar-zarar-', 'ops-profit-statement-', 'ops-gewinnuebersicht-') + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    edit: (id) => { const f = S.d.fixed_costs.find((x) => x.id === id); if (!f) return; S.edit = id; S.draft = { name: f.name, amount: f.amount, every: f.every }; say(''); paint(); document.getElementById('od-st-name').focus(); },
    cancel: () => { S.edit = ''; S.draft = fresh().draft; paint(); },
    delete: (id) => {
      if (S.confirm !== id) { S.confirm = id; paint(); const b = document.querySelector('#od-st [data-st="delete"][data-id="' + id + '"]'); if (b) b.focus(); return; }
      S.confirm = '';
      send('DELETE', '/exp2/fixed-costs/' + encodeURIComponent(id), undefined, t('Gider silindi.', 'Cost deleted.', 'Kosten gelöscht.'));
    },
  };
  function bind() {
    const root = document.getElementById('od-st');
    if (!root) return;
    if (!S.asked || Date.now() - S.at > 300000) { S.asked = true; S.at = Date.now(); load(); }
    if (root.dataset.wired) return;
    root.dataset.wired = '1';
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-st]'); if (b) DO[b.dataset.st](b.dataset.id); });
    root.addEventListener('toggle', (e) => { if (e.target.id === 'od-st-costs') S.open = e.target.open; }, true);
    root.addEventListener('input', (e) => { const k = { 'od-st-name': 'name', 'od-st-amount': 'amount', 'od-st-every': 'every' }[e.target.id]; if (k) S.draft[k] = e.target.value; });
    root.addEventListener('submit', (e) => { e.preventDefault(); send('POST', '/exp2/fixed-costs', { name: S.draft.name, amount: Number(S.draft.amount), every: S.draft.every, id: S.edit }, t('Gider kaydedildi.', 'Cost saved.', 'Kosten gespeichert.')); });
  }
  document.addEventListener('ops-auth-changed', () => { S = fresh(); });
  // New store figures: read the statement again the next time it is on screen.
  document.addEventListener('ops-stores-changed', () => { S.asked = false; if (X) bind(); });
  window.OPS_STATEMENT = { render, bind };
})();

// "Ne sipariş etmeliyim?": suppliers, order rules, a budget and the purchase plan. OPS plans; it sends no order and no payment.
(function () {
  'use strict';
  const BLANK = { name: '', lead_days: '', min_amount: '', order_cost: '', default: true };
  const fresh = () => ({ d: null, busy: false, failed: false, asked: false, at: 0, edit: '', draft: null, sku: '', rule: null, set: null, confirm: '', note: '', bad: false, open: {} });
  let S = fresh(), X = null;
  const t = (a, b, c) => X.t3(a, b, c), esc = (s) => X.esc(s), $ = (id) => document.getElementById(id);
  const locale = () => ({ tr: 'tr-TR', de: 'de-DE' }[X.lang()] || 'en-US');
  const num = (n) => Number(n).toLocaleString(locale(), { maximumFractionDigits: 1 });
  const money = (n) => { const c = S.d.plan.currency; if (n === null || n === undefined) return t('maliyet bilinmiyor', 'cost unknown', 'Kosten unbekannt'); try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n); } catch (_) { return Math.round(n).toLocaleString(locale()) + ' ' + c; } };
  const supplier = (id) => S.d.supply.suppliers.find((s) => s.id === id) || {};
  const draft = () => S.draft || (S.draft = Object.assign({}, BLANK, { default: !S.d.supply.suppliers.some((s) => s.default) }));
  const settings = () => S.set || (S.set = Object.assign({ budget: '', holding_pct: '', service_level: 95 }, S.d.supply.settings));
  const input = (id, group, key, label, value, attrs) => '<label class="od-field"><span>' + esc(label) + '</span><input id="' + id + '" data-sup-f="' + group + '.' + key + '" class="exp2-input"' + (attrs || ' type="number" inputmode="decimal" min="0" step="any"') + ' value="' + esc(value === undefined || value === null ? '' : value) + '"></label>';
  const btn = (act, label, kind, id, aria) => '<button type="button" class="exp2-btn ' + (kind || '') + ' exp2-btn-sm" data-sup="' + act + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + esc(label) + '</button>';
  const fold = (id, title, body) => '<details class="od-plan-why od-plan-saved" id="od-sup-' + id + '"' + (S.open[id] ? ' open' : '') + '><summary>' + esc(title) + '</summary>' + body + '</details>';

  function ruleForm(row) {
    const r = S.rule, title = row.title || row.sku_key;
    return '<form class="od-plan-fields od-sup-rule" data-sup-form="rule" aria-label="' + esc(title) + '"><label class="od-field"><span>' + esc(t('Tedarikçi', 'Supplier', 'Lieferant')) + '</span><select id="od-sup-r-supplier" data-sup-f="rule.supplier" class="exp2-select"><option value="">' + esc(t('Genel tedarikçi', 'Usual supplier', 'Üblicher Lieferant')) + '</option>' +
      S.d.supply.suppliers.map((s) => '<option value="' + esc(s.id) + '"' + (r.supplier === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select></label>' +
      input('od-sup-r-way', 'rule', 'on_order', t('Yolda olan adet', 'Already on the way', 'Bereits unterwegs'), r.on_order) + input('od-sup-r-min', 'rule', 'min_order', t('En az sipariş adedi', 'Smallest order', 'Mindestbestellung'), r.min_order) + input('od-sup-r-pack', 'rule', 'pack_size', t('Koli içi adet', 'Units per box', 'Stück pro Karton'), r.pack_size) +
      '<div class="od-btns"><button type="submit" class="exp2-btn exp2-btn-primary exp2-btn-sm">' + esc(t('Kaydet', 'Save', 'Speichern')) + '</button>' + btn('close', t('Vazgeç', 'Cancel', 'Abbrechen'), 'exp2-btn-tertiary') + '</div></form>';
  }

  function line(r, now) {
    const P = S.d.plan, cut = now && r.buy_qty < r.order_qty, bits = [];
    bits.push(t('Stokta ' + num(r.on_hand) + ', ' + num(r.days_left) + ' gün yeter', num(r.on_hand) + ' in stock, enough for ' + num(r.days_left) + ' days', num(r.on_hand) + ' auf Lager, reicht ' + num(r.days_left) + ' Tage'));
    bits.push((supplier(r.supplier).name || '') + ', ' + t('teslim ' + num(r.lead_days) + ' gün', num(r.lead_days) + ' days to deliver', 'Lieferzeit ' + num(r.lead_days) + ' Tage'));
    if (r.on_order) bits.push(t('yolda ' + num(r.on_order), num(r.on_order) + ' on the way', num(r.on_order) + ' unterwegs'));
    const warn = [];
    if (now && r.runs_out_before_delivery) warn.push(t('Teslimattan önce bitebilir' + (r.lost_sales ? ', yaklaşık ' + num(r.lost_sales) + ' satış kaçabilir' : ''), 'May run out before the delivery' + (r.lost_sales ? ', about ' + num(r.lost_sales) + ' sales at risk' : ''), 'Kann vor der Lieferung ausgehen' + (r.lost_sales ? ', etwa ' + num(r.lost_sales) + ' Verkäufe gefährdet' : '')) + '.');
    if (r.on_order_late) warn.push(t('Yoldaki ürünün teslim tarihi geçti, hesaba katılmadı. Geldiyse adedi sil.', 'The goods on the way are overdue and were not counted. Clear the number if they arrived.', 'Die Lieferung ist überfällig und nicht eingerechnet. Falls sie da ist, Menge löschen.'));
    if (cut) warn.push(r.unit_cost === null ? t('Maliyeti bilinmediği için bütçeye alınamadı.', 'Left out of the budget because its cost is unknown.', 'Ohne bekannte Kosten nicht im Budget.')
      : r.kept_per_unit !== null && r.kept_per_unit <= 0 ? t('Her satışta zarar ettiği için bütçeden pay almadı.', 'Gets no budget because every sale loses money.', 'Kein Budget, weil jeder Verkauf Verlust bringt.')
      : t('Bütçe yetmediği için ' + num(r.order_qty) + ' yerine.', 'Instead of ' + num(r.order_qty) + ', because the budget is short.', 'Statt ' + num(r.order_qty) + ', weil das Budget nicht reicht.'));
    const qty = now ? r.buy_qty : r.order_qty, cost = now ? r.buy_cost : r.order_cost, key = r.sku_key;
    return '<li data-sup-row="' + esc(key) + '"><div class="od-grow"><b>' + esc(r.title || key) + '</b><small>' + esc(bits.join('. ') + '.') + '</small>' + warn.map((w) => '<small class="od-sup-warn">' + esc(w) + '</small>').join('') + '</div>' +
      '<div class="od-sup-qty"><b>' + esc(t(num(qty) + ' adet', num(qty) + ' units', num(qty) + ' Stück')) + '</b><small>' + esc((now ? '' : t(num(r.order_in_days) + ' gün sonra, ', 'in ' + num(r.order_in_days) + ' days, ', 'in ' + num(r.order_in_days) + ' Tagen, ')) + money(cost) + (r.cost_estimated && cost !== null ? t(' (tahmini)', ' (estimate)', ' (geschätzt)') : '')) + '</small></div>' +
      btn('rule', t('Kurallar', 'Rules', 'Regeln'), '', key, t('Sipariş kuralları: ', 'Order rules: ', 'Bestellregeln: ') + (r.title || key)) + (S.sku === key ? ruleForm(r) : '') + '</li>';
  }

  function notes(P) {
    const L = P.left_out;
    return [
      L.no_supplier && t(L.no_supplier + ' üründe tedarikçi seçilmedi, plana girmedi.', L.no_supplier + ' products have no supplier and are not in the plan.', L.no_supplier + ' Produkte ohne Lieferant fehlen im Plan.'),
      L.stock_unknown && t(L.stock_unknown + ' üründe stok bilinmiyor.', 'Stock is unknown for ' + L.stock_unknown + ' products.', 'Bei ' + L.stock_unknown + ' Produkten ist der Bestand unbekannt.'),
      L.short_history && t(L.short_history + ' üründe satış geçmişi yetersiz.', L.short_history + ' products have too little sales history.', L.short_history + ' Produkte haben zu wenig Verlauf.'),
      P.cost_unknown && t(P.cost_unknown + ' ürünün maliyeti bilinmiyor, toplam tutara girmedi.', 'The cost of ' + P.cost_unknown + ' products is unknown and not in the total.', 'Bei ' + P.cost_unknown + ' Produkten fehlen die Kosten, sie sind nicht in der Summe.'),
      P.shelf_cost_unknown && t('Raftaki ' + P.shelf_cost_unknown + ' ürünün maliyeti bilinmiyor.', P.shelf_cost_unknown + ' products on the shelf have no known cost.', P.shelf_cost_unknown + ' Produkte im Regal ohne bekannte Kosten.'),
      P.budget_other_currency && t('Bütçe başka bir para biriminde girilmiş, kullanılmadı.', 'The budget was entered in another currency and is not used.', 'Das Budget ist in einer anderen Währung und wird nicht verwendet.'),
      P.only_first && t('Yalnızca ilk ' + P.only_first + ' ürün hesaplandı.', 'Only the first ' + P.only_first + ' products are planned.', 'Nur die ersten ' + P.only_first + ' Produkte sind geplant.'),
      t('Adet; teslim süresindeki satışı, bir yedek payı ve sonraki 30 günü (sipariş ve saklama maliyeti girildiyse en ucuz parti büyüklüğünü) kapsar. Sezon, kampanya ve raf ömrü dahil değildir.', 'Quantities cover sales during delivery, a reserve and the next 30 days (or the cheapest lot, once order and storage costs are entered). Season, campaigns and shelf life are not included.', 'Die Menge deckt Verkäufe während der Lieferzeit, eine Reserve und die nächsten 30 Tage (oder die günstigste Losgröße, wenn Bestell- und Lagerkosten bekannt sind). Saison, Aktionen und Haltbarkeit fehlen.'),
      P.over_budget && t('Bütçe önce, harcanan paraya göre en çok kazandıran ürünlere verilir.', 'The budget goes first to the products that earn most for each unit of money spent.', 'Das Budget geht zuerst an Produkte mit dem höchsten Ertrag je eingesetztem Betrag.'),
    ].filter(Boolean);
  }

  function supplierForm() {
    const D = draft(), c = S.d.plan.currency;
    return '<form class="od-plan-fields" data-sup-form="supplier">' + input('od-sup-name', 'draft', 'name', t('Tedarikçi adı', 'Supplier name', 'Name des Lieferanten'), D.name, ' maxlength="60" required autocomplete="off"') +
      input('od-sup-lead', 'draft', 'lead_days', t('Teslim süresi (gün)', 'Delivery time (days)', 'Lieferzeit (Tage)'), D.lead_days, ' type="number" inputmode="decimal" min="1" max="365" step="any" required') +
      input('od-sup-min', 'draft', 'min_amount', t('En az sipariş tutarı', 'Smallest order value', 'Mindestbestellwert') + ' (' + c + ')', D.min_amount) + input('od-sup-cost', 'draft', 'order_cost', t('Sipariş başına kargo ve işlem', 'Shipping and handling per order', 'Versand und Aufwand je Bestellung') + ' (' + c + ')', D.order_cost) +
      '<label class="od-sup-check"><input type="checkbox" id="od-sup-default" data-sup-f="draft.default"' + (D.default ? ' checked' : '') + '><span>' + esc(t('Başka tedarikçisi olmayan ürünler bundan gelir', 'Products without another supplier come from here', 'Produkte ohne anderen Lieferanten kommen von hier')) + '</span></label>' +
      '<div class="od-btns"><button type="submit" class="exp2-btn exp2-btn-primary"' + (S.busy ? ' disabled' : '') + '>' + esc(S.edit ? t('Kaydet', 'Save', 'Speichern') : t('Tedarikçiyi ekle', 'Add supplier', 'Lieferant hinzufügen')) + '</button>' + (S.edit ? btn('cancel', t('Vazgeç', 'Cancel', 'Abbrechen'), 'exp2-btn-tertiary') : '') + '</div></form>';
  }

  function settingsForm() {
    const V = settings(), c = S.d.plan.currency;
    return '<form class="od-plan-fields" data-sup-form="settings">' + input('od-sup-budget', 'set', 'budget', t('Bu sipariş için bütçem', 'My budget for this order', 'Mein Budget für diese Bestellung') + ' (' + c + ')', V.budget) +
      input('od-sup-hold', 'set', 'holding_pct', t('Stok tutmanın yıllık maliyeti (%)', 'Yearly cost of keeping stock (%)', 'Jährliche Lagerkosten (%)'), V.holding_pct) +
      '<label class="od-field"><span>' + esc(t('Stoksuz kalmama hedefi', 'How often stock should last', 'Wie oft der Bestand reichen soll')) + '</span><select id="od-sup-level" data-sup-f="set.service_level" class="exp2-select">' + [90, 95, 98].map((v) => '<option value="' + v + '"' + (Number(V.service_level) === v ? ' selected' : '') + '>' + esc(t('100 teslimatın ' + v + ' tanesinde', 'in ' + v + ' of 100 deliveries', 'bei ' + v + ' von 100 Lieferungen')) + '</option>').join('') + '</select></label>' +
      '<div class="od-btns"><button type="submit" class="exp2-btn exp2-btn-primary"' + (S.busy ? ' disabled' : '') + '>' + esc(t('Uygula', 'Apply', 'Anwenden')) + '</button></div></form>';
  }

  function body() {
    if (S.failed) return '<div role="alert" class="od-plan-bad"><p>' + esc(t('Sipariş planı şu anda okunamadı.', 'The purchase plan could not be read right now.', 'Der Bestellplan ist gerade nicht lesbar.')) + '</p>' + btn('retry', t('Yeniden dene', 'Try again', 'Erneut versuchen')) + '</div>';
    if (!S.d) return '<div aria-busy="true"><div class="exp2-skeleton" style="width:70%"></div><div class="exp2-skeleton" style="width:50%"></div></div>';
    const P = S.d.plan, list = S.d.supply.suppliers, buying = P.order_now.filter((r) => r.buy_qty > 0).length;
    if (!P.available) return '<p class="od-note">' + esc(t('Mağazanı bağladığında sipariş planın burada açılır.', 'Your purchase plan opens here once a store is connected.', 'Der Bestellplan erscheint, sobald ein Shop verbunden ist.')) + '</p>';
    const said = '<p class="od-plan-note' + (S.bad ? ' bad' : '') + '" role="' + (S.bad ? 'alert' : 'status') + '">' + esc(S.note) + '</p>';
    if (!list.length) return '<p class="od-plan-line">' + esc(t('Ürünlerin ne kadar sürede geldiğini yaz; OPS ne zaman, kaç adet ve ne kadarlık sipariş gerektiğini hesaplasın.', 'Enter how long your goods take to arrive, and OPS works out when to order, how many and for how much.', 'Geben Sie die Lieferzeit ein, und OPS berechnet Zeitpunkt, Menge und Betrag der Bestellung.')) + '</p>' + supplierForm() + said;
    const head = P.order_now.length ? t('Bugün ' + buying + ' ürün için ' + money(P.total) + ' sipariş', 'Order ' + buying + ' products today for ' + money(P.total), 'Heute ' + buying + ' Produkte für ' + money(P.total) + ' bestellen') : t('Bugün sipariş gerekmiyor', 'Nothing to order today', 'Heute ist keine Bestellung nötig');
    const facts = [
      P.over_budget && [t('Gereken toplam', 'Needed in total', 'Insgesamt nötig'), money(P.needed)], P.budget !== null && [t('Bütçen', 'Your budget', 'Ihr Budget'), money(P.budget)],
      [t('Raftaki ürünlerin maliyeti', 'Cost of goods on the shelf', 'Warenwert im Regal'), money(P.cash_on_shelf)], P.total > 0 && [t('Sipariş sonrası bağlı para', 'Tied up after this order', 'Gebunden nach der Bestellung'), money(P.cash_on_shelf + P.total)],
      P.days_tied !== null && [t('Siparişin yarısı satılana kadar', 'Until half of it is sold', 'Bis die Hälfte verkauft ist'), t('yaklaşık ' + num(P.days_tied) + ' gün', 'about ' + num(P.days_tied) + ' days', 'etwa ' + num(P.days_tied) + ' Tage')],
    ].filter(Boolean);
    const short = P.suppliers.filter((s) => s.missing_to_minimum).map((s) => '<p class="od-plan-line od-sup-warn">' + esc(t(supplier(s.id).name + ': en az sipariş tutarına ' + money(s.missing_to_minimum) + ' eksik.', supplier(s.id).name + ': ' + money(s.missing_to_minimum) + ' short of the smallest order value.', supplier(s.id).name + ': ' + money(s.missing_to_minimum) + ' unter dem Mindestbestellwert.')) + '</p>').join('');
    const planned = P.order_now.concat(P.order_later).map((r) => r.sku_key), rest = X.live().filter((s) => s.units_sold > 0 && !planned.includes(s.sku_key));
    return '<h3 class="od-plan-verdict" role="status">' + esc(head) + '</h3><dl class="od-sup-facts">' + facts.map((f) => '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>').join('') + '</dl>' + short +
      (P.order_now.length ? '<div class="od-plan-saved"><ul>' + P.order_now.map((r) => line(r, true)).join('') + '</ul></div>' : '') +
      (P.later_count ? fold('later', t('Sırada bekleyenler', 'Coming up next', 'Als Nächstes') + ': ' + P.later_count, '<ul>' + P.order_later.map((r) => line(r, false)).join('') + '</ul>') : '') +
      (rest.length ? fold('rest', t('Diğer ürünlerin kuralları', 'Rules of other products', 'Regeln anderer Produkte') + ': ' + rest.length, '<ul>' + rest.map((r) => '<li data-sup-row="' + esc(r.sku_key) + '"><div class="od-grow"><b>' + esc(r.title || r.sku_key) + '</b></div>' + btn('rule', t('Kurallar', 'Rules', 'Regeln'), '', r.sku_key, t('Sipariş kuralları: ', 'Order rules: ', 'Bestellregeln: ') + (r.title || r.sku_key)) + (S.sku === r.sku_key ? ruleForm(r) : '') + '</li>').join('') + '</ul>') : '') +
      fold('settings', t('Bütçe ve hedefler', 'Budget and targets', 'Budget und Ziele'), settingsForm()) +
      fold('suppliers', t('Tedarikçilerin', 'Your suppliers', 'Ihre Lieferanten') + ': ' + list.length, '<ul>' + list.map((s) => '<li><div class="od-grow"><b>' + esc(s.name) + '</b><small>' + esc(t(num(s.lead_days) + ' günde teslim', num(s.lead_days) + ' days to deliver', num(s.lead_days) + ' Tage Lieferzeit') + (s.default ? '. ' + t('Genel tedarikçin', 'Your usual supplier', 'Ihr üblicher Lieferant') : '') + '.') + '</small></div>' +
        btn('edit', t('Düzelt', 'Edit', 'Ändern'), '', s.id, t('Düzelt: ', 'Edit: ', 'Ändern: ') + s.name) + btn('delete', S.confirm === s.id ? t('Evet, sil', 'Yes, delete', 'Ja, löschen') : t('Sil', 'Delete', 'Löschen'), 'exp2-btn-tertiary', s.id, (S.confirm === s.id ? t('Evet, sil: ', 'Yes, delete: ', 'Ja, löschen: ') : t('Sil: ', 'Delete: ', 'Löschen: ')) + s.name) + '</li>').join('') + '</ul>' + supplierForm()) +
      said + '<ul class="od-st-notes">' + notes(P).map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>';
  }

  function render(x) {
    X = x;
    return '<section class="exp2-card od-plan od-st od-sup" id="od-sup" aria-labelledby="od-sup-h"><div class="od-section-head"><div class="od-grow"><h2 id="od-sup-h">' + esc(t('Ne sipariş etmeliyim?', 'What should I order?', 'Was soll ich bestellen?')) + '</h2><p>' + esc(t('OPS yalnızca plan yapar, tedarikçine hiçbir şey göndermez.', 'OPS only plans. Nothing is sent to your supplier.', 'OPS plant nur. An Ihren Lieferanten wird nichts gesendet.')) + '</p></div>' + btn('file', t('Taslağı indir', 'Download draft', 'Entwurf laden')) + '</div><div id="od-sup-body">' + body() + '</div></section>';
  }
  function paint() {
    const el = $('od-sup-body');
    if (!el) return;
    const act = document.activeElement, id = act && el.contains(act) ? act.id : '';
    el.innerHTML = body();
    const file = document.querySelector('#od-sup [data-sup="file"]');
    if (file) file.hidden = !(S.d && S.d.plan.order_now.length);
    if (id && $(id)) $(id).focus({ preventScroll: true });
  }
  const say = (text, bad) => { S.note = text; S.bad = Boolean(bad); };

  async function load() {
    const mine = S;
    try { const d = await X.apiGet('/exp2/supply'); if (mine !== S) return; S.d = d; S.failed = false; } catch (e) { if (mine !== S) return; if (e && e.code === 'cancelled') { S.asked = false; return; } S.failed = true; }
    paint();
  }
  async function send(method, path, data, done, after) {
    if (S.busy) return;
    const mine = S;
    S.busy = true;
    try {
      const d = await X.apiSend(method, '/exp2/supply/' + path, data);
      if (mine !== S) return;
      S.d = d; after(); say(done);
      if (window.opsRefreshProfit) window.opsRefreshProfit(); // the same quantity on every other screen
    } catch (e) {
      if (mine !== S || (e && e.code === 'cancelled')) return;
      say(e && e.status === 400 ? t('Bir değer eksik ya da olamayacak kadar büyük veya küçük.', 'A value is missing, too large or too small.', 'Ein Wert fehlt oder ist zu groß oder zu klein.')
        : e && e.status === 409 ? t('Daha fazla kayıt saklanamıyor.', 'No more entries can be kept.', 'Mehr Einträge sind nicht möglich.')
        : t('Kaydedilemedi. Yazdıkların duruyor, yeniden deneyebilirsin.', 'Not saved. What you typed is kept, you can try again.', 'Nicht gespeichert. Ihre Eingaben bleiben, versuchen Sie es erneut.'), true);
      if (e && e.code === 'unconfirmed') load();
    }
    S.busy = false;
    paint();
  }
  const saved = () => t('Kaydedildi, plan yenilendi.', 'Saved. The plan is up to date.', 'Gespeichert. Der Plan ist aktuell.');
  const FORM = {
    supplier: () => send('POST', 'suppliers', Object.assign({ id: S.edit }, draft()), saved(), () => { S.edit = ''; S.draft = null; }),
    settings: () => send('POST', 'settings', settings(), saved(), () => { S.set = null; }),
    rule: () => send('POST', 'products', Object.assign({ sku_key: S.sku }, S.rule), saved(), () => { S.sku = ''; S.rule = null; }),
  };
  const DO = {
    retry: () => { S.failed = false; paint(); load(); },
    close: () => { S.sku = ''; S.rule = null; paint(); },
    cancel: () => { S.edit = ''; S.draft = null; paint(); },
    rule: (key) => { if (S.sku === key) return DO.close(); S.sku = key; S.rule = Object.assign({ supplier: '', on_order: '', min_order: '', pack_size: '' }, S.d.supply.products[key]); paint(); $('od-sup-r-supplier').focus(); },
    edit: (id) => { S.edit = id; S.draft = Object.assign({}, BLANK, supplier(id)); say(''); paint(); $('od-sup-name').focus(); },
    delete: (id) => {
      if (S.confirm !== id) { S.confirm = id; paint(); const b = document.querySelector('#od-sup [data-sup="delete"][data-id="' + id + '"]'); if (b) b.focus(); return; }
      S.confirm = '';
      send('DELETE', 'suppliers/' + encodeURIComponent(id), undefined, t('Tedarikçi silindi.', 'Supplier deleted.', 'Lieferant gelöscht.'), () => { if (S.edit === id) { S.edit = ''; } S.draft = null; });
    },
    // One file, grouped by supplier, for the owner to check and send.
    file: () => {
      if (!S.d) return;
      const P = S.d.plan, comma = X.lang() !== 'en', n = (v) => (v === null || v === undefined ? t('Bilinmiyor', 'Unknown', 'Unbekannt') : comma ? String(v).replace('.', ',') : String(v));
      const cell = (v) => { const x = String(v); return '"' + (/^[=+\-@\t\r]/.test(x) ? "'" : '') + x.replace(/"/g, '""') + '"'; };
      const rows = [[t('Sipariş taslağı', 'Order draft', 'Bestellentwurf'), t('Gönderilmedi, önce kontrol et', 'Not sent, check it first', 'Nicht gesendet, bitte zuerst prüfen'), new Date().toLocaleDateString(locale())]];
      P.suppliers.forEach((s) => {
        rows.push([''], [t('Tedarikçi', 'Supplier', 'Lieferant'), supplier(s.id).name || ''], [t('Ürün', 'Product', 'Produkt'), t('Stok kodu', 'Stock code', 'Artikelnummer'), t('Adet', 'Units', 'Menge'), t('Birim maliyet', 'Unit cost', 'Stückkosten') + ' (' + P.currency + ')', t('Toplam', 'Total', 'Summe') + ' (' + P.currency + ')']);
        P.order_now.filter((r) => r.supplier === s.id && r.buy_qty > 0).forEach((r) => rows.push([r.title, r.sku || '', n(r.buy_qty), n(r.unit_cost), n(r.buy_cost)]));
        rows.push([t('Toplam', 'Total', 'Summe'), '', '', '', n(s.amount)]);
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((x) => x.map(cell).join(comma ? ';' : ',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = t('ops-siparis-plani-', 'ops-purchase-plan-', 'ops-bestellplan-') + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  };
  function bind() {
    const root = $('od-sup');
    if (!root) return;
    const file = root.querySelector('[data-sup="file"]');
    file.hidden = !(S.d && S.d.plan.order_now.length);
    if (!S.asked || Date.now() - S.at > 300000) { S.asked = true; S.at = Date.now(); load(); }
    if (root.dataset.wired) return;
    root.dataset.wired = '1';
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-sup]'); if (b) DO[b.dataset.sup](b.dataset.id); });
    root.addEventListener('toggle', (e) => { if (e.target.id.startsWith('od-sup-')) S.open[e.target.id.slice(7)] = e.target.open; }, true);
    const typed = (e) => { const f = e.target.dataset && e.target.dataset.supF; if (!f) return; const [group, key] = f.split('.'); ({ draft: draft, set: settings, rule: () => S.rule || {} })[group]()[key] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; };
    root.addEventListener('input', typed);
    root.addEventListener('change', typed);
    root.addEventListener('submit', (e) => { e.preventDefault(); FORM[e.target.dataset.supForm](); });
  }
  document.addEventListener('ops-auth-changed', () => { S = fresh(); });
  document.addEventListener('ops-stores-changed', () => { S.asked = false; if (X) bind(); });
  document.addEventListener('ops-language-change', () => { S.asked = false; });
  window.OPS_SUPPLY = { render, bind };
})();

// The orders behind the profit statement: what each one added, at which rate, and which part is an estimate.
(function () {
  'use strict';
  const fresh = () => ({ d: null, show: 'all', page: 1, open: false, busy: false, failed: false, stale: false, note: '', bad: false });
  let S = fresh(), X = null, seq = 0;
  const t = (a, b, c) => X.t3(a, b, c), esc = (s) => X.esc(s), $ = (id) => document.getElementById(id);
  const locale = () => ({ tr: 'tr-TR', de: 'de-DE' }[X.lang()] || 'en-US');
  const none = () => t('Bilinmiyor', 'Unknown', 'Unbekannt');
  const money = (n, c) => { try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol' }).format(n); } catch (_) { return Number(n).toFixed(2) + ' ' + c; } };
  const day = (d) => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : t('Tarihi yok', 'No date', 'Ohne Datum'));
  const SHOW = () => ({ all: t('Hepsi', 'All', 'Alle'), refunds: t('İadeler', 'Refunds', 'Erstattungen'), guessed: t('Tahmin içerenler', 'With estimates', 'Mit Schätzungen'), loss: t('Zarar edenler', 'At a loss', 'Mit Verlust'), currency: t('Başka para birimi', 'Other currency', 'Andere Währung') });
  const STATE = () => ({ sold: t('Satıldı', 'Sold', 'Verkauft'), partly_refunded: t('Kısmen iade edildi', 'Partly refunded', 'Teilweise erstattet'), refunded: t('Tamamı iade ya da iptal', 'Fully refunded or cancelled', 'Voll erstattet oder storniert') });
  const COL = () => ({ gross: t('Brüt satış', 'Gross sales', 'Bruttoumsatz'), refund: t('İade', 'Refund', 'Erstattung'), net: t('Net satış', 'Net sales', 'Nettoumsatz'), cogs: t('Ürün maliyeti', 'Product costs', 'Warenkosten'), shipping: t('Kargo', 'Shipping', 'Versand'), fees: t('Ödeme ve pazaryeri kesintisi', 'Payment and marketplace fees', 'Zahlungs- und Marktplatzgebühren'), kept: t('Reklamdan önce kalan', 'Left before ads', 'Bleibt vor Werbung') });
  const COST = ['refund', 'cogs', 'shipping', 'fees'];
  const SOURCE = (r) => (r.rate_source === 'ecb' ? t('Avrupa Merkez Bankası, sipariş günü ya da önceki iş günü', 'European Central Bank, day of the order or the last banking day before', 'Europäische Zentralbank, Bestelltag oder letzter Bankarbeitstag davor') : t('Shopify, sipariş anındaki kur', 'Shopify, rate at the time of the order', 'Shopify, Kurs zum Zeitpunkt der Bestellung'));
  const rate = (r, c) => '1 ' + r.paid_currency + ' = ' + Number(r.rate).toLocaleString(locale(), { maximumSignificantDigits: 6 }) + ' ' + c;
  const guess = (r, c) => [
    r.cost_guessed && t('Ürün maliyeti tahmini.', 'Product costs are estimated.', 'Warenkosten sind geschätzt.'),
    r.shipping_basis === 'assumed' && t('Kargo maliyeti bilinmiyor, alıcının ödediği tutar kullanıldı.', 'The shipping cost is unknown; what the buyer paid is used.', 'Versandkosten unbekannt; es gilt, was der Käufer gezahlt hat.'),
    r.shipping_basis === 'unknown' && t('Kargo maliyeti bilinmiyor ve düşülmedi.', 'The shipping cost is unknown and not deducted.', 'Versandkosten unbekannt und nicht abgezogen.'),
    r.returned_units > 0 && (r.lost_units === null ? t(r.returned_units + ' ürün iade edildi. Stoğa dönüp dönmediği okunamadı, maliyeti giderde bırakıldı.', r.returned_units + ' units were refunded. Whether they went back into stock is unknown, so their cost was left in.', r.returned_units + ' Einheiten erstattet. Ob sie ins Lager zurückkamen, ist unbekannt; ihre Kosten blieben drin.')
      : r.lost_units ? t(r.returned_units + ' ürün iade edildi, ' + r.lost_units + ' tanesi stoğa dönmedi ve maliyeti giderde kaldı.', r.returned_units + ' units were refunded; ' + r.lost_units + ' did not go back into stock and stay in the costs.', r.returned_units + ' Einheiten erstattet; ' + r.lost_units + ' kamen nicht ins Lager zurück und bleiben in den Kosten.')
      : t(r.returned_units + ' ürün iade edildi ve stoğa döndü, maliyeti giderden çıkarıldı.', r.returned_units + (r.returned_units === 1 ? ' unit was refunded and is' : ' units were refunded and are') + ' back in stock, so the cost was taken out.', r.returned_units + (r.returned_units === 1 ? ' Einheit erstattet und wieder' : ' Einheiten erstattet und wieder') + ' im Lager, die Kosten sind abgezogen.')),
    r.state === 'refunded' && r.lost_units > 0 && t(r.lost_units + ' ürün stoğa dönmedi. Maliyeti olan ' + money(r.cogs, c) + ' giderde kaldı.', r.lost_units + ' units did not go back into stock. Their cost of ' + money(r.cogs, c) + ' stays in the costs.', r.lost_units + ' Einheiten kamen nicht ins Lager zurück. Ihre Kosten von ' + money(r.cogs, c) + ' bleiben in den Ausgaben.'),
    r.state !== 'sold' && r.channel === 'shopify' && r.fees > 0 && t('Ödeme komisyonu iadede geri verilmez, giderde kaldı.', 'The payment fee is not returned with a refund and stays in the costs.', 'Die Zahlungsgebühr wird bei Erstattung nicht zurückgezahlt und bleibt in den Kosten.'),
    r.fees_basis === 'stated' && t('Ödeme komisyonu Shopify’ın bildirdiği gerçek tutardır.', 'The payment fee is the actual amount stated by Shopify.', 'Die Zahlungsgebühr ist der von Shopify genannte tatsächliche Betrag.'),
    r.fees_basis === 'assumed' && t('Ödeme komisyonu tahmindir: Shopify bu siparişte gerçek kesinti bildirmedi.', 'The payment fee is an estimate: Shopify stated no actual fee for this order.', 'Die Zahlungsgebühr ist geschätzt: Shopify nannte für diese Bestellung keine tatsächliche Gebühr.'),
    r.tax === null && t('Satış vergisi bildirilmedi, tutarın içinde olabilir.', 'Sales tax was not stated and may be inside the amount.', 'Umsatzsteuer nicht angegeben, sie kann im Betrag stecken.'),
  ].filter(Boolean);

  function item(r, c) {
    const L = COL(), line = (k, v) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>', notes = guess(r, c);
    const keys = Object.keys(L).filter((k) => r.state !== 'refunded' || !['cogs', 'shipping', 'fees', 'kept'].includes(k) || r[k]);
    return '<li><details><summary><span class="od-grow"><b>' + esc(r.ref) + '</b><small>' + esc(day(r.day) + ', ' + r.channel.charAt(0).toUpperCase() + r.channel.slice(1) + ', ' + STATE()[r.state]) + '</small></span><span class="od-ord-sum"><b>' + esc(money(r.net, c)) + '</b><small>' + esc(r.state === 'refunded' ? t('para geri verildi', 'money returned', 'Geld zurückgezahlt') : t('kalan ', 'left ', 'bleibt ') + (notes.length && r.cost_guessed ? '≈ ' : '') + money(r.kept, c)) + '</small></span></summary><dl>' +
      keys.map((k) => line(L[k], money(COST.includes(k) && r[k] ? -r[k] : r[k], c))).join('') +
      line(t('Satış vergisi (satışa dahil değil)', 'Sales tax (not in sales)', 'Umsatzsteuer (nicht im Umsatz)'), r.tax === null ? none() : money(r.tax, c)) +
      (r.gift_cards ? line(t('Hediye kartı (satış sayılmaz)', 'Gift cards (not a sale)', 'Geschenkkarten (kein Umsatz)'), money(r.gift_cards, c)) : '') +
      (r.paid_currency ? line(t('Alıcının ödediği', 'What the buyer paid', 'Vom Käufer gezahlt'), r.paid_amount === null ? none() : money(r.paid_amount, r.paid_currency)) + line(t('Kur', 'Rate', 'Kurs'), r.rate === null ? none() : rate(r, c)) : '') + '</dl>' +
      (r.paid_currency && r.rate !== null ? '<p>' + esc(t('Kurun kaynağı: ', 'Source of the rate: ', 'Quelle des Kurses: ') + SOURCE(r)) + '</p>' : '') + notes.map((n) => '<p>' + esc(n) + '</p>').join('') + '</details></li>';
  }

  function body() {
    if (S.failed) return '<div role="alert" class="od-plan-bad"><p>' + esc(t('Siparişler şu anda okunamadı.', 'The orders could not be read right now.', 'Die Bestellungen sind gerade nicht lesbar.')) + '</p><button type="button" class="exp2-btn exp2-btn-sm" data-ord="retry">' + esc(t('Yeniden dene', 'Try again', 'Erneut versuchen')) + '</button></div>';
    if (!S.d) return '<div aria-busy="true"><div class="exp2-skeleton" style="width:70%"></div><div class="exp2-skeleton" style="width:50%"></div></div>';
    const d = S.d, c = d.currency, names = SHOW();
    if (!d.available || !d.orders) return '<p class="od-note">' + esc(t('Henüz sipariş yok.', 'No orders yet.', 'Noch keine Bestellungen.')) + '</p>';
    const N = (n) => Number(n).toLocaleString(locale());
    const facts = [
      d.matches_statement ? t('Bu ' + N(d.orders) + ' siparişin toplamı yukarıdaki tabloyla kuruşu kuruşuna aynı.', 'These ' + N(d.orders) + ' orders add up to the statement above, to the cent.', 'Diese ' + N(d.orders) + ' Bestellungen ergeben genau die Übersicht oben.')
        : t('Siparişlerin toplamı tabloyla tutmuyor. Fark: ', 'The orders do not add up to the statement. Difference: ', 'Die Bestellungen ergeben nicht die Übersicht. Abweichung: ') + Object.keys(d.gaps).map((k) => COL()[k] + ' ' + money(d.gaps[k], c)).join(', ') + '.',
      d.shipping_unknown && t(N(d.shipping_unknown) + ' siparişin kargo maliyeti bilinmiyor ve düşülmedi.', 'Shipping costs are unknown for ' + N(d.shipping_unknown) + ' orders and not deducted.', 'Bei ' + N(d.shipping_unknown) + ' Bestellungen sind Versandkosten unbekannt und nicht abgezogen.'),
      d.fully_refunded && t('Toplam ' + N(d.orders) + ' sipariş var, ' + N(d.orders - d.fully_refunded) + ' tanesi iade edilmedi.', N(d.orders) + ' orders in total, ' + N(d.orders - d.fully_refunded) + ' not refunded.', N(d.orders) + ' Bestellungen insgesamt, ' + N(d.orders - d.fully_refunded) + ' nicht erstattet.') + (d.partly_refunded ? ' ' + t('Bunların ' + N(d.partly_refunded) + ' tanesinde paranın bir kısmı geri verildi.', 'Part of the money was returned for ' + N(d.partly_refunded) + ' of these.', 'Bei ' + N(d.partly_refunded) + ' davon wurde ein Teil erstattet.') : ''),
      d.tax_unknown && t(N(d.tax_unknown) + ' siparişin satış vergisi bilinmiyor.', 'Sales tax is unknown for ' + N(d.tax_unknown) + ' orders.', 'Bei ' + N(d.tax_unknown) + ' Bestellungen ist die Umsatzsteuer unbekannt.'),
      d.fully_refunded && t('Tamamı iade edilen ' + N(d.fully_refunded) + ' siparişin kargo masrafı tabloda yok, gerçek kâr biraz daha düşük olabilir.', 'Shipping costs of ' + N(d.fully_refunded) + ' fully refunded orders are not in the statement, so the real profit may be a little lower.', 'Versandkosten von ' + N(d.fully_refunded) + ' voll erstatteten Bestellungen fehlen in der Übersicht; der echte Gewinn kann etwas niedriger sein.'),
    ].filter(Boolean);
    const chips = Object.keys(names).filter((k) => k === 'all' || d.counts[k] || k === S.show).map((k) => '<button type="button" id="od-ord-' + k + '" class="exp2-btn exp2-btn-sm" data-ord="show" data-id="' + k + '" aria-pressed="' + (k === S.show) + '">' + esc(names[k] + ' (' + N(d.counts[k]) + ')') + '</button>').join('');
    return '<ul class="od-st-notes">' + facts.map((f) => '<li>' + esc(f) + '</li>').join('') + '</ul><div class="od-btns od-ord-chips" role="group" aria-label="' + esc(t('Hangi siparişler?', 'Which orders?', 'Welche Bestellungen?')) + '">' + chips + '</div>' +
      '<p class="od-plan-line">' + esc(t(N(d.count) + ' sipariş, net satış ' + money(d.totals.net, c) + ', reklamdan önce kalan ' + money(d.totals.kept, c) + '.', N(d.count) + ' orders, net sales ' + money(d.totals.net, c) + ', left before ads ' + money(d.totals.kept, c) + '.', N(d.count) + ' Bestellungen, Nettoumsatz ' + money(d.totals.net, c) + ', bleibt vor Werbung ' + money(d.totals.kept, c) + '.')) + '</p>' +
      '<ul class="od-ord-list"' + (S.busy ? ' aria-busy="true"' : '') + '>' + d.rows.map((r) => item(r, c)).join('') + '</ul>' +
      '<div class="od-btns od-ord-foot">' + (d.pages > 1 ? '<button type="button" id="od-ord-prev" class="exp2-btn exp2-btn-sm" data-ord="prev"' + (d.page > 1 ? '' : ' disabled') + '>' + esc(t('Daha yeni', 'Newer', 'Neuere')) + '</button><span>' + esc(d.page + ' / ' + d.pages) + '</span><button type="button" id="od-ord-next" class="exp2-btn exp2-btn-sm" data-ord="next"' + (d.page < d.pages ? '' : ' disabled') + '>' + esc(t('Daha eski', 'Older', 'Ältere')) + '</button>' : '') +
      '<button type="button" id="od-ord-file" class="exp2-btn exp2-btn-sm" data-ord="file">' + esc(t('Bu listeyi indir', 'Download this list', 'Diese Liste laden')) + '</button></div><p class="od-plan-note' + (S.bad ? ' bad' : '') + '" role="' + (S.bad ? 'alert' : 'status') + '">' + esc(S.note) + '</p>';
  }

  function render(x) {
    X = x;
    return '<section class="exp2-card od-plan od-st od-ord" id="od-ord" aria-labelledby="od-ord-h"><details id="od-ord-box"' + (S.open ? ' open' : '') + '><summary><h2 id="od-ord-h">' + esc(t('Bu rakamlar hangi siparişlerden geliyor?', 'Which orders are behind these figures?', 'Welche Bestellungen stecken dahinter?') + window.opsAllStoresNote(t)) + '</h2></summary><div id="od-ord-body">' + (S.open ? body() : '') + '</div></details></section>';
  }
  function paint() {
    const el = $('od-ord-body');
    if (!el) return;
    const act = document.activeElement, id = act && el.contains(act) ? act.id : '';
    el.innerHTML = body();
    if (!id) return;
    const next = $(id) && !$(id).disabled ? $(id) : $('od-ord-' + S.show);
    if (next) next.focus({ preventScroll: true });
  }
  async function load() {
    const mine = S, n = ++seq;
    S.busy = true;
    try {
      const d = await X.apiGet('/exp2/order-report?show=' + S.show + '&page=' + S.page);
      if (mine !== S || n !== seq) return;
      S.d = d.report; S.page = d.report.page || 1; S.failed = false; S.stale = false;
    } catch (e) {
      if (mine !== S || n !== seq) return;
      if (e && e.code === 'cancelled') { S.busy = false; S.stale = true; return; }
      S.failed = true;
    }
    S.busy = false;
    paint();
  }

  // Same rules as the statement's file: ";" and "," for Turkish and German, and no text can become a formula.
  function csv(d) {
    const comma = X.lang() !== 'en', L = COL(), c = d.currency;
    const cell = (v) => { if (typeof v === 'number') return comma ? String(v).replace('.', ',') : String(v); const x = v === null ? none() : String(v); return '"' + (/^[=+\-@\t\r]/.test(x) ? "'" : '') + x.replace(/"/g, '""') + '"'; };
    const head = [t('Sipariş', 'Order', 'Bestellung'), t('Tarih', 'Date', 'Datum'), t('Kanal', 'Channel', 'Kanal'), t('Durum', 'State', 'Status')].concat(Object.keys(L).map((k) => L[k] + ' (' + c + ')'), t('Satış vergisi', 'Sales tax', 'Umsatzsteuer') + ' (' + c + ')', t('Hediye kartı', 'Gift cards', 'Geschenkkarten') + ' (' + c + ')', t('Alıcının ödediği', 'What the buyer paid', 'Vom Käufer gezahlt'), t('Para birimi', 'Currency', 'Währung'), t('Kur', 'Rate', 'Kurs'), t('Kurun kaynağı', 'Source of the rate', 'Quelle des Kurses'), t('Tahminler', 'Estimates', 'Schätzungen'));
    const gone = (r, k) => r.state === 'refunded' && ['cogs', 'shipping', 'fees', 'kept'].includes(k) && !r[k];
    return '\ufeff' + [head].concat(d.rows.map((r) => [r.ref, r.day || '', r.channel, STATE()[r.state]].concat(Object.keys(L).map((k) => (gone(r, k) ? '' : COST.includes(k) && r[k] ? -r[k] : r[k])), r.tax, r.gift_cards, r.paid_currency ? r.paid_amount : r.paid, r.paid_currency || c, r.paid_currency ? r.rate : '', r.paid_currency ? SOURCE(r) : '', guess(r).join(' ')))).map((r) => r.map(cell).join(comma ? ';' : ',')).join('\r\n');
  }
  async function file() {
    const mine = S;
    try {
      const d = (await X.apiGet('/exp2/order-report?show=' + S.show + '&size=10000')).report;
      if (mine !== S) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv(d)], { type: 'text/csv;charset=utf-8' }));
      a.download = t('ops-siparisler-', 'ops-orders-', 'ops-bestellungen-') + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      S.bad = false;
      S.note = d.count > d.rows.length ? t('Dosyada en yeni ' + d.rows.length + ' sipariş var.', 'The file holds the newest ' + d.rows.length + ' orders.', 'Die Datei enthält die neuesten ' + d.rows.length + ' Bestellungen.') : t('Dosya indirildi.', 'File downloaded.', 'Datei geladen.');
    } catch (e) {
      if (mine !== S || (e && e.code === 'cancelled')) return;
      S.bad = true; S.note = t('Dosya hazırlanamadı, yeniden deneyebilirsin.', 'The file could not be made, you can try again.', 'Die Datei konnte nicht erstellt werden, versuchen Sie es erneut.');
    }
    paint();
  }
  const turn = (by) => { S.page += by; S.note = ''; load(); };
  const DO = { retry: () => { S.failed = false; S.d = null; paint(); load(); }, show: (id) => { S.show = id; S.page = 1; S.note = ''; load(); }, prev: () => turn(-1), next: () => turn(1), file };
  function bind() {
    const root = $('od-ord');
    if (!root) return;
    if (S.open && S.stale && !S.busy) load();
    if (root.dataset.wired) return;
    root.dataset.wired = '1';
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-ord]'); if (b && !S.busy) DO[b.dataset.ord](b.dataset.id); });
    root.addEventListener('toggle', (e) => {
      if (e.target.id !== 'od-ord-box' || e.target.open === S.open) return;
      S.open = e.target.open;
      if (S.open) { paint(); if (!S.d || S.stale) load(); }
    }, true);
  }
  document.addEventListener('ops-auth-changed', () => { S = fresh(); });
  document.addEventListener('ops-stores-changed', () => { S.stale = true; if (X) bind(); });
  window.OPS_ORDERS = { render, bind };
})();

// What customers bring over time and what a new one costs (Customers page); where the ad return comes from (Ads page).
(function () {
  'use strict';
  let X = null;
  const t = (a, b, c) => X.t3(a, b, c), esc = (s) => X.esc(s);
  const locale = () => ({ tr: 'tr-TR', de: 'de-DE' }[X.lang()] || 'en-US');
  const N = (n, d) => Number(n).toLocaleString(locale(), { maximumFractionDigits: d || 0 });
  const pct = (n) => (Number(n) / 100).toLocaleString(locale(), { style: 'percent', maximumFractionDigits: 1 });
  const money = (n, c) => { try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 }).format(n); } catch (_) { return Math.round(n) + ' ' + c; } };
  const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const month = (m) => new Date(m + '-15T12:00:00Z').toLocaleDateString(locale(), { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const soon = () => t('Henüz yetersiz veri', 'Not enough data yet', 'Noch zu wenig Daten');
  const fact = (k, v, s) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>' + (s ? '<dd class="od-cust-sub">' + esc(s) + '</dd>' : '') + '</div>';
  const people = (n) => t(N(n) + ' müşteriden', 'from ' + N(n) + ' customers', 'von ' + N(n) + ' Kunden');
  const card = (id, title, sub, inner) => '<section class="exp2-card od-plan od-st od-cust" id="' + id + '" aria-labelledby="' + id + '-h"><div class="od-section-head"><div class="od-grow"><h2 id="' + id + '-h">' + esc(title) + '</h2><p>' + esc(sub) + '</p></div></div>' + inner + '</section>';

  function costText(i, c) {
    const a = i.cac;
    if (a.value !== null) return [money(a.value, c), day(a.start) + ' – ' + day(a.end)];
    return [t('Bilinmiyor', 'Unknown', 'Unbekannt'), {
      spend_unknown: t('Reklam harcaması bu günlere ayrılamıyor.', 'Ad spend cannot be assigned to these days.', 'Werbeausgaben lassen sich diesen Tagen nicht zuordnen.'),
      no_spend: t('Bu dönemde reklam harcaması yok.', 'No ad spend in this period.', 'Keine Werbeausgaben in diesem Zeitraum.'),
      few_customers: t('En az ' + i.min_group + ' yeni müşteri gerekir.', 'It takes at least ' + i.min_group + ' new customers.', 'Es braucht mindestens ' + i.min_group + ' neue Kunden.'),
    }[a.reason] || ''];
  }
  function payText(i) {
    const p = i.payback;
    if (!p) return [t('Bilinmiyor', 'Unknown', 'Unbekannt'), ''];
    if (p.days === 0) return [t('İlk siparişte', 'With the first order', 'Mit der ersten Bestellung'), ''];
    if (p.days) return [t(p.days + ' gün içinde', 'Within ' + p.days + ' days', 'Innerhalb von ' + p.days + ' Tagen'), ''];
    return [t('İzlenen ' + p.watched_days + ' günde çıkmadı', 'Not within the ' + p.watched_days + ' days watched', 'Nicht in den beobachteten ' + p.watched_days + ' Tagen'), ''];
  }

  function customers(x) {
    X = x;
    const lp = x.live || {}, i = lp.customer_insights, c = lp.currency;
    if (!i) return '';
    const title = t('Bir müşteri zamanla ne getiriyor?', 'What does a customer bring over time?', 'Was bringt ein Kunde mit der Zeit?'), sub = t('İlk siparişten sonra gerçekten gözlenen günlerle.', 'Based on days really observed after the first order.', 'Auf Basis der wirklich beobachteten Tage nach der ersten Bestellung.');
    if (!i.available) {
      return card('od-cust', title, sub, '<p class="od-note">' + esc(i.reason === 'no_permission' ? t('Shopify müşteri izni olmadan aynı müşterinin tekrar gelip gelmediği görülemez.', 'Without Shopify’s customer permission, OPS cannot see whether the same customer came back.', 'Ohne die Kundenberechtigung von Shopify ist nicht erkennbar, ob derselbe Kunde wiederkam.')
        : i.reason === 'no_customers' ? t('Siparişlerde müşteri bilgisi yok, bu yüzden müşteri değeri bilinmiyor.', 'The orders name no customer, so customer value is unknown.', 'Die Bestellungen nennen keine Kunden, daher ist der Kundenwert unbekannt.') : t('Henüz sipariş yok.', 'No orders yet.', 'Noch keine Bestellungen.')) + '</p>');
    }
    const at = (list, d) => list.find((r) => r.days === d) || {}, r90 = at(i.repeat, 90), v90 = at(i.value, 90), cost = costText(i, c), pay = payText(i);
    const facts = '<dl class="od-sup-facts od-cust-facts">' +
      fact(t('90 gün içinde yeniden alan', 'Bought again within 90 days', 'Kaufte innerhalb von 90 Tagen erneut'), r90.pct === null ? soon() : pct(r90.pct), people(r90.customers)) +
      fact(t('Müşteri başına satış, ilk 90 gün', 'Sales per customer, first 90 days', 'Umsatz pro Kunde, erste 90 Tage'), v90.sales === null ? soon() : money(v90.sales, c), people(v90.customers)) +
      fact(t('Bundan kalan, reklamdan önce', 'What is left of it, before ads', 'Davon bleibt, vor Werbung'), v90.kept === null ? soon() : money(v90.kept, c), '') +
      fact(t('Yeni müşteri kazanma maliyeti', 'Cost of a new customer', 'Kosten pro Neukunde'), cost[0], cost[1]) +
      fact(t('Bu maliyet ne zaman çıkıyor?', 'When is that cost earned back?', 'Wann ist das wieder verdient?'), pay[0], pay[1]) + '</dl>';
    const e = i.estimate;
    const est = e ? '<p class="od-cust-est"><span class="od-state">' + esc(t('Tahmin', 'Estimate', 'Schätzung')) + '</span> ' + esc(t(
      'Son 90 günün yeni müşterileri, öncekiler gibi davranırsa ' + e.days + ' günde kişi başı ' + money(e.sales, c) + ' satış getirir. İlk siparişleri ortalama ' + money(e.first_order, c) + '.',
      'If the new customers of the last 90 days behave like earlier ones, each brings ' + money(e.sales, c) + ' of sales in ' + e.days + ' days. Their first order averages ' + money(e.first_order, c) + '.',
      'Verhalten sich die Neukunden der letzten 90 Tage wie frühere, bringt jeder ' + money(e.sales, c) + ' Umsatz in ' + e.days + ' Tagen. Die erste Bestellung liegt im Schnitt bei ' + money(e.first_order, c) + '.')) + '</p>' : '';
    const time = '<table class="od-plan-table od-cust-time"><thead><tr><th scope="col">' + esc(t('İlk siparişten sonra', 'After the first order', 'Nach der ersten Bestellung')) + '</th><th scope="col">' + esc(t('Yeniden alan', 'Bought again', 'Erneut gekauft')) + '</th><th scope="col">' + esc(t('Satış', 'Sales', 'Umsatz')) + '</th><th scope="col">' + esc(t('Kalan', 'Left', 'Bleibt')) + '</th></tr></thead><tbody>' + i.value.map((v) => {
      const r = at(i.repeat, v.days), few = v.sales === null;
      return '<tr><th scope="row">' + esc(v.days ? t(v.days + ' gün', v.days + ' days', v.days + ' Tage') : t('İlk sipariş', 'First order', 'Erste Bestellung')) + (v.customers ? '<small>' + esc(people(v.customers)) + '</small>' : '') + '</th>' + (few ? '<td colspan="3">' + esc(soon()) + '</td>' : '<td>' + esc(v.days ? pct(r.pct) : '') + '</td><td>' + esc(money(v.sales, c)) + '</td><td>' + esc(money(v.kept, c)) + '</td>') + '</tr>';
    }).join('') + '</tbody></table>';
    const wide = Math.max(1, ...i.cohorts.map((g) => g.again_pct.length)), top = Math.max(1, ...i.cohorts.flatMap((g) => g.again_pct.map((v) => v || 0)));
    const heat = '<details class="od-plan-why"><summary>' + esc(t('Aylara göre müşteri grupları', 'Customer groups by month', 'Kundengruppen nach Monat')) + '</summary><p class="od-note">' + esc(t('İlk siparişini aynı ay verenlerin yüzde kaçı sonraki aylarda yeniden aldı? Bitmemiş aylar boş kalır.', 'Of those who first ordered in the same month, how many bought again in later months? Months that are not over stay empty.', 'Wie viele der Erstkäufer eines Monats kauften in späteren Monaten erneut? Nicht beendete Monate bleiben leer.')) + '</p><div class="od-cust-scroll" tabindex="0" role="region" aria-label="' + esc(t('Aylara göre müşteri grupları', 'Customer groups by month', 'Kundengruppen nach Monat')) + '"><table class="od-cust-heat"><thead><tr><th scope="col">' + esc(t('İlk sipariş ayı', 'Month of first order', 'Monat der ersten Bestellung')) + '</th><th scope="col">' + esc(t('Müşteri', 'Customers', 'Kunden')) + '</th>' + Array.from({ length: wide }, (_, k) => '<th scope="col">+' + (k + 1) + '</th>').join('') + '</tr></thead><tbody>' +
      i.cohorts.map((g) => '<tr><th scope="row">' + esc(month(g.month) + (g.partial ? ' *' : '')) + '</th><td>' + esc(N(g.customers)) + '</td>' + Array.from({ length: wide }, (_, k) => { const v = g.again_pct[k]; return v === undefined ? '<td></td>' : v === null ? '<td title="' + esc(soon()) + '">–</td>' : '<td style="--v:' + Math.round(v / top * 55) + '%">' + esc(pct(v)) + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>' +
      '<p class="od-note">' + esc(t('* Ay tam görülmedi. – işareti, grupta ' + i.min_group + ' kişiden az olduğunu gösterir.', '* The month was not seen in full. A – marks a group of fewer than ' + i.min_group + '.', '* Der Monat ist nicht vollständig. – steht für Gruppen unter ' + i.min_group + '.')) + '</p></details>';
    const a = i.cac;
    const notes = [
      t('Siparişler ' + day(i.history_start) + ' tarihinden beri okunuyor.', 'Orders are read from ' + day(i.history_start) + ' on.', 'Bestellungen werden ab dem ' + day(i.history_start) + ' gelesen.') + (i.first_order_certain ? '' : ' ' + t('Daha önce alışveriş yapmış biri yeni müşteri gibi görünebilir.', 'Someone who bought before that can look like a new customer.', 'Wer davor gekauft hat, kann wie ein Neukunde aussehen.')),
      i.older_customers && t(N(i.older_customers) + ' müşteri bundan önce de alışveriş yapmış; ilk siparişleri görülemediği için hesaba katılmadı.', N(i.older_customers) + ' customers had bought before that; their first order cannot be seen, so they are left out.', N(i.older_customers) + ' Kunden hatten schon davor gekauft; ihre erste Bestellung ist nicht sichtbar, daher fehlen sie hier.'),
      i.orders_without_customer && t(N(i.orders) + ' siparişin ' + N(i.orders_without_customer) + ' tanesinde müşteri bilgisi yok, hesaba katılmadı.', N(i.orders_without_customer) + ' of ' + N(i.orders) + ' orders name no customer and are left out.', N(i.orders_without_customer) + ' von ' + N(i.orders) + ' Bestellungen nennen keinen Kunden und fehlen hier.'),
      a.value !== null && t('Kazanma maliyeti: ' + money(a.spend, c) + ' reklam ÷ ' + N(a.new_customers) + ' yeni müşteri. Reklamsız gelenler de sayılır, bu yüzden reklamın getirdiği bir müşterinin maliyeti daha yüksek olabilir.', 'Cost of a new customer: ' + money(a.spend, c) + ' of ads ÷ ' + N(a.new_customers) + ' new customers. Those who came without an ad count too, so a customer won by ads may cost more.', 'Kosten pro Neukunde: ' + money(a.spend, c) + ' Werbung ÷ ' + N(a.new_customers) + ' Neukunden. Auch Kunden ohne Werbekontakt zählen mit, ein durch Werbung gewonnener Kunde kann also mehr kosten.'),
      a.value !== null && a.low && t('Müşterisi bilinmeyen siparişlerin hepsi yeni müşteri olsaydı bu maliyet ' + money(a.low, c) + ' olurdu.', 'If every order without a customer came from a new one, it would be ' + money(a.low, c) + '.', 'Kämen alle Bestellungen ohne Kundenangabe von Neukunden, wären es ' + money(a.low, c) + '.'),
      a.value !== null && a.may_include_old && t('Geçmiş kısa olduğu için eski müşteriler yeni sayılmış olabilir; gerçek maliyet daha yüksek olabilir.', 'The history is short, so old customers may count as new; the real cost may be higher.', 'Die Historie ist kurz, alte Kunden können als neu zählen; die echten Kosten können höher sein.'),
    ].filter(Boolean);
    return card('od-cust', title, sub, facts + est + time + heat + '<ul class="od-st-notes">' + notes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>');
  }

  function ads(x) {
    X = x;
    const lp = x.live || {}, p = lp.pnl || {}, c = lp.currency;
    if (!lp.connected || !c || p.net_sales === null || p.net_sales === undefined || p.ad_spend === 0) return '';
    const unknown = t('Bilinmiyor', 'Unknown', 'Unbekannt'), ratio = (v) => (v === null || v === undefined ? unknown : N(v, 2) + '×'), known = p.ad_spend !== null && p.ad_spend !== undefined;
    const share = known && p.net_sales > 0 ? p.ad_revenue / p.net_sales : null;
    const facts = '<dl class="od-sup-facts od-cust-facts">' +
      fact(t('Reklam harcaman', 'Your ad spend', 'Ihre Werbeausgaben'), known ? money(p.ad_spend, c) : unknown, p.ads_start ? t(day(p.ads_start) + ' tarihinden beri', 'since ' + day(p.ads_start), 'seit ' + day(p.ads_start)) : '') +
      fact(t('Platformların kendine yazdığı satış', 'Sales the platforms claim', 'Umsatz laut Plattformen'), known ? money(p.ad_revenue, c) : unknown, t('getiri (ROAS) ', 'return (ROAS) ', 'Rückfluss (ROAS) ') + ratio(p.channel_roas)) +
      fact(t('Mağazanın tüm satışı', 'All sales of the store', 'Gesamter Umsatz des Shops'), money(p.net_sales, c), t('tüm satış ÷ reklam ', 'all sales ÷ ads ', 'Gesamtumsatz ÷ Werbung ') + ratio(p.mer)) + '</dl>';
    const notes = [
      t('Her platform satışı kendi kuralıyla kendine yazar. İki platform aynı siparişi birlikte sayabilir; OPS bunu ayıramaz.', 'Each platform credits sales to itself by its own rules. Two platforms can count the same order; OPS cannot separate that.', 'Jede Plattform schreibt sich Umsatz nach eigenen Regeln zu. Zwei Plattformen können dieselbe Bestellung zählen; OPS kann das nicht trennen.'),
      share !== null && share > 1 && t('Platformlar mağazanın toplam satışından fazlasını kendine yazıyor. Bu rakamla bütçe artırma.', 'The platforms claim more than the store sold in total. Do not raise a budget on this figure.', 'Die Plattformen beanspruchen mehr, als der Shop insgesamt verkauft hat. Erhöhen Sie damit kein Budget.'),
      share !== null && share <= 1 && t('Platformların kendine yazdığı satış, toplam satışının ' + pct(share * 100) + ' kadarı.', 'The platforms claim ' + pct(share * 100) + ' of all your sales.', 'Die Plattformen beanspruchen ' + pct(share * 100) + ' Ihres gesamten Umsatzes.'),
      t('Reklam olmasaydı bu satışın ne kadarının yine geleceği iki rakamdan da anlaşılmaz. Bunu yalnızca reklamı bir süre kapatarak yapılan bir deneme gösterir.', 'Neither figure tells how much would have been sold without ads. Only a test with ads paused shows that.', 'Keine der beiden Zahlen zeigt, was ohne Werbung verkauft worden wäre. Das zeigt nur ein Test mit pausierter Werbung.'),
    ].filter(Boolean);
    return card('od-ads-src', t('Bu getiriyi kim söylüyor?', 'Who says so?', 'Wer sagt das?'), t('Aynı dönemin iki farklı ölçüsü.', 'Two different measures of the same period.', 'Zwei verschiedene Maße für denselben Zeitraum.'), facts + '<ul class="od-st-notes">' + notes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>');
  }
  window.OPS_CUSTOMER_VALUE = { customers, ads };
})();
