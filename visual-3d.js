/* OPS 3D stage: five ways to look at the same business.
 *   tower    – a building: each floor is one part of the business, lit windows show how well it is doing
 *   mindmap  – how the parts affect each other, with a what-if ripple on advertising cost
 *   stairs   – growth milestones, reached or not
 *   vault    – how full the tax reserve and the profit goal are
 *   towers   – money amounts side by side on one scale
 * Shapes come from ops-design.js, colours from ops-design.css (light, dark and accent themes).
 * Unknown numbers stay unknown: unlit or dashed shapes and the words "no data", never a zero.
 */
(() => {
  const vlang = () => {
    let l = 'tr';
    try { l = String((window.opsLanguage && window.opsLanguage()) || localStorage.getItem('ops-language') || 'tr').toLowerCase(); } catch (_) {}
    return l === 'de' || l === 'en' ? l : 'tr';
  };
  const tr3 = (tr, en, de) => vlang() === 'de' ? de : (vlang() === 'en' ? en : tr);
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const D = () => window.OPS_DESIGN || null;
  const icon = (n) => (D() ? D().icon(n) : '');
  const pct = (v, d) => (D() ? D().pct(v, d) : `%${v}`);
  const none = () => tr3('Veri yok', 'No data', 'Keine Daten');
  // A floor whose figure the package does not include names the package instead of saying there is no data. The server sends what is closed.
  const door = (feature) => { const r = window.OPS_EXP2?.state?.bundle?.rights?.closed?.[feature]; return r ? tr3(`${window.OPS_PLANS?.plans?.[r]?.name || r} ile`, `With ${window.OPS_PLANS?.plans?.[r]?.name || r}`, `Mit ${window.OPS_PLANS?.plans?.[r]?.name || r}`) : ''; };
  const doorText = () => tr3('Bu kat o paketle açılır. Analizi açıp örneğini görebilirsin.', 'This floor opens with that plan. Open it to see a sample.', 'Diese Etage öffnet sich mit diesem Tarif. Öffnen Sie sie für ein Beispiel.');

  const MODES = ['tower', 'mindmap', 'stairs', 'vault', 'towers'];
  const modeLabel = (m) => ({
    tower: tr3('Bina', 'Building', 'Gebäude'),
    mindmap: tr3('Zihin haritası', 'Mind map', 'Mindmap'),
    stairs: tr3('Büyüme merdiveni', 'Growth steps', 'Wachstumstreppe'),
    vault: tr3('Kasa', 'Vault', 'Tresor'),
    towers: tr3('Para kuleleri', 'Money towers', 'Geldtürme'),
  }[m]);
  const modeIcon = { tower: 'building', mindmap: 'mind', stairs: 'progress', vault: 'vault', towers: 'towers' };

  const st = {
    mode: MODES.includes(localStorage.getItem('ops_3d_mode')) ? localStorage.getItem('ops_3d_mode') : 'tower',
    collapsed: localStorage.getItem('ops_3d_collapsed') === '1',
    selectedIdx: 3,
    mmIdx: 0,
    ripple: 0,
    entered: false,
  };

  /* A monthly profit goal counts only if this account saved one; there is no built-in default. */
  function savedGoal() {
    try {
      const acc = JSON.parse(localStorage.getItem('ops_saved_accounts') || '[]');
      // Whoever this tab belongs to; the sample store must not show a real account's goal.
      const who = window.opsAccountOf && window.opsAuthToken ? String(window.opsAccountOf(window.opsAuthToken()) || '').toLowerCase() : '';
      const email = who.includes('@') ? who : (Array.isArray(acc) && acc[0] && acc[0].email ? String(acc[0].email).toLowerCase() : 'guest');
      const p = JSON.parse(localStorage.getItem('ops_personalize:' + email) || 'null');
      const g = p && num(p.targetMonthlyProfit);
      return g > 0 ? g : null;
    } catch (_) { return null; }
  }

  function gatherData() {
    const bundle = window.OPS_EXP2?.state?.bundle || null;
    const k = bundle?.kpis || null;
    const live = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot() : null;
    const adsSnap = typeof window.opsGetAdsSnapshot === 'function' ? (window.opsGetAdsSnapshot() || {}) : {};
    const sm = adsSnap.summary || {};
    const pnl = (live && (live.connected || live.demo) && live.pnl) || {};
    const isDemo = Boolean(bundle?.is_demo || live?.demo);
    const isLive = Boolean((live && live.connected) || (bundle && bundle.connected)) && !isDemo;
    const cur = bundle?.currency || (live && live.connected ? live.currency : null) || window.opsFx?.currency() || 'TRY';
    let rev = null, profit = null, margin = null;

    if (k && num(k.revenue) !== null) {
      rev = num(k.revenue); profit = num(k.net_profit); margin = num(k.margin_pct);
    } else if (num(pnl.net_sales) !== null) {
      rev = num(pnl.net_sales); profit = num(pnl.net_profit); margin = num(pnl.net_margin_pct);
    } else if (bundle) {
      // Hand-entered records stand in only once the account has answered that it has no store figures.
      const items = typeof window.opsGetLedgerItems === 'function' ? (window.opsGetLedgerItems() || []) : [];
      if (items.length) {
        let inc = 0, out = 0;
        items.forEach((x) => {
          const v = window.opsFx?.convert ? Number(window.opsFx.convert(Number(x.amount || 0), x.currency || 'TRY', cur) || 0) : Number(x.amount || 0);
          if (x.type === 'income') inc += v; else out += v;
        });
        rev = inc; profit = inc - out;
      }
    }
    if (margin === null && rev > 0 && profit !== null) margin = Math.round((profit / rev) * 1000) / 10;

    let adSpend = num(pnl.ad_spend), roas = null;
    if (!(adSpend > 0) && num(sm.total_spend) > 0) {
      const adsCur = sm.currency || (Array.isArray(adsSnap.campaigns) && adsSnap.campaigns[0]?.currency) || cur;
      adSpend = num(sm.total_spend);
      if (adsCur !== cur) adSpend = window.OPS_TRUST?.convertAmount ? num(window.OPS_TRUST.convertAmount(adSpend, adsCur, cur)) : null;
    }
    // Return on ads is what the ads brought in, as on the Ads page. Total sales over spend (pnl.mer) is a different, wider ratio.
    roas = num(sm.roas) || num(sm.blended_roas) || null;
    if (!(adSpend > 0)) { adSpend = null; roas = null; }
    // Channels that add up to the same spend give the blended return exactly; a partial list does not.
    if (adSpend && !(roas > 0) && Array.isArray(adsSnap.channels)) {
      const sp = adsSnap.channels.reduce((a, c) => a + (num(c.spend) || 0), 0), back = adsSnap.channels.reduce((a, c) => a + (num(c.revenue) || 0), 0);
      if (Math.abs(sp - adSpend) <= adSpend * 0.01 && back > 0) roas = back / sp;
    }
    if (adSpend && !(roas > 0)) roas = num(pnl.channel_roas) || null;

    const tax = typeof window.opsGetTaxSnapshot === 'function' ? (window.opsGetTaxSnapshot() || {}) : {};
    const calc = tax.calculations || {}, prof = tax.profile || {};
    let taxSaved = k ? num(k.cash_reserve) : null, taxDue = null, taxCur = String((k && k.tax_currency) || cur).toUpperCase();
    if (taxSaved !== null && num(k.tax_gap) > 0) taxDue = taxSaved + num(k.tax_gap);
    if (taxDue === null && num(calc.estimated_tax_due) > 0) {
      taxDue = num(calc.estimated_tax_due); taxCur = String(prof.currency || cur).toUpperCase();
      if (num(calc.reserve_saved) !== null || num(prof.reserve_saved) !== null) taxSaved = num(calc.reserve_saved) ?? num(prof.reserve_saved);
    }
    const taxPct = taxDue > 0 && taxSaved !== null ? Math.max(0, Math.min(100, (taxSaved / taxDue) * 100)) : null;

    const oneStore = Boolean(window.opsShopFilter && window.opsShopFilter()); // the goal is for all stores together
    const goal = oneStore ? null : savedGoal(), goalElsewhere = !goal && (oneStore || Boolean(window.OPS_EXP2?.state?.goalElsewhere)); // inside Shopify the goal kept in the workspace cannot be read
    const goalPct = goal && profit !== null ? Math.max(0, Math.min(100, (profit / goal) * 100)) : null;
    const best = Math.max(0, ...(Array.isArray(bundle?.monthly_series) ? bundle.monthly_series.map((r) => num(r.revenue) || 0) : []));
    const f = (n, c) => {
      if (n === null || n === undefined) return none();
      // In the currency picked for display; without a rate the amount keeps its own.
      const from = String(c || cur).toUpperCase(), to = window.opsFx?.currency?.() || from, turned = window.opsFx?.convert ? window.opsFx.convert(n, from, to) : null;
      const v = turned === null ? n : turned, unit = turned === null ? from : to;
      const r = Math.abs(v) >= 1000 ? Math.round(v) : Math.round(v * 100) / 100;
      return window.opsFx?.format ? window.opsFx.format(r, unit) : `${r.toLocaleString()} ${unit}`;
    };
    return { bundle, isDemo, isLive, cur, rev, profit, margin, adSpend, roas, orders: k ? num(k.orders) : null, taxSaved, taxDue, taxPct, goal, goalElsewhere, goalPct, best, channels: Array.isArray(adsSnap.channels) ? adsSnap.channels : [], fmt: (n) => f(n), fmtTax: (n) => f(n, taxCur) };
  }

  const noGoal = (d) => (window.opsShopFilter && window.opsShopFilter() ? tr3('Tüm mağazalar', 'All stores', 'Alle Shops') : d.goalElsewhere ? tr3('Panelde', 'In workspace', 'Im Workspace') : tr3('Hedef yok', 'No goal', 'Kein Ziel'));
  /* Index order is part of the public contract: 0 sales, 1 ads, 2 tax, 3 profit, 4 goal. */
  function buildNodes(d) {
    const x = (r) => (r === null ? none() : r.toLocaleString(vlang() === 'en' ? 'en-US' : (vlang() === 'de' ? 'de-DE' : 'tr-TR'), { maximumFractionDigits: 1 }) + '×');
    return [
      { page: 'finance', fam: 'products', name: tr3('Satış', 'Sales', 'Umsatz'), short: d.fmt(d.rev), big: d.fmt(d.rev),
        light: d.rev === null ? null : (d.best > 0 ? (d.rev / d.best) * 100 : (d.rev > 0 ? 100 : 0)),
        desc: d.rev === null ? tr3('Mağazanı bağladığında ya da gelir girdiğinde bu katın ışıkları yanar.', 'Connect a store or add income to light this floor.', 'Shop verbinden oder Einnahmen erfassen.')
          : (d.best > 0 ? tr3('Yanan pencereler, bu dönemi en iyi ayınla karşılaştırır.', 'Lit windows compare this period with your best month.', 'Beleuchtete Fenster vergleichen mit Ihrem besten Monat.') : tr3('İşletmene giren satış. Üst katların hepsi buradan besleniyor.', 'Sales coming in. Every floor above lives on this one.', 'Umsatz, der alle oberen Etagen trägt.')) },
      { page: 'ads', fam: 'marketing', name: tr3('Reklam', 'Advertising', 'Werbung'), short: d.roas === null ? none() : x(d.roas) + ' ROAS', big: d.roas === null ? none() : x(d.roas),
        light: d.roas === null ? null : Math.min(100, d.roas * 25),
        desc: d.roas === null ? tr3('Reklam verisi bağlı değil.', 'No ad data connected.', 'Keine Werbedaten verbunden.') : tr3(`${d.fmt(d.adSpend)} harcadın; her 1 birim ${x(d.roas).replace('×', '')} birim satış getirdi. Tam ışık 4× demek.`, `You spent ${d.fmt(d.adSpend)}; every 1 brought back ${x(d.roas).replace('×', '')} in sales. All lights on means 4×.`, `${d.fmt(d.adSpend)} ausgegeben; volle Beleuchtung bedeutet 4×.`) },
      { page: 'tax', fam: 'tax', name: tr3('Vergi kasası', 'Tax vault', 'Steuertresor'), short: door('tax') ? door('tax') : d.taxPct === null ? none() : pct(d.taxPct, 0) + ' ' + tr3('dolu', 'full', 'voll'), big: door('tax') ? door('tax') : d.taxPct === null ? none() : pct(d.taxPct, 0) + ' ' + tr3('dolu', 'full', 'voll'),
        light: d.taxPct,
        desc: door('tax') ? doorText() : d.taxPct === null ? tr3('Vergi tahmini henüz yok. Vergi Kasası’nda profilini tamamla.', 'No tax estimate yet. Complete your profile in Tax Vault.', 'Noch keine Steuerschätzung.') : tr3(`Tahmini ${d.fmtTax(d.taxDue)} verginin ${d.fmtTax(d.taxSaved)} kadarı kenarda.`, `${d.fmtTax(d.taxSaved)} set aside of an estimated ${d.fmtTax(d.taxDue)}.`, `${d.fmtTax(d.taxSaved)} von geschätzt ${d.fmtTax(d.taxDue)} zurückgelegt.`) },
      { page: 'finance', fam: 'finance', name: tr3('Katkı kârı', 'Contribution profit', 'Deckungsbeitrag'), short: door('profit') || d.fmt(d.profit), big: door('profit') || d.fmt(d.profit),
        light: d.margin === null ? null : Math.max(0, Math.min(100, d.margin * 2.5)),
        desc: door('profit') ? doorText() : d.profit === null ? tr3('Kâr için satış ve maliyet verisi gerekiyor.', 'Profit needs sales and cost data.', 'Für den Gewinn fehlen Daten.') : num(d.margin) === null ? tr3('Bilinen giderlerden sonra sana kalan. Marj, ilk satışla birlikte hesaplanır.', 'What you keep after known costs. The margin is worked out from the first sale.', 'Nach bekannten Kosten. Die Marge wird ab dem ersten Verkauf berechnet.') : tr3(`Bilinen giderlerden sonra sana kalan. Marjın ${pct(d.margin)}; tam ışık %40 demek.`, `What you keep after known costs. Your margin is ${pct(d.margin)}; all lights on means 40%.`, `Nach bekannten Kosten. Marge ${pct(d.margin)}; volle Beleuchtung bedeutet 40 %.`) },
      { page: 'personalize', fam: 'future', name: tr3('Kâr hedefi', 'Profit goal', 'Gewinnziel'), short: d.goalPct === null ? noGoal(d) : pct(d.goalPct, 0), big: d.goalElsewhere ? noGoal(d) : d.goalPct === null ? tr3('Hedef belirlenmedi', 'No goal set', 'Kein Ziel gesetzt') : pct(d.goalPct, 0),
        light: d.goalPct,
        desc: window.opsShopFilter && window.opsShopFilter() ? tr3('Kâr hedefin bütün mağazaların toplamı içindir. Görmek için tüm mağazaları seç.', 'Your profit goal is for all stores together. Choose all stores to see it.', 'Ihr Gewinnziel gilt für alle Shops zusammen. Wählen Sie alle Shops, um es zu sehen.') : d.goalElsewhere ? tr3('Aylık kâr hedefini tam çalışma alanında belirler ve izlersin.', 'You set and follow your monthly profit goal in the full workspace.', 'Ihr monatliches Gewinnziel setzen und verfolgen Sie im Arbeitsbereich.') : d.goalPct === null ? tr3('Aylık kâr hedefini gir, çatı katının ışıkları yaklaştıkça yansın.', 'Set a monthly profit goal and the top floor lights up as you approach it.', 'Setzen Sie ein Gewinnziel, dann leuchtet die oberste Etage.') : tr3(`Aylık ${d.fmt(d.goal)} hedefinin neresindesin.`, `How far you are toward ${d.fmt(d.goal)} a month.`, `Ihr Weg zu ${d.fmt(d.goal)} im Monat.`) },
    ];
  }

  /* ── Building. Front corner at (0,0); right face runs +250/-70, left face -130/-62, storey 58 + 4 slab. ── */
  function buildingSvg(nodes, sel, enter) {
    const poly = (cls, p) => `<polygon class="${cls}" points="${p.map((q) => q.join(',')).join(' ')}"/>`;
    const storey = (n, i) => {
      const lit = n.light === null ? 0 : Math.round((n.light / 100) * 12);
      const wins = Array.from({ length: 12 }, (_, w) => `<rect class="win${n.light === null ? ' na' : (w < lit ? ' on' : '')}" style="--d:${i * 5 + w}" x="${15 + w * 18.6}" y="-26" width="13" height="16" rx="2"/>`).join('');
      const side = [0, 1, 2, 3].map((w) => `<rect class="win-l${lit > w * 3 ? ' on' : ''}" x="${-116 + w * 28}" y="-40" width="15" height="24" rx="2"/>`).join('');
      const door = i === 0 ? '<rect class="door" x="112" y="-27" width="26" height="24" rx="3"/>' : '';
      return `<g transform="translate(0 ${-i * 62})">
        <g class="ops-iso-floor${sel === i ? ' active' : ''}" data-fam="${n.fam}" data-3d-pick="${i}" role="button" tabindex="0" aria-pressed="${sel === i}" aria-label="${esc(n.name + ': ' + n.big)}">
          ${poly('l', [[0, 0], [-130, -62], [-130, -120], [0, -58]])}${poly('r', [[0, 0], [250, -70], [250, -128], [0, -58]])}
          ${poly('slab-l', [[0, 0], [-130, -62], [-130, -66], [0, -4]])}${poly('slab', [[0, 0], [250, -70], [250, -74], [0, -4]])}
          <g transform="matrix(1 .4769 0 1 0 0)">${side}</g>
          <g transform="matrix(1 -.28 0 1 0 0)">${wins}${door}<text class="n" x="15" y="-36">${esc(n.name)}</text><text class="v" x="236" y="-36" text-anchor="end">${esc(n.short)}</text></g>
        </g>
        <g class="od-roof">${poly('t', [[0, -58], [250, -128], [120, -190], [-130, -120]])}${i === 4 ? roofGarden() + sign() : ''}</g>
      </g>`;
    };
    return `<svg class="od-bldg${enter ? ' od-enter' : ''}" id="ops-iso-bldg" viewBox="-176 -452 446 494" role="group" aria-label="${esc(tr3('İşletme binası', 'Business building', 'Geschäftsgebäude'))}">
      <polygon class="ground" points="-24,34 286,-52 122,-134 -172,-62"/><polygon class="cast" points="0,6 -132,-58 -168,-46 -30,24"/>
      ${nodes.map(storey).join('')}</svg>`;
  }
  // The owner's own name for the business, on a board at the front of the roof. No name, no board.
  function myName() { try { return (window.opsMyOps && window.opsMyOps().name) || ''; } catch (_) { return ''; } }
  function myLogo() { try { return (window.opsMyOps && window.opsMyOps().logoData) || ''; } catch (_) { return ''; } }
  function sign() {
    const name = myName(), text = name.length > 24 ? name.slice(0, 23).trimEnd() + '…' : name;
    const logo = myLogo();
    if (!text && !logo) return '';
    const pic = logo ? (text ? 28 : 0) : 0; // room the logo takes beside the name
    const w = text ? Math.min(214, Math.max(96, text.length * 10 + 30 + pic)) : 56, size = text ? Math.min(17, (w - 22 - pic) / (text.length * .56)) : 0, left = 125 - w / 2;
    return `<g transform="matrix(1 -.28 0 1 0 0)"><rect class="sign" x="${left}" y="-96" width="${w}" height="32" rx="6"/>
      ${logo ? `<rect class="sign-l" x="${text ? left + 5 : 113}" y="-92" width="24" height="24" rx="4"/><image href="${esc(logo)}" x="${text ? left + 6 : 114}" y="-91" width="22" height="22" preserveAspectRatio="xMidYMid meet"/>` : ''}
      ${text ? `<text class="sign-t" x="${125 + pic / 2}" y="-74.500" text-anchor="middle" font-size="${size.toFixed(1)}">${esc(text)}</text>` : ''}</g>`;
  }
  function roofGarden() {
    const tree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse class="garden-d" cx="0" cy="0" rx="9" ry="4"/><circle class="garden-d" cx="-1" cy="-11" r="8.500"/><circle class="garden" cx="2" cy="-13" r="7"/></g>`;
    return `<polygon class="l" points="4,-68 214,-127 118,-173 -96,-120"/>${tree(-52, -122, 1)}${tree(-22, -133, .8)}${tree(150, -146, 1.05)}${tree(110, -158, .85)}${tree(178, -131, .8)}
      <polygon class="t" points="34,-86 88,-101 60,-115 6,-100"/><polygon class="garden" points="36,-89 78,-100.600 57,-111 15,-99.500" opacity=".55"/>`;
  }

  /* ── Mind map ── */
  const LINKS = [['marketing', 'customers'], ['marketing', 'finance'], ['customers', 'finance'], ['products', 'finance'], ['operations', 'products'], ['economy', 'products'], ['finance', 'future']];
  function mindNodes(d) {
    const src = d.bundle?.business_mind?.nodes;
    const base = Array.isArray(src) && src.length === 7 ? src : [
      { id: 'finance', name: tr3('Finans', 'Finance', 'Finanzen'), route: 'insights:financial', summary: tr3('Satıştan geriye ne kaldığı.', 'What remains from sales.', 'Was vom Umsatz bleibt.') },
      { id: 'products', name: tr3('Ürünler', 'Products', 'Produkte'), route: 'insights:product', summary: tr3('Hangi ürünün kazandırdığı.', 'Which products earn.', 'Welche Produkte verdienen.') },
      { id: 'customers', name: tr3('Müşteriler', 'Customers', 'Kunden'), route: 'insights:customer', summary: tr3('Kimin geri döndüğü.', 'Who comes back.', 'Wer wiederkommt.') },
      { id: 'marketing', name: tr3('Pazarlama', 'Marketing', 'Marketing'), route: 'insights:marketing', summary: tr3('Reklam parasının ne getirdiği.', 'What ad money returns.', 'Was Werbung bringt.') },
      { id: 'operations', name: tr3('Operasyon', 'Operations', 'Betrieb'), route: 'insights:inventory', summary: tr3('Stok ve tedarik.', 'Stock and supply.', 'Bestand und Lieferung.') },
      { id: 'future', name: tr3('Gelecek', 'Future', 'Zukunft'), route: 'insights:forecasting', summary: tr3('Önümüzdeki 30 gün.', 'The next 30 days.', 'Die nächsten 30 Tage.') },
      { id: 'economy', name: tr3('Ekonomi', 'Economy', 'Ökonomie'), route: 'insights:simulator', summary: tr3('Kur, maliyet ve fiyat etkisi.', 'Currency, cost and price effects.', 'Kurse, Kosten und Preise.') },
    ];
    // The server writes percentages as "%34.5"; show them the way the rest of the page does.
    const metric = (m) => { const p = /^%?(-?\d+(?:\.\d+)?)%?$/.exec(String(m || '').trim()); return p && /%/.test(m) ? pct(p[1]) : (/^[—-]?$/.test(String(m || '').trim()) ? '' : m); };
    return base.map((n) => ({ ...n, metric: metric(n.metric), fam: D() ? D().family(n.id) : 'finance' }));
  }
  /* What changes when advertising gets x% more expensive while sales stay the same. Plain arithmetic, no forecast. */
  function rippleOf(d, x) {
    if (!(d.adSpend > 0) || d.profit === null || !(d.rev > 0)) return null;
    const extra = d.adSpend * x, profit = d.profit - extra;
    const rows = [{ id: 'marketing', label: 'ROAS', a: d.roas === null ? none() : d.roas.toLocaleString(({ en: 'en-US', de: 'de-DE' })[localStorage.getItem('ops-language')] || 'tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '×', b: d.roas === null ? none() : (d.roas / (1 + x)).toFixed(1) + '×' }];
    if (d.orders > 0) rows.push({ id: 'customers', label: tr3('Sipariş başına reklam', 'Ad cost per order', 'Werbekosten je Bestellung'), a: d.fmt(d.adSpend / d.orders), b: d.fmt((d.adSpend * (1 + x)) / d.orders) });
    if (d.orders > 0) rows.push({ id: 'products', label: tr3('Sipariş başına kâr', 'Profit per order', 'Gewinn je Bestellung'), a: d.fmt(d.profit / d.orders), b: d.fmt(profit / d.orders) });
    rows.push({ id: 'finance', label: tr3('Katkı kârı', 'Contribution profit', 'Deckungsbeitrag'), a: d.fmt(d.profit), b: d.fmt(profit) });
    rows.push({ id: 'margin', label: tr3('Kâr marjı', 'Profit margin', 'Marge'), a: pct((d.profit / d.rev) * 100), b: pct((profit / d.rev) * 100) });
    if (d.goal) rows.push({ id: 'future', label: tr3('Hedefe yakınlık', 'Goal progress', 'Zielerreichung'), a: pct((d.profit / d.goal) * 100, 0), b: pct((profit / d.goal) * 100, 0) });
    return { extra, rows };
  }
  const mindPos = (i) => { const a = (-90 + (i * 360) / 7) * Math.PI / 180; return [310 + Math.cos(a) * 232, 214 + Math.sin(a) * 160]; };
  function mindSvg(d, list) {
    const rp = st.ripple ? rippleOf(d, st.ripple / 100) : null;
    const at = Object.fromEntries(list.map((n, i) => [n.id, mindPos(i)]));
    const cur = list[st.mmIdx] || list[0];
    const hot = (a, b) => (rp ? rp.rows.some((r) => r.id === b) && ['marketing', 'customers', 'finance'].includes(a) : a === cur.id || b === cur.id);
    const links = LINKS.filter(([a, b]) => at[a] && at[b]).map(([a, b]) => {
      const [x1, y1] = at[a], [x2, y2] = at[b], mx = (x1 + x2) / 2, my = (y1 + y2) / 2, cx = mx + (310 - mx) * .45, cy = my + (214 - my) * .45, on = hot(a, b);
      const p = `M${x1.toFixed(0)} ${y1.toFixed(0)}Q${cx.toFixed(0)} ${cy.toFixed(0)} ${x2.toFixed(0)} ${y2.toFixed(0)}`;
      const fam = list.find((n) => n.id === a).fam;
      return `<path class="od-mm-link${on ? ' on' : ''}" data-fam="${fam}" d="${p}"/>${on && rp && !calm() ? `<circle class="od-mm-pulse" data-fam="${fam}" r="5"><animateMotion dur="1.6s" repeatCount="3" fill="freeze" path="${p}"/></circle>` : ''}`;
    }).join('');
    return `<svg class="ops-3d-mm-svg" viewBox="0 0 620 452" role="group" aria-label="${esc(tr3('İşletme zihin haritası', 'Business mind map', 'Business-Mindmap'))}">${links}
      <g class="od-mm-core"><circle cx="310" cy="222" r="38"/><text x="310" y="230">OPS.</text></g>
      ${list.map((n, i) => {
        const [x, y] = at[n.id], r = rp && rp.rows.find((q) => q.id === n.id), m = r ? r.b : (n.metric || '');
        return `<g class="ops-3d-mm-node${i === st.mmIdx ? ' active' : ''}" data-fam="${n.fam}" data-mm-pick="${i}" role="button" tabindex="0" aria-pressed="${i === st.mmIdx}" aria-label="${esc(n.name + (m ? ': ' + m : ''))}">
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="33"/><g transform="translate(${(x - 15).toFixed(1)} ${(y - 15).toFixed(1)}) scale(1.25)">${icon(famIcon(n.fam)).replace('viewBox="0 0 24 24"', 'viewBox="0 0 24 24" width="24" height="24" style="width:24px;height:24px"')}</g>
          <text x="${x.toFixed(1)}" y="${(y + 52).toFixed(1)}">${esc(n.name)}</text><text class="m${r ? ' down' : ''}" x="${x.toFixed(1)}" y="${(y + 70).toFixed(1)}">${esc(m)}</text></g>`;
      }).join('')}</svg>`;
  }
  const famIcon = (f) => ({ finance: 'financial', products: 'product', customers: 'customer', marketing: 'marketing', inventory: 'inventory', future: 'forecasting', market: 'market', tax: 'tax' }[f] || 'financial');
  function mindInfo(d, list) {
    const n = list[st.mmIdx] || list[0], can = rippleOf(d, .1), rp = st.ripple ? rippleOf(d, st.ripple / 100) : null;
    return `<div class="od-info-main" data-fam="${n.fam}"><h3>${esc(n.name)}</h3><div class="ops-3d-big">${esc(n.metric || none())}</div><p class="ops-3d-desc">${esc(n.summary)}</p></div>
      ${can ? `<div class="od-ripple"><label for="ops-3d-ripple"><span>${esc(tr3('Reklam pahalanırsa ne olur?', 'What if ads get more expensive?', 'Was, wenn Werbung teurer wird?'))}</span><b>+${pct(st.ripple, 0)}</b></label>
        <input id="ops-3d-ripple" type="range" min="0" max="50" step="5" value="${st.ripple}"/>
        ${rp ? `<ul>${rp.rows.map((r) => `<li><span>${esc(r.label)}</span><b><s>${esc(r.a)}</s>${esc(r.b)}</b></li>`).join('')}</ul><p>${esc(tr3('Satış adedi ve fiyat aynı kalırsa. Bu bir tahmin değil, doğrudan hesap.', 'If units sold and prices stay the same. Direct arithmetic, not a forecast.', 'Bei gleicher Menge und gleichem Preis. Direkte Rechnung, keine Prognose.'))}</p>` : `<p>${esc(tr3('Kaydır; etkinin reklamdan müşteriye, ürüne ve kâra nasıl yayıldığını gör.', 'Slide to see the effect travel from ads to customers, products and profit.', 'Schieben Sie und sehen Sie, wie sich der Effekt ausbreitet.'))}</p>`}</div>`
      : `<p class="od-empty">${esc(tr3('Reklam ve kâr verisi bağlandığında burada maliyet artışının etkisini deneyebilirsin.', 'Once ad and profit data are connected you can test cost changes here.', 'Mit Werbe- und Gewinndaten testen Sie hier Kostenänderungen.'))}</p>`}
      <div class="od-info-foot"><button type="button" class="exp2-btn exp2-btn-primary" id="ops-3d-mm-jump">${esc(tr3(`${n.name} analizini aç`, `Open ${n.name}`, `${n.name} öffnen`))}</button></div>`;
  }

  /* ── Growth steps: equal steps because they are milestones, not amounts. ── */
  function stairsSvg(d, sel) {
    const S = [
      { i: 0, t: tr3('Satış var', 'Selling', 'Umsatz'), ok: d.rev === null ? null : d.rev > 0, s: d.fmt(d.rev), fam: 'products' },
      { i: 1, t: tr3('Reklam geri dönüyor', 'Ads pay back', 'Werbung zahlt sich'), ok: d.roas === null ? null : d.roas > 1, s: d.roas === null ? none() : d.roas.toLocaleString(({ en: 'en-US', de: 'de-DE' })[localStorage.getItem('ops-language')] || 'tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '×', fam: 'marketing' },
      { i: 3, t: tr3('Kâr ediyor', 'Profitable', 'Profitabel'), ok: d.profit === null ? null : d.profit > 0, s: d.margin === null ? none() : pct(d.margin), fam: 'finance' },
      { i: 2, t: tr3('Vergi hazır', 'Tax covered', 'Steuer gedeckt'), ok: d.taxPct === null ? null : d.taxPct >= 100, s: d.taxPct === null ? none() : pct(d.taxPct, 0), fam: 'tax' },
      { i: 4, t: tr3('Hedefe ulaştı', 'Goal reached', 'Ziel erreicht'), ok: d.goalPct === null ? null : d.goalPct >= 100, s: d.goalPct === null ? noGoal(d) : pct(d.goalPct, 0), fam: 'future' },
    ];
    let here = -1;
    while (here + 1 < S.length && S[here + 1].ok) here++;
    const P = D().prism;
    return { note: here < 0 ? tr3('İlk basamak: ilk satış.', 'First step: the first sale.', 'Erste Stufe: der erste Verkauf.') : (here === S.length - 1 ? tr3('Bütün basamaklar tamam.', 'Every step is done.', 'Alle Stufen erreicht.') : tr3(`Sıradaki basamak: ${S[here + 1].t.toLocaleLowerCase('tr')}.`, `Next step: ${S[here + 1].t.toLowerCase()}.`, `Nächste Stufe: ${S[here + 1].t}.`)),
      svg: `<svg class="od-steps" viewBox="0 0 580 446" role="group" aria-label="${esc(modeLabel('stairs'))}">${S.map((s, q) => {
        const x = 70 + q * 110, h = 56 + q * 50, y = 340, top = y - h - 27;
        return `<g class="${s.ok ? 'done' : ''}${sel === s.i ? ' active' : ''}" data-fam="${s.fam}" data-3d-pick="${s.i}" role="button" tabindex="0" aria-pressed="${sel === s.i}" aria-label="${esc(s.t + ': ' + s.s)}">${P(x, y, 104, h)}
          ${q === here ? `<rect class="here" x="${x - 54}" y="${top - 47}" width="108" height="28" rx="14"/><path class="here" d="M${x - 6} ${top - 20}h12l-6 8z"/><text class="here-t" x="${x}" y="${top - 28}">${esc(tr3('Buradasın', 'You are here', 'Hier sind Sie'))}</text>` : ''}
          <text x="${x}" y="${y + 30 + (q % 2) * 34}">${esc(s.t)}</text><text class="s" x="${x}" y="${y + 46 + (q % 2) * 34}">${esc(s.s)}</text></g>`;
      }).join('')}</svg>` };
  }

  /* ── Glass cubes filled to the exact percentage. ── */
  function cube(p, o) {
    const w = 84, dy = 42, H = 150, x = 100, y = 236, h = p === null ? 0 : (p / 100) * H;
    const pt = (a) => a.map((q) => q.join(',')).join(' ');
    return `<button type="button" class="od-cube${p === null ? ' na' : ''}${o.active ? ' active' : ''}" data-fam="${o.fam}" data-3d-pick="${o.i}" aria-pressed="${o.active}"><svg viewBox="0 0 200 250" aria-hidden="true">
      <ellipse class="od-shadow" cx="100" cy="206" rx="98" ry="40"/><path class="back" d="M${x} ${y - 2 * dy}V${y - 2 * dy - H}M${x} ${y - 2 * dy}L${x - w} ${y - dy}M${x} ${y - 2 * dy}L${x + w} ${y - dy}"/>
      ${h > 0 ? `<polygon class="fl" points="${pt([[x - w, y - dy], [x, y], [x, y - h], [x - w, y - dy - h]])}"/><polygon class="fr" points="${pt([[x, y], [x + w, y - dy], [x + w, y - dy - h], [x, y - h]])}"/><polygon class="ft" points="${pt([[x, y - h], [x + w, y - dy - h], [x, y - 2 * dy - h], [x - w, y - dy - h]])}"/>` : ''}
      <polygon class="glass" points="${pt([[x - w, y - dy], [x, y], [x, y - H], [x - w, y - dy - H]])}"/><polygon class="glass" points="${pt([[x, y], [x + w, y - dy], [x + w, y - dy - H], [x, y - H]])}"/><polygon class="glass" points="${pt([[x, y - H], [x + w, y - dy - H], [x, y - 2 * dy - H], [x - w, y - dy - H]])}"/></svg>
      <b>${esc(p === null ? o.missing : pct(p, 0))}</b><span>${esc(o.label)}</span></button>`;
  }

  function stageHtml(d, nodes, enter) {
    const sel = st.selectedIdx;
    if (st.mode === 'mindmap') return { html: mindSvg(d, mindNodes(d)), note: '' };
    if (st.mode === 'stairs') { const s = stairsSvg(d, sel); return { html: s.svg, note: s.note }; }
    if (st.mode === 'vault') {
      return { html: `<div class="od-cubes">${cube(d.taxPct, { fam: 'tax', i: 2, active: sel === 2, label: tr3('Vergi için ayrılan', 'Set aside for tax', 'Für Steuern zurückgelegt'), missing: none() })}${cube(d.goalPct, { fam: 'finance', i: 4, active: sel === 4, label: tr3('Aylık kâr hedefi', 'Monthly profit goal', 'Monatliches Gewinnziel'), missing: noGoal(d) })}</div>`,
        note: tr3('Doluluk, gerçek orandır.', 'The fill level is the exact ratio.', 'Der Füllstand entspricht dem Verhältnis.') };
    }
    if (st.mode === 'towers') {
      const row = [
        { i: 0, label: tr3('Satış', 'Sales', 'Umsatz'), v: d.rev, fam: 'products' },
        { i: 3, label: tr3('Katkı kârı', 'Contribution profit', 'Deckungsbeitrag'), v: d.profit === null ? null : Math.max(0, d.profit), t: d.fmt(d.profit), fam: 'finance' },
        { i: 1, label: tr3('Reklam', 'Ads', 'Werbung'), v: d.adSpend, fam: 'marketing' },
        { i: 2, label: tr3('Vergi payı', 'Tax due', 'Steuer'), v: d.taxDue, fam: 'tax' },
      ];
      const t = D().towers(row.map((r) => ({ label: r.label, value: r.v, text: r.t || d.fmt(r.v), fam: r.fam, cls: sel === r.i ? 'active' : '', attr: ` data-3d-pick="${r.i}" aria-pressed="${sel === r.i}"` })), { height: 210, width: 58 });
      return { html: t || `<p class="od-empty">${esc(none())}</p>`, note: tr3('Hepsi aynı ölçekte: iki kat yüksek, iki kat para.', 'One shared scale: twice as tall is twice the money.', 'Ein Maßstab: doppelt so hoch ist doppelt so viel.') };
    }
    return { html: buildingSvg(nodes, sel, enter), note: '' };
  }

  function infoHtml(d, nodes) {
    if (st.mode === 'mindmap') return mindInfo(d, mindNodes(d));
    const has = st.selectedIdx !== null && nodes[st.selectedIdx];
    const n = has ? nodes[st.selectedIdx] : { name: tr3('Tüm işletme', 'Whole business', 'Gesamtes Geschäft'), big: d.fmt(d.profit), fam: 'finance', desc: tr3('Katkı kârın. İncelemek için bir kata dokun.', 'Your contribution profit. Tap a floor to look closer.', 'Ihr Deckungsbeitrag. Tippen Sie auf eine Etage.') };
    return `<div class="od-info-main" data-fam="${n.fam}" aria-live="polite"><h3>${esc(n.name)}</h3><div class="ops-3d-big">${esc(n.big)}</div><p class="ops-3d-desc">${esc(n.desc)}</p></div>
      <div class="ops-3d-list">${[4, 3, 2, 1, 0].map((i) => `<button type="button" class="ops-3d-item${st.selectedIdx === i ? ' active' : ''}" data-fam="${nodes[i].fam}" data-3d-pick="${i}" aria-pressed="${st.selectedIdx === i}"><span>${esc(nodes[i].name)}</span><b>${esc(nodes[i].short)}</b></button>`).join('')}</div>
      <div class="od-info-foot">${has ? `<button type="button" class="exp2-btn exp2-btn-primary" id="ops-3d-jump">${esc(n.page === 'personalize' ? (d.goalElsewhere ? tr3('Hedefi aç', 'Open goal', 'Ziel öffnen') : d.goal ? tr3('Hedefi düzenle', 'Edit goal', 'Ziel bearbeiten') : tr3('Hedef belirle', 'Set a goal', 'Ziel setzen')) : tr3('Analizi aç', 'Open analysis', 'Analyse öffnen'))}</button><button type="button" class="exp2-btn" id="ops-3d-reset">${esc(tr3('Seçimi kaldır', 'Clear selection', 'Auswahl aufheben'))}</button>` : ''}</div>`;
  }

  function renderOverview3D() {
    const ov = document.getElementById('overview');
    if (!ov || !D()) return;
    let host = document.getElementById('ops-3d-cockpit');
    if (!host) {
      const stats = ov.querySelector('.stats');
      if (!stats) return;
      host = document.createElement('div');
      host.id = 'ops-3d-cockpit';
      stats.after(host);
    }
    const d = gatherData(), nodes = buildNodes(d);
    const visible = host.offsetParent !== null;
    const enter = !st.entered && visible && d.rev !== null && !st.collapsed;
    if (enter) st.entered = true;
    const s = st.collapsed ? null : stageHtml(d, nodes, enter);
    // The list and the drawing share their numbers, so remember which of the two the keyboard was on.
    const at = host.contains(document.activeElement) ? document.activeElement : null;
    const own = at && ['data-3d-mode', 'data-mm-pick', 'data-3d-pick'].find((a) => at.hasAttribute(a));
    const focusKey = !at ? null : at.id ? `#${at.id}` : own ? `${at.closest('.ops-3d-info') ? '.ops-3d-info ' : at.closest('.ops-3d-stage') ? '.ops-3d-stage ' : ''}[${own}="${at.getAttribute(own)}"]` : null;

    host.innerHTML = `<section class="ops-3d-wrap" data-mode="${st.mode}">
      <div class="od-3d-head"><div><h2>${esc(myName() ? myName() + tr3(', tek bakışta', ' at a glance', ' auf einen Blick') : tr3('İşletmen tek bakışta', 'Your business at a glance', 'Ihr Geschäft auf einen Blick'))}</h2></div>
        <div class="od-3d-tools">${st.collapsed ? '' : `<div class="ops-3d-tabs" role="group" aria-label="${esc(tr3('Görünüm', 'View', 'Ansicht'))}">${MODES.map((m) => `<button type="button" class="ops-3d-tab${st.mode === m ? ' active' : ''}" data-3d-mode="${m}" aria-pressed="${st.mode === m}">${icon(modeIcon[m])}${esc(modeLabel(m))}</button>`).join('')}</div>`}
          <button type="button" class="exp2-btn exp2-btn-sm exp2-btn-tertiary" id="ops-3d-collapse" aria-expanded="${!st.collapsed}">${esc(st.collapsed ? tr3('Sahneyi aç', 'Show stage', 'Bühne öffnen') : tr3('Küçült', 'Collapse', 'Minimieren'))}</button></div></div>
      ${s ? `<div class="ops-3d-grid"><div class="ops-3d-stage" id="ops-3d-stage">${s.html}${s.note ? `<p class="od-stage-note">${esc(s.note)}</p>` : ''}</div><div class="ops-3d-info">${infoHtml(d, nodes)}</div></div>` : ''}
    </section>`;
    bind(host, d, nodes);
    if (focusKey) host.querySelector(focusKey)?.focus({ preventScroll: true });
  }

  /* Picking a floor only toggles classes, so the storey can slide instead of being redrawn. */
  function pick(host, d, nodes, idx) {
    st.selectedIdx = idx;
    if (st.mode !== 'tower') { renderOverview3D(); return; }
    host.querySelectorAll('.ops-iso-floor').forEach((f) => {
      const on = Number(f.getAttribute('data-3d-pick')) === idx;
      f.classList.toggle('active', on); f.setAttribute('aria-pressed', String(on));
    });
    const info = host.querySelector('.ops-3d-info');
    const back = info.contains(document.activeElement) ? document.activeElement.getAttribute('data-3d-pick') : null;
    info.innerHTML = infoHtml(d, nodes);
    bindInfo(host, d, nodes);
    if (back !== null) info.querySelector(`[data-3d-pick="${back}"]`)?.focus({ preventScroll: true });
  }

  function bindPicks(root, host, d, nodes) {
    root.querySelectorAll('[data-3d-pick]').forEach((el) => {
      const idx = Number(el.getAttribute('data-3d-pick'));
      const toggle = () => pick(host, d, nodes, st.selectedIdx === idx ? null : idx);
      el.onclick = toggle;
      el.onkeydown = (e) => {
        const go = (i) => { e.preventDefault(); pick(host, d, nodes, i); host.querySelector(`.ops-iso-floor[data-3d-pick="${i}"]`)?.focus({ preventScroll: true }); };
        if ((e.key === 'Enter' || e.key === ' ') && el.tagName !== 'BUTTON') { e.preventDefault(); toggle(); }
        else if (e.key === 'Escape') pick(host, d, nodes, null);
        else if (e.key === 'ArrowUp' && st.mode === 'tower') go(Math.min(4, idx + 1));
        else if (e.key === 'ArrowDown' && st.mode === 'tower') go(Math.max(0, idx - 1));
      };
    });
  }
  function bindInfo(host, d, nodes) {
    const info = host.querySelector('.ops-3d-info');
    if (!info) return;
    bindPicks(info, host, d, nodes);
    const reset = info.querySelector('#ops-3d-reset');
    if (reset) reset.onclick = () => pick(host, d, nodes, null);
    const jump = info.querySelector('#ops-3d-jump');
    if (jump) jump.onclick = () => { if (typeof window.go === 'function') window.go(nodes[st.selectedIdx].page); };
    const mj = info.querySelector('#ops-3d-mm-jump');
    if (mj) mj.onclick = () => {
      const n = mindNodes(d)[st.mmIdx];
      if (n && n.route && window.OPS_EXP2?.navigate) window.OPS_EXP2.navigate('insights', { insightDomain: n.route.split(':')[1] || 'financial' });
    };
    const r = info.querySelector('#ops-3d-ripple');
    if (r) r.oninput = () => {
      st.ripple = Number(r.value) || 0;
      const list = mindNodes(d);
      host.querySelector('#ops-3d-stage').innerHTML = mindSvg(d, list);
      bindMind(host, d, nodes);
      info.innerHTML = mindInfo(d, list);
      bindInfo(host, d, nodes);
      info.querySelector('#ops-3d-ripple')?.focus({ preventScroll: true });
    };
  }
  function bindMind(host) {
    host.querySelectorAll('[data-mm-pick]').forEach((el) => {
      const go = () => { st.mmIdx = Number(el.getAttribute('data-mm-pick')) || 0; renderOverview3D(); };
      el.onclick = go;
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
  }
  function bind(host, d, nodes) {
    host.querySelector('#ops-3d-collapse').onclick = () => {
      st.collapsed = !st.collapsed;
      localStorage.setItem('ops_3d_collapsed', st.collapsed ? '1' : '0');
      renderOverview3D();
      host.querySelector('#ops-3d-collapse')?.focus({ preventScroll: true });
    };
    const tabs = host.querySelector('.ops-3d-tabs');
    host.querySelectorAll('[data-3d-mode]').forEach((b) => {
      b.onclick = () => {
        const keep = tabs ? tabs.scrollLeft : 0;
        st.mode = b.getAttribute('data-3d-mode');
        localStorage.setItem('ops_3d_mode', st.mode);
        renderOverview3D();
        const t = host.querySelector('.ops-3d-tabs');
        if (t) t.scrollLeft = keep;
      };
    });
    const stage = host.querySelector('#ops-3d-stage');
    if (stage) bindPicks(stage, host, d, nodes);
    bindMind(host);
    bindInfo(host, d, nodes);
  }

  /* Older tax and ads pages used to repeat a small 3D panel; the insight page above them now carries
     the full drawing, so remove any leftover copy instead of showing the same number twice. */
  function renderSection3DMinis() {
    ['ops-3d-tax-mini', 'ops-3d-ads-mini'].forEach((id) => document.getElementById(id)?.remove());
  }

  function renderAll3D() {
    renderOverview3D();
    renderSection3DMinis();
  }

  function init() {
    renderAll3D();
    const txBody = document.getElementById('transactions');
    if (txBody && !txBody._v3dObs) {
      new MutationObserver(() => setTimeout(renderAll3D, 30)).observe(txBody, { childList: true });
      txBody._v3dObs = true;
    }
  }

  const later = (ms) => () => setTimeout(renderAll3D, ms);
  document.addEventListener('ops-language-change', later(40));
  document.addEventListener('ops-fx-change', later(40));
  document.addEventListener('ops-my-name', later(0));
  document.addEventListener('ops-auth-changed', later(250));
  document.addEventListener('ops-bundle-updated', later(20));
  document.addEventListener('ops-report-data-changed', later(50));
  document.addEventListener('ops-tax-updated', later(50));

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
