(() => {
  const API_BASE = 'https://ops-intelligence-production.up.railway.app';

  const WORDS = {
    tr: {
      navProfit: 'Ürünler & Net Kâr',
      eyebrow: 'Birim Ekonomisi & Gerçek Net Kâr',
      title: 'COGS, kargo ve reklam sonrası gerçek net kârınız.',
      sub: 'Her SKU için ürün maliyetini, ortalama kargoyu ve ödeme komisyonunu tanımlayın; Shopify siparişleri ve Meta/Google/TikTok reklamlarıyla net kârı canlı görün.',
      refreshBtn: '↻ Shopify Verisini Şimdi Çek',
      noShopMsg: 'Canlı SKU kârlılığı ve Cohort analizi için Bağlantılar sekmesinden Shopify mağazanızı bağlayın. Şu an ön izleme / yerel veriler gösteriliyor.',
      connectBtn: 'Shopify Mağazasını Bağla →',
      kpiNetSales: 'Net Satışlar',
      kpiCogsFees: 'COGS + Kargo + Komisyon',
      kpiAds: 'Toplam Reklam Gideri',
      kpiNetProfit: 'Gerçek Net Kâr',
      kpiYesterday: 'Dünkü Net Kâr',
      estWarn: 'adet SKU henüz tahmini varsayılan COGS oranı kullanıyor. Doğru kâr hesabı için tablodan birim maliyetleri girin.',
      cfgTitle: 'Kârlılık Parametreleri (Kargo & Komisyon)',
      defCogsLbl: 'Varsayılan COGS (%)',
      shipLbl: 'Sipariş Başı Kargo',
      gwPctLbl: 'Ödeme Komisyonu (%)',
      gwFixLbl: 'Sabit İşlem Ücreti',
      curLbl: 'Mağaza Para Birimi',
      saveCfgBtn: 'Ayarları Kaydet & Hesapla',
      skuTitle: 'SKU & Ürün Bazlı Kârlılık',
      colSku: 'Ürün / SKU',
      colSold: 'Satılan',
      colRev: 'Brüt Ciro',
      colCost: 'Birim Maliyet (COGS)',
      colFees: 'Kargo + Komisyon',
      colProfit: 'Net Kâr',
      colMargin: 'Marj',
      saveSku: 'Kaydet',
      digestTitle: 'Günlük Otomatik "Dünkü Net Kâr & ROAS" Özeti',
      digestSub: 'Her sabah belirlediğiniz saatte dünkü sipariş, ciro, reklam harcaması ve gerçek net kâr özetini e-posta alın.',
      digestOn: 'Günlük sabah özet e-postasını aktif et',
      digestEmailLbl: 'Alıcı E-posta',
      digestHourLbl: 'Gönderim Saati (Türkiye UTC+3)',
      digestSaveBtn: 'Özet Ayarlarını Kaydet',
      digestNowBtn: 'Şimdi Test Özeti Gönder',
      cohortTitle: 'LTV & Cohort (Tekrar Satın Alma) Analizi',
      cohortSub: 'Müşterilerin ilk alışveriş ayına göre tekrar sipariş oranları ve yaşam boyu değeri (LTV).',
      avgLtv: 'Ort. Müşteri LTV',
      repeatRate: 'Tekrar Satın Alma',
      uniqCust: 'Benzersiz Müşteri',
      liveBadge: '✓ Canlı Mağaza Verisi',
      working: 'İşleniyor…',
    },
    en: {
      navProfit: 'SKU & Net Profit',
      eyebrow: 'Unit Economics & True Net Profit',
      title: 'True net profit after COGS, shipping, fees, and ads.',
      sub: 'Configure per-SKU cost of goods, shipping, and gateway fees to calculate true net profitability across live Shopify orders and ad spend.',
      refreshBtn: '↻ Sync Live Shopify Data',
      noShopMsg: 'Connect your Shopify store from Connections to unlock live SKU profitability and Cohort LTV analytics.',
      connectBtn: 'Connect Shopify Store →',
      kpiNetSales: 'Net Sales',
      kpiCogsFees: 'COGS + Shipping + Fees',
      kpiAds: 'Total Ad Spend',
      kpiNetProfit: 'True Net Profit',
      kpiYesterday: 'Yesterday Net Profit',
      estWarn: 'SKUs are still using the default estimated COGS %. Enter exact unit costs below for precise net profit.',
      cfgTitle: 'Profit Settings (Shipping & Gateway Fees)',
      defCogsLbl: 'Default COGS (%)',
      shipLbl: 'Avg Shipping / Order',
      gwPctLbl: 'Gateway Fee (%)',
      gwFixLbl: 'Fixed Fee / Order',
      curLbl: 'Currency',
      saveCfgBtn: 'Save & Recalculate',
      skuTitle: 'SKU-Level Profitability',
      colSku: 'Product / SKU',
      colSold: 'Sold',
      colRev: 'Gross Rev',
      colCost: 'Unit Cost (COGS)',
      colFees: 'Shipping + Fees',
      colProfit: 'Net Profit',
      colMargin: 'Margin',
      saveSku: 'Save',
      digestTitle: 'Daily "Yesterday Net Profit & ROAS" Email Digest',
      digestSub: 'Receive an automated morning email with yesterday orders, revenue, ad spend, ROAS, and net profit.',
      digestOn: 'Enable daily morning summary email',
      digestEmailLbl: 'Recipient Email',
      digestHourLbl: 'Delivery Hour (UTC)',
      digestSaveBtn: 'Save Digest Settings',
      digestNowBtn: 'Send Summary Now',
      cohortTitle: 'LTV & Cohort Retention Analysis',
      cohortSub: 'Customer repeat purchase rate and lifetime value grouped by first purchase month.',
      avgLtv: 'Avg Customer LTV',
      repeatRate: 'Repeat Rate',
      uniqCust: 'Unique Customers',
      liveBadge: '✓ Live Store Data',
      working: 'Working…',
    },
    de: {
      navProfit: 'SKU & Nettogewinn',
      eyebrow: 'Deckungsbeitrag & Echter Nettogewinn',
      title: 'Echter Nettogewinn nach COGS, Versand & Werbung.',
      sub: 'Definieren Sie Produktkosten (COGS), Versand und Zahlungsgebühren für echte Netto-Margen auf Basis Ihrer Live-Bestellungen.',
      refreshBtn: '↻ Live-Shop-Daten laden',
      noShopMsg: 'Verbinden Sie Ihren Shopify-Shop unter Verbindungen für Live-SKU-Gewinne und Kohortenanalysen.',
      connectBtn: 'Shopify verbinden →',
      kpiNetSales: 'Nettoumsatz',
      kpiCogsFees: 'COGS + Versand + Gebühren',
      kpiAds: 'Werbeausgaben',
      kpiNetProfit: 'Nettogewinn',
      kpiYesterday: 'Gewinn Gestern',
      estWarn: 'SKUs nutzen noch den geschätzten Standard-COGS-Satz.',
      cfgTitle: 'Gewinn-Parameter (Versand & Gebühren)',
      defCogsLbl: 'Standard-COGS (%)',
      shipLbl: 'Versand / Bestellung',
      gwPctLbl: 'Zahlungsgebühr (%)',
      gwFixLbl: 'Fixgebühr / Bestellung',
      curLbl: 'Währung',
      saveCfgBtn: 'Speichern & Berechnen',
      skuTitle: 'SKU-Rentabilität',
      colSku: 'Produkt / SKU',
      colSold: 'Verkauft',
      colRev: 'Brutto',
      colCost: 'Stückkosten (COGS)',
      colFees: 'Versand + Gebühren',
      colProfit: 'Nettogewinn',
      colMargin: 'Marge',
      saveSku: 'Speichern',
      digestTitle: 'Tägliche "Gewinn & ROAS" Zusammenfassung per E-Mail',
      digestSub: 'Erhalten Sie jeden Morgen den automatischen Bericht zu Bestellungen, Werbekosten und Nettogewinn.',
      digestOn: 'Täglichen Morgenbericht aktivieren',
      digestEmailLbl: 'Empfänger-E-Mail',
      digestHourLbl: 'Sendezeit (UTC)',
      digestSaveBtn: 'Bericht speichern',
      digestNowBtn: 'Jetzt Testbericht senden',
      cohortTitle: 'LTV & Kohortenanalyse',
      cohortSub: 'Wiederkaufrate und Customer Lifetime Value nach erstem Bestellmonat.',
      avgLtv: 'Ø Kunden-LTV',
      repeatRate: 'Wiederkaufrate',
      uniqCust: 'Eindeutige Kunden',
      liveBadge: '✓ Live-Shop-Daten',
      working: 'Wird verarbeitet…',
    },
  };

  function w() {
    return WORDS[localStorage.getItem('ops-language') || 'tr'] || WORDS.tr;
  }
  function getToken() {
    return sessionStorage.getItem('ops_account_session') || localStorage.getItem('ops_token') || '';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function curSym(cur) {
    const c = String(cur || 'USD').toUpperCase();
    return c === 'TRY' ? '₺' : c === 'EUR' ? '€' : c === 'GBP' ? '£' : '$';
  }
  async function apiCall(path, body, method) {
    const tok = getToken();
    if (!tok) throw new Error('Oturum açın.');
    const r = await fetch(`${API_BASE}${path}`, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers: { Authorization: `Bearer ${tok}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.detail || 'İşlem başarısız.');
    return d;
  }

  const st = {
    profit: null,
    digest: { enabled: false, recipient_email: '', send_hour_utc: 6, last_sent_date: '', email_configured: false },
    skuView: 'table',
    skuFilter: 'all',
    skuQuery: '',
    msg: null,
    digestMsg: null,
    digestPreview: '',
  };

  function thumbHtml(url, title, size) {
    const px = size || 48;
    const clean = String(url || '').trim();
    if (clean && /^https?:\/\//i.test(clean)) {
      return `<img src="${esc(clean)}" alt="${esc(title)}" loading="lazy" style="width:${px}px;height:${px}px;object-fit:cover;border-radius:10px;border:1px solid #e4ddd2;background:#f7f4ed;flex:0 0 ${px}px" onerror="this.outerHTML='<div style=\\'width:${px}px;height:${px}px;border-radius:10px;border:1px solid #e4ddd2;background:#f7f4ed;display:grid;place-items:center;color:#9c8f7a;font-size:11px;flex:0 0 ${px}px\\'>Ürün</div>'">`;
    }
    return `<div style="width:${px}px;height:${px}px;border-radius:10px;border:1px solid #e4ddd2;background:#f7f4ed;display:grid;place-items:center;color:#9c8f7a;font-size:11px;flex:0 0 ${px}px">Ürün</div>`;
  }

  function ensureProfitNavAndSection() {
    const nav = document.querySelector('aside .nav') || document.querySelector('.nav');
    const content = document.querySelector('main .content') || document.querySelector('.content') || document.querySelector('main');
    if (!nav || !content) return;
    const l = w();
    let btn = nav.querySelector('[data-page="sku-profit"]');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.page = 'sku-profit';
      const finBtn = nav.querySelector('[data-page="finance"]');
      if (finBtn && finBtn.nextSibling) nav.insertBefore(btn, finBtn.nextSibling);
      else nav.appendChild(btn);
    }
    btn.innerHTML = '<i><svg viewBox="0 0 24 24"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></i><span>' + esc(l.navProfit) + '</span>';
    btn.onclick = () => {
      if (typeof window.go === 'function') window.go('sku-profit');
      renderProfit();
      if (getToken() && !st.profit) refreshProfit(false);
    };

    if (!document.getElementById('sku-profit')) {
      const sec = document.createElement('section');
      sec.id = 'sku-profit';
      sec.className = 'section';
      content.appendChild(sec);
    }
  }

  function hydrateOverviewAndLedgerAndCustomers() {
    const p = st.profit;
    if (!p || !p.connected) return;
    const pnl = p.pnl || {};
    const sym = curSym(p.currency);
    const fmt = (n) => `${sym}${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

    // 1. Replace overview demo banner & top KPIs with live Shopify numbers
    const ovBanner = document.querySelector('#overview .banner');
    if (ovBanner) {
      ovBanner.style.background = '#edf7ed';
      ovBanner.style.borderColor = '#b7dfba';
      ovBanner.style.color = '#1b5e20';
      ovBanner.innerHTML = `<div><b>${esc(w().liveBadge)} · ${esc(p.shop_domain)}</b><p style="margin:4px 0 0;color:#27582a;font-size:13px">${Number(pnl.orders || 0)} sipariş senkronize edildi · COGS + Kargo + Komisyon + Reklam sonrası gerçek Net Kâr: <strong>${fmt(pnl.net_profit)}</strong> (%${Number(pnl.net_margin_pct || 0).toFixed(1)})</p></div><button type="button" data-go-profit style="background:#171510;color:#fff;border:0;border-radius:8px;padding:8px 14px;cursor:pointer;font-weight:700">SKU &amp; Net Kâr →</button>`;
      const goBtn = ovBanner.querySelector('[data-go-profit]');
      if (goBtn) goBtn.onclick = () => { if (typeof window.go === 'function') window.go('sku-profit'); renderProfit(); };
    }

    const totalCost = Number(pnl.total_cogs || 0) + Number(pnl.total_shipping || 0) + Number(pnl.total_gateway || 0) + Number(pnl.ad_spend || 0);
    const revEl = document.querySelector('#revenue');
    const expEl = document.querySelector('#expenses');
    const profEl = document.querySelector('#profit.value') || document.querySelector('#overview #profit');
    const marEl = document.querySelector('#margin');
    if (revEl) revEl.textContent = fmt(pnl.net_sales);
    if (expEl) expEl.textContent = fmt(totalCost);
    if (profEl) profEl.textContent = fmt(pnl.net_profit);
    if (marEl) marEl.textContent = `%${Number(pnl.net_margin_pct || 0).toFixed(1)} net kâr marjı`;

    // Update #recent and #transactions with live Shopify + Ads ledger feed
    const txs = Array.isArray(p.transactions) ? p.transactions : [];
    const recentEl = document.querySelector('#recent');
    if (recentEl && txs.length) {
      recentEl.innerHTML = txs.slice(0, 4).map((x) => `
        <div class="row">
          <div><span class="icon">${x.type === 'income' ? '↗' : '↙'}</span><strong>${esc(x.description)}</strong><small>${esc(x.date)} · <span>${x.type === 'income' ? 'Canlı Sipariş' : 'Maliyet / Reklam'}</span></small></div>
          <span class="amount ${x.type === 'income' ? 'green' : 'red'}">${x.type === 'income' ? '+' : '−'} ${curSym(x.currency || p.currency)}${Number(x.amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
        </div>
      `).join('');
    }
    const txTbody = document.querySelector('#transactions');
    if (txTbody && txs.length) {
      txTbody.innerHTML = txs.map((x) => `
        <tr>
          <td>${esc(x.description)}</td>
          <td>${x.type === 'income' ? 'Gelir (Canlı)' : 'Gider (Canlı)'}</td>
          <td>${esc(x.date)}</td>
          <td class="${x.type === 'income' ? 'green' : 'red'}">${x.type === 'income' ? '+' : '−'} ${curSym(x.currency || p.currency)}${Number(x.amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}</td>
        </tr>
      `).join('');
      const finHeadNote = document.querySelector('#finance .panelhead p');
      if (finHeadNote) finHeadNote.textContent = `✓ Canlı ${p.shop_domain} siparişleri ve reklam giderleri otomatik aktarılıyor.`;
    }

    // 2. Replace #customers placeholder table with live customers + LTV/Cohort section
    const custSec = document.getElementById('customers');
    if (custSec) {
      const custs = Array.isArray(p.customers) ? p.customers : [];
      const table = custSec.querySelector('table.table');
      const headH2 = custSec.querySelector('.panelhead h2');
      const headP = custSec.querySelector('.panelhead p');
      if (headH2) headH2.textContent = 'Canlı Mağaza Müşterileri';
      if (headP) headP.textContent = `${p.shop_domain} gerçek sipariş geçmişinden hesaplanan LTV ve tekrar satın alma segmentleri.`;

      if (table && custs.length) {
        const hasAiCol = Boolean(table.querySelector('#ops-cust-ai-th'));
        const tb = table.querySelector('tbody');
        if (tb) {
          tb.innerHTML = custs.map((c) => {
            const initials = String(c.email || 'M').slice(0, 2).toUpperCase();
            const cls = c.orders >= 3 ? 'loyal' : (c.orders === 2 ? 'active' : 'new');
            return `
              <tr>
                <td><div class="ops-cust-person"><span class="ops-cust-avatar">${esc(initials)}</span><strong>${esc(c.email)}</strong></div></td>
                <td>${Number(c.orders || 1)}</td>
                <td>${fmt(c.total_spent)}</td>
                <td data-seg-key="${cls}"><span class="ops-status-pill ${cls}">${esc(c.segment)}</span></td>
                ${hasAiCol ? `<td><button type="button" class="secondary ops-cust-ai-trigger" style="padding:7px 11px;font-size:12px;white-space:nowrap" data-live-cust="${esc(c.email)}">✦ AI Teklif</button></td>` : ''}
              </tr>
            `;
          }).join('');
          tb.querySelectorAll('[data-live-cust]').forEach((btn) => {
            btn.onclick = () => {
              const row = btn.closest('tr');
              const c = row ? row.querySelectorAll('td') : [];
              document.dispatchEvent(new CustomEvent('ops-customer-ai', {
                detail: {
                  name: c[0]?.querySelector('strong')?.textContent?.trim() || '',
                  orders: c[1]?.textContent?.trim() || '',
                  spent: c[2]?.textContent?.trim() || '',
                  status: c[3]?.textContent?.trim() || '',
                },
              }));
            };
          });
          document.dispatchEvent(new CustomEvent('ops-customers-updated'));
        }
      }

      // Render LTV & Cohort Retention Matrix Card inside #customers
      let cohCard = document.getElementById('ops-cohort-card');
      if (!cohCard) {
        cohCard = document.createElement('div');
        cohCard.id = 'ops-cohort-card';
        cohCard.className = 'card panel';
        cohCard.style.marginTop = '16px';
        custSec.appendChild(cohCard);
      }
      const ltv = p.ltv_summary || {};
      const cohs = Array.isArray(p.cohorts) ? p.cohorts : [];
      cohCard.innerHTML = `
        <div class="panelhead">
          <div>
            <h2>${esc(w().cohortTitle)}</h2>
            <p>${esc(w().cohortSub)}</p>
          </div>
          <span class="ops-at-badge live">${esc(w().liveBadge)}</span>
        </div>
        <div class="ops-at-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:12px">
          <div class="ops-at-kpi"><span>${esc(w().uniqCust)}</span><strong>${Number(ltv.total_unique_customers || 0)}</strong></div>
          <div class="ops-at-kpi"><span>${esc(w().repeatRate)}</span><strong>%${Number(ltv.repeat_rate_pct || 0).toFixed(1)}</strong></div>
          <div class="ops-at-kpi"><span>${esc(w().avgLtv)}</span><strong>${fmt(ltv.avg_ltv || 0)}</strong></div>
        </div>
        ${cohs.length ? `
          <div style="overflow-x:auto;margin-top:14px">
            <table class="table" style="margin-top:0">
              <thead><tr><th>Cohort Ayı</th><th>Müşteri</th><th>Tekrar %</th><th>1. Ay Gelir</th><th>2. Ay Gelir</th><th>3.+ Ay Gelir</th><th>Ort. LTV</th></tr></thead>
              <tbody>
                ${cohs.map((ch) => `
                  <tr>
                    <td><strong>${esc(ch.cohort_month)}</strong></td>
                    <td>${ch.customers} (${ch.repeat_customers} tekrar)</td>
                    <td><span class="ops-at-badge ${ch.repeat_rate_pct >= 20 ? 'live' : 'manual'}">%${Number(ch.repeat_rate_pct).toFixed(1)}</span></td>
                    <td>${fmt(ch.m0_rev)}</td>
                    <td>${fmt(ch.m1_rev)}</td>
                    <td>${fmt(ch.m2_rev)}</td>
                    <td><strong>${fmt(ch.avg_ltv)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : '<p class="muted" style="margin-top:12px">Cohort matrisi için Shopify siparişlerinizde müşteri e-postalı birden fazla sipariş oluştuğunda otomatik doldurulur.</p>'}
      `;
    }
  }

  function renderProfit() {
    const sec = document.getElementById('sku-profit');
    if (!sec) return;
    const l = w();
    const p = st.profit || {};
    const pnl = p.pnl || {};
    const y = p.yesterday_pnl || {};
    const cfg = p.config || { default_cogs_pct: 35, shipping_per_order: 0, gateway_fee_pct: 2.9, gateway_fee_fixed: 0.3, currency: 'USD' };
    const skus = Array.isArray(p.skus) ? p.skus : [];
    const sym = curSym(p.currency || cfg.currency);
    const fmt = (n) => `${sym}${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    const cogsPlusFees = Number(pnl.total_cogs || 0) + Number(pnl.total_shipping || 0) + Number(pnl.total_gateway || 0);
    const dg = st.digest || {};
    const trHour = (Number(dg.send_hour_utc ?? 6) + 3) % 24;

    sec.innerHTML = `
      <div class="ops-cb-wrap">
        <div class="ops-cb-hero">
          <div>
            <div class="ops-cb-eyebrow">${esc(l.eyebrow)}</div>
            <h2>${esc(l.title)}</h2>
            <p>${esc(l.sub)}</p>
          </div>
          <div class="ops-cb-pill">
            <span>${esc(l.kpiNetProfit)}</span>
            <strong>${fmt(pnl.net_profit || 0)}</strong>
          </div>
        </div>

        ${st.msg ? `<div class="ops-cb-msg ${st.msg.ok ? 'ok' : 'err'}" style="margin-top:0">${esc(st.msg.text)}</div>` : ''}

        ${!p.connected ? `
          <div class="ops-cb-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:#fbf9f3">
            <div>
              <strong>Shopify Mağazası Bağlı Değil</strong>
              <p class="ops-cb-muted" style="margin:4px 0 0">${esc(l.noShopMsg)}</p>
              ${p.sync_error ? `<p style="color:#9e2a2b;font-size:12px;margin:6px 0 0">${esc(p.sync_error)}</p>` : ''}
            </div>
            <button type="button" class="ops-cb-btn" id="ops-pr-go-conn">${esc(l.connectBtn)}</button>
          </div>
        ` : `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="ops-at-badge live">${esc(l.liveBadge)} · ${esc(p.shop_domain)} (${Number(pnl.orders || 0)} sipariş · Dün: ${fmt(y.net_profit || 0)})</span>
            <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-pr-refresh">${esc(l.refreshBtn)}</button>
          </div>
        `}

        ${Number(p.estimated_sku_count || 0) > 0 ? `<div class="ops-cb-msg" style="background:#fbf6e9;border:1px solid #e5d3ad;color:#6d572e;margin-top:0">${p.estimated_sku_count} ${esc(l.estWarn)}</div>` : ''}

        <div class="ops-at-kpis">
          <div class="ops-at-kpi"><span>${esc(l.kpiNetSales)}</span><strong>${fmt(pnl.net_sales || 0)}</strong></div>
          <div class="ops-at-kpi"><span>${esc(l.kpiCogsFees)}</span><strong>${fmt(cogsPlusFees)}</strong></div>
          <div class="ops-at-kpi"><span>${esc(l.kpiAds)}</span><strong>${fmt(pnl.ad_spend || 0)}</strong></div>
          <div class="ops-at-kpi"><span>${esc(l.kpiNetProfit)}</span><strong style="color:${Number(pnl.net_profit || 0) >= 0 ? '#1b5e20' : '#9e2a2b'}">${fmt(pnl.net_profit || 0)} · %${Number(pnl.net_margin_pct || 0).toFixed(1)}</strong></div>
        </div>

        <div class="ops-cb-grid2">
          <div class="ops-cb-card">
            <h3>${esc(l.cfgTitle)}</h3>
            <div class="ops-cb-grid2" style="margin-top:10px">
              <div class="ops-cb-field"><label>${esc(l.defCogsLbl)}</label><input id="ops-pr-cogs-pct" type="number" min="0" max="100" step="0.5" value="${Number(cfg.default_cogs_pct ?? 35)}"></div>
              <div class="ops-cb-field"><label>${esc(l.shipLbl)}</label><input id="ops-pr-ship" type="number" min="0" step="0.1" value="${Number(cfg.shipping_per_order ?? 0)}"></div>
              <div class="ops-cb-field"><label>${esc(l.gwPctLbl)}</label><input id="ops-pr-gw-pct" type="number" min="0" max="30" step="0.1" value="${Number(cfg.gateway_fee_pct ?? 2.9)}"></div>
              <div class="ops-cb-field"><label>${esc(l.gwFixLbl)}</label><input id="ops-pr-gw-fix" type="number" min="0" step="0.05" value="${Number(cfg.gateway_fee_fixed ?? 0.3)}"></div>
            </div>
            <div class="ops-cb-field">
              <label>${esc(l.curLbl)}</label>
              <select id="ops-pr-cur">
                <option value="TRY"${cfg.currency === 'TRY' ? ' selected' : ''}>TRY (₺)</option>
                <option value="USD"${cfg.currency === 'USD' ? ' selected' : ''}>USD ($)</option>
                <option value="EUR"${cfg.currency === 'EUR' ? ' selected' : ''}>EUR (€)</option>
              </select>
            </div>
            <button type="button" class="ops-cb-btn" id="ops-pr-save-cfg">${esc(l.saveCfgBtn)}</button>
          </div>

          <div class="ops-cb-card">
            <h3>${esc(l.digestTitle)}</h3>
            <p class="ops-cb-muted" style="margin-top:6px">${esc(l.digestSub)}</p>
            <label class="ops-cb-toggle" style="margin:10px 0">
              <span style="font-size:13px;font-weight:600">${esc(l.digestOn)}</span>
              <input type="checkbox" id="ops-dg-enabled"${dg.enabled ? ' checked' : ''}>
            </label>
            <div class="ops-cb-grid2">
              <div class="ops-cb-field"><label>${esc(l.digestEmailLbl)}</label><input id="ops-dg-email" type="email" value="${esc(dg.recipient_email || '')}" placeholder="ornek@firma.com"></div>
              <div class="ops-cb-field"><label>${esc(l.digestHourLbl)}</label>
                <select id="ops-dg-hour">
                  ${[7, 8, 9, 10, 11, 18, 20].map((hr) => `<option value="${(hr + 21) % 24}"${hr === trHour ? ' selected' : ''}>${String(hr).padStart(2, '0')}:00 TR</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="ops-cb-actions">
              <button type="button" class="ops-cb-btn" id="ops-dg-save">${esc(l.digestSaveBtn)}</button>
              <button type="button" class="ops-cb-btn-ghost" id="ops-dg-now">${esc(l.digestNowBtn)}</button>
            </div>
            ${st.digestMsg ? `<div class="ops-cb-msg ${st.digestMsg.ok ? 'ok' : 'err'}" style="margin-top:10px">${esc(st.digestMsg.text)}</div>` : ''}
            ${dg.last_sent_date ? `<p class="ops-cb-muted" style="margin:8px 0 0;font-size:12px">Son gönderim: ${esc(dg.last_sent_date)}</p>` : ''}
            ${st.digestPreview ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-size:12.5px;font-weight:700">E-posta Önizlemesini Aç</summary><div style="margin-top:10px;border:1px solid #e4ddd2;border-radius:10px;overflow:auto">${st.digestPreview}</div></details>` : ''}
          </div>
        </div>

        <div class="ops-cb-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <div>
              <h3 style="margin:0">${esc(l.skuTitle)} (${skus.length} Ürün)</h3>
              <p class="ops-cb-muted" style="margin:4px 0 0">Ürün fotoğrafları, Shopify satış fiyatları, birim maliyetler (COGS) ve net kâr marjları.</p>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="${st.skuView === 'cards' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" id="ops-sku-view-cards">Galeri / Kartlar</button>
              <button type="button" class="${st.skuView === 'table' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" id="ops-sku-view-table">Maliyet Tablosu</button>
            </div>
          </div>
          ${skus.length ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px">
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button type="button" class="${st.skuFilter === 'all' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" data-sku-flt="all">Tümü (${skus.length})</button>
                <button type="button" class="${st.skuFilter === 'estimated' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" data-sku-flt="estimated">Maliyeti Tahmini (${skus.filter((x) => x.cost_source === 'estimated').length})</button>
                <button type="button" class="${st.skuFilter === 'risk' ? 'ops-cb-btn ops-cb-btn-sm' : 'ops-cb-btn-ghost ops-cb-btn-sm'}" data-sku-flt="risk">Düşük Marj / Zarar (${skus.filter((x) => x.status !== 'profitable').length})</button>
              </div>
              <input id="ops-sku-search" type="search" value="${esc(st.skuQuery)}" placeholder="Ürün adı veya SKU ara…" style="min-width:210px;padding:7px 12px;border:1px solid #dcd3c4;border-radius:99px;font-size:12.5px">
            </div>
            ${(() => {
              const q = (st.skuQuery || '').trim().toLowerCase();
              const filteredSkus = skus.filter((s) => {
                if (st.skuFilter === 'estimated' && s.cost_source !== 'estimated') return false;
                if (st.skuFilter === 'risk' && s.status === 'profitable') return false;
                if (q && !`${s.title} ${s.sku} ${s.category || ''}`.toLowerCase().includes(q)) return false;
                return true;
              });
              if (!filteredSkus.length) return '<p class="ops-cb-muted" style="margin:14px 0 0">Filtreye uyan ürün bulunamadı.</p>';
              if (st.skuView === 'cards') {
                return `
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px;margin-top:14px">
                    ${filteredSkus.map((s) => `
                      <div style="border:1px solid #e4ddd2;border-radius:14px;padding:14px;background:#fcfbf8;display:grid;gap:10px">
                        <div style="display:flex;gap:12px;align-items:center">
                          ${thumbHtml(s.image_url, s.title, 64)}
                          <div style="min-width:0">
                            <strong style="display:block;font-size:13.5px;line-height:1.35">${esc(s.title)}</strong>
                            <div style="font-size:11.5px;color:#786f60;margin-top:3px">SKU: ${esc(s.sku)} · Stok: ${Number(s.inventory || 0)}</div>
                          </div>
                        </div>
                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;background:#fff;border:1px solid #eee7da;border-radius:10px;padding:10px">
                          <div><span style="color:#786f60;display:block">Satış Fiyatı</span><strong>${fmt(s.price || 0)}</strong></div>
                          <div><span style="color:#786f60;display:block">Birim Kâr</span><strong style="color:${Number(s.unit_profit ?? ((s.price || 0) - (s.unit_cost || 0))) >= 0 ? '#1b5e20' : '#9e2a2b'}">${fmt(s.unit_profit ?? ((s.price || 0) - (s.unit_cost || 0)))}</strong></div>
                          <div><span style="color:#786f60;display:block">Satılan Adet</span><strong>${Number(s.units_sold || 0)}</strong></div>
                          <div><span style="color:#786f60;display:block">Top. Net Kâr</span><strong style="color:${Number(s.net_profit || 0) >= 0 ? '#1b5e20' : '#9e2a2b'}">${fmt(s.net_profit || 0)} (%${Number(s.net_margin_pct || 0).toFixed(1)})</strong></div>
                        </div>
                        <div style="display:flex;gap:8px;align-items:center">
                          <div style="flex:1">
                            <div style="font-size:11px;color:#786f60;margin-bottom:3px">${s.cost_source === 'manual' ? 'Kayıtlı COGS' : (s.cost_source === 'shopify' ? 'Shopify Maliyeti' : 'Tahmini % COGS')}</div>
                            <input type="number" min="0" step="0.1" value="${Number(s.unit_cost || 0)}" data-sku-input="${esc(s.sku_key)}" style="width:100%;padding:7px 9px;border:1px solid #dcd3c4;border-radius:8px">
                          </div>
                          <button type="button" class="ops-cb-btn ops-cb-btn-sm" style="margin-top:16px" data-save-sku="${esc(s.sku_key)}" data-sku-title="${esc(s.title)}">${esc(l.saveSku)}</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                `;
              }
              return `
                <div style="overflow-x:auto;margin-top:12px">
                  <table class="table" style="margin-top:0">
                    <thead><tr><th>${esc(l.colSku)}</th><th>Fiyat</th><th>${esc(l.colSold)}</th><th>${esc(l.colRev)}</th><th>${esc(l.colCost)}</th><th>${esc(l.colFees)}</th><th>${esc(l.colProfit)}</th><th>${esc(l.colMargin)}</th><th></th></tr></thead>
                    <tbody>
                      ${filteredSkus.map((s) => `
                        <tr>
                          <td>
                            <div style="display:flex;align-items:center;gap:10px;min-width:210px">
                              ${thumbHtml(s.image_url, s.title, 46)}
                              <div>
                                <strong>${esc(s.title)}</strong>
                                <div style="font-size:11.5px;color:#786f60">SKU: ${esc(s.sku)} · Stok: ${Number(s.inventory || 0)}</div>
                              </div>
                            </div>
                          </td>
                          <td>${fmt(s.price || 0)}</td>
                          <td>${Number(s.units_sold || 0)}</td>
                          <td>${fmt(s.gross_revenue || 0)}</td>
                          <td><input type="number" min="0" step="0.1" value="${Number(s.unit_cost || 0)}" data-sku-input="${esc(s.sku_key)}" style="width:92px;padding:6px 8px;border:1px solid #dcd3c4;border-radius:7px"><div style="font-size:10.5px;color:#8a8071">${s.cost_source === 'manual' ? 'Kayıtlı COGS' : (s.cost_source === 'shopify' ? 'Shopify Maliyeti' : 'Tahmini %')}</div></td>
                          <td>${fmt(Number(s.shipping_alloc || 0) + Number(s.gateway_alloc || 0))}</td>
                          <td style="color:${Number(s.net_profit || 0) >= 0 ? '#1b5e20' : '#9e2a2b'};font-weight:700">${fmt(s.net_profit || 0)}</td>
                          <td><span class="ops-at-badge ${s.status === 'profitable' ? 'live' : 'manual'}">%${Number(s.net_margin_pct || 0).toFixed(1)}</span></td>
                          <td><button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-save-sku="${esc(s.sku_key)}" data-sku-title="${esc(s.title)}">${esc(l.saveSku)}</button></td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              `;
            })()}
          ` : '<p class="ops-cb-muted" style="margin:8px 0 0">Shopify mağazanız bağlandığında ürünleriniz, fotoğrafları ve maliyetleri burada otomatik listelenir.</p>'}
        </div>
      </div>
    `;

    const connBtn = sec.querySelector('#ops-pr-go-conn');
    if (connBtn) connBtn.onclick = () => { if (typeof window.go === 'function') window.go('connections'); };

    const vCards = sec.querySelector('#ops-sku-view-cards');
    const vTable = sec.querySelector('#ops-sku-view-table');
    if (vCards) vCards.onclick = () => { st.skuView = 'cards'; renderProfit(); };
    if (vTable) vTable.onclick = () => { st.skuView = 'table'; renderProfit(); };
    sec.querySelectorAll('[data-sku-flt]').forEach((fb) => {
      fb.onclick = () => { st.skuFilter = fb.getAttribute('data-sku-flt') || 'all'; renderProfit(); };
    });
    const skuSearchInp = sec.querySelector('#ops-sku-search');
    if (skuSearchInp) {
      skuSearchInp.oninput = () => {
        st.skuQuery = skuSearchInp.value;
        const pos = skuSearchInp.selectionStart || st.skuQuery.length;
        renderProfit();
        const nextInp = document.querySelector('#sku-profit #ops-sku-search');
        if (nextInp) { nextInp.focus(); try { nextInp.setSelectionRange(pos, pos); } catch {} }
      };
    }

    const refBtn = sec.querySelector('#ops-pr-refresh');
    if (refBtn) refBtn.onclick = async () => { refBtn.disabled = true; refBtn.textContent = l.working; await refreshProfit(true); };

    sec.querySelector('#ops-pr-save-cfg').onclick = async () => {
      const b = sec.querySelector('#ops-pr-save-cfg');
      b.disabled = true; b.textContent = l.working;
      try {
        const res = await apiCall('/profit/config', {
          shop_domain: p.shop_domain || '',
          default_cogs_pct: Number(sec.querySelector('#ops-pr-cogs-pct').value || 35),
          shipping_per_order: Number(sec.querySelector('#ops-pr-ship').value || 0),
          gateway_fee_pct: Number(sec.querySelector('#ops-pr-gw-pct').value || 2.9),
          gateway_fee_fixed: Number(sec.querySelector('#ops-pr-gw-fix').value || 0.3),
          currency: sec.querySelector('#ops-pr-cur').value || 'USD',
        });
        st.profit = res;
        st.msg = { text: 'Kârlılık ayarları kaydedildi ve tüm SKU kârları yeniden hesaplandı.', ok: true };
        hydrateOverviewAndLedgerAndCustomers();
        renderProfit();
      } catch (err) {
        st.msg = { text: err.message, ok: false };
        renderProfit();
      }
    };

    sec.querySelectorAll('[data-save-sku]').forEach((b) => {
      b.onclick = async () => {
        const sKey = b.getAttribute('data-save-sku');
        const inp = sec.querySelector(`[data-sku-input="${CSS.escape(sKey)}"]`);
        const unit_cost = Number(inp?.value || 0);
        b.disabled = true; b.textContent = '…';
        try {
          const res = await apiCall('/profit/sku', {
            shop_domain: p.shop_domain || '',
            sku_key: sKey,
            product_title: b.getAttribute('data-sku-title') || sKey,
            unit_cost,
          });
          st.profit = res;
          st.msg = { text: `${b.getAttribute('data-sku-title') || sKey} için birim maliyet (${unit_cost}) kaydedildi.`, ok: true };
          hydrateOverviewAndLedgerAndCustomers();
          renderProfit();
        } catch (err) {
          st.msg = { text: err.message, ok: false };
          renderProfit();
        }
      };
    });

    sec.querySelector('#ops-dg-save').onclick = async () => {
      const b = sec.querySelector('#ops-dg-save');
      b.disabled = true; b.textContent = l.working;
      try {
        const res = await apiCall('/digest/settings', {
          enabled: !!sec.querySelector('#ops-dg-enabled').checked,
          recipient_email: sec.querySelector('#ops-dg-email').value.trim(),
          send_hour_utc: Number(sec.querySelector('#ops-dg-hour').value || 6),
          shop_domain: p.shop_domain || '',
        });
        st.digest = { ...st.digest, ...res };
        st.digestMsg = { text: 'Günlük sabah Net Kâr & ROAS özet ayarları kaydedildi.', ok: true };
        renderProfit();
      } catch (err) {
        st.digestMsg = { text: err.message, ok: false };
        renderProfit();
      }
    };

    sec.querySelector('#ops-dg-now').onclick = async () => {
      const b = sec.querySelector('#ops-dg-now');
      b.disabled = true; b.textContent = l.working;
      try {
        const res = await apiCall('/digest/send-now', {});
        st.digestPreview = res.preview_html || '';
        st.digestMsg = res.email_sent
          ? { text: `Günlük özet e-postası ${res.recipient} adresine başarıyla gönderildi!`, ok: true }
          : { text: `E-posta önizlemesi hazırlandı (sunucuda RESEND_API_KEY tanımlı olmadığı için gerçek mail atılamadı — alttan önizleyebilirsiniz).`, ok: false };
        renderProfit();
      } catch (err) {
        st.digestMsg = { text: err.message, ok: false };
        renderProfit();
      }
    };
  }

  window.opsGetLiveProfitSnapshot = () => st.profit;

  async function refreshProfit(forceRefresh) {
    if (!getToken()) return renderProfit();
    await Promise.all([
      apiCall(`/profit/overview?refresh=${forceRefresh ? 1 : 0}`).then((d) => { st.profit = d; }).catch(() => {}),
      apiCall('/digest/settings').then((d) => { st.digest = d; }).catch(() => {}),
    ]);
    hydrateOverviewAndLedgerAndCustomers();
    renderProfit();
    document.dispatchEvent(new CustomEvent('ops-report-data-changed'));
  }

  function init() {
    ensureProfitNavAndSection();
    renderProfit();
    if (getToken()) refreshProfit(false);
  }

  document.addEventListener('ops-auth-changed', () => {
    st.profit = null;
    if (getToken()) refreshProfit(false);
    else renderProfit();
  });
  document.addEventListener('ops-language-change', () => {
    ensureProfitNavAndSection();
    renderProfit();
    hydrateOverviewAndLedgerAndCustomers();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
