(() => {
  const langs = {
    tr: {
      nav: 'Raporlar',
      eyebrow: 'YÖNETİCİ RAPORLARI · PDF & EXCEL',
      title: 'İşletme raporunuzu indirin.',
      sub: 'Gelir ve giderlerin, ürün maliyetlerin, reklam getirin ve müşteri grupların tek dosyada.',
      box: 'Finansal & Operasyonel Özet',
      privacy: 'Rapor canlı mağaza + reklam verileriniz ve tarayıcı kayıtlarınızdan anlık olarak üretilir.',
      demo: 'Ön izleme verileri içerebilir; Shopify bağlandığında canlı veriler otomatik dahil edilir.',
      liveMode: 'Canlı Mağaza & Reklam Verisi Dahil',
      currency: 'Rapor para birimi',
      income: 'Toplam gelir',
      expense: 'Toplam gider',
      profit: 'Katkı kârı',
      adSpend: 'Reklam harcaması',
      roasLbl: 'Genel ROAS',
      skuCountLbl: 'Kayıtlı SKU',
      transactions: 'İşlem Hareketleri',
      date: 'Tarih',
      description: 'Açıklama',
      type: 'Tür',
      amount: 'Orijinal tutar',
      converted: 'Rapor tutarı',
      incomeType: 'Gelir',
      expenseType: 'Gider',
      report: 'OPS Intelligence — Yönetici Finans & Performans Raporu',
      generated: 'Oluşturulma',
      pdf: 'Yönetici PDF İndir',
      excel: 'Çoklu Sekme Excel (.xlsx) İndir',
      unavailable: 'Kur bulunamadığı için dönüşüm yapılamıyor. Lütfen tekrar deneyin.',
      reportBtn: 'Raporları aç',
      error: 'Rapor oluşturulamadı. Lütfen tekrar deneyin.',
      sheet: 'Özet',
      records: 'İşlemler',
      skuSheet: 'SKU & Maliyetler',
      adsSheet: 'Reklamlar & ROAS',
      custSheet: 'Müşteri & Cohort',
      skuTitle: 'Ürün / SKU Bazlı Kârlılık Özeti',
      adsTitle: 'Kanal & Reklam Performansı (ROAS / CPC)',
      custTitle: 'Müşteri LTV & Cohort Özeti',
      confidential: 'OPS Intelligence · Gizli İşletme Raporu',
      pageLbl: 'Sayfa',
    },
    en: {
      nav: 'Reports',
      eyebrow: 'EXECUTIVE REPORTS · PDF & EXCEL',
      title: 'Download your business report.',
      sub: 'Export your P&L ledger, product costs, ad spend ROAS, and customer cohorts in one executive-ready file.',
      box: 'Financial & Operational Summary',
      privacy: 'Generated directly from your live store, ad metrics, and workspace ledger.',
      demo: 'May include preview records when no store is connected yet.',
      liveMode: 'Includes Live Store & Ads Data',
      currency: 'Report currency',
      income: 'Total revenue',
      expense: 'Total expenses',
      profit: 'Contribution profit',
      adSpend: 'Ad spend',
      roasLbl: 'Blended ROAS',
      skuCountLbl: 'Tracked SKUs',
      transactions: 'Transactions',
      date: 'Date',
      description: 'Description',
      type: 'Type',
      amount: 'Original amount',
      converted: 'Converted',
      incomeType: 'Income',
      expenseType: 'Expense',
      report: 'OPS Intelligence — Executive Profit & Performance Report',
      generated: 'Generated',
      pdf: 'Download Executive PDF',
      excel: 'Download Multi-Sheet Excel (.xlsx)',
      unavailable: 'Exchange rates are unavailable. Please try again.',
      reportBtn: 'Open reports',
      error: 'Could not create the report. Please try again.',
      sheet: 'Summary',
      records: 'Transactions',
      skuSheet: 'SKU & Costs',
      adsSheet: 'Ads & ROAS',
      custSheet: 'Customers & Cohort',
      skuTitle: 'Product / SKU Profitability',
      adsTitle: 'Ad Channel Performance (ROAS / CPC)',
      custTitle: 'Customer LTV & Cohort Summary',
      confidential: 'OPS Intelligence · Confidential Business Report',
      pageLbl: 'Page',
    },
    de: {
      nav: 'Berichte',
      eyebrow: 'MANAGEMENT-BERICHTE · PDF & EXCEL',
      title: 'Laden Sie Ihren Geschäftsbericht herunter.',
      sub: 'Exportieren Sie Einnahmen, Produktkosten, Werbe-ROAS und Kundenkohorten im professionellen Format.',
      box: 'Finanz- & Leistungsübersicht',
      privacy: 'Direkt aus Ihren Live-Shop-, Werbe- und Buchungsdaten erstellt.',
      demo: 'Kann ohne verbundenen Shop Beispieldaten enthalten.',
      liveMode: 'Enthält Live-Shop- & Werbedaten',
      currency: 'Berichtswährung',
      income: 'Gesamteinnahmen',
      expense: 'Gesamtausgaben',
      profit: 'Deckungsbeitrag',
      adSpend: 'Werbeausgaben',
      roasLbl: 'Gesamt-ROAS',
      skuCountLbl: 'Erfasste SKUs',
      transactions: 'Transaktionen',
      date: 'Datum',
      description: 'Beschreibung',
      type: 'Art',
      amount: 'Originalbetrag',
      converted: 'Berichtswährung',
      incomeType: 'Einnahme',
      expenseType: 'Ausgabe',
      report: 'OPS Intelligence — Executive Finanz- & Performance-Bericht',
      generated: 'Erstellt',
      pdf: 'Executive PDF laden',
      excel: 'Multi-Tab Excel (.xlsx) laden',
      unavailable: 'Wechselkurse sind nicht verfügbar. Bitte versuchen Sie es erneut.',
      reportBtn: 'Berichte öffnen',
      error: 'Der Bericht konnte nicht erstellt werden. Bitte versuchen Sie es erneut.',
      sheet: 'Übersicht',
      records: 'Transaktionen',
      skuSheet: 'SKU & Kosten',
      adsSheet: 'Werbung & ROAS',
      custSheet: 'Kunden & Kohorten',
      skuTitle: 'SKU-Rentabilität & Kosten',
      adsTitle: 'Werbekanäle (ROAS / CPC)',
      custTitle: 'Kunden-LTV & Kohorten',
      confidential: 'OPS Intelligence · Vertraulicher Bericht',
      pageLbl: 'Seite',
    },
  };

  const t = () => langs[localStorage.getItem('ops-language')] || langs.tr;
  // Column headings follow the app language, like the rest of the file.
  const said = (tr, en, de) => ({ en, de })[localStorage.getItem('ops-language')] || tr;
  const nav = document.querySelector('.nav');
  const button = document.createElement('button');
  button.dataset.page = 'reports';
  button.innerHTML = '<i><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/></svg></i><span></span>';
  nav.append(button);

  const section = document.createElement('section');
  section.id = 'reports';
  section.className = 'section';
  document.querySelector('.content').append(section);
  button.onclick = () => {
    go('reports');
    renderReport();
  };

  const x = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function description(r) {
    const code = localStorage.getItem('ops-language') || 'tr';
    const names = {
      'Online mağaza satışları': { en: 'Online store sales', de: 'Online-Shop-Umsätze' },
      'Ürün ve operasyon giderleri': { en: 'Product and operating expenses', de: 'Produkt- und Betriebsausgaben' },
    };
    return names[r.description]?.[code] || r.description;
  }

  function snapshot() {
    const currency = opsFx.currency();
    const liveProfit = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot() : null;
    const adsSnap = typeof window.opsGetAdsSnapshot === 'function' ? window.opsGetAdsSnapshot() : null;
    const hasLiveStore = Boolean(liveProfit && liveProfit.connected);
    const rawItems = hasLiveStore
      ? (Array.isArray(liveProfit.transactions) ? liveProfit.transactions : []).map((x) => ({ ...x, description: window.opsLedgerText ? window.opsLedgerText(x.description) : x.description }))
      : items;

    const mapped = rawItems.map((a) => ({
      ...a,
      currency: a.currency || (hasLiveStore ? (liveProfit.currency || 'TRY') : 'TRY'),
      converted: opsFx.convert(Number(a.amount), a.currency || (hasLiveStore ? (liveProfit.currency || 'TRY') : 'TRY'), currency),
    }));
    const ok = mapped.every((r) => r.converted !== null && Number.isFinite(r.converted));

    let income = ok ? mapped.filter((r) => r.type === 'income').reduce((a, r) => a + r.converted, 0) : null;
    let expense = ok ? mapped.filter((r) => r.type === 'expense').reduce((a, r) => a + r.converted, 0) : null;
    let profit = ok ? income - expense : null;

    if (hasLiveStore && liveProfit.pnl && ok) {
      const storeCur = liveProfit.currency || 'USD';
      const pnl = liveProfit.pnl;
      const netSalesConv = opsFx.convert(Number(pnl.net_sales || 0), storeCur, currency);
      if (netSalesConv !== null) {
        // The server's own figure wins: it also knows refunds and fees that these lines miss.
        const netConv = pnl.net_profit === null || pnl.net_profit === undefined ? null : opsFx.convert(Number(pnl.net_profit), storeCur, currency);
        income = netSalesConv;
        // No profit means a cost is missing (an ad account whose currency has no rate); leaving it out would overstate profit.
        profit = netConv !== null && Number.isFinite(netConv) ? netConv : null;
        expense = profit === null ? null : netSalesConv - profit;
      }
    }

    const skus = Array.isArray(liveProfit?.skus) ? liveProfit.skus : [];
    const cohorts = Array.isArray(liveProfit?.cohorts) ? liveProfit.cohorts : [];
    const customers = Array.isArray(liveProfit?.customers) ? liveProfit.customers : [];
    const adsChannels = Array.isArray(adsSnap?.channels) ? adsSnap.channels : [];
    const adsCampaigns = Array.isArray(adsSnap?.campaigns) ? adsSnap.campaigns : [];
    const adsSummary = adsSnap?.summary || { total_spend: 0, total_revenue: 0, roas: 0, cpc: 0, ctr: 0 };
    const adsCurrency = adsSummary.currency || adsCampaigns[0]?.currency || currency;
    const adSpendTotal = opsFx.convert(Number(adsSummary.total_spend || 0), adsCurrency, currency);

    return {
      currency,
      rows: mapped,
      ok,
      income,
      expense,
      profit,
      hasLiveStore,
      shopDomain: liveProfit?.shop_domain || '',
      storeCurrency: liveProfit?.currency || currency,
      pnl: liveProfit?.pnl || null,
      ltv: liveProfit?.ltv_summary || null,
      skus,
      cohorts,
      customers,
      adsChannels,
      adsCampaigns,
      adsSummary,
      adsCurrency,
      adSpendTotal,
      rate: opsFx.message(),
      date: new Date().toLocaleString(({ tr: 'tr-TR', en: 'en-US', de: 'de-DE' })[localStorage.getItem('ops-language')] || 'tr-TR'),
    };
  }

  // Hand-entered records are plain income minus expenses; only a connected store has a contribution profit.
  const profitName = (s) => (s.hasLiveStore ? t().profit : ({ en: 'Net result', de: 'Ergebnis' })[localStorage.getItem('ops-language')] || 'Net sonuç');

  function renderReport() {
    const l = t();
    const s = snapshot();
    const fmt = (n) => opsFx.format(n, s.currency);
    button.querySelector('span').textContent = l.nav;
    const marginPct = s.income > 0 && s.profit !== null ? ((s.profit / s.income) * 100).toFixed(1) : '—';

    section.innerHTML = `
      <div class="heading">
        <div>
          <div class="eyebrow">${l.eyebrow}</div>
          <h1>${l.title}</h1>
          <p class="muted">${l.sub}</p>
        </div>
      </div>
      <div class="card panel report-panel">
        <div class="panelhead">
          <div>
            <h2>${l.box}</h2>
            <p>${l.privacy}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            ${s.hasLiveStore ? `<span class="pill" style="background:var(--od-wash-positive,#edf7ed);color:var(--ops-positive,#1b5e20);border-color:var(--od-edge-positive,#b7dfba)">✓ ${x(s.shopDomain)}</span>` : ''}
            <span class="pill">${l.currency}: ${s.currency}</span>
          </div>
        </div>
        <p class="report-note">${s.hasLiveStore ? l.liveMode : l.demo}</p>
        <div class="report-totals" style="grid-template-columns:repeat(auto-fit,minmax(175px,1fr))">
          <div><span>${l.income}</span><strong>${fmt(s.income)}</strong></div>
          <div><span>${l.expense}</span><strong>${fmt(s.expense)}</strong></div>
          <div><span>${profitName(s)}</span><strong style="color:${Number(s.profit || 0) >= 0 ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-negative,#9e2a2b)'}">${fmt(s.profit)} (%${marginPct})</strong></div>
          <div><span>${l.adSpend} · ${l.roasLbl}</span><strong>${Number(s.adsSummary.roas) > 0 ? Number(s.adsSummary.roas).toFixed(2) + '×' : '—'}</strong></div>
          <div><span>${l.skuCountLbl}</span><strong>${s.skus.length}</strong></div>
        </div>
        <p class="report-note">${x(s.rate)}</p>
        <div class="report-actions">
          <button class="primary" id="report-pdf" ${s.ok ? '' : 'disabled'}>${l.pdf}</button>
          <button class="secondary" id="report-xlsx" ${s.ok ? '' : 'disabled'}>${l.excel}</button>
        </div>
        <p class="report-error" role="status">${s.ok ? '' : l.unavailable}</p>
        <h2>${l.transactions}</h2>
        <div class="report-scroll">
          <table class="table">
            <thead><tr><th>${l.date}</th><th>${l.description}</th><th>${l.type}</th><th>${l.amount}</th><th>${l.converted}</th></tr></thead>
            <tbody>
              ${s.rows.map((r) => `
                <tr>
                  <td>${x(r.date)}</td>
                  <td>${x(description(r))}</td>
                  <td><span style="padding:3px 9px;border-radius:99px;font-size:11.5px;font-weight:700;background:${r.type === 'income' ? '#edf7ed' : '#fdecec'};color:${r.type === 'income' ? '#1b5e20' : '#9e2a2b'}">${r.type === 'income' ? l.incomeType : l.expenseType}</span></td>
                  <td>${x(opsFx.format(r.amount, r.currency))}</td>
                  <td><strong>${x(fmt(r.converted))}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    section.querySelector('#report-pdf').onclick = () => downloadPDF(s);
    section.querySelector('#report-xlsx').onclick = () => downloadXLSX(s);
  }

  document.addEventListener('ops-language-change', renderReport);
  document.addEventListener('ops-fx-change', renderReport);
  document.addEventListener('ops-report-data-changed', renderReport);
  renderReport();

  const style = document.createElement('style');
  style.textContent = '.report-panel{max-width:1100px}.report-note{margin:16px 0!important;line-height:1.5;color:var(--ops-muted,#847a69)!important;font-size:13px!important}.report-totals{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:18px}.report-totals div{background:var(--od-well,#f8f6f1);border:1px solid var(--od-line,#eee6d8);border-radius:10px;padding:16px}.report-totals span{display:block;color:var(--ops-muted,#847a69);font-size:13px;font-weight:550}.report-totals strong{display:block;margin-top:7px;font-size:19px}.report-actions{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}.report-scroll{overflow:auto}.report-error{color:var(--ops-negative,#a43729)!important}.report-actions button:disabled{opacity:.5;cursor:not-allowed}@media(max-width:700px){.report-totals{grid-template-columns:1fr}}';
  document.head.append(style);

  const addBtn = document.createElement('button');
  addBtn.className = 'secondary';
  addBtn.type = 'button';
  addBtn.style.marginRight = '10px';
  addBtn.onclick = () => { go('reports'); renderReport(); };
  document.querySelector('#overview .heading > button').before(addBtn);
  function labelButton() { addBtn.textContent = t().reportBtn; }
  labelButton();
  document.addEventListener('ops-language-change', labelButton);

  function save(bytes, name, type) {
    const blob = new Blob([bytes], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  // The document writers and their font are 2.2 MB. Only a download needs them, so only a download fetches them.
  const loadedLibs = {};
  function useLib(file) {
    if (!loadedLibs[file]) {
      loadedLibs[file] = new Promise((done, fail) => {
        const el = document.createElement('script');
        el.src = file;
        el.onload = done;
        el.onerror = () => { delete loadedLibs[file]; el.remove(); fail(new Error(file)); };
        document.head.append(el);
      });
    }
    return loadedLibs[file];
  }

  async function downloadPDF(s) {
    const l = t();
    try {
      await Promise.all(['/pdf-lib.min.js?v=1', '/fontkit.min.js?v=1', '/report-font.js?v=1'].map(useLib));
      const pdf = await PDFLib.PDFDocument.create();
      pdf.registerFontkit(fontkit);
      const bytes = Uint8Array.from(atob(OPS_REPORT_FONT), (c) => c.charCodeAt(0));
      const font = await pdf.embedFont(bytes, { subset: true });
      const { rgb } = PDFLib;

      const COL = {
        dark: rgb(0.09, 0.082, 0.063),
        gold: rgb(0.788, 0.588, 0.227),
        cream: rgb(0.973, 0.965, 0.945),
        zebra: rgb(0.985, 0.98, 0.968),
        border: rgb(0.88, 0.85, 0.79),
        text: rgb(0.14, 0.13, 0.1),
        muted: rgb(0.45, 0.42, 0.36),
        green: rgb(0.106, 0.369, 0.125),
        red: rgb(0.62, 0.165, 0.169),
        white: rgb(1, 1, 1),
      };

      const W = 595;
      const H = 842;
      const M = 36;
      const CW = W - M * 2;
      const pages = [];
      let page = null;
      let y = 0;

      const trimText = (txt, maxLen) => {
        const str = String(txt ?? '');
        return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
      };

      const newPage = (isFirst = false) => {
        page = pdf.addPage([W, H]);
        pages.push(page);
        // Dark executive banner header
        const bannerH = isFirst ? 82 : 54;
        page.drawRectangle({ x: 0, y: H - bannerH, width: W, height: bannerH, color: COL.dark });
        page.drawRectangle({ x: 0, y: H - bannerH - 3, width: W, height: 3, color: COL.gold });
        page.drawText('OPS.', { x: M, y: H - 34, size: 22, font, color: COL.white });
        page.drawText('INTELLIGENCE', { x: M + 52, y: H - 31, size: 9, font, color: COL.gold });
        if (isFirst) {
          page.drawText(trimText(l.report, 64), { x: M, y: H - 56, size: 12.5, font, color: COL.white });
          const subMeta = `${l.generated}: ${s.date}  ·  ${s.hasLiveStore ? s.shopDomain : l.currency + ': ' + s.currency}`;
          page.drawText(trimText(subMeta, 82), { x: M, y: H - 72, size: 8.5, font, color: rgb(0.78, 0.74, 0.66) });
        } else {
          page.drawText(trimText(l.report, 62), { x: M + 150, y: H - 31, size: 9.5, font, color: rgb(0.84, 0.8, 0.72) });
        }
        y = H - bannerH - 22;
      };

      const ensureSpace = (needed) => {
        if (y - needed < 54) newPage(false);
      };

      const drawSectionTitle = (title) => {
        ensureSpace(34);
        page.drawRectangle({ x: M, y: y - 4, width: 4, height: 15, color: COL.gold });
        page.drawText(trimText(title, 70), { x: M + 10, y, size: 12.5, font, color: COL.dark });
        y -= 18;
      };

      const drawTable = (headers, colWidths, rows, alignRightCols = []) => {
        const rowH = 20;
        const drawHeader = () => {
          page.drawRectangle({ x: M, y: y - rowH + 4, width: CW, height: rowH, color: COL.dark });
          let cx = M + 6;
          headers.forEach((h, idx) => {
            page.drawText(trimText(h, 24), { x: cx, y: y - 10, size: 8.5, font, color: COL.gold });
            cx += colWidths[idx];
          });
          y -= rowH;
        };
        ensureSpace(rowH * 2 + 6);
        drawHeader();
        rows.forEach((r, rIdx) => {
          if (y - rowH < 52) {
            newPage(false);
            drawHeader();
          }
          page.drawRectangle({
            x: M,
            y: y - rowH + 4,
            width: CW,
            height: rowH,
            color: rIdx % 2 === 1 ? COL.zebra : COL.white,
            borderColor: COL.border,
            borderWidth: 0.4,
          });
          let cx = M + 6;
          r.forEach((cellVal, cIdx) => {
            const cellObj = typeof cellVal === 'object' && cellVal !== null ? cellVal : { text: cellVal, color: COL.text };
            const txt = trimText(cellObj.text, Math.max(8, Math.floor(colWidths[cIdx] / 4.8)));
            const tx = alignRightCols.includes(cIdx) ? cx : cx;
            page.drawText(txt, { x: tx, y: y - 10, size: 8.5, font, color: cellObj.color || COL.text });
            cx += colWidths[cIdx];
          });
          y -= rowH;
        });
        y -= 14;
      };

      newPage(true);

      // Executive KPI Cards Row
      const cardGap = 10;
      const cardW = (CW - cardGap * 2) / 3;
      const cardH = 56;
      const kpis = [
        { lbl: l.income, val: opsFx.format(s.income, s.currency), color: COL.dark },
        { lbl: l.expense, val: opsFx.format(s.expense, s.currency), color: COL.red },
        { lbl: profitName(s), val: opsFx.format(s.profit, s.currency), color: Number(s.profit || 0) >= 0 ? COL.green : COL.red },
      ];
      kpis.forEach((k, i) => {
        const kx = M + i * (cardW + cardGap);
        page.drawRectangle({ x: kx, y: y - cardH, width: cardW, height: cardH, color: COL.cream, borderColor: COL.border, borderWidth: 0.8 });
        page.drawRectangle({ x: kx, y: y - 3, width: cardW, height: 3, color: COL.gold });
        page.drawText(trimText(k.lbl.toUpperCase(), 26), { x: kx + 10, y: y - 18, size: 7.5, font, color: COL.muted });
        page.drawText(trimText(k.val, 22), { x: kx + 10, y: y - 40, size: 15, font, color: k.color });
      });
      y -= cardH + 14;

      // Visual ratio bar (Revenue vs Expense)
      const totScale = Math.max(1, Number(s.income || 0) + Number(s.expense || 0));
      const incW = Math.round((Math.max(0, Number(s.income || 0)) / totScale) * CW);
      page.drawRectangle({ x: M, y: y - 10, width: CW, height: 8, color: COL.red });
      if (incW > 0) page.drawRectangle({ x: M, y: y - 10, width: incW, height: 8, color: COL.green });
      y -= 20;
      page.drawText(trimText(`${s.rate}`, 98), { x: M, y, size: 7.5, font, color: COL.muted });
      y -= 18;

      // Table 1: SKU Profitability (if available)
      if (s.skus.length) {
        drawSectionTitle(l.skuTitle);
        const skuRows = s.skus.slice(0, 15).map((sk) => [
          sk.title,
          String(sk.units_sold || 0),
          `${Number(sk.price || 0).toFixed(2)} ${s.storeCurrency}`,
          `${Number(sk.unit_cost || 0).toFixed(2)} ${s.storeCurrency}`,
          { text: `${Number(sk.net_profit || 0).toFixed(2)} ${s.storeCurrency}`, color: Number(sk.net_profit || 0) >= 0 ? COL.green : COL.red },
          `%${Number(sk.net_margin_pct || 0).toFixed(1)}`,
        ]);
        drawTable([l.skuSheet, said('Satılan', 'Sold', 'Verkauft'), said('Fiyat', 'Price', 'Preis'), said('Ürün maliyeti', 'Product cost', 'Warenkosten'), l.profit, said('Marj', 'Margin', 'Marge')], [185, 45, 72, 72, 92, 57], skuRows);
      }

      // Table 2: Ad Channels (if any spend)
      const activeAds = s.adsChannels.filter((c) => Number(c.spend || 0) > 0 || Number(c.revenue || 0) > 0);
      if (activeAds.length) {
        drawSectionTitle(l.adsTitle);
        const adRows = activeAds.map((c) => [
          String(c.channel || '').toUpperCase(),
          Number(c.spend || 0).toFixed(2),
          Number(c.revenue || 0).toFixed(2),
          Number(c.cpc || 0).toFixed(2),
          Number(c.spend) > 0 ? `${Number(c.roas || 0).toFixed(2)}x` : '-',
        ]);
        drawTable([said('Kanal', 'Channel', 'Kanal'), `${said('Harcama', 'Spend', 'Ausgaben')} (${s.adsCurrency})`, `${said('Gelir', 'Revenue', 'Umsatz')} (${s.adsCurrency})`, 'CPC', 'ROAS'], [143, 100, 100, 90, 90], adRows);
      }

      // Table 3: Transactions Ledger
      drawSectionTitle(l.transactions);
      const txRows = s.rows.map((r) => [
        r.date,
        description(r),
        { text: r.type === 'income' ? l.incomeType : l.expenseType, color: r.type === 'income' ? COL.green : COL.red },
        opsFx.format(r.amount, r.currency),
        { text: opsFx.format(r.converted, s.currency), color: r.type === 'income' ? COL.green : COL.red },
      ]);
      drawTable([l.date, l.description, l.type, l.amount, l.converted], [75, 218, 68, 81, 81], txRows);

      // Page footers
      const totalPages = pages.length;
      pages.forEach((pg, idx) => {
        pg.drawLine({ start: { x: M, y: 36 }, end: { x: W - M, y: 36 }, thickness: 0.6, color: COL.border });
        pg.drawText(l.confidential, { x: M, y: 22, size: 8, font, color: COL.muted });
        pg.drawText(`${l.pageLbl} ${idx + 1} / ${totalPages}`, { x: W - M - 58, y: 22, size: 8, font, color: COL.muted });
      });

      save(await pdf.save(), 'ops-report.pdf', 'application/pdf');
    } catch (e) {
      section.querySelector('.report-error').textContent = l.error;
    }
  }

  function xml(s) {
    return String(s ?? '')
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
      .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  }
  function col(n) {
    let s = '';
    for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
    return s;
  }

  // OOXML Stylesheet: 0=default, 1=brandBanner, 2=subBanner, 3=tblHeader, 4=zebraText, 5=numWhite, 6=numZebra, 7=greenBoldNum, 8=redBoldNum, 9=totalLabel, 10=totalNum
  const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0.00"/>
  </numFmts>
  <fonts count="6">
    <font><sz val="10"/><color rgb="FF171510"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FFE8B84B"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF171510"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1B5E20"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF9E2A2B"/><name val="Calibri"/></font>
  </fonts>
  <fills count="7">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF171510"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF5EFE2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFAF8F3"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEDF7ED"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFDECEC"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFE4DDD2"/></left><right style="thin"><color rgb="FFE4DDD2"/></right><top style="thin"><color rgb="FFE4DDD2"/></top><bottom style="thin"><color rgb="FFE4DDD2"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="11">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="4" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="4" fillId="5" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="5" fillId="6" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="3" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;

  function buildStyledSheet(rows, colWidths = [], freezeRow = 0) {
    const colsXml = colWidths.length
      ? `<cols>${colWidths.map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
      : '';
    const viewXml = freezeRow > 0
      ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freezeRow}" topLeftCell="A${freezeRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : '';
    const bodyXml = rows.map((r, i) => {
      const cells = r.map((cell, j) => {
        const ref = `${col(j)}${i + 1}`;
        const spec = (typeof cell === 'object' && cell !== null && !Array.isArray(cell)) ? cell : { v: cell, s: 0 };
        const stIdx = Number.isInteger(spec.s) ? spec.s : 0;
        if (spec.f) {
          return `<c r="${ref}" s="${stIdx}"><f>${xml(spec.f)}</f></c>`;
        }
        if (typeof spec.v === 'number' && Number.isFinite(spec.v)) {
          return `<c r="${ref}" s="${stIdx}"><v>${spec.v}</v></c>`;
        }
        return `<c r="${ref}" s="${stIdx}" t="inlineStr"><is><t xml:space="preserve">${xml(spec.v ?? '')}</t></is></c>`;
      }).join('');
      const ht = i === 0 ? ' ht="24" customHeight="1"' : '';
      return `<row r="${i + 1}"${ht}>${cells}</row>`;
    }).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${viewXml}${colsXml}<sheetData>${bodyXml}</sheetData></worksheet>`;
  }

  function safeSheetName(name) {
    return String(name || 'Sheet').replace(/[:\\/?*\[\]]/g, ' ').trim().slice(0, 31) || 'Sheet';
  }

  async function downloadXLSX(s) {
    const l = t();
    try {
      await useLib('/jszip.min.js?v=1');
      const zip = new JSZip();
      const sheets = [];

      // Sheet 1: Executive Summary
      const summaryRows = [
        [{ v: l.report, s: 1 }, { v: s.hasLiveStore ? s.shopDomain : s.currency, s: 1 }],
        [{ v: l.generated, s: 2 }, { v: s.date, s: 0 }],
        [{ v: l.currency, s: 2 }, { v: s.currency, s: 0 }],
        [{ v: l.income, s: 9 }, { v: Number(s.income || 0), s: 7 }],
        [{ v: l.expense, s: 9 }, s.expense === null ? { v: '—', s: 0 } : { v: Number(s.expense), s: 8 }],
        [{ v: profitName(s), s: 9 }, s.profit === null ? { v: '—', s: 0 } : { f: 'B4-B5', s: Number(s.profit) >= 0 ? 7 : 8 }],
        [{ v: l.adSpend, s: 2 }, s.adSpendTotal === null ? { v: '—', s: 0 } : { v: Number(s.adSpendTotal), s: 5 }],
        [{ v: l.roasLbl, s: 2 }, Number(s.adsSummary.roas) > 0 ? { v: Number(s.adsSummary.roas), s: 5 } : { v: '—', s: 2 }],
        [{ v: l.skuCountLbl, s: 2 }, { v: s.skus.length, s: 0 }],
        [{ v: s.rate, s: 4 }, { v: s.hasLiveStore ? l.liveMode : l.demo, s: 4 }],
      ];
      sheets.push({ name: safeSheetName(l.sheet), xml: buildStyledSheet(summaryRows, [36, 44], 1) });

      // Sheet 2: Transactions Ledger
      const txHeader = [l.date, l.description, l.type, l.amount, l.currency, l.converted].map((h) => ({ v: h, s: 3 }));
      const txData = s.rows.map((r, idx) => {
        const zeb = idx % 2 === 1;
        const isInc = r.type === 'income';
        return [
          { v: r.date, s: zeb ? 4 : 0 },
          { v: description(r), s: zeb ? 4 : 0 },
          { v: isInc ? l.incomeType : l.expenseType, s: isInc ? 7 : 8 },
          { v: Number(r.amount || 0), s: zeb ? 6 : 5 },
          { v: r.currency, s: zeb ? 4 : 0 },
          { v: Number(r.converted || 0), s: isInc ? 7 : 8 },
        ];
      });
      const txTotalRow = [
        { v: 'TOPLAM', s: 9 },
        { v: `${s.rows.length} kayıt`, s: 9 },
        { v: '', s: 9 },
        { v: '', s: 9 },
        { v: s.currency, s: 9 },
        txData.length ? { f: `SUM(F2:F${txData.length + 1})`, s: 10 } : { v: 0, s: 10 },
      ];
      sheets.push({ name: safeSheetName(l.records), xml: buildStyledSheet([txHeader, ...txData, txTotalRow], [14, 42, 16, 16, 12, 18], 1) });

      // Sheet 3: SKU Profitability & Costs
      const skuHeader = ['SKU', l.skuSheet, said('Stok', 'Stock', 'Bestand'), said('Satılan', 'Sold', 'Verkauft'), said('Fiyat', 'Price', 'Preis'), said('Ürün maliyeti', 'Product cost', 'Warenkosten'), said('Kaynak', 'Source', 'Quelle'), said('Kargo + komisyon', 'Shipping + fees', 'Versand + Gebühren'), l.profit, `${said('Marj', 'Margin', 'Marge')} %`].map((h) => ({ v: h, s: 3 }));
      const skuData = s.skus.map((sk, idx) => {
        const zeb = idx % 2 === 1;
        return [
          { v: sk.sku || '-', s: zeb ? 4 : 0 },
          { v: sk.title || '', s: zeb ? 4 : 0 },
          { v: sk.inventory === null || sk.inventory === undefined ? '-' : Number(sk.inventory), s: zeb ? 4 : 0 },
          { v: Number(sk.units_sold || 0), s: zeb ? 4 : 0 },
          { v: Number(sk.price || 0), s: zeb ? 6 : 5 },
          { v: Number(sk.unit_cost || 0), s: zeb ? 6 : 5 },
          { v: sk.cost_source || 'estimated', s: zeb ? 4 : 0 },
          { v: Number((sk.shipping_alloc || 0) + (sk.gateway_alloc || 0)), s: zeb ? 6 : 5 },
          { v: Number(sk.net_profit || 0), s: Number(sk.net_profit || 0) >= 0 ? 7 : 8 },
          { v: Number(sk.net_margin_pct || 0), s: Number(sk.net_margin_pct || 0) >= 15 ? 7 : 8 },
        ];
      });
      sheets.push({ name: safeSheetName(l.skuSheet), xml: buildStyledSheet([skuHeader, ...skuData], [16, 36, 10, 10, 14, 14, 14, 16, 16, 12], 1) });

      // Sheet 4: Ads & ROAS
      const adsHeader = [said('Kanal', 'Channel', 'Kanal'), said('Kampanya', 'Campaign', 'Kampagne'), said('Harcama', 'Spend', 'Ausgaben'), said('Gelir', 'Revenue', 'Umsatz'), said('Tıklama', 'Clicks', 'Klicks'), said('Gösterim', 'Impressions', 'Impressionen'), 'CPC', 'CTR %', 'ROAS', said('Para birimi', 'Currency', 'Währung')].map((h) => ({ v: h, s: 3 }));
      const adsRowsData = (s.adsCampaigns.length ? s.adsCampaigns : s.adsChannels).map((c, idx) => {
        const zeb = idx % 2 === 1;
        return [
          { v: String(c.channel || '').toUpperCase(), s: zeb ? 4 : 0 },
          { v: c.campaign_name || l.adsTitle, s: zeb ? 4 : 0 },
          { v: Number(c.spend || 0), s: 8 },
          { v: Number(c.revenue || 0), s: 7 },
          { v: Number(c.clicks || 0), s: zeb ? 4 : 0 },
          { v: Number(c.impressions || 0), s: zeb ? 4 : 0 },
          { v: Number(c.cpc || 0), s: zeb ? 6 : 5 },
          { v: Number(c.ctr || 0), s: zeb ? 6 : 5 },
          Number(c.spend) > 0 ? { v: Number(c.roas || 0), s: Number(c.roas || 0) >= 2 ? 7 : 8 } : { v: '—', s: 2 },
          { v: c.currency || s.adsCurrency, s: zeb ? 4 : 0 },
        ];
      });
      sheets.push({ name: safeSheetName(l.adsSheet), xml: buildStyledSheet([adsHeader, ...adsRowsData], [14, 34, 14, 14, 12, 12, 12, 12, 12, 12], 1) });

      // Sheet 5: Customers & Cohorts
      const custHeader = [said('Müşteri / grup', 'Customer / cohort', 'Kunde / Kohorte'), said('Sipariş', 'Orders', 'Bestellungen'), said('Toplam harcama', 'Total spend', 'Gesamtausgaben'), said('Ortalama sepet', 'Average basket', 'Ø Warenkorb'), said('Grup / tekrar %', 'Segment / repeat %', 'Segment / Wiederkauf %')].map((h) => ({ v: h, s: 3 }));
      const custRowsData = s.customers.map((c, idx) => {
        const zeb = idx % 2 === 1;
        return [
          { v: c.email, s: zeb ? 4 : 0 },
          { v: Number(c.orders || 1), s: zeb ? 4 : 0 },
          { v: Number(c.total_spent || 0), s: 7 },
          { v: Number(c.aov || 0), s: zeb ? 6 : 5 },
          { v: c.segment || '', s: zeb ? 4 : 0 },
        ];
      });
      const cohRowsData = s.cohorts.map((ch) => ([
        { v: `Cohort ${ch.cohort_month}`, s: 2 },
        { v: Number(ch.customers || 0), s: 0 },
        { v: Number(ch.avg_ltv || 0), s: 7 },
        { v: Number(ch.m0_rev || 0), s: 5 },
        { v: `%${Number(ch.repeat_rate_pct || 0).toFixed(1)}`, s: 2 },
      ]));
      sheets.push({ name: safeSheetName(l.custSheet), xml: buildStyledSheet([custHeader, ...custRowsData, ...cohRowsData], [34, 12, 22, 18, 20], 1) });

      const overrides = sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
      const rels = sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('');
      const wbSheets = sheets.map((sh, i) => `<sheet name="${xml(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');

      zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${overrides}</Types>`);
      zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
      zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${wbSheets}</sheets></workbook>`);
      zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}<Relationship Id="rIdStyle" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
      zip.file('xl/styles.xml', STYLES_XML);
      sheets.forEach((sh, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sh.xml));

      save(await zip.generateAsync({ type: 'uint8array' }), 'ops-report.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    } catch (e) {
      section.querySelector('.report-error').textContent = l.error;
    }
  }
})();
