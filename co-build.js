(() => {
  const API_BASE = 'https://ops-intelligence-production.up.railway.app';
  const STORAGE_PREFIX = 'ops_personalize:';
  const DEFAULT_PREFS = {
    companyTitle: '',
    companySubtitle: '',
    brandBadge: '',
    theme: 'gold',
    customAccent: '#c9963a',
    sidebarStyle: 'obsidian',
    density: 'balanced',
    fontStyle: 'sans',
    radiusStyle: 'soft',
    defaultPage: 'overview',
    hiddenPages: [],
    showOverviewChart: true,
    showOverviewInsight: true,
    showOverviewFocus: true,
    showCustomerSummary: true,
    showAiBlocks: true,
    showQuickAdd: true,
    showProfitGoal: true,
    blurSensitiveAmounts: false,
    // No built-in goals: an empty value means the user has not set one.
    targetMonthlyRevenue: null,
    targetMonthlyProfit: null,
    targetMarginPct: null,
    minRoasThreshold: null,
    targetDailyOrders: null,
    goalDeadline: '',
    customGoals: [],
    aiTone: 'executive',
  };

  const THEMES = {
    gold: { label: { tr: 'Klasik Altın', en: 'Classic Gold', de: 'Klassisch Gold' }, accent: '#c9963a', accentDark: '#a87a28', soft: '#fbf6e9', border: '#ebd8a4', textOnAccent: '#14120d' },
    emerald: { label: { tr: 'Zümrüt Yeşili', en: 'Emerald Green', de: 'Smaragdgrün' }, accent: '#2f6b3e', accentDark: '#1f512c', soft: '#eef7f0', border: '#b9dec3', textOnAccent: '#ffffff' },
    ocean: { label: { tr: 'Okyanus Mavisi', en: 'Ocean Blue', de: 'Ozeanblau' }, accent: '#2563eb', accentDark: '#1d4ed8', soft: '#eff6ff', border: '#bfdbfe', textOnAccent: '#ffffff' },
    slate: { label: { tr: 'Gece Grisi', en: 'Slate Onyx', de: 'Schiefer Onyx' }, accent: '#334155', accentDark: '#1e293b', soft: '#f1f5f9', border: '#cbd5e1', textOnAccent: '#ffffff' },
    burgundy: { label: { tr: 'Yakut Bordo', en: 'Royal Burgundy', de: 'Burgund' }, accent: '#9f1239', accentDark: '#881337', soft: '#fff1f2', border: '#fecdd3', textOnAccent: '#ffffff' },
    indigo: { label: { tr: 'İndigo Mor', en: 'Indigo Violet', de: 'Indigo' }, accent: '#5b21b6', accentDark: '#4c1d95', soft: '#f5f3ff', border: '#ddd6fe', textOnAccent: '#ffffff' },
    copper: { label: { tr: 'Bakır Bronz', en: 'Copper Bronze', de: 'Kupfer' }, accent: '#b45309', accentDark: '#92400e', soft: '#fffbeb', border: '#fde68a', textOnAccent: '#ffffff' },
    mono: { label: { tr: 'Saf Siyah', en: 'Pure Onyx', de: 'Reines Schwarz' }, accent: '#171510', accentDark: '#0b0a08', soft: '#f5f4f0', border: '#d8d2c7', textOnAccent: '#ffffff' },
  };

  const SIDEBAR_THEMES = {
    obsidian: { label: { tr: 'Obsidian Siyah', en: 'Obsidian Black', de: 'Obsidian Schwarz' }, bg: '#171611', active: '#3a3121', border: '#40392c' },
    charcoal: { label: { tr: 'Kömür Grafit', en: 'Charcoal Slate', de: 'Graphit' }, bg: '#1c222b', active: '#2d3746', border: '#364152' },
    forest: { label: { tr: 'Orman Zümrütü', en: 'Deep Forest', de: 'Tannengrün' }, bg: '#102119', active: '#1b3a2c', border: '#274d3c' },
    navy: { label: { tr: 'Gece Lacivert', en: 'Midnight Navy', de: 'Nachtblau' }, bg: '#10192b', active: '#1d2d4a', border: '#273b5e' },
  };

  const PRESETS = {
    founder: {
      label: { tr: 'Kurucu / CEO Kokpiti', en: 'Founder / CEO Cockpit', de: 'Gründer / CEO Cockpit' },
      desc: { tr: 'Editoryal başlık, Obsidian altın ve tüm stratejik metrikler.', en: 'Editorial serif headings, obsidian gold, and full strategic KPIs.', de: 'Editorial-Typografie, Obsidian Gold und alle KPIs.' },
      patch: { theme: 'gold', sidebarStyle: 'obsidian', fontStyle: 'editorial', density: 'balanced', radiusStyle: 'soft', defaultPage: 'overview', showOverviewChart: true, showOverviewInsight: true, showOverviewFocus: true, showProfitGoal: true, blurSensitiveAmounts: false, aiTone: 'executive' },
    },
    growth: {
      label: { tr: 'Performans Pazarlama', en: 'Growth & Paid Ads', de: 'Performance Marketing' },
      desc: { tr: 'Açılış Reklamlar & ROAS, kompakt yoğunluk ve Zümrüt tema.', en: 'Opens on Ads & ROAS with compact density and emerald theme.', de: 'Startet im Werbe-Tab, kompakte Dichte & Smaragd-Design.' },
      patch: { theme: 'emerald', sidebarStyle: 'forest', fontStyle: 'sans', density: 'compact', radiusStyle: 'soft', defaultPage: 'ads', showCustomerSummary: true, showAiBlocks: true, minRoasThreshold: 3.0, aiTone: 'growth' },
    },
    finance: {
      label: { tr: 'Finans & Mali Müşavir', en: 'Finance & Controller', de: 'Finanzen & Steuer' },
      desc: { tr: 'Tablo odaklı monospace rakamlar, Vergi & Kasa açılışı.', en: 'Tabular monospace numbers opening on Tax & Cash Ledger.', de: 'Tabellen-Monospace-Zahlen, Start im Steuerbereich.' },
      patch: { theme: 'slate', sidebarStyle: 'charcoal', fontStyle: 'mono', density: 'compact', radiusStyle: 'crisp', defaultPage: 'tax', showProfitGoal: true, targetMarginPct: 25, aiTone: 'conservative' },
    },
    minimal: {
      label: { tr: 'Sade Sunum Modu', en: 'Clean Presentation Mode', de: 'Präsentations-Modus' },
      desc: { tr: 'Ekran paylaşımı için gizli tutarlar ve sadeleştirilmiş kartlar.', en: 'Masks sensitive figures for screen sharing with clean cards.', de: 'Maskiert sensible Beträge für Bildschirmfreigaben.' },
      patch: { theme: 'mono', sidebarStyle: 'navy', fontStyle: 'sans', density: 'comfortable', radiusStyle: 'pill', defaultPage: 'overview', showOverviewFocus: false, showAiBlocks: false, blurSensitiveAmounts: true },
    },
  };

  function resolveTheme(p) {
    if (p.theme === 'custom' && /^#[0-9a-f]{6}$/i.test(p.customAccent || '')) {
      const hex = p.customAccent;
      const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return { accent: hex, accentDark: hex, soft: '#f8f6f0', border: hex + '66', textOnAccent: lum > 0.62 ? '#14120d' : '#ffffff' };
    }
    return THEMES[p.theme] || THEMES.gold;
  }

  const PERS_COPY = {
    tr: {
      presetsTitle: 'Tek Tıkla Hazır Çalışma Profilleri',
      presetsSub: 'Rolünüze göre tema, yoğunluk, tipografi ve başlangıç sekmesini anında uygulayın.',
      previewLabel: 'CANLI ÖNİZLEME',
      previewDefaultTitle: 'İşine net bir bakış.',
      previewDefaultSub: 'Hedef kâr ve birim ekonomi özeti',
      brandBadgeLbl: 'Marka / Üst Rozet (Kısa Kod)',
      brandBadgePh: 'Örn. AURELLIA HQ',
      customColorLbl: 'Özel Marka Rengi (HEX)',
      sidebarLbl: 'Sol Menü (Sidebar) Yüzeyi',
      densityLbl: 'Arayüz Yoğunluğu',
      densities: { comfortable: 'Ferah', balanced: 'Standart', compact: 'Kompakt (Yoğun)' },
      fontLbl: 'Yazı & Rakam Stili',
      fonts: { sans: 'Modern Sans (DM Sans)', editorial: 'Editoryal Başlık (Serif)', mono: 'Finansal Mono Rakamlar' },
      radiusLbl: 'Köşe Yumuşaklığı',
      radii: { crisp: 'Keskin (6px)', soft: 'Yumuşak (14px)', pill: 'Modern Hap (20px)' },
      targetsTitle: 'Finansal Hedefler & AI Koçu Tonu',
      targetRevLbl: 'Aylık Ciro Hedefi',
      targetProfitLbl: 'Aylık Kâr Hedefi',
      targetMarginLbl: 'Hedef Net Marj (%)',
      minRoasLbl: 'Minimum Kârlı ROAS Eşiği (×)',
      targetDailyOrdersLbl: 'Günlük Sipariş Hedefi',
      goalDeadlineLbl: 'Hedef Bitiş Tarihi',
      aiToneLbl: 'AI Finans Koçu İletişim Tonu',
      aiTones: { executive: 'Net & Yönetici (Executive)', growth: 'Agresif Büyüme & Ölçekleme', conservative: 'Temkinli & Nakit Korumacı' },
      navVisTitle: 'Sol Menü Sekmelerini Sadeleştir (Gizlemek istediklerini kapat)',
      goalsCardTitle: 'Kişisel Hedefler & Büyüme Kilometretaşları (OKR)',
      goalsCardSub: 'Ciro, kâr, ROAS veya operasyonel hedeflerinizi belirleyin; ilerlemenizi Genel Bakış kokpitinizde anlık takip edin.',
      msTitleLbl: 'Hedef / Kilometretaşı Başlığı',
      msTitlePh: 'Örn. Q2 sonunda aylık ₺500K ciro ve %24 net marj',
      msTargetLbl: 'Hedef Değer / Not',
      msTargetPh: 'Örn. 500.000 TRY · %24 marj',
      msCatLbl: 'Kategori',
      msCats: { revenue: 'Ciro & Büyüme', profit: 'Kâr & Marj', roas: 'Reklam & ROAS', ops: 'Operasyon & Stok' },
      msDueLbl: 'Tarih',
      msAddBtn: '+ Kişisel Hedef Ekle',
      msEmpty: 'Henüz kişisel kilometretaşı eklenmedi. Yukarıdan ilk hedefinizi oluşturun.',
      msDelBtn: 'Sil',
      msAddedMsg: 'Kişisel hedef eklendi ve kaydedildi ✓',
      msEnterTitle: 'Lütfen bir hedef başlığı yazın.',
      goalManageBtn: 'Hedefleri düzenle',
      goalRevEyebrow: 'Aylık ciro',
      exportBtn: 'Ayarları İndir (JSON)',
      importBtn: 'JSON Yükle',
      goalCardEyebrow: 'Kişisel kâr ve büyüme hedefleri',
      goalTargetLbl: 'Hedef',
      goalMarginLbl: 'Hedef Marj',
      goalRoasLbl: 'Min ROAS',
      goalDailyLbl: 'Günlük Sipariş',
      cloudSynced: 'Buluta senkronize edildi ✓',
    },
    en: {
      presetsTitle: '1-Click Role Presets',
      presetsSub: 'Apply a curated theme, density, typography, and default tab for your role.',
      previewLabel: 'LIVE PREVIEW',
      previewDefaultTitle: 'A clear view of your business.',
      previewDefaultSub: 'Profit target & unit economics focus',
      brandBadgeLbl: 'Workspace Badge / Short Code',
      brandBadgePh: 'e.g. AURELLIA HQ',
      customColorLbl: 'Custom Brand Color (HEX)',
      sidebarLbl: 'Sidebar Surface',
      densityLbl: 'Layout Density',
      densities: { comfortable: 'Spacious', balanced: 'Balanced', compact: 'Compact (Dense)' },
      fontLbl: 'Typography & Figures',
      fonts: { sans: 'Modern Sans (DM Sans)', editorial: 'Editorial Serif', mono: 'Tabular Financial Mono' },
      radiusLbl: 'Corner Radius',
      radii: { crisp: 'Crisp (6px)', soft: 'Soft (14px)', pill: 'Pill (20px)' },
      targetsTitle: 'Personal Financial Targets & AI Tone',
      targetRevLbl: 'Monthly Revenue Goal',
      targetProfitLbl: 'Monthly Profit Goal',
      targetMarginLbl: 'Target Margin (%)',
      minRoasLbl: 'Minimum Profitable ROAS (×)',
      targetDailyOrdersLbl: 'Daily Order Goal',
      goalDeadlineLbl: 'Target Horizon Date',
      aiToneLbl: 'AI Finance Coach Tone',
      aiTones: { executive: 'Direct & Executive', growth: 'Growth & Scale Focus', conservative: 'Cash-Preserving & Cautious' },
      navVisTitle: 'Sidebar Declutter (Show / Hide Optional Tabs)',
      goalsCardTitle: 'Personal Goals & Growth Milestones (OKR)',
      goalsCardSub: 'Define revenue, profit, ROAS, or operational milestones and track live progress directly on your Overview cockpit.',
      msTitleLbl: 'Goal / Milestone Title',
      msTitlePh: 'e.g. Reach $25K monthly profit at 24% margin',
      msTargetLbl: 'Target Metric / Note',
      msTargetPh: 'e.g. $25,000 net · 24% margin',
      msCatLbl: 'Category',
      msCats: { revenue: 'Revenue & Scale', profit: 'Profit & Margin', roas: 'Ads & ROAS', ops: 'Ops & Inventory' },
      msDueLbl: 'Target Date',
      msAddBtn: '+ Add Personal Goal',
      msEmpty: 'No custom milestones added yet. Create your first personal goal above.',
      msDelBtn: 'Delete',
      msAddedMsg: 'Personal goal added and synced ✓',
      msEnterTitle: 'Please enter a goal title.',
      goalManageBtn: 'Edit goals',
      goalRevEyebrow: 'Monthly revenue',
      exportBtn: 'Export JSON',
      importBtn: 'Import JSON',
      goalCardEyebrow: 'Personal profit and growth goals',
      goalTargetLbl: 'Goal',
      goalMarginLbl: 'Target Margin',
      goalRoasLbl: 'Min ROAS',
      goalDailyLbl: 'Daily Orders',
      cloudSynced: 'Synced across devices ✓',
    },
    de: {
      presetsTitle: '1-Klick Rollen-Vorlagen',
      presetsSub: 'Passen Sie Design, Dichte, Typografie und Start-Tab mit einem Klick an.',
      previewLabel: 'LIVE-VORSCHAU',
      previewDefaultTitle: 'Ein klarer Blick auf Ihr Geschäft.',
      previewDefaultSub: 'Gewinnziel & Unit-Economics-Fokus',
      brandBadgeLbl: 'Workspace-Badge / Kürzel',
      brandBadgePh: 'z.B. AURELLIA HQ',
      customColorLbl: 'Eigene Markenfarbe (HEX)',
      sidebarLbl: 'Seitenleisten-Stil',
      densityLbl: 'Layout-Dichte',
      densities: { comfortable: 'Großzügig', balanced: 'Ausgewogen', compact: 'Kompakt' },
      fontLbl: 'Schrift & Zahlen',
      fonts: { sans: 'Modern Sans (DM Sans)', editorial: 'Editorial Serif', mono: 'Finanz-Monospace' },
      radiusLbl: 'Eckenradius',
      radii: { crisp: 'Kantig (6px)', soft: 'Weich (14px)', pill: 'Modern (20px)' },
      targetsTitle: 'Finanzielle Ziele & KI-Ton',
      targetRevLbl: 'Monatliches Umsatzziel',
      targetProfitLbl: 'Monatliches Gewinnziel',
      targetMarginLbl: 'Ziel-Nettomarge (%)',
      minRoasLbl: 'Mindest-ROAS (×)',
      targetDailyOrdersLbl: 'Tägliches Bestellziel',
      goalDeadlineLbl: 'Zieldatum',
      aiToneLbl: 'KI-Finanzcoach Tonalität',
      aiTones: { executive: 'Direkt & Executive', growth: 'Wachstum & Skalierung', conservative: 'Konservativ & Cash-Fokus' },
      navVisTitle: 'Seitenleiste aufräumen (Optionale Tabs ein-/ausblenden)',
      goalsCardTitle: 'Persönliche Ziele & Meilensteine (OKR)',
      goalsCardSub: 'Definieren Sie Umsatz-, Gewinn-, ROAS- oder Betriebsziele und verfolgen Sie den Fortschritt live in Ihrer Übersicht.',
      msTitleLbl: 'Ziel- / Meilenstein-Titel',
      msTitlePh: 'z.B. 25.000 € Monatsgewinn bei 24 % Marge erreichen',
      msTargetLbl: 'Zielwert / Notiz',
      msTargetPh: 'z.B. 25.000 € · 24 % Marge',
      msCatLbl: 'Kategorie',
      msCats: { revenue: 'Umsatz & Wachstum', profit: 'Gewinn & Marge', roas: 'Ads & ROAS', ops: 'Betrieb & Bestand' },
      msDueLbl: 'Zieldatum',
      msAddBtn: '+ Persönliches Ziel hinzufügen',
      msEmpty: 'Noch keine eigenen Meilensteine erstellt.',
      msDelBtn: 'Löschen',
      msAddedMsg: 'Persönliches Ziel gespeichert ✓',
      msEnterTitle: 'Bitte geben Sie einen Zieltitel ein.',
      goalManageBtn: 'Ziele bearbeiten',
      goalRevEyebrow: 'Monatlicher Umsatz',
      exportBtn: 'JSON exportieren',
      importBtn: 'JSON laden',
      goalCardEyebrow: 'Persönliche Gewinn- und Wachstumsziele',
      goalTargetLbl: 'Ziel',
      goalMarginLbl: 'Zielmarge',
      goalRoasLbl: 'Min ROAS',
      goalDailyLbl: 'Bestellungen/Tag',
      cloudSynced: 'In der Cloud gespeichert ✓',
    },
  };

  const I18N = {
    tr: {
      navPersonalize: 'Paneli Kişiselleştir',
      navCobuild: 'Bizimle Geliştir',
      navBenchmark: 'Sektör Kıyaslama',
      hubCobuild: 'Siz de Bizimle Geliştirin',
      hubBenchmark: 'Sektör Kıyaslama',
      hubPersonalize: 'Paneli Kişiselleştir',
      persEyebrow: 'Çalışma Alanı Özelleştirme',
      persTitle: 'Panelini kendine göre şekillendir.',
      persSub: 'Başlığı, vurgu rengini, açılış sekmesini ve görünür blokları markana uyarla.',
      identityTitle: 'Marka & Başlık Ayarları',
      companyTitleLbl: 'Özel Panel Başlığı',
      companyTitlePh: 'Örn. Aurelia Studio Yönetim Merkezi',
      companySubLbl: 'Alt Başlık / Slogan',
      companySubPh: 'Örn. Günlük kârlılık ve stok kontrolü',
      defaultPageLbl: 'Oturum Açıldığında Açılacak Varsayılan Sekme',
      pages: {
        overview: 'Genel bakış',
        'sku-profit': 'Ürünler & Katkı Kârı',
        finance: 'Gelir & gider',
        ads: 'Reklamlar & ROAS',
        tax: 'Vergi & Kasa',
        customers: 'Müşteriler',
        insights: 'Akıllı içgörüler',
        connections: 'Bağlantılar',
        reports: 'Raporlar',
        benchmark: 'Sektör Kıyaslama',
        plans: 'Plan & Abonelik',
      },
      themeTitle: 'Renk Teması',
      blocksTitle: 'Görünürlük & Gizlilik Seçenekleri',
      blocks: {
        showOverviewChart: 'Genel bakış finansal grafik ve metrik kartları',
        showOverviewInsight: 'Yapay zekâ işletme özeti kartı',
        showOverviewFocus: 'Odak görevler ve hızlı aksiyon alanı',
        showCustomerSummary: 'Müşteri sekmesi özet KPI şeridi',
        showAiBlocks: 'Çalışma alanı Yapay Zekâ öneri ve koç barları',
        showQuickAdd: 'Hızlı "+ İşlem ekle" butonunu göster',
        showProfitGoal: 'Genel bakışta Kişisel Kâr Hedefi çubuğunu göster',
        blurSensitiveAmounts: 'Sunum / Gizlilik Modu (Üzerine gelene kadar tutarları bulanıklaştır)',
      },
      savePrefs: 'Tercihleri Kaydet ve Uygula',
      resetPrefs: 'Varsayılana Sıfırla',
      prefsSaved: 'Kişiselleştirme ayarları kaydedildi ve anında uygulandı.',
      prefsReset: 'Varsayılan çalışma alanı görünümü geri yüklendi.',
      cobuildEyebrow: 'Otonom Topluluk Stüdyosu · Mekanik Türk Motoru',
      cobuildTitle: 'Sistemi birlikte büyütün, puan ve otomasyon kazanın.',
      cobuildSub: 'Mikro görevleri akran onayıyla doğrulayın, şablon paylaşın, AI asistanınızı kendi kurallarınızla eğitin ve kendi otomasyon kurallarınızı çalıştırın.',
      bonusBadge: 'Toplam Bonus Analiz:',
      subTabs: { tasks: 'Mikro Görevler', templates: 'Şablonlar', memory: 'Kurallarım', automations: 'Uyarılar ve otomasyon', qa: 'Soru yanıt ve yol haritası' },
      tasksTitle: 'Mikro Görevler (Tamamla & Analiz Kazan)',
      tasksSub: 'Her görev başlangıçta +5/+10 bonus kazandırır; akran onayından geçince +5 ekstra ödül daha eklenir.',
      taskDone: 'Tamamlandı',
      taskStart: 'Katkı Sağla',
      taskSubmit: 'Gönder & Ödülü Al',
      taskCancel: 'Kapat',
      taskPlaceholder: 'Kısa ve net yanıtınızı yazın (en az 10 karakter)...',
      taskShortErr: 'Lütfen ödül kazanmak için en az 10 karakterlik anlamlı bir yanıt yazın.',
      taskClaimedMsg: 'Katkınız kaydedildi ve akran onay havuzuna alındı!',
      peerTitle: 'Akran Onay Havuzu (Diğer Üyeleri Değerlendir, +2 Analiz Kazan)',
      peerSub: 'Diğer mağaza sahiplerinin katkılarını oylayın. 2 faydalı oy alan öneriler yönetici beklemeden otomatik onaylanır (+5 yazar bonusu).',
      peerEmpty: 'Şu anda değerlendirmenizi bekleyen açık topluluk katkısı yok.',
      peerHelpful: '✓ Faydalı (+2 Analiz)',
      peerNeedsWork: 'Geliştirilmeli (+2 Analiz)',
      peerVotedMsg: 'Değerlendirmeniz işlendi! Hesabınıza +2 bonus analiz eklendi.',
      tplTitle: 'Bir düzeni al, kendininkini ver',
      tplSub: 'Panel düzenini veya OPS’a verdiğin bir talimatı paylaş. Onu ilk kez kullanan her yeni üye sana 10 analiz hakkı kazandırır.',
      tplShareTitleLbl: 'Şablon Başlığı',
      tplShareTitlePh: 'Örn. Minimalist Zümrüt Kârlılık Düzeni',
      tplShareKindLbl: 'Tür',
      tplKinds: { layout: 'Panel Düzeni & Renk Teması', prompt: 'Özel AI İşletme Kuralı / Prompt' },
      tplShareDescLbl: 'Kısa Açıklama / Prompt İçeriği',
      tplShareDescPh: 'Ne işe yaradığını yazın (Mevcut Paneli Kişiselleştir ayarlarınız otomatik eklenir)...',
      tplPublishBtn: 'Toplulukla Paylaş',
      tplPublishedMsg: 'Şablonunuz pazaryerinde yayınlandı!',
      tplCloneBtn: 'Bana da uygula',
      tplClonedMsg: 'Şablon çalışma alanına uygulandı.',
      tplEmpty: 'Henüz paylaşılmış şablon yok. İlkini sen paylaşabilirsin.',
      memTitle: 'OPS’a kendi kuralını öğret',
      memSub: 'Yazdığın kural, hesabındaki bütün yapay zekâ analizlerinde uygulanır. Günde ilk üç kural birer analiz hakkı kazandırır.',
      memCtxLbl: 'Uygulama Alanı',
      memContexts: { general: 'Tüm AI Araçları (Genel)', pricing_optimizer: 'Fiyat & ROAS Hesabı', cohort_campaign: 'Müşteri Kampanya Dili', finance_audit: 'Finans & Gider Denetimi' },
      memRuleLbl: 'AI İçin Özel Düzeltme / Kuralınız',
      memRulePh: 'Örn. Kâr marjını hesaplarken mutlaka %18 kargo/iade payı düş, kampanya dilini samimi tut.',
      memSaveBtn: 'Kuralı Kaydet (+1 Analiz)',
      memSavedMsg: 'AI hafıza kuralı kaydedildi! Bundan sonraki AI yanıtlarınız buna göre şekillenecek.',
      memDeleteBtn: 'Sil',
      memEmpty: 'Henüz özel AI hafıza kuralınız yok.',
      autoTitle: 'Bir şey olduğunda haberin olsun',
      autoSub: 'Bir ölçü ve sınır seç, OPS senin için izlesin.',
      autoNameLbl: 'Kural Adı',
      autoNamePh: 'Örn. Düşük Kâr Marjı E-posta Uyarısı',
      autoMetricLbl: 'Eğer Şu Metrik',
      autoMetrics: { profit_margin: 'Katkı Kâr Marjı (%)', expenses_ratio: 'Gider / Gelir Oranı (%)', customer_count: 'Müşteri Sayısı', orders_count: 'Sipariş / İşlem Sayısı', low_stock: 'Düşük Stoklu Ürün Sayısı' },
      autoOpLbl: 'Koşul',
      autoThreshLbl: 'Eşik Değer',
      autoActLbl: 'O Halde Şunu Yap',
      autoActions: { email_alert: 'Bana E-posta Uyarısı Gönder', ai_price_audit: 'AI Marj & Fiyat Denetimi Başlat', vip_campaign_draft: 'VIP Geri Kazanım Taslağı Hazırla' },
      autoAddBtn: 'Otomasyon Kuralı Oluştur',
      autoRunBtn: 'Kuralları Şimdi Değerlendir & Çalıştır',
      autoActive: 'Aktif',
      autoPaused: 'Duraklatıldı',
      autoEmpty: 'Henüz otomasyon kuralınız yok.',
      qaTitle: 'Soru sor, yanıt ver',
      qaSub: 'Çözüm seçilen yanıt, yazan üyeye 5 analiz hakkı kazandırır.',
      qaAskTitlePh: 'Soru başlığı (Örn. Meta Ads + Shopify iade kesintisini nasıl takip ediyorsunuz?)',
      qaAskBodyPh: 'Sorunuzu kısaca açıklayın...',
      qaAskBtn: 'Soru Sor (+5 Analiz Ödüllü)',
      qaAnsPh: 'Çözüm önerinizi yazın (en az 10 karakter)...',
      qaAnsBtn: 'Yanıtla',
      qaAcceptBtn: '✓ Çözüm Olarak Onayla (+5 Ödül Ver)',
      qaSolved: 'Çözüldü ✓',
      qaOpen: 'Açık · +5 Ödül',
      roadmapTitle: 'Özellik Oylaması (Yol Haritası)',
      roadmapSub: 'Sıradaki geliştirmede görmek istediğiniz özelliği oylayın.',
      voteBtn: '+1 Oy Ver',
      votedBtn: 'Oylandı ✓',
      votesUnit: 'oy',
      feedbackTitle: 'Doğrudan Geri Bildirim & İstek Gönderin',
      feedbackCatLbl: 'Kategori',
      feedbackCats: { feature: 'Yeni Özellik Talebi', ux: 'Arayüz / Kullanım Kolaylığı', ai: 'Yapay Zekâ Kalitesi', beta_case: 'Doğrulanmış Vaka / +30 Gün Growth Başvurusu', bug: 'Hata Bildirimi' },
      feedbackRatingLbl: 'Deneyim Puanınız',
      feedbackTitleLbl: 'Konu Başlığı',
      feedbackTitlePh: 'Örn. Trendyol komisyon hesaplayıcısı eklensin',
      feedbackMsgLbl: 'Detaylar',
      feedbackMsgPh: 'Beklentilerinizi veya yaşadığınız durumu paylaşın...',
      feedbackSend: 'Geri Bildirimi Gönder',
      feedbackSent: 'Teşekkürler! Geri bildiriminiz kurucu ekibimize iletildi.',
      feedbackErr: 'Lütfen başlık ve en az 5 karakterlik mesaj girin.',
      authRequired: 'Bu işlemi kaydetmek için oturum açmanız gerekiyor.',
      sending: 'İşleniyor…',
      tasks: [
        { id: 'mt_ai_workflow', reward: 5, title: 'AI İş Akışı Değerlendirmesi', desc: 'OPS Asistanı veya Akıllı İçgörüler çıktısında hangi karar sorusu sizin işinizi en çok hızlandırır?' },
        { id: 'mt_integration_vote', reward: 5, title: 'Yeni Kanal / Pazaryeri İhtiyacı', desc: 'Shopify dışında bağlamak istediğiniz ilk satış kanalı veya reklam platformu hangisi ve neden?' },
        { id: 'mt_bug_ux_report', reward: 10, title: 'Kullanıcı Deneyimi & Hata Avı', desc: 'Panelde kafa karıştıran bir ifade, buton ya da yavaş hissettiren bir ekran fark ettiniz mi?' },
        { id: 'mt_layout_template', reward: 5, title: 'Rapor & Kart Yerleşimi Önerisi', desc: 'Sabah paneli açtığınızda en üstte tek bakışta görmek istediğiniz 3 metrik hangisi?' },
      ],
      roadmap: [
        { id: 'vote_trendyol', title: 'Trendyol & Hepsiburada Canlı Senkronizasyon', desc: 'Komisyon, kargo kesintisi ve iade oranlarını tek panelde birleştirin.' },
        { id: 'vote_meta_roas', title: 'Meta Ads & Google Ads Canlı ROAS Bağlantısı', desc: 'Gerçek reklam harcamasını ürün bazlı katkı kârıyla otomatik eşleştirin.' },
        { id: 'vote_auto_flows', title: 'Otomatik Müşteri E-posta & WhatsApp Akışları', desc: 'Sepet terk ve VIP geri kazanım kampanyalarını zamanlayıp otomatik gönderin.' },
        { id: 'vote_stock_alert', title: 'Akıllı Stok Tükenme & Sipariş Alarmı', desc: 'Satış hızına göre kritik eşiğe düşen SKU’lar için erken uyarı alın.' },
      ],
    },
    en: {
      navPersonalize: 'Customize Panel',
      navCobuild: 'Co-Build & Labs',
      navBenchmark: 'Benchmarks',
      hubCobuild: 'Co-Build & Automation',
      hubBenchmark: 'Peer Benchmarks',
      hubPersonalize: 'Customize Panel',
      persEyebrow: 'Workspace Personalization',
      persTitle: 'Tailor your dashboard to your workflow.',
      persSub: 'Customize your workspace title, accent theme, default landing tab, and visible cards.',
      identityTitle: 'Brand & Header Settings',
      companyTitleLbl: 'Custom Workspace Title',
      companyTitlePh: 'e.g. Aurelia Studio Command Center',
      companySubLbl: 'Subtitle / Tagline',
      companySubPh: 'e.g. Daily margin and inventory focus',
      defaultPageLbl: 'Default Tab After Sign-In',
      pages: {
        overview: 'Overview',
        'sku-profit': 'Products & Contribution Profit',
        finance: 'Revenue & expenses',
        ads: 'Ads & ROAS',
        tax: 'Tax & Vault',
        customers: 'Customers',
        insights: 'Smart insights',
        connections: 'Connections',
        reports: 'Reports',
        benchmark: 'Benchmarks',
        plans: 'Plan & Billing',
      },
      themeTitle: 'Accent Theme',
      blocksTitle: 'Visibility & Privacy Controls',
      blocks: {
        showOverviewChart: 'Overview financial chart & KPI strip',
        showOverviewInsight: 'AI Business Summary card',
        showOverviewFocus: 'Focus tasks & quick action area',
        showCustomerSummary: 'Customers tab KPI strip',
        showAiBlocks: 'Workspace AI advisor & coach bars',
        showQuickAdd: 'Show "+ Add transaction" button',
        showProfitGoal: 'Show Personal Monthly Profit Goal bar on Overview',
        blurSensitiveAmounts: 'Presentation / Privacy Blur (blur financial amounts until hover)',
      },
      savePrefs: 'Save & Apply Preferences',
      resetPrefs: 'Reset to Defaults',
      prefsSaved: 'Personalization settings saved and applied.',
      prefsReset: 'Default workspace layout restored.',
      cobuildEyebrow: 'Autonomous Community Studio · Mechanical Turk Engine',
      cobuildTitle: 'Co-build OPS, teach your AI, and automate.',
      cobuildSub: 'Peer-validate micro-tasks, share templates, train your store AI memory, build If-Then rules, and earn bonus analyses via Peer Q&A.',
      bonusBadge: 'Bonus Analyses Balance:',
      subTabs: { tasks: 'Micro-tasks', templates: 'Templates', memory: 'My rules', automations: 'Alerts and automation', qa: 'Q&A and roadmap' },
      tasksTitle: 'Micro-Tasks (Complete & Earn Analyses)',
      tasksSub: 'Earn +5/+10 instant bonus analyses, plus +5 extra once validated by 2 peers.',
      taskDone: 'Completed',
      taskStart: 'Contribute',
      taskSubmit: 'Submit & Claim Reward',
      taskCancel: 'Close',
      taskPlaceholder: 'Write a clear response (minimum 10 characters)...',
      taskShortErr: 'Please write at least 10 characters to claim your reward.',
      taskClaimedMsg: 'Contribution recorded and sent to the peer review queue!',
      peerTitle: 'Peer Review Queue (Validate Peers, Earn +2 Analyses)',
      peerSub: 'Review submissions from fellow merchants. Once 2 helpful votes are reached, the author automatically gets +5 bonus analyses.',
      peerEmpty: 'No open submissions waiting for peer review right now.',
      peerHelpful: '✓ Helpful (+2 Analyses)',
      peerNeedsWork: 'Needs Work (+2 Analyses)',
      peerVotedMsg: 'Peer vote recorded! +2 bonus analyses added to your account.',
      tplTitle: 'Take a layout, share your own',
      tplSub: 'Share your panel layout or an instruction you gave OPS. Each new member who uses it for the first time earns you 10 analyses.',
      tplShareTitleLbl: 'Template Title',
      tplShareTitlePh: 'e.g. Emerald Margin Focused Layout',
      tplShareKindLbl: 'Kind',
      tplKinds: { layout: 'Workspace Layout & Theme', prompt: 'Custom AI Prompt / Playbook' },
      tplShareDescLbl: 'Description / Prompt Content',
      tplShareDescPh: 'Describe what this template optimizes...',
      tplPublishBtn: 'Publish to Community',
      tplPublishedMsg: 'Template published to the marketplace!',
      tplCloneBtn: 'Use this',
      tplClonedMsg: 'Template applied to your workspace.',
      tplEmpty: 'No shared templates yet. You can share the first.',
      memTitle: 'Teach OPS your own rule',
      memSub: 'Your rule applies to every AI analysis in your account. The first three rules a day earn one analysis each.',
      memCtxLbl: 'Scope',
      memContexts: { general: 'All AI Tools (General)', pricing_optimizer: 'Pricing & ROAS Math', cohort_campaign: 'Customer Campaign Tone', finance_audit: 'Finance & Cost Audit' },
      memRuleLbl: 'Your Custom Rule / Correction for OPS AI',
      memRulePh: 'e.g. Always reserve 18% for shipping & returns when recommending discounts.',
      memSaveBtn: 'Save AI Rule (+1 Analysis)',
      memSavedMsg: 'AI memory rule saved! Future AI outputs will adapt to this preference.',
      memDeleteBtn: 'Remove',
      memEmpty: 'No custom AI rules saved yet.',
      autoTitle: 'Know when something happens',
      autoSub: 'Pick a measure and a limit, and OPS watches it for you.',
      autoNameLbl: 'Rule Name',
      autoNamePh: 'e.g. Low Margin Alert',
      autoMetricLbl: 'If Metric',
      autoMetrics: { profit_margin: 'Contribution Margin (%)', expenses_ratio: 'Expense Ratio (%)', customer_count: 'Customer Count', orders_count: 'Order / Entry Count', low_stock: 'Low-Stock SKU Count' },
      autoOpLbl: 'Operator',
      autoThreshLbl: 'Threshold',
      autoActLbl: 'Then Trigger Action',
      autoActions: { email_alert: 'Send Me Email Alert', ai_price_audit: 'Run AI Margin & Pricing Audit', vip_campaign_draft: 'Prepare VIP Win-Back Draft' },
      autoAddBtn: 'Create Rule',
      autoRunBtn: 'Evaluate & Run Rules Now',
      autoActive: 'Active',
      autoPaused: 'Paused',
      autoEmpty: 'No automation rules yet.',
      qaTitle: 'Ask and answer',
      qaSub: 'The answer picked as the solution earns its author 5 analyses.',
      qaAskTitlePh: 'Question title (e.g. How do you factor Meta Ads return rates?)',
      qaAskBodyPh: 'Add details...',
      qaAskBtn: 'Post Question (+5 Bounty)',
      qaAnsPh: 'Write your answer (min 10 characters)...',
      qaAnsBtn: 'Post Answer',
      qaAcceptBtn: '✓ Accept Solution (+5 Bounty)',
      qaSolved: 'Solved ✓',
      qaOpen: 'Open · +5 Bounty',
      roadmapTitle: 'Feature Voting (Public Roadmap)',
      roadmapSub: 'Vote for the capabilities you want us to prioritize next.',
      voteBtn: '+1 Vote',
      votedBtn: 'Voted ✓',
      votesUnit: 'votes',
      feedbackTitle: 'Direct Feedback & Feature Request',
      feedbackCatLbl: 'Category',
      feedbackCats: { feature: 'Feature Request', ux: 'UX / Usability', ai: 'AI Response Quality', beta_case: 'Verified Case Study (+30 Days Growth)', bug: 'Bug Report' },
      feedbackRatingLbl: 'Experience Rating',
      feedbackTitleLbl: 'Subject',
      feedbackTitlePh: 'e.g. Add automated supplier reorder thresholds',
      feedbackMsgLbl: 'Details',
      feedbackMsgPh: 'Tell us what would help your daily operations most...',
      feedbackSend: 'Send Feedback',
      feedbackSent: 'Thank you! Your feedback has been delivered to our team.',
      feedbackErr: 'Please enter a subject and a message (at least 5 characters).',
      authRequired: 'Please sign in to save your contribution.',
      sending: 'Working…',
      tasks: [
        { id: 'mt_ai_workflow', reward: 5, title: 'AI Decision Prompt Review', desc: 'Which business question inside Smart Insights or OPS Assistant saves you the most time?' },
        { id: 'mt_integration_vote', reward: 5, title: 'Next Sales or Ad Integration', desc: 'Beyond Shopify, which marketplace or ad channel do you want connected first and why?' },
        { id: 'mt_bug_ux_report', reward: 10, title: 'UX & Friction Hunt', desc: 'Did you notice any confusing label, button, or workflow step anywhere in the panel?' },
        { id: 'mt_layout_template', reward: 5, title: 'Morning Briefing Layout', desc: 'Which 3 metrics do you want to see at a glance right when opening the workspace?' },
      ],
      roadmap: [
        { id: 'vote_trendyol', title: 'Marketplace Commission & Payout Sync', desc: 'Track marketplace fees, returns, and net settlements in one place.' },
        { id: 'vote_meta_roas', title: 'Live Meta Ads & Google Ads ROAS Sync', desc: 'Match daily ad spend directly against net product margin.' },
        { id: 'vote_auto_flows', title: 'Scheduled Email & Messaging Campaigns', desc: 'Automatically trigger VIP and win-back flows on schedule.' },
        { id: 'vote_stock_alert', title: 'Smart Low-Stock & Reorder Alerts', desc: 'Get early warnings based on live velocity before SKUs sell out.' },
      ],
    },
    de: {
      navPersonalize: 'Panel anpassen',
      navCobuild: 'Mitgestalten',
      navBenchmark: 'Branchen-Check',
      hubCobuild: 'Mitgestalten & Automation',
      hubBenchmark: 'Branchen-Benchmark',
      hubPersonalize: 'Panel anpassen',
      persEyebrow: 'Arbeitsbereich-Anpassung',
      persTitle: 'Passen Sie Ihr Dashboard an.',
      persSub: 'Passen Sie Titel, Akzentfarbe, Start-Tab und sichtbare Blöcke an Ihre Marke an.',
      identityTitle: 'Marken- & Titel-Einstellungen',
      companyTitleLbl: 'Benutzerdefinierter Titel',
      companyTitlePh: 'z.B. Aurelia Studio Zentrale',
      companySubLbl: 'Untertitel / Slogan',
      companySubPh: 'z.B. Tägliche Margen- und Bestandskontrolle',
      defaultPageLbl: 'Standard-Tab nach Anmeldung',
      pages: { overview: 'Übersicht', 'sku-profit': 'Produkte & Gewinn', finance: 'Einnahmen & Ausgaben', ads: 'Werbung & ROAS', tax: 'Steuer & Reserve', customers: 'Kunden', insights: 'Smarte Einblicke', connections: 'Verbindungen', reports: 'Berichte', benchmark: 'Benchmark', plans: 'Tarif & Abo' },
      themeTitle: 'Farbthema',
      blocksTitle: 'Sichtbarkeit & Datenschutz',
      blocks: { showOverviewChart: 'Übersicht Finanzgrafik & Kennzahlen', showOverviewInsight: 'KI-Unternehmenszusammenfassung', showOverviewFocus: 'Fokus-Aufgaben & Schnellaktionen', showCustomerSummary: 'Kunden-Tab KPI-Leiste', showAiBlocks: 'KI-Assistent & Berater-Leisten', showQuickAdd: 'Schnell-Button "+ Transaktion hinzufügen" anzeigen', showProfitGoal: 'Monatliches Gewinnziel auf Übersicht anzeigen', blurSensitiveAmounts: 'Präsentations-Modus (Beträge bis Hover verschleiern)' },
      savePrefs: 'Einstellungen speichern',
      resetPrefs: 'Zurücksetzen',
      prefsSaved: 'Anpassungen gespeichert und direkt angewendet.',
      prefsReset: 'Standardansicht wurde wiederhergestellt.',
      cobuildEyebrow: 'Autonomes Community-Studio · Mechanical Turk Engine',
      cobuildTitle: 'Mitgestalten, KI trainieren & automatisieren.',
      cobuildSub: 'Mikro-Aufgaben per Peer-Review bestätigen, Templates teilen, KI-Regeln speichern und Wenn-Dann-Automationen ausführen.',
      bonusBadge: 'Bonus-Analysen:',
      subTabs: { tasks: 'Mikro-Aufgaben', templates: 'Vorlagen', memory: 'Meine Regeln', automations: 'Warnungen & Automation', qa: 'Fragen & Roadmap' },
      tasksTitle: 'Mikro-Aufgaben',
      tasksSub: 'Erhalten Sie +5/+10 Analysen sofort sowie +5 Bonus nach Peer-Freigabe.',
      taskDone: 'Erledigt',
      taskStart: 'Beitragen',
      taskSubmit: 'Absenden & Bonus erhalten',
      taskCancel: 'Schließen',
      taskPlaceholder: 'Kurze Antwort eingeben (mind. 10 Zeichen)...',
      taskShortErr: 'Bitte mindestens 10 Zeichen eingeben.',
      taskClaimedMsg: 'Beitrag gespeichert und zur Peer-Prüfung eingereicht!',
      peerTitle: 'Peer-Review-Warteschlange (+2 Analysen)',
      peerSub: 'Bewerten Sie Beiträge anderer Händler. Bei 2 hilfreichen Stimmen erhält der Autor automatisch +5 Analysen.',
      peerEmpty: 'Keine offenen Beiträge für Peer-Reviews.',
      peerHelpful: '✓ Hilfreich (+2)',
      peerNeedsWork: 'Überarbeiten (+2)',
      peerVotedMsg: 'Bewertung gespeichert! +2 Bonus-Analysen erhalten.',
      tplTitle: 'Übernimm ein Layout, teile deins',
      tplSub: 'Teile dein Layout oder eine Anweisung an OPS. Jedes Mitglied, das sie zum ersten Mal nutzt, bringt dir 10 Analysen.',
      tplShareTitleLbl: 'Titel',
      tplShareTitlePh: 'z.B. Smaragd Margen-Layout',
      tplShareKindLbl: 'Typ',
      tplKinds: { layout: 'Panel-Layout & Theme', prompt: 'KI-Prompt / Playbook' },
      tplShareDescLbl: 'Beschreibung',
      tplShareDescPh: 'Kurzbeschreibung...',
      tplPublishBtn: 'Veröffentlichen',
      tplPublishedMsg: 'Template veröffentlicht!',
      tplCloneBtn: 'Übernehmen',
      tplClonedMsg: 'Vorlage übernommen.',
      tplEmpty: 'Noch keine Vorlagen. Du kannst die erste teilen.',
      memTitle: 'Bring OPS deine Regel bei',
      memSub: 'Deine Regel gilt für alle KI-Analysen in deinem Konto. Die ersten drei Regeln am Tag bringen je eine Analyse.',
      memCtxLbl: 'Bereich',
      memContexts: { general: 'Alle KI-Tools', pricing_optimizer: 'Preis & ROAS', cohort_campaign: 'Kampagnen-Ton', finance_audit: 'Finanzprüfung' },
      memRuleLbl: 'Ihre KI-Regel / Korrektur',
      memRulePh: 'z.B. Immer 18% Versand-/Retourenpuffer einrechnen.',
      memSaveBtn: 'Regel speichern (+1)',
      memSavedMsg: 'KI-Regel gespeichert!',
      memDeleteBtn: 'Löschen',
      memEmpty: 'Noch keine Regeln gespeichert.',
      autoTitle: 'Erfahre, wenn etwas passiert',
      autoSub: 'Wähle eine Kennzahl und eine Grenze, OPS behält sie im Blick.',
      autoNameLbl: 'Regelname',
      autoNamePh: 'z.B. Niedrige Marge Alarm',
      autoMetricLbl: 'Wenn Kennzahl',
      autoMetrics: { profit_margin: 'Nettomarge (%)', expenses_ratio: 'Kostenquote (%)', customer_count: 'Kundenzahl', orders_count: 'Bestellungen', low_stock: 'Niedriger Bestand' },
      autoOpLbl: 'Operator',
      autoThreshLbl: 'Schwellenwert',
      autoActLbl: 'Dann Aktion',
      autoActions: { email_alert: 'E-Mail-Warnung senden', ai_price_audit: 'KI-Preisprüfung starten', vip_campaign_draft: 'VIP-Entwurf vorbereiten' },
      autoAddBtn: 'Regel erstellen',
      autoRunBtn: 'Regeln jetzt prüfen & ausführen',
      autoActive: 'Aktiv',
      autoPaused: 'Pausiert',
      autoEmpty: 'Noch keine Regeln.',
      qaTitle: 'Fragen und antworten',
      qaSub: 'Die als Lösung gewählte Antwort bringt 5 Analysen.',
      qaAskTitlePh: 'Fragetitel...',
      qaAskBodyPh: 'Details zur Frage...',
      qaAskBtn: 'Frage posten (+5 Bonus)',
      qaAnsPh: 'Ihre Antwort (mind. 10 Zeichen)...',
      qaAnsBtn: 'Antworten',
      qaAcceptBtn: '✓ Lösung akzeptieren (+5 Bonus)',
      qaSolved: 'Gelöst ✓',
      qaOpen: 'Offen · +5 Bonus',
      roadmapTitle: 'Feature-Abstimmung',
      roadmapSub: 'Stimmen Sie über die nächsten Features ab.',
      voteBtn: '+1 Stimme',
      votedBtn: 'Abgestimmt ✓',
      votesUnit: 'Stimmen',
      feedbackTitle: 'Direktes Feedback senden',
      feedbackCatLbl: 'Kategorie',
      feedbackCats: { feature: 'Funktionswunsch', ux: 'Bedienbarkeit', ai: 'KI-Qualität', beta_case: 'Verifizierte Case Study (+30 Tage Growth)', bug: 'Fehlerbericht' },
      feedbackRatingLbl: 'Bewertung',
      feedbackTitleLbl: 'Betreff',
      feedbackTitlePh: 'Betreff...',
      feedbackMsgLbl: 'Nachricht',
      feedbackMsgPh: 'Details...',
      feedbackSend: 'Senden',
      feedbackSent: 'Vielen Dank! Feedback gesendet.',
      feedbackErr: 'Bitte Betreff und Nachricht eingeben.',
      authRequired: 'Bitte melden Sie sich an.',
      sending: 'Wird gesendet…',
      tasks: [
        { id: 'mt_ai_workflow', reward: 5, title: 'KI-Workflow-Feedback', desc: 'Welche Frage im KI-Assistenten spart Ihnen die meiste Zeit?' },
        { id: 'mt_integration_vote', reward: 5, title: 'Nächste Integration', desc: 'Welchen Marktplatz möchten Sie neben Shopify zuerst verbinden?' },
        { id: 'mt_bug_ux_report', reward: 10, title: 'UX- & Fehler-Check', desc: 'Ist Ihnen im Panel ein unklarer Schritt aufgefallen?' },
        { id: 'mt_layout_template', reward: 5, title: 'Morgen-Briefing Layout', desc: 'Welche 3 Kennzahlen möchten Sie ganz oben sehen?' },
      ],
      roadmap: [
        { id: 'vote_trendyol', title: 'Marktplatz-Gebühren-Sync', desc: 'Provisionen zentral verfolgen.' },
        { id: 'vote_meta_roas', title: 'Live Meta & Google Ads ROAS Sync', desc: 'Werbeausgaben der Produktmarge gegenüberstellen.' },
        { id: 'vote_auto_flows', title: 'Automatisierte E-Mail-Flows', desc: 'VIP-Kampagnen zeitgesteuert versenden.' },
        { id: 'vote_stock_alert', title: 'Smarte Bestands-Alarme', desc: 'Frühwarnung bei niedrigem Bestand.' },
      ],
    },
  };

  function getLangKey() {
    const k = localStorage.getItem('ops-language') || 'tr';
    return I18N[k] ? k : 'tr';
  }
  function t() {
    return I18N[getLangKey()];
  }
  function tr3(tr, en, de) {
    return ({ tr, en, de })[getLangKey()] || tr;
  }
  function getToken() {
    try {
      return (typeof window.opsAuthToken === 'function' && window.opsAuthToken()) || sessionStorage.getItem('ops_account_session') || localStorage.getItem('ops_token') || '';
    } catch { return ''; }
  }
  function getCurrentEmail() {
    try {
      // The account this tab is signed in to; the list of saved accounts can start with another one.
      const who = window.opsAccountOf ? String(window.opsAccountOf(getToken()) || '').toLowerCase() : '';
      if (who.includes('@')) return who;
      const saved = JSON.parse(localStorage.getItem('ops_saved_accounts') || '[]');
      if (Array.isArray(saved) && saved[0] && saved[0].email) return saved[0].email.toLowerCase();
    } catch {}
    return 'guest';
  }
  function prefsKey() {
    return STORAGE_PREFIX + getCurrentEmail();
  }
  // An empty or non-positive goal field means "not set", never a made-up default.
  function goalInput(sec, id) {
    const n = Number(sec.querySelector(id)?.value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function loadPrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(prefsKey()) || '{}');
      const out = { ...DEFAULT_PREFS, ...(raw && typeof raw === 'object' ? raw : {}) };
      if (out.defaultPage === 'ledger') out.defaultPage = 'finance';
      return out;
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }
  function savePrefs(p, pushCloud) {
    try {
      localStorage.setItem(prefsKey(), JSON.stringify(p));
    } catch {}
    if (pushCloud !== false && getToken()) {
      apiCall('/cobuild/preferences', { prefs: p }).catch(() => {});
    }
  }
  async function syncCloudPrefs() {
    if (!getToken()) return;
    try {
      const d = await apiCall('/cobuild/preferences');
      if (d && d.prefs && typeof d.prefs === 'object' && Object.keys(d.prefs).length) {
        const merged = { ...DEFAULT_PREFS, ...d.prefs };
        savePrefs(merged, false);
        applyPrefs(merged);
        renderPersonalizeSection();
      }
    } catch {}
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function apiCall(path, body, method) {
    const tok = getToken();
    if (!tok) throw new Error(t().authRequired);
    const r = await (window.opsFetch || fetch)(`${API_BASE}${path}`, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers: {
        Authorization: `Bearer ${tok}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (window.opsSameAccount && !window.opsSameAccount(tok, getToken())) throw new Error('account_changed');
    if (!r.ok) throw new Error(d.detail || t().authRequired);
    return d;
  }

  function injectStyles() {
    if (document.getElementById('ops-cobuild-styles')) return;
    const style = document.createElement('style');
    style.id = 'ops-cobuild-styles';
    style.textContent = `
      .ops-cb-wrap{max-width:1060px;display:grid;grid-template-columns:minmax(0,1fr);gap:18px}
      .ops-cb-hero{background:linear-gradient(135deg,#181510 0%,#2b2416 100%);color:#fbf8f0;border-radius:24px;padding:24px 28px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;box-shadow:0 16px 36px rgba(20,18,13,.12)}
      .ops-cb-eyebrow{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--ops-accent,#e8b84b);font-weight:700;margin-bottom:6px}
      .ops-cb-hero h2{margin:0 0 6px;font-size:23px;line-height:1.2}
      .ops-cb-hero p{margin:0;color:#d6ceb8;font-size:13.5px;max-width:650px;line-height:1.5}
      .ops-cb-pill{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);border-radius:20px;padding:12px 18px;text-align:right}
      .ops-cb-pill span{display:block;font-size:11px;color:#d6ceb8;margin-bottom:2px}
      .ops-cb-pill strong{font-size:22px;color:var(--ops-accent,#e8b84b)}
      .ops-cb-subtabs{display:flex;gap:8px;flex-wrap:wrap;background:var(--od-well,#f5f1e7);padding:6px;border-radius:999px;border:1px solid var(--od-line,#e7e1d5)}
      .ops-cb-subtab{border:none;background:transparent;color:var(--ops-muted,#5a5347);font:inherit;font-size:12.5px;font-weight:700;padding:9px 16px;border-radius:999px;cursor:pointer;transition:all .18s}
      .ops-cb-subtab.active{background:#171510;color:#fff}
      .ops-cb-card{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e7e1d5);border-radius:20px;padding:22px 24px}
      .ops-cb-card h3{margin:0 0 6px;font-size:16px;color:var(--ops-ink,#171510)}
      .ops-cb-muted{margin:0 0 14px;font-size:13px;color:var(--ops-muted,#6e675b);line-height:1.45}
      .ops-cb-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
      .ops-cb-field{display:grid;gap:6px;margin-bottom:12px}
      .ops-cb-field label{font-size:12px;font-weight:600;color:var(--ops-ink,#4a443b)}
      .ops-cb-field input,.ops-cb-field select,.ops-cb-field textarea{width:100%;box-sizing:border-box;padding:10px 14px;border:1px solid var(--od-line,#d9d1c2);border-radius:14px;font:inherit;font-size:13.5px;background:var(--od-well,#fcfbf8);color:var(--ops-ink,#171510)}
      .ops-cb-swatches{display:flex;gap:10px;flex-wrap:wrap}
      .ops-cb-swatch{display:flex;align-items:center;gap:8px;padding:9px 16px;border-radius:999px;border:1.5px solid var(--od-line,#dfd7c8);background:var(--ops-surface,#fff);cursor:pointer;font-size:13px;font-weight:600;color:var(--ops-ink,#171510);transition:all .18s}
      .ops-cb-swatch.active{border-color:var(--ops-accent,#e8b84b);background:var(--ops-accent-soft,#fbf6e9);box-shadow:0 4px 12px rgba(0,0,0,.06)}
      .ops-cb-dot{width:14px;height:14px;border-radius:50%;display:inline-block}
      .ops-cb-toggle-list{display:grid;gap:10px}
      .ops-cb-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border:1px solid var(--od-line,#eee8db);border-radius:14px;background:var(--od-well,#faf8f3);font-size:13.5px;cursor:pointer}
      .ops-cb-toggle input{width:18px;height:18px;accent-color:var(--ops-accent,#e8b84b);cursor:pointer}
      .ops-cb-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}
      .ops-cb-btn{padding:10px 18px;border-radius:999px;border:none;font:inherit;font-size:13px;font-weight:700;cursor:pointer;background:var(--ops-accent,#e8b84b);color:var(--ops-accent-ink,#14120d);transition:all .18s ease}
      .ops-cb-btn:hover{filter:brightness(.96);transform:translateY(-1px)}
      .ops-cb-btn-ghost{padding:10px 16px;border-radius:999px;border:1px solid var(--od-line,#d9d1c2);background:var(--ops-surface,#fff);color:var(--ops-ink,#3d372e);font:inherit;font-size:13px;font-weight:600;cursor:pointer;transition:all .18s ease}
      .ops-cb-btn-sm{padding:7px 14px;font-size:12px;border-radius:999px}
      .ops-cb-msg{padding:10px 14px;border-radius:14px;font-size:13px;margin-top:10px}
      .ops-cb-msg.ok{background:var(--od-wash-positive,#edf7ed);color:var(--ops-positive,#1b5e20);border:1px solid var(--od-edge-positive,#c3e6cb)}
      .ops-cb-msg.err{background:var(--od-wash-negative,#fdf2f2);color:var(--ops-negative,#9b1c1c);border:1px solid var(--od-edge-negative,#f5c6cb)}
      .ops-mt-card{border:1px solid var(--od-line,#e7e1d5);border-radius:18px;padding:16px 18px;background:var(--od-well,#fcfbf8);display:grid;gap:10px}
      .ops-mt-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
      .ops-mt-top h4{margin:0;font-size:14.5px;color:var(--ops-ink,#171510)}
      .ops-mt-reward{padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:700;background:var(--ops-accent-soft,#fbf6e9);color:var(--od-accent-text,#5c4514);border:1px solid var(--ops-accent-border,#ebd8a4);white-space:nowrap}
      .ops-mt-desc{margin:0;font-size:13px;color:var(--ops-muted,#5e574c);line-height:1.45}
      .ops-mt-form{display:grid;gap:8px;padding-top:6px;border-top:1px dashed var(--od-line,#e2dac9)}
      .ops-vote-row{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:12px 14px;border:1px solid var(--od-line,#ebe4d7);border-radius:12px;background:var(--od-well,#fcfbf8);flex-wrap:wrap}
      .ops-vote-row h4{margin:0 0 3px;font-size:14px;color:var(--ops-ink,#171510)}
      .ops-vote-row p{margin:0;font-size:12.5px;color:var(--ops-muted,#665f53)}
      .ops-vote-ctrl{display:flex;align-items:center;gap:10px;flex-shrink:0}
      .ops-vote-count{font-size:12.5px;font-weight:700;color:var(--ops-muted,#5a5347);min-width:48px;text-align:right}
      .ops-stars{display:flex;gap:6px}
      .ops-star{width:34px;height:34px;border-radius:9px;border:1px solid var(--od-line,#dfd7c8);background:var(--ops-surface,#fff);cursor:pointer;font-size:16px;color:#a09788;display:grid;place-items:center}
      .ops-star.on{background:var(--ops-accent-soft,#fbf6e9);border-color:var(--ops-accent,#e8b84b);color:var(--od-accent-text,#c28715)}
      .ops-qa-item{border:1px solid var(--od-line,#e7e1d5);border-radius:14px;padding:15px 16px;background:var(--od-well,#fcfbf8);display:grid;gap:10px}
      .ops-qa-ans{padding:10px 12px;border-radius:10px;background:var(--ops-surface,#fff);border:1px solid var(--od-line,#ece5d8);font-size:13px;display:grid;gap:6px}
      .ops-qa-ans.accepted{border-color:#74b384;background:var(--od-wash-positive,#f0f9f2)}
      .ops-p-preview{display:grid;grid-template-columns:180px 1fr;border-radius:16px;overflow:hidden;border:1px solid var(--od-line,#e2d9ca);background:var(--od-well,#f8f7f4);box-shadow:0 12px 30px rgba(23,21,16,.08)}
      .ops-p-pv-side{padding:14px;color:#e6dfd2;display:grid;gap:8px;align-content:start}
      .ops-p-pv-nav{padding:7px 10px;border-radius:7px;font-size:11.5px;font-weight:600;opacity:.75}
      .ops-p-pv-nav.on{opacity:1;color:#fff}
      .ops-p-pv-main{padding:16px;display:grid;gap:10px;background:var(--ops-surface,#fff)}
      .ops-p-preset-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-top:12px}
      .ops-p-preset{text-align:left;padding:13px 14px;border-radius:12px;border:1.5px solid var(--od-line,#e3dbce);background:var(--od-well,#fcfbf8);cursor:pointer;display:grid;gap:4px;transition:all .15s}
      .ops-p-preset:hover{border-color:var(--ops-accent,#e8b84b);background:var(--ops-accent-soft,#fbf6e9);transform:translateY(-1px)}
      .ops-p-preset strong{font-size:13.5px;color:var(--ops-ink,#171510)}
      .ops-p-preset small{font-size:12px;color:var(--ops-muted,#6f675b);line-height:1.45}
      .ops-p-chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
      .ops-p-chip{padding:7px 12px;border-radius:99px;border:1.5px solid var(--od-line,#dfd7c8);background:var(--ops-surface,#fff);font-size:12.5px;font-weight:600;color:var(--ops-ink,#2c2821);cursor:pointer}
      .ops-p-chip.active{border-color:var(--ops-accent,#e8b84b);background:var(--ops-accent-soft,#fbf6e9);color:var(--ops-ink,#171510)}
      .ops-p-goal-card{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e6dfd2);border-radius:14px;padding:15px 18px;margin-bottom:16px;display:grid;gap:12px}
      .ops-p-goal-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
      .ops-p-goal-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
      .ops-p-goal-box{background:var(--od-well,#fcfbf8);border:1px solid var(--od-line,#ece5d8);border-radius:11px;padding:10px 12px;display:grid;gap:6px}
      .ops-p-goal-track{height:8px;border-radius:99px;background:var(--od-well,#efeae0);overflow:hidden}
      .ops-p-goal-fill{height:100%;border-radius:99px;transition:width .35s ease}
      .ops-ms-list{display:grid;gap:10px;margin-top:14px}
      .ops-ms-row{display:grid;gap:8px;padding:12px 14px;border:1px solid var(--od-line,#ebe4d7);border-radius:12px;background:var(--od-well,#fcfbf8)}
      .ops-ms-row.done{background:var(--od-wash-positive,#f2faf4);border-color:var(--od-edge-positive,#bfe3c7)}
      .ops-ms-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
      .ops-ms-title{display:flex;align-items:center;gap:8px;font-weight:700;font-size:13.5px;color:var(--ops-ink,#171510)}
      .ops-ms-title input[type="checkbox"]{width:17px;height:17px;accent-color:var(--ops-accent,#e8b84b);cursor:pointer}
      .ops-ms-row.done .ops-ms-name{text-decoration:line-through;color:var(--ops-muted,#5a6c5e)}
      @media(max-width:650px){.ops-p-preview{grid-template-columns:1fr}}
      @media(max-width:650px){
        .ops-cb-hero{padding:18px 16px}
        .ops-cb-hero h2{font-size:19px}
        .ops-cb-pill{width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center}
        .ops-cb-subtabs{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none}
        .ops-cb-subtabs::-webkit-scrollbar{display:none}
        .ops-cb-subtab{white-space:nowrap;flex:0 0 auto;padding:8px 11px;font-size:12px}
        .ops-cb-card{padding:16px 14px;min-width:0}
        .ops-cb-grid2{grid-template-columns:1fr}
        .ops-vote-row{flex-direction:column;align-items:flex-start}
        .ops-vote-ctrl{width:100%;justify-content:space-between}
        #cobuild input,#personalize input,#benchmark input{min-width:0!important}
      }
    `;
    document.head.appendChild(style);
  }

  let origTitle = null;
  let origSub = null;
  let origBrandEyebrow = null;
  function applyPrefs(prefs) {
    const p = { ...DEFAULT_PREFS, ...(prefs || {}) };
    const theme = resolveTheme(p);
    const side = SIDEBAR_THEMES[p.sidebarStyle] || SIDEBAR_THEMES.obsidian;
    const rad = p.radiusStyle === 'crisp' ? '6px' : p.radiusStyle === 'pill' ? '20px' : '14px';
    const densityCss = p.density === 'compact'
      ? `.content{padding:24px 28px 50px}.card.stat{padding:14px}.card.panel{padding:16px}.table th,.table td{padding:9px 10px;font-size:13px}`
      : p.density === 'comfortable'
        ? `.content{padding:44px 48px 80px}.card.stat{padding:24px}.card.panel{padding:28px}.stats{gap:20px}`
        : '';
    const fontCss = p.fontStyle === 'editorial'
      ? `#overview .heading h1,.heading h1{font-family:'Instrument Serif',Georgia,serif!important;font-weight:400;letter-spacing:-.025em;font-size:clamp(32px,3.6vw,44px)}`
      : p.fontStyle === 'mono'
        ? `.stat .value,.table td,.amount,#mk-profit{font-family:ui-monospace,'SFMono-Regular',Menlo,monospace!important;font-variant-numeric:tabular-nums!important;letter-spacing:-.03em}`
        : '';
    const blurCss = p.blurSensitiveAmounts
      ? `#revenue,#expenses,#profit,.amount,#transactions td:nth-child(4),[data-fx-try],#ops-pers-goal-val{filter:blur(7px);transition:filter .18s ease;cursor:pointer}#revenue:hover,#expenses:hover,#profit:hover,.amount:hover,#transactions td:nth-child(4):hover,[data-fx-try]:hover,#ops-pers-goal-val:hover{filter:none}`
      : '';

    document.documentElement.style.setProperty('--ops-accent', theme.accent);
    document.documentElement.style.setProperty('--ops-accent-soft', theme.soft);
    document.documentElement.style.setProperty('--ops-accent-border', theme.border);
    document.documentElement.style.setProperty('--ops-accent-ink', theme.textOnAccent);

    let dynStyle = document.getElementById('ops-personalize-css');
    if (!dynStyle) {
      dynStyle = document.createElement('style');
      dynStyle.id = 'ops-personalize-css';
      document.head.appendChild(dynStyle);
    }
    const isExp2 = document.body.classList.contains('exp2-active');
    if (isExp2) {
      dynStyle.textContent = `
        body.exp2-active{--ops-gold:${theme.accent};--ops-radius:${rad}}
        ${blurCss}
      `;
    } else {
      dynStyle.textContent = `
        body>aside{background:${side.bg}}
        aside .side-bottom{border-color:${side.border}}
        aside .nav button.active,aside .nav button:hover,.nav button.active,.nav [data-page].active{background:${side.active};box-shadow:inset 3px 0 ${theme.accent};color:${theme.accent}}
        aside .nav button.active i,.nav button.active i{color:${theme.accent}}
        .card,.stat,.panel,.ops-cb-card{border-radius:${rad}}
        .primary,.btn-gold,.ops-btn-gold,.ops-cb-btn{background:${theme.accent};color:${theme.textOnAccent}}
        .eyebrow{color:${theme.accentDark || theme.accent}}
        ${densityCss}
        ${fontCss}
        ${blurCss}
      `;
    }

    const h1 = document.querySelector('#overview .heading h1');
    const sub = document.querySelector('#overview .heading p.muted, #overview .heading .muted');
    const eye = document.querySelector('#overview .heading .eyebrow');
    if (h1) {
      if (origTitle === null) origTitle = h1.textContent;
      h1.textContent = p.companyTitle && p.companyTitle.trim() ? p.companyTitle.trim() : origTitle;
    }
    if (sub) {
      if (origSub === null) origSub = sub.textContent;
      sub.textContent = p.companySubtitle && p.companySubtitle.trim() ? p.companySubtitle.trim() : origSub;
    }
    if (eye) {
      if (origBrandEyebrow === null) origBrandEyebrow = eye.textContent;
      eye.textContent = p.brandBadge && p.brandBadge.trim() ? p.brandBadge.trim().toUpperCase() : origBrandEyebrow;
    }

    const setVis = (selectors, show) => {
      selectors.forEach((sel) => {
        document.querySelectorAll(sel).forEach((el) => {
          el.style.display = show ? '' : 'none';
        });
      });
    };
    setVis(['#overview .grid'], p.showOverviewChart !== false);
    setVis(['#overview .insight', '#overview .ops-insight-card'], p.showOverviewInsight !== false);
    setVis(['#overview .bottom'], p.showOverviewFocus !== false);
    setVis(['#customers .ops-cust-kpis', '#customers .kpis'], p.showCustomerSummary !== false);
    setVis(['.ops-ai-panel', '.ops-ai-box', '.ops-ai-card', '#ops-overview-ai', '#ops-cust-ai', '#ops-insights-ai'], p.showAiBlocks !== false);
    setVis(['#overview .add', '#finance .add'], p.showQuickAdd !== false);

    if (!(window.opsTeamAccess && window.opsTeamAccess.is_team_member)) {
      const hidden = new Set(Array.isArray(p.hiddenPages) ? p.hiddenPages : []);
      document.querySelectorAll('aside nav.nav button[data-page]').forEach((btn) => {
        const pg = btn.dataset.page || '';
        if (pg === 'overview' || pg === 'personalize') {
          btn.style.display = '';
        } else {
          btn.style.display = hidden.has(pg) ? 'none' : '';
        }
      });
    }

    renderGoalCard(p, theme);
  }

  function renderGoalCard(p, theme) {
    // Personal Monthly Net Profit Goal Card on Overview
    const overviewSec = document.getElementById('overview');
    const statsEl = overviewSec?.querySelector('.stats');
    if (overviewSec && statsEl) {
      let goalCard = document.getElementById('ops-pers-goal-bar');
      if (p.showProfitGoal === false) {
        if (goalCard) goalCard.remove();
      } else {
        if (!goalCard) {
          goalCard = document.createElement('div');
          goalCard.id = 'ops-pers-goal-bar';
          goalCard.className = 'ops-p-goal-card';
          statsEl.before(goalCard);
        }
        const pc = PERS_COPY[getLangKey()] || PERS_COPY.tr;
        const targetProfit = Number(p.targetMonthlyProfit) || 0;
        const targetRev = Number(p.targetMonthlyRevenue) || 0;
        const live = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot() : null;
        const isLive = Boolean(live && live.connected && live.pnl);
        // The synced window can be longer than a month; a monthly goal needs the monthly average then.
        const liveDays = isLive ? Math.round(Number(live.sales_window_days) || 30) : 0;
        const toMonth = liveDays > 30 ? 30 / liveDays : 1;
        let curRev = null;
        let curProfit = null;
        let beforeAds = false;
        let ledgerCur = null, leftOut = 0;
        if (isLive) {
          const known = (v) => (v === null || v === undefined || !isFinite(Number(v)) ? null : Number(v) * toMonth);
          curRev = known(live.pnl.net_sales);
          beforeAds = known(live.pnl.net_profit) === null && known(live.pnl.profit_before_ads) !== null;
          curProfit = known(live.pnl.net_profit ?? live.pnl.profit_before_ads);
        } else if (typeof window.opsGetLedgerItems === 'function' && window.opsGetLedgerItems().length) {
          // Amounts in different currencies are never added up: lira if there are any, else the most used one.
          const all = window.opsGetLedgerItems(), codes = all.map((x) => String(x.currency || 'TRY').toUpperCase());
          const used = (c) => codes.filter((x) => x === c).length;
          ledgerCur = codes.includes('TRY') ? 'TRY' : [...new Set(codes)].sort().reduce((a, c) => (used(c) > used(a) ? c : a));
          const its = all.filter((x, i) => codes[i] === ledgerCur);
          leftOut = all.length - its.length;
          const inc = its.filter((x) => x.type === 'income').reduce((a, x) => a + Number(x.amount || 0), 0);
          const out = its.filter((x) => x.type === 'expense').reduce((a, x) => a + Number(x.amount || 0), 0);
          curRev = inc;
          curProfit = inc - out;
        }
        const goalPct = (cur, target) => (target > 0 && cur !== null ? Math.max(0, Math.min(100, Math.round((cur / target) * 100))) : null);
        const pctRev = goalPct(curRev, targetRev);
        const pctProfit = goalPct(curProfit, targetProfit);
        const lang3 = (tr, en, de) => ({ tr, en, de })[getLangKey()] || tr;
        const goalsArr = Array.isArray(p.customGoals) ? p.customGoals : [];
        const fmtMoney = (n) => (isLive && window.opsFx && typeof window.opsFx.format === 'function')
          ? window.opsFx.format(n, live.currency || 'TRY')
          : (window.opsFx && typeof window.opsFx.format === 'function')
          ? window.opsFx.format(n, ledgerCur || window.opsFx.currency())
          : `${Math.round(n).toLocaleString()} TRY`;
        const goalLine = (cur, target, pct) => {
          const now = cur === null ? lang3('Henüz veri yok', 'No data yet', 'Noch keine Daten') : fmtMoney(cur);
          return target > 0
            ? `${now} / ${fmtMoney(target)}${pct === null ? '' : lang3(` (%${pct})`, ` (${pct}%)`, ` (${pct} %)`)}${cur !== null && cur < target ? lang3(`. Kalan ${fmtMoney(target - cur)}`, `. ${fmtMoney(target - cur)} to go`, `. Noch ${fmtMoney(target - cur)}`) : ''}`
            : `${now}. ${lang3('Hedef belirlenmedi', 'No goal set', 'Kein Ziel festgelegt')}`;
        };
        goalCard.innerHTML = `
          <div class="ops-p-goal-top">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span class="ops-p-goal-title">${esc(pc.goalCardEyebrow)}${p.brandBadge ? ` · ${esc(p.brandBadge)}` : ''}</span>
              ${p.goalDeadline ? `<span class="ops-mt-reward">${esc(p.goalDeadline)}</span>` : ''}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:11.5px;font-weight:700">
              ${liveDays ? `<span class="ops-mt-reward">${esc(liveDays > 30 ? lang3(`Son ${liveDays} günün aylık ortalaması`, `Monthly average of the last ${liveDays} days`, `Monatsdurchschnitt der letzten ${liveDays} Tage`) : lang3(`Son ${liveDays} gün`, `Last ${liveDays} days`, `Letzte ${liveDays} Tage`))}</span>` : ''}
              ${p.targetMarginPct ? `<span class="ops-mt-reward">${esc(pc.goalMarginLbl)}: ${esc(lang3(`%${p.targetMarginPct}`, `${p.targetMarginPct}%`, `${p.targetMarginPct} %`))}</span>` : ''}
              ${p.minRoasThreshold ? `<span class="ops-mt-reward">${esc(pc.goalRoasLbl)}: ${esc(p.minRoasThreshold)}×</span>` : ''}
              ${p.targetDailyOrders ? `<span class="ops-mt-reward">${esc(pc.goalDailyLbl)}: ${esc(p.targetDailyOrders)}${lang3('/gün', '/day', '/Tag')}</span>` : ''}
              <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-pers-manage-goals">${esc(pc.goalManageBtn)}</button>
            </div>
          </div>
          <div class="ops-p-goal-grid">
            <div class="ops-p-goal-box">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.08em;color:var(--ops-muted,#786f60)">${esc(pc.goalRevEyebrow)}</div>
              <div style="font-size:13px;font-weight:700;color:var(--ops-ink,#171510)">${esc(goalLine(curRev, targetRev, pctRev))}</div>
              <div class="ops-p-goal-track"><div class="ops-p-goal-fill" style="width:${pctRev || 0}%;background:${theme.accentDark || theme.accent}"></div></div>
            </div>
            <div class="ops-p-goal-box">
              <div style="font-size:10.5px;font-weight:700;letter-spacing:.08em;color:var(--ops-muted,#786f60)">${esc(beforeAds ? lang3('Aylık kâr, reklam gideri düşülmeden', 'Monthly profit before ad spend', 'Monatsgewinn vor Werbekosten') : lang3('Aylık kâr', 'Monthly profit', 'Monatsgewinn'))}</div>
              <div style="font-size:13px;font-weight:700;color:var(--ops-ink,#171510)" id="ops-pers-goal-val">${esc(goalLine(curProfit, targetProfit, pctProfit))}</div>
              <div class="ops-p-goal-track"><div class="ops-p-goal-fill" style="width:${pctProfit || 0}%;background:${theme.accent}"></div></div>
            </div>
          </div>
          ${leftOut ? `<p class="ops-p-goal-left" style="margin:0;font-size:12.5px;color:var(--ops-muted,#786f60)">${esc(lang3(`${leftOut} kayıt başka para biriminde, bu toplama girmedi.`, `${leftOut} records in another currency are not in this total.`, `${leftOut} Buchungen in anderer Währung sind nicht enthalten.`))}</p>` : ''}
          ${goalsArr.length ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${goalsArr.slice(0, 4).map((g) => `
                <span class="ops-mt-reward" style="${g.done ? 'background:var(--od-wash-positive,#eef7f0);border-color:var(--od-edge-positive,#bfe3c7);color:var(--ops-positive,#1f512c)' : ''}">
                  ${g.done ? '✓ ' : '◎ '}${esc(g.title)} · %${esc(g.done ? 100 : (g.progressPct || 0))}
                </span>
              `).join('')}
            </div>
          ` : ''}
        `;
        const mgBtn = goalCard.querySelector('#ops-pers-manage-goals');
        if (mgBtn) {
          mgBtn.onclick = () => {
            if (typeof window.go === 'function') window.go('personalize');
            setTimeout(() => {
              document.getElementById('ops-p-goals-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);
          };
        }
      }
    }
  }

  let lastAppliedLandingFor = '';
  function maybeApplyDefaultLanding(force) {
    const email = getCurrentEmail();
    if (!email || email === 'guest') return;
    if (!force && lastAppliedLandingFor === email) return;
    const p = loadPrefs();
    lastAppliedLandingFor = email;
    if (p.defaultPage && p.defaultPage !== 'overview' && (!location.hash || location.hash === '#')) {
      const targetBtn = document.querySelector(`[data-page="${p.defaultPage}"]`);
      if (targetBtn && typeof window.go === 'function') window.go(p.defaultPage);
    }
  }

  const state = {
    subTab: 'tasks',
    activeTaskId: '',
    selectedRating: 5,
    summary: { completed_tasks: [], votes: {}, my_votes: [], bonus_analyses: 0 },
    peerQueue: [],
    templates: [],
    memories: [],
    automations: [],
    questions: [],
    benchmark: null,
    benchmarkFailed: false,
    toolsLoaded: false,
    bmNotice: null,
    notice: null,
  };
  const BLANK_DATA = JSON.stringify(state);
  let dataOwner = null;
  // Before the answer arrives the screen says so. It must not claim "not participating" or show zero points.
  const waitingHtml = () => `<div class="card panel" role="status" aria-busy="true"><p>${esc(tr3('Verilerin getiriliyor…', 'Getting your data…', 'Ihre Daten werden geladen…'))}</p>
    <div class="exp2-skeleton" style="width:46%"></div><div class="exp2-skeleton" style="width:72%"></div><div class="exp2-skeleton" style="width:60%"></div></div>`;

  const BM_I18N = {
    tr: {
      eyebrow: 'Anonim Sektör Kıyaslama & Rekabet Arenası',
      title: 'Mağazanızı sektör ve akranlarınızla kıyaslayın.',
      sub: 'Açık rıza ile sadece yüzdelik performans oranlarınızı anonim havuza paylaşın; hem sektör referans aralıklarına hem de canlı topluluk sıralamasına göre yerinizi görün.',
      scoreLbl: 'Rekabet Skorunuz',
      rankPrefix: 'İlk %',
      rankSuffix: ' içindesiniz',
      srcRef: 'Mod: Sektör Referans Aralıkları (Senden başka 5 mağaza katılınca canlı akran ortalaması açılır)',
      srcHybrid: 'Mod: Canlı Anonim Topluluk + Sektör Referansları',
      consentTitle: 'Açık Rıza & Anonim Katılım Onayı',
      consentStatusOn: '✓ Açık rıza onaylı · Anonim havuza dahil',
      consentStatusOff: 'Katılım kapalı · Yalnızca referans aralıkları gösteriliyor',
      consentDisclosure: 'Paylaşılanlar: Yalnızca sektör, aylık ciro bandı ve 4 yüzdelik oran (% Katkı Kâr Marjı, % Tekrar Sipariş, % İade, % Reklam/Gelir). Mağaza adınız (.myshopify.com), kesin cironuz ve müşteri verileriniz ASLA paylaşılmaz ve görünmez.',
      consentCheck: 'Açık Rıza Metnini okudum; yalnızca yukarıdaki anonim yüzdelik oranlarımın topluluk kıyaslamasında kullanılmasını onaylıyorum (v1.0).',
      industryLbl: 'Sektör / Kategori',
      bandLbl: 'Aylık Ciro Bandı',
      industries: { general: 'Genel E-Ticaret', fashion: 'Moda & Giyim', beauty: 'Kozmetik & Bakım', home: 'Ev & Yaşam', electronics: 'Elektronik & Aksesuar', food: 'Gıda & Takviye', sports: 'Spor & Outdoor' },
      bands: { '0_5k': '$0 – $5.000 / ay', '5k_25k': '$5.000 – $25.000 / ay', '25k_100k': '$25.000 – $100.000 / ay', '100k_plus': '$100.000+ / ay' },
      metrics: { profit_margin: 'Katkı Kâr Marjı (%)', repeat_rate: 'Tekrar Sipariş Oranı (%)', refund_rate: 'İade Oranı (%)', ad_spend_ratio: 'Reklam / Gelir Oranı (%)' },
      saveBtn: 'Açık Rıza Ver & Kıyaslamaya Katıl (+5 Bonus Analiz)',
      updateBtn: 'Oranları Güncelle & Skoru Yenile',
      withdrawBtn: 'Rızayı Geri Çek & Verimi Havuzdan Sil',
      savedMsg: 'Anonim kıyaslama kaydınız güncellendi!',
      withdrawnMsg: 'Açık rızanız geri çekildi ve kıyaslama kaydınız havuzdan tamamen silindi.',
      consentErr: 'Devam etmek için Açık Rıza onay kutusunu işaretlemelisiniz.',
      mineLbl: 'Benim Mağazam',
      refRangeLbl: 'Sektör Referans Aralığı',
      top25Lbl: 'En İyi %25 Hedef',
      peerLbl: 'Canlı Anonim Ortalama',
      statusBadge: { top: 'Lider %25', good: 'Ortalamanın Üstü', below: 'Geliştirilebilir', reference: 'Referans' },
      leagues: { diamond: '💎 Elmas Lig', gold: '🥇 Altın Lig', silver: '🥈 Gümüş Lig', starter: '🌱 Başlangıç Ligi' },
      leagueCardTitle: 'Topluluk Lig Dağılımı',
      helpTitle: 'Geliştirilebilir Metriğiniz İçin Yardımlaşma & Şablonlar',
      helpSub: 'Kıyaslama puanınızı yükseltmek için benzer satıcıların soru-cevaplarını inceleyin veya hazır şablonlarını klonlayın.',
      goQaBtn: 'Q&A Havuzunda Sor / Yanıtla →',
      cloneShortBtn: '1 Tıkla Klonla',
      reportBtn: 'Bildir',
      reportedMsg: 'Bildiriminiz moderasyon ekibine iletildi.',
    },
    en: {
      eyebrow: 'Anonymous Benchmarking & Competitive League',
      title: 'Compare your store against industry ranges & peers.',
      sub: 'Opt in with explicit consent to benchmark your percentage ratios against industry reference ranges and the anonymous peer pool.',
      scoreLbl: 'Benchmark Score',
      rankPrefix: 'Top ',
      rankSuffix: '%',
      srcRef: 'Mode: Industry Reference Ranges (Live peer averages unlock once 5 other stores opt in)',
      srcHybrid: 'Mode: Live Anonymous Peer Pool + Reference Ranges',
      consentTitle: 'Explicit Consent & Anonymous Opt-In',
      consentStatusOn: '✓ Consent active · Included in anonymous pool',
      consentStatusOff: 'Not opted in · Viewing industry reference ranges only',
      consentDisclosure: 'Shared: Only industry, monthly revenue band, and 4 percentage ratios. Your store domain, exact revenue, and customer data are NEVER shared or visible.',
      consentCheck: 'I give explicit consent for my anonymous percentage ratios above to be used in aggregated benchmarking (v1.0).',
      industryLbl: 'Industry',
      bandLbl: 'Monthly Revenue Band',
      industries: { general: 'General Ecommerce', fashion: 'Fashion & Apparel', beauty: 'Beauty & Skincare', home: 'Home & Living', electronics: 'Electronics', food: 'Food & Supplements', sports: 'Sports & Outdoors' },
      bands: { '0_5k': '$0 – $5k / mo', '5k_25k': '$5k – $25k / mo', '25k_100k': '$25k – $100k / mo', '100k_plus': '$100k+ / mo' },
      metrics: { profit_margin: 'Contribution Margin (%)', repeat_rate: 'Repeat Customer Rate (%)', refund_rate: 'Refund Rate (%)', ad_spend_ratio: 'Ad Spend Ratio (%)' },
      saveBtn: 'Give Explicit Consent & Join (+5 Bonus Analyses)',
      updateBtn: 'Update Ratios & Refresh Score',
      withdrawBtn: 'Withdraw Consent & Delete Data',
      savedMsg: 'Anonymous benchmark updated!',
      withdrawnMsg: 'Consent withdrawn and your benchmark row has been permanently removed.',
      consentErr: 'Please check the Explicit Consent box before joining.',
      mineLbl: 'My Store',
      refRangeLbl: 'Industry Reference Range',
      top25Lbl: 'Top 25% Target',
      peerLbl: 'Live Peer Average',
      statusBadge: { top: 'Top 25%', good: 'Above Average', below: 'Room to Improve', reference: 'Reference' },
      leagues: { diamond: '💎 Diamond League', gold: '🥇 Gold League', silver: '🥈 Silver League', starter: '🌱 Starter League' },
      leagueCardTitle: 'Community League Distribution',
      helpTitle: 'Matched Peer Solutions & Templates',
      helpSub: 'Boost your score by exploring Q&A solutions and cloning community playbooks for your weakest metric.',
      goQaBtn: 'Open Community Q&A →',
      cloneShortBtn: '1-Click Clone',
      reportBtn: 'Report',
      reportedMsg: 'Report sent to moderation.',
    },
    de: {
      eyebrow: 'Anonymer Branchen-Benchmark & Liga',
      title: 'Vergleichen Sie Ihren Shop mit Branche & Peers.',
      sub: 'Teilen Sie mit ausdrücklicher Einwilligung nur Prozentkennzahlen anonym und vergleichen Sie sich mit Branchen-Referenzwerten.',
      scoreLbl: 'Benchmark-Score',
      rankPrefix: 'Top ',
      rankSuffix: '%',
      srcRef: 'Modus: Branchen-Referenzwerte (Live-Peer-Werte ab 5 anderen teilnehmenden Shops)',
      srcHybrid: 'Modus: Live Anonymer Peer-Pool + Referenzen',
      consentTitle: 'Ausdrückliche Einwilligung (Opt-In)',
      consentStatusOn: '✓ Einwilligung aktiv',
      consentStatusOff: 'Nicht teilnehmend · Nur Referenzwerte',
      consentDisclosure: 'Geteilt werden nur Branche, Umsatzband und 4 Prozentwerte. Shop-Domain, genauer Umsatz und Kundendaten werden NIEMALS geteilt.',
      consentCheck: 'Ich stimme ausdrücklich der anonymen Verwendung meiner Prozentwerte für aggregierte Benchmarks zu (v1.0).',
      industryLbl: 'Branche',
      bandLbl: 'Monatsumsatzband',
      industries: { general: 'Allgemeiner E-Commerce', fashion: 'Mode & Bekleidung', beauty: 'Kosmetik & Pflege', home: 'Haus & Wohnen', electronics: 'Elektronik', food: 'Lebensmittel', sports: 'Sport & Outdoor' },
      bands: { '0_5k': '$0 – $5k / Mon.', '5k_25k': '$5k – $25k / Mon.', '25k_100k': '$25k – $100k / Mon.', '100k_plus': '$100k+ / Mon.' },
      metrics: { profit_margin: 'Nettomarge (%)', repeat_rate: 'Wiederkaufrate (%)', refund_rate: 'Retourenquote (%)', ad_spend_ratio: 'Werbekostenquote (%)' },
      saveBtn: 'Einwilligen & Teilnehmen (+5 Analysen)',
      updateBtn: 'Werte aktualisieren',
      withdrawBtn: 'Einwilligung widerrufen & löschen',
      savedMsg: 'Benchmark gespeichert!',
      withdrawnMsg: 'Einwilligung widerrufen und Daten gelöscht.',
      consentErr: 'Bitte bestätigen Sie das Einwilligungsfeld.',
      mineLbl: 'Mein Shop',
      refRangeLbl: 'Referenzbereich',
      top25Lbl: 'Top-25%-Ziel',
      peerLbl: 'Peer-Durchschnitt',
      statusBadge: { top: 'Top 25%', good: 'Über Durchschnitt', below: 'Verbesserbar', reference: 'Referenz' },
      leagues: { diamond: '💎 Diamant-Liga', gold: '🥇 Gold-Liga', silver: '🥈 Silber-Liga', starter: '🌱 Starter-Liga' },
      leagueCardTitle: 'Liga-Verteilung',
      helpTitle: 'Passende Peer-Hilfe & Templates',
      helpSub: 'Nutzen Sie Q&A-Lösungen und Templates passend zu Ihrer Kennzahl.',
      goQaBtn: 'Zur Community Q&A →',
      cloneShortBtn: 'Klonen',
      reportBtn: 'Melden',
      reportedMsg: 'Gemeldet.',
    },
  };

  function bmt() {
    return BM_I18N[getLangKey()] || BM_I18N.en;
  }

  async function refreshBenchmark(industry, band) {
    if (!getToken()) return;
    try {
      const qs = new URLSearchParams();
      if (industry) qs.set('industry', industry);
      if (band) qs.set('revenue_band', band);
      const qStr = qs.toString() ? `?${qs.toString()}` : '';
      state.benchmark = await apiCall(`/cobuild/benchmark${qStr}`);
      state.benchmarkFailed = false;
    } catch (err) {
      if (err && err.message === 'account_changed') return;
      state.benchmarkFailed = !state.benchmark;
    }
    renderBenchmarkSection();
  }

  function hubNavHtml() {
    return '';
  }

  function bindHubNav(sec) {
    sec.querySelectorAll('[data-hub-go]').forEach((b) => {
      b.onclick = () => {
        const dest = b.getAttribute('data-hub-go');
        if (typeof window.go === 'function') window.go(dest);
        else {
          document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
          document.getElementById(dest)?.classList.add('active');
        }
        const cbBtn = document.querySelector('.nav button[data-page="cobuild"]');
        if (cbBtn) cbBtn.classList.add('active');
        if (dest === 'cobuild') renderCobuildSection();
        if (dest === 'benchmark') renderBenchmarkSection();
        if (dest === 'personalize') renderPersonalizeSection();
      };
    });
  }

  function renderBenchmarkSection() {
    const sec = document.getElementById('benchmark');
    if (!sec) return;
    if (getToken() && !state.benchmark) {
      sec.innerHTML = state.benchmarkFailed
        ? `<div class="card panel" role="alert"><p>${esc(tr3('Karşılaştırma verisi alınamadı.', 'Could not load the comparison.', 'Vergleich konnte nicht geladen werden.'))}</p><button type="button" class="secondary" id="ops-bm-retry">${esc(tr3('Tekrar dene', 'Try again', 'Erneut versuchen'))}</button></div>`
        : waitingHtml();
      const again = sec.querySelector('#ops-bm-retry');
      if (again) again.onclick = () => { state.benchmarkFailed = false; renderBenchmarkSection(); refreshBenchmark(); };
      return;
    }
    const bw = bmt();
    const bm = state.benchmark || {};
    const comp = bm.comparison || {};
    const cards = Array.isArray(comp.metric_cards) ? comp.metric_cards : [];
    const snap = collectWorkspaceSnapshot();
    const opted = !!bm.opted_in;
    const activeInd = bm.industry || 'general';
    const activeBand = bm.revenue_band || '5k_25k';
    const leagueLabel = bm.league ? (bw.leagues[bm.league] || bm.league) : bw.leagues.starter;
    const sourceLine = comp.source === 'hybrid'
      ? `${bw.srcHybrid} (${comp.peer_count || 0})`
      : `${bw.srcRef} (${comp.total_consented || 0}/5)`;

    const findVal = (key, fallback) => {
      const vm = bm.verified_metrics || {};
      if (vm[key] !== undefined && vm[key] !== null) return vm[key];
      const c = cards.find((x) => x.key === key);
      return c && c.mine !== null && c.mine !== undefined ? c.mine : fallback;
    };
    const locked = new Set(Array.isArray(bm.locked_fields) ? bm.locked_fields : []);
    const isShopifyVerified = bm.verification_tier === 'shopify_verified' || locked.size > 0;
    const lockBadge = (k) => (locked.has(k) ? ` <span style="color:var(--ops-positive,#1b5e20);font-size:11px;font-weight:700">🔒 ${esc(tr3('Shopify Doğrulamalı', 'Shopify Verified', 'Shopify-verifiziert'))}</span>` : '');

    const rangeSvg = (c) => {
      const maxScale = Math.max(60, Number(c.range_high || 40) * 1.25, Number(c.mine || 0) * 1.15, Number(c.ref_top25 || 0) * 1.15);
      const xPos = (v) => Math.max(4, Math.min(96, (Number(v || 0) / maxScale) * 100));
      const xLow = xPos(c.range_low);
      const xHigh = xPos(c.range_high);
      const xAvg = xPos(c.ref_avg);
      const xTop = xPos(c.ref_top25);
      const xMine = c.mine !== null && c.mine !== undefined ? xPos(c.mine) : null;
      return `
        <div style="margin:10px 0 4px">
          <svg viewBox="0 0 240 34" style="width:100%;height:34px;display:block" aria-hidden="true">
            <rect x="4" y="14" width="232" height="6" rx="3" fill="#efe9dd" />
            <rect x="${(xLow * 2.32 + 4).toFixed(1)}" y="13" width="${Math.max(8, (xHigh - xLow) * 2.32).toFixed(1)}" height="8" rx="4" fill="#dfcfa9" />
            <line x1="${(xAvg * 2.32 + 4).toFixed(1)}" y1="8" x2="${(xAvg * 2.32 + 4).toFixed(1)}" y2="26" stroke="#786f60" stroke-width="2" />
            <polygon points="${(xTop * 2.32 + 4).toFixed(1)},4 ${(xTop * 2.32).toFixed(1)},11 ${(xTop * 2.32 + 8).toFixed(1)},11" fill="#2f6b3e" />
            ${xMine !== null ? `<circle cx="${(xMine * 2.32 + 4).toFixed(1)}" cy="17" r="6" fill="#171510" stroke="#e8b84b" stroke-width="2.5" />` : ''}
          </svg>
          <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--ops-muted,#827868)">
            <span>0%</span>
            <span>● ${esc(bw.mineLbl)} · │ Ort · ▲ Top 25%</span>
            <span>${Math.round(maxScale)}%</span>
          </div>
        </div>
      `;
    };

    const noticeHtml = state.bmNotice
      ? `<div class="ops-cb-msg ${state.bmNotice.ok ? 'ok' : 'err'}" style="margin-top:0">${esc(state.bmNotice.text)}</div>`
      : '';

    sec.innerHTML = `
      <div class="ops-cb-wrap">
        ${hubNavHtml('benchmark')}
        <div class="ops-cb-hero">
          <div>
            <div class="ops-cb-eyebrow">${esc(bw.eyebrow)}</div>
            <h2>${esc(bw.title)}</h2>
            <p>${esc(bw.sub)}</p>
            <div style="margin-top:10px;font-size:12px;color:var(--ops-muted,#ebd8a4)">${esc(sourceLine)}</div>
          </div>
          <div class="ops-cb-pill">
            <span>${esc(bw.scoreLbl)}</span>
            <strong>${opted && bm.score ? `${bm.score}/100` : '—'}</strong>
            <div style="font-size:12px;color:#f3db9d;margin-top:4px">${opted ? esc(leagueLabel) : ''}${opted && comp.percentile_rank ? ` · ${esc(bw.rankPrefix)}${comp.percentile_rank}${esc(bw.rankSuffix)}` : ''}</div>
          </div>
        </div>

        ${noticeHtml}

        <div class="ops-cb-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <h3>${esc(bw.consentTitle)}</h3>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <span class="ops-mt-reward" style="background:${isShopifyVerified ? 'var(--od-wash-positive,#edf7ed)' : 'var(--ops-gold-soft,#fbf6e9)'};color:${isShopifyVerified ? 'var(--ops-positive,#1b5e20)' : 'var(--od-accent-text,#5c4514)'}">${isShopifyVerified ? esc(tr3('✓ Shopify Doğrulamalı + Kilitli', '✓ Shopify Verified & Locked', '✓ Shopify-verifiziert & gesperrt')) : esc(tr3('Tutarlılık Kontrollü Beyan', 'Integrity-Checked Self-Report', 'Geprüfte Selbstauskunft'))}</span>
              <span class="ops-mt-reward">${esc(opted ? bw.consentStatusOn : bw.consentStatusOff)}</span>
            </div>
          </div>
          <p class="ops-cb-muted" style="margin-top:6px">${esc(bw.consentDisclosure)}</p>
          <div class="ops-cb-grid2">
            <div class="ops-cb-field">
              <label for="ops-bm-ind">${esc(bw.industryLbl)}</label>
              <select id="ops-bm-ind">${Object.entries(bw.industries).map(([k, v]) => `<option value="${esc(k)}"${activeInd === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
            </div>
            <div class="ops-cb-field">
              <label for="ops-bm-band">${esc(bw.bandLbl)}${lockBadge('revenue_band')}</label>
              <select id="ops-bm-band"${locked.has('revenue_band') ? ' disabled' : ''}>${Object.entries(bw.bands).map(([k, v]) => `<option value="${esc(k)}"${activeBand === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
            </div>
            <div class="ops-cb-field">
              <label for="ops-bm-pm">${esc(bw.metrics.profit_margin)}</label>
              <input id="ops-bm-pm" type="number" step="0.1" min="0" max="75" value="${esc(findVal('profit_margin', snap.profit_margin || 22))}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-bm-rep">${esc(bw.metrics.repeat_rate)}${lockBadge('repeat_rate')}</label>
              <input id="ops-bm-rep" type="number" step="0.1" min="0" max="85"${locked.has('repeat_rate') ? ' disabled' : ''} value="${esc(findVal('repeat_rate', 24))}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-bm-ref">${esc(bw.metrics.refund_rate)}${lockBadge('refund_rate')}</label>
              <input id="ops-bm-ref" type="number" step="0.1" min="0" max="60"${locked.has('refund_rate') ? ' disabled' : ''} value="${esc(findVal('refund_rate', 5))}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-bm-ad">${esc(bw.metrics.ad_spend_ratio)}</label>
              <input id="ops-bm-ad" type="number" step="0.1" min="0" max="80" value="${esc(findVal('ad_spend_ratio', 20))}">
            </div>
          </div>

          <label class="ops-cb-toggle" style="margin:6px 0 12px">
            <span style="font-size:12.5px">${esc(bw.consentCheck)}</span>
            <input type="checkbox" id="ops-bm-consent"${opted ? ' checked' : ''}>
          </label>
          <div class="ops-cb-actions">
            <button type="button" class="ops-cb-btn" id="ops-bm-save">${esc(opted ? bw.updateBtn : bw.saveBtn)}</button>
            ${opted ? `<button type="button" class="ops-cb-btn-ghost" id="ops-bm-withdraw" style="color:var(--ops-negative,#8c2d2d);border-color:var(--od-edge-negative,#e8c4bf)">${esc(bw.withdrawBtn)}</button>` : ''}
          </div>
        </div>

        <div class="ops-cb-grid2">
          ${cards.map((c) => {
            const stText = bw.statusBadge[c.status] || c.status;
            const stBg = c.status === 'top' ? '#edf7ed' : c.status === 'below' ? '#fdf2f2' : '#fbf6e9';
            const stCol = c.status === 'top' ? '#1b5e20' : c.status === 'below' ? '#9b1c1c' : '#5c4514';
            return `
              <div class="ops-cb-card">
                <div class="ops-mt-top">
                  <h3>${esc(bw.metrics[c.key] || c.key)}</h3>
                  <span class="ops-mt-reward" style="background:${stBg};color:${stCol}">${esc(stText)}</span>
                </div>
                ${rangeSvg(c)}
                <div style="display:grid;gap:5px;margin-top:8px;font-size:12.5px">
                  <div><b>${esc(bw.mineLbl)}:</b> ${c.mine !== null ? `%${c.mine}` : '—'}</div>
                  <div><b>${esc(bw.refRangeLbl)}:</b> %${c.range_low} – %${c.range_high} (Ort. %${c.ref_avg})</div>
                  <div><b>${esc(bw.top25Lbl)}:</b> %${c.ref_top25}</div>
                  ${c.peer_avg !== null ? `<div><b>${esc(bw.peerLbl)}:</b> %${c.peer_avg}</div>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>

        ${bm.league_counts ? `
          <div class="ops-cb-card">
            <h3>${esc(bw.leagueCardTitle)}</h3>
            <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:10px">
              ${Object.entries(bm.league_counts).map(([k, cnt]) => `
                <span class="ops-mt-reward">${esc(bw.leagues[k] || k)}: ${cnt}</span>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="ops-cb-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
            <div>
              <h3>${esc(bw.helpTitle)}</h3>
              <p class="ops-cb-muted" style="margin-bottom:0">${esc(bw.helpSub)}</p>
            </div>
            <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-bm-go-qa">${esc(bw.goQaBtn)}</button>
          </div>
          <div class="ops-cb-grid2" style="margin-top:14px">
            ${(bm.matched_qa || []).map((q) => `
              <div class="ops-mt-card">
                <div class="ops-mt-top">
                  <h4>${esc(q.title)}</h4>
                  <span class="ops-mt-reward">${q.status === 'solved' ? '✓' : `+${q.bounty_analyses || 5}`}</span>
                </div>
                <small style="color:var(--ops-muted,#787063)">${esc(q.author_name || 'OPS')}</small>
              </div>
            `).join('')}
            ${(bm.matched_templates || []).map((tp) => `
              <div class="ops-mt-card">
                <div class="ops-mt-top">
                  <h4>${esc(tp.title)}</h4>
                  <button type="button" class="ops-cb-btn ops-cb-btn-sm" data-bm-clone="${esc(tp.id)}">${esc(bw.cloneShortBtn)}</button>
                </div>
                <p class="ops-mt-desc">${esc(tp.description || '')}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    const indSel = sec.querySelector('#ops-bm-ind');
    const bandSel = sec.querySelector('#ops-bm-band');
    if (indSel) indSel.onchange = () => refreshBenchmark(indSel.value, bandSel?.value);
    if (bandSel) bandSel.onchange = () => refreshBenchmark(indSel?.value, bandSel.value);

    const saveBtn = sec.querySelector('#ops-bm-save');
    if (saveBtn) {
      saveBtn.onclick = async () => {
        const checked = !!sec.querySelector('#ops-bm-consent')?.checked;
        if (!checked) {
          state.bmNotice = { text: bw.consentErr, ok: false };
          return renderBenchmarkSection();
        }
        saveBtn.disabled = true;
        try {
          const res = await apiCall('/cobuild/benchmark/consent', {
            consent_accepted: true,
            industry: sec.querySelector('#ops-bm-ind')?.value || 'general',
            revenue_band: sec.querySelector('#ops-bm-band')?.value || '5k_25k',
            profit_margin: Number(sec.querySelector('#ops-bm-pm')?.value || 0),
            repeat_rate: Number(sec.querySelector('#ops-bm-rep')?.value || 0),
            refund_rate: Number(sec.querySelector('#ops-bm-ref')?.value || 0),
            ad_spend_ratio: Number(sec.querySelector('#ops-bm-ad')?.value || 0),
          });
          state.benchmark = res;
          state.bmNotice = { text: `${bw.savedMsg}${res.bonus_awarded ? ` (+${res.bonus_awarded})` : ''}`, ok: true };
          renderBenchmarkSection();
        } catch (err) {
          state.bmNotice = { text: err.message, ok: false };
          renderBenchmarkSection();
        }
      };
    }

    const wdBtn = sec.querySelector('#ops-bm-withdraw');
    if (wdBtn) {
      wdBtn.onclick = async () => {
        wdBtn.disabled = true;
        try {
          const res = await apiCall('/cobuild/benchmark/withdraw', {});
          state.benchmark = res;
          state.bmNotice = { text: bw.withdrawnMsg, ok: true };
          renderBenchmarkSection();
        } catch (err) {
          state.bmNotice = { text: err.message, ok: false };
          renderBenchmarkSection();
        }
      };
    }

    const goQa = sec.querySelector('#ops-bm-go-qa');
    if (goQa) {
      goQa.onclick = () => {
        state.subTab = 'qa';
        if (typeof window.go === 'function') window.go('cobuild');
      };
    }

    sec.querySelectorAll('[data-bm-clone]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          const d = await apiCall(`/cobuild/templates/${b.dataset.bmClone}/clone`, {});
          if (d.kind === 'layout' && d.payload_json) {
            const nextPrefs = { ...DEFAULT_PREFS, ...d.payload_json };
            savePrefs(nextPrefs);
            applyPrefs(nextPrefs);
            renderPersonalizeSection();
          }
          state.bmNotice = { text: t().tplClonedMsg, ok: true };
          renderBenchmarkSection();
        } catch (err) {
          state.bmNotice = { text: err.message, ok: false };
          renderBenchmarkSection();
        }
      };
    });
    bindHubNav(sec);
  }

  async function refreshAllCobuildData() {
    if (!getToken()) return;
    const jobs = [
      apiCall('/feedback/summary').then((d) => { state.summary = d; }).catch(() => {}),
      apiCall('/cobuild/peer-queue').then((d) => { state.peerQueue = d.items || []; }).catch(() => {}),
      apiCall('/cobuild/templates').then((d) => { state.templates = d.templates || []; }).catch(() => {}),
      apiCall('/cobuild/ai-memory').then((d) => { state.memories = d.memories || []; }).catch(() => {}),
      apiCall('/cobuild/automations').then((d) => { state.automations = d.rules || []; }).catch(() => {}),
      apiCall('/cobuild/qa').then((d) => { state.questions = d.questions || []; }).catch(() => {}),
      syncCloudPrefs(),
    ];
    const asked = getToken();
    await Promise.all(jobs);
    if (window.opsSameAccount && !window.opsSameAccount(asked, getToken())) return;
    state.toolsLoaded = true;
    renderCobuildSection();
  }

  function collectWorkspaceSnapshot() {
    const live = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot() : null;
    if (live && live.connected) {
      const pnl = live.pnl || {};
      const ltv = live.ltv_summary || {};
      return {
        profit_margin: Number(pnl.net_margin_pct || 0),
        expenses_ratio: Number(pnl.net_sales || 0) > 0 ? Math.max(0, Math.round(100 - Number(pnl.net_margin_pct || 0))) : 0,
        customer_count: Number(ltv.total_unique_customers || 0),
        orders_count: Number(pnl.orders || 0),
        low_stock: Number(live.critical_stock_skus || 0),
      };
    }
    return {}; // no connected store: every figure is unknown, none is made up
  }

  function ensureSidebarAndSections() {
    const nav = document.querySelector('aside .nav') || document.querySelector('.nav');
    const content = document.querySelector('main .content') || document.querySelector('.content') || document.querySelector('main');
    if (!nav || !content) return;

    const words = t();
    const bindNavBtn = (id, icon, label) => {
      let btn = nav.querySelector(`[data-page="${id}"]`);
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.page = id;
        const plansBtn = nav.querySelector('[data-page="plans"]');
        if (plansBtn && plansBtn.nextSibling) nav.insertBefore(btn, plansBtn.nextSibling);
        else nav.appendChild(btn);
      }
      btn.innerHTML = `<i>${icon}</i><span>${esc(label)}</span>`;
      btn.onclick = () => {
        if (typeof window.go === 'function') window.go(id);
        else {
          document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
          document.querySelectorAll('[data-page]').forEach((b) => b.classList.remove('active'));
          const sec = document.getElementById(id);
          if (sec) sec.classList.add('active');
          btn.classList.add('active');
        }
        if (id === 'personalize') renderPersonalizeSection();
      };
    };

    const svgPers = '<svg viewBox="0 0 24 24"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>';
    const svgBench = '<svg viewBox="0 0 24 24"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>';
    const svgFlag = '<svg viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>';
    bindNavBtn('personalize', svgPers, words.navPersonalize);
    bindNavBtn('cobuild', svgFlag, words.navCobuild);
    bindNavBtn('benchmark', svgBench, words.navBenchmark);

    ['personalize', 'benchmark', 'cobuild'].forEach((id) => {
      if (!document.getElementById(id)) {
        const sec = document.createElement('section');
        sec.id = id;
        sec.className = 'section';
        content.appendChild(sec);
      }
    });
  }

  function renderPersonalizeSection() {
    const sec = document.getElementById('personalize');
    if (!sec) return;
    const words = t();
    const langKey = getLangKey();
    const pc = PERS_COPY[langKey] || PERS_COPY.tr;
    const prefs = loadPrefs();
    let draft = { ...DEFAULT_PREFS, ...prefs, hiddenPages: Array.isArray(prefs.hiddenPages) ? [...prefs.hiddenPages] : [] };

    const optionalPages = ['sku-profit', 'finance', 'ads', 'tax', 'customers', 'insights', 'connections', 'reports', 'benchmark', 'cobuild'];
    const hiddenSet = new Set(draft.hiddenPages);

    const buildPreviewHtml = (p) => {
      const th = resolveTheme(p);
      const sd = SIDEBAR_THEMES[p.sidebarStyle] || SIDEBAR_THEMES.obsidian;
      const rad = p.radiusStyle === 'crisp' ? '6px' : p.radiusStyle === 'pill' ? '20px' : '14px';
      const titleFont = p.fontStyle === 'editorial' ? "'Instrument Serif',Georgia,serif" : "inherit";
      const valFont = p.fontStyle === 'mono' ? "ui-monospace,'SFMono-Regular',Menlo,monospace" : "inherit";
      return `
        <div class="ops-p-preview" style="border-radius:${rad}">
          <div class="ops-p-pv-side" style="background:${sd.bg}">
            <div style="font-weight:800;font-size:13px;color:#fff;margin-bottom:4px">OPS<span style="color:${th.accent}">.</span></div>
            <div class="ops-p-pv-nav on" style="background:${sd.active};color:${th.accent};border-left:3px solid ${th.accent}">${esc(words.pages.overview || 'Overview')}</div>
            <div class="ops-p-pv-nav">${esc(words.pages['sku-profit'] || 'SKU Profit')}</div>
            <div class="ops-p-pv-nav">${esc(words.pages.ads || 'Ads & ROAS')}</div>
            <div class="ops-p-pv-nav">${esc(words.pages.tax || 'Tax Vault')}</div>
          </div>
          <div class="ops-p-pv-main">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <div>
                <div style="font-size:10px;font-weight:700;letter-spacing:.1em;color:${th.accentDark || th.accent}">${esc((p.brandBadge || pc.previewLabel).toUpperCase())}</div>
                <div style="font-family:${titleFont};font-size:20px;color:var(--ops-ink,#171510);margin-top:2px">${esc(p.companyTitle || pc.previewDefaultTitle)}</div>
                <div style="font-size:12px;color:var(--ops-muted,#746c5e)">${esc(p.companySubtitle || pc.previewDefaultSub)}</div>
              </div>
              <span style="padding:7px 13px;border-radius:${rad};background:${th.accent};color:${th.textOnAccent};font-size:12px;font-weight:700">+ ${esc(pc.previewLabel)}</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
              <div style="padding:10px;border:1px solid var(--od-line,#ece5d8);border-radius:${rad};background:var(--od-well,#fcfbf8)"><small style="font-size:10px;color:var(--ops-muted,#8a8071)">${esc(pc.goalTargetLbl)}</small><div style="font-family:${valFont};font-weight:700;font-size:14px;color:var(--ops-ink,#171510);margin-top:2px;${p.blurSensitiveAmounts ? 'filter:blur(5px)' : ''}">${p.targetMonthlyProfit ? Number(p.targetMonthlyProfit).toLocaleString() : '—'}</div></div>
              <div style="padding:10px;border:1px solid var(--od-line,#ece5d8);border-radius:${rad};background:var(--od-well,#fcfbf8)"><small style="font-size:10px;color:var(--ops-muted,#8a8071)">${esc(pc.goalMarginLbl)}</small><div style="font-family:${valFont};font-weight:700;font-size:14px;color:var(--ops-positive,#166534);margin-top:2px">${p.targetMarginPct ? `%${esc(p.targetMarginPct)}` : '—'}</div></div>
              <div style="padding:10px;border:1px solid var(--od-line,#ece5d8);border-radius:${rad};background:var(--od-well,#fcfbf8)"><small style="font-size:10px;color:var(--ops-muted,#8a8071)">${esc(pc.goalRoasLbl)}</small><div style="font-family:${valFont};font-weight:700;font-size:14px;color:${th.accentDark || th.accent};margin-top:2px">${p.minRoasThreshold ? `${esc(p.minRoasThreshold)}×` : '—'}</div></div>
            </div>
          </div>
        </div>
      `;
    };

    sec.innerHTML = `
      <div class="ops-cb-wrap">
        ${hubNavHtml('personalize')}
        <div class="ops-cb-hero">
          <div>
            <div class="ops-cb-eyebrow">${esc(words.persEyebrow)}</div>
            <h2>${esc(words.persTitle)}</h2>
            <p>${esc(words.persSub)}</p>
          </div>
          <span class="ops-mt-reward">${esc(pc.cloudSynced)}</span>
        </div>

        <div id="ops-p-live-preview">${buildPreviewHtml(draft)}</div>

        <div class="ops-cb-card">
          <h3>${esc(pc.presetsTitle)}</h3>
          <p class="ops-cb-muted">${esc(pc.presetsSub)}</p>
          <div class="ops-p-preset-grid">
            ${Object.entries(PRESETS).map(([pk, pv]) => `
              <button type="button" class="ops-p-preset" data-preset="${esc(pk)}">
                <strong>${esc(pv.label[langKey] || pv.label.en)}</strong>
                <small>${esc(pv.desc[langKey] || pv.desc.en)}</small>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(words.identityTitle)}</h3>
          <div class="ops-cb-grid2" style="margin-top:12px">
            <div class="ops-cb-field">
              <label for="ops-p-title">${esc(words.companyTitleLbl)}</label>
              <input id="ops-p-title" type="text" maxlength="80" value="${esc(draft.companyTitle)}" placeholder="${esc(words.companyTitlePh)}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-sub">${esc(words.companySubLbl)}</label>
              <input id="ops-p-sub" type="text" maxlength="120" value="${esc(draft.companySubtitle)}" placeholder="${esc(words.companySubPh)}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-badge">${esc(pc.brandBadgeLbl)}</label>
              <input id="ops-p-badge" type="text" maxlength="32" value="${esc(draft.brandBadge)}" placeholder="${esc(pc.brandBadgePh)}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-page">${esc(words.defaultPageLbl)}</label>
              <select id="ops-p-page">
                ${Object.entries(words.pages).map(([k, v]) => `<option value="${esc(k)}"${draft.defaultPage === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(words.themeTitle)}</h3>
          <div class="ops-cb-swatches" id="ops-p-swatches" style="margin-top:10px">
            ${Object.entries(THEMES).map(([k, th]) => `
              <button type="button" class="ops-cb-swatch${draft.theme === k ? ' active' : ''}" data-theme="${esc(k)}">
                <span class="ops-cb-dot" style="background:${th.accent}"></span>
                <span>${esc(th.label[langKey] || th.label.en)}</span>
              </button>
            `).join('')}
            <label class="ops-cb-swatch${draft.theme === 'custom' ? ' active' : ''}" style="gap:6px">
              <input id="ops-p-custom-color" type="color" value="${esc(draft.customAccent || '#e8b84b')}" style="width:22px;height:22px;padding:0;border:0;background:transparent;cursor:pointer">
              <span>${esc(pc.customColorLbl)}</span>
            </label>
          </div>

          <div style="margin-top:18px">
            <label style="font-size:12px;font-weight:700;color:var(--ops-ink,#4a443b)">${esc(pc.sidebarLbl)}</label>
            <div class="ops-p-chips">
              ${Object.entries(SIDEBAR_THEMES).map(([sk, sv]) => `
                <button type="button" class="ops-p-chip${draft.sidebarStyle === sk ? ' active' : ''}" data-sidebar-style="${esc(sk)}">
                  <span class="ops-cb-dot" style="background:${sv.bg};width:10px;height:10px;margin-right:6px;vertical-align:middle"></span>${esc(sv.label[langKey] || sv.label.en)}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="ops-cb-grid2" style="margin-top:18px">
            <div>
              <label style="font-size:12px;font-weight:700;color:var(--ops-ink,#4a443b)">${esc(pc.densityLbl)}</label>
              <div class="ops-p-chips">
                ${Object.entries(pc.densities).map(([dk, dl]) => `<button type="button" class="ops-p-chip${draft.density === dk ? ' active' : ''}" data-density="${esc(dk)}">${esc(dl)}</button>`).join('')}
              </div>
            </div>
            <div>
              <label style="font-size:12px;font-weight:700;color:var(--ops-ink,#4a443b)">${esc(pc.fontLbl)}</label>
              <div class="ops-p-chips">
                ${Object.entries(pc.fonts).map(([fk, fl]) => `<button type="button" class="ops-p-chip${draft.fontStyle === fk ? ' active' : ''}" data-font-style="${esc(fk)}">${esc(fl)}</button>`).join('')}
              </div>
            </div>
          </div>

          <div style="margin-top:16px">
            <label style="font-size:12px;font-weight:700;color:var(--ops-ink,#4a443b)">${esc(pc.radiusLbl)}</label>
            <div class="ops-p-chips">
              ${Object.entries(pc.radii).map(([rk, rl]) => `<button type="button" class="ops-p-chip${draft.radiusStyle === rk ? ' active' : ''}" data-radius-style="${esc(rk)}">${esc(rl)}</button>`).join('')}
            </div>
          </div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(pc.targetsTitle)}</h3>
          <div class="ops-cb-grid2" style="margin-top:12px">
            <div class="ops-cb-field">
              <label for="ops-p-target-rev">${esc(pc.targetRevLbl)}</label>
              <input id="ops-p-target-rev" type="number" min="0" step="1000" value="${esc(draft.targetMonthlyRevenue ?? '')}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-target-profit">${esc(pc.targetProfitLbl)}</label>
              <input id="ops-p-target-profit" type="number" min="0" step="500" value="${esc(draft.targetMonthlyProfit ?? '')}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-target-margin">${esc(pc.targetMarginLbl)}</label>
              <input id="ops-p-target-margin" type="number" min="1" max="90" step="0.5" value="${esc(draft.targetMarginPct ?? '')}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-min-roas">${esc(pc.minRoasLbl)}</label>
              <input id="ops-p-min-roas" type="number" min="0.5" max="20" step="0.1" value="${esc(draft.minRoasThreshold ?? '')}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-target-orders">${esc(pc.targetDailyOrdersLbl)}</label>
              <input id="ops-p-target-orders" type="number" min="1" step="1" value="${esc(draft.targetDailyOrders ?? '')}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-goal-deadline">${esc(pc.goalDeadlineLbl)}</label>
              <input id="ops-p-goal-deadline" type="date" value="${esc(draft.goalDeadline || '')}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-ai-tone">${esc(pc.aiToneLbl)}</label>
              <select id="ops-p-ai-tone">
                ${Object.entries(pc.aiTones).map(([ak, av]) => `<option value="${esc(ak)}"${draft.aiTone === ak ? ' selected' : ''}>${esc(av)}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>

        <div class="ops-cb-card" id="ops-p-goals-card">
          <h3>🎯 ${esc(pc.goalsCardTitle)}</h3>
          <p class="ops-cb-muted">${esc(pc.goalsCardSub)}</p>
          <div class="ops-cb-grid2">
            <div class="ops-cb-field" style="margin-bottom:0">
              <label for="ops-ms-title">${esc(pc.msTitleLbl)}</label>
              <input id="ops-ms-title" type="text" maxlength="90" placeholder="${esc(pc.msTitlePh)}">
            </div>
            <div class="ops-cb-field" style="margin-bottom:0">
              <label for="ops-ms-target">${esc(pc.msTargetLbl)}</label>
              <input id="ops-ms-target" type="text" maxlength="60" placeholder="${esc(pc.msTargetPh)}">
            </div>
            <div class="ops-cb-field" style="margin-bottom:0">
              <label for="ops-ms-cat">${esc(pc.msCatLbl)}</label>
              <select id="ops-ms-cat">
                ${Object.entries(pc.msCats).map(([ck, cv]) => `<option value="${esc(ck)}">${esc(cv)}</option>`).join('')}
              </select>
            </div>
            <div class="ops-cb-field" style="margin-bottom:0">
              <label for="ops-ms-due">${esc(pc.msDueLbl)}</label>
              <input id="ops-ms-due" type="date">
            </div>
          </div>
          <div class="ops-cb-actions" style="margin-top:12px">
            <button type="button" class="ops-cb-btn" id="ops-ms-add">${esc(pc.msAddBtn)}</button>
          </div>
          <div id="ops-ms-msg"></div>
          <div class="ops-ms-list" id="ops-ms-list"></div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(words.blocksTitle)}</h3>
          <div class="ops-cb-toggle-list" style="margin-top:10px">
            ${Object.entries(words.blocks).map(([k, label]) => `
              <label class="ops-cb-toggle">
                <span>${esc(label)}</span>
                <input type="checkbox" data-pref-flag="${esc(k)}"${draft[k] !== false ? ' checked' : ''}>
              </label>
            `).join('')}
          </div>

          <h4 style="margin:18px 0 8px;font-size:13.5px;color:var(--ops-ink,#171510)">${esc(pc.navVisTitle)}</h4>
          <div class="ops-p-chips" id="ops-p-nav-chips">
            ${optionalPages.map((pg) => {
              const shown = !hiddenSet.has(pg);
              return `<button type="button" class="ops-p-chip${shown ? ' active' : ''}" data-nav-vis="${esc(pg)}">${shown ? '✓ ' : '✕ '}${esc(words.pages[pg] || pg)}</button>`;
            }).join('')}
          </div>

          <div class="ops-cb-actions" style="margin-top:18px">
            <button type="button" class="ops-cb-btn" id="ops-p-save">${esc(words.savePrefs)}</button>
            <button type="button" class="ops-cb-btn-ghost" id="ops-p-reset">${esc(words.resetPrefs)}</button>
            <button type="button" class="ops-cb-btn-ghost" id="ops-p-export">${esc(pc.exportBtn)}</button>
            <button type="button" class="ops-cb-btn-ghost" id="ops-p-import">${esc(pc.importBtn)}</button>
            <input id="ops-p-import-file" type="file" accept="application/json,.json" hidden>
          </div>
          <div id="ops-p-msg"></div>
        </div>
      </div>
    `;

    const refreshPreview = () => {
      const box = sec.querySelector('#ops-p-live-preview');
      if (box) box.innerHTML = buildPreviewHtml(draft);
      applyPrefs(draft);
    };

    sec.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.onclick = () => {
        const pr = PRESETS[btn.dataset.preset];
        if (!pr) return;
        draft = { ...draft, ...pr.patch };
        savePrefs(draft);
        applyPrefs(draft);
        renderPersonalizeSection();
        const mb = document.querySelector('#personalize #ops-p-msg');
        if (mb) mb.innerHTML = `<div class="ops-cb-msg ok">${esc(words.prefsSaved)}</div>`;
      };
    });

    sec.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.onclick = () => {
        draft.theme = btn.dataset.theme;
        sec.querySelectorAll('[data-theme], #ops-p-custom-color').forEach((el) => {
          const holder = el.closest('.ops-cb-swatch');
          if (holder) holder.classList.toggle('active', holder === btn);
        });
        refreshPreview();
      };
    });
    const customInp = sec.querySelector('#ops-p-custom-color');
    if (customInp) {
      customInp.oninput = () => {
        draft.theme = 'custom';
        draft.customAccent = customInp.value;
        sec.querySelectorAll('.ops-cb-swatch').forEach((b) => b.classList.toggle('active', b.contains(customInp)));
        refreshPreview();
      };
    }

    const bindChipGroup = (attr, key) => {
      sec.querySelectorAll(`[${attr}]`).forEach((btn) => {
        btn.onclick = () => {
          draft[key] = btn.getAttribute(attr);
          sec.querySelectorAll(`[${attr}]`).forEach((b) => b.classList.toggle('active', b === btn));
          refreshPreview();
        };
      });
    };
    bindChipGroup('data-sidebar-style', 'sidebarStyle');
    bindChipGroup('data-density', 'density');
    bindChipGroup('data-font-style', 'fontStyle');
    bindChipGroup('data-radius-style', 'radiusStyle');

    ['ops-p-title', 'ops-p-sub', 'ops-p-badge', 'ops-p-target-rev', 'ops-p-target-profit', 'ops-p-target-margin', 'ops-p-min-roas', 'ops-p-target-orders', 'ops-p-goal-deadline'].forEach((id) => {
      const el = sec.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('input', () => {
        draft.companyTitle = sec.querySelector('#ops-p-title').value.trim();
        draft.companySubtitle = sec.querySelector('#ops-p-sub').value.trim();
        draft.brandBadge = sec.querySelector('#ops-p-badge').value.trim();
        draft.targetMonthlyRevenue = goalInput(sec, '#ops-p-target-rev');
        draft.targetMonthlyProfit = goalInput(sec, '#ops-p-target-profit');
        draft.targetMarginPct = goalInput(sec, '#ops-p-target-margin');
        draft.minRoasThreshold = goalInput(sec, '#ops-p-min-roas');
        draft.targetDailyOrders = goalInput(sec, '#ops-p-target-orders');
        draft.goalDeadline = sec.querySelector('#ops-p-goal-deadline')?.value || '';
        refreshPreview();
      });
    });
    sec.querySelectorAll('[data-pref-flag]').forEach((cb) => {
      cb.addEventListener('change', () => {
        draft[cb.dataset.prefFlag] = !!cb.checked;
        refreshPreview();
      });
    });
    sec.querySelectorAll('[data-nav-vis]').forEach((btn) => {
      btn.onclick = () => {
        const pg = btn.dataset.navVis;
        const s = new Set(draft.hiddenPages || []);
        if (s.has(pg)) s.delete(pg);
        else s.add(pg);
        draft.hiddenPages = Array.from(s);
        const shown = !s.has(pg);
        btn.classList.toggle('active', shown);
        btn.textContent = `${shown ? '✓ ' : '✕ '}${words.pages[pg] || pg}`;
        refreshPreview();
      };
    });

    const msgBox = sec.querySelector('#ops-p-msg');
    sec.querySelector('#ops-p-save').onclick = () => {
      draft.companyTitle = sec.querySelector('#ops-p-title').value.trim();
      draft.companySubtitle = sec.querySelector('#ops-p-sub').value.trim();
      draft.brandBadge = sec.querySelector('#ops-p-badge').value.trim();
      draft.defaultPage = sec.querySelector('#ops-p-page').value || 'overview';
      draft.targetMonthlyRevenue = goalInput(sec, '#ops-p-target-rev');
      draft.targetMonthlyProfit = goalInput(sec, '#ops-p-target-profit');
      draft.targetMarginPct = goalInput(sec, '#ops-p-target-margin');
      draft.minRoasThreshold = goalInput(sec, '#ops-p-min-roas');
      draft.targetDailyOrders = goalInput(sec, '#ops-p-target-orders');
      draft.goalDeadline = sec.querySelector('#ops-p-goal-deadline')?.value || '';
      draft.aiTone = sec.querySelector('#ops-p-ai-tone').value || 'executive';
      sec.querySelectorAll('[data-pref-flag]').forEach((cb) => {
        draft[cb.dataset.prefFlag] = !!cb.checked;
      });
      savePrefs(draft, true);
      applyPrefs(draft);
      msgBox.innerHTML = `<div class="ops-cb-msg ok">${esc(words.prefsSaved)}</div>`;
    };

    sec.querySelector('#ops-p-reset').onclick = () => {
      const next = { ...DEFAULT_PREFS };
      savePrefs(next, true);
      applyPrefs(next);
      renderPersonalizeSection();
      const box = document.querySelector('#personalize #ops-p-msg');
      if (box) box.innerHTML = `<div class="ops-cb-msg ok">${esc(words.prefsReset)}</div>`;
    };

    sec.querySelector('#ops-p-export').onclick = () => {
      const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ops-workspace-preferences.json';
      a.click();
      URL.revokeObjectURL(a.href);
    };
    const fileInp = sec.querySelector('#ops-p-import-file');
    sec.querySelector('#ops-p-import').onclick = () => fileInp.click();
    fileInp.onchange = async () => {
      const f = fileInp.files && fileInp.files[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const next = { ...DEFAULT_PREFS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
        savePrefs(next, true);
        applyPrefs(next);
        renderPersonalizeSection();
        const box = document.querySelector('#personalize #ops-p-msg');
        if (box) box.innerHTML = `<div class="ops-cb-msg ok">${esc(words.prefsSaved)}</div>`;
      } catch {
        msgBox.innerHTML = `<div class="ops-cb-msg err">JSON okunamadı.</div>`;
      }
    };

    // Personal Goals & Growth Milestones (OKR) list & builder
    const msListBox = sec.querySelector('#ops-ms-list');
    const msMsg = sec.querySelector('#ops-ms-msg');
    if (!Array.isArray(draft.customGoals)) draft.customGoals = [];

    function renderMilestonesList() {
      if (!msListBox) return;
      const list = Array.isArray(draft.customGoals) ? draft.customGoals : [];
      if (!list.length) {
        msListBox.innerHTML = `<div class="ops-cb-muted" style="margin:0">${esc(pc.msEmpty)}</div>`;
        return;
      }
      msListBox.innerHTML = list.map((g, idx) => {
        const pct = g.done ? 100 : Math.max(0, Math.min(100, Number(g.progressPct || 0)));
        const catLbl = (pc.msCats && pc.msCats[g.category]) || g.category || 'OKR';
        return `
          <div class="ops-ms-row${g.done ? ' done' : ''}">
            <div class="ops-ms-top">
              <label class="ops-ms-title">
                <input type="checkbox" data-ms-done="${idx}"${g.done ? ' checked' : ''}>
                <span class="ops-ms-name">${esc(g.title)}</span>
              </label>
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                <span class="ops-mt-reward">${esc(catLbl)}</span>
                ${g.targetLabel ? `<span class="ops-mt-reward">${esc(g.targetLabel)}</span>` : ''}
                ${g.dueDate ? `<span class="ops-mt-reward">${esc(g.dueDate)}</span>` : ''}
                <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-ms-del="${idx}">${esc(pc.msDelBtn)}</button>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px">
              <div class="ops-p-goal-track" style="flex:1"><div class="ops-p-goal-fill" style="width:${pct}%;background:${g.done ? '#2f6b3e' : '#e8b84b'}"></div></div>
              <input type="range" min="0" max="100" step="5" value="${pct}" data-ms-range="${idx}" style="width:110px;accent-color:var(--ops-accent,#e8b84b)">
              <span style="font-size:12px;font-weight:700;min-width:36px;text-align:right">%${pct}</span>
            </div>
          </div>
        `;
      }).join('');

      msListBox.querySelectorAll('[data-ms-done]').forEach((cb) => {
        cb.onchange = () => {
          const i = Number(cb.dataset.msDone);
          if (!draft.customGoals[i]) return;
          draft.customGoals[i].done = !!cb.checked;
          if (draft.customGoals[i].done) draft.customGoals[i].progressPct = 100;
          savePrefs(draft, true);
          applyPrefs(draft);
          renderMilestonesList();
        };
      });
      msListBox.querySelectorAll('[data-ms-range]').forEach((rng) => {
        rng.onchange = () => {
          const i = Number(rng.dataset.msRange);
          if (!draft.customGoals[i]) return;
          const v = Math.max(0, Math.min(100, Number(rng.value || 0)));
          draft.customGoals[i].progressPct = v;
          draft.customGoals[i].done = v >= 100;
          savePrefs(draft, true);
          applyPrefs(draft);
          renderMilestonesList();
        };
      });
      msListBox.querySelectorAll('[data-ms-del]').forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.dataset.msDel);
          draft.customGoals.splice(i, 1);
          savePrefs(draft, true);
          applyPrefs(draft);
          renderMilestonesList();
        };
      });
    }

    const msAddBtn = sec.querySelector('#ops-ms-add');
    if (msAddBtn) {
      msAddBtn.onclick = () => {
        const title = (sec.querySelector('#ops-ms-title')?.value || '').trim();
        const targetLabel = (sec.querySelector('#ops-ms-target')?.value || '').trim();
        const category = sec.querySelector('#ops-ms-cat')?.value || 'revenue';
        const dueDate = sec.querySelector('#ops-ms-due')?.value || '';
        if (!title) {
          if (msMsg) msMsg.innerHTML = `<div class="ops-cb-msg err">${esc(pc.msEnterTitle)}</div>`;
          return;
        }
        draft.customGoals.unshift({
          id: 'g_' + Date.now(),
          title,
          targetLabel,
          category,
          dueDate,
          progressPct: 0,
          done: false,
        });
        if (draft.customGoals.length > 20) draft.customGoals = draft.customGoals.slice(0, 20);
        if (sec.querySelector('#ops-ms-title')) sec.querySelector('#ops-ms-title').value = '';
        if (sec.querySelector('#ops-ms-target')) sec.querySelector('#ops-ms-target').value = '';
        if (sec.querySelector('#ops-ms-due')) sec.querySelector('#ops-ms-due').value = '';
        savePrefs(draft, true);
        applyPrefs(draft);
        renderMilestonesList();
        if (msMsg) msMsg.innerHTML = `<div class="ops-cb-msg ok">${esc(pc.msAddedMsg)}</div>`;
      };
    }
    renderMilestonesList();
    bindHubNav(sec);
  }

  function renderCobuildSection() {
    const sec = document.getElementById('cobuild');
    if (!sec) return;
    if (getToken() && !state.toolsLoaded) { sec.innerHTML = waitingHtml(); return; }
    const words = t();
    const completed = Array.isArray(state.summary.completed_tasks) ? state.summary.completed_tasks : [];
    const votes = state.summary.votes || {};
    const myVotes = Array.isArray(state.summary.my_votes) ? state.summary.my_votes : [];
    const bonus = Number(state.summary.bonus_analyses || 0);

    const noticeHtml = state.notice
      ? `<div class="ops-cb-msg ${state.notice.ok ? 'ok' : 'err'}" style="margin-top:0">${esc(state.notice.text)}</div>`
      : '';

    let bodyHtml = '';
    if (state.subTab === 'tasks') {
      bodyHtml = `
        <div class="ops-cb-card">
          <h3>${esc(words.tasksTitle)}</h3>
          <p class="ops-cb-muted">${esc(words.tasksSub)}</p>
          <div class="ops-cb-grid2">
            ${words.tasks.map((task) => {
              const done = completed.includes(task.id);
              const open = state.activeTaskId === task.id && !done;
              return `
                <div class="ops-mt-card">
                  <div class="ops-mt-top">
                    <h4>${esc(task.title)}</h4>
                    <span class="ops-mt-reward">+${task.reward} ${esc(tr3('analiz', 'credits', 'Analysen'))}</span>
                  </div>
                  <p class="ops-mt-desc">${esc(task.desc)}</p>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11px;color:var(--ops-muted,#756d61)">
                    <span>⏱ ~2 dk</span> ·
                    <span>🛡 ${esc(tr3('Yalnız anonim ürün geri bildirimi (mahrem veri paylaşılmaz)', 'Anonymous feedback only (no private store data)', 'Nur anonymes Feedback'))}</span> ·
                    <span>✓ ${esc(done ? tr3('Tamamlandı / Ödül tanımlandı', 'Completed', 'Abgeschlossen') : tr3('Objektif veya akran doğrulamalı', 'Verified review', 'Verifiziert'))}</span>
                  </div>
                  ${done ? `<div class="ops-cb-msg ok" style="margin:0">✓ ${esc(words.taskDone)}</div>` : open ? `
                    <div class="ops-mt-form">
                      <textarea rows="3" id="ops-mt-input-${esc(task.id)}" placeholder="${esc(words.taskPlaceholder)}"></textarea>
                      <div class="ops-cb-actions">
                        <button type="button" class="ops-cb-btn ops-cb-btn-sm" data-submit-task="${esc(task.id)}">${esc(words.taskSubmit)}</button>
                        <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-close-task="1">${esc(words.taskCancel)}</button>
                      </div>
                    </div>
                  ` : `<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="ops-cb-btn ops-cb-btn-sm" data-open-task="${esc(task.id)}">${esc(words.taskStart)}</button></div>`}
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(words.peerTitle)}</h3>
          <p class="ops-cb-muted">${esc(words.peerSub)}</p>
          ${state.peerQueue.length ? `
            <div class="ops-cb-toggle-list">
              ${state.peerQueue.map((item) => `
                <div class="ops-vote-row">
                  <div style="max-width:600px">
                    <h4>${esc(item.author_label)} · <small style="color:var(--od-accent-text,#8b6d2e)">${esc(item.task_id)}</small></h4>
                    <p>${esc(item.message)}</p>
                    <small style="color:var(--ops-muted,#7c7466)">${item.helpful_votes || 0}/2 onay oyu</small>
                  </div>
                  <div class="ops-vote-ctrl">
                    <button type="button" class="ops-cb-btn ops-cb-btn-sm" data-peer-id="${esc(item.id)}" data-peer-dec="helpful">${esc(words.peerHelpful)}</button>
                    <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-peer-id="${esc(item.id)}" data-peer-dec="needs_work">${esc(words.peerNeedsWork)}</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<p class="ops-cb-muted" style="margin:0">${esc(words.peerEmpty)}</p>`}
        </div>
      `;
    } else if (state.subTab === 'templates') {
      bodyHtml = `
        <div class="ops-cb-card">
          <h3>${esc(words.tplTitle)}</h3>
          <p class="ops-cb-muted">${esc(words.tplSub)}</p>
          <div class="ops-cb-grid2">
            <div class="ops-cb-field">
              <label for="ops-tpl-title">${esc(words.tplShareTitleLbl)}</label>
              <input id="ops-tpl-title" type="text" placeholder="${esc(words.tplShareTitlePh)}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-tpl-kind">${esc(words.tplShareKindLbl)}</label>
              <select id="ops-tpl-kind">
                ${Object.entries(words.tplKinds).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="ops-cb-field">
            <label for="ops-tpl-desc">${esc(words.tplShareDescLbl)}</label>
            <textarea id="ops-tpl-desc" rows="2" placeholder="${esc(words.tplShareDescPh)}"></textarea>
          </div>
          <button type="button" class="ops-cb-btn" id="ops-tpl-pub">${esc(words.tplPublishBtn)}</button>
        </div>

        <div class="ops-cb-card">
          ${state.templates.length ? `
            <div class="ops-cb-grid2">
              ${state.templates.map((tpl) => `
                <div class="ops-mt-card">
                  <div class="ops-mt-top">
                    <h4>${esc(tpl.title)}</h4>
                    <span class="ops-mt-reward">${esc(tpl.kind)} · ${tpl.clones_count || 0}×</span>
                  </div>
                  <p class="ops-mt-desc">${esc(tpl.description || '')}</p>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <small style="color:var(--ops-muted,#787063)">${esc(tpl.author_name || tr3('OPS Üye', 'OPS Member', 'OPS-Mitglied'))}</small>
                    <span>${tpl.is_mine ? '' : `<button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-report-type="template" data-report-id="${esc(tpl.id)}">${esc(bmt().reportBtn)}</button>`} <button type="button" class="ops-cb-btn ops-cb-btn-sm" data-clone-tpl="${esc(tpl.id)}">${esc(words.tplCloneBtn)}</button></span>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<p class="ops-cb-muted" style="margin:0">${esc(words.tplEmpty)}</p>`}
        </div>
      `;
    } else if (state.subTab === 'memory') {
      bodyHtml = `
        <div class="ops-cb-card">
          <h3>${esc(words.memTitle)}</h3>
          <p class="ops-cb-muted">${esc(words.memSub)}</p>
          <div class="ops-cb-field" style="max-width:320px">
            <label for="ops-mem-ctx">${esc(words.memCtxLbl)}</label>
            <select id="ops-mem-ctx">
              ${Object.entries(words.memContexts).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}
            </select>
          </div>
          <div class="ops-cb-field">
            <label for="ops-mem-rule">${esc(words.memRuleLbl)}</label>
            <textarea id="ops-mem-rule" rows="2" placeholder="${esc(words.memRulePh)}"></textarea>
          </div>
          <button type="button" class="ops-cb-btn" id="ops-mem-save">${esc(words.memSaveBtn)}</button>
        </div>

        <div class="ops-cb-card">
          ${state.memories.length ? `
            <div class="ops-cb-toggle-list">
              ${state.memories.map((m) => `
                <div class="ops-vote-row">
                  <div style="max-width:680px">
                    <h4>[${esc(m.context_key || 'general')}]</h4>
                    <p>${esc(m.user_correction)}</p>
                  </div>
                  <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-del-mem="${esc(m.id)}">${esc(words.memDeleteBtn)}</button>
                </div>
              `).join('')}
            </div>
          ` : `<p class="ops-cb-muted" style="margin:0">${esc(words.memEmpty)}</p>`}
        </div>
      `;
    } else if (state.subTab === 'automations') {
      bodyHtml = `
        <div class="ops-cb-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
            <div>
              <h3>${esc(words.autoTitle)}</h3>
              <p class="ops-cb-muted" style="margin-bottom:0">${esc(words.autoSub)}</p>
            </div>
            <button type="button" class="ops-cb-btn" id="ops-auto-eval">${esc(words.autoRunBtn)}</button>
          </div>
          <div class="ops-cb-grid2" style="margin-top:16px">
            <div class="ops-cb-field">
              <label for="ops-au-name">${esc(words.autoNameLbl)}</label>
              <input id="ops-au-name" type="text" placeholder="${esc(words.autoNamePh)}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-au-metric">${esc(words.autoMetricLbl)}</label>
              <select id="ops-au-metric">
                ${Object.entries(words.autoMetrics).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}
              </select>
            </div>
            <div class="ops-cb-field">
              <label for="ops-au-op">${esc(words.autoOpLbl)}</label>
              <select id="ops-au-op">
                <option value="<">&lt;</option>
                <option value="<=">&lt;=</option>
                <option value=">">&gt;</option>
                <option value=">=">&gt;=</option>
              </select>
            </div>
            <div class="ops-cb-field">
              <label for="ops-au-thresh">${esc(words.autoThreshLbl)}</label>
              <input id="ops-au-thresh" type="number" step="0.1" value="25">
            </div>
            <div class="ops-cb-field">
              <label for="ops-au-act">${esc(words.autoActLbl)}</label>
              <select id="ops-au-act">
                ${Object.entries(words.autoActions).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}
              </select>
            </div>
          </div>
          <button type="button" class="ops-cb-btn" id="ops-auto-add">${esc(words.autoAddBtn)}</button>
        </div>

        <div class="ops-cb-card">
          ${state.automations.length ? `
            <div class="ops-cb-toggle-list">
              ${state.automations.map((r) => `
                <div class="ops-vote-row">
                  <div style="max-width:620px">
                    <h4>${esc(r.name)} · <small style="color:${r.is_active ? 'var(--ops-positive,#1b5e20)' : 'var(--ops-muted,#7c7466)'}">${r.is_active ? esc(words.autoActive) : esc(words.autoPaused)}</small></h4>
                    <p>${esc(words.autoMetrics[r.metric] || r.metric)} <b>${esc(r.operator)} ${esc(r.threshold)}</b> → ${esc(words.autoActions[r.action_type] || r.action_type)}</p>
                    ${r.last_result ? `<small style="color:var(--od-accent-text,#5c4514)">${esc(r.last_result)}</small>` : ''}
                  </div>
                  <div class="ops-vote-ctrl">
                    <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-tog-rule="${esc(r.id)}">${r.is_active ? esc(tr3('Duraklat', 'Pause', 'Pausieren')) : esc(tr3('Aktifleştir', 'Activate', 'Aktivieren'))}</button>
                    <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-del-rule="${esc(r.id)}">✕</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<p class="ops-cb-muted" style="margin:0">${esc(words.autoEmpty)}</p>`}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="ops-cb-card">
          <h3>${esc(words.qaTitle)}</h3>
          <p class="ops-cb-muted">${esc(words.qaSub)}</p>
          <div class="ops-cb-field">
            <input id="ops-qa-title" type="text" placeholder="${esc(words.qaAskTitlePh)}">
          </div>
          <div class="ops-cb-field">
            <textarea id="ops-qa-body" rows="2" placeholder="${esc(words.qaAskBodyPh)}"></textarea>
          </div>
          <button type="button" class="ops-cb-btn" id="ops-qa-ask">${esc(words.qaAskBtn)}</button>

          <div class="ops-cb-toggle-list" style="margin-top:16px">
            ${state.questions.map((q) => `
              <div class="ops-qa-item">
                <div class="ops-mt-top">
                  <div>
                    <h4>${esc(q.title)}</h4>
                    <small style="color:var(--ops-muted,#787063)">${esc(q.author_name || tr3('OPS Üye', 'OPS Member', 'OPS-Mitglied'))}</small>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px">
                    <span class="ops-mt-reward">${q.status === 'solved' ? esc(words.qaSolved) : esc(words.qaOpen)}</span>
                    ${!q.is_mine ? `<button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-report-type="question" data-report-id="${esc(q.id)}">${esc(bmt().reportBtn)}</button>` : ''}
                  </div>
                </div>
                <p class="ops-mt-desc">${esc(q.body)}</p>
                ${(q.answers || []).map((a) => `
                  <div class="ops-qa-ans${a.is_accepted ? ' accepted' : ''}">
                    <div><b>${esc(a.author_name || tr3('Üye', 'Member', 'Mitglied'))}:</b> ${esc(a.body)}</div>
                    ${q.is_mine && q.status !== 'solved' && !a.is_mine ? `<div><button type="button" class="ops-cb-btn ops-cb-btn-sm" data-accept-ans="${esc(a.id)}">${esc(words.qaAcceptBtn)}</button></div>` : ''}
                  </div>
                `).join('')}
                ${q.status !== 'solved' ? `
                  <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <input type="text" id="ops-qa-ans-inp-${esc(q.id)}" placeholder="${esc(words.qaAnsPh)}" style="flex:1;min-width:220px;padding:8px 10px;border:1px solid var(--od-line,#d9d1c2);border-radius:9px">
                    <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-post-ans="${esc(q.id)}">${esc(words.qaAnsBtn)}</button>
                  </div>
                ` : ''}
              </div>
            `).join('')}
          </div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(words.roadmapTitle)}</h3>
          <p class="ops-cb-muted">${esc(words.roadmapSub)}</p>
          <div class="ops-cb-toggle-list">
            ${words.roadmap.map((item) => {
              const count = Number(votes[item.id] || 0);
              const voted = myVotes.includes(item.id);
              return `
                <div class="ops-vote-row">
                  <div><h4>${esc(item.title)}</h4><p>${esc(item.desc)}</p></div>
                  <div class="ops-vote-ctrl">
                    <span class="ops-vote-count">${count} ${esc(words.votesUnit)}</span>
                    <button type="button" class="${voted ? 'ops-cb-btn-ghost' : 'ops-cb-btn'} ops-cb-btn-sm" data-vote-id="${esc(item.id)}"${voted ? ' disabled' : ''}>${esc(voted ? words.votedBtn : words.voteBtn)}</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(words.feedbackTitle)}</h3>
          <div class="ops-cb-grid2" style="margin-top:12px">
            <div class="ops-cb-field">
              <label for="ops-fb-cat">${esc(words.feedbackCatLbl)}</label>
              <select id="ops-fb-cat">${Object.entries(words.feedbackCats).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}</select>
            </div>
            <div class="ops-cb-field">
              <label>${esc(words.feedbackRatingLbl)}</label>
              <div class="ops-stars" id="ops-fb-stars">
                ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="ops-star${n <= state.selectedRating ? ' on' : ''}" data-star="${n}">★</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="ops-cb-field">
            <label for="ops-fb-title">${esc(words.feedbackTitleLbl)}</label>
            <input id="ops-fb-title" type="text" placeholder="${esc(words.feedbackTitlePh)}">
          </div>
          <div class="ops-cb-field">
            <label for="ops-fb-msg">${esc(words.feedbackMsgLbl)}</label>
            <textarea id="ops-fb-msg" rows="3" placeholder="${esc(words.feedbackMsgPh)}"></textarea>
          </div>
          <button type="button" class="ops-cb-btn" id="ops-fb-send">${esc(words.feedbackSend)}</button>
        </div>
      `;
    }

    sec.innerHTML = `
      <div class="ops-cb-wrap">
        ${hubNavHtml('cobuild')}
        <div class="ops-cb-hero">
          <div>
            <div class="ops-cb-eyebrow">${esc(words.cobuildEyebrow)}</div>
            <h2>${esc(words.cobuildTitle)}</h2>
            <p>${esc(words.cobuildSub)}</p>
          </div>
          <div class="ops-cb-pill">
            <span>${esc(words.bonusBadge)}</span>
            <strong>+${bonus}</strong>
          </div>
        </div>
        <div class="ops-cb-card" style="padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap">
          <div>
            <div style="font-size:12px;font-weight:700;color:var(--od-accent-text,#8c631c);text-transform:uppercase;letter-spacing:.08em">${esc(tr3('Haftalık Topluluk & Görev Katkın', 'Weekly Circle & Mission Progress', 'Wöchentlicher Circle-Fortschritt'))}</div>
            <div style="font-size:13px;color:var(--ops-muted,#5e574c);margin-top:2px">${esc(tr3(`${completed.length} / ${words.tasks.length} OPS Mission tamamlandı · Kazanılan: +${bonus} analiz hakkı`, `${completed.length} / ${words.tasks.length} OPS Missions completed · Earned: +${bonus} analyses`, `${completed.length} / ${words.tasks.length} Aufgaben · +${bonus} Analysen`))}</div>
          </div>
          <div style="flex:1;min-width:160px;max-width:280px;height:10px;border-radius:999px;background:var(--od-well,#efe9dc);overflow:hidden">
            <div style="height:100%;width:${Math.min(100, Math.round((completed.length / Math.max(1, words.tasks.length)) * 100))}%;background:linear-gradient(90deg,#C9963A,#287A46);border-radius:999px;transition:width .4s ease"></div>
          </div>
        </div>
        <div class="ops-cb-subtabs">
          ${Object.entries(words.subTabs).map(([k, lbl]) => `
            <button type="button" class="ops-cb-subtab${state.subTab === k ? ' active' : ''}" data-subtab="${esc(k)}">${esc(lbl)}</button>
          `).join('')}
        </div>
        ${noticeHtml}
        ${bodyHtml}
      </div>
    `;

    bindCobuildHandlers(sec, words);
  }

  function bindCobuildHandlers(sec, words) {
    bindHubNav(sec);
    const setNotice = (text, ok) => {
      state.notice = { text, ok };
      renderCobuildSection();
    };

    sec.querySelectorAll('[data-subtab]').forEach((b) => {
      b.onclick = () => {
        state.subTab = b.dataset.subtab;
        state.notice = null;
        renderCobuildSection();
      };
    });

    sec.querySelectorAll('[data-open-task]').forEach((b) => {
      b.onclick = () => {
        state.activeTaskId = b.dataset.openTask;
        apiCall('/cobuild/missions/claim', { task_id: state.activeTaskId }).catch(() => {});
        renderCobuildSection();
      };
    });
    sec.querySelectorAll('[data-close-task]').forEach((b) => {
      b.onclick = () => { state.activeTaskId = ''; renderCobuildSection(); };
    });
    sec.querySelectorAll('[data-submit-task]').forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.submitTask;
        const txt = (sec.querySelector(`#ops-mt-input-${id}`)?.value || '').trim();
        if (txt.length < 10) return setNotice(words.taskShortErr, false);
        b.disabled = true; b.textContent = words.sending;
        try {
          const d = await apiCall('/feedback', { kind: 'task', category: 'microtask', task_id: id, title: id, message: txt });
          state.activeTaskId = '';
          state.notice = { text: `${words.taskClaimedMsg} (+${d.bonus_awarded || 0})`, ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    });

    sec.querySelectorAll('[data-peer-id]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          await apiCall('/cobuild/peer-review', { submission_id: Number(b.dataset.peerId), decision: b.dataset.peerDec });
          state.notice = { text: words.peerVotedMsg, ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    });

    const pubTplBtn = sec.querySelector('#ops-tpl-pub');
    if (pubTplBtn) {
      pubTplBtn.onclick = async () => {
        const title = (sec.querySelector('#ops-tpl-title')?.value || '').trim();
        const kind = sec.querySelector('#ops-tpl-kind')?.value || 'layout';
        const description = (sec.querySelector('#ops-tpl-desc')?.value || '').trim();
        if (title.length < 3) return setNotice(tr3('Şablon başlığı en az 3 karakter olmalıdır.', 'Template title must be at least 3 characters.', 'Titel muss mindestens 3 Zeichen haben.'), false);
        pubTplBtn.disabled = true;
        try {
          const payload_json = kind === 'layout' ? loadPrefs() : { prompt: description };
          await apiCall('/cobuild/templates', { kind, title, description, payload_json });
          state.notice = { text: words.tplPublishedMsg, ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    }

    sec.querySelectorAll('[data-clone-tpl]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          const d = await apiCall(`/cobuild/templates/${b.dataset.cloneTpl}/clone`, {});
          if (d.kind === 'layout' && d.payload_json) {
            const nextPrefs = { ...DEFAULT_PREFS, ...d.payload_json };
            savePrefs(nextPrefs);
            applyPrefs(nextPrefs);
            renderPersonalizeSection();
          } else if (d.payload_json && d.payload_json.prompt) {
            try { await navigator.clipboard.writeText(d.payload_json.prompt); } catch {}
          }
          state.notice = { text: words.tplClonedMsg, ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    });

    const memBtn = sec.querySelector('#ops-mem-save');
    if (memBtn) {
      memBtn.onclick = async () => {
        const ctx = sec.querySelector('#ops-mem-ctx')?.value || 'general';
        const rule = (sec.querySelector('#ops-mem-rule')?.value || '').trim();
        if (rule.length < 4) return setNotice(tr3('Lütfen AI için kısa bir kural yazın.', 'Please write a short rule for the AI.', 'Bitte geben Sie eine kurze KI-Regel ein.'), false);
        memBtn.disabled = true;
        try {
          await apiCall('/cobuild/ai-memory', { context_key: ctx, feedback_type: 'edited', user_correction: rule });
          state.notice = { text: words.memSavedMsg, ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    }
    sec.querySelectorAll('[data-del-mem]').forEach((b) => {
      b.onclick = async () => {
        try {
          await apiCall(`/cobuild/ai-memory/${b.dataset.delMem}`, undefined, 'DELETE');
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    });

    const autoAdd = sec.querySelector('#ops-auto-add');
    if (autoAdd) {
      autoAdd.onclick = async () => {
        const name = (sec.querySelector('#ops-au-name')?.value || '').trim();
        const metric = sec.querySelector('#ops-au-metric')?.value;
        const operator = sec.querySelector('#ops-au-op')?.value;
        const threshold = Number(sec.querySelector('#ops-au-thresh')?.value || 0);
        const action_type = sec.querySelector('#ops-au-act')?.value;
        if (name.length < 3) return setNotice(tr3('Kural adı en az 3 karakter olmalıdır.', 'Rule name must be at least 3 characters.', 'Regelname muss mindestens 3 Zeichen haben.'), false);
        autoAdd.disabled = true;
        try {
          await apiCall('/cobuild/automations', { name, metric, operator, threshold, action_type });
          state.notice = { text: tr3('Otomasyon kuralı eklendi.', 'Automation rule added.', 'Automationsregel hinzugefügt.'), ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    }
    const autoEval = sec.querySelector('#ops-auto-eval');
    if (autoEval) {
      autoEval.onclick = async () => {
        autoEval.disabled = true; autoEval.textContent = words.sending;
        try {
          const d = await apiCall('/cobuild/automations/evaluate', {}); // the server reads the account's own figures
          const hit = (d.triggered || []).length, gap = (d.unknown || []).length, unsent = (d.triggered || []).filter((x) => x.email_sent === false).length;
          state.notice = { text: tr3(`${d.evaluated || 0} kural kontrol edildi, ${hit} tanesi gerçekleşti.`, `${d.evaluated || 0} rules checked, ${hit} came true.`, `${d.evaluated || 0} Regeln geprüft, ${hit} eingetreten.`)
            + (gap ? ' ' + tr3(`${gap} kural için rakam bilinmiyor, kontrol edilemedi.`, `${gap} could not be checked because the figure is unknown.`, `${gap} nicht prüfbar, der Wert ist unbekannt.`) : '')
            + (unsent ? ' ' + tr3(`${unsent} uyarı e-postası gönderilemedi.`, `${unsent} alert e-mails could not be sent.`, `${unsent} Warn-E-Mails konnten nicht gesendet werden.`) : ''), ok: !unsent };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    }
    sec.querySelectorAll('[data-tog-rule]').forEach((b) => {
      b.onclick = async () => {
        try {
          await apiCall(`/cobuild/automations/${b.dataset.togRule}/toggle`, {});
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    });
    sec.querySelectorAll('[data-del-rule]').forEach((b) => {
      b.onclick = async () => {
        try {
          await apiCall(`/cobuild/automations/${b.dataset.delRule}`, undefined, 'DELETE');
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    });

    const qaAsk = sec.querySelector('#ops-qa-ask');
    if (qaAsk) {
      qaAsk.onclick = async () => {
        const title = (sec.querySelector('#ops-qa-title')?.value || '').trim();
        const body = (sec.querySelector('#ops-qa-body')?.value || '').trim();
        if (title.length < 5 || body.length < 10) return setNotice(tr3('Soru başlığı ve açıklaması girin.', 'Please enter a question title and details.', 'Bitte Titel und Beschreibung eingeben.'), false);
        qaAsk.disabled = true;
        try {
          await apiCall('/cobuild/qa/questions', { title, body });
          state.notice = { text: tr3('Sorunuz topluluk havuzunda açıldı!', 'Your question is now live in the Q&A pool!', 'Ihre Frage wurde veröffentlicht!'), ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    }
    sec.querySelectorAll('[data-post-ans]').forEach((b) => {
      b.onclick = async () => {
        const qid = b.dataset.postAns;
        const body = (sec.querySelector(`#ops-qa-ans-inp-${qid}`)?.value || '').trim();
        if (body.length < 10) return setNotice(tr3('Yanıtınız en az 10 karakter olmalıdır.', 'Your answer must be at least 10 characters.', 'Ihre Antwort muss mindestens 10 Zeichen lang sein.'), false);
        b.disabled = true;
        try {
          await apiCall(`/cobuild/qa/questions/${qid}/answers`, { body });
          state.notice = { text: tr3('Yanıtınız paylaşıldı!', 'Your answer was posted!', 'Ihre Antwort wurde veröffentlicht!'), ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    });
    sec.querySelectorAll('[data-accept-ans]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          const d = await apiCall(`/cobuild/qa/answers/${b.dataset.acceptAns}/accept`, {});
          state.notice = { text: tr3(`Çözüm onaylandı! Yanıt sahibine +${d.bounty_granted || 0} bonus analiz aktarıldı.`, `Solution accepted! +${d.bounty_granted || 0} bonus analyses granted to the author.`, `Lösung akzeptiert! +${d.bounty_granted || 0} Bonus-Analysen gutgeschrieben.`), ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    });
    sec.querySelectorAll('[data-report-type]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          await apiCall('/cobuild/report', { target_type: b.dataset.reportType, target_id: Number(b.dataset.reportId), reason: 'User report' });
          setNotice(bmt().reportedMsg, true);
        } catch (err) { setNotice(err.message, false); }
      };
    });

    sec.querySelectorAll('[data-vote-id]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          await apiCall('/feedback', { kind: 'vote', category: 'roadmap', task_id: b.dataset.voteId, title: b.dataset.voteId, message: 'Roadmap feature vote' });
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    });
    sec.querySelectorAll('[data-star]').forEach((star) => {
      star.onclick = () => {
        state.selectedRating = Number(star.dataset.star || 5);
        sec.querySelectorAll('[data-star]').forEach((s) => s.classList.toggle('on', Number(s.dataset.star) <= state.selectedRating));
      };
    });
    const fbSend = sec.querySelector('#ops-fb-send');
    if (fbSend) {
      fbSend.onclick = async () => {
        const category = sec.querySelector('#ops-fb-cat')?.value || 'feature';
        const title = (sec.querySelector('#ops-fb-title')?.value || '').trim();
        const message = (sec.querySelector('#ops-fb-msg')?.value || '').trim();
        if (!title || message.length < 5) return setNotice(words.feedbackErr, false);
        fbSend.disabled = true; fbSend.textContent = words.sending;
        try {
          await apiCall('/feedback', { kind: 'feedback', category, rating: state.selectedRating, title, message });
          state.notice = { text: words.feedbackSent, ok: true };
          await refreshAllCobuildData();
        } catch (err) { setNotice(err.message, false); }
      };
    }
  }

  function init() {
    injectStyles();
    ensureSidebarAndSections();
    renderPersonalizeSection();
    renderBenchmarkSection();
    renderCobuildSection();
    applyPrefs(loadPrefs());
    maybeApplyDefaultLanding(false);
    if (!document.documentElement.classList.contains('ops-auth-locked')) window.opsAfterSummary('preferences', syncCloudPrefs);
  }

  // The community tools and the benchmark ask for their data each time someone opens them, not at sign-in.
  const isOpen = (id) => Boolean(document.getElementById(id)?.classList.contains('exp2-legacy-mounted'));
  document.addEventListener('ops-section-open', (e) => { if (e.detail && e.detail.id === 'benchmark') refreshBenchmark(); });
  document.addEventListener('ops-community-open', (e) => {
    if (!e.detail || !e.detail.subTab) return; // the feed and the missions load their own data
    state.subTab = e.detail.subTab;
    renderCobuildSection();
    if (!document.documentElement.classList.contains('ops-auth-locked')) refreshAllCobuildData();
  });

  document.addEventListener('ops-auth-changed', (e) => {
    const owner = e && e.detail && e.detail.token ? (window.opsAccountOf ? window.opsAccountOf(e.detail.token) : e.detail.token) : '';
    if (owner !== dataOwner) {
      // These screens no longer reload at sign-in, so the previous account's answers must go now.
      Object.assign(state, JSON.parse(BLANK_DATA));
      renderBenchmarkSection();
      renderCobuildSection();
    }
    dataOwner = owner;
    if (!owner) return;
    setTimeout(() => {
      applyPrefs(loadPrefs());
      maybeApplyDefaultLanding(false);
      window.opsAfterSummary('preferences', syncCloudPrefs);
      if (isOpen('cobuild')) refreshAllCobuildData();
      if (isOpen('benchmark')) refreshBenchmark();
    }, 340);
  });

  document.addEventListener('ops-report-data-changed', () => {
    const p = loadPrefs();
    renderGoalCard(p, resolveTheme(p));
  });
  document.addEventListener('ops-language-change', () => {
    const goalPrefs = loadPrefs();
    renderGoalCard(goalPrefs, resolveTheme(goalPrefs));
    ensureSidebarAndSections();
    renderPersonalizeSection();
    renderBenchmarkSection();
    renderCobuildSection();
    const active = document.querySelector('aside .nav button.active');
    if (active && ['personalize', 'cobuild', 'benchmark'].includes(active.dataset.page)) {
      const cr = document.getElementById('crumb');
      if (cr) cr.textContent = (active.querySelector('span')?.textContent || '').trim();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
