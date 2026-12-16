(() => {
  const API_BASE = 'https://ops-intelligence-production.up.railway.app';

  const WORDS = {
    tr: {
      navAds: 'Reklamlar & ROAS',
      navTax: 'Vergi & Kasa',
      adsEyebrow: 'Performans Pazarlama & Kanal Giderleri',
      adsTitle: 'Reklam giderleri, CPC ve ROAS tek yerde.',
      adsSub: 'Meta Ads hesabınızı bağlayarak canlı kampanya CPC ve ROAS metriklerini çekin ya da Google, TikTok ve Organik kanal giderlerinizi ekleyip izleyin.',
      kpiSpend: 'Toplam Reklam Gideri',
      kpiRev: 'Reklam Kaynaklı Gelir',
      kpiRoas: 'Genel ROAS',
      kpiCpc: 'Ort. CPC / CTR',
      metaTitle: 'Canlı Meta Ads Bağlantısı (CPC, ROAS, CTR)',
      metaSub: 'Meta Business Manager Reklam Hesabı ID (act_...) ve Access Token bilgilerinizi girerek son 30 günün kampanya giderlerini ve getirilerini canlı çekin.',
      metaActLbl: 'Meta Ad Account ID',
      metaTokLbl: 'Meta Graph API Access Token',
      metaSyncBtn: 'Canlı Meta Verilerini Çek (CPC & ROAS)',
      manualTitle: 'Kanal / Reklam Gideri Ekle (Meta, Google, Organik vb.)',
      chLbl: 'Kanal',
      channels: { meta: 'Meta Ads', google: 'Google Ads', tiktok: 'TikTok Ads', organic: 'Organik / SEO & İçerik', influencer: 'Influencer / Affiliate', other: 'Diğer' },
      campNameLbl: 'Kampanya / Gider Adı',
      campNamePh: 'Örn. Google Search Marka Kampanyası',
      spendLbl: 'Harcama',
      revLbl: 'Getiri (Satış)',
      clicksLbl: 'Tıklama',
      imprLbl: 'Gösterim',
      curLbl: 'Para Birimi',
      syncLedgerCheck: 'Bu harcamayı Gelir & Gider defterine de gider olarak kaydet',
      addAdBtn: 'Reklam Giderini Kaydet',
      chartSplitTitle: 'Kanal Bazlı Harcama Dağılımı',
      chartRoasTitle: 'Kanal Harcaması vs Getiri',
      tblTitle: 'Kampanyalar & Reklam Giderleri',
      tblEmpty: 'Henüz reklam veya kanal kaydı yok. Yukarıdan Meta Ads bağlayabilir veya manuel ekleyebilirsiniz.',
      colCamp: 'Kampanya',
      colCh: 'Kanal',
      colSpend: 'Harcama',
      colRev: 'Getiri',
      colCpc: 'CPC / CTR',
      colRoas: 'ROAS',
      colAct: 'İşlem',
      srcLive: 'Canlı Meta',
      srcManual: 'Manuel',
      delBtn: 'Sil',
      taxEyebrow: 'Accountant & Akıllı Vergi Planlayıcı',
      taxTitle: 'Vergi birikim kasası, muafiyet eşiği ve ödeme tarihleri.',
      taxSub: 'Tahmini vergi matrahınızı, vergiye tabi olacağınız eşiği, yaklaşan ödeme tarihlerini ve ayırmanız gereken nakit rezervi tek ekranda takip edin.',
      vaultTitle: 'Vergi Birikim Kasası',
      vaultSaved: 'Kasada Ayrılan',
      vaultTarget: 'Tahmini Vergi',
      vaultGap: 'Kalan İhtiyaç',
      vaultDeltaPh: 'Tutar ekle (Örn. 2500)',
      vaultAddBtn: '+ Kasaya Ayır',
      vaultMatchBtn: 'Hedefe Tamamla',
      profTitle: 'Vergi Profili & Gelir Eşiği Hesabı',
      countryLbl: 'Ülke Mevzuatı',
      countries: { TR: 'Türkiye (GİB Rehber)', DE: 'Almanya (Finanzamt)', US: 'ABD (IRS)', UK: 'İngiltere (HMRC)' },
      btypeLbl: 'İşletme Türü',
      btypes: { ecommerce_micro: 'Genç Girişimci / Mikro Muafiyet', sole: 'Şahıs İşletmesi', ltd: 'Limited / A.Ş.' },
      revYtdLbl: 'Yıllık Toplam Gelir',
      expYtdLbl: 'Yıllık Toplam Gider (Reklam Dahil)',
      fillLedgerBtn: 'Panel Defterinden Doldur',
      saveTaxBtn: 'Hesapla & Profili Kaydet',
      threshTitle: 'Vergiye Tabi Eşik & Dilim Özeti',
      netProfitLbl: 'Vergi Öncesi Net Kâr',
      exemptionLbl: 'Muafiyet / İstisna Sınırı',
      remThreshLbl: 'Vergi Eşiği Kalan Alan',
      taxRateLbl: 'Tahmini Efektif Oran',
      datesTitle: 'Yaklaşan Vergi Ödeme & Beyan Tarihleri',
      daysLeftSuffix: 'gün kaldı',
      guideTitle: 'Akıllı Muhasebe & Yönlendirme Notları',
      working: 'İşleniyor…',
      loginReq: 'Bu verileri kaydetmek için oturum açmanız gerekiyor.',
    },
    en: {
      navAds: 'Ads & ROAS',
      navTax: 'Tax & Vault',
      adsEyebrow: 'Performance Marketing & Channel Spend',
      adsTitle: 'Ad spend, CPC, and ROAS in one view.',
      adsSub: 'Connect your Meta Ads account for live CPC & ROAS metrics or log Google, TikTok, and Organic marketing expenses.',
      kpiSpend: 'Total Ad Spend',
      kpiRev: 'Attributed Revenue',
      kpiRoas: 'Blended ROAS',
      kpiCpc: 'Avg CPC / CTR',
      metaTitle: 'Live Meta Ads Connection (CPC, ROAS, CTR)',
      metaSub: 'Enter your Meta Ad Account ID (act_...) and Access Token to pull last 30 days campaign spend, CPC, and ROAS live.',
      metaActLbl: 'Meta Ad Account ID',
      metaTokLbl: 'Meta Graph API Access Token',
      metaSyncBtn: 'Fetch Live Meta Data (CPC & ROAS)',
      manualTitle: 'Add Channel / Ad Expense (Meta, Google, Organic)',
      chLbl: 'Channel',
      channels: { meta: 'Meta Ads', google: 'Google Ads', tiktok: 'TikTok Ads', organic: 'Organic / Content', influencer: 'Influencer', other: 'Other' },
      campNameLbl: 'Campaign / Expense Name',
      campNamePh: 'e.g. Google Search Brand Campaign',
      spendLbl: 'Spend',
      revLbl: 'Attributed Revenue',
      clicksLbl: 'Clicks',
      imprLbl: 'Impressions',
      curLbl: 'Currency',
      syncLedgerCheck: 'Also record this spend as an expense in Revenue & Expenses ledger',
      addAdBtn: 'Save Ad Entry',
      chartSplitTitle: 'Spend Share by Channel',
      chartRoasTitle: 'Channel Spend vs Revenue',
      tblTitle: 'Campaigns & Marketing Spend',
      tblEmpty: 'No ad entries yet. Connect Meta Ads above or add a channel spend manually.',
      colCamp: 'Campaign',
      colCh: 'Channel',
      colSpend: 'Spend',
      colRev: 'Revenue',
      colCpc: 'CPC / CTR',
      colRoas: 'ROAS',
      colAct: 'Action',
      srcLive: 'Meta Live',
      srcManual: 'Manual',
      delBtn: 'Delete',
      taxEyebrow: 'Accountant & Smart Tax Planner',
      taxTitle: 'Tax reserve vault, thresholds, and due dates.',
      taxSub: 'Track estimated taxable profit, remaining exemption headroom, upcoming tax deadlines, and your cash tax reserve.',
      vaultTitle: 'Tax Reserve Vault',
      vaultSaved: 'Saved in Vault',
      vaultTarget: 'Estimated Tax',
      vaultGap: 'Remaining Gap',
      vaultDeltaPh: 'Add amount (e.g. 500)',
      vaultAddBtn: '+ Reserve Cash',
      vaultMatchBtn: 'Fill to Target',
      profTitle: 'Tax Profile & Threshold Calculator',
      countryLbl: 'Jurisdiction',
      countries: { TR: 'Türkiye', DE: 'Germany', US: 'United States', UK: 'United Kingdom' },
      btypeLbl: 'Entity Type',
      btypes: { ecommerce_micro: 'Micro / Startup Exemption', sole: 'Sole Proprietor', ltd: 'LLC / Corporation' },
      revYtdLbl: 'YTD Gross Revenue',
      expYtdLbl: 'YTD Deductible Expenses',
      fillLedgerBtn: 'Fill from Workspace Ledger',
      saveTaxBtn: 'Calculate & Save Profile',
      threshTitle: 'Taxable Threshold & Rate Breakdown',
      netProfitLbl: 'Pre-Tax Net Profit',
      exemptionLbl: 'Exemption Threshold',
      remThreshLbl: 'Tax-Free Headroom Left',
      taxRateLbl: 'Estimated Effective Rate',
      datesTitle: 'Upcoming Tax Filing & Payment Dates',
      daysLeftSuffix: 'days left',
      guideTitle: 'Smart Accountant Guidance',
      working: 'Working…',
      loginReq: 'Please sign in to save these records.',
    },
    de: {
      navAds: 'Werbung & ROAS',
      navTax: 'Steuern & Tresor',
      adsEyebrow: 'Performance-Marketing & Werbekosten',
      adsTitle: 'Werbekosten, CPC und ROAS an einem Ort.',
      adsSub: 'Verbinden Sie Meta Ads für Live-CPC & ROAS oder erfassen Sie Google, TikTok und organische Marketingausgaben.',
      kpiSpend: 'Werbeausgaben',
      kpiRev: 'Umsatz aus Werbung',
      kpiRoas: 'Gesamt-ROAS',
      kpiCpc: 'Ø CPC / CTR',
      metaTitle: 'Live Meta Ads Verbindung (CPC, ROAS, CTR)',
      metaSub: 'Geben Sie Ihre Meta Ad Account ID (act_...) und Access Token ein, um Kampagnendaten der letzten 30 Tage abzurufen.',
      metaActLbl: 'Meta Ad Account ID',
      metaTokLbl: 'Meta Access Token',
      metaSyncBtn: 'Live Meta-Daten abrufen',
      manualTitle: 'Werbeausgabe hinzufügen',
      chLbl: 'Kanal',
      channels: { meta: 'Meta Ads', google: 'Google Ads', tiktok: 'TikTok Ads', organic: 'Organisch / SEO', influencer: 'Influencer', other: 'Sonstiges' },
      campNameLbl: 'Kampagne / Bezeichnung',
      campNamePh: 'z.B. Google Search Brand',
      spendLbl: 'Ausgaben',
      revLbl: 'Umsatz',
      clicksLbl: 'Klicks',
      imprLbl: 'Impressionen',
      curLbl: 'Währung',
      syncLedgerCheck: 'Ausgabe auch im Bereich Einnahmen & Ausgaben buchen',
      addAdBtn: 'Speichern',
      chartSplitTitle: 'Ausgaben nach Kanal',
      chartRoasTitle: 'Kanalausgaben vs. Umsatz',
      tblTitle: 'Kampagnen & Werbekosten',
      tblEmpty: 'Noch keine Werbekosten erfasst.',
      colCamp: 'Kampagne',
      colCh: 'Kanal',
      colSpend: 'Ausgaben',
      colRev: 'Umsatz',
      colCpc: 'CPC / CTR',
      colRoas: 'ROAS',
      colAct: 'Aktion',
      srcLive: 'Meta Live',
      srcManual: 'Manuell',
      delBtn: 'Löschen',
      taxEyebrow: 'Steuerplaner & Rücklagen-Tresor',
      taxTitle: 'Steuerrücklage, Freibetrag & Fristen.',
      taxSub: 'Behalten Sie steuerpflichtigen Gewinn, Freibetrag, kommende Fristen und Ihre gebildete Rücklage im Blick.',
      vaultTitle: 'Steuer-Rücklagen-Tresor',
      vaultSaved: 'Angespart',
      vaultTarget: 'Geschätzte Steuer',
      vaultGap: 'Restbedarf',
      vaultDeltaPh: 'Betrag (z.B. 500)',
      vaultAddBtn: '+ Zurücklegen',
      vaultMatchBtn: 'Ziel auffüllen',
      profTitle: 'Steuerprofil & Freibetrag',
      countryLbl: 'Steuerland',
      countries: { TR: 'Türkei', DE: 'Deutschland', US: 'USA', UK: 'Großbritannien' },
      btypeLbl: 'Rechtsform',
      btypes: { ecommerce_micro: 'Kleinunternehmer / Mikro', sole: 'Einzelunternehmen', ltd: 'GmbH / Kapitalgesellschaft' },
      revYtdLbl: 'Jahresumsatz (YTD)',
      expYtdLbl: 'Abzugsfähige Kosten (YTD)',
      fillLedgerBtn: 'Aus Buchungen übernehmen',
      saveTaxBtn: 'Berechnen & Speichern',
      threshTitle: 'Freibetrag & Steuersatz',
      netProfitLbl: 'Gewinn vor Steuern',
      exemptionLbl: 'Freibetrag / Grenze',
      remThreshLbl: 'Verbleibender Freibetrag',
      taxRateLbl: 'Geschätzter Steuersatz',
      datesTitle: 'Nächste Steuertermine',
      daysLeftSuffix: 'Tage übrig',
      guideTitle: 'Steuer- & Buchhaltungshinweise',
      working: 'Wird verarbeitet…',
      loginReq: 'Bitte melden Sie sich an.',
    },
  };

  function w() {
    return WORDS[localStorage.getItem('ops-language') || 'tr'] || WORDS.tr;
  }
  function tr3(tr, en, de) {
    return ({ tr, en, de })[localStorage.getItem('ops-language') || 'tr'] || tr;
  }
  function getToken() {
    return sessionStorage.getItem('ops_account_session') || localStorage.getItem('ops_token') || '';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  async function apiCall(path, body, method) {
    const tok = getToken();
    if (!tok) throw new Error(w().loginReq);
    const r = await fetch(`${API_BASE}${path}`, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers: { Authorization: `Bearer ${tok}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.detail || w().loginReq);
    return d;
  }

  function curSymbol(cur) {
    const c = String(cur || 'USD').toUpperCase();
    return c === 'TRY' ? '₺' : c === 'EUR' ? '€' : c === 'GBP' ? '£' : '$';
  }
  function acctStatusLabel(status) {
    const n = Number(status || 0);
    return n === 1 ? tr3('Aktif', 'Active', 'Aktiv') : n === 2 ? tr3('Pasif', 'Paused', 'Pausiert') : n === 101 ? tr3('Kapalı', 'Closed', 'Geschlossen') : tr3('Bilinmiyor', 'Unknown', 'Unbekannt');
  }

  const st = {
    ads: { campaigns: [], channels: [], summary: { total_spend: 0, total_revenue: 0, roas: 0, cpc: 0, ctr: 0 } },
    metaOAuth: { configured: false, connected: false, ad_account_id: '', ad_account_name: '', available_accounts: [], last_synced_at: null },
    adChannels: { meta: {}, google: {}, tiktok: {} },
    adsTab: 'meta',
    metaPreset: 'last_30d',
    adsMsg: null,
    tax: null,
    taxMsg: null,
    team: { members: [], can_invite: false, plan: 'free', max_members: 0 },
    teamMsg: null,
    lastInviteLink: '',
  };

  function injectCss() {
    if (document.getElementById('ops-adstax-css')) return;
    const s = document.createElement('style');
    s.id = 'ops-adstax-css';
    s.textContent = `
      .ops-at-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
      .ops-at-kpi{background:#fff;border:1px solid #e4ddd2;border-radius:14px;padding:16px 18px}
      .ops-at-kpi span{display:block;font-size:11.5px;font-weight:700;color:#786f60;text-transform:uppercase;letter-spacing:.05em}
      .ops-at-kpi strong{display:block;font-size:24px;margin-top:6px;color:#171510}
      .ops-at-badge{display:inline-block;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700}
      .ops-at-badge.live{background:#edf7ed;color:#1b5e20}
      .ops-at-badge.manual{background:#fbf6e9;color:#6e5018}
      .ops-meta-guide-dialog{border:1px solid #e4ddd2;border-radius:18px;padding:0;max-width:640px;width:calc(100% - 28px);background:#fff;color:#171510;box-shadow:0 24px 60px rgba(23,21,16,.24)}
      .ops-meta-guide-dialog::backdrop{background:rgba(23,21,16,.55);backdrop-filter:blur(3px)}
      .ops-meta-guide-head{display:flex;justify-content:space-between;align-items:center;padding:18px 22px;border-bottom:1px solid #eee7da;background:#fbf9f4}
      .ops-meta-guide-body{padding:20px 22px;display:grid;gap:12px;max-height:74vh;overflow-y:auto}
      .ops-meta-step{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid #ede7db;border-radius:12px;background:#fcfbf8}
      .ops-meta-step-num{flex:0 0 26px;height:26px;border-radius:50%;background:#171510;color:#e8b84b;display:grid;place-items:center;font-size:12px;font-weight:800}
      .ops-meta-step h4{margin:0 0 4px;font-size:13.5px;color:#171510}
      .ops-meta-step p{margin:0;font-size:12.5px;line-height:1.55;color:#5a5245}
      @media(max-width:950px){.ops-at-kpis{grid-template-columns:repeat(2,1fr)}}
      @media(max-width:560px){.ops-at-kpis{grid-template-columns:1fr}}
    `;
    document.head.appendChild(s);
  }

  function ensureNavAndSections() {
    const nav = document.querySelector('aside .nav') || document.querySelector('.nav');
    const content = document.querySelector('main .content') || document.querySelector('.content') || document.querySelector('main');
    if (!nav || !content) return;
    const l = w();
    const bind = (id, icon, lbl) => {
      let btn = nav.querySelector(`[data-page="${id}"]`);
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.page = id;
        const connBtn = nav.querySelector('[data-page="connections"]');
        if (connBtn && connBtn.nextSibling) nav.insertBefore(btn, connBtn.nextSibling);
        else nav.appendChild(btn);
      }
      btn.innerHTML = `<i>${icon}</i><span>${esc(lbl)}</span>`;
      btn.onclick = () => {
        if (typeof window.go === 'function') window.go(id);
        else {
          document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
          document.querySelectorAll('[data-page]').forEach((b) => b.classList.remove('active'));
          document.getElementById(id)?.classList.add('active');
          btn.classList.add('active');
        }
        if (id === 'ads') refreshAds();
        if (id === 'tax') refreshTax();
      };
    };
    const svgAds = '<svg viewBox="0 0 24 24"><path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16 8.8a5 5 0 0 1 0 6.4"/><path d="M19 6a9 9 0 0 1 0 12"/></svg>';
    const svgTax = '<svg viewBox="0 0 24 24"><path d="M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2-3 2z"/><path d="M8 10h8"/><path d="M8 14h5"/></svg>';
    bind('ads', svgAds, l.navAds);
    bind('tax', svgTax, l.navTax);

    ['ads', 'tax'].forEach((id) => {
      if (!document.getElementById(id)) {
        const sec = document.createElement('section');
        sec.id = id;
        sec.className = 'section';
        content.appendChild(sec);
      }
    });
  }

  window.opsGetAdsSnapshot = () => st.ads;

  async function refreshAds() {
    if (!getToken()) return renderAds();
    await Promise.all([
      apiCall('/ads/overview').then((d) => { st.ads = d; }).catch(() => {}),
      apiCall('/ads/meta/oauth-status').then((d) => { st.metaOAuth = d; }).catch(() => {}),
      apiCall('/ads/channels/status').then((d) => { st.adChannels = d; }).catch(() => {}),
    ]);
    renderAds();
    document.dispatchEvent(new CustomEvent('ops-report-data-changed'));
  }

  function renderAds() {
    const sec = document.getElementById('ads');
    if (!sec) return;
    const l = w();
    const sm = st.ads.summary || {};
    const chs = Array.isArray(st.ads.channels) ? st.ads.channels : [];
    const camps = Array.isArray(st.ads.campaigns) ? st.ads.campaigns : [];
    const sortedAccts = [...(st.metaOAuth.available_accounts || [])].sort((a, b) => (Number(b.status) === 1 ? 1 : 0) - (Number(a.status) === 1 ? 1 : 0));
    const selectedAcct = sortedAccts.find((a) => a.id === st.metaOAuth.ad_account_id) || sortedAccts[0];
    const displayCur = (camps[0]?.currency || selectedAcct?.currency || 'USD').toUpperCase();
    const curSym = curSymbol(displayCur);
    const maxCh = Math.max(1, ...chs.map((c) => Math.max(Number(c.spend || 0), Number(c.revenue || 0))));
    const colors = { meta: '#171510', google: '#2563eb', tiktok: '#c9963a', organic: '#2f6b3e', influencer: '#7c3aed', other: '#6b7280' };

    const totalSpend = Math.max(1, Number(sm.total_spend || 0));
    let offset = 0;
    const circ = 2 * Math.PI * 40;
    const arcs = chs.filter((c) => c.spend > 0).map((c) => {
      const len = (c.spend / totalSpend) * circ;
      const arc = `<circle cx="52" cy="52" r="40" fill="none" stroke="${colors[c.channel] || '#999'}" stroke-width="14" stroke-dasharray="${len.toFixed(1)} ${(circ - len).toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 52 52)"/>`;
      offset += len;
      return arc;
    }).join('');

    sec.innerHTML = `
      <div class="ops-cb-wrap">
        <div class="ops-cb-hero">
          <div>
            <div class="ops-cb-eyebrow">${esc(l.adsEyebrow)}</div>
            <h2>${esc(l.adsTitle)}</h2>
            <p>${esc(l.adsSub)}</p>
          </div>
          <div class="ops-cb-pill">
            <span>${esc(l.kpiRoas)}</span>
            <strong>${Number(sm.roas || 0).toFixed(2)}×</strong>
          </div>
        </div>

        ${st.adsMsg ? `<div class="ops-cb-msg ${st.adsMsg.ok ? 'ok' : 'err'}" style="margin-top:0">${esc(st.adsMsg.text)}</div>` : ''}

        <div class="ops-at-kpis">
          <div class="ops-at-kpi"><span>${esc(l.kpiSpend)}</span><strong>${curSym}${Number(sm.total_spend || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}</strong></div>
          <div class="ops-at-kpi"><span>${esc(l.kpiRev)}</span><strong>${curSym}${Number(sm.total_revenue || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}</strong></div>
          <div class="ops-at-kpi"><span>${esc(l.kpiRoas)}</span><strong>${Number(sm.roas || 0).toFixed(2)}×</strong></div>
          <div class="ops-at-kpi"><span>${esc(l.kpiCpc)}</span><strong>${curSym}${Number(sm.cpc || 0).toFixed(2)} · %${Number(sm.ctr || 0).toFixed(2)}</strong></div>
        </div>

        <div class="ops-cb-grid2">
          <div class="ops-cb-card">
            <h3>${esc(l.chartSplitTitle)}</h3>
            <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-top:12px">
              <svg viewBox="0 0 104 104" style="width:104px;height:104px;flex:0 0 104px" aria-hidden="true">
                <circle cx="52" cy="52" r="40" fill="none" stroke="#efe9dd" stroke-width="14"/>
                ${arcs}
                <text x="52" y="56" text-anchor="middle" font-size="13" font-weight="800" fill="#171510">${Number(sm.roas || 0).toFixed(1)}×</text>
              </svg>
              <div style="display:grid;gap:6px;flex:1;font-size:12.5px">
                ${chs.map((c) => `
                  <div style="display:flex;justify-content:space-between;gap:8px">
                    <span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${colors[c.channel]};margin-right:6px"></i>${esc(l.channels[c.channel] || c.channel)}</span>
                    <b>${curSym}${Number(c.spend || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}</b>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="ops-cb-card">
            <h3>${esc(l.chartRoasTitle)}</h3>
            <div style="display:grid;gap:8px;margin-top:12px">
              ${chs.map((c) => {
                const spW = Math.round((Number(c.spend || 0) / maxCh) * 100);
                const rvW = Math.round((Number(c.revenue || 0) / maxCh) * 100);
                return `
                  <div style="display:grid;gap:3px">
                    <div style="display:flex;justify-content:space-between;font-size:12px">
                      <b>${esc(l.channels[c.channel] || c.channel)}</b>
                      <span>ROAS ${Number(c.roas || 0).toFixed(2)}× · CPC ${curSym}${Number(c.cpc || 0).toFixed(2)}</span>
                    </div>
                    <div style="display:grid;gap:2px">
                      <div style="height:6px;background:#efe9dd;border-radius:99px"><div style="height:100%;width:${spW}%;background:${colors[c.channel]};border-radius:99px"></div></div>
                      <div style="height:6px;background:#edf7ed;border-radius:99px"><div style="height:100%;width:${rvW}%;background:#2f6b3e;border-radius:99px"></div></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <div class="ops-cb-card">
          <div class="ops-cb-subtabs" style="margin-bottom:14px">
            <button type="button" class="ops-cb-subtab${st.adsTab === 'meta' ? ' active' : ''}" data-ads-tab="meta">Meta Ads ${st.metaOAuth.connected ? '✓' : ''}</button>
            <button type="button" class="ops-cb-subtab${st.adsTab === 'google' ? ' active' : ''}" data-ads-tab="google">Google Ads ${st.adChannels.google?.connected ? '✓' : ''}</button>
            <button type="button" class="ops-cb-subtab${st.adsTab === 'tiktok' ? ' active' : ''}" data-ads-tab="tiktok">TikTok Ads ${st.adChannels.tiktok?.connected ? '✓' : ''}</button>
            <button type="button" class="ops-cb-subtab${st.adsTab === 'manual' ? ' active' : ''}" data-ads-tab="manual">${esc(tr3('+ Manuel Gider', '+ Manual Expense', '+ Manuelle Ausgabe'))}</button>
          </div>

          ${st.adsTab === 'google' ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <h3>${esc(tr3('Google Ads Bağlantısı', 'Google Ads Connection', 'Google Ads-Verbindung'))}</h3>
              <span class="ops-at-badge ${st.adChannels.google?.connected ? 'live' : 'manual'}">${st.adChannels.google?.connected ? esc(tr3('✓ Google Ads Bağlı', '✓ Google Ads Connected', '✓ Google Ads verbunden')) : (st.adChannels.google?.oauth_configured ? esc(tr3('OAuth Hazır', 'OAuth Ready', 'OAuth bereit')) : 'Token / Customer ID')}</span>
            </div>
            <p class="ops-cb-muted" style="margin-top:6px">${esc(tr3('Google Ads kampanya harcama, tıklama ve dönüşüm değerini canlı çekin.', 'Sync live Google Ads campaign spend, clicks, and conversion value.', 'Rufen Sie Google Ads-Ausgaben, Klicks und Conversions live ab.'))}</p>
            ${st.adChannels.google?.connected ? `
              <div class="ops-cb-msg ok" style="margin:0 0 10px">${esc(tr3('Bağlı:', 'Connected:', 'Verbunden:'))} <strong>${esc(st.adChannels.google.account_name || st.adChannels.google.account_id)}</strong></div>
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-gads-disc" style="color:#8c2d2d;border-color:#e8c4bf">${esc(tr3('Google Bağlantısını Kes', 'Disconnect Google Ads', 'Google Ads trennen'))}</button>
            ` : `
              ${st.adChannels.google?.oauth_configured ? `<div style="margin-bottom:10px"><button type="button" class="ops-cb-btn" id="ops-gads-oauth">${esc(tr3('Google Ads ile Bağlan →', 'Connect with Google Ads →', 'Mit Google Ads verbinden →'))}</button></div>` : ''}
              <div class="ops-cb-grid2" style="gap:8px">
                <div class="ops-cb-field"><label>Customer ID</label><input id="ops-gads-cid" type="text" placeholder="123-456-7890"></div>
                <div class="ops-cb-field"><label>${esc(tr3('Para Birimi', 'Currency', 'Währung'))}</label><select id="ops-gads-cur"><option value="USD">USD</option><option value="TRY">TRY</option><option value="EUR">EUR</option></select></div>
              </div>
              <div class="ops-cb-field"><label>OAuth Access Token</label><input id="ops-gads-tok" type="password" placeholder="ya29..."></div>
              <div class="ops-cb-field"><label>${esc(tr3('Developer Token (Opsiyonel / Env yoksa)', 'Developer Token (Optional)', 'Developer-Token (Optional)'))}</label><input id="ops-gads-dev" type="password" placeholder="Developer Token"></div>
              <button type="button" class="ops-cb-btn" id="ops-gads-connect">${esc(tr3('Google Ads Verilerini Çek', 'Fetch Google Ads Data', 'Google Ads-Daten abrufen'))}</button>
            `}
          ` : st.adsTab === 'tiktok' ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <h3>${esc(tr3('TikTok Ads Bağlantısı', 'TikTok Ads Connection', 'TikTok Ads-Verbindung'))}</h3>
              <span class="ops-at-badge ${st.adChannels.tiktok?.connected ? 'live' : 'manual'}">${st.adChannels.tiktok?.connected ? esc(tr3('✓ TikTok Ads Bağlı', '✓ TikTok Ads Connected', '✓ TikTok Ads verbunden')) : (st.adChannels.tiktok?.oauth_configured ? esc(tr3('OAuth Hazır', 'OAuth Ready', 'OAuth bereit')) : 'Token / Advertiser ID')}</span>
            </div>
            <p class="ops-cb-muted" style="margin-top:6px">${esc(tr3('TikTok Marketing API üzerinden kampanya harcaması, CPC ve ROAS metriklerini çekin.', 'Sync campaign spend, CPC, and ROAS metrics via TikTok Marketing API.', 'Rufen Sie Ausgaben, CPC und ROAS über die TikTok Marketing API ab.'))}</p>
            ${st.adChannels.tiktok?.connected ? `
              <div class="ops-cb-msg ok" style="margin:0 0 10px">${esc(tr3('Bağlı:', 'Connected:', 'Verbunden:'))} <strong>${esc(st.adChannels.tiktok.account_name || st.adChannels.tiktok.account_id)}</strong></div>
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-tt-disc" style="color:#8c2d2d;border-color:#e8c4bf">${esc(tr3('TikTok Bağlantısını Kes', 'Disconnect TikTok Ads', 'TikTok Ads trennen'))}</button>
            ` : `
              ${st.adChannels.tiktok?.oauth_configured ? `<div style="margin-bottom:10px"><button type="button" class="ops-cb-btn" id="ops-tt-oauth">${esc(tr3('TikTok Ads ile Bağlan →', 'Connect with TikTok Ads →', 'Mit TikTok Ads verbinden →'))}</button></div>` : ''}
              <div class="ops-cb-grid2" style="gap:8px">
                <div class="ops-cb-field"><label>Advertiser ID</label><input id="ops-tt-adv" type="text" placeholder="7123456789"></div>
                <div class="ops-cb-field"><label>${esc(tr3('Para Birimi', 'Currency', 'Währung'))}</label><select id="ops-tt-cur"><option value="USD">USD</option><option value="TRY">TRY</option><option value="EUR">EUR</option></select></div>
              </div>
              <div class="ops-cb-field"><label>TikTok Marketing Access Token</label><input id="ops-tt-tok" type="password" placeholder="Access Token"></div>
              <button type="button" class="ops-cb-btn" id="ops-tt-connect">${esc(tr3('TikTok Ads Verilerini Çek', 'Fetch TikTok Ads Data', 'TikTok Ads-Daten abrufen'))}</button>
            `}
          ` : st.adsTab === 'manual' ? `
            <h3>${esc(l.manualTitle)}</h3>
            <div class="ops-cb-grid2" style="margin-top:10px">
              <div class="ops-cb-field">
                <label for="ops-ad-ch">${esc(l.chLbl)}</label>
                <select id="ops-ad-ch">${Object.entries(l.channels).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}</select>
              </div>
              <div class="ops-cb-field">
                <label for="ops-ad-cur">${esc(l.curLbl)}</label>
                <select id="ops-ad-cur"><option value="USD">USD</option><option value="TRY">TRY</option><option value="EUR">EUR</option></select>
              </div>
            </div>
            <div class="ops-cb-field">
              <label for="ops-ad-name">${esc(l.campNameLbl)}</label>
              <input id="ops-ad-name" type="text" placeholder="${esc(l.campNamePh)}">
            </div>
            <div class="ops-cb-grid2">
              <div class="ops-cb-field"><label for="ops-ad-spend">${esc(l.spendLbl)}</label><input id="ops-ad-spend" type="number" min="0" step="0.01" value="150"></div>
              <div class="ops-cb-field"><label for="ops-ad-rev">${esc(l.revLbl)}</label><input id="ops-ad-rev" type="number" min="0" step="0.01" value="480"></div>
              <div class="ops-cb-field"><label for="ops-ad-clicks">${esc(l.clicksLbl)}</label><input id="ops-ad-clicks" type="number" min="0" step="1" value="320"></div>
              <div class="ops-cb-field"><label for="ops-ad-impr">${esc(l.imprLbl)}</label><input id="ops-ad-impr" type="number" min="0" step="1" value="14000"></div>
            </div>
            <label class="ops-cb-toggle" style="margin-bottom:12px">
              <span style="font-size:12.5px">${esc(l.syncLedgerCheck)}</span>
              <input type="checkbox" id="ops-ad-sync-ledger" checked>
            </label>
            <button type="button" class="ops-cb-btn" id="ops-ad-save">${esc(l.addAdBtn)}</button>
          ` : `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <h3>${esc(l.metaTitle)}</h3>
              <span class="ops-at-badge ${st.metaOAuth.connected ? 'live' : 'manual'}">${st.metaOAuth.connected ? esc(tr3('✓ Meta Bağlı', '✓ Meta Connected', '✓ Meta verbunden')) : 'System User Token'}</span>
            </div>
            <p class="ops-cb-muted" style="margin-top:6px">${esc(tr3('Meta Business Manager üzerinden kendi Reklam Hesabı ID (act_...) ve System User Access Token bilginizi bir kez kaydederek tüm kampanya CPC, CTR ve ROAS verilerinizi canlı çekin.', 'Save your Meta Ad Account ID (act_...) and System User Access Token once to sync live campaign CPC, CTR, and ROAS.', 'Speichern Sie Ihre Meta-Werbekonto-ID (act_...) und System User Token einmalig für Live-CPC, CTR und ROAS.'))}</p>
            ${st.metaOAuth.connected ? `
              <div class="ops-cb-msg ok" style="margin:0 0 12px">
                ${esc(tr3('Bağlı Hesap:', 'Connected Account:', 'Verbundenes Konto:'))} <strong>${esc(selectedAcct?.name || st.metaOAuth.ad_account_name || st.metaOAuth.ad_account_id)}</strong>
                ${selectedAcct ? ` · <span>${esc(acctStatusLabel(selectedAcct.status))} · ${esc(selectedAcct.currency || 'USD')}</span>` : ''}
              </div>
              <div class="ops-cb-grid2" style="gap:10px">
                ${sortedAccts.length ? `
                  <div class="ops-cb-field">
                    <label for="ops-meta-oauth-acct">${esc(tr3('Reklam Hesabı Seçin', 'Select Ad Account', 'Werbekonto wählen'))}</label>
                    <select id="ops-meta-oauth-acct">
                      ${sortedAccts.map((a) => `<option value="${esc(a.id)}"${a.id === st.metaOAuth.ad_account_id ? ' selected' : ''}>${esc(a.name)} [${acctStatusLabel(a.status)}] · ${esc(a.currency || 'USD')} (${esc(a.id)})</option>`).join('')}
                    </select>
                  </div>
                ` : ''}
                <div class="ops-cb-field">
                  <label for="ops-meta-preset">${esc(tr3('Tarih Aralığı', 'Date Range', 'Zeitraum'))}</label>
                  <select id="ops-meta-preset">
                    <option value="last_30d"${st.metaPreset === 'last_30d' ? ' selected' : ''}>${esc(tr3('Son 30 Gün (Otomatik Tüm Zamanlar Yedeği)', 'Last 30 Days (Auto All-Time Fallback)', 'Letzte 30 Tage'))}</option>
                    <option value="last_90d"${st.metaPreset === 'last_90d' ? ' selected' : ''}>${esc(tr3('Son 90 Gün', 'Last 90 Days', 'Letzte 90 Tage'))}</option>
                    <option value="maximum"${st.metaPreset === 'maximum' ? ' selected' : ''}>${esc(tr3('Tüm Zamanlar (Maximum)', 'All Time (Maximum)', 'Gesamter Zeitraum'))}</option>
                  </select>
                </div>
              </div>
              <div class="ops-cb-actions">
                <button type="button" class="ops-cb-btn" id="ops-meta-oauth-sync">↻ ${esc(tr3('Meta Verilerini Şimdi Çek', 'Sync Meta Ads Now', 'Meta-Daten jetzt abrufen'))}</button>
                <button type="button" class="ops-cb-btn-ghost" id="ops-meta-oauth-disc" style="color:#8c2d2d;border-color:#e8c4bf">${esc(tr3('Bağlantıyı Kes', 'Disconnect', 'Verbindung trennen'))}</button>
              </div>
              <details style="margin-top:14px;border-top:1px dashed #e2dac9;padding-top:10px">
                <summary style="font-size:12.5px;font-weight:700;cursor:pointer;color:#62594b">${esc(tr3('Farklı Hesap ID / Token ile Güncelle', 'Update Account ID / Token', 'Konto-ID / Token aktualisieren'))}</summary>
                <div style="margin-top:10px">
                  <div class="ops-cb-field">
                    <label for="ops-meta-act">${esc(l.metaActLbl)}</label>
                    <input id="ops-meta-act" type="text" placeholder="act_1234567890" value="${esc(st.metaOAuth.ad_account_id || '')}">
                  </div>
                  <div class="ops-cb-field">
                    <label for="ops-meta-tok">${esc(l.metaTokLbl)}</label>
                    <input id="ops-meta-tok" type="password" placeholder="EAAB...">
                  </div>
                  <div class="ops-cb-actions">
                    <button type="button" class="ops-cb-btn-ghost" id="ops-meta-sync">${esc(l.metaSyncBtn)}</button>
                    <button type="button" class="ops-cb-btn-ghost" data-open-meta-guide>${esc(tr3('Token Rehberi', 'Token Guide', 'Token-Anleitung'))}</button>
                  </div>
                </div>
              </details>
            ` : `
              <div class="ops-cb-grid2" style="gap:10px;margin-top:10px">
                <div class="ops-cb-field">
                  <label for="ops-meta-act">${esc(l.metaActLbl)}</label>
                  <input id="ops-meta-act" type="text" placeholder="act_1234567890">
                </div>
                <div class="ops-cb-field">
                  <label for="ops-meta-preset-conn">${esc(tr3('Tarih Aralığı', 'Date Range', 'Zeitraum'))}</label>
                  <select id="ops-meta-preset-conn">
                    <option value="last_30d"${st.metaPreset === 'last_30d' ? ' selected' : ''}>${esc(tr3('Son 30 Gün (Otomatik Tüm Zamanlar Yedeği)', 'Last 30 Days (Auto All-Time Fallback)', 'Letzte 30 Tage'))}</option>
                    <option value="last_90d"${st.metaPreset === 'last_90d' ? ' selected' : ''}>${esc(tr3('Son 90 Gün', 'Last 90 Days', 'Letzte 90 Tage'))}</option>
                    <option value="maximum"${st.metaPreset === 'maximum' ? ' selected' : ''}>${esc(tr3('Tüm Zamanlar (Maximum)', 'All Time (Maximum)', 'Gesamter Zeitraum'))}</option>
                  </select>
                </div>
              </div>
              <div class="ops-cb-field">
                <label for="ops-meta-tok">${esc(l.metaTokLbl)} (System User Token)</label>
                <input id="ops-meta-tok" type="password" placeholder="EAAB...">
              </div>
              <div class="ops-cb-actions">
                <button type="button" class="ops-cb-btn" id="ops-meta-sync">${esc(l.metaSyncBtn)}</button>
                <button type="button" class="ops-cb-btn-ghost" data-open-meta-guide>${esc(tr3('Adım Adım Token Rehberi', 'Step-by-Step Token Guide', 'Schritt-für-Schritt-Anleitung'))}</button>
              </div>
              <p class="ops-cb-muted" style="margin:10px 0 0;font-size:12px">${esc(tr3('İşletme doğrulaması gerekmez · Token bir kez girilir, sonraki güncellemeler tek tıkla çalışır.', 'No Business Verification required · Enter token once; subsequent refreshes take one click.', 'Keine Unternehmensverifizierung nötig · Token einmalig eingeben.'))}</p>
              ${st.metaOAuth.configured ? `<details style="margin-top:12px;border-top:1px dashed #e2dac9;padding-top:10px"><summary style="font-size:12px;font-weight:700;cursor:pointer;color:#786f60">${esc(tr3('Alternatif (Yalnızca Yetkili Test Hesapları)', 'Alternative (Authorized Test Accounts)', 'Alternativ (Autorisierte Testkonten)'))}</summary><div style="margin-top:8px"><button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-meta-oauth-btn">${esc(tr3('Meta OAuth ile Bağlan', 'Connect via Meta OAuth', 'Mit Meta OAuth verbinden'))}</button></div></details>` : ''}
            `}
          `}
        </div>

        <dialog id="ops-meta-guide-dialog" class="ops-meta-guide-dialog">
          <div class="ops-meta-guide-head">
            <div>
              <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a702a">OPS Intelligence · Meta Ads Rehberi</div>
              <h3 style="margin:2px 0 0;font-size:17px">1–2 Dakikada Meta Token &amp; Hesap ID Nasıl Alınır?</h3>
            </div>
            <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-meta-close-guide">Kapat</button>
          </div>
          <div class="ops-meta-guide-body">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="ops-cb-btn ops-cb-btn-sm" href="https://business.facebook.com/settings/system-users" target="_blank" rel="noopener">1. Sistem Kullanıcılarını Aç ↗</a>
              <a class="ops-cb-btn-ghost ops-cb-btn-sm" href="https://adsmanager.facebook.com/adsmanager/manage/campaigns" target="_blank" rel="noopener">2. Reklam Yöneticisi (Hesap ID) ↗</a>
            </div>
            <div class="ops-meta-step">
              <div class="ops-meta-step-num">1</div>
              <div>
                <h4>Sistem Kullanıcısı Oluşturun</h4>
                <p>Meta Business Ayarları → <strong>Kullanıcılar → Sistem Kullanıcıları</strong> bölümüne girin, <strong>Ekle</strong> deyin (Ad: <code>OPS</code>, Rol: <strong>Yönetici</strong> veya <strong>Çalışan</strong>).</p>
              </div>
            </div>
            <div class="ops-meta-step">
              <div class="ops-meta-step-num">2</div>
              <div>
                <h4>Reklam Hesabınızı Atayın</h4>
                <p>Oluşturduğunuz kullanıcının sayfasında <strong>Varlık Ata → Reklam Hesapları</strong> sekmesinden reklam hesabınızı seçip <strong>Performansı Görüntüle</strong> (veya Tam Kontrol) yetkisini açıp kaydedin.</p>
              </div>
            </div>
            <div class="ops-meta-step">
              <div class="ops-meta-step-num">3</div>
              <div>
                <h4>Süresiz Token Üretin</h4>
                <p><strong>Token Oluştur</strong> butonuna basın → listeden herhangi bir uygulamanızı seçin → Geçerlilik olarak <strong>Asla (Never)</strong> seçin → İzinlerden sadece <strong><code>ads_read</code></strong> kutusunu işaretleyip token'ı kopyalayın.<br><span style="color:#8a7d69">(Eğer uygulama görünmüyorsa Business Ayarları → Uygulamalar'dan basit bir uygulama bağlayın veya hızlı test için <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener" style="color:#9a702a;font-weight:700">Graph API Explorer ↗</a> üzerinden <code>ads_read</code> token alabilirsiniz.)</span></p>
              </div>
            </div>
            <div class="ops-meta-step">
              <div class="ops-meta-step-num">4</div>
              <div>
                <h4>Reklam Hesabı ID'nizi (<code>act_...</code>) Kopyalayın</h4>
                <p>Meta Reklam Yöneticisi'ni açtığınızda tarayıcı adres çubuğundaki <code>act=1234567890</code> kısmındaki numarayı alın (başına <code>act_</code> yazsanız da yazmasanız da sistem otomatik tanır) ve OPS'a bir kez kaydedin.</p>
              </div>
            </div>
          </div>
        </dialog>

        <div class="ops-cb-card">
          <h3>${esc(l.tblTitle)}</h3>
          ${camps.length ? `
            <div style="overflow-x:auto;margin-top:10px">
              <table class="table" style="margin-top:0">
                <thead><tr><th>${esc(l.colCamp)}</th><th>${esc(l.colCh)}</th><th>${esc(l.colSpend)}</th><th>${esc(l.colRev)}</th><th>${esc(l.colCpc)}</th><th>${esc(l.colRoas)}</th><th>${esc(l.colAct)}</th></tr></thead>
                <tbody>
                  ${camps.map((c) => `
                    <tr>
                      <td><strong>${esc(c.campaign_name)}</strong><div><span class="ops-at-badge ${c.source === 'meta_live' ? 'live' : 'manual'}">${c.source === 'meta_live' ? esc(l.srcLive) : esc(l.srcManual)}</span></div></td>
                      <td>${esc(l.channels[c.channel] || c.channel)}</td>
                      <td>${Number(c.spend || 0).toFixed(2)} ${esc(c.currency || 'USD')}</td>
                      <td>${Number(c.revenue || 0).toFixed(2)} ${esc(c.currency || 'USD')}</td>
                      <td>${curSymbol(c.currency || displayCur)}${Number(c.cpc || 0).toFixed(2)} · %${Number(c.ctr || 0).toFixed(2)}</td>
                      <td><strong>${Number(c.roas || 0).toFixed(2)}×</strong></td>
                      <td><button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-del-ad="${esc(c.id)}">${esc(l.delBtn)}</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `<p class="ops-cb-muted" style="margin:8px 0 0">${esc(l.tblEmpty)}</p>`}
        </div>
      </div>
    `;

    sec.querySelectorAll('[data-ads-tab]').forEach((tb) => {
      tb.onclick = () => {
        st.adsTab = tb.getAttribute('data-ads-tab') || 'meta';
        renderAds();
      };
    });

    const guideDlg = sec.querySelector('#ops-meta-guide-dialog');
    const closeGuideBtn = sec.querySelector('#ops-meta-close-guide');
    sec.querySelectorAll('[data-open-meta-guide]').forEach((b) => {
      b.onclick = () => { if (guideDlg) guideDlg.showModal(); };
    });
    if (closeGuideBtn && guideDlg) closeGuideBtn.onclick = () => guideDlg.close();
    if (guideDlg) guideDlg.onclick = (e) => { if (e.target === guideDlg) guideDlg.close(); };

    const oauthBtn = sec.querySelector('#ops-meta-oauth-btn');
    if (oauthBtn) {
      oauthBtn.onclick = async () => {
        oauthBtn.disabled = true; oauthBtn.textContent = l.working;
        try {
          const d = await apiCall('/ads/meta/login');
          if (d.auth_url) window.location.assign(d.auth_url);
        } catch (err) {
          st.adsMsg = { text: err.message, ok: false };
          renderAds();
        }
      };
    }

    const oauthSyncBtn = sec.querySelector('#ops-meta-oauth-sync');
    const oauthAcctSel = sec.querySelector('#ops-meta-oauth-acct');
    const oauthPresetSel = sec.querySelector('#ops-meta-preset');
    async function runMetaSync() {
      if (!oauthSyncBtn) return;
      oauthSyncBtn.disabled = true; oauthSyncBtn.textContent = l.working;
      try {
        const chosenId = oauthAcctSel?.value || undefined;
        st.metaPreset = oauthPresetSel?.value || st.metaPreset || 'last_30d';
        const res = await apiCall('/ads/meta/sync', { ad_account_id: chosenId, days: st.metaPreset === 'last_90d' ? 90 : 30, date_preset: st.metaPreset });
        st.ads = res;
        const count = Number(res.synced_campaigns || 0);
        st.adsMsg = count > 0
          ? { text: `Meta Ads canlı senkronizasyonu tamamlandı (${count} kampanya çekildi).`, ok: true }
          : { text: `Bu reklam hesabında seçili dönemde harcama verisi bulunamadı — 'Tüm Zamanlar' seçin veya [Aktif] Aurevia hesabını deneyin.`, ok: false };
        await refreshAds();
      } catch (err) {
        st.adsMsg = { text: err.message, ok: false };
        renderAds();
      }
    }
    if (oauthSyncBtn) oauthSyncBtn.onclick = runMetaSync;
    if (oauthAcctSel) oauthAcctSel.onchange = runMetaSync;
    if (oauthPresetSel) oauthPresetSel.onchange = runMetaSync;

    const oauthDiscBtn = sec.querySelector('#ops-meta-oauth-disc');
    if (oauthDiscBtn) {
      oauthDiscBtn.onclick = async () => {
        oauthDiscBtn.disabled = true;
        try {
          await apiCall('/ads/meta/disconnect', {});
          st.adsMsg = { text: 'Meta Ads OAuth bağlantısı kaldırıldı.', ok: true };
          await refreshAds();
        } catch (err) {
          st.adsMsg = { text: err.message, ok: false };
          renderAds();
        }
      };
    }

    const metaSyncBtn = sec.querySelector('#ops-meta-sync');
    if (metaSyncBtn) metaSyncBtn.onclick = async () => {
      const ad_account_id = sec.querySelector('#ops-meta-act').value.trim();
      const access_token = sec.querySelector('#ops-meta-tok').value.trim();
      const preset = sec.querySelector('#ops-meta-preset-conn')?.value || st.metaPreset || 'last_30d';
      st.metaPreset = preset;
      if (!ad_account_id || access_token.length < 12) {
        st.adsMsg = { text: 'Geçerli bir Meta Ad Account ID ve Access Token girin.', ok: false };
        return renderAds();
      }
      const btn = metaSyncBtn;
      btn.disabled = true; btn.textContent = l.working;
      try {
        const res = await apiCall('/ads/meta/connect', { ad_account_id, access_token, days: preset === 'last_90d' ? 90 : 30, date_preset: preset });
        st.ads = res;
        const cnt = Number(res.synced_campaigns || 0);
        st.adsMsg = cnt > 0
          ? { text: `Meta Ads bağlantısı kaydedildi ve ${cnt} kampanya çekildi!`, ok: true }
          : { text: `Bağlantı kaydedildi ancak bu reklam hesabında seçili dönemde harcama verisi bulunamadı — 'Tüm Zamanlar' seçip tekrar deneyin.`, ok: false };
        await refreshAds();
      } catch (err) {
        st.adsMsg = { text: err.message, ok: false };
        renderAds();
      }
    };

    const adSaveBtn = sec.querySelector('#ops-ad-save');
    if (adSaveBtn) adSaveBtn.onclick = async () => {
      const channel = sec.querySelector('#ops-ad-ch').value;
      const currency = sec.querySelector('#ops-ad-cur').value;
      const campaign_name = sec.querySelector('#ops-ad-name').value.trim();
      const spend = Number(sec.querySelector('#ops-ad-spend').value || 0);
      const revenue = Number(sec.querySelector('#ops-ad-rev').value || 0);
      const clicks = Number(sec.querySelector('#ops-ad-clicks').value || 0);
      const impressions = Number(sec.querySelector('#ops-ad-impr').value || 0);
      const syncLedger = !!sec.querySelector('#ops-ad-sync-ledger').checked;
      if (campaign_name.length < 2) {
        st.adsMsg = { text: 'Lütfen kampanya veya gider adı yazın.', ok: false };
        return renderAds();
      }
      const btn = adSaveBtn;
      btn.disabled = true; btn.textContent = l.working;
      try {
        const res = await apiCall('/ads/entry', { channel, campaign_name, spend, revenue, clicks, impressions, currency });
        if (syncLedger && spend > 0 && typeof window.opsAddLedgerItem === 'function') {
          window.opsAddLedgerItem({
            description: `${l.channels[channel] || channel}: ${campaign_name}`,
            type: 'expense',
            amount: spend,
            currency,
            date: new Date().toLocaleDateString('tr-TR'),
          });
        }
        st.ads = res;
        st.adsMsg = { text: 'Reklam gideri kaydedildi ve metrikler güncellendi.', ok: true };
        renderAds();
      } catch (err) {
        st.adsMsg = { text: err.message, ok: false };
        renderAds();
      }
    };

    const gOauth = sec.querySelector('#ops-gads-oauth');
    if (gOauth) gOauth.onclick = async () => {
      try { const d = await apiCall('/ads/google/login'); if (d.auth_url) window.location.assign(d.auth_url); }
      catch (err) { st.adsMsg = { text: err.message, ok: false }; renderAds(); }
    };
    const gConn = sec.querySelector('#ops-gads-connect');
    if (gConn) gConn.onclick = async () => {
      const customer_id = sec.querySelector('#ops-gads-cid')?.value.trim() || '';
      const access_token = sec.querySelector('#ops-gads-tok')?.value.trim() || '';
      const developer_token = sec.querySelector('#ops-gads-dev')?.value.trim() || '';
      const currency = sec.querySelector('#ops-gads-cur')?.value || 'USD';
      gConn.disabled = true; gConn.textContent = l.working;
      try {
        const res = await apiCall('/ads/google/connect', { customer_id, access_token, developer_token, days: 30, currency });
        st.ads = res;
        st.adsMsg = { text: `Google Ads bağlantısı kaydedildi (${res.synced_campaigns || 0} kampanya).`, ok: true };
        await refreshAds();
      } catch (err) { st.adsMsg = { text: err.message, ok: false }; renderAds(); }
    };
    const gDisc = sec.querySelector('#ops-gads-disc');
    if (gDisc) gDisc.onclick = async () => { await apiCall('/ads/google/disconnect', {}); st.adsMsg = { text: 'Google Ads bağlantısı kaldırıldı.', ok: true }; await refreshAds(); };

    const tOauth = sec.querySelector('#ops-tt-oauth');
    if (tOauth) tOauth.onclick = async () => {
      try { const d = await apiCall('/ads/tiktok/login'); if (d.auth_url) window.location.assign(d.auth_url); }
      catch (err) { st.adsMsg = { text: err.message, ok: false }; renderAds(); }
    };
    const tConn = sec.querySelector('#ops-tt-connect');
    if (tConn) tConn.onclick = async () => {
      const advertiser_id = sec.querySelector('#ops-tt-adv')?.value.trim() || '';
      const access_token = sec.querySelector('#ops-tt-tok')?.value.trim() || '';
      const currency = sec.querySelector('#ops-tt-cur')?.value || 'USD';
      tConn.disabled = true; tConn.textContent = l.working;
      try {
        const res = await apiCall('/ads/tiktok/connect', { advertiser_id, access_token, days: 30, currency });
        st.ads = res;
        st.adsMsg = { text: `TikTok Ads bağlantısı kaydedildi (${res.synced_campaigns || 0} kampanya).`, ok: true };
        await refreshAds();
      } catch (err) { st.adsMsg = { text: err.message, ok: false }; renderAds(); }
    };
    const tDisc = sec.querySelector('#ops-tt-disc');
    if (tDisc) tDisc.onclick = async () => { await apiCall('/ads/tiktok/disconnect', {}); st.adsMsg = { text: 'TikTok Ads bağlantısı kaldırıldı.', ok: true }; await refreshAds(); };

    sec.querySelectorAll('[data-del-ad]').forEach((b) => {
      b.onclick = async () => {
        try {
          await apiCall(`/ads/entry/${b.dataset.delAd}`, undefined, 'DELETE');
          await refreshAds();
        } catch (err) {
          st.adsMsg = { text: err.message, ok: false };
          renderAds();
        }
      };
    });
  }

  async function refreshTax() {
    if (!getToken()) return renderTax();
    await Promise.all([
      apiCall('/tax/overview').then((d) => { st.tax = d; }).catch(() => {}),
      window.opsTeamReadOnly ? Promise.resolve() : apiCall('/team/members').then((d) => { st.team = d; }).catch(() => {}),
    ]);
    renderTax();
  }

  function renderTax() {
    const sec = document.getElementById('tax');
    if (!sec) return;
    const l = w();
    const tx = st.tax || {
      profile: { country: 'TR', business_type: 'sole', revenue_ytd: 248500, expenses_ytd: 142800, reserve_saved: 0, currency: 'TRY' },
      calculations: { net_profit: 105700, exemption_limit: 0, remaining_until_taxable: 0, taxable_profit: 105700, effective_rate_pct: 15, estimated_tax_due: 15855, reserve_gap: 15855, reserve_progress_pct: 0 },
      upcoming_dates: [],
      guidance_notes: [],
      disclaimer: '',
    };
    const p = tx.profile || {};
    const c = tx.calculations || {};
    const dates = Array.isArray(tx.upcoming_dates) ? tx.upcoming_dates : [];
    const notes = Array.isArray(tx.guidance_notes) ? tx.guidance_notes : [];
    const cur = p.currency || 'TRY';
    const pct = Math.max(0, Math.min(100, Number(c.reserve_progress_pct || 0)));
    const ringLen = (pct / 100) * (2 * Math.PI * 36);
    const threshPct = c.exemption_limit > 0
      ? Math.min(100, Math.round((Math.max(0, c.exemption_limit - c.remaining_until_taxable) / c.exemption_limit) * 100))
      : 100;

    sec.innerHTML = `
      <div class="ops-cb-wrap">
        <div class="ops-cb-hero">
          <div>
            <div class="ops-cb-eyebrow">${esc(l.taxEyebrow)}</div>
            <h2>${esc(l.taxTitle)}</h2>
            <p>${esc(l.taxSub)}</p>
          </div>
          <div class="ops-cb-pill">
            <span>${esc(l.vaultSaved)}</span>
            <strong>${Number(p.reserve_saved || 0).toLocaleString('tr-TR')} ${esc(cur)}</strong>
          </div>
        </div>

        ${st.taxMsg ? `<div class="ops-cb-msg ${st.taxMsg.ok ? 'ok' : 'err'}" style="margin-top:0">${esc(st.taxMsg.text)}</div>` : ''}

        <div class="ops-cb-grid2">
          <div class="ops-cb-card">
            <h3>${esc(l.vaultTitle)}</h3>
            <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:12px 0">
              <svg viewBox="0 0 92 92" style="width:92px;height:92px;flex:0 0 92px" aria-hidden="true">
                <circle cx="46" cy="46" r="36" fill="none" stroke="#efe9dd" stroke-width="11"/>
                <circle cx="46" cy="46" r="36" fill="none" stroke="${pct >= 99 ? '#2f6b3e' : '#c9963a'}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${ringLen.toFixed(1)} ${(226.2 - ringLen).toFixed(1)}" transform="rotate(-90 46 46)"/>
                <text x="46" y="50" text-anchor="middle" font-size="14" font-weight="800" fill="#171510">%${Math.round(pct)}</text>
              </svg>
              <div style="display:grid;gap:5px;font-size:13px;flex:1">
                <div><b>${esc(l.vaultSaved)}:</b> ${Number(p.reserve_saved || 0).toLocaleString('tr-TR')} ${esc(cur)}</div>
                <div><b>${esc(l.vaultTarget)}:</b> ${Number(c.estimated_tax_due || 0).toLocaleString('tr-TR')} ${esc(cur)} (%${c.effective_rate_pct})</div>
                <div><b>${esc(l.vaultGap)}:</b> <span style="color:${c.reserve_gap > 0 ? '#a02f2f' : '#1b5e20'};font-weight:700">${Number(c.reserve_gap || 0).toLocaleString('tr-TR')} ${esc(cur)}</span></div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <input id="ops-tax-delta" type="number" min="1" step="10" placeholder="${esc(l.vaultDeltaPh)}" style="flex:1;min-width:150px;padding:9px 11px;border:1px solid #d9d1c2;border-radius:9px">
              <button type="button" class="ops-cb-btn ops-cb-btn-sm" id="ops-tax-add">${esc(l.vaultAddBtn)}</button>
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-tax-fill">${esc(l.vaultMatchBtn)}</button>
            </div>
          </div>

          <div class="ops-cb-card">
            <h3>${esc(l.threshTitle)}</h3>
            <div style="display:grid;gap:8px;margin-top:12px;font-size:13px">
              <div><b>${esc(l.netProfitLbl)}:</b> ${Number(c.net_profit || 0).toLocaleString('tr-TR')} ${esc(cur)}</div>
              <div><b>${esc(l.exemptionLbl)}:</b> ${c.exemption_limit > 0 ? `${Number(c.exemption_limit).toLocaleString('tr-TR')} ${esc(cur)}` : '0 (İlk kârdan itibaren tabi)'}</div>
              <div><b>${esc(l.remThreshLbl)}:</b> <span style="color:#2f6b3e;font-weight:700">${Number(c.remaining_until_taxable || 0).toLocaleString('tr-TR')} ${esc(cur)}</span></div>
              <div><b>${esc(l.taxRateLbl)}:</b> %${c.effective_rate_pct}</div>
            </div>
            ${c.exemption_limit > 0 ? `
              <div style="margin-top:12px">
                <div style="height:10px;background:#efe9dd;border-radius:99px;overflow:hidden"><div style="height:100%;width:${threshPct}%;background:${threshPct >= 100 ? '#a02f2f' : '#c9963a'}"></div></div>
                <small style="color:#787063">Muafiyet kullanımı: %${threshPct}</small>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="ops-cb-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <h3>${esc(l.profTitle)}</h3>
            <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-tax-from-ledger">${esc(l.fillLedgerBtn)}</button>
          </div>
          <div class="ops-cb-grid2" style="margin-top:12px">
            <div class="ops-cb-field">
              <label for="ops-tx-country">${esc(l.countryLbl)}</label>
              <select id="ops-tx-country">${Object.entries(l.countries).map(([k, v]) => `<option value="${esc(k)}"${p.country === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
            </div>
            <div class="ops-cb-field">
              <label for="ops-tx-btype">${esc(l.btypeLbl)}</label>
              <select id="ops-tx-btype">${Object.entries(l.btypes).map(([k, v]) => `<option value="${esc(k)}"${p.business_type === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
            </div>
            <div class="ops-cb-field"><label for="ops-tx-rev">${esc(l.revYtdLbl)}</label><input id="ops-tx-rev" type="number" min="0" step="10" value="${esc(p.revenue_ytd || 0)}"></div>
            <div class="ops-cb-field"><label for="ops-tx-exp">${esc(l.expYtdLbl)}</label><input id="ops-tx-exp" type="number" min="0" step="10" value="${esc(p.expenses_ytd || 0)}"></div>
          </div>
          <button type="button" class="ops-cb-btn" id="ops-tax-save">${esc(l.saveTaxBtn)}</button>
        </div>

        <div class="ops-cb-grid2">
          <div class="ops-cb-card">
            <h3>${esc(l.datesTitle)}</h3>
            <div class="ops-cb-toggle-list" style="margin-top:10px">
              ${dates.map((d) => `
                <div class="ops-vote-row">
                  <div><h4>${esc(d.title)}</h4><p>${esc(d.due_date)} · ${esc(d.kind)}</p></div>
                  <span class="ops-mt-reward">${d.days_left} ${esc(l.daysLeftSuffix)}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="ops-cb-card">
            <h3>${esc(l.guideTitle)}</h3>
            <ul style="margin:10px 0 12px;padding-left:18px;font-size:13px;line-height:1.6;color:#3f392f">
              ${notes.map((n) => `<li>${esc(n)}</li>`).join('')}
            </ul>
            ${tx.disclaimer ? `<div class="ops-cb-msg ok" style="background:#fbf6e9;color:#6d572e;border-color:#e5d3ad;margin:0">${esc(tx.disclaimer)}</div>` : ''}
          </div>
        </div>

        ${window.opsTeamReadOnly ? `
          <div class="ops-cb-msg" style="background:#fef7e2;border:1px solid #e7d6b6;color:#6e5018;margin-top:0">
            👁️ <b>Salt-Okunur Ekip / Muhasebeci Erişimi Aktif:</b> Açık yetkili modülleri inceleyebilirsiniz; değişiklik yapma yetkisi kapalıdır.
          </div>
        ` : (window.opsTeamAccess && window.opsTeamAccess.is_team_member) ? `
          <div class="ops-cb-msg ok" style="margin-top:0">
            🛠️ <b>Çalışan Erişimi Aktif:</b> Yöneticinizin tanımladığı özel modüllerde görüntüleme ve düzenleme yapabilirsiniz.
          </div>
        ` : `
          <div class="ops-cb-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
              <div>
                <h3 style="margin:0">👥 Çalışan, Operasyon &amp; Muhasebeci Özel Yetkilendirme (Scale)</h3>
                <p class="ops-cb-muted" style="margin:4px 0 0">Yalnızca muhasebeciniz değil; operasyon, reklam veya ürün ekibinize özel modül izinleri ve salt-okunur / düzenleme yetkisi tanımlayın.</p>
              </div>
              <span class="ops-at-badge ${st.team?.can_invite ? 'live' : 'manual'}">${st.team?.can_invite ? `Scale Aktif (${(st.team.members || []).length}/10 Üye)` : 'Scale Paketi'}</span>
            </div>
            ${st.teamMsg ? `<div class="ops-cb-msg ${st.teamMsg.ok ? 'ok' : 'err'}" style="margin-top:10px">${esc(st.teamMsg.text)}</div>` : ''}
            ${st.lastInviteLink ? `
              <div style="margin-top:10px;padding:10px 12px;border:1px dashed #c9963a;border-radius:10px;background:#fcfbf6;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <input id="ops-team-link-inp" type="text" readonly value="${esc(st.lastInviteLink)}" style="flex:1;min-width:220px;border:0;background:transparent;font-size:12px;color:#3f392f">
                <button type="button" class="ops-cb-btn ops-cb-btn-sm" id="ops-team-copy-link">Linki Kopyala</button>
              </div>
            ` : ''}
            ${st.team?.can_invite ? `
              <div class="ops-cb-grid2" style="margin-top:12px">
                <div class="ops-cb-field" style="margin:0"><label>${esc(tr3('Çalışan / Muhasebeci E-posta', 'Staff / Accountant Email', 'Mitarbeiter-/Steuerberater-E-Mail'))}</label><input id="ops-team-email" type="email" placeholder="team@store.com"></div>
                <div class="ops-cb-field" style="margin:0"><label>${esc(tr3('Ad / Görev Etiketi', 'Name / Role Label', 'Name / Rollenlabel'))}</label><input id="ops-team-name" type="text" placeholder="${esc(tr3('Örn. Ayşe · Operasyon', 'e.g. Alex · Operations', 'z. B. Alex · Betrieb'))}"></div>
                <div class="ops-cb-field" style="margin:0"><label>${esc(tr3('Hazır Rol Şablonu', 'Role Preset', 'Rollenvorlage'))}</label>
                  <select id="ops-team-role">
                    <option value="ops">${esc(tr3('Operasyon Çalışanı (Ürün/COGS, Bağlantı · Düzenleme)', 'Operations Staff (SKU/COGS, Connections · Editor)', 'Betriebsmitarbeiter (SKU/COGS, Verbindungen · Bearbeiter)'))}</option>
                    <option value="marketing">${esc(tr3('Pazarlama Çalışanı (Reklamlar, Müşteriler · Düzenleme)', 'Marketing Staff (Ads, Customers · Editor)', 'Marketing-Mitarbeiter (Ads, Kunden · Bearbeiter)'))}</option>
                    <option value="accountant">${esc(tr3('Muhasebeci (Vergi, Raporlar, Kârlılık · Salt-Okunur)', 'Accountant (Tax, Reports, Profit · Read-Only)', 'Steuerberater (Steuern, Berichte · Lesezugriff)'))}</option>
                    <option value="viewer">${esc(tr3('Genel İzleyici (Salt-Okunur)', 'General Viewer (Read-Only)', 'Allgemeiner Betrachter (Lesezugriff)'))}</option>
                    <option value="custom">${esc(tr3('Özel Modül İzinleri Seç…', 'Select Custom Module Permissions…', 'Benutzerdefinierte Modulrechte…'))}</option>
                  </select>
                </div>
                <div class="ops-cb-field" style="margin:0"><label>${esc(tr3('Yetki Düzeyi', 'Access Mode', 'Zugriffsmodus'))}</label>
                  <select id="ops-team-mode">
                    <option value="editor">${esc(tr3('Düzenleme Yetkili (Seçili Modüller)', 'Editor (Selected Modules)', 'Bearbeiter (Ausgewählte Module)'))}</option>
                    <option value="read_only">${esc(tr3('Salt-Okunur (Sadece Görüntüleme)', 'Read-Only (View Only)', 'Nur Lesen'))}</option>
                  </select>
                </div>
              </div>
              <div style="margin-top:10px;padding:11px;border:1px solid #e7dfd0;border-radius:10px;background:#faf8f4">
                <div style="font-size:11.5px;font-weight:700;color:#6e6556;margin-bottom:7px;text-transform:uppercase;letter-spacing:.04em">${esc(tr3('Açık Olacak Modül İzinleri:', 'Allowed Modules:', 'Freigegebene Module:'))}</div>
                <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12.5px">
                  ${[
                    ['overview', tr3('Genel Bakış & Defter', 'Overview & Ledger', 'Übersicht & Buchungen')],
                    ['profit', tr3('Ürünler, COGS & Tahmin', 'Products, COGS & Forecast', 'Produkte, COGS & Prognose')],
                    ['ads', l.navAds],
                    ['tax', l.navTax],
                    ['customers', tr3('Müşteriler', 'Customers', 'Kunden')],
                    ['connections', tr3('Mağaza Bağlantıları', 'Store Connections', 'Shop-Verbindungen')],
                    ['reports', tr3('PDF / Excel Raporları', 'PDF / Excel Reports', 'PDF / Excel-Berichte')],
                  ].map(([k, lbl]) => `
                    <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">
                      <input type="checkbox" class="ops-team-perm-chk" value="${k}"${['overview', 'profit', 'connections'].includes(k) ? ' checked' : ''} style="width:auto">
                      <span>${esc(lbl)}</span>
                    </label>
                  `).join('')}
                </div>
              </div>
              <button type="button" class="ops-cb-btn ops-cb-btn-sm" id="ops-team-invite-btn" style="margin-top:10px">${esc(tr3('Özel Yetki Linki Üret & Mail Gönder', 'Generate Access Link & Send Invite', 'Zugangslink erstellen & einladen'))}</button>
              ${(st.team.members || []).length ? `
                <div style="margin-top:14px;border-top:1px solid #eee7da;padding-top:10px;display:grid;gap:8px">
                  ${st.team.members.map((m) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 11px;background:#faf8f4;border:1px solid #e7dfd0;border-radius:10px;font-size:12.5px;flex-wrap:wrap">
                      <div>
                        <strong>${esc(m.member_name)}</strong> · <span style="color:#786f60">${esc(m.member_email)}</span>
                        <div style="margin-top:4px;display:flex;gap:5px;flex-wrap:wrap">
                          <span class="ops-at-badge ${m.access_mode === 'editor' ? 'live' : 'manual'}">${m.access_mode === 'editor' ? esc(tr3('Düzenleme Yetkili', 'Editor', 'Bearbeiter')) : esc(tr3('Salt-Okunur', 'Read-Only', 'Nur Lesen'))} · ${esc(m.role)}</span>
                          ${(m.permissions || []).map((pm) => `<span class="ops-at-badge" style="background:#fff;border:1px solid #e4ddd2;color:#5a5245">${esc(pm)}</span>`).join('')}
                        </div>
                      </div>
                      <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" style="color:#9e2a2b" data-team-revoke="${esc(m.member_email)}">${esc(tr3('Erişimi Kapat', 'Revoke Access', 'Zugriff entziehen'))}</button>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            ` : `
              <div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:12px;border:1px solid #e7dfd0;border-radius:12px;background:#fbf9f4">
                <span style="font-size:13px;color:#5a5245">${tr3('Çalışanlarınıza ve muhasebecinize özel yetki vermek için <b>Scale ($99)</b> paketine geçin (10 mağaza + 10 çalışan erişimi).', 'Upgrade to <b>Scale ($99)</b> to grant custom module access for staff and accountants (up to 10 seats).', 'Wechseln Sie zu <b>Scale ($99)</b>, um Mitarbeiter- & Steuerberaterzugänge zu vergeben.')}</span>
                <button type="button" class="ops-cb-btn ops-cb-btn-sm" id="ops-team-go-plans">${esc(tr3('Scale Paketine Bak →', 'View Scale Plan →', 'Scale-Tarif ansehen →'))}</button>
              </div>
            `}
          </div>
        `}
      </div>
    `;

    const currentPayload = () => {
      const cntry = sec.querySelector('#ops-tx-country')?.value || 'TR';
      return {
        country: cntry,
        business_type: sec.querySelector('#ops-tx-btype')?.value || 'sole',
        revenue_ytd: Number(sec.querySelector('#ops-tx-rev')?.value || 0),
        expenses_ytd: Number(sec.querySelector('#ops-tx-exp')?.value || 0),
        currency: cntry === 'TR' ? 'TRY' : cntry === 'DE' ? 'EUR' : cntry === 'UK' ? 'GBP' : 'USD',
      };
    };

    sec.querySelector('#ops-tax-from-ledger').onclick = () => {
      const items = typeof window.opsGetLedgerItems === 'function' ? window.opsGetLedgerItems() : [];
      let inc = 0, exp = 0;
      const curTarget = currentPayload().currency;
      items.forEach((it) => {
        const val = window.opsFx ? Number(window.opsFx.convert(Number(it.amount || 0), it.currency || 'TRY', curTarget) || 0) : Number(it.amount || 0);
        if (it.type === 'income') inc += val;
        else exp += val;
      });
      sec.querySelector('#ops-tx-rev').value = Math.round(inc);
      sec.querySelector('#ops-tx-exp').value = Math.round(exp);
    };

    sec.querySelector('#ops-tax-save').onclick = async () => {
      const btn = sec.querySelector('#ops-tax-save');
      btn.disabled = true; btn.textContent = l.working;
      try {
        st.tax = await apiCall('/tax/profile', currentPayload());
        st.taxMsg = { text: tr3('Vergi profili ve eşik hesabı güncellendi.', 'Tax profile and threshold updated.', 'Steuerprofil & Schwellenwert aktualisiert.'), ok: true };
        renderTax();
      } catch (err) {
        st.taxMsg = { text: err.message, ok: false };
        renderTax();
      }
    };

    sec.querySelector('#ops-tax-add').onclick = async () => {
      const delta = Number(sec.querySelector('#ops-tax-delta')?.value || 0);
      if (delta <= 0) return;
      try {
        st.tax = await apiCall('/tax/profile', { ...currentPayload(), reserve_delta: delta });
        st.taxMsg = { text: tr3(`Vergi kasasına +${delta} eklendi.`, `Added +${delta} to Tax Vault.`, `+${delta} zum Steuertresor hinzugefügt.`), ok: true };
        renderTax();
      } catch (err) {
        st.taxMsg = { text: err.message, ok: false };
        renderTax();
      }
    };

    sec.querySelector('#ops-tax-fill').onclick = async () => {
      try {
        st.tax = await apiCall('/tax/profile', { ...currentPayload(), reserve_saved: Number(c.estimated_tax_due || 0) });
        st.taxMsg = { text: tr3('Vergi kasası tahmini hedef tutara tamamlandı.', 'Tax Vault funded up to estimated target.', 'Steuertresor bis zum geschätzten Zielbetrag aufgefüllt.'), ok: true };
        renderTax();
      } catch (err) {
        st.taxMsg = { text: err.message, ok: false };
        renderTax();
      }
    };

    if (window.opsTeamReadOnly) {
      ['#ops-tax-from-ledger', '#ops-tax-save', '#ops-tax-add', '#ops-tax-fill'].forEach((sel) => {
        const el = sec.querySelector(sel);
        if (el) el.style.display = 'none';
      });
    }

    const goPlansBtn = sec.querySelector('#ops-team-go-plans');
    if (goPlansBtn) goPlansBtn.onclick = () => { if (typeof window.go === 'function') window.go('plans'); };

    const copyLinkBtn = sec.querySelector('#ops-team-copy-link');
    if (copyLinkBtn) {
      copyLinkBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(st.lastInviteLink);
          copyLinkBtn.textContent = 'Kopyalandı ✓';
        } catch {
          sec.querySelector('#ops-team-link-inp')?.select();
        }
      };
    }

    const roleSel = sec.querySelector('#ops-team-role');
    const modeSel = sec.querySelector('#ops-team-mode');
    const permChks = Array.from(sec.querySelectorAll('.ops-team-perm-chk'));
    const roleMap = {
      ops: { mode: 'editor', perms: ['overview', 'profit', 'connections'] },
      marketing: { mode: 'editor', perms: ['overview', 'ads', 'customers'] },
      accountant: { mode: 'read_only', perms: ['tax', 'reports', 'profit'] },
      viewer: { mode: 'read_only', perms: ['overview', 'profit', 'reports'] },
    };
    if (roleSel) {
      roleSel.onchange = () => {
        const preset = roleMap[roleSel.value];
        if (!preset) return;
        if (modeSel) modeSel.value = preset.mode;
        permChks.forEach((chk) => { chk.checked = preset.perms.includes(chk.value); });
      };
    }
    permChks.forEach((chk) => {
      chk.onchange = () => { if (roleSel && roleSel.value !== 'custom') roleSel.value = 'custom'; };
    });

    const invBtn = sec.querySelector('#ops-team-invite-btn');
    if (invBtn) {
      invBtn.onclick = async () => {
        const member_email = sec.querySelector('#ops-team-email')?.value.trim() || '';
        const member_name = sec.querySelector('#ops-team-name')?.value.trim() || '';
        const role = roleSel?.value || 'ops';
        const access_mode = modeSel?.value || 'read_only';
        const permissions = permChks.filter((c) => c.checked).map((c) => c.value);
        if (!member_email) {
          st.teamMsg = { text: 'Lütfen çalışan veya muhasebeci e-posta adresini girin.', ok: false };
          return renderTax();
        }
        if (!permissions.length) {
          st.teamMsg = { text: 'En az 1 modül izni seçmelisiniz.', ok: false };
          return renderTax();
        }
        invBtn.disabled = true; invBtn.textContent = l.working;
        try {
          const res = await apiCall('/team/invite', { member_email, member_name, role, access_mode, permissions, send_email: true });
          st.lastInviteLink = res.invite_link || '';
          st.teamMsg = { text: `${member_email} için özel yetki linki oluşturuldu${res.emailed ? ' ve mail ile gönderildi' : ''}.`, ok: true };
          await refreshTax();
        } catch (err) {
          st.teamMsg = { text: err.message, ok: false };
          renderTax();
        }
      };
    }

    sec.querySelectorAll('[data-team-revoke]').forEach((rb) => {
      rb.onclick = async () => {
        const em = rb.getAttribute('data-team-revoke');
        rb.disabled = true;
        try {
          await apiCall(`/team/members?member_email=${encodeURIComponent(em)}`, undefined, 'DELETE');
          st.teamMsg = { text: `${em} erişimi iptal edildi.`, ok: true };
          await refreshTax();
        } catch (err) {
          st.teamMsg = { text: err.message, ok: false };
          renderTax();
        }
      };
    });
  }

  function checkMetaCallbackHash() {
    const h = String(window.location.hash || '');
    if (!h.includes('meta_connected=') && !h.includes('meta_error=')) return;
    const hp = new URLSearchParams(h.slice(1));
    if (hp.get('meta_connected') === '1') {
      st.adsMsg = { text: 'Meta Ads hesabınız tek tıkla bağlandı ve kampanyalar senkronize edildi!', ok: true };
    } else if (hp.get('meta_error')) {
      st.adsMsg = { text: hp.get('meta_error'), ok: false };
    }
    try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch {}
    setTimeout(() => {
      if (typeof window.go === 'function') window.go('ads');
      refreshAds();
    }, 150);
  }

  function init() {
    injectCss();
    ensureNavAndSections();
    renderAds();
    renderTax();
    if (!document.documentElement.classList.contains('ops-auth-locked')) {
      refreshAds();
      refreshTax();
    }
    checkMetaCallbackHash();
  }

  document.addEventListener('ops-language-change', () => {
    ensureNavAndSections();
    renderAds();
    renderTax();
    const active = document.querySelector('aside .nav button.active');
    if (active && ['ads', 'tax'].includes(active.dataset.page)) {
      const cr = document.getElementById('crumb');
      if (cr) cr.textContent = (active.querySelector('span')?.textContent || '').trim();
    }
  });
  document.addEventListener('ops-auth-changed', (e) => {
    if (!e || !e.detail || !e.detail.token) return;
    setTimeout(() => { refreshAds(); refreshTax(); }, 220);
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
