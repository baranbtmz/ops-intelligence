(() => {
  const API_BASE = 'https://ops-intelligence-production.up.railway.app';
  const STORAGE_PREFIX = 'ops_personalize:';
  const DEFAULT_PREFS = {
    companyTitle: '',
    companySubtitle: '',
    theme: 'gold',
    defaultPage: 'overview',
    showOverviewChart: true,
    showOverviewInsight: true,
    showOverviewFocus: true,
    showCustomerSummary: true,
    showAiBlocks: true,
  };

  const THEMES = {
    gold: { label: { tr: 'Klasik Altın', en: 'Classic Gold', de: 'Klassisch Gold' }, accent: '#e8b84b', accentDark: '#c9972c', soft: '#fbf6e9', border: '#ebd8a4', textOnAccent: '#14120d' },
    emerald: { label: { tr: 'Zümrüt Yeşili', en: 'Emerald Green', de: 'Smaragdgrün' }, accent: '#2f6b3e', accentDark: '#1f512c', soft: '#eef7f0', border: '#b9dec3', textOnAccent: '#ffffff' },
    ocean: { label: { tr: 'Okyanus Mavisi', en: 'Ocean Blue', de: 'Ozeanblau' }, accent: '#2563eb', accentDark: '#1d4ed8', soft: '#eff6ff', border: '#bfdbfe', textOnAccent: '#ffffff' },
    slate: { label: { tr: 'Gece Grisi', en: 'Slate Onyx', de: 'Schiefer Onyx' }, accent: '#334155', accentDark: '#1e293b', soft: '#f1f5f9', border: '#cbd5e1', textOnAccent: '#ffffff' },
  };

  const I18N = {
    tr: {
      navPersonalize: 'Paneli Kişiselleştir',
      navCobuild: 'Siz de Bizimle Geliştirin',
      persEyebrow: 'Çalışma Alanı Özelleştirme',
      persTitle: 'Panelinizi kendinize göre şekillendirin.',
      persSub: 'Başlığı, vurgu rengini, açılış sekmesini ve görünür blokları markanıza uyarlayın.',
      identityTitle: 'Marka & Başlık Ayarları',
      companyTitleLbl: 'Özel Panel Başlığı',
      companyTitlePh: 'Örn. Aurelia Studio Yönetim Merkezi',
      companySubLbl: 'Alt Başlık / Slogan',
      companySubPh: 'Örn. Günlük kârlılık ve stok kontrolü',
      defaultPageLbl: 'Oturum Açıldığında Açılacak Varsayılan Sekme',
      pages: {
        overview: 'Genel bakış',
        ledger: 'Gelir & gider',
        customers: 'Müşteriler',
        insights: 'Akıllı içgörüler',
        connections: 'Bağlantılar',
        reports: 'Raporlar',
        plans: 'Plan & Abonelik',
      },
      themeTitle: 'Renk Teması',
      blocksTitle: 'Görünürlük Seçenekleri',
      blocks: {
        showOverviewChart: 'Genel bakış finansal grafik ve metrik kartları',
        showOverviewInsight: 'Yapay zekâ işletme özeti kartı',
        showOverviewFocus: 'Odak görevler ve hızlı aksiyon alanı',
        showCustomerSummary: 'Müşteri sekmesi özet KPI şeridi',
        showAiBlocks: 'Çalışma alanı Yapay Zekâ öneri ve koç barları',
      },
      savePrefs: 'Tercihleri Kaydet ve Uygula',
      resetPrefs: 'Varsayılana Sıfırla',
      prefsSaved: 'Kişiselleştirme ayarları kaydedildi ve anında uygulandı.',
      prefsReset: 'Varsayılan çalışma alanı görünümü geri yüklendi.',
      cobuildEyebrow: 'Topluluk Katkı Stüdyosu · Mikro Görevler',
      cobuildTitle: 'Siz de bizimle geliştirin, ekstra analiz kazanın.',
      cobuildSub: 'Mikro geri bildirim görevlerini tamamlayarak +5 ile +10 arası ücretsiz mağaza analizi hakkı kazanın ve ürün yol haritasını oylayın.',
      bonusBadge: 'Toplam Bonus Analiz Hakkınız:',
      tasksTitle: 'Mikro Görevler (Tamamla & Analiz Kazan)',
      tasksSub: 'Her görev hesabınıza tek seferlik kalıcı bonus analiz hakkı ekler.',
      taskRewardPrefix: '+',
      taskRewardSuffix: ' Analiz',
      taskDone: 'Tamamlandı',
      taskStart: 'Katkı Sağla',
      taskSubmit: 'Gönder & Ödülü Al',
      taskCancel: 'Kapat',
      taskPlaceholder: 'Kısa ve net yanıtınızı yazın (en az 10 karakter)...',
      taskShortErr: 'Lütfen ödül kazanmak için en az 10 karakterlik anlamlı bir yanıt yazın.',
      taskClaimedMsg: 'Katkınız kaydedildi! Hesabınıza bonus analiz hakkı eklendi.',
      roadmapTitle: 'Özellik Oylaması (Yol Haritası)',
      roadmapSub: 'Sıradaki geliştirmede görmek istediğiniz özelliği oylayın.',
      voteBtn: '+1 Oy Ver',
      votedBtn: 'Oylandı ✓',
      votesUnit: 'oy',
      feedbackTitle: 'Doğrudan Geri Bildirim & İstek Gönderin',
      feedbackCatLbl: 'Kategori',
      feedbackCats: {
        feature: 'Yeni Özellik Talebi',
        ux: 'Arayüz / Kullanım Kolaylığı',
        ai: 'Yapay Zekâ Kalitesi',
        bug: 'Hata Bildirimi',
      },
      feedbackRatingLbl: 'Deneyim Puanınız',
      feedbackTitleLbl: 'Konu Başlığı',
      feedbackTitlePh: 'Örn. Trendyol komisyon hesaplayıcısı eklensin',
      feedbackMsgLbl: 'Detaylar',
      feedbackMsgPh: 'Beklentilerinizi veya yaşadığınız durumu paylaşın...',
      feedbackSend: 'Geri Bildirimi Gönder',
      feedbackSent: 'Teşekkürler! Geri bildiriminiz kurucu ekibimize iletildi.',
      feedbackErr: 'Lütfen başlık ve en az 5 karakterlik mesaj girin.',
      authRequired: 'Bu işlemi kaydetmek için oturum açmanız gerekiyor.',
      sending: 'Gönderiliyor…',
      tasks: [
        {
          id: 'mt_ai_workflow',
          reward: 5,
          title: 'AI İş Akışı Değerlendirmesi',
          desc: 'OPS Asistanı veya Akıllı İçgörüler çıktısında hangi karar sorusu sizin işinizi en çok hızlandırır?',
        },
        {
          id: 'mt_integration_vote',
          reward: 5,
          title: 'Yeni Kanal / Pazaryeri İhtiyacı',
          desc: 'Shopify dışında bağlamak istediğiniz ilk satış kanalı veya reklam platformu hangisi ve neden?',
        },
        {
          id: 'mt_bug_ux_report',
          reward: 10,
          title: 'Kullanıcı Deneyimi & Hata Avı',
          desc: 'Panelde kafa karıştıran bir ifade, buton ya da yavaş hissettiren bir ekran fark ettiniz mi?',
        },
        {
          id: 'mt_layout_template',
          reward: 5,
          title: 'Rapor & Kart Yerleşimi Önerisi',
          desc: 'Sabah paneli açtığınızda en üstte tek bakışta görmek istediğiniz 3 metrik hangisi?',
        },
      ],
      roadmap: [
        { id: 'vote_trendyol', title: 'Trendyol & Hepsiburada Canlı Senkronizasyon', desc: 'Komisyon, kargo kesintisi ve iade oranlarını tek panelde birleştirin.' },
        { id: 'vote_meta_roas', title: 'Meta Ads & Google Ads Canlı ROAS Bağlantısı', desc: 'Gerçek reklam harcamasını ürün bazlı net kârla otomatik eşleştirin.' },
        { id: 'vote_auto_flows', title: 'Otomatik Müşteri E-posta & WhatsApp Akışları', desc: 'Sepet terk ve VIP geri kazanım kampanyalarını zamanlayıp otomatik gönderin.' },
        { id: 'vote_stock_alert', title: 'Akıllı Stok Tükenme & Sipariş Alarmı', desc: 'Satış hızına göre kritik eşiğe düşen SKU’lar için erken uyarı alın.' },
      ],
    },
    en: {
      navPersonalize: 'Customize Panel',
      navCobuild: 'Co-Build & Feedback',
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
        ledger: 'Revenue & expenses',
        customers: 'Customers',
        insights: 'Smart insights',
        connections: 'Connections',
        reports: 'Reports',
        plans: 'Plan & Billing',
      },
      themeTitle: 'Accent Theme',
      blocksTitle: 'Visible Dashboard Blocks',
      blocks: {
        showOverviewChart: 'Overview financial chart & KPI strip',
        showOverviewInsight: 'AI Business Summary card',
        showOverviewFocus: 'Focus tasks & quick action area',
        showCustomerSummary: 'Customers tab KPI strip',
        showAiBlocks: 'Workspace AI advisor & coach bars',
      },
      savePrefs: 'Save & Apply Preferences',
      resetPrefs: 'Reset to Defaults',
      prefsSaved: 'Personalization settings saved and applied.',
      prefsReset: 'Default workspace layout restored.',
      cobuildEyebrow: 'Community Studio · Micro-Tasks',
      cobuildTitle: 'Co-build OPS with us and earn bonus analyses.',
      cobuildSub: 'Complete quick product micro-tasks for +5 to +10 extra store analyses and vote on what we ship next.',
      bonusBadge: 'Your Bonus Analyses Balance:',
      tasksTitle: 'Micro-Tasks (Complete & Earn Analyses)',
      tasksSub: 'Each completed micro-task credits permanent bonus analyses to your account.',
      taskRewardPrefix: '+',
      taskRewardSuffix: ' Analyses',
      taskDone: 'Completed',
      taskStart: 'Contribute',
      taskSubmit: 'Submit & Claim Reward',
      taskCancel: 'Close',
      taskPlaceholder: 'Write a clear response (minimum 10 characters)...',
      taskShortErr: 'Please write at least 10 characters to claim your reward.',
      taskClaimedMsg: 'Contribution recorded! Bonus analyses have been added to your account.',
      roadmapTitle: 'Feature Voting (Public Roadmap)',
      roadmapSub: 'Vote for the capabilities you want us to prioritize next.',
      voteBtn: '+1 Vote',
      votedBtn: 'Voted ✓',
      votesUnit: 'votes',
      feedbackTitle: 'Direct Feedback & Feature Request',
      feedbackCatLbl: 'Category',
      feedbackCats: {
        feature: 'Feature Request',
        ux: 'UX / Usability',
        ai: 'AI Response Quality',
        bug: 'Bug Report',
      },
      feedbackRatingLbl: 'Experience Rating',
      feedbackTitleLbl: 'Subject',
      feedbackTitlePh: 'e.g. Add automated supplier reorder thresholds',
      feedbackMsgLbl: 'Details',
      feedbackMsgPh: 'Tell us what would help your daily operations most...',
      feedbackSend: 'Send Feedback',
      feedbackSent: 'Thank you! Your feedback has been delivered to our team.',
      feedbackErr: 'Please enter a subject and a message (at least 5 characters).',
      authRequired: 'Please sign in to save your contribution.',
      sending: 'Sending…',
      tasks: [
        {
          id: 'mt_ai_workflow',
          reward: 5,
          title: 'AI Decision Prompt Review',
          desc: 'Which business question inside Smart Insights or OPS Assistant saves you the most time?',
        },
        {
          id: 'mt_integration_vote',
          reward: 5,
          title: 'Next Sales or Ad Integration',
          desc: 'Beyond Shopify, which marketplace or ad channel do you want connected first and why?',
        },
        {
          id: 'mt_bug_ux_report',
          reward: 10,
          title: 'UX & Friction Hunt',
          desc: 'Did you notice any confusing label, button, or workflow step anywhere in the panel?',
        },
        {
          id: 'mt_layout_template',
          reward: 5,
          title: 'Morning Briefing Layout',
          desc: 'Which 3 metrics do you want to see at a glance right when opening the workspace?',
        },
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
      navCobuild: 'Mitgestalten & Feedback',
      persEyebrow: 'Arbeitsbereich-Anpassung',
      persTitle: 'Passen Sie Ihr Dashboard an.',
      persSub: 'Passen Sie Titel, Akzentfarbe, Start-Tab und sichtbare Blöcke an Ihre Marke an.',
      identityTitle: 'Marken- & Titel-Einstellungen',
      companyTitleLbl: 'Benutzerdefinierter Titel',
      companyTitlePh: 'z.B. Aurelia Studio Zentrale',
      companySubLbl: 'Untertitel / Slogan',
      companySubPh: 'z.B. Tägliche Margen- und Bestandskontrolle',
      defaultPageLbl: 'Standard-Tab nach Anmeldung',
      pages: {
        overview: 'Übersicht',
        ledger: 'Einnahmen & Ausgaben',
        customers: 'Kunden',
        insights: 'Smarte Einblicke',
        connections: 'Verbindungen',
        reports: 'Berichte',
        plans: 'Tarif & Abo',
      },
      themeTitle: 'Farbthema',
      blocksTitle: 'Sichtbarkeit der Blöcke',
      blocks: {
        showOverviewChart: 'Übersicht Finanzgrafik & Kennzahlen',
        showOverviewInsight: 'KI-Unternehmenszusammenfassung',
        showOverviewFocus: 'Fokus-Aufgaben & Schnellaktionen',
        showCustomerSummary: 'Kunden-Tab KPI-Leiste',
        showAiBlocks: 'KI-Assistent & Berater-Leisten',
      },
      savePrefs: 'Einstellungen speichern',
      resetPrefs: 'Zurücksetzen',
      prefsSaved: 'Anpassungen gespeichert und direkt angewendet.',
      prefsReset: 'Standardansicht wurde wiederhergestellt.',
      cobuildEyebrow: 'Community-Studio · Mikro-Aufgaben',
      cobuildTitle: 'Mitgestalten und Bonus-Analysen erhalten.',
      cobuildSub: 'Erledigen Sie kurze Mikro-Aufgaben für +5 bis +10 Bonus-Analysen und stimmen Sie über neue Funktionen ab.',
      bonusBadge: 'Ihr Bonus-Analyse-Guthaben:',
      tasksTitle: 'Mikro-Aufgaben (Erledigen & Analysen verdienen)',
      tasksSub: 'Jede Aufgabe schreibt Ihrem Konto dauerhaft Bonus-Analysen gut.',
      taskRewardPrefix: '+',
      taskRewardSuffix: ' Analysen',
      taskDone: 'Erledigt',
      taskStart: 'Beitragen',
      taskSubmit: 'Absenden & Bonus erhalten',
      taskCancel: 'Schließen',
      taskPlaceholder: 'Kurze Antwort eingeben (mind. 10 Zeichen)...',
      taskShortErr: 'Bitte geben Sie mindestens 10 Zeichen ein.',
      taskClaimedMsg: 'Beitrag gespeichert! Bonus-Analysen wurden gutgeschrieben.',
      roadmapTitle: 'Feature-Abstimmung (Roadmap)',
      roadmapSub: 'Stimmen Sie für die Funktionen, die als Nächstes erscheinen sollen.',
      voteBtn: '+1 Stimme',
      votedBtn: 'Abgestimmt ✓',
      votesUnit: 'Stimmen',
      feedbackTitle: 'Direktes Feedback & Wunschliste',
      feedbackCatLbl: 'Kategorie',
      feedbackCats: {
        feature: 'Funktionswunsch',
        ux: 'Bedienbarkeit / UX',
        ai: 'KI-Qualität',
        bug: 'Fehlerbericht',
      },
      feedbackRatingLbl: 'Bewertung',
      feedbackTitleLbl: 'Betreff',
      feedbackTitlePh: 'z.B. Automatische Nachbestellungs-Warnung',
      feedbackMsgLbl: 'Details',
      feedbackMsgPh: 'Was würde Ihren Alltag am meisten erleichtern?',
      feedbackSend: 'Feedback senden',
      feedbackSent: 'Vielen Dank! Ihr Feedback wurde an unser Team übermittelt.',
      feedbackErr: 'Bitte Betreff und Nachricht (mind. 5 Zeichen) eingeben.',
      authRequired: 'Bitte melden Sie sich an, um Ihren Beitrag zu speichern.',
      sending: 'Wird gesendet…',
      tasks: [
        { id: 'mt_ai_workflow', reward: 5, title: 'KI-Workflow-Feedback', desc: 'Welche Frage im KI-Assistenten spart Ihnen im Alltag die meiste Zeit?' },
        { id: 'mt_integration_vote', reward: 5, title: 'Nächste Kanal-Integration', desc: 'Welchen Marktplatz oder Werbekanal möchten Sie neben Shopify zuerst verbinden?' },
        { id: 'mt_bug_ux_report', reward: 10, title: 'UX- & Fehler-Check', desc: 'Ist Ihnen im Panel ein unklarer Begriff oder ein umständlicher Schritt aufgefallen?' },
        { id: 'mt_layout_template', reward: 5, title: 'Morgen-Briefing Layout', desc: 'Welche 3 Kennzahlen möchten Sie direkt nach dem Öffnen ganz oben sehen?' },
      ],
      roadmap: [
        { id: 'vote_trendyol', title: 'Marktplatz-Gebühren & Auszahlungs-Sync', desc: 'Provisionen und Nettoauszahlungen zentral verfolgen.' },
        { id: 'vote_meta_roas', title: 'Live Meta & Google Ads ROAS Sync', desc: 'Tägliche Werbeausgaben direkt der Produktmarge gegenüberstellen.' },
        { id: 'vote_auto_flows', title: 'Automatisierte E-Mail- & Kampagnenflows', desc: 'VIP- und Rückgewinnungskampagnen zeitgesteuert versenden.' },
        { id: 'vote_stock_alert', title: 'Smarte Bestands- & Nachbestell-Alarme', desc: 'Frühwarnung bei schnell drehenden Artikeln.' },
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
  function getToken() {
    return sessionStorage.getItem('ops_account_session') || localStorage.getItem('ops_token') || '';
  }
  function getCurrentEmail() {
    try {
      const saved = JSON.parse(localStorage.getItem('ops_saved_accounts') || '[]');
      if (Array.isArray(saved) && saved[0] && saved[0].email) return saved[0].email.toLowerCase();
    } catch {}
    return 'guest';
  }
  function prefsKey() {
    return STORAGE_PREFIX + getCurrentEmail();
  }
  function loadPrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(prefsKey()) || '{}');
      return { ...DEFAULT_PREFS, ...(raw && typeof raw === 'object' ? raw : {}) };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }
  function savePrefs(p) {
    try {
      localStorage.setItem(prefsKey(), JSON.stringify(p));
    } catch {}
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function injectStyles() {
    if (document.getElementById('ops-cobuild-styles')) return;
    const style = document.createElement('style');
    style.id = 'ops-cobuild-styles';
    style.textContent = `
      .ops-cb-wrap{max-width:1040px;display:grid;gap:20px}
      .ops-cb-hero{background:linear-gradient(135deg,#181510 0%,#2b2416 100%);color:#fbf8f0;border-radius:18px;padding:24px 26px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;box-shadow:0 16px 36px rgba(20,18,13,.12)}
      .ops-cb-eyebrow{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--ops-accent,#e8b84b);font-weight:700;margin-bottom:6px}
      .ops-cb-hero h2{margin:0 0 6px;font-size:24px;line-height:1.2}
      .ops-cb-hero p{margin:0;color:#d6ceb8;font-size:14px;max-width:620px}
      .ops-cb-pill{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:12px 16px;text-align:right}
      .ops-cb-pill span{display:block;font-size:11px;color:#d6ceb8;margin-bottom:2px}
      .ops-cb-pill strong{font-size:22px;color:var(--ops-accent,#e8b84b)}
      .ops-cb-card{background:#fff;border:1px solid #e7e1d5;border-radius:16px;padding:20px 22px}
      .ops-cb-card h3{margin:0 0 6px;font-size:16px;color:#171510}
      .ops-cb-muted{margin:0 0 14px;font-size:13px;color:#6e675b}
      .ops-cb-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
      .ops-cb-field{display:grid;gap:6px;margin-bottom:12px}
      .ops-cb-field label{font-size:12px;font-weight:600;color:#4a443b}
      .ops-cb-field input,.ops-cb-field select,.ops-cb-field textarea{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d9d1c2;border-radius:10px;font:inherit;font-size:13.5px;background:#fcfbf8;color:#171510}
      .ops-cb-swatches{display:flex;gap:10px;flex-wrap:wrap}
      .ops-cb-swatch{display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:12px;border:1.5px solid #dfd7c8;background:#fff;cursor:pointer;font-size:13px;font-weight:600;color:#171510;transition:all .15s}
      .ops-cb-swatch.active{border-color:var(--ops-accent,#e8b84b);background:var(--ops-accent-soft,#fbf6e9);box-shadow:0 4px 12px rgba(0,0,0,.06)}
      .ops-cb-dot{width:14px;height:14px;border-radius:50%;display:inline-block}
      .ops-cb-toggle-list{display:grid;gap:10px}
      .ops-cb-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid #eee8db;border-radius:10px;background:#faf8f3;font-size:13.5px;cursor:pointer}
      .ops-cb-toggle input{width:18px;height:18px;accent-color:var(--ops-accent,#e8b84b);cursor:pointer}
      .ops-cb-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}
      .ops-cb-btn{padding:10px 16px;border-radius:10px;border:none;font:inherit;font-size:13px;font-weight:700;cursor:pointer;background:var(--ops-accent,#e8b84b);color:var(--ops-accent-ink,#14120d);transition:filter .15s}
      .ops-cb-btn:hover{filter:brightness(.96)}
      .ops-cb-btn-ghost{padding:10px 14px;border-radius:10px;border:1px solid #d9d1c2;background:#fff;color:#3d372e;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
      .ops-cb-btn-sm{padding:7px 12px;font-size:12px;border-radius:8px}
      .ops-cb-msg{padding:10px 12px;border-radius:10px;font-size:13px;margin-top:10px}
      .ops-cb-msg.ok{background:#edf7ed;color:#1b5e20;border:1px solid #c3e6cb}
      .ops-cb-msg.err{background:#fdf2f2;color:#9b1c1c;border:1px solid #f5c6cb}
      .ops-mt-card{border:1px solid #e7e1d5;border-radius:14px;padding:15px 16px;background:#fcfbf8;display:grid;gap:10px}
      .ops-mt-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
      .ops-mt-top h4{margin:0;font-size:14.5px;color:#171510}
      .ops-mt-reward{padding:4px 9px;border-radius:99px;font-size:11.5px;font-weight:700;background:var(--ops-accent-soft,#fbf6e9);color:#5c4514;border:1px solid var(--ops-accent-border,#ebd8a4);white-space:nowrap}
      .ops-mt-desc{margin:0;font-size:13px;color:#5e574c;line-height:1.45}
      .ops-mt-form{display:grid;gap:8px;padding-top:6px;border-top:1px dashed #e2dac9}
      .ops-vote-row{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:12px 14px;border:1px solid #ebe4d7;border-radius:12px;background:#fcfbf8}
      .ops-vote-row h4{margin:0 0 3px;font-size:14px;color:#171510}
      .ops-vote-row p{margin:0;font-size:12.5px;color:#665f53}
      .ops-vote-ctrl{display:flex;align-items:center;gap:10px;flex-shrink:0}
      .ops-vote-count{font-size:12.5px;font-weight:700;color:#5a5347;min-width:48px;text-align:right}
      .ops-stars{display:flex;gap:6px}
      .ops-star{width:34px;height:34px;border-radius:9px;border:1px solid #dfd7c8;background:#fff;cursor:pointer;font-size:16px;color:#a09788;display:grid;place-items:center}
      .ops-star.on{background:var(--ops-accent-soft,#fbf6e9);border-color:var(--ops-accent,#e8b84b);color:#c28715}
    `;
    document.head.appendChild(style);
  }

  let origTitle = null;
  let origSub = null;
  function applyPrefs(prefs) {
    const p = { ...DEFAULT_PREFS, ...(prefs || {}) };
    const theme = THEMES[p.theme] || THEMES.gold;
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
    dynStyle.textContent = `
      .nav button.active, .nav [data-page].active { border-color: ${theme.accent}66 !important; color: ${theme.accent} !important; }
      .btn-gold, .ops-btn-gold { background: ${theme.accent} !important; color: ${theme.textOnAccent} !important; }
    `;

    const h1 = document.querySelector('#overview .heading h1');
    const sub = document.querySelector('#overview .heading p.muted, #overview .heading .muted');
    if (h1) {
      if (origTitle === null) origTitle = h1.textContent;
      h1.textContent = p.companyTitle && p.companyTitle.trim() ? p.companyTitle.trim() : origTitle;
    }
    if (sub) {
      if (origSub === null) origSub = sub.textContent;
      sub.textContent = p.companySubtitle && p.companySubtitle.trim() ? p.companySubtitle.trim() : origSub;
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
      if (targetBtn && typeof window.go === 'function') {
        window.go(p.defaultPage);
      }
    }
  }

  let feedbackSummary = { completed_tasks: [], votes: {}, my_votes: [], bonus_analyses: 0 };
  let activeTaskId = '';

  async function fetchFeedbackSummary() {
    const tok = getToken();
    if (!tok) return;
    try {
      const r = await fetch(`${API_BASE}/feedback/summary`, {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (r.ok) {
        feedbackSummary = await r.json();
        renderCobuildSection();
      }
    } catch {}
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
      btn.innerHTML = `<span style="width:18px;display:inline-block;text-align:center">${icon}</span><span>${esc(label)}</span>`;
      btn.onclick = () => {
        if (typeof window.go === 'function') window.go(id);
        else {
          document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
          document.querySelectorAll('[data-page]').forEach((b) => b.classList.remove('active'));
          const sec = document.getElementById(id);
          if (sec) sec.classList.add('active');
          btn.classList.add('active');
        }
        if (id === 'cobuild') fetchFeedbackSummary();
        if (id === 'personalize') renderPersonalizeSection();
      };
    };

    bindNavBtn('personalize', '⚙', words.navPersonalize);
    bindNavBtn('cobuild', '⚑', words.navCobuild);

    if (!document.getElementById('personalize')) {
      const sec = document.createElement('section');
      sec.id = 'personalize';
      sec.className = 'section';
      content.appendChild(sec);
    }
    if (!document.getElementById('cobuild')) {
      const sec = document.createElement('section');
      sec.id = 'cobuild';
      sec.className = 'section';
      content.appendChild(sec);
    }
  }

  function renderPersonalizeSection() {
    const sec = document.getElementById('personalize');
    if (!sec) return;
    const words = t();
    const langKey = getLangKey();
    const prefs = loadPrefs();

    sec.innerHTML = `
      <div class="ops-cb-wrap">
        <div class="ops-cb-hero">
          <div>
            <div class="ops-cb-eyebrow">${esc(words.persEyebrow)}</div>
            <h2>${esc(words.persTitle)}</h2>
            <p>${esc(words.persSub)}</p>
          </div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(words.identityTitle)}</h3>
          <div class="ops-cb-grid2" style="margin-top:12px">
            <div class="ops-cb-field">
              <label for="ops-p-title">${esc(words.companyTitleLbl)}</label>
              <input id="ops-p-title" type="text" value="${esc(prefs.companyTitle)}" placeholder="${esc(words.companyTitlePh)}">
            </div>
            <div class="ops-cb-field">
              <label for="ops-p-sub">${esc(words.companySubLbl)}</label>
              <input id="ops-p-sub" type="text" value="${esc(prefs.companySubtitle)}" placeholder="${esc(words.companySubPh)}">
            </div>
          </div>
          <div class="ops-cb-field" style="max-width:360px">
            <label for="ops-p-page">${esc(words.defaultPageLbl)}</label>
            <select id="ops-p-page">
              ${Object.entries(words.pages).map(([k, v]) => `<option value="${esc(k)}"${prefs.defaultPage === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(words.themeTitle)}</h3>
          <div class="ops-cb-swatches" id="ops-p-swatches" style="margin-top:10px">
            ${Object.entries(THEMES).map(([k, th]) => `
              <button type="button" class="ops-cb-swatch${prefs.theme === k ? ' active' : ''}" data-theme="${esc(k)}">
                <span class="ops-cb-dot" style="background:${th.accent}"></span>
                <span>${esc(th.label[langKey] || th.label.en)}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="ops-cb-card">
          <h3>${esc(words.blocksTitle)}</h3>
          <div class="ops-cb-toggle-list" style="margin-top:10px">
            ${Object.entries(words.blocks).map(([k, label]) => `
              <label class="ops-cb-toggle">
                <span>${esc(label)}</span>
                <input type="checkbox" data-pref-flag="${esc(k)}"${prefs[k] !== false ? ' checked' : ''}>
              </label>
            `).join('')}
          </div>
          <div class="ops-cb-actions" style="margin-top:16px">
            <button type="button" class="ops-cb-btn" id="ops-p-save">${esc(words.savePrefs)}</button>
            <button type="button" class="ops-cb-btn-ghost" id="ops-p-reset">${esc(words.resetPrefs)}</button>
          </div>
          <div id="ops-p-msg"></div>
        </div>
      </div>
    `;

    let selectedTheme = prefs.theme || 'gold';
    sec.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.onclick = () => {
        selectedTheme = btn.dataset.theme;
        sec.querySelectorAll('[data-theme]').forEach((b) => b.classList.toggle('active', b === btn));
        applyPrefs({ ...prefs, theme: selectedTheme });
      };
    });

    const msgBox = sec.querySelector('#ops-p-msg');
    sec.querySelector('#ops-p-save').onclick = () => {
      const next = {
        companyTitle: sec.querySelector('#ops-p-title').value.trim(),
        companySubtitle: sec.querySelector('#ops-p-sub').value.trim(),
        defaultPage: sec.querySelector('#ops-p-page').value || 'overview',
        theme: selectedTheme,
      };
      sec.querySelectorAll('[data-pref-flag]').forEach((cb) => {
        next[cb.dataset.prefFlag] = !!cb.checked;
      });
      savePrefs(next);
      applyPrefs(next);
      msgBox.innerHTML = `<div class="ops-cb-msg ok">${esc(words.prefsSaved)}</div>`;
    };

    sec.querySelector('#ops-p-reset').onclick = () => {
      const next = { ...DEFAULT_PREFS };
      savePrefs(next);
      applyPrefs(next);
      renderPersonalizeSection();
      const box = document.querySelector('#personalize #ops-p-msg');
      if (box) box.innerHTML = `<div class="ops-cb-msg ok">${esc(words.prefsReset)}</div>`;
    };
  }

  let selectedRating = 5;
  function renderCobuildSection() {
    const sec = document.getElementById('cobuild');
    if (!sec) return;
    const words = t();
    const completed = Array.isArray(feedbackSummary.completed_tasks) ? feedbackSummary.completed_tasks : [];
    const votes = feedbackSummary.votes || {};
    const myVotes = Array.isArray(feedbackSummary.my_votes) ? feedbackSummary.my_votes : [];
    const bonus = Number(feedbackSummary.bonus_analyses || 0);

    sec.innerHTML = `
      <div class="ops-cb-wrap">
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

        <div class="ops-cb-card">
          <h3>${esc(words.tasksTitle)}</h3>
          <p class="ops-cb-muted">${esc(words.tasksSub)}</p>
          <div class="ops-cb-grid2">
            ${words.tasks.map((task) => {
              const done = completed.includes(task.id);
              const open = activeTaskId === task.id && !done;
              return `
                <div class="ops-mt-card">
                  <div class="ops-mt-top">
                    <h4>${esc(task.title)}</h4>
                    <span class="ops-mt-reward">${esc(words.taskRewardPrefix)}${task.reward}${esc(words.taskRewardSuffix)}</span>
                  </div>
                  <p class="ops-mt-desc">${esc(task.desc)}</p>
                  ${done ? `<div class="ops-cb-msg ok" style="margin:0">✓ ${esc(words.taskDone)}</div>` : open ? `
                    <div class="ops-mt-form">
                      <textarea rows="3" id="ops-mt-input-${esc(task.id)}" placeholder="${esc(words.taskPlaceholder)}"></textarea>
                      <div class="ops-cb-actions">
                        <button type="button" class="ops-cb-btn ops-cb-btn-sm" data-submit-task="${esc(task.id)}">${esc(words.taskSubmit)}</button>
                        <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-close-task="1">${esc(words.taskCancel)}</button>
                      </div>
                      <div id="ops-mt-err-${esc(task.id)}"></div>
                    </div>
                  ` : `
                    <div><button type="button" class="ops-cb-btn ops-cb-btn-sm" data-open-task="${esc(task.id)}">${esc(words.taskStart)}</button></div>
                  `}
                </div>
              `;
            }).join('')}
          </div>
          <div id="ops-mt-global-msg"></div>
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
                  <div>
                    <h4>${esc(item.title)}</h4>
                    <p>${esc(item.desc)}</p>
                  </div>
                  <div class="ops-vote-ctrl">
                    <span class="ops-vote-count">${count} ${esc(words.votesUnit)}</span>
                    <button type="button" class="${voted ? 'ops-cb-btn-ghost' : 'ops-cb-btn'} ops-cb-btn-sm" data-vote-id="${esc(item.id)}"${voted ? ' disabled' : ''}>
                      ${esc(voted ? words.votedBtn : words.voteBtn)}
                    </button>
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
              <select id="ops-fb-cat">
                ${Object.entries(words.feedbackCats).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}
              </select>
            </div>
            <div class="ops-cb-field">
              <label>${esc(words.feedbackRatingLbl)}</label>
              <div class="ops-stars" id="ops-fb-stars">
                ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="ops-star${n <= selectedRating ? ' on' : ''}" data-star="${n}">★</button>`).join('')}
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
          <div id="ops-fb-status"></div>
        </div>
      </div>
    `;

    sec.querySelectorAll('[data-open-task]').forEach((btn) => {
      btn.onclick = () => {
        activeTaskId = btn.dataset.openTask;
        renderCobuildSection();
      };
    });
    sec.querySelectorAll('[data-close-task]').forEach((btn) => {
      btn.onclick = () => {
        activeTaskId = '';
        renderCobuildSection();
      };
    });

    sec.querySelectorAll('[data-submit-task]').forEach((btn) => {
      btn.onclick = async () => {
        const taskId = btn.dataset.submitTask;
        const input = sec.querySelector(`#ops-mt-input-${taskId}`);
        const errBox = sec.querySelector(`#ops-mt-err-${taskId}`);
        const txt = (input && input.value || '').trim();
        if (txt.length < 10) {
          if (errBox) errBox.innerHTML = `<div class="ops-cb-msg err">${esc(words.taskShortErr)}</div>`;
          return;
        }
        const tok = getToken();
        if (!tok) {
          if (errBox) errBox.innerHTML = `<div class="ops-cb-msg err">${esc(words.authRequired)}</div>`;
          return;
        }
        btn.disabled = true;
        btn.textContent = words.sending;
        try {
          const r = await fetch(`${API_BASE}/feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
            body: JSON.stringify({
              kind: 'task',
              category: 'microtask',
              task_id: taskId,
              title: taskId,
              message: txt,
            }),
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.detail || words.authRequired);
          activeTaskId = '';
          await fetchFeedbackSummary();
          const g = document.querySelector('#cobuild #ops-mt-global-msg');
          if (g) g.innerHTML = `<div class="ops-cb-msg ok">${esc(words.taskClaimedMsg)} (+${d.bonus_awarded || 0})</div>`;
        } catch (err) {
          btn.disabled = false;
          btn.textContent = words.taskSubmit;
          if (errBox) errBox.innerHTML = `<div class="ops-cb-msg err">${esc(err.message || words.authRequired)}</div>`;
        }
      };
    });

    sec.querySelectorAll('[data-vote-id]').forEach((btn) => {
      btn.onclick = async () => {
        const voteId = btn.dataset.voteId;
        const tok = getToken();
        if (!tok) return;
        btn.disabled = true;
        try {
          const r = await fetch(`${API_BASE}/feedback`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
            body: JSON.stringify({
              kind: 'vote',
              category: 'roadmap',
              task_id: voteId,
              title: voteId,
              message: 'Roadmap feature vote',
            }),
          });
          if (r.ok) await fetchFeedbackSummary();
        } catch {
          btn.disabled = false;
        }
      };
    });

    sec.querySelectorAll('[data-star]').forEach((star) => {
      star.onclick = () => {
        selectedRating = Number(star.dataset.star || 5);
        sec.querySelectorAll('[data-star]').forEach((s) => s.classList.toggle('on', Number(s.dataset.star) <= selectedRating));
      };
    });

    const sendBtn = sec.querySelector('#ops-fb-send');
    sendBtn.onclick = async () => {
      const cat = sec.querySelector('#ops-fb-cat').value;
      const title = sec.querySelector('#ops-fb-title').value.trim();
      const message = sec.querySelector('#ops-fb-msg').value.trim();
      const box = sec.querySelector('#ops-fb-status');
      if (!title || message.length < 5) {
        box.innerHTML = `<div class="ops-cb-msg err">${esc(words.feedbackErr)}</div>`;
        return;
      }
      const tok = getToken();
      if (!tok) {
        box.innerHTML = `<div class="ops-cb-msg err">${esc(words.authRequired)}</div>`;
        return;
      }
      sendBtn.disabled = true;
      sendBtn.textContent = words.sending;
      try {
        const r = await fetch(`${API_BASE}/feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({ kind: 'feedback', category: cat, rating: selectedRating, title, message }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.detail || words.feedbackErr);
        sec.querySelector('#ops-fb-title').value = '';
        sec.querySelector('#ops-fb-msg').value = '';
        box.innerHTML = `<div class="ops-cb-msg ok">${esc(words.feedbackSent)}</div>`;
      } catch (err) {
        box.innerHTML = `<div class="ops-cb-msg err">${esc(err.message || words.feedbackErr)}</div>`;
      } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = words.feedbackSend;
      }
    };
  }

  function init() {
    injectStyles();
    ensureSidebarAndSections();
    renderPersonalizeSection();
    renderCobuildSection();
    applyPrefs(loadPrefs());
    maybeApplyDefaultLanding(false);
    fetchFeedbackSummary();
  }

  window.addEventListener('ops-auth-changed', () => {
    setTimeout(() => {
      applyPrefs(loadPrefs());
      maybeApplyDefaultLanding(false);
      fetchFeedbackSummary();
    }, 60);
  });

  window.addEventListener('ops-language-change', () => {
    setTimeout(() => {
      ensureSidebarAndSections();
      renderPersonalizeSection();
      renderCobuildSection();
    }, 40);
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
