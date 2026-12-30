(() => {
  // The percent sign leads the number in Turkish and follows it elsewhere.
  const opsPct = (v) => ({ en: v + '%', de: v + ' %' })[localStorage.getItem('ops-language')] || '%' + v;
  const C_I18N = {
    tr: {
      ovTitle1: 'Canlı Gelir / Gider Dağılımı',
      ovSub1: 'Kayıtlı işlemlerinizin anlık oranı',
      ovTitle2: 'Son İşlem Akışı',
      ovSub2: 'Son 6 gelir & gider hareketi',
      ovTitle3: 'Tek Bakışta İşletme Nabzı',
      ovSub3: 'Tüm sekmelerin özeti ve hızlı geçiş',
      inc: 'Gelir',
      exp: 'Gider',
      margin: 'Katkı Kâr Marjı',
      ringMargin: 'Kâr Sağlığı',
      ringCust: 'Sadık Müşteri',
      ringBench: 'Bağlantı & AI',
      openFin: 'Gelir & Gider →',
      openCust: 'Müşteriler →',
      openBm: 'Kıyaslama →',
      finChartTitle: 'Nakit Akışı & Kâr Denge Grafiği',
      finChartSub: 'Her işlem eklediğinizde otomatik güncellenir',
      finNet: 'Net Bakiye',
      custSegTitle: 'Müşteri Segment Dağılımı',
      custSegSub: 'Sadık, aktif ve yeni müşteri oranları',
      custSpendTitle: 'Segment Bazlı Harcama Katkısı',
      custSpendSub: 'Müşteri değerinin segmente göre kırılımı',
      loyal: 'Sadık',
      active: 'Aktif',
      newCust: 'Yeni',
      insGaugeTitle: 'Genel İşletme Sağlık İbresi',
      insGaugeSub: 'Gelir-gider dengesi ve kâr marjı bazlı canlı skor',
      insAxisTitle: 'Kârlılık & Verimlilik Eksenleri',
      insAxisSub: 'AI içgörüleri öncesi sayısal performans dağılımı',
      axMargin: 'Katkı Kâr Marjı',
      axCostCtrl: 'Maliyet Verimliliği',
      axRetention: 'Tekrar Sipariş Potansiyeli',
      connTitle: 'Canlı Veri Kapsamı & Kanal Sağlığı',
      connSub: 'Bağlı kaynakların çalışma alanına aktarım durumu',
      connOrders: 'Sipariş & Ciro Akışı',
      connInv: 'Stok & Ürün Takibi',
      connAI: 'Yapay Zekâ Motoru',
    },
    en: {
      ovTitle1: 'Live Revenue vs Expense Split',
      ovSub1: 'Instant share of recorded transactions',
      ovTitle2: 'Recent Transaction Flow',
      ovSub2: 'Last 6 income & expense entries',
      ovTitle3: 'Unified Business Pulse',
      ovSub3: 'All-in-one snapshot & 1-click navigation',
      inc: 'Income',
      exp: 'Expenses',
      margin: 'Contribution Margin',
      ringMargin: 'Margin Health',
      ringCust: 'Loyal Share',
      ringBench: 'Sync & AI',
      openFin: 'Ledger →',
      openCust: 'Customers →',
      openBm: 'Benchmarks →',
      finChartTitle: 'Cashflow & Profit Balance Chart',
      finChartSub: 'Updates live whenever you log entries',
      finNet: 'Net Balance',
      custSegTitle: 'Customer Segment Mix',
      custSegSub: 'Share of loyal, active, and new buyers',
      custSpendTitle: 'Revenue Contribution by Segment',
      custSpendSub: 'Total spend distribution across tiers',
      loyal: 'Loyal',
      active: 'Active',
      newCust: 'New',
      insGaugeTitle: 'Overall Business Health Gauge',
      insGaugeSub: 'Live score based on revenue balance and margin',
      insAxisTitle: 'Profitability & Efficiency Axes',
      insAxisSub: 'Visual breakdown supporting your AI brief',
      axMargin: 'Contribution Margin',
      axCostCtrl: 'Cost Efficiency',
      axRetention: 'Retention Readiness',
      connTitle: 'Data Sync Coverage & Health',
      connSub: 'Readiness across connected workspace feeds',
      connOrders: 'Order & Revenue Feed',
      connInv: 'Inventory & SKU Tracking',
      connAI: 'AI Insights Engine',
    },
    de: {
      ovTitle1: 'Live Umsatz vs. Ausgaben',
      ovSub1: 'Aktuelle Verteilung Ihrer Buchungen',
      ovTitle2: 'Letzte Transaktionen',
      ovSub2: 'Die letzten 6 Einnahmen & Ausgaben',
      ovTitle3: 'Unternehmens-Puls auf einen Blick',
      ovSub3: 'Gesamtübersicht & Schnellzugriff',
      inc: 'Einnahmen',
      exp: 'Ausgaben',
      margin: 'Nettomarge',
      ringMargin: 'Margen-Score',
      ringCust: 'Stammkunden',
      ringBench: 'Sync & KI',
      openFin: 'Finanzen →',
      openCust: 'Kunden →',
      openBm: 'Benchmark →',
      finChartTitle: 'Cashflow- & Gewinn-Bilanz',
      finChartSub: 'Aktualisiert sich automatisch bei neuen Einträgen',
      finNet: 'Nettosaldo',
      custSegTitle: 'Kundensegment-Verteilung',
      custSegSub: 'Anteil loyaler, aktiver und neuer Kunden',
      custSpendTitle: 'Umsatzbeitrag nach Segment',
      custSpendSub: 'Verteilung der Gesamtausgaben',
      loyal: 'Loyal',
      active: 'Aktiv',
      newCust: 'Neu',
      insGaugeTitle: 'Unternehmens-Gesundheitsanzeige',
      insGaugeSub: 'Live-Wert auf Basis von Marge & Cashflow',
      insAxisTitle: 'Rentabilitäts- & Effizienz-Achsen',
      insAxisSub: 'Visuelle Grundlage für KI-Analysen',
      axMargin: 'Nettomarge',
      axCostCtrl: 'Kosteneffizienz',
      axRetention: 'Wiederkauf-Potenzial',
      connTitle: 'Daten-Sync & Kanal-Status',
      connSub: 'Abdeckung verbundener Datenquellen',
      connOrders: 'Bestell- & Umsatzdaten',
      connInv: 'Lager & SKU-Tracking',
      connAI: 'KI-Analyse-Engine',
    },
  };

  function cw() {
    return C_I18N[localStorage.getItem('ops-language') || 'tr'] || C_I18N.tr;
  }

  function injectStyles() {
    if (document.getElementById('ops-charts-css')) return;
    const s = document.createElement('style');
    s.id = 'ops-charts-css';
    s.textContent = `
      .ops-ch-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:15px;margin-top:18px}
      .ops-ch-grid3>*{min-width:0}
      .ops-ch-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:0 0 18px}
      .ops-ch-card{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:14px;padding:18px 20px;box-shadow:0 4px 18px rgba(38,32,20,.04);min-width:0;display:flex;flex-direction:column;justify-content:space-between;gap:12px}
      .ops-ch-card h3{margin:0;font-size:15px;color:var(--ops-ink,#171510);font-weight:700}
      .ops-ch-sub{margin:2px 0 0;font-size:12px;color:var(--ops-muted,#7d7466)}
      .ops-ch-donut-wrap{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
      .ops-ch-legend{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;font-size:12.5px;flex:1;min-width:120px}
      .ops-ch-leg-row{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
      .ops-ch-dot{width:9px;height:9px;border-radius:50%;display:inline-block;margin-right:6px}
      .ops-ch-rings{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}
      .ops-ch-ring-btn{background:var(--od-well,#faf8f3);border:1px solid var(--od-line,#ece4d5);border-radius:12px;padding:10px 6px;display:grid;place-items:center;gap:6px;cursor:pointer;transition:transform .15s,border-color .15s;color:var(--ops-ink,#171510)}
      .ops-ch-ring-btn:hover{transform:translateY(-2px);border-color:#c9963a}
      .ops-ch-ring-btn small{font-size:11px;font-weight:700;color:var(--ops-muted,#62594b)}
      .ops-ch-links{display:flex;gap:8px;flex-wrap:wrap}
      .ops-ch-link{border:1px solid var(--od-line,#e2d8c5);background:var(--od-well,#fcfaf5);color:var(--od-accent-text,#5c4514);border-radius:8px;padding:5px 9px;font-size:11.5px;font-weight:700;cursor:pointer}
      .ops-ch-bar-row{display:grid;gap:5px;margin-bottom:10px}
      .ops-ch-bar-top{display:flex;flex-wrap:wrap;gap:0 8px;justify-content:space-between;font-size:12.5px;font-weight:600;color:var(--ops-ink,#292720)}
      .ops-ch-track{height:9px;background:var(--od-well,#efe9dd);border-radius:99px;overflow:hidden}
      .ops-ch-fill{height:100%;border-radius:99px;transition:width .4s ease}
      @media(max-width:1050px){.ops-ch-grid3{grid-template-columns:1fr 1fr}}
      @media(max-width:700px){.ops-ch-grid3,.ops-ch-grid2{grid-template-columns:1fr}.ops-ch-card{padding:15px 14px}}
    `;
    document.head.appendChild(s);
  }

  function getFinancialSummary() {
    const live = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot() : null;
    const fx = window.opsFx;
    if (live && live.connected) {
      const pnl = live.pnl || {};
      const srcCur = live.currency || 'USD';
      const inc = Number(pnl.net_sales || 0);
      const exp = Number(pnl.total_cogs || 0) + Number(pnl.total_shipping || 0) + Number(pnl.total_gateway || 0) + Number(pnl.ad_spend || 0);
      const profit = Number(pnl.net_profit ?? (inc - exp));
      const marginPct = Number(pnl.net_margin_pct ?? (inc > 0 ? Math.max(-100, Math.min(100, (profit / inc) * 100)) : 0));
      const txs = (Array.isArray(live.transactions) ? live.transactions : []).map((it) => ({
        ...it,
        convertedVal: Number(it.amount || 0),
      }));
      const symMap = { TRY: '₺', USD: '$', EUR: '€', GBP: '£' };
      const sym = symMap[srcCur] || `${srcCur} `;
      const fmt = (n) => (fx && typeof fx.format === 'function' ? fx.format(n, srcCur) : `${sym}${Number(n || 0).toLocaleString(({ en: 'en-US', de: 'de-DE' })[localStorage.getItem('ops-language')] || 'tr-TR', { maximumFractionDigits: 2 })}`);
      return { inc, exp, profit, marginPct, items: txs, fmt, live: true, liveSnap: live };
    }
    const raw = typeof window.opsGetLedgerItems === 'function' ? window.opsGetLedgerItems() : [];
    const cur = fx ? fx.currency() : 'TRY';
    let inc = 0;
    let exp = 0;
    const normalized = raw.map((it) => {
      const val = fx ? Number(fx.convert(Number(it.amount || 0), it.currency || 'TRY', cur) || 0) : Number(it.amount || 0);
      if (it.type === 'income') inc += val;
      else exp += val;
      return { ...it, convertedVal: val };
    });
    const profit = inc - exp;
    const marginPct = inc > 0 ? Math.max(-100, Math.min(100, (profit / inc) * 100)) : 0;
    const fmt = (n) => (fx ? fx.format(n, cur) : `${Math.round(n)}`);
    return { inc, exp, profit, marginPct, items: normalized, fmt, live: false, liveSnap: null };
  }

  function svgDonut(segments, centerTop, centerSub) {
    const total = segments.reduce((a, x) => a + Math.max(0, x.value), 0) || 1;
    const r = 40;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const arcs = segments.map((seg) => {
      const len = (Math.max(0, seg.value) / total) * circ;
      const el = `<circle cx="52" cy="52" r="${r}" fill="none" stroke="${seg.color}" stroke-width="14" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 52 52)"/>`;
      offset += len;
      return el;
    }).join('');
    return `
      <svg viewBox="0 0 104 104" style="width:104px;height:104px;flex:0 0 104px" aria-hidden="true">
        <circle cx="52" cy="52" r="${r}" fill="none" stroke="#efe9dd" stroke-width="14"/>
        ${arcs}
        <text x="52" y="50" text-anchor="middle" font-size="14" font-weight="800" style="fill:var(--ops-ink,#171510)">${centerTop}</text>
        <text x="52" y="64" text-anchor="middle" font-size="8.5" font-weight="600" style="fill:var(--ops-muted,#7c7365)">${centerSub}</text>
      </svg>
    `;
  }

  function svgRing(pct, color, label) {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    const r = 20;
    const c = 2 * Math.PI * r;
    const len = (p / 100) * c;
    return `
      <svg viewBox="0 0 52 52" style="width:52px;height:52px" aria-hidden="true">
        <circle cx="26" cy="26" r="${r}" fill="none" stroke="#e9e1d2" stroke-width="6"/>
        <circle cx="26" cy="26" r="${r}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${(c - len).toFixed(1)}" transform="rotate(-90 26 26)"/>
        <text x="26" y="30" text-anchor="middle" font-size="11" font-weight="800" style="fill:var(--ops-ink,#171510)">${label || `${p}%`}</text>
      </svg>
    `;
  }

  function renderOverviewCharts() {
    const sec = document.getElementById('overview');
    if (!sec) return;
    const statsEl = sec.querySelector('.stats');
    if (!statsEl) return;
    let host = document.getElementById('ops-overview-charts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-overview-charts';
      host.className = 'ops-ch-grid3';
      statsEl.after(host);
    }

    const w = cw();
    const f = getFinancialSummary();
    const recent = f.items.slice(0, 6).reverse();
    const maxBar = Math.max(1, ...recent.map((x) => x.convertedVal));
    const connSnap = typeof window.opsGetConnectionSnapshot === 'function' ? window.opsGetConnectionSnapshot() : { stores: [], marketplaces: [] };
    const connHealth = window.OPS_TRUST?.computeConnectionHealth
      ? window.OPS_TRUST.computeConnectionHealth({ ...connSnap, liveSnap: f.liveSnap })
      : { connected: f.live, overallPct: f.live ? 100 : 0, needsReauth: false };
    const hasStore = connHealth.connected;
    const healthScore = (f.live && f.inc === 0 && f.exp === 0) ? 0 : Math.max(0, Math.min(98, Math.round(45 + f.marginPct * 0.8 + (hasStore ? 12 : 0))));
    const custAvail = Boolean(f.live && f.liveSnap && f.liveSnap.ltv_summary && f.liveSnap.ltv_summary.data_available && f.liveSnap.ltv_summary.repeat_rate_pct !== null);
    const loyalRingPct = custAvail ? Math.round(Number(f.liveSnap.ltv_summary.repeat_rate_pct)) : null;

    const dispCur = (f.live && f.liveSnap?.currency) || (window.opsFx?.currency ? window.opsFx.currency() : 'TRY');
    host.innerHTML = `
      <div class="ops-ch-card">
        <div><h3>${f.live ? w.ovTitle1 : `${w.ovTitle1.replace(/^Canlı |^Live /, '')} (${dispCur} · Örnek)`}</h3><p class="ops-ch-sub">${w.ovSub1}</p></div>
        <div class="ops-ch-donut-wrap">
          ${svgDonut(
            [
              { value: Math.max(1, f.inc), color: '#2f6b3e' },
              { value: Math.max(0, f.exp), color: '#c9963a' },
            ],
            `${Math.round(f.marginPct)}%`,
            w.margin
          )}
          <div class="ops-ch-legend">
            <div class="ops-ch-leg-row"><span><i class="ops-ch-dot" style="background:#2f6b3e"></i>${w.inc}</span><b>${f.fmt(f.inc)}</b></div>
            <div class="ops-ch-leg-row"><span><i class="ops-ch-dot" style="background:#c9963a"></i>${w.exp}</span><b>${f.fmt(f.exp)}</b></div>
            <div class="ops-ch-leg-row" style="border-top:1px solid var(--od-line,#f0ebe1);padding-top:5px"><span>${w.finNet}</span><b style="color:${f.profit >= 0 ? 'var(--ops-positive,#2f6b3e)' : 'var(--ops-negative,#a02f2f)'}">${f.fmt(f.profit)}</b></div>
          </div>
        </div>
      </div>

      <div class="ops-ch-card">
        <div><h3>${w.ovTitle2}</h3><p class="ops-ch-sub">${w.ovSub2}</p></div>
        <div style="height:108px;display:flex;align-items:flex-end;gap:8px;padding:8px 4px 4px;border-bottom:1px solid var(--od-line,#ece5d8)">
          ${recent.map((x) => {
            const h = Math.max(12, Math.round((x.convertedVal / maxBar) * 86));
            const bg = x.type === 'income' ? 'linear-gradient(180deg,#2f6b3e,#6aa97a)' : 'linear-gradient(180deg,#c9963a,#e9ca85)';
            return `<div title="${String(x.description || '').replace(/"/g, '&quot;')} · ${f.fmt(x.convertedVal)}" style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">
              <div style="width:100%;max-width:34px;height:${h}px;background:${bg};border-radius:6px 6px 2px 2px"></div>
              <span style="font-size:10px;color:var(--ops-muted,#7c7365);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:44px">${String(x.description || '').slice(0, 6)}</span>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="ops-ch-card">
        <div><h3>${w.ovTitle3}</h3><p class="ops-ch-sub">${w.ovSub3} (${f.live ? 'Canlı' : 'Örnek'})</p></div>
        <div class="ops-ch-rings">
          <button type="button" class="ops-ch-ring-btn" data-ch-go="finance">
            ${svgRing(healthScore, '#2f6b3e', f.live ? `${healthScore}` : `${healthScore}*`)}
            <small>${w.ringMargin}</small>
          </button>
          <button type="button" class="ops-ch-ring-btn" data-ch-go="customers">
            ${svgRing(loyalRingPct ?? 0, '#c9963a', loyalRingPct !== null ? `${loyalRingPct}%` : '—')}
            <small>${w.ringCust}</small>
          </button>
          <button type="button" class="ops-ch-ring-btn" data-ch-go="connections">
            ${svgRing(connHealth.overallPct, connHealth.needsReauth ? '#b45309' : '#171510', `${connHealth.overallPct}%`)}
            <small>${w.ringBench}</small>
          </button>
        </div>
        <div class="ops-ch-links">
          <button type="button" class="ops-ch-link" data-ch-go="finance">${w.openFin}</button>
          <button type="button" class="ops-ch-link" data-ch-go="customers">${w.openCust}</button>
          <button type="button" class="ops-ch-link" data-ch-go="benchmark">${w.openBm}</button>
        </div>
      </div>
    `;

    host.querySelectorAll('[data-ch-go]').forEach((btn) => {
      btn.onclick = () => {
        if (typeof window.go === 'function') window.go(btn.dataset.chGo);
      };
    });
  }

  function renderFinanceCharts() {
    const sec = document.getElementById('finance');
    if (!sec) return;
    const panel = sec.querySelector('.card.panel');
    if (!panel) return;
    let host = document.getElementById('ops-finance-charts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-finance-charts';
      host.className = 'ops-ch-grid2';
      panel.before(host);
    }
    const w = cw();
    const f = getFinancialSummary();
    const tot = Math.max(1, f.inc + f.exp);
    const incW = Math.round((f.inc / tot) * 100);
    const expW = Math.round((f.exp / tot) * 100);
    const recent = f.items.slice(0, 8).reverse();
    const maxV = Math.max(1, ...recent.map((x) => x.convertedVal));

    host.innerHTML = `
      <div class="ops-ch-card">
        <div><h3>${w.finChartTitle}</h3><p class="ops-ch-sub">${w.finChartSub}</p></div>
        <div>
          <div class="ops-ch-bar-row">
            <div class="ops-ch-bar-top"><span>${w.inc}</span><b>${f.fmt(f.inc)} (${incW}%)</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${incW}%;background:#2f6b3e"></div></div>
          </div>
          <div class="ops-ch-bar-row" style="margin-bottom:0">
            <div class="ops-ch-bar-top"><span>${w.exp}</span><b>${f.fmt(f.exp)} (${expW}%)</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${expW}%;background:#c9963a"></div></div>
          </div>
        </div>
      </div>
      <div class="ops-ch-card">
        <div><h3>${w.ovTitle2}</h3><p class="ops-ch-sub">${w.finNet}: ${f.fmt(f.profit)}</p></div>
        <div style="height:82px;display:flex;align-items:flex-end;gap:6px;border-bottom:1px solid var(--od-line,#ece5d8);padding-bottom:4px">
          ${recent.map((x) => {
            const h = Math.max(10, Math.round((x.convertedVal / maxV) * 68));
            const color = x.type === 'income' ? '#2f6b3e' : '#b8685c';
            return `<div title="${String(x.description || '').replace(/"/g, '&quot;')} · ${f.fmt(x.convertedVal)}" style="flex:1;height:${h}px;background:${color};border-radius:5px 5px 1px 1px;opacity:.9"></div>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderCustomersCharts() {
    const sec = document.getElementById('customers');
    if (!sec) return;
    const head = sec.querySelector('.heading');
    if (!head) return;
    let host = document.getElementById('ops-customers-charts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-customers-charts';
      host.className = 'ops-ch-grid2';
      head.after(host);
    }

    const w = cw();
    const custBody = sec.querySelector('.card.panel:not(#ops-cohort-card) table.table tbody') || sec.querySelector('tbody');
    const rows = custBody ? Array.from(custBody.querySelectorAll('tr:not(.ops-empty-row)')) : [];
    let loyal = 0, active = 0, fresh = 0;
    let loyalSpend = 0, activeSpend = 0, freshSpend = 0;
    rows.forEach((tr) => {
      const segKey = tr.querySelector('[data-seg-key]')?.dataset.segKey || tr.children[3]?.dataset?.segKey || '';
      const txt = (tr.innerText || '').toLowerCase();
      const amount = (tr.children[2]?.innerText || '').replace(/[^\d.,]/g, '');
      const spend = (window.opsReadAmount ? window.opsReadAmount(amount) : parseFloat(amount.replace(',', '.'))) || 0;
      if (segKey === 'loyal' || txt.includes('sadık') || txt.includes('loyal') || txt.includes('stamm') || txt.includes('vip')) { loyal++; loyalSpend += spend; }
      else if (segKey === 'new' || txt.includes('yeni') || txt.includes('new') || txt.includes('neu')) { fresh++; freshSpend += spend; }
      else { active++; activeSpend += spend; }
    });
    const hasRows = rows.length > 0;
    const cntTotal = hasRows ? (loyal + active + fresh) : 1;
    const spTotal = hasRows ? Math.max(1, loyalSpend + activeSpend + freshSpend) : 1;
    const donutSegs = hasRows
      ? [
          { value: loyal, color: '#2f6b3e' },
          { value: active, color: '#c9963a' },
          { value: fresh, color: '#6b7280' },
        ]
      : [{ value: 1, color: '#efe9dd' }];

    const ltvAll = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot()?.ltv_summary : null;
    const topOnly = hasRows && Number(ltvAll?.total_unique_customers) > rows.length
      ? ' · ' + (({ en: `top ${rows.length} spenders`, de: `${rows.length} umsatzstärkste Kunden` })[localStorage.getItem('ops-language')] || `en çok harcayan ${rows.length} müşteri`) : '';

    host.innerHTML = `
      <div class="ops-ch-card">
        <div><h3>${w.custSegTitle}</h3><p class="ops-ch-sub">${w.custSegSub}${topOnly}</p></div>
        <div class="ops-ch-donut-wrap">
          ${svgDonut(
            donutSegs,
            `${rows.length}`,
            ({ tr: 'Müşteri', en: 'Customers', de: 'Kunden' })[localStorage.getItem('ops-language') || 'tr'] || 'Customers'
          )}
          <div class="ops-ch-legend">
            <div class="ops-ch-leg-row"><span><i class="ops-ch-dot" style="background:#2f6b3e"></i>${w.loyal}</span><b>${loyal} (${opsPct(hasRows ? Math.round((loyal / cntTotal) * 100) : 0)})</b></div>
            <div class="ops-ch-leg-row"><span><i class="ops-ch-dot" style="background:#c9963a"></i>${w.active}</span><b>${active} (${opsPct(hasRows ? Math.round((active / cntTotal) * 100) : 0)})</b></div>
            <div class="ops-ch-leg-row"><span><i class="ops-ch-dot" style="background:#6b7280"></i>${w.newCust}</span><b>${fresh} (${opsPct(hasRows ? Math.round((fresh / cntTotal) * 100) : 0)})</b></div>
          </div>
        </div>
      </div>
      <div class="ops-ch-card">
        <div><h3>${w.custSpendTitle}</h3><p class="ops-ch-sub">${w.custSpendSub}</p></div>
        <div>
          <div class="ops-ch-bar-row">
            <div class="ops-ch-bar-top"><span>${w.loyal}</span><b>${opsPct(hasRows ? Math.round((loyalSpend / spTotal) * 100) : 0)}</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${hasRows ? Math.round((loyalSpend / spTotal) * 100) : 0}%;background:#2f6b3e"></div></div>
          </div>
          <div class="ops-ch-bar-row">
            <div class="ops-ch-bar-top"><span>${w.active}</span><b>${opsPct(hasRows ? Math.round((activeSpend / spTotal) * 100) : 0)}</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${hasRows ? Math.round((activeSpend / spTotal) * 100) : 0}%;background:#c9963a"></div></div>
          </div>
          <div class="ops-ch-bar-row" style="margin-bottom:0">
            <div class="ops-ch-bar-top"><span>${w.newCust}</span><b>${opsPct(hasRows ? Math.round((freshSpend / spTotal) * 100) : 0)}</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${hasRows ? Math.round((freshSpend / spTotal) * 100) : 0}%;background:#6b7280"></div></div>
          </div>
        </div>
      </div>
    `;
  }

  function renderInsightsCharts() {
    const sec = document.getElementById('insights');
    if (!sec) return;
    const head = sec.querySelector('.heading');
    if (!head) return;
    let host = document.getElementById('ops-insights-charts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-insights-charts';
      host.className = 'ops-ch-grid2';
      head.after(host);
    }
    const w = cw();
    const f = getFinancialSummary();
    const hasConnected = Boolean(f.live);
    const score = (hasConnected && f.inc === 0 && f.exp === 0) ? 0 : Math.max(0, Math.min(96, Math.round(45 + f.marginPct * 0.85)));
    const costEff = f.inc > 0 ? Math.max(0, Math.min(95, Math.round(100 - (f.exp / f.inc) * 100))) : null;
    const custAvail = Boolean(hasConnected && f.liveSnap && f.liveSnap.ltv_summary && f.liveSnap.ltv_summary.data_available && f.liveSnap.ltv_summary.repeat_rate_pct !== null);
    const retReadiness = custAvail ? Math.round(Number(f.liveSnap.ltv_summary.repeat_rate_pct)) : null;
    const dashLen = Math.round((score / 100) * 157);
    const evidenceNote = hasConnected
      ? `Kaynak: ${f.liveSnap?.shop_domain || 'Canlı Mağaza'} (${Number(f.liveSnap?.pnl?.orders || 0)} sipariş · Marj ${opsPct(Math.round(f.marginPct))})`
      : `Kaynak: Örnek / Manuel Defter (Doğrulama için mağaza bağlayın)`;

    host.innerHTML = `
      <div class="ops-ch-card">
        <div><h3>${w.insGaugeTitle}</h3><p class="ops-ch-sub">${evidenceNote}</p></div>
        <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap">
          <svg viewBox="0 0 120 70" style="width:130px;height:76px;flex:0 0 auto" aria-hidden="true">
            <path d="M 10 60 A 50 50 0 0 1 110 60" fill="none" stroke="#efe9dd" stroke-width="12" stroke-linecap="round"/>
            <path d="M 10 60 A 50 50 0 0 1 110 60" fill="none" stroke="${score >= 70 ? '#2f6b3e' : '#c9963a'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${dashLen} 157"/>
            <text x="60" y="56" text-anchor="middle" font-size="18" font-weight="800" style="fill:var(--ops-ink,#171510)">${score}</text>
            <text x="60" y="68" text-anchor="middle" font-size="8.5" style="fill:var(--ops-muted,#7c7365)">/ 100</text>
          </svg>
          <div style="font-size:13px;color:var(--ops-ink,#4a443b);line-height:1.5;flex:1">
            <b>${w.margin}:</b> ${opsPct(Math.round(f.marginPct))}<br>
            <b>${w.finNet}:</b> ${f.fmt(f.profit)}<br>
            <small style="color:var(--ops-muted,#7c7365)">${hasConnected ? 'Hesap: Baz 45 + (Net Marj × 0.85)' : 'Uyarı: Örnek veriler üzerinden tahmini gösterim'}</small>
          </div>
        </div>
      </div>
      <div class="ops-ch-card">
        <div><h3>${w.insAxisTitle}</h3><p class="ops-ch-sub">${w.insAxisSub}</p></div>
        <div>
          <div class="ops-ch-bar-row">
            <div class="ops-ch-bar-top"><span>${w.axMargin}</span><b>${opsPct(Math.max(0, Math.round(f.marginPct)))}</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${Math.max(0, Math.min(100, Math.round(f.marginPct)))}%;background:#2f6b3e"></div></div>
          </div>
          <div class="ops-ch-bar-row">
            <div class="ops-ch-bar-top"><span>${w.axCostCtrl}</span><b>${costEff !== null ? `${costEff}/100` : 'Veri Yok'}</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${costEff ?? 0}%;background:#c9963a"></div></div>
          </div>
          <div class="ops-ch-bar-row" style="margin-bottom:0">
            <div class="ops-ch-bar-top"><span>${w.axRetention}</span><b>${retReadiness !== null ? `${retReadiness}%` : 'Veri Yok (Müşteri Yetkisi / Mağaza Gerekli)'}</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${retReadiness ?? 0}%;background:#171510"></div></div>
          </div>
        </div>
      </div>
    `;
  }

  function renderConnectionsCharts() {
    const sec = document.getElementById('connections');
    if (!sec) return;
    const head = sec.querySelector('.heading');
    if (!head) return;
    let host = document.getElementById('ops-connections-charts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-connections-charts';
      host.style.marginBottom = '18px';
      head.after(host);
    }
    const w = cw();
    const f = getFinancialSummary();
    const connSnap = typeof window.opsGetConnectionSnapshot === 'function' ? window.opsGetConnectionSnapshot() : { stores: [], marketplaces: [] };
    // Nothing read yet, or the read failed: no percentages at all (the card above says which).
    if (['idle', 'loading', 'error'].includes(connSnap.state) && !connSnap.stores.length && !connSnap.marketplaces.length) { host.replaceChildren(); return; }
    const h = window.OPS_TRUST?.computeConnectionHealth
      ? window.OPS_TRUST.computeConnectionHealth({ ...connSnap, liveSnap: f.liveSnap || (window.opsGetLiveProfitSnapshot && window.opsGetLiveProfitSnapshot()) }) // f.liveSnap is empty when the sync failed
      : { connected: false, ordersPct: 0, productsPct: 0, customersPct: 0, note: 'Bağlantı verisi kontrol ediliyor.' };

    host.innerHTML = `
      <div class="ops-ch-card">
        <div><h3>${w.connTitle}</h3><p class="ops-ch-sub" style="color:${h.needsReauth ? 'var(--ops-negative,#9e2a2b)' : ''}">${h.note}</p></div>
        <div class="ops-ch-grid3" style="margin-top:0">
          <div class="ops-ch-bar-row" style="margin:0">
            <div class="ops-ch-bar-top"><span>${w.connOrders}</span><b>${opsPct(h.ordersPct)}</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${h.ordersPct}%;background:${h.ordersPct === 100 ? 'var(--ops-positive,#2f6b3e)' : '#c9963a'}"></div></div>
          </div>
          <div class="ops-ch-bar-row" style="margin:0">
            <div class="ops-ch-bar-top"><span>${w.connInv}</span><b>${opsPct(h.productsPct)}</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${h.productsPct}%;background:${h.productsPct === 100 ? 'var(--ops-positive,#2f6b3e)' : '#c9963a'}"></div></div>
          </div>
          <div class="ops-ch-bar-row" style="margin:0">
            <div class="ops-ch-bar-top"><span>${({ en: 'Customer access &amp; sync', de: 'Kundenzugriff &amp; Sync' })[localStorage.getItem('ops-language')] || 'Müşteri Yetkisi &amp; Senkron'}</span><b>${opsPct(h.customersPct)}</b></div>
            <div class="ops-ch-track"><div class="ops-ch-fill" style="width:${h.customersPct}%;background:${h.customersPct === 100 ? 'var(--ops-positive,#2f6b3e)' : '#9e2a2b'}"></div></div>
          </div>
        </div>
      </div>
    `;
  }

  function renderAllCharts() {
    injectStyles();
    renderOverviewCharts();
    renderFinanceCharts();
    renderCustomersCharts();
    renderInsightsCharts();
    renderConnectionsCharts();
  }

  function bindTriggers() {
    renderAllCharts();
    const origAdd = window.opsAddLedgerItem;
    if (typeof origAdd === 'function' && !origAdd._chartsWrapped) {
      window.opsAddLedgerItem = function (entry) {
        const res = origAdd.apply(this, arguments);
        setTimeout(renderAllCharts, 20);
        return res;
      };
      window.opsAddLedgerItem._chartsWrapped = true;
    }
    const txBody = document.getElementById('transactions');
    if (txBody && !txBody._chartsObs) {
      new MutationObserver(() => renderAllCharts()).observe(txBody, { childList: true });
      txBody._chartsObs = true;
    }
    const custBody = document.querySelector('#customers tbody');
    if (custBody && !custBody._chartsObs) {
      new MutationObserver(() => renderCustomersCharts()).observe(custBody, { childList: true });
      custBody._chartsObs = true;
    }
  }

  document.addEventListener('ops-language-change', () => setTimeout(renderAllCharts, 20));
  document.addEventListener('ops-fx-change', () => setTimeout(renderAllCharts, 20));
  document.addEventListener('ops-auth-changed', () => setTimeout(renderAllCharts, 100));
  document.addEventListener('ops-customers-updated', () => setTimeout(renderAllCharts, 20));
  document.addEventListener('ops-connections-updated', () => setTimeout(renderConnectionsCharts, 20));
  document.addEventListener('ops-report-data-changed', () => setTimeout(renderAllCharts, 20));

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindTriggers);
  } else {
    bindTriggers();
  }
})();
