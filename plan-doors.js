// What a function shows when the account's package does not open it: what it does, a drawing with sample figures and the package that
// opens it. The server decides (plan_rights.py) and sends only what is closed (bundle.rights); nothing here opens anything.
(() => {
  const lang = () => document.documentElement.lang || localStorage.getItem('ops-language') || 'tr';
  const t3 = (tr, en, de) => (lang() === 'en' ? en : lang() === 'de' ? de : tr);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rights = () => window.OPS_EXP2?.state?.bundle?.rights || null;
  const closed = (feature) => rights()?.closed?.[feature] || '';
  const FOR_DOMAIN = { financial: 'profit', product: 'profit', customer: 'profit', inventory: 'stock', tax: 'tax', forecasting: 'forecast', simulator: 'simulator', market: 'benchmark' };
  const planName = (key) => window.OPS_PLANS?.plans?.[key]?.name || key;
  const opensWith = (key) => {
    const p = window.OPS_PLANS?.plans?.[key]?.price;
    return t3(`${planName(key)} paketiyle açılır`, `Comes with the ${planName(key)} plan`, `Ab dem Tarif ${planName(key)}`) + (p ? t3(`, ayda $${p}`, `, $${p} a month`, `, $${p} im Monat`) : '') + '.';
  };

  // Name and one sentence per function, for the small window that opens when a closed tool is pressed.
  const TOOLS = {
    history: () => [t3('Bütün dönem', 'The full period', 'Der gesamte Zeitraum'), t3('Son 30 günden önceki satışların da hesaba girer ve dönemler karşılaştırılır.', 'Sales from before the last 30 days count too, and periods are compared.', 'Auch Umsätze vor den letzten 30 Tagen zählen, und Zeiträume werden verglichen.')],
    profit: () => [t3('Kâr dökümü', 'Profit breakdown', 'Gewinnübersicht'), t3('Satıştan ürün, kargo, komisyon ve reklam düştükten sonra sana ne kaldığını gösterir.', 'Shows what you keep after products, shipping, fees and ads.', 'Zeigt, was nach Ware, Versand, Gebühren und Werbung bleibt.')],
    records: () => [t3('Kendi kayıtların', 'Your own records', 'Eigene Einträge'), t3('Gelir, gider, maliyet, not ve aksiyon ekleyip düzenlersin.', 'Add and edit income, costs, notes and actions.', 'Einnahmen, Kosten, Notizen und Aktionen erfassen und bearbeiten.')],
    layout: () => [t3('Ekranını düzenle', 'Arrange your screen', 'Ansicht anordnen'), t3('Kartları seçer, sıralar ve kendi logonu eklersin.', 'Choose and order the cards, and add your own logo.', 'Karten wählen, sortieren und Ihr Logo hinzufügen.')],
    stock: () => [t3('Stok önerileri', 'Stock advice', 'Bestandsberatung'), t3('Hangi üründen ne zaman, kaç adet sipariş etmen gerektiğini hesaplar.', 'Works out what to reorder, when and how much.', 'Berechnet, was wann in welcher Menge zu bestellen ist.')],
    tax: () => [t3('Vergi kasası', 'Tax vault', 'Steuertresor'), t3('Tahmini vergini ve kenara ayırman gereken tutarı izler.', 'Follows your estimated tax and how much to set aside.', 'Verfolgt Ihre geschätzte Steuer und die nötige Rücklage.')],
    daily_mail: () => [t3('Günlük özet e-postası', 'Daily summary e-mail', 'Tägliche Zusammenfassung'), t3('Dünün siparişlerini ve satışını her sabah e-postayla gönderir.', 'Sends yesterday’s orders and sales every morning.', 'Sendet jeden Morgen Bestellungen und Umsatz von gestern.')],
    pdf: () => [t3('PDF rapor', 'PDF report', 'PDF-Bericht'), t3('Dönemin özetini ve tablolarını paylaşabileceğin tek dosyada toplar.', 'Puts the period’s summary and tables in one file to share.', 'Fasst Übersicht und Tabellen in einer Datei zusammen.')],
    ask: () => [t3('Mağazana özel cevaplar', 'Answers about your store', 'Antworten zu Ihrem Shop'), t3('Sorularını kendi satış, kâr ve stok rakamlarına bakarak yanıtlar.', 'Answers from your own sales, profit and stock figures.', 'Antwortet mit Ihren eigenen Umsatz-, Gewinn- und Bestandszahlen.')],
    ai_brief: () => [t3('Yapay zekâ özeti', 'AI summary', 'KI-Zusammenfassung'), t3('Rakamlarını birkaç cümleyle anlatır ve haftanın planını çıkarır.', 'Explains your figures in a few sentences and drafts a plan for the week.', 'Erklärt Ihre Zahlen in wenigen Sätzen und entwirft den Wochenplan.')],
    finance_coach: () => [t3('Finans koçu', 'Finance coach', 'Finanzcoach'), t3('Gereksiz giderleri ve nakdinin ne kadar yeteceğini gösterir.', 'Finds avoidable costs and shows how long your cash lasts.', 'Findet vermeidbare Kosten und zeigt, wie lange Ihr Geld reicht.')],
    simulator: () => [t3('Fiyat ve başabaş simülatörü', 'Price and break-even simulator', 'Preis- und Break-even-Simulator'), t3('Bir indirimi ya da fiyatı uygulamadan önce sonucunu denersin.', 'Try a discount or price before you make it live.', 'Testen Sie Rabatt oder Preis, bevor Sie ihn umsetzen.')],
    campaigns: () => [t3('Kampanya stüdyosu', 'Campaign studio', 'Kampagnenstudio'), t3('Seçtiğin müşteri grubuna uygun kampanya metni hazırlar.', 'Writes a campaign that fits the customer group you pick.', 'Schreibt eine Kampagne für die gewählte Kundengruppe.')],
    forecast: () => [t3('30 günlük tahmin', '30-day forecast', '30-Tage-Prognose'), t3('Geçmiş satışlarından önümüzdeki 30 günü ve belirsizliğini hesaplar.', 'Works out the next 30 days and their uncertainty from past sales.', 'Berechnet die nächsten 30 Tage samt Unsicherheit aus Ihren Umsätzen.')],
    channels: () => [t3('Kanal karşılaştırması', 'Channel comparison', 'Kanalvergleich'), t3('Aynı ürünün hangi kanalda daha çok kazandırdığını gösterir.', 'Shows on which channel the same product earns more.', 'Zeigt, auf welchem Kanal dasselbe Produkt mehr verdient.')],
    ad_coach: () => [t3('Reklam ve ROAS koçu', 'Ad and ROAS coach', 'Werbe- und ROAS-Coach'), t3('Reklam bütçeni kanallar arasında nasıl bölebileceğini önerir.', 'Suggests how to split your ad budget between channels.', 'Schlägt vor, wie Sie Ihr Werbebudget aufteilen.')],
    risk_radar: () => [t3('Risk radarı', 'Risk radar', 'Risikoradar'), t3('Kâr erimesi, iade artışı ve tek kanala bağımlılık gibi işaretleri arar.', 'Looks for shrinking profit, rising returns and dependence on one channel.', 'Sucht nach schrumpfendem Gewinn, mehr Retouren und Abhängigkeit von einem Kanal.')],
    automations: () => [t3('Otomasyonlar', 'Automations', 'Automationen'), t3('Bir rakam koyduğun sınırı geçtiğinde sana haber verir.', 'Tells you when a figure crosses the limit you set.', 'Meldet sich, wenn eine Zahl Ihre Grenze überschreitet.')],
    benchmark: () => [t3('Sektör kıyası', 'Peer benchmark', 'Branchenvergleich'), t3('Rakamlarını, paylaşmaya izin veren benzer mağazaların ortalamasıyla karşılaştırır.', 'Compares your figures with the average of similar stores that agreed to share.', 'Vergleicht Ihre Zahlen mit dem Durchschnitt ähnlicher Shops, die zugestimmt haben.')],
  };

  /* ── A whole analysis ── The drawings are the real ones; only the figures are samples, and they say so. ── */
  function sample(dom, OD, money) {
    if (dom === 'financial') return OD.flow(100000, [
      { label: t3('Sana kalan katkı kârı', 'Contribution profit you keep', 'Ihr Deckungs\u00ADbeitrag'), value: 27000, tone: 'keep' }, { label: t3('Ürün maliyeti', 'Product cost', 'Warenkosten'), value: 41000 },
      { label: t3('Reklam', 'Advertising', 'Werbung'), value: 17000 }, { label: t3('Kargo', 'Shipping', 'Versand'), value: 11000 }, { label: t3('Ödeme komisyonu', 'Payment fees', 'Zahlungsgebühren'), value: 4000 }], money);
    if (dom === 'product') return OD.mosaic([['Serum', 38, 'A'], [t3('Krem', 'Cream', 'Creme'), 24, 'A'], [t3('Yağ', 'Oil', 'Öl'), 15, 'B'], [t3('Maske', 'Mask', 'Maske'), 11, 'B'], [t3('Fırça', 'Brush', 'Bürste'), 7, 'C'], [t3('Sabun', 'Soap', 'Seife'), 5, 'C']]
      .map(([label, v, tier]) => ({ label, value: v, tier, text: money(v * 1000), share: OD.pct(v) })));
    if (dom === 'inventory') return OD.shelves([{ tone: 'ok', count: 18, label: t3('Stoku yeterli', 'Well stocked', 'Ausreichend') }, { tone: 'low', count: 4, label: t3('Bitmek üzere', 'Running low', 'Wird knapp') }, { tone: 'out', count: 2, label: t3('Stokta yok', 'Out of stock', 'Ausverkauft') }]);
    if (dom === 'customer') {
      const people = Array.from({ length: 46 }, (_, i) => ({ orders: i < 26 ? 1 : i < 38 ? 2 + (i % 2) : 4 + (i % 4), total_spent: 200 + ((i * 397) % 1900) + (i > 37 ? 2200 : 0) }));
      return OD.constellation(people)?.svg || '';
    }
    if (dom === 'tax') return `<div class="od-door-ring">${OD.ring(64, OD.pct(64, 0))}<dl class="od-ledger"><div><dt>${esc(t3('Tahmini vergi', 'Estimated tax', 'Geschätzte Steuer'))}</dt><dd>${esc(money(50000))}</dd></div><div><dt>${esc(t3('Kenara ayırdığın', 'Set aside', 'Zurückgelegt'))}</dt><dd>${esc(money(32000))}</dd></div><div class="strong"><dt>${esc(t3('Eksik kalan', 'Still missing', 'Fehlt noch'))}</dt><dd>${esc(money(18000))}</dd></div></dl></div>`;
    if (dom === 'forecasting') return OD.outlook(Array.from({ length: 40 }, (_, i) => ({ revenue: 3000 + 700 * Math.sin(i / 1.1) + i * 22 })), { avg: 3900, mae: 650, horizon: 30, from: '' });
    if (dom === 'simulator') return OD.breakeven({ fixed: 1500, marginNow: 40, marginAfter: 20 }, money);
    return OD.towers([[t3('Senin marjın', 'Your margin', 'Ihre Marge'), 27], [t3('Benzer mağazalar', 'Similar stores', 'Ähnliche Shops'), 22], [t3('Senin tekrar oranın', 'Your repeat rate', 'Ihre Wiederkaufrate'), 18], [t3('Benzer mağazalar', 'Similar stores', 'Ähnliche Shops'), 25]].map(([label, v], i) => ({ label, value: v, text: OD.pct(v), tone: i % 2 ? 'mute' : '' })));
  }
  const GIVES = {
    financial: () => [t3('Kâr zarar tablosu', 'A profit and loss statement', 'Eine Gewinn- und Verlustrechnung'), t3('Rakamın hangi siparişlerden geldiği', 'The orders behind each figure', 'Die Bestellungen hinter jeder Zahl'), t3('Kendi gelir ve giderlerini ekleme', 'Adding your own income and costs', 'Eigene Einnahmen und Kosten erfassen')],
    product: () => [t3('Her ürünün sana bıraktığı kâr', 'The profit each product leaves', 'Der Gewinn je Produkt'), t3('Ürün maliyetlerini girme', 'Entering product costs', 'Erfassen der Produktkosten'), t3('Zarar ettiren ürünler', 'Products that lose money', 'Produkte mit Verlust')],
    inventory: () => [t3('Bitmek üzere olan ürünler', 'Products about to run out', 'Produkte, die bald ausgehen'), t3('Teslim süresine göre sipariş zamanı', 'When to order, delivery time included', 'Bestellzeitpunkt samt Lieferzeit'), t3('Önerilen adet', 'A suggested quantity', 'Eine empfohlene Menge')],
    customer: () => [t3('Tekrar sipariş oranı', 'The repeat order rate', 'Die Wiederkaufrate'), t3('En değerli müşteri grupları', 'Your most valuable groups', 'Ihre wertvollsten Gruppen'), t3('Bir müşterinin zamanla getirdiği', 'What a customer brings over time', 'Was ein Kunde mit der Zeit bringt')],
    tax: () => [t3('Tahmini vergi ve eksik kalan tutar', 'Estimated tax and what is missing', 'Geschätzte Steuer und fehlender Betrag'), t3('Yaklaşan ödeme tarihleri', 'Upcoming payment dates', 'Anstehende Zahlungstermine'), t3('Türkiye, ABD, Almanya ve İngiltere hesabı', 'Turkey, US, Germany and UK rules', 'Regeln für Türkei, USA, Deutschland und Großbritannien')],
    forecasting: () => [t3('Beklenen satış ve aralığı', 'Expected sales and their range', 'Erwarteter Umsatz samt Spanne'), t3('Ürün ürün talep', 'Demand per product', 'Nachfrage je Produkt'), t3('Tahminin geçmişte ne kadar şaştığı', 'How far past forecasts missed', 'Wie stark frühere Prognosen abwichen')],
    simulator: () => [t3('İndirimden sonra sana kalan', 'What you keep after a discount', 'Was nach dem Rabatt bleibt'), t3('Aynı kâr için gereken satış', 'Sales needed for the same profit', 'Nötiger Absatz für gleichen Gewinn'), t3('Kaydedip karşılaştırdığın senaryolar', 'Scenarios you save and compare', 'Gespeicherte Szenarien im Vergleich')],
    market: () => [t3('Benzer mağazaların ortalaması', 'The average of similar stores', 'Der Durchschnitt ähnlicher Shops'), t3('Güçlü ve zayıf olduğun yerler', 'Where you are strong and weak', 'Ihre Stärken und Schwächen'), t3('Katılmak isteğe bağlı, hiçbir mağaza adıyla görünmez', 'Joining is optional and no store is named', 'Teilnahme freiwillig, kein Shop wird genannt')],
  };
  const demoButton = () => (window.opsEnterDemo && !window.opsIsEmbeddedShopify ? `<button type="button" class="exp2-btn exp2-btn-secondary" data-door-demo>${esc(t3('Örnek mağazada dene', 'Try it in the sample store', 'Im Beispiel-Shop testen'))}</button>` : '');
  const plansButton = () => `<button type="button" class="exp2-btn exp2-btn-primary" data-door-plans>${esc(t3('Paketleri gör', 'See the plans', 'Tarife ansehen'))}</button>`;

  function insight(dom, X) {
    const plan = closed(FOR_DOMAIN[dom]);
    return `<div class="od-insight od-door" data-fam="${X.fam}" data-door="${FOR_DOMAIN[dom]}"><div class="od-insight-viz"><section class="exp2-card od-viz"><div class="od-section-head"><div class="od-grow"><h2>${esc(X.title)}</h2><p>${esc(t3('Bu rakamlar örnektir, senin mağazana ait değildir.', 'These figures are samples, not your store’s.', 'Das sind Beispielzahlen, nicht die Ihres Shops.'))}</p></div><span class="exp2-pill od-door-sample">${esc(t3('Örnek veri', 'Sample data', 'Beispieldaten'))}</span></div><div class="od-door-art">${sample(dom, X.OD, X.sampleMoney)}</div></section></div>
      <section class="od-answers"><div><h3>${esc(t3('Burada ne var?', 'What is in here?', 'Was finden Sie hier?'))}</h3><ul class="od-door-list">${GIVES[dom]().map((g) => `<li>${X.OD.icon('check')}<span>${esc(g)}</span></li>`).join('')}</ul></div>
      <div class="next"><h3>${esc(t3('Nasıl açılır?', 'How does it open?', 'Wie wird es geöffnet?'))}</h3><p>${esc(opensWith(plan))}</p><div class="od-btns">${plansButton()}${demoButton()}</div></div></section></div>
      <div id="od-door-records"></div><p class="od-foot-note od-door-keep">${esc(t3('Daha önce girdiğin kayıtlar silinmez.', 'Records you entered before are not deleted.', 'Früher erfasste Einträge werden nicht gelöscht.'))} <button type="button" class="od-link" data-door-export>${esc(t3('Verilerini indir', 'Download your data', 'Ihre Daten herunterladen'))}</button></p>`;
  }

  /* ── Records typed in earlier stay readable and deletable on the Finance page ── */
  async function records(X) {
    const box = document.getElementById('od-door-records');
    if (!box) return;
    let rows;
    try { const d = await X.apiGet('/ledger/items'); rows = d.items || d.entries || []; } catch (_) { rows = null; }
    if (!box.isConnected) return;
    if (rows && !rows.length) { box.textContent = ''; return; }
    if (!rows) { box.innerHTML = `<section class="exp2-card"><p>${esc(t3('Kayıtların şu anda okunamadı.', 'Your records could not be read right now.', 'Ihre Einträge konnten gerade nicht gelesen werden.'))}</p><button type="button" class="exp2-btn exp2-btn-sm">${esc(t3('Yeniden dene', 'Try again', 'Erneut versuchen'))}</button></section>`; box.querySelector('button').onclick = () => records(X); return; }
    box.innerHTML = `<section class="exp2-card"><div class="od-section-head"><h2>${esc(t3('Girdiğin kayıtlar', 'Records you entered', 'Ihre Einträge'))}</h2></div><ul class="od-door-rows">${rows.map((r) => `<li data-id="${esc(r.id)}"><span class="od-grow"><b>${esc(r.description)}</b><small>${esc([r.entry_date || r.date, (r.entry_type || r.type) === 'income' ? t3('gelir', 'income', 'Einnahme') : t3('gider', 'cost', 'Ausgabe')].filter(Boolean).join(' · '))}</small></span><strong>${esc(X.money(r.amount, r.currency))}</strong><button type="button" class="exp2-btn exp2-btn-sm" data-del>${esc(t3('Sil', 'Delete', 'Löschen'))}</button></li>`).join('')}</ul><p role="status" class="od-note"></p></section>`;
    box.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = async () => {
        if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = t3('Kalıcı olarak sil', 'Delete for good', 'Endgültig löschen'); return; }
        b.disabled = true;
        try { await X.apiSend('DELETE', '/ledger/items/' + encodeURIComponent(b.closest('li').dataset.id)); await records(X); } catch (e) { b.disabled = false; box.querySelector('[role="status"]').textContent = e.message; }
      };
    });
  }

  /* ── A single tool inside an open screen ── It stays in sight with the name of its package; pressing it explains instead of failing. ── */
  const PLACES = [
    ['#ops-ov-plan-btn,#ops-ov-brief-btn,#ops-rep-btn', 'ai_brief'], ['#ops-fin-add-btn,#ops-ad-save,#ops-inv-scan-btn', 'records'], ['#ops-fin-audit-btn,#ops-fin-cash-btn', 'finance_coach'],
    ['#ops-sim-btn,[data-pr-tab="simulator"]', 'simulator'], ['#customers [data-seg]', 'campaigns'], ['#ops-forecast-btn,[data-pr-tab="forecast"]', 'forecast'], ['[data-pr-tab="arbitrage"]', 'channels'],
    ['#ops-ad-btn', 'ad_coach'], ['#ops-risk-btn', 'risk_radar'], ['#ops-auto-add', 'automations'], ['#report-pdf,[data-report-dl="pdf"]', 'pdf'], ['#ops-dg-now,#ops-dg-save', 'daily_mail'], ['[data-my="edit"]', 'layout'],
  ];
  function mark() {
    const shut = rights()?.closed || {}, key = Object.keys(shut).join(' ');
    if (document.body.dataset.closed !== key) document.body.dataset.closed = key;
    PLACES.forEach(([sel, f]) => document.querySelectorAll(sel).forEach((el) => {
      const name = shut[f] ? planName(shut[f]) : '';
      if ((el.dataset.needs || '') === name) return;
      if (name) { el.dataset.needs = name; el.disabled = false; } else delete el.dataset.needs;
    }));
  }
  function explain(feature, text) {
    const [name, what] = TOOLS[feature] ? TOOLS[feature]() : [t3('Bu işlem', 'This step', 'Dieser Schritt'), text || ''];
    let box = document.getElementById('od-door-box');
    if (!box) { box = document.createElement('dialog'); box.id = 'od-door-box'; box.className = 'od-door-box'; document.body.append(box); box.addEventListener('click', (e) => { if (e.target === box) box.close(); }); }
    box.setAttribute('aria-labelledby', 'od-door-name');
    box.innerHTML = `<h2 id="od-door-name">${esc(name)}</h2><p>${esc(what)}</p><p class="od-door-opens">${esc(opensWith(closed(feature) || 'starter'))}</p><div class="od-btns">${plansButton()}${demoButton()}<button type="button" class="exp2-btn exp2-btn-tertiary" data-door-close>${esc(t3('Kapat', 'Close', 'Schließen'))}</button></div>`;
    if (!box.open) box.showModal();
  }
  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target : null;
    if (!el) return;
    if (el.closest('[data-door-close]')) { document.getElementById('od-door-box')?.close(); return; }
    if (el.closest('[data-door-plans]')) { document.getElementById('od-door-box')?.close(); window.go?.('plans'); return; }
    if (el.closest('[data-door-demo]')) { document.getElementById('od-door-box')?.close(); window.opsEnterDemo?.(); return; }
    if (el.closest('[data-door-export]')) { window.OPS_EXP2?.navigate?.('settings', { settingTab: 'privacy' }); return; }
    setTimeout(mark, 60); // tabs redraw themselves on a press
    if (!rights()) return;
    const hit = PLACES.find(([sel, f]) => closed(f) && el.closest(sel));
    if (!hit) return;
    e.preventDefault(); e.stopImmediatePropagation();
    explain(hit[1]);
  }, true);
  ['ops-bundle-updated', 'ops-language-change', 'ops-section-open'].forEach((n) => document.addEventListener(n, () => { setTimeout(mark, 0); setTimeout(mark, 700); }));

  window.OPS_DOORS = { closed, rights, planName, opensWith, forDomain: (dom) => closed(FOR_DOMAIN[dom]), insight, records, explain, mark, tool: (f) => TOOLS[f]() };
})();
