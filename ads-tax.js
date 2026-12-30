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
    try {
      return (typeof window.opsAuthToken === 'function' && window.opsAuthToken()) || sessionStorage.getItem('ops_account_session') || localStorage.getItem('ops_token') || '';
    } catch { return ''; }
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
  function currencyForCountry(country) {
    const c = String(country || 'TR').toUpperCase();
    return c === 'TR' ? 'TRY' : c === 'DE' ? 'EUR' : c === 'UK' ? 'GBP' : 'USD';
  }
  function getCountryEntities(country) {
    const lang = localStorage.getItem('ops-language') || 'tr';
    const c = String(country || 'TR').toUpperCase();
    const map = {
      US: {
        llc_single: tr3('Single-Member LLC (Tek Ortaklı / Disregarded)', 'Single-Member LLC (Disregarded Entity)', 'Single-Member LLC (US LLC)'),
        llc_multi: tr3('Multi-Member LLC (Ortaklık · Form 1065)', 'Multi-Member LLC (Partnership · Form 1065)', 'Multi-Member LLC (Partnership)'),
        c_corp: tr3('C-Corporation (%21 Federal · Form 1120)', 'C-Corporation (21% Federal · Form 1120)', 'C-Corporation (21 % Federal)'),
        s_corp: tr3('S-Corporation (Pass-Through · Form 1120-S)', 'S-Corporation (Pass-Through · 1120-S)', 'S-Corporation (Pass-Through)'),
        sole: tr3('Sole Proprietorship (Schedule C)', 'Sole Proprietorship (Schedule C)', 'Sole Proprietorship (Schedule C)'),
      },
      DE: {
        ecommerce_micro: tr3('Kleinunternehmer (§ 19 UStG)', 'Kleinunternehmer (§ 19 UStG)', 'Kleinunternehmer (§ 19 UStG)'),
        sole: tr3('Einzelunternehmen / Freiberufler', 'Sole Trader (Einzelunternehmen)', 'Einzelunternehmen / Freiberufler'),
        ltd: tr3('GmbH / UG (Kapitalgesellschaft)', 'GmbH / UG (Limited Liability)', 'GmbH / UG (Kapitalgesellschaft)'),
      },
      UK: {
        ecommerce_micro: tr3('Trading / Personal Allowance (£12.570)', 'Trading / Personal Allowance (£12,570)', 'Trading / Personal Allowance (£12.570)'),
        sole: tr3('Sole Trader (Self Assessment)', 'Sole Trader (Self Assessment)', 'Sole Trader (Self Assessment)'),
        ltd: tr3('Private Limited Company (Ltd)', 'Private Limited Company (Ltd)', 'Private Limited Company (Ltd)'),
      },
      TR: {
        ecommerce_micro: tr3('Genç Girişimci / Mikro İstisna', 'Young Entrepreneur / Micro Exemption', 'Kleinunternehmer-Befreiung (TR)'),
        sole: tr3('Şahıs İşletmesi (Artan Oranlı)', 'Sole Proprietor (Progressive)', 'Einzelunternehmen (TR)'),
        ltd: tr3('Limited / A.Ş. (%25 Kurumlar)', 'Limited / Corp (Ltd. / A.Ş.)', 'GmbH / Kapitalgesellschaft (TR)'),
      },
    };
    void lang;
    return map[c] || map.TR;
  }
  function normalizeBusinessTypeForCountry(country, btype) {
    const c = String(country || 'TR').toUpperCase();
    const b = String(btype || 'sole').toLowerCase();
    const opts = getCountryEntities(c);
    if (opts[b]) return b;
    if (c === 'US') {
      if (b === 'ltd' || b === 'ecommerce_micro') return 'llc_single';
      return 'llc_single';
    }
    if (b === 'llc_single' || b === 'llc_multi' || b === 'c_corp' || b === 's_corp') return 'ltd';
    return Object.keys(opts)[1] || Object.keys(opts)[0] || 'sole';
  }
  function computeLocalDates(country, btype) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const y = today.getFullYear();
    const diffDays = (d) => Math.round((d.getTime() - today.getTime()) / 86400000);
    const localIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const nextMonthly = (day, title, kind) => {
      let m = today.getMonth();
      let yr = y;
      if (today.getDate() > day) { m += 1; if (m > 11) { m = 0; yr += 1; } }
      const d = new Date(yr, m, day);
      return { title, kind, due_date: localIso(d), days_left: diffDays(d) };
    };
    const nextQ = (pairs, title, kind) => {
      const cands = [];
      [y, y + 1].forEach((yr) => pairs.forEach(([mo, dy]) => {
        const d = new Date(yr, mo - 1, dy);
        if (d >= today) cands.push(d);
      }));
      cands.sort((a, b) => a - b);
      const d = cands[0] || today;
      return { title, kind, due_date: localIso(d), days_left: diffDays(d) };
    };
    if (country === 'DE') {
      return [
        nextMonthly(10, 'Umsatzsteuer-Voranmeldung (USt)', 'Aylık / Çeyreklik'),
        nextQ([[3, 10], [6, 10], [9, 10], [12, 10]], 'Einkommensteuer / Körperschaftsteuer / Gewerbesteuer', 'Üç Aylık Peşin'),
        nextQ([[7, 31]], 'Yıllık Steuererklärung (ESt / KSt)', 'Yıllık Beyan'),
      ].sort((a, b) => a.days_left - b.days_left);
    }
    if (country === 'UK') {
      if (btype === 'ltd') {
        return [
          nextQ([[2, 7], [5, 7], [8, 7], [11, 7]], 'HMRC UK VAT Return', 'Çeyreklik'),
          nextQ([[10, 1]], 'Corporation Tax Payment (9m + 1d)', 'Yıllık'),
          nextQ([[12, 31]], 'Companies House & CT600 Filing', 'Yıllık'),
        ].sort((a, b) => a.days_left - b.days_left);
      }
      return [
        nextQ([[1, 31], [7, 31]], 'HMRC Self Assessment / Payment on Account', 'Dönemsel'),
        nextQ([[2, 7], [5, 7], [8, 7], [11, 7]], 'UK VAT Return', 'Çeyreklik'),
      ].sort((a, b) => a.days_left - b.days_left);
    }
    if (country === 'US') {
      if (btype === 'llc_single') {
        return [
          nextQ([[4, 15]], 'IRS Form 5472 + Pro-Forma 1120 / Form 1040', 'Yıllık (Zorunlu)'),
          nextQ([[1, 15], [4, 15], [6, 15], [9, 15]], 'IRS Quarterly Estimated Tax (1040-ES)', 'Çeyreklik'),
          nextQ([[6, 1]], 'State Annual Report & Agent Renewal', 'Eyalet Yıllık'),
        ].sort((a, b) => a.days_left - b.days_left);
      }
      if (btype === 'llc_multi' || btype === 's_corp') {
        return [
          nextQ([[3, 15]], 'IRS Form 1065 / 1120-S & Schedule K-1', 'Yıllık'),
          nextQ([[1, 15], [4, 15], [6, 15], [9, 15]], 'IRS Quarterly Estimated Tax', 'Çeyreklik'),
          nextQ([[6, 1]], 'State Annual Report & Franchise Fee', 'Eyalet Yıllık'),
        ].sort((a, b) => a.days_left - b.days_left);
      }
      if (btype === 'c_corp') {
        return [
          nextQ([[4, 15]], 'IRS Form 1120 Corporate Tax Return', 'Yıllık'),
          nextQ([[4, 15], [6, 15], [9, 15], [12, 15]], 'IRS Corporate Quarterly Estimated Tax', 'Çeyreklik'),
          nextQ([[3, 1]], 'State Franchise Tax & Annual Report', 'Eyalet Yıllık'),
        ].sort((a, b) => a.days_left - b.days_left);
      }
      return [
        nextQ([[1, 15], [4, 15], [6, 15], [9, 15]], 'IRS Quarterly Estimated Tax (1040-ES)', 'Çeyreklik'),
        nextQ([[4, 15]], 'Annual Federal Tax Filing (Form 1040)', 'Yıllık'),
      ].sort((a, b) => a.days_left - b.days_left);
    }
    return [
      nextMonthly(26, 'Muhtasar ve Prim Hizmet Beyannamesi (Stopaj)', 'Aylık'),
      nextMonthly(28, 'KDV Beyannamesi & Ödemesi', 'Aylık'),
      nextQ([[2, 17], [5, 17], [8, 17], [11, 17]], 'Geçici Vergi Beyannamesi & Ödemesi', 'Üç Aylık'),
      nextQ([[3, 31]], 'Yıllık Gelir / Kurumlar Vergisi Beyanı', 'Yıllık'),
    ].sort((a, b) => a.days_left - b.days_left);
  }
  function computeLocalTaxSummary(profile) {
    const country = ['TR', 'DE', 'US', 'UK'].includes(String(profile?.country || 'TR').toUpperCase())
      ? String(profile.country).toUpperCase() : 'TR';
    const btype = normalizeBusinessTypeForCountry(country, profile?.business_type);
    const rev = Math.max(0, Number(profile?.revenue_ytd || 0));
    const exp = Math.max(0, Number(profile?.expenses_ytd || 0));
    const saved = Math.max(0, Number(profile?.reserve_saved || 0));
    const currency = currencyForCountry(country);
    const netProfit = Math.max(0, rev - exp);

    let exemptionLimit = 0;
    let taxableProfit = netProfit;
    let rate = 0.2;
    let guidance = [];

    if (country === 'TR') {
      if (btype === 'ecommerce_micro') {
        exemptionLimit = 330000;
        taxableProfit = Math.max(0, netProfit - exemptionLimit);
        rate = taxableProfit <= 158000 ? 0.15 : taxableProfit <= 330000 ? 0.20 : 0.27;
        guidance = [
          'Genç Girişimci / mikro istisna sınırı (~330.000 TL kâr istisnası) dikkate alınır.',
          'Reklam faturalarınızı (Meta/Google) ve kargo/tedarikçi giderlerinizi düzenli deftere işleyerek vergi matrahını düşürün.',
        ];
      } else if (btype === 'ltd') {
        rate = 0.25;
        guidance = [
          'Limited/A.Ş. şirketlerde %25 Kurumlar Vergisi + aylık KDV (%20) mahsuplaşması uygulanır.',
          'Her tahsilattan ~%25 oranında nakdi vergi kasasına ayırmanız dönem sonu nakit sıkışmasını önler.',
        ];
      } else {
        rate = netProfit <= 158000 ? 0.15 : netProfit <= 330000 ? 0.20 : netProfit <= 800000 ? 0.27 : 0.35;
        guidance = [
          `Şahıs işletmesinde artan oranlı gelir vergisi (%${Math.round(rate * 100)}) + aylık KDV ve 3 aylık geçici vergi geçerlidir.`,
          'Meta/Google reklam ve lojistik giderlerinizi belgeleyip giderleştirin.',
        ];
      }
    } else if (country === 'DE') {
      exemptionLimit = btype === 'ecommerce_micro' ? 25000 : 24500;
      taxableProfit = Math.max(0, (btype === 'ecommerce_micro' ? rev : netProfit) - exemptionLimit);
      rate = btype === 'ecommerce_micro' ? 0.19 : btype === 'ltd' ? 0.30 : 0.24;
      guidance = [
        `Kleinunternehmer / Gewerbesteuer referans eşiği (~€${exemptionLimit.toLocaleString('en-US')}) izleniyor.`,
        'Meta/Google reklam faturalarında Reverse-Charge (USt-IdNr.) ve Vorsteuer indirimini doğrulayın.',
      ];
    } else if (country === 'UK') {
      if (btype === 'ltd') {
        rate = netProfit <= 50000 ? 0.19 : 0.25;
        guidance = [
          'UK Private Limited (Ltd): £50K kâr altında %19 Small Profits Rate, £250K üzeri %25 Corporation Tax uygulanır.',
          '£90.000 ciro eşiğinde UK VAT kaydı gereklidir; Companies House & CT600 tarihlerini takip edin.',
        ];
      } else {
        exemptionLimit = 12570;
        taxableProfit = Math.max(0, netProfit - exemptionLimit);
        rate = taxableProfit <= 37700 ? 0.20 : 0.40;
        guidance = ['HMRC Personal Allowance (£12,570) üzeri kârlar Income Tax + Class 4 NIC kapsamındadır.'];
      }
    } else {
      if (btype === 'c_corp') {
        rate = 0.21;
        guidance = [
          'US C-Corporation: Net kurum kârı üzerinden sabit %21 Federal Kurumlar Vergisi (Form 1120).',
          'Eyalet Franchise Tax ve kâr dağıtımı stopajlarını CPA ile planlayın.',
        ];
      } else if (btype === 'llc_single') {
        rate = 0.20;
        guidance = [
          'Single-Member LLC (Disregarded Entity): Yabancı ortaklı ABD LLC iseniz 15 Nisan Form 5472 + Pro-Forma 1120 zorunludur ($25.000 ceza riski).',
          'Pass-through kazançlar için net kârın ~%20’sini vergi rezervi olarak ayırmanız önerilir; eyalet Annual Report ve Sales Tax nexus eşiklerini izleyin.',
        ];
      } else if (btype === 'llc_multi') {
        rate = 0.22;
        guidance = [
          'Multi-Member LLC (Partnership): 15 Mart Form 1065 + ortaklara Schedule K-1 beyanını takip edin.',
          'Eyalet yıllık raporu ve Sales Tax nexus yükümlülüklerini düzenli kontrol edin.',
        ];
      } else if (btype === 's_corp') {
        rate = 0.21;
        guidance = ['S-Corporation (Form 1120-S · 15 Mart): Maaş + pass-through dağıtım dengesini CPA ile belirleyin.'];
      } else {
        exemptionLimit = 14600;
        taxableProfit = Math.max(0, netProfit - exemptionLimit);
        rate = 0.24;
        guidance = ['Sole Proprietorship (Schedule C): Standart federal indirim sonrası net kâr gelir vergisine tabidir.'];
      }
    }

    const estTax = Math.round(taxableProfit * rate * 100) / 100;
    const remEx = Math.max(0, Math.round((exemptionLimit - (country === 'DE' && btype === 'ecommerce_micro' ? rev : netProfit)) * 100) / 100);
    const gap = Math.max(0, Math.round((estTax - saved) * 100) / 100);
    const pct = estTax > 0 ? Math.min(100, Math.round((saved / estTax) * 1000) / 10) : null;

    return {
      profile: { country, business_type: btype, revenue_ytd: rev, expenses_ytd: exp, reserve_saved: saved, currency },
      calculations: {
        net_profit: netProfit,
        exemption_limit: exemptionLimit,
        remaining_until_taxable: remEx,
        taxable_profit: taxableProfit,
        effective_rate_pct: Math.round(rate * 1000) / 10,
        estimated_tax_due: estTax,
        reserve_gap: gap,
        reserve_progress_pct: pct,
      },
      upcoming_dates: computeLocalDates(country, btype),
      guidance_notes: guidance,
      disclaimer: tr3(
        'Bu hesaplamalar nakit planlama ve vergi kasası birikimi amaçlı tahmini rehberdir; resmi beyan için Mali Müşavir / CPA onayı esas alınmalıdır.',
        'These figures are planning estimates for cash & tax vault budgeting; confirm filings with a certified accountant / CPA.',
        'Diese Berechnungen dienen der Liquiditäts- & Steuerrücklagenplanung; maßgeblich ist die Prüfung durch Ihren Steuerberater.'
      ),
    };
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
      .ops-at-kpi{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:14px;padding:16px 18px}
      .ops-at-kpi span{display:block;font-size:11.5px;font-weight:700;color:var(--ops-muted,#786f60);text-transform:uppercase;letter-spacing:.05em}
      .ops-at-kpi strong{display:block;font-size:24px;margin-top:6px;color:var(--ops-ink,#171510)}
      .ops-at-badge{display:inline-block;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700}
      .ops-at-badge.live{background:var(--od-wash-positive,#edf7ed);color:var(--ops-positive,#1b5e20)}
      .ops-at-badge.manual{background:var(--od-well,#fbf6e9);color:var(--od-accent-text,#6e5018)}
      .ops-meta-guide-dialog{border:1px solid var(--od-line,#e4ddd2);border-radius:18px;padding:0;max-width:640px;width:calc(100% - 28px);background:var(--ops-surface,#fff);color:var(--ops-ink,#171510);box-shadow:0 24px 60px rgba(23,21,16,.24)}
      .ops-meta-guide-dialog::backdrop{background:rgba(23,21,16,.55);backdrop-filter:blur(3px)}
      .ops-meta-guide-head{display:flex;justify-content:space-between;align-items:center;padding:18px 22px;border-bottom:1px solid var(--od-line,#eee7da);background:var(--od-well,#fbf9f4)}
      .ops-meta-guide-body{padding:20px 22px;display:grid;gap:12px;max-height:74vh;overflow-y:auto}
      .ops-meta-step{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid var(--od-line,#ede7db);border-radius:12px;background:var(--od-well,#fcfbf8)}
      .ops-meta-step-num{flex:0 0 26px;height:26px;border-radius:50%;background:#171510;color:#e8b84b;display:grid;place-items:center;font-size:12px;font-weight:800}
      .ops-meta-step h4{margin:0 0 4px;font-size:13.5px;color:var(--ops-ink,#171510)}
      .ops-meta-step p{margin:0;font-size:12.5px;line-height:1.55;color:var(--ops-muted,#5a5245)}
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
  window.opsGetTaxSnapshot = () => st.tax;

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
                      <div style="height:6px;background:var(--od-well,#efe9dd);border-radius:99px"><div style="height:100%;width:${spW}%;background:${colors[c.channel]};border-radius:99px"></div></div>
                      <div style="height:6px;background:var(--od-wash-positive,#edf7ed);border-radius:99px"><div style="height:100%;width:${rvW}%;background:#2f6b3e;border-radius:99px"></div></div>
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
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-gads-disc" style="color:var(--ops-negative,#8c2d2d);border-color:var(--od-edge-negative,#e8c4bf)">${esc(tr3('Google Bağlantısını Kes', 'Disconnect Google Ads', 'Google Ads trennen'))}</button>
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
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-tt-disc" style="color:var(--ops-negative,#8c2d2d);border-color:var(--od-edge-negative,#e8c4bf)">${esc(tr3('TikTok Bağlantısını Kes', 'Disconnect TikTok Ads', 'TikTok Ads trennen'))}</button>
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
                <button type="button" class="ops-cb-btn-ghost" id="ops-meta-oauth-disc" style="color:var(--ops-negative,#8c2d2d);border-color:var(--od-edge-negative,#e8c4bf)">${esc(tr3('Bağlantıyı Kes', 'Disconnect', 'Verbindung trennen'))}</button>
              </div>
              <details style="margin-top:14px;border-top:1px dashed var(--od-line,#e2dac9);padding-top:10px">
                <summary style="font-size:12.5px;font-weight:700;cursor:pointer;color:var(--ops-muted,#62594b)">${esc(tr3('Farklı Hesap ID / Token ile Güncelle', 'Update Account ID / Token', 'Konto-ID / Token aktualisieren'))}</summary>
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
              ${st.metaOAuth.configured ? `<details style="margin-top:12px;border-top:1px dashed var(--od-line,#e2dac9);padding-top:10px"><summary style="font-size:12px;font-weight:700;cursor:pointer;color:var(--ops-muted,#786f60)">${esc(tr3('Alternatif (Yalnızca Yetkili Test Hesapları)', 'Alternative (Authorized Test Accounts)', 'Alternativ (Autorisierte Testkonten)'))}</summary><div style="margin-top:8px"><button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-meta-oauth-btn">${esc(tr3('Meta OAuth ile Bağlan', 'Connect via Meta OAuth', 'Mit Meta OAuth verbinden'))}</button></div></details>` : ''}
            `}
          `}
        </div>

        <dialog id="ops-meta-guide-dialog" class="ops-meta-guide-dialog">
          <div class="ops-meta-guide-head">
            <div>
              <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--od-accent-text,#9a702a)">OPS Intelligence · Meta Ads Rehberi</div>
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
                <p><strong>Token Oluştur</strong> butonuna basın → listeden herhangi bir uygulamanızı seçin → Geçerlilik olarak <strong>Asla (Never)</strong> seçin → İzinlerden sadece <strong><code>ads_read</code></strong> kutusunu işaretleyip token'ı kopyalayın.<br><span style="color:var(--ops-muted,#8a7d69)">(Eğer uygulama görünmüyorsa Business Ayarları → Uygulamalar'dan basit bir uygulama bağlayın veya hızlı test için <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener" style="color:var(--od-accent-text,#9a702a);font-weight:700">Graph API Explorer ↗</a> üzerinden <code>ads_read</code> token alabilirsiniz.)</span></p>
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
                      <td><strong>${esc(c.campaign_name)}</strong><div><span class="ops-at-badge ${c.source === 'meta_live' ? 'live' : 'manual'}">${c.source === 'meta_live' ? esc(l.srcLive) : (c.source === 'synthetic_review' ? esc(tr3('Sentetik Test', 'Synthetic Review', 'Synthetisch')) : esc(l.srcManual))}</span></div></td>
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
    if (gDisc) gDisc.onclick = async () => {
      gDisc.disabled = true; gDisc.textContent = l.working;
      try {
        await apiCall('/ads/google/disconnect', {});
        st.adsMsg = { text: tr3('Google Ads bağlantısı kaldırıldı.', 'Google Ads disconnected.', 'Google Ads getrennt.'), ok: true };
        await refreshAds();
      } catch (err) {
        st.adsMsg = { text: err.message, ok: false };
        renderAds();
      }
    };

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
    if (tDisc) tDisc.onclick = async () => {
      tDisc.disabled = true; tDisc.textContent = l.working;
      try {
        await apiCall('/ads/tiktok/disconnect', {});
        st.adsMsg = { text: tr3('TikTok Ads bağlantısı kaldırıldı.', 'TikTok Ads disconnected.', 'TikTok Ads getrennt.'), ok: true };
        await refreshAds();
      } catch (err) {
        st.adsMsg = { text: err.message, ok: false };
        renderAds();
      }
    };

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
    document.dispatchEvent(new CustomEvent('ops-tax-updated'));
    const l = w();
    const liveSnap = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot() : null;
    const hasLiveSnap = Boolean(liveSnap && liveSnap.connected);
    const livePnl = hasLiveSnap ? (liveSnap.pnl || {}) : {};
    const liveExp = Number(livePnl.total_cogs || 0) + Number(livePnl.total_shipping || 0) + Number(livePnl.total_gateway || 0) + Number(livePnl.ad_spend || 0);
    const tx = st.tax || computeLocalTaxSummary(hasLiveSnap ? {
      country: (liveSnap.currency === 'USD' ? 'US' : (liveSnap.currency === 'EUR' ? 'DE' : 'TR')),
      business_type: liveSnap.currency === 'USD' ? 'llc_single' : 'sole',
      revenue_ytd: Number(livePnl.net_sales || 0),
      expenses_ytd: liveExp,
      reserve_saved: 0,
      currency: liveSnap.currency || 'USD',
    } : {
      country: 'TR',
      business_type: 'sole',
      revenue_ytd: 248500,
      expenses_ytd: 142800,
      reserve_saved: 0,
      currency: 'TRY',
    });
    const p = tx.profile || {};
    const c = tx.calculations || {};
    const activeCountry = (p.country || 'TR').toUpperCase();
    const entityOptions = getCountryEntities(activeCountry);
    const activeBtype = normalizeBusinessTypeForCountry(activeCountry, p.business_type);
    const dates = Array.isArray(tx.upcoming_dates) && tx.upcoming_dates.length ? tx.upcoming_dates : computeLocalDates(activeCountry, activeBtype);
    const notes = Array.isArray(tx.guidance_notes) ? tx.guidance_notes : [];
    const cur = p.currency || currencyForCountry(activeCountry);
    const trustTax = window.OPS_TRUST?.resolveTaxProgress
      ? window.OPS_TRUST.resolveTaxProgress(p.reserve_saved, c.estimated_tax_due, c.reserve_progress_pct)
      : { pct: Number(c.estimated_tax_due || 0) > 0 ? (Number(p.reserve_saved || 0) <= 0 ? 0 : Math.min(100, Number(c.reserve_progress_pct || 0))) : null, badgeText: Number(c.estimated_tax_due || 0) > 0 ? `%${Math.round(Number(c.reserve_progress_pct || 0))}` : tr3('Vergi Hedefi Yok', 'No Tax Due', 'Keine Steuerschuld'), badgeTone: Number(c.estimated_tax_due || 0) > 0 ? 'manual' : 'muted' };
    const pct = trustTax.pct === null ? 0 : trustTax.pct;
    const ringLen = (pct / 100) * (2 * Math.PI * 36);
    const threshPct = c.exemption_limit > 0
      ? Math.min(100, Math.round((Math.max(0, c.exemption_limit - c.remaining_until_taxable) / c.exemption_limit) * 100))
      : 100;
    const numLoc = localStorage.getItem('ops-language') === 'en' ? 'en-US' : localStorage.getItem('ops-language') === 'de' ? 'de-DE' : 'tr-TR';
    const fmtNum = (n) => Number(n || 0).toLocaleString(numLoc, { maximumFractionDigits: 2 });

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
            <strong>${fmtNum(p.reserve_saved || 0)} ${esc(cur)}</strong>
          </div>
        </div>

        ${st.taxMsg ? `<div class="ops-cb-msg ${st.taxMsg.ok ? 'ok' : 'err'}" style="margin-top:0">${esc(st.taxMsg.text)}</div>` : ''}

        <div class="ops-cb-grid2">
          <div class="ops-cb-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <h3 style="margin:0">${esc(l.vaultTitle)}</h3>
              <span class="ops-at-badge ${trustTax.badgeTone === 'live' ? 'live' : 'manual'}">${esc(trustTax.badgeText)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:14px 0">
              <svg viewBox="0 0 92 92" style="width:92px;height:92px;flex:0 0 92px" aria-hidden="true">
                <circle cx="46" cy="46" r="36" fill="none" stroke="#efe9dd" stroke-width="11"/>
                <circle cx="46" cy="46" r="36" fill="none" stroke="${trustTax.pct !== null && pct >= 99 ? '#2f6b3e' : '#c9963a'}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${ringLen.toFixed(1)} ${(226.2 - ringLen).toFixed(1)}" transform="rotate(-90 46 46)"/>
                <text x="46" y="50" text-anchor="middle" font-size="14" font-weight="800" fill="#171510">${trustTax.pct === null ? '—' : `%${Math.round(pct)}`}</text>
              </svg>
              <div style="display:grid;gap:6px;font-size:13px;flex:1;font-variant-numeric:tabular-nums">
                <div><b>${esc(l.vaultSaved)}:</b> ${fmtNum(p.reserve_saved || 0)} ${esc(cur)}</div>
                <div><b>${esc(l.vaultTarget)}:</b> ${fmtNum(c.estimated_tax_due || 0)} ${esc(cur)} (%${c.effective_rate_pct})</div>
                <div><b>${esc(l.vaultGap)}:</b> <span style="color:${c.reserve_gap > 0 ? 'var(--ops-negative,#a02f2f)' : 'var(--ops-positive,#1b5e20)'};font-weight:700">${fmtNum(c.reserve_gap || 0)} ${esc(cur)}</span></div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <input id="ops-tax-delta" type="number" min="1" step="10" placeholder="${esc(l.vaultDeltaPh)}" style="flex:1;min-width:140px">
              <button type="button" class="ops-cb-btn ops-cb-btn-sm" id="ops-tax-add">${esc(l.vaultAddBtn)}</button>
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-tax-fill">${esc(l.vaultMatchBtn)}</button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;align-items:center">
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-vault-pct="0.1">+%10</button>
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-vault-pct="0.25">+%25</button>
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-vault-pct="0.5">+%50</button>
              ${Number(p.reserve_saved || 0) > 0 ? `<button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-tax-reset-vault" style="color:var(--ops-negative,#9e2a2b);margin-left:auto">${esc(tr3('Kasayı Sıfırla', 'Reset Vault', 'Zurücksetzen'))}</button>` : ''}
            </div>
          </div>

          <div class="ops-cb-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <h3 style="margin:0">${esc(l.threshTitle)}</h3>
              <span class="ops-mt-reward">${esc(activeCountry)} · ${esc(cur)}</span>
            </div>
            <div style="display:grid;gap:8px;margin-top:14px;font-size:13px;font-variant-numeric:tabular-nums">
              <div><b>${esc(l.netProfitLbl)}:</b> ${fmtNum(c.net_profit || 0)} ${esc(cur)}</div>
              <div><b>${esc(l.exemptionLbl)}:</b> ${c.exemption_limit > 0 ? `${fmtNum(c.exemption_limit)} ${esc(cur)}` : esc(tr3('0 (İlk kârdan itibaren tabi)', '0 (Taxable from first dollar)', '0 (Ab erstem Gewinn)'))}</div>
              <div><b>${esc(l.remThreshLbl)}:</b> <span style="color:var(--ops-positive,#2f6b3e);font-weight:700">${fmtNum(c.remaining_until_taxable || 0)} ${esc(cur)}</span></div>
              <div><b>${esc(l.taxRateLbl)}:</b> %${c.effective_rate_pct}</div>
            </div>
            ${c.exemption_limit > 0 ? `
              <div style="margin-top:14px">
                <div style="height:10px;background:var(--od-well,#efe9dd);border-radius:99px;overflow:hidden"><div style="height:100%;width:${threshPct}%;background:${threshPct >= 100 ? '#a02f2f' : '#c9963a'}"></div></div>
                <small style="color:var(--ops-muted,#787063)">${esc(tr3('Muafiyet kullanımı', 'Exemption usage', 'Freibetrag genutzt'))}: %${threshPct}</small>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="ops-cb-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <div>
              <h3 style="margin:0">${esc(l.profTitle)}</h3>
              <div class="ops-p-chips" style="margin-top:8px">
                <button type="button" class="ops-p-chip${activeCountry === 'TR' ? ' active' : ''}" data-tax-preset="TR:sole">🇹🇷 Türkiye</button>
                <button type="button" class="ops-p-chip${activeCountry === 'US' && activeBtype === 'llc_single' ? ' active' : ''}" data-tax-preset="US:llc_single">🇺🇸 ABD LLC (IRS)</button>
                <button type="button" class="ops-p-chip${activeCountry === 'US' && activeBtype === 'c_corp' ? ' active' : ''}" data-tax-preset="US:c_corp">🇺🇸 ABD C-Corp</button>
                <button type="button" class="ops-p-chip${activeCountry === 'DE' ? ' active' : ''}" data-tax-preset="DE:ltd">🇩🇪 Almanya</button>
                <button type="button" class="ops-p-chip${activeCountry === 'UK' ? ' active' : ''}" data-tax-preset="UK:ltd">🇬🇧 İngiltere</button>
              </div>
            </div>
            <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-tax-from-ledger">↻ ${esc(l.fillLedgerBtn)}</button>
          </div>
          <div class="ops-cb-grid2" style="margin-top:14px">
            <div class="ops-cb-field">
              <label for="ops-tx-country">${esc(l.countryLbl)}</label>
              <select id="ops-tx-country">${Object.entries(l.countries).map(([k, v]) => `<option value="${esc(k)}"${activeCountry === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
            </div>
            <div class="ops-cb-field">
              <label for="ops-tx-btype">${esc(l.btypeLbl)}</label>
              <select id="ops-tx-btype">${Object.entries(entityOptions).map(([k, v]) => `<option value="${esc(k)}"${activeBtype === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
            </div>
            <div class="ops-cb-field"><label for="ops-tx-rev">${esc(l.revYtdLbl)} (${esc(cur)})</label><input id="ops-tx-rev" type="number" min="0" step="10" value="${esc(p.revenue_ytd || 0)}"></div>
            <div class="ops-cb-field"><label for="ops-tx-exp">${esc(l.expYtdLbl)} (${esc(cur)})</label><input id="ops-tx-exp" type="number" min="0" step="10" value="${esc(p.expenses_ytd || 0)}"></div>
          </div>
          <div class="ops-cb-actions">
            <button type="button" class="ops-cb-btn" id="ops-tax-save">${esc(l.saveTaxBtn)}</button>
          </div>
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
            <ul style="margin:10px 0 12px;padding-left:18px;font-size:13px;line-height:1.6;color:var(--ops-ink,#3f392f)">
              ${notes.map((n) => `<li>${esc(n)}</li>`).join('')}
            </ul>
            ${tx.disclaimer ? `<div class="ops-cb-msg ok" style="background:var(--od-well,#fbf6e9);color:var(--od-accent-text,#6d572e);border-color:var(--od-line,#e5d3ad);margin:0">${esc(tx.disclaimer)}</div>` : ''}
          </div>
        </div>

        ${window.opsTeamReadOnly ? `
          <div class="ops-cb-msg" style="background:var(--ops-gold-soft,#fef7e2);border:1px solid var(--od-line,#e7d6b6);color:var(--od-accent-text,#6e5018);margin-top:0">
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
                <h3 style="margin:0">Çalışan, Operasyon &amp; Muhasebeci Özel Yetkilendirme (Scale)</h3>
                <p class="ops-cb-muted" style="margin:4px 0 0">Yalnızca muhasebeciniz değil; operasyon, reklam veya ürün ekibinize özel modül izinleri ve salt-okunur / düzenleme yetkisi tanımlayın.</p>
              </div>
              <span class="ops-at-badge ${st.team?.can_invite ? 'live' : 'manual'}">${st.team?.can_invite ? `Scale Aktif (${(st.team.members || []).length}/10 Üye)` : 'Scale Paketi'}</span>
            </div>
            ${st.teamMsg ? `<div class="ops-cb-msg ${st.teamMsg.ok ? 'ok' : 'err'}" style="margin-top:10px">${esc(st.teamMsg.text)}</div>` : ''}
            ${st.lastInviteLink ? `
              <div style="margin-top:10px;padding:10px 12px;border:1px dashed #c9963a;border-radius:10px;background:var(--od-well,#fcfbf6);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <input id="ops-team-link-inp" type="text" readonly value="${esc(st.lastInviteLink)}" style="flex:1;min-width:220px;border:0;background:transparent;font-size:12px;color:var(--ops-ink,#3f392f)">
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
              <div style="margin-top:10px;padding:11px;border:1px solid var(--od-line,#e7dfd0);border-radius:10px;background:var(--od-well,#faf8f4)">
                <div style="font-size:11.5px;font-weight:700;color:var(--ops-muted,#6e6556);margin-bottom:7px;text-transform:uppercase;letter-spacing:.04em">${esc(tr3('Açık Olacak Modül İzinleri:', 'Allowed Modules:', 'Freigegebene Module:'))}</div>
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
                <div style="margin-top:14px;border-top:1px solid var(--od-line,#eee7da);padding-top:10px;display:grid;gap:8px">
                  ${st.team.members.map((m) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 11px;background:var(--od-well,#faf8f4);border:1px solid var(--od-line,#e7dfd0);border-radius:10px;font-size:12.5px;flex-wrap:wrap">
                      <div>
                        <strong>${esc(m.member_name)}</strong> · <span style="color:var(--ops-muted,#786f60)">${esc(m.member_email)}</span>
                        <div style="margin-top:4px;display:flex;gap:5px;flex-wrap:wrap">
                          <span class="ops-at-badge ${m.access_mode === 'editor' ? 'live' : 'manual'}">${m.access_mode === 'editor' ? esc(tr3('Düzenleme Yetkili', 'Editor', 'Bearbeiter')) : esc(tr3('Salt-Okunur', 'Read-Only', 'Nur Lesen'))} · ${esc(m.role)}</span>
                          ${(m.permissions || []).map((pm) => `<span class="ops-at-badge" style="background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);color:var(--ops-muted,#5a5245)">${esc(pm)}</span>`).join('')}
                        </div>
                      </div>
                      <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" style="color:var(--ops-negative,#9e2a2b)" data-team-revoke="${esc(m.member_email)}">${esc(tr3('Erişimi Kapat', 'Revoke Access', 'Zugriff entziehen'))}</button>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            ` : `
              <div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:12px;border:1px solid var(--od-line,#e7dfd0);border-radius:12px;background:var(--od-well,#fbf9f4)">
                <span style="font-size:13px;color:var(--ops-muted,#5a5245)">${tr3('Çalışanlarınıza ve muhasebecinize özel yetki vermek için <b>Scale ($99)</b> paketine geçin (10 mağaza + 10 çalışan erişimi).', 'Upgrade to <b>Scale ($99)</b> to grant custom module access for staff and accountants (up to 10 seats).', 'Wechseln Sie zu <b>Scale ($99)</b>, um Mitarbeiter- & Steuerberaterzugänge zu vergeben.')}</span>
                <button type="button" class="ops-cb-btn ops-cb-btn-sm" id="ops-team-go-plans">${esc(tr3('Scale Paketine Bak →', 'View Scale Plan →', 'Scale-Tarif ansehen →'))}</button>
              </div>
            `}
          </div>
        `}
      </div>
    `;

    const currentPayload = () => {
      const cntry = sec.querySelector('#ops-tx-country')?.value || 'TR';
      const btypeRaw = sec.querySelector('#ops-tx-btype')?.value || 'sole';
      return {
        country: cntry,
        business_type: normalizeBusinessTypeForCountry(cntry, btypeRaw),
        revenue_ytd: Math.max(0, Number(sec.querySelector('#ops-tx-rev')?.value || 0)),
        expenses_ytd: Math.max(0, Number(sec.querySelector('#ops-tx-exp')?.value || 0)),
        currency: currencyForCountry(cntry),
      };
    };

    const previewLiveTax = (overrideProfile) => {
      const nextProf = {
        ...currentPayload(),
        reserve_saved: Number(p.reserve_saved || 0),
        ...(overrideProfile || {}),
      };
      nextProf.business_type = normalizeBusinessTypeForCountry(nextProf.country, nextProf.business_type);
      nextProf.currency = currencyForCountry(nextProf.country);
      st.tax = computeLocalTaxSummary(nextProf);
      renderTax();
    };

    const countrySel = sec.querySelector('#ops-tx-country');
    if (countrySel) {
      countrySel.onchange = () => {
        const nextC = countrySel.value || 'TR';
        const nextB = normalizeBusinessTypeForCountry(nextC, nextC === 'US' ? 'llc_single' : (sec.querySelector('#ops-tx-btype')?.value || 'sole'));
        st.taxMsg = null;
        previewLiveTax({ country: nextC, business_type: nextB });
      };
    }
    const btypeSel = sec.querySelector('#ops-tx-btype');
    if (btypeSel) {
      btypeSel.onchange = () => {
        st.taxMsg = null;
        previewLiveTax({ business_type: btypeSel.value });
      };
    }
    sec.querySelectorAll('[data-tax-preset]').forEach((chip) => {
      chip.onclick = () => {
        const [pc, pb] = String(chip.getAttribute('data-tax-preset') || 'TR:sole').split(':');
        st.taxMsg = null;
        previewLiveTax({ country: pc, business_type: pb });
      };
    });

    sec.querySelector('#ops-tax-from-ledger').onclick = () => {
      const items = typeof window.opsGetLedgerItems === 'function' ? window.opsGetLedgerItems() : [];
      let inc = 0, exp = 0;
      const curTarget = currentPayload().currency;
      items.forEach((it) => {
        const val = window.opsFx ? Number(window.opsFx.convert(Number(it.amount || 0), it.currency || 'TRY', curTarget) || 0) : Number(it.amount || 0);
        if (it.type === 'income') inc += val;
        else exp += val;
      });
      st.taxMsg = {
        text: tr3(`Defterden ${items.length} işlem (${Math.round(inc).toLocaleString()} gelir, ${Math.round(exp).toLocaleString()} gider ${curTarget}) aktarıldı.`, `Loaded ${items.length} ledger entries (${curTarget}).`, `${items.length} Buchungen übernommen (${curTarget}).`),
        ok: true,
      };
      previewLiveTax({ revenue_ytd: Math.round(inc), expenses_ytd: Math.round(exp) });
    };

    sec.querySelector('#ops-tax-save').onclick = async () => {
      const btn = sec.querySelector('#ops-tax-save');
      const payload = currentPayload();
      if (!getToken()) {
        st.taxMsg = { text: tr3('Vergi hesabı güncellendi (önizleme; kalıcı kayıt için giriş yapın).', 'Tax preview updated (sign in to sync to cloud).', 'Vorschau aktualisiert.'), ok: true };
        return previewLiveTax(payload);
      }
      btn.disabled = true; btn.textContent = l.working;
      try {
        st.tax = await apiCall('/tax/profile', payload);
        st.taxMsg = { text: tr3('Vergi profili ve eşik hesabı güncellendi ✓', 'Tax profile and threshold updated ✓', 'Steuerprofil & Schwellenwert aktualisiert ✓'), ok: true };
        renderTax();
      } catch (err) {
        st.taxMsg = { text: err.message, ok: false };
        renderTax();
      }
    };

    sec.querySelector('#ops-tax-add').onclick = async () => {
      const deltaInp = sec.querySelector('#ops-tax-delta');
      const delta = Number(deltaInp?.value || 0);
      if (!Number.isFinite(delta) || delta <= 0) {
        st.taxMsg = { text: tr3('Lütfen kasaya eklenecek 0’dan büyük bir tutar yazın veya aşağıdaki +% butonlarını kullanın.', 'Enter an amount greater than 0 or use a quick percentage button below.', 'Bitte geben Sie einen Betrag größer als 0 ein.'), ok: false };
        renderTax();
        sec.querySelector('#ops-tax-delta')?.focus();
        return;
      }
      if (!getToken()) {
        st.taxMsg = { text: tr3(`Vergi kasasına +${delta} ${cur} eklendi (önizleme).`, `Added +${delta} ${cur} to Tax Vault.`, `+${delta} ${cur} hinzugefügt.`), ok: true };
        return previewLiveTax({ reserve_saved: Number(p.reserve_saved || 0) + delta });
      }
      const addBtn = sec.querySelector('#ops-tax-add');
      if (addBtn) { addBtn.disabled = true; addBtn.textContent = l.working; }
      try {
        st.tax = await apiCall('/tax/profile', { ...currentPayload(), reserve_delta: delta });
        st.taxMsg = { text: tr3(`Vergi kasasına +${fmtNum(delta)} ${cur} eklendi ✓`, `Added +${fmtNum(delta)} ${cur} to Tax Vault ✓`, `+${fmtNum(delta)} ${cur} hinzugefügt ✓`), ok: true };
        renderTax();
      } catch (err) {
        st.taxMsg = { text: err.message, ok: false };
        renderTax();
      }
    };

    sec.querySelectorAll('[data-vault-pct]').forEach((qb) => {
      qb.onclick = async () => {
        const frac = Number(qb.getAttribute('data-vault-pct') || 0);
        const baseTarget = Number(c.estimated_tax_due || 0);
        const addAmt = Math.max(100, Math.round((baseTarget > 0 ? baseTarget : Math.max(1000, Number(c.net_profit || 10000))) * frac));
        if (!getToken()) {
          st.taxMsg = { text: tr3(`Kasaya +${fmtNum(addAmt)} ${cur} eklendi.`, `Added +${fmtNum(addAmt)} ${cur}.`, `+${fmtNum(addAmt)} ${cur} hinzugefügt.`), ok: true };
          return previewLiveTax({ reserve_saved: Number(p.reserve_saved || 0) + addAmt });
        }
        qb.disabled = true;
        try {
          st.tax = await apiCall('/tax/profile', { ...currentPayload(), reserve_delta: addAmt });
          st.taxMsg = { text: tr3(`Vergi kasasına +${fmtNum(addAmt)} ${cur} eklendi ✓`, `Added +${fmtNum(addAmt)} ${cur} ✓`, `+${fmtNum(addAmt)} ${cur} hinzugefügt ✓`), ok: true };
          renderTax();
        } catch (err) {
          st.taxMsg = { text: err.message, ok: false };
          renderTax();
        }
      };
    });

    const resetVaultBtn = sec.querySelector('#ops-tax-reset-vault');
    if (resetVaultBtn) {
      resetVaultBtn.onclick = async () => {
        if (!getToken()) {
          st.taxMsg = { text: tr3('Kasa bakiyesi sıfırlandı.', 'Tax Vault reset to 0.', 'Tresor zurückgesetzt.'), ok: true };
          return previewLiveTax({ reserve_saved: 0 });
        }
        resetVaultBtn.disabled = true;
        try {
          st.tax = await apiCall('/tax/profile', { ...currentPayload(), reserve_saved: 0 });
          st.taxMsg = { text: tr3('Vergi kasası sıfırlandı.', 'Tax Vault reset to 0.', 'Tresor zurückgesetzt.'), ok: true };
          renderTax();
        } catch (err) {
          st.taxMsg = { text: err.message, ok: false };
          renderTax();
        }
      };
    }

    sec.querySelector('#ops-tax-fill').onclick = async () => {
      const targetDue = Number(c.estimated_tax_due || 0);
      if (!getToken()) {
        st.taxMsg = { text: tr3('Vergi kasası tahmini hedef tutara tamamlandı.', 'Tax Vault funded up to target.', 'Zielbetrag aufgefüllt.'), ok: true };
        return previewLiveTax({ reserve_saved: targetDue });
      }
      const fillBtn = sec.querySelector('#ops-tax-fill');
      if (fillBtn) { fillBtn.disabled = true; fillBtn.textContent = l.working; }
      try {
        st.tax = await apiCall('/tax/profile', { ...currentPayload(), reserve_saved: targetDue });
        st.taxMsg = { text: tr3('Vergi kasası tahmini hedef tutara tamamlandı ✓', 'Tax Vault funded up to estimated target ✓', 'Steuertresor bis zum Zielbetrag aufgefüllt ✓'), ok: true };
        renderTax();
      } catch (err) {
        st.taxMsg = { text: err.message, ok: false };
        renderTax();
      }
    };

    if (window.opsTeamReadOnly) {
      ['#ops-tax-from-ledger', '#ops-tax-save', '#ops-tax-add', '#ops-tax-fill', '#ops-tax-reset-vault', '[data-vault-pct]', '[data-tax-preset]'].forEach((sel) => {
        sec.querySelectorAll(sel).forEach((el) => { el.style.display = 'none'; });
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
  document.addEventListener('ops-report-data-changed', () => {
    if (!st.tax) renderTax();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
