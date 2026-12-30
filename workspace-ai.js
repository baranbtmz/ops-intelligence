(()=>{
  const API='https://ops-intelligence-production.up.railway.app';
  const sessionKey='ops_account_session',localKey='ops_token';
  const T={
    tr:{
      navPlans:'Plan & Abonelik',
      briefBtn:'AI Günlük Brifing Al',briefWorking:'AI brifingi hazırlanıyor…',briefTag:'YAPAY ZEKÂ GÜNLÜK BRİFİNG',
      ovPlanTitle:'AI Haftalık Yönetim Aksiyon Planı',ovPlanSub:'Mevcut ciro, kâr marjı ve giderlerinize göre bu hafta uygulanabilecek en yüksek etkili 3 adım.',ovPlanBtn:'Haftalık Plan Oluştur',
      finAiTitle:'Yapay Zekâ Finans Koçu',finAiSub:'Doğal dilde işlem ekleyin, giderleri denetleyin veya nakit akışı eşiklerinizi hesaplayın.',
      finPlaceholder:'Örn: Bugün Meta reklamlarına 4.500 TL harcadım',
      finAdd:'AI ile Ekle',finAudit:'AI Gider & Marj Denetimi',finCashflow:'Nakit Akışı & Başabaş',finWorking:'Yapay zekâ inceliyor…',
      finAdded:'İşlem yapay zekâ tarafından eklendi:',finScore:'Finansal Sağlık Puanı',finRisks:'Dikkat Edilmesi Gerekenler',finSavings:'Tasarruf Fırsatları',
      finCashHealth:'Nakit Sağlığı',finSafeAds:'Güvenli Reklam Bütçesi',finReserve:'Koruma & Rezerv Adımları',
      simTitle:'AI Ürün Fiyatlandırma & Başabaş ROAS Simülatörü',simSub:'Birim satış fiyatı, ürün maliyeti ve kargo/reklam yükünü girin; yapay zekâ ideal fiyatı ve minimum ROAS eşiğini önersin.',
      simPrice:'Satış fiyatı',simCogs:'Ürün maliyeti',simAds:'Kargo + Reklam / adet',simBtn:'Fiyat & ROAS Hesapla',
      simMargin:'Birim Kâr Marjı',simRoas:'Başabaş ROAS',simRec:'Önerilen Fiyat',simBundle:'Paket / Bundle Önerisi',
      custCol:'AI Aksiyon',custBtn:'AI Teklif',custTitle:'Yapay Zekâ Müşteri Stratejisi & Kampanya Üretici',
      custSub:'Tek tek müşteriler için "AI Teklif"e basın veya segment bazlı hazır SMS + E-posta kampanyası üretin.',
      custKpis:['Toplam Müşteri','Tekrar Alım Oranı','Ort. Sipariş / Kişi','Ort. Müşteri Değeri (LTV)'],
      custAll:'Tümü',custSearch:'Müşteri ara…',
      custSegVip:'VIP & Sadık Müşteri',custSegRepeat:'2. Sipariş Kampanyası',custSegWinback:'Kayıp Müşteriyi Geri Kazan',
      insForecastSub:'Son kayıtlar ve kâr marjınıza göre 30 günlük büyüme yol haritası.',
      custRisk:'Kayıp riski',custCopy:'Mesajı Kopyala',custCopied:'Kopyalandı ✓',custCopyHtml:'</> HTML Taslak Kopyala',custCopiedHtml:'HTML Kopyalandı ✓',custOpenMail:'✉ E-posta Uygulamasında Aç',custSubject:'E-posta Konusu',custSms:'Kısa SMS / WhatsApp',custEmail:'E-posta Metni',
      insForecastBtn:'AI 30 Günlük Tahmin & Büyüme Planı',insForecastTitle:'30 Günlük Büyüme Tahmini',
      insAdTitle:'AI Reklam Bütçesi & Kanal ROAS Koçu',insAdSub:'Mevcut kâr marjınıza göre Meta, Google ve E-posta bütçe dağılımını optimize edin.',insAdBtn:'Kanal Dağılımı Üret',insTargetRoas:'Hedef ROAS',
      insRiskTitle:'AI Anomali & Kâr Risk Radarı',insRiskSub:'Kâr erimesi, tek kanala bağımlılık ve gider yoğunlaşma sinyallerini erkenden yakalayın.',insRiskBtn:'Risk Taraması Başlat',
      insSignals:'Risk Sinyalleri',insProtections:'Alınacak Önlemler',
      repTitle:'AI Yönetici Rapor Özeti',repSub:'PDF veya Excel raporunuzu paylaşmadan önce yönetici veya ortaklar için tek tıkla net özet metin üretin.',repBtn:'AI Yönetici Özeti Yaz',
      plansEyebrow:'ÜYELİK & FATURALANDIRMA',plansTitle:'Plan, Düşürme & İade Yönetimi',
      plansSub:'Mevcut paketinizi görüntüleyin, standart sürüme düşürün veya 14 gün garanti kapsamında iade talep edin.',
      plansSubShopify:'Mevcut Shopify aboneliğinizi görüntüleyin veya Shopify App Pricing üzerinden plan değiştirin.',
      activePlan:'Aktif Paket',billingVia:'Ödeme Kanalı',viaShopify:'Shopify App Pricing',viaStripe:'Pazaryeri Web Aboneliği',viaFree:'Ücretsiz Standart',
      shopifyLockNote:'Bu hesapta bağlı bir Shopify mağazası olduğu için tüm abonelikler, yükseltmeler ve yeniden yükleme onayları Shopify App Store kuralları gereği Shopify App Pricing üzerinden yönetilir.',
      connectShopifyPlan:'Shopify Bağla & Planı Onayla →',
      connectShopifyNote:'Shopify abonelik planınızı başlatmak veya onaylamak için önce Bağlantılar sekmesinden Shopify mağazanızı bağlayın; onay işlemi doğrudan Shopify App Pricing içinde gerçekleşir.',
      downgradeStandard:'Standart Sürüme Düşür (Ücretsiz)',
      selectPlan:'Bu Pakete Geç',currentPlan:'Mevcut Planınız',manageInShopify:'Shopify Üzerinden Yönet →',refreshShopifyPlan:'Planı Yenile',
      portalBtn:'Fatura & Kart Bilgileri',refundBtn:'14 Gün İade / İptal Talebi',
      refundTitle:'İade Talebi veya Standart Sürüme Düşürme',
      refundDesc:'14 gün garanti kapsamındaki bağımsız pazaryeri abonelikleriniz için iade talebi oluşturabilirsiniz. Talebiniz onaylandığında hesabınız Standart sürüme düşürülür.',
      refundPlaceholder:'İsterseniz kısa bir neden yazabilirsiniz (isteğe bağlı)…',
      refundConfirm:'İade Talebi Gönder',cancelDowngradeConfirm:'Dönem sonunda Standart (Ücretsiz) sürüme düşürmek istediğinize emin misiniz? Ödenmiş süreniz bitene kadar mevcut özellikleriniz açık kalır.',
      refTitle:'🎁 Arkadaşını Davet Et · İndirim & Ek Analiz Kazan',
      refSub:'Davet bağlantınızla katılan arkadaşınız ilk ayında %20 indirim kazanır; aboneliği başladığında size +15 ek mağaza analizi tanımlanır.',
      refCopy:'Davet Bağlantısını Kopyala',refCopied:'Bağlantı Kopyalandı ✓',refClaimLabel:'Bir davet kodunuz mu var?',refClaimBtn:'Kodu Uygula',refBonusLabel:'Kazanılan Bonus Analiz',
      working:'İşleniyor…',err:'İşlem şu anda tamamlanamadı. Lütfen tekrar deneyin.',loginReq:'Bu işlem için önce oturum açın.',
      planCards:[
        {key:'free',name:'Standart',price:'$0',features:['Örnek çalışma alanı','Temel gelir & gider takibi','OPS Asistanı']},
        {key:'starter',name:'Starter',price:'$19 / ay',features:['1 mağaza bağlantısı','Canlı AI özeti','Aylık 10 mağaza analizi']},
        {key:'growth',name:'Growth',price:'$49 / ay',features:['3 mağaza / pazaryeri · Aylık 50 analiz','AI Finans Koçu & Nakit Akışı Denetimi','AI Fiyatlandırma & Başabaş ROAS Simülatörü','AI Müşteri Kampanya Stüdyosu (HTML Taslak + Mail)','30 Günlük Tahmin, AI Rapor Özeti & Davet Bonusu']},
        {key:'scale',name:'Scale',price:'$99 / ay',features:['10 mağaza / pazaryerine kadar çoklu şirket','Yüksek hacimli analiz (500 analiz / ay)','AI Reklam Bütçesi, Kanal & ROAS Koçu','AI Anomali, Kâr Erimesi & Risk Radarı','Kişiselleştirilebilir Çalışma Alanı + Katkı Ödülleri','Öncelikli canlı destek & özel onboarding']}
      ]
    },
    en:{
      navPlans:'Plan & Billing',
      briefBtn:'Get AI Daily Brief',briefWorking:'Preparing AI brief…',briefTag:'AI DAILY EXECUTIVE BRIEF',
      ovPlanTitle:'AI Weekly Founder Action Plan',ovPlanSub:'Top 3 highest-impact tasks for this week based on your revenue, expenses, and margin.',ovPlanBtn:'Generate Weekly Plan',
      finAiTitle:'AI Finance Coach',finAiSub:'Add transactions in plain language, audit expenses, or check break-even cashflow thresholds.',
      finPlaceholder:'e.g. Spent $150 on Meta ads today',
      finAdd:'Add with AI',finAudit:'AI Margin & Expense Audit',finCashflow:'Cashflow & Break-Even',finWorking:'AI is analyzing…',
      finAdded:'Added by AI:',finScore:'Financial Health Score',finRisks:'Watch-outs',finSavings:'Savings Opportunities',
      finCashHealth:'Cashflow Status',finSafeAds:'Safe Ad Budget Cap',finReserve:'Reserve & Protection Steps',
      simTitle:'AI Pricing & Break-Even ROAS Simulator',simSub:'Enter unit price, product cost, and shipping/ad cost per order to compute minimum ROAS and pricing strategy.',
      simPrice:'Selling price',simCogs:'Product cost',simAds:'Shipping + Ads / order',simBtn:'Simulate Pricing & ROAS',
      simMargin:'Unit Margin',simRoas:'Break-Even ROAS',simRec:'Suggested Price',simBundle:'Bundle Idea',
      custCol:'AI Action',custBtn:'AI Offer',custTitle:'AI Customer Strategy & Campaign Studio',
      custSub:'Click "AI Offer" for a single customer or generate ready-to-send SMS + Email campaigns per segment.',
      custKpis:['Total Customers','Repeat Purchase Rate','Avg. Orders / Customer','Avg. Lifetime Value (LTV)'],
      custAll:'All',custSearch:'Search customer…',
      custSegVip:'VIP & Loyal Tier',custSegRepeat:'2nd-Order Nudge',custSegWinback:'Win-Back Inactive',
      insForecastSub:'30-day revenue projection and top growth levers from your data.',
      custRisk:'Churn risk',custCopy:'Copy Message',custCopied:'Copied ✓',custCopyHtml:'</> Copy HTML Draft',custCopiedHtml:'HTML Copied ✓',custOpenMail:'✉ Open in Email App',custSubject:'Email Subject',custSms:'SMS / WhatsApp Copy',custEmail:'Email Body',
      insForecastBtn:'AI 30-Day Forecast & Growth Plan',insForecastTitle:'30-Day Growth Forecast',
      insAdTitle:'AI Ad Budget & Channel ROAS Coach',insAdSub:'Allocate Meta, Google Shopping, and Retention spend based on real margins.',insAdBtn:'Build Channel Split',insTargetRoas:'Target ROAS',
      insRiskTitle:'AI Anomaly & Margin Risk Radar',insRiskSub:'Spot margin erosion, channel concentration, and expense spikes early.',insRiskBtn:'Run Risk Scan',
      insSignals:'Warning Signals',insProtections:'Mitigation Steps',
      repTitle:'AI Executive Report Summary',repSub:'Generate a clean narrative summary to attach with your PDF or Excel report.',repBtn:'Write AI Executive Summary',
      plansEyebrow:'SUBSCRIPTION & BILLING',plansTitle:'Plan, Downgrade & Refunds',
      plansSub:'View your active plan, downgrade to Standard anytime, or request a refund under our 14-day guarantee.',
      plansSubShopify:'View your active Shopify plan or upgrade and manage changes directly inside Shopify App Pricing.',
      activePlan:'Active Plan',billingVia:'Billing Channel',viaShopify:'Shopify App Pricing',viaStripe:'Marketplace Web Billing',viaFree:'Free Standard',
      shopifyLockNote:'Because a Shopify store is connected to this account, all subscriptions, upgrades, downgrades, and reinstall charge approvals are managed natively through Shopify App Pricing.',
      connectShopifyPlan:'Connect Shopify & Approve Plan →',
      connectShopifyNote:'Connect your Shopify store in Connections first to start or approve a paid plan directly inside Shopify Admin via Shopify App Pricing.',
      downgradeStandard:'Downgrade to Standard (Free)',
      selectPlan:'Switch to This Plan',currentPlan:'Current Plan',manageInShopify:'Manage in Shopify →',refreshShopifyPlan:'Refresh Plan',
      portalBtn:'Invoices & Card Settings',refundBtn:'Request 14-Day Refund',
      refundTitle:'Refund Request or Downgrade to Standard',
      refundDesc:'You can submit a 14-day refund request for standalone marketplace subscriptions. Once approved, your account moves to Free Standard.',
      refundPlaceholder:'Optional reason…',
      refundConfirm:'Submit Refund Request',cancelDowngradeConfirm:'Schedule downgrade to Free Standard at the end of the current paid period?',
      refTitle:'🎁 Refer a Friend · Give 20% Off, Get +15 Bonus Analyses',
      refSub:'Share your link: friends get 20% off their first month and you receive +15 extra store analyses when they subscribe.',
      refCopy:'Copy Referral Link',refCopied:'Link Copied ✓',refClaimLabel:'Have an invite code?',refClaimBtn:'Apply Code',refBonusLabel:'Bonus Analyses Earned',
      working:'Working…',err:'Could not complete the request right now. Please try again.',loginReq:'Please sign in first.',
      planCards:[
        {key:'free',name:'Standard',price:'$0',features:['Sample workspace','Basic income & expense tracking','OPS Assistant']},
        {key:'starter',name:'Starter',price:'$19 / mo',features:['1 store connection','Live AI brief','10 store analyses / month']},
        {key:'growth',name:'Growth',price:'$49 / mo',features:['3 stores / marketplaces · 50 analyses / mo','AI Finance Coach & Cashflow Audit','AI Pricing & Break-Even ROAS Simulator','AI Campaign Studio (HTML Drafts + Email App)','30-day AI Forecast, Report Summary & Referrals']},
        {key:'scale',name:'Scale',price:'$99 / mo',features:['Up to 10 stores & marketplaces across brands','High-volume analytics (500 analyses / mo)','AI Ad Budget, Channel & ROAS Coach','AI Anomaly & Margin Risk Radar','Customizable Workspace + Co-Build Rewards','Priority support & onboarding help']}
      ]
    },
    de:{
      navPlans:'Tarif & Abrechnung',
      briefBtn:'KI-Tagesbriefing',briefWorking:'KI-Briefing wird erstellt…',briefTag:'KI-TAGESBERICHT',
      ovPlanTitle:'KI-Wochenaktionsplan',ovPlanSub:'Die 3 wichtigsten Aufgaben dieser Woche basierend auf Umsatz, Kosten und Marge.',ovPlanBtn:'Wochenplan erstellen',
      finAiTitle:'KI-Finanzcoach',finAiSub:'Erfassen Sie Buchungen sprachlich, prüfen Sie Ausgaben oder berechnen Sie Break-Even-Schwellen.',
      finPlaceholder:'z. B. Heute 120 € für Meta-Werbung ausgegeben',
      finAdd:'Mit KI erfassen',finAudit:'KI-Ausgabenprüfung',finCashflow:'Cashflow & Break-Even',finWorking:'KI analysiert…',
      finAdded:'Von KI erfasst:',finScore:'Finanz-Score',finRisks:'Risiken',finSavings:'Einsparpotenzial',
      finCashHealth:'Cashflow-Status',finSafeAds:'Sicheres Werbebudget',finReserve:'Reserven & Schutzschritte',
      simTitle:'KI-Preis- & Break-Even-ROAS-Simulator',simSub:'Geben Sie Preis, Warenkosten und Versand/Werbung pro Bestellung ein.',
      simPrice:'Verkaufspreis',simCogs:'Produktkosten',simAds:'Versand + Ads / Bestellung',simBtn:'Preis & ROAS berechnen',
      simMargin:'Stückmarge',simRoas:'Break-Even ROAS',simRec:'Preisempfehlung',simBundle:'Bundle-Idee',
      custCol:'KI-Aktion',custBtn:'KI-Angebot',custTitle:'KI-Kundenstrategie & Kampagnenstudio',
      custSub:'Erstellen Sie Einzelangebote oder komplette SMS- & E-Mail-Kampagnen je Kundensegment.',
      custKpis:['Kunden gesamt','Wiederkaufrate','Ø Bestellungen / Kunde','Ø Kundenwert (LTV)'],
      custAll:'Alle',custSearch:'Kunde suchen…',
      custSegVip:'VIP & Stammkunden',custSegRepeat:'2.-Bestellung-Impuls',custSegWinback:'Rückgewinnung',
      insForecastSub:'30-Tage-Umsatzprognose und wichtigste Wachstumshebel.',
      custRisk:'Abwanderungsrisiko',custCopy:'Kopieren',custCopied:'Kopiert ✓',custCopyHtml:'</> HTML-Entwurf kopieren',custCopiedHtml:'HTML kopiert ✓',custOpenMail:'✉ In E-Mail-App öffnen',custSubject:'Betreff',custSms:'SMS / WhatsApp',custEmail:'E-Mail-Text',
      insForecastBtn:'KI-30-Tage-Prognose & Wachstumsplan',insForecastTitle:'30-Tage-Prognose',
      insAdTitle:'KI-Werbebudget- & ROAS-Coach',insAdSub:'Optimieren Sie Meta, Google & E-Mail anhand Ihrer Marge.',insAdBtn:'Budgetverteilung erstellen',insTargetRoas:'Ziel-ROAS',
      insRiskTitle:'KI-Anomalie- & Risikoradar',insRiskSub:'Erkennen Sie Margenverluste und Kostenrisiken frühzeitig.',insRiskBtn:'Risikoscan starten',
      insSignals:'Warnsignale',insProtections:'Schutzmaßnahmen',
      repTitle:'KI-Management-Zusammenfassung',repSub:'Erstellen Sie einen kompakten Executive-Text für Ihren PDF-/Excel-Bericht.',repBtn:'KI-Zusammenfassung erstellen',
      plansEyebrow:'ABONNEMENT & ABRECHNUNG',plansTitle:'Tarifwechsel, Herabstufung & Erstattung',
      plansSub:'Verwalten Sie Ihren Tarif, wechseln Sie in die Standard-Version oder beantragen Sie eine Erstattung.',
      plansSubShopify:'Aktiven Shopify-Tarif einsehen oder direkt über Shopify App Pricing anpassen.',
      activePlan:'Aktiver Tarif',billingVia:'Zahlungsweg',viaShopify:'Shopify App Pricing',viaStripe:'Marktplatz-Web-Abrechnung',viaFree:'Kostenlos Standard',
      shopifyLockNote:'Da ein Shopify-Shop verbunden ist, werden alle Abonnements, Upgrades und erneuten Genehmigungen direkt über Shopify App Pricing verwaltet.',
      connectShopifyPlan:'Shopify verbinden & Tarif bestätigen →',
      connectShopifyNote:'Verbinden Sie Ihren Shopify-Shop unter Verbindungen, um Ihren Tarif direkt im Shopify-Adminbereich über Shopify App Pricing zu genehmigen.',
      downgradeStandard:'Auf Standard (Kostenlos) herabstufen',
      selectPlan:'Diesen Tarif wählen',currentPlan:'Aktiver Tarif',manageInShopify:'In Shopify verwalten →',refreshShopifyPlan:'Tarif aktualisieren',
      portalBtn:'Rechnungen & Karte',refundBtn:'14-Tage-Erstattung anfragen',
      refundTitle:'Erstattungsanfrage oder Herabstufung',
      refundDesc:'Sie können innerhalb von 14 Tagen eine Erstattungsanfrage für eigenständige Marktplatz-Abonnements einreichen. Nach Freigabe erfolgt die Umstellung auf Standard.',
      refundPlaceholder:'Optionaler Grund…',
      refundConfirm:'Erstattungsanfrage senden',cancelDowngradeConfirm:'Am Ende des bezahlten Zeitraums auf Standard (Kostenlos) wechseln?',
      refTitle:'🎁 Freunde werben · 20 % Rabatt & +15 Bonus-Analysen',
      refSub:'Freunde erhalten 20 % Rabatt auf den ersten Monat und Sie bekommen +15 zusätzliche Shop-Analysen.',
      refCopy:'Einladungslink kopieren',refCopied:'Link kopiert ✓',refClaimLabel:'Einladungscode vorhanden?',refClaimBtn:'Code anwenden',refBonusLabel:'Bonus-Analysen',
      working:'Wird bearbeitet…',err:'Anfrage konnte nicht abgeschlossen werden.',loginReq:'Bitte melden Sie sich zuerst an.',
      planCards:[
        {key:'free',name:'Standard',price:'$0',features:['Beispiel-Arbeitsbereich','Basis-Einnahmen & Ausgaben','OPS-Assistent']},
        {key:'starter',name:'Starter',price:'$19 / Monat',features:['1 Shop-Verbindung','Live KI-Briefing','10 Analysen / Monat']},
        {key:'growth',name:'Growth',price:'$49 / Monat',features:['3 Shops / Marktplätze · 50 Analysen / Monat','KI-Finanzcoach & Cashflow-Prüfung','KI-Preis- & Break-Even-ROAS-Simulator','KI-Kampagnenstudio (HTML & E-Mail)','30-Tage-Prognose, Summary & Empfehlungsbonus']},
        {key:'scale',name:'Scale',price:'$99 / Monat',features:['Bis zu 10 Shops & Marktplätze','Hohes Kontingent (500 Analysen / Monat)','KI-Werbebudget- & ROAS-Coach','KI-Anomalie- & Risikoradar','Anpassbarer Arbeitsbereich + Mitentwickler-Boni','Bevorzugter Support & Onboarding']}
      ]
    }
  };
  const getLang=()=>localStorage.getItem('ops-language')||'tr';
  const w=()=>T[getLang()]||T.tr;
  const getToken=()=>{try{return (typeof window.opsAuthToken==='function'&&window.opsAuthToken())||sessionStorage.getItem(sessionKey)||localStorage.getItem(localKey)||'';}catch{return '';}};
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const style=document.createElement('style');
  style.textContent=`
    .ops-ai-bar{background:linear-gradient(180deg,#fffdf8 0%,#f7f1e3 100%);border:1px solid var(--od-line,#e5d8bd);border-radius:14px;padding:18px;margin-bottom:18px}
    .ops-ai-bar-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
    .ops-ai-actions-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .ops-ai-input-row{display:flex;gap:8px;flex-wrap:wrap}
    .ops-ai-input-row input,.ops-ai-sim-grid input{flex:1;min-width:160px;border:1px solid var(--od-line,#d9ceb9);border-radius:9px;padding:10px 12px;background:var(--ops-surface,#fff)}
    .ops-ai-sim-grid{display:grid;grid-template-columns:repeat(3,1fr) auto;gap:10px;align-items:end}
    .ops-ai-sim-grid label{display:block;font-size:12px;font-weight:600;color:var(--ops-muted,#5c5344)}
    .ops-ai-sim-grid label span{display:block;margin-bottom:5px}
    .ops-ai-card{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e6dfd2);border-radius:12px;padding:16px;margin-top:14px;line-height:1.55}
    .ops-ai-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
    .ops-ai-grid-3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px}
    .ops-ai-box{background:var(--od-well,#faf8f4);border:1px solid var(--od-line,#ece5d8);border-radius:10px;padding:12px}
    .ops-ai-msg-box{background:#171611;color:#f5efe4;border-radius:12px;padding:16px;margin-top:12px;white-space:pre-wrap;line-height:1.6}
    .ops-plans-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:18px}
    .ops-plan-card{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:16px;padding:20px;display:flex;flex-direction:column;justify-content:space-between;transition:transform .2s,box-shadow .2s}
    .ops-plan-card:hover{transform:translateY(-3px);box-shadow:0 12px 26px rgba(68,53,27,.08)}
    .ops-plan-card.active{background:#171611;color:#fff;border-color:#171611}
    .ops-plan-card.active .muted{color:#c9bca4}
    .ops-plan-price{font-size:28px;font-weight:700;margin:10px 0}
    .ops-plan-list{padding-left:18px;line-height:1.75;font-size:13px;margin:10px 0 18px}
    .ops-refund-box{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:16px;padding:22px;margin-top:18px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
    .ops-status-msg{margin-top:12px;padding:12px 14px;border-radius:10px;font-size:13px;line-height:1.5}
    .ops-status-msg.ok{background:var(--od-wash-positive,#e8f5eb);color:var(--ops-positive,#245932);border:1px solid var(--od-edge-positive,#c5e3cc)}
    .ops-status-msg.err{background:var(--od-wash-negative,#fdf3f2);color:var(--ops-negative,#8c2d2d);border:1px solid var(--od-edge-negative,#ecc6c1)}
    .ops-cust-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:18px}
    .ops-cust-kpi{background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:14px;padding:18px;box-shadow:0 6px 20px rgba(68,53,27,.04)}
    .ops-cust-kpi span{display:block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.1px;color:var(--ops-muted,#8a8071)}
    .ops-cust-kpi strong{display:block;font-size:26px;font-weight:700;margin-top:8px;letter-spacing:-.02em;color:var(--ops-ink,#171510)}
    #customers .card.panel{overflow-x:auto}
    .ops-cust-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:16px 0 4px}
    .ops-seg-tabs{display:flex;gap:6px;flex-wrap:wrap}
    .ops-seg-pill{border:1px solid var(--od-line,#e2d9ca);background:var(--od-well,#faf8f4);color:var(--ops-muted,#5d5344);border-radius:99px;padding:6px 12px;font-size:12.5px;font-weight:600;cursor:pointer;transition:all .16s ease}
    .ops-seg-pill.active{background:#171611;color:#fff;border-color:#171611}
    .ops-cust-search{max-width:240px;padding:8px 12px!important;border-radius:99px!important;font-size:13px}
    .ops-cust-person{display:flex;align-items:center;gap:10px}
    .ops-cust-avatar{width:32px;height:32px;border-radius:50%;background:var(--ops-gold-soft,#efe4cb);color:var(--od-accent-text,#624718);font-weight:700;font-size:12px;display:grid;place-items:center;flex:0 0 32px}
    .ops-status-pill{display:inline-block;padding:4px 10px;border-radius:99px;font-size:11.5px;font-weight:700}
    .ops-status-pill.loyal{background:var(--od-wash-positive,#e8f5eb);color:var(--ops-positive,#2f6b3e)}
    .ops-status-pill.active{background:var(--ops-gold-soft,#f5eedb);color:var(--od-accent-text,#8b641e)}
    .ops-status-pill.new{background:var(--od-well,#f1eee8);color:var(--ops-muted,#6f685d)}
    .ops-ins-tools-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;align-items:stretch;margin-top:18px}
    .ops-ins-tools-grid .ops-ai-bar{margin:0!important;display:flex;flex-direction:column;justify-content:space-between}
    .ops-ins-tools-grid .ops-ai-bar.is-open{grid-column:1 / -1}
    .ops-ins-tools-grid .ops-ai-bar-head{align-items:flex-start}
    @media(max-width:1100px){.ops-plans-grid,.ops-cust-kpis{grid-template-columns:repeat(2,1fr)}.ops-ins-tools-grid{grid-template-columns:1fr}.ops-ai-sim-grid,.ops-ai-grid-3{grid-template-columns:1fr 1fr}}
    @media(max-width:650px){.ops-ai-grid,.ops-ai-grid-3,.ops-ai-sim-grid,.ops-plans-grid,.ops-cust-kpis{grid-template-columns:1fr}}
  `;
  document.head.append(style);

  const fallbackSchemas={
    action_plan:'{focus_theme: string, metric_target: string, tasks: [{title: string, impact: string, effort: string}]}',
    pricing_optimizer:'{headline: string, unit_margin_pct: string, break_even_roas: string, recommended_price: string, bundle_idea: string, tips: [string, string]}',
    cashflow_guard:'{headline: string, health_label: string, break_even_note: string, safe_ad_spend: string, reserve_actions: [string, string, string]}',
    cohort_campaign:'{segment_name: string, offer_hook: string, subject: string, sms_copy: string, email_copy: string}',
    ad_roas_coach:'{headline: string, target_roas: string, split: [{channel: string, share: string, goal: string}], creative_angles: [string, string]}',
    risk_radar:'{risk_level: string, headline: string, signals: [string, string, string], protections: [string, string, string]}',
    report_narrative:'{headline: string, executive_summary: string, highlights: [string, string, string]}'
  };

  async function postAI(mode,payload){
    const language=getLang();
    const tok=getToken();
    const hdrs={'Content-Type':'application/json'};
    if(tok)hdrs.Authorization='Bearer '+tok;
    const r=await fetch('/api/ai/workspace',{
      method:'POST',
      headers:hdrs,
      body:JSON.stringify({mode,payload,language})
    });
    const d=await r.json().catch(()=>({}));
    if(r.ok&&d.result)return d.result;
    if(r.status===400&&fallbackSchemas[mode]){
      const langNames={tr:'Türkçe',en:'English',de:'Deutsch'};
      const chatPrompt=`Act as OPS Intelligence AI in ${langNames[language]||'Türkçe'} for mode "${mode}". Context: ${JSON.stringify(payload||{})}. Return ONLY raw valid JSON object (no markdown, no explanation) matching exact schema: ${fallbackSchemas[mode]}`;
      const cr=await fetch('/api/chat',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({messages:[{role:'user',content:chatPrompt}],language})
      });
      const cd=await cr.json().catch(()=>({}));
      const raw=(cd.answer||'').replace(/```json|```/gi,'').trim();
      const match=raw.match(/\{[\s\S]*\}/);
      if(cr.ok&&match){
        try{
          const parsed=JSON.parse(match[0]);
          if(parsed&&typeof parsed==='object')return parsed;
        }catch{}
      }
    }
    throw Error(d.detail||w().err);
  }

  async function callBackend(path,body){
    const tok=getToken();
    if(!tok)throw Error(w().loginReq);
    const r=await fetch(API+path,{
      method:body===undefined?'GET':'POST',
      headers:{Authorization:'Bearer '+tok,...(body!==undefined?{'Content-Type':'application/json'}:{})},
      body:body!==undefined?JSON.stringify(body):undefined,
      cache:'no-store'
    });
    const d=await r.json().catch(()=>({}));
    if(window.opsSameAccount&&!window.opsSameAccount(tok,getToken()))throw Error('account_changed');
    if(!r.ok)throw Error(d.detail||d.message||w().err);
    return d;
  }

  function currentLedgerContext(){
    const rows=typeof window.opsGetLedgerItems==='function'?window.opsGetLedgerItems():[];
    return {
      currency:window.opsFx?.currency?.()||'TRY',
      revenue:document.getElementById('revenue')?.textContent||'',
      expenses:document.getElementById('expenses')?.textContent||'',
      profit:document.getElementById('profit')?.textContent||'',
      margin:document.getElementById('margin')?.textContent||'',
      recent_items:rows.slice(0,8)
    };
  }

  function listCard(title,items){
    const arr=Array.isArray(items)?items:[];
    return `<div class="ops-ai-box"><strong>${esc(title)}</strong><ul style="margin:8px 0 0;padding-left:18px;line-height:1.6">${arr.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }

  function bindCopy(btn,text,doneLabel){
    if(!btn)return;
    btn.onclick=async ()=>{
      try{await navigator.clipboard.writeText(text||'');btn.textContent=doneLabel||w().custCopied;}catch{}
    };
  }

  function buildEmailHtml(subject,bodyText){
    const paragraphs=String(bodyText||'').split(/\n{2,}/).map(p=>`<p style="margin:0 0 14px;line-height:1.6;color:var(--ops-ink,#2c2a25)">${esc(p).replace(/\n/g,'<br>')}</p>`).join('');
    return `<!doctype html><html><body style="margin:0;padding:24px;background:#fbfaf7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"><div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e4ddd2;border-radius:14px;padding:28px"><div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#9a702a;font-weight:700;margin-bottom:8px">${esc(subject)}</div>${paragraphs}</div></body></html>`;
  }

  function emailActionsHtml(prefix,subject,plainBody){
    const l=w();
    const mailHref=`mailto:?subject=${encodeURIComponent(subject||'')}&body=${encodeURIComponent(plainBody||'')}`;
    return `<div class="ops-ai-actions-row" style="margin-top:12px"><button type="button" class="secondary" id="${prefix}-copy">${esc(l.custCopy)}</button><button type="button" class="secondary" id="${prefix}-html">${esc(l.custCopyHtml)}</button><a class="primary" style="text-decoration:none" href="${esc(mailHref)}">${esc(l.custOpenMail)}</a></div>`;
  }

  function bindEmailActions(prefix,subject,plainBody,copyText){
    const l=w();
    bindCopy(document.getElementById(prefix+'-copy'),copyText??plainBody,l.custCopied);
    bindCopy(document.getElementById(prefix+'-html'),buildEmailHtml(subject,plainBody),l.custCopiedHtml);
  }

  // 1. Overview: AI Daily Executive Brief + Weekly Founder Action Plan
  function setupOverviewAI(){
    const card=document.querySelector('#overview .insight');
    if(card&&!card.querySelector('#ops-ov-brief-btn')){
      const btn=document.createElement('button');
      btn.type='button';btn.id='ops-ov-brief-btn';btn.className='secondary';
      btn.style.cssText='margin-top:20px;margin-left:8px;background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.22)';
      const insightsBtn=card.querySelector('button');
      if(insightsBtn)insightsBtn.after(btn); else card.append(btn);
      const relabel=()=>{btn.textContent=w().briefBtn;};
      relabel();
      document.addEventListener('ops-language-change',relabel);
      btn.onclick=async ()=>{
        btn.disabled=true;btn.textContent=w().briefWorking;
        try{
          const res=await postAI('overview_brief',currentLedgerContext());
          const h2=card.querySelector('h2'),idea=card.querySelector('.idea');
          if(h2&&res.title)h2.textContent=res.title;
          if(idea)idea.innerHTML=`<b>${esc(w().briefTag)}</b>${esc(res.summary||'')}${res.priority?`<div style="margin-top:8px;color:#f4dfaa">→ ${esc(res.priority)}</div>`:''}`;
        }catch(e){
          const idea=card.querySelector('.idea');
          if(idea)idea.innerHTML=`<b>${esc(w().briefTag)}</b>${esc(e.message)}`;
        }finally{btn.disabled=false;relabel();}
      };
    }

    const ovSec=document.getElementById('overview');
    if(!ovSec||document.getElementById('ops-ov-plan-box'))return;
    const planBox=document.createElement('div');
    planBox.id='ops-ov-plan-box';
    planBox.className='ops-ai-bar';
    planBox.style.marginTop='18px';
    ovSec.append(planBox);

    function renderOvPlan(){
      const l=w();
      planBox.innerHTML=`
        <div class="ops-ai-bar-head" style="margin-bottom:0">
          <div><strong style="font-size:15px">${esc(l.ovPlanTitle)}</strong><div class="muted" style="font-size:13px">${esc(l.ovPlanSub)}</div></div>
          <button type="button" class="primary" id="ops-ov-plan-btn">${esc(l.ovPlanBtn)}</button>
        </div>
        <div id="ops-ov-plan-out"></div>
      `;
      planBox.querySelector('#ops-ov-plan-btn').onclick=async ()=>{
        const btn=planBox.querySelector('#ops-ov-plan-btn'),out=planBox.querySelector('#ops-ov-plan-out');
        btn.disabled=true;btn.textContent=l.finWorking;
        try{
          const res=await postAI('action_plan',currentLedgerContext());
          const tasks=Array.isArray(res.tasks)?res.tasks:[];
          out.innerHTML=`
            <div class="ops-ai-card">
              <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
                <strong>${esc(res.focus_theme||'')}</strong>
                ${res.metric_target?`<span class="tag">${esc(res.metric_target)}</span>`:''}
              </div>
              <div class="ops-ai-grid-3">${tasks.map(t=>`<div class="ops-ai-box"><strong>${esc(t.title||'')}</strong><div class="muted" style="font-size:12px;margin-top:4px">${esc(t.impact||'')}</div>${t.effort?`<span class="pill" style="display:inline-block;margin-top:8px">${esc(t.effort)}</span>`:''}</div>`).join('')}</div>
            </div>
          `;
        }catch(err){out.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
        finally{btn.disabled=false;btn.textContent=l.ovPlanBtn;}
      };
    }
    renderOvPlan();
    document.addEventListener('ops-language-change',renderOvPlan);
  }

  // 2. Finance: Natural-language AI entry + Margin/Cashflow Audit + Unit Pricing & ROAS Simulator
  function setupFinanceAI(){
    const finSec=document.getElementById('finance');
    if(!finSec||finSec.querySelector('#ops-fin-ai'))return;
    const panel=finSec.querySelector('.card.panel');
    if(!panel)return;

    const bar=document.createElement('div');
    bar.id='ops-fin-ai';bar.className='ops-ai-bar';
    panel.before(bar);

    const sim=document.createElement('div');
    sim.id='ops-fin-sim';sim.className='ops-ai-bar';sim.style.marginTop='18px';
    panel.after(sim);

    function renderFinTools(){
      const l=w();
      bar.innerHTML=`
        <div class="ops-ai-bar-head">
          <div><strong style="font-size:15px">${esc(l.finAiTitle)}</strong><div class="muted" style="font-size:13px">${esc(l.finAiSub)}</div></div>
          <div class="ops-ai-actions-row">
            <button type="button" class="secondary" id="ops-fin-audit-btn">${esc(l.finAudit)}</button>
            <button type="button" class="secondary" id="ops-fin-cash-btn">${esc(l.finCashflow)}</button>
          </div>
        </div>
        <form class="ops-ai-input-row" id="ops-fin-ai-form">
          <input type="text" id="ops-fin-ai-input" required maxlength="220" placeholder="${esc(l.finPlaceholder)}">
          <button type="submit" class="primary" id="ops-fin-add-btn">${esc(l.finAdd)}</button>
        </form>
        <div id="ops-fin-ai-out"></div>
      `;

      sim.innerHTML=`
        <div class="ops-ai-bar-head">
          <div><strong style="font-size:15px">${esc(l.simTitle)}</strong><div class="muted" style="font-size:13px">${esc(l.simSub)}</div></div>
        </div>
        <form class="ops-ai-sim-grid" id="ops-sim-form">
          <label><span>${esc(l.simPrice)}</span><input type="number" id="ops-sim-price" min="1" step="any" value="1250" required></label>
          <label><span>${esc(l.simCogs)}</span><input type="number" id="ops-sim-cogs" min="0" step="any" value="420" required></label>
          <label><span>${esc(l.simAds)}</span><input type="number" id="ops-sim-ads" min="0" step="any" value="280" required></label>
          <button type="submit" class="primary" id="ops-sim-btn">${esc(l.simBtn)}</button>
        </form>
        <div id="ops-sim-out"></div>
      `;

      bar.querySelector('#ops-fin-ai-form').onsubmit=async e=>{
        e.preventDefault();
        const inp=bar.querySelector('#ops-fin-ai-input'),btn=bar.querySelector('#ops-fin-add-btn'),out=bar.querySelector('#ops-fin-ai-out');
        const textVal=inp.value.trim();if(!textVal)return;
        btn.disabled=true;btn.textContent=l.finWorking;out.textContent='';
        try{
          const res=await postAI('parse_entry',{text:textVal,default_currency:window.opsFx?.currency?.()||'TRY'});
          const amount=Number(res.amount);
          if(!res.description||!Number.isFinite(amount)||amount<=0)throw Error(l.err);
          const entry={
            description:String(res.description).slice(0,60),
            type:res.type==='income'?'income':'expense',
            amount,
            currency:['TRY','USD','EUR'].includes(res.currency)?res.currency:(window.opsFx?.currency?.()||'TRY'),
            date:new Date().toLocaleDateString('tr-TR')
          };
          if(typeof window.opsAddLedgerItem==='function')window.opsAddLedgerItem(entry);
          inp.value='';
          out.innerHTML=`<div class="ops-status-msg ok">${esc(l.finAdded)} <strong>${esc(entry.description)}</strong> (${entry.type==='income'?'+':'−'} ${esc(entry.amount)} ${esc(entry.currency)})</div>`;
        }catch(err){out.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
        finally{btn.disabled=false;btn.textContent=l.finAdd;}
      };

      bar.querySelector('#ops-fin-audit-btn').onclick=async ()=>{
        const btn=bar.querySelector('#ops-fin-audit-btn'),out=bar.querySelector('#ops-fin-ai-out');
        btn.disabled=true;btn.textContent=l.finWorking;
        try{
          const res=await postAI('finance_audit',currentLedgerContext());
          out.innerHTML=`
            <div class="ops-ai-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <strong>${esc(res.headline||'')}</strong>
                <span class="tag">${esc(l.finScore)}: ${esc(res.score??'—')}/100</span>
              </div>
              <div class="ops-ai-grid">${listCard(l.finRisks,res.risks)}${listCard(l.finSavings,res.savings)}</div>
              ${res.action?`<p style="margin:12px 0 0"><strong>→ ${esc(res.action)}</strong></p>`:''}
            </div>
          `;
        }catch(err){out.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
        finally{btn.disabled=false;btn.textContent=l.finAudit;}
      };

      bar.querySelector('#ops-fin-cash-btn').onclick=async ()=>{
        const btn=bar.querySelector('#ops-fin-cash-btn'),out=bar.querySelector('#ops-fin-ai-out');
        btn.disabled=true;btn.textContent=l.finWorking;
        try{
          const res=await postAI('cashflow_guard',currentLedgerContext());
          out.innerHTML=`
            <div class="ops-ai-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <strong>${esc(res.headline||'')}</strong>
                <span class="pill">${esc(l.finCashHealth)}: ${esc(res.health_label||'—')}</span>
              </div>
              <p class="muted" style="margin:8px 0">${esc(res.break_even_note||'')}</p>
              <div class="ops-ai-grid">
                <div class="ops-ai-box"><strong>${esc(l.finSafeAds)}</strong><div style="font-size:18px;font-weight:700;margin-top:8px">${esc(res.safe_ad_spend||'—')}</div></div>
                ${listCard(l.finReserve,res.reserve_actions)}
              </div>
            </div>
          `;
        }catch(err){out.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
        finally{btn.disabled=false;btn.textContent=l.finCashflow;}
      };

      sim.querySelector('#ops-sim-form').onsubmit=async e=>{
        e.preventDefault();
        const btn=sim.querySelector('#ops-sim-btn'),out=sim.querySelector('#ops-sim-out');
        btn.disabled=true;btn.textContent=l.finWorking;
        try{
          const res=await postAI('pricing_optimizer',{
            ...currentLedgerContext(),
            unit_price:Number(sim.querySelector('#ops-sim-price').value),
            cogs:Number(sim.querySelector('#ops-sim-cogs').value),
            shipping_and_ads:Number(sim.querySelector('#ops-sim-ads').value)
          });
          out.innerHTML=`
            <div class="ops-ai-card">
              <strong>${esc(res.headline||'')}</strong>
              <div class="ops-ai-grid-3">
                <div class="ops-ai-box"><strong>${esc(l.simMargin)}</strong><div style="font-size:20px;font-weight:700;margin-top:6px">${esc(res.unit_margin_pct||'—')}</div></div>
                <div class="ops-ai-box"><strong>${esc(l.simRoas)}</strong><div style="font-size:20px;font-weight:700;margin-top:6px">${esc(res.break_even_roas||'—')}</div></div>
                <div class="ops-ai-box"><strong>${esc(l.simRec)}</strong><div style="font-size:20px;font-weight:700;margin-top:6px">${esc(res.recommended_price||'—')}</div></div>
              </div>
              ${res.bundle_idea?`<p style="margin:12px 0 0"><strong>${esc(l.simBundle)}:</strong> ${esc(res.bundle_idea)}</p>`:''}
              ${Array.isArray(res.tips)&&res.tips.length?`<ul style="margin:8px 0 0;padding-left:18px;line-height:1.6">${res.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
            </div>
          `;
        }catch(err){out.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
        finally{btn.disabled=false;btn.textContent=l.simBtn;}
      };
    }

    renderFinTools();
    document.addEventListener('ops-language-change',renderFinTools);
  }

  // 3. Customers: Customer Intelligence KPIs, Segment Filter, Polished Table + AI Campaign Studio
  function setupCustomersAI(){
    const custSec=document.getElementById('customers');
    if(!custSec||custSec.querySelector('#ops-cust-ai-box'))return;
    const panel=custSec.querySelector('.card.panel');
    const table=panel?.querySelector('table');
    if(!table)return;

    const kpiStrip=document.createElement('div');
    kpiStrip.id='ops-cust-kpis';
    kpiStrip.className='ops-cust-kpis';
    panel.before(kpiStrip);

    const filterBar=document.createElement('div');
    filterBar.id='ops-cust-toolbar';
    filterBar.className='ops-cust-toolbar';
    table.before(filterBar);

    const headRow=table.querySelector('thead tr');
    if(headRow){
      const th=document.createElement('th');th.id='ops-cust-ai-th';th.textContent=w().custCol;headRow.append(th);
    }
    const rows=Array.from(table.querySelectorAll('tbody tr:not(.ops-empty-row)'));
    rows.forEach((tr,idx)=>{
      const cells=tr.querySelectorAll('td');
      const rawName=cells[0]?.textContent?.trim()||'';
      const initials=rawName.split(/\s+/).map(p=>p[0]).join('').slice(0,2).toUpperCase()||'M';
      if(cells[0]&&!cells[0].querySelector('.ops-cust-person')){
        cells[0].innerHTML=`<div class="ops-cust-person"><span class="ops-cust-avatar">${esc(initials)}</span><strong>${esc(rawName)}</strong></div>`;
      }
      if(cells[3]){
        const cls=idx===0?'loyal':(idx===1?'active':'new');
        cells[3].dataset.segKey=cls;
        if(!cells[3].querySelector('.ops-status-pill')){
          cells[3].innerHTML=`<span class="ops-status-pill ${cls}">${esc(cells[3].textContent.trim())}</span>`;
        }
      }
      const td=document.createElement('td');
      const b=document.createElement('button');
      b.type='button';b.className='secondary ops-cust-ai-trigger';
      b.style.cssText='padding:7px 11px;font-size:12px;white-space:nowrap';
      b.textContent=w().custBtn;
      b.onclick=()=>{
        const c=tr.querySelectorAll('td');
        runCustomerAI({
          name:c[0]?.querySelector('strong')?.textContent?.trim()||c[0]?.textContent?.trim()||'',
          orders:c[1]?.textContent?.trim()||'',
          spent:c[2]?.textContent?.trim()||'',
          status:c[3]?.textContent?.trim()||''
        });
      };
      td.append(b);tr.append(td);
    });

    let activeSeg='all',searchQ='';
    function liveRows(){return Array.from(table.querySelectorAll('tbody tr:not(.ops-empty-row)'));}
    function applyFilter(){
      liveRows().forEach(tr=>{
        const seg=tr.querySelector('td:nth-child(4)')?.dataset.segKey||'';
        const txt=(tr.textContent||'').toLowerCase();
        const okSeg=activeSeg==='all'||seg===activeSeg;
        const okQ=!searchQ||txt.includes(searchQ);
        tr.hidden=!(okSeg&&okQ);
      });
    }

    function computeLtvLabel(curRows){
      const live=typeof window.opsGetLiveProfitSnapshot==='function'?window.opsGetLiveProfitSnapshot():null;
      const fx=window.opsFx;
      const targetCur=fx?fx.currency():'TRY';
      if(live&&live.connected){
        const avg=Number((live.ltv_summary&&live.ltv_summary.avg_ltv)||0);
        const srcCur=live.currency||'USD';
        return fx&&typeof fx.convert==='function'&&typeof fx.format==='function'
          ?fx.format(fx.convert(avg,srcCur,targetCur),targetCur)
          :`${srcCur} ${avg.toFixed(0)}`;
      }
      if(!curRows.length){
        return fx&&typeof fx.format==='function'?fx.format(0,targetCur):'0';
      }
      return fx?.format?.(fx.convert(4807,'TRY',targetCur),targetCur)||'₺4.807';
    }

    function renderKpisAndFilters(){
      const l=w();
      const loc=getLang();
      const curRows=liveRows();
      // The table lists the top spenders; the totals describe every customer when the server has summarised them.
      const snap=typeof window.opsGetLiveProfitSnapshot==='function'?window.opsGetLiveProfitSnapshot():null;
      const all=snap&&snap.ltv_summary&&snap.ltv_summary.data_available&&Number(snap.ltv_summary.total_unique_customers)>=curRows.length?snap.ltv_summary:null;
      const numLoc=({en:'en-US',de:'de-DE'})[localStorage.getItem('ops-language')]||'tr-TR';
      const totalCount=all?Number(all.total_unique_customers):curRows.length;
      const repeatCount=curRows.filter(r=>Number(r.querySelectorAll('td')[1]?.textContent?.trim()||0)>=2).length;
      const repeatPct=all&&all.repeat_rate_pct!=null?all.repeat_rate_pct:(curRows.length?Math.round((repeatCount/curRows.length)*100):0);
      const orderSum=curRows.reduce((a,r)=>a+Number(r.querySelectorAll('td')[1]?.textContent?.trim()||0),0);
      const avgOrders=totalCount?((all&&Number(snap.pnl?.orders)>0?Number(snap.pnl.orders):orderSum)/totalCount).toFixed(1):'0';
      const ltvVal=computeLtvLabel(curRows);
      kpiStrip.innerHTML=`
        <div class="ops-cust-kpi"><span>${esc(l.custKpis[0])}</span><strong>${totalCount.toLocaleString(numLoc)}</strong></div>
        <div class="ops-cust-kpi"><span>${esc(l.custKpis[1])}</span><strong>%${Number(repeatPct).toLocaleString(numLoc)}</strong></div>
        <div class="ops-cust-kpi"><span>${esc(l.custKpis[2])}</span><strong>${Number(avgOrders).toLocaleString(numLoc)}</strong></div>
        <div class="ops-cust-kpi"><span>${esc(l.custKpis[3])}</span><strong data-cust-ltv>${esc(ltvVal)}</strong></div>
      `;

      const fallbackSeg={
        loyal:loc==='en'?'Loyal customer':(loc==='de'?'Stammkunde':'Sadık müşteri'),
        active:loc==='en'?'Active':(loc==='de'?'Aktiv':'Aktif'),
        new:loc==='en'?'New customer':(loc==='de'?'Neukunde':'Yeni müşteri'),
      };
      const segLabels={
        all:l.custAll,
        loyal:curRows.find(r=>r.querySelector('td:nth-child(4)')?.dataset.segKey==='loyal')?.querySelectorAll('td')[3]?.textContent?.trim()||fallbackSeg.loyal,
        active:curRows.find(r=>r.querySelector('td:nth-child(4)')?.dataset.segKey==='active')?.querySelectorAll('td')[3]?.textContent?.trim()||fallbackSeg.active,
        new:curRows.find(r=>r.querySelector('td:nth-child(4)')?.dataset.segKey==='new')?.querySelectorAll('td')[3]?.textContent?.trim()||fallbackSeg.new,
      };
      filterBar.innerHTML=`
        <div class="ops-seg-tabs">
          ${['all','loyal','active','new'].map(k=>`<button type="button" class="ops-seg-pill ${activeSeg===k?'active':''}" data-cust-filter="${k}">${esc(segLabels[k])}</button>`).join('')}
        </div>
        <input type="search" class="ops-cust-search" id="ops-cust-search" value="${esc(searchQ)}" placeholder="${esc(l.custSearch)}">
      `;
      filterBar.querySelectorAll('[data-cust-filter]').forEach(btn=>btn.onclick=()=>{activeSeg=btn.dataset.custFilter;renderKpisAndFilters();applyFilter();});
      const inp=filterBar.querySelector('#ops-cust-search');
      if(inp)inp.oninput=()=>{searchQ=inp.value.trim().toLowerCase();applyFilter();};
    }

    document.addEventListener('ops-customer-ai',e=>{if(e.detail)runCustomerAI(e.detail);});
    document.addEventListener('ops-customers-updated',()=>{renderKpisAndFilters();applyFilter();});

    const outCard=document.createElement('div');
    outCard.id='ops-cust-ai-box';outCard.className='ops-ai-bar';outCard.style.marginTop='18px';
    panel.after(outCard);

    function renderIdle(){
      const l=w();
      const th=document.getElementById('ops-cust-ai-th');
      if(th)th.textContent=l.custCol;
      custSec.querySelectorAll('.ops-cust-ai-trigger').forEach(b=>b.textContent=l.custBtn);
      renderKpisAndFilters();
      outCard.innerHTML=`
        <div class="ops-ai-bar-head">
          <div><strong>${esc(l.custTitle)}</strong><div class="muted" style="font-size:13px;margin-top:4px">${esc(l.custSub)}</div></div>
          <div class="ops-ai-actions-row">
            <button type="button" class="secondary" data-seg="VIP">${esc(l.custSegVip)}</button>
            <button type="button" class="secondary" data-seg="Repeat">${esc(l.custSegRepeat)}</button>
            <button type="button" class="secondary" data-seg="WinBack">${esc(l.custSegWinback)}</button>
          </div>
        </div>
        <div id="ops-cust-ai-result"></div>
      `;
      outCard.querySelectorAll('[data-seg]').forEach(btn=>btn.onclick=()=>runSegmentCampaign(btn.dataset.seg,btn));
    }

    document.addEventListener('ops-fx-change',()=>{
      const ltvEl=kpiStrip.querySelector('[data-cust-ltv]');
      if(ltvEl)ltvEl.textContent=computeLtvLabel(liveRows());
    });

    async function runCustomerAI(row){
      const l=w(),box=document.getElementById('ops-cust-ai-result');
      if(!box)return;
      box.innerHTML=`<p class="muted" style="margin-top:10px">${esc(l.finWorking)}</p>`;
      try{
        const res=await postAI('customer_outreach',row);
        const subj=`${row.name} · ${res.segment||l.custTitle}`;
        box.innerHTML=`
          <div class="ops-ai-card">
            <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
              <strong>${esc(row.name)} · ${esc(res.segment||'')}</strong>
              <span class="pill">${esc(l.custRisk)}: ${esc(res.churn_risk||'—')}</span>
            </div>
            <p class="muted" style="margin:8px 0">${esc(res.next_action||'')}</p>
            <div class="ops-ai-msg-box">${esc(res.message||'')}</div>
            ${emailActionsHtml('ops-cust',subj,res.message||'')}
          </div>
        `;
        bindEmailActions('ops-cust',subj,res.message||'',res.message||'');
      }catch(err){box.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
    }

    async function runSegmentCampaign(segmentKey,btn){
      const l=w(),box=document.getElementById('ops-cust-ai-result');
      if(!box)return;
      const orig=btn.textContent;btn.disabled=true;btn.textContent=l.finWorking;
      try{
        const rows=Array.from(table.querySelectorAll('tbody tr:not(.ops-empty-row)')).map(tr=>{
          const c=tr.querySelectorAll('td');
          return {name:c[0]?.querySelector('strong')?.textContent?.trim()||c[0]?.textContent?.trim(),orders:c[1]?.textContent?.trim(),spent:c[2]?.textContent?.trim(),status:c[3]?.textContent?.trim()};
        });
        const res=await postAI('cohort_campaign',{segment:segmentKey,customers:rows,...currentLedgerContext()});
        const subj=res.subject||res.segment_name||segmentKey;
        const emailBody=res.email_copy||res.sms_copy||'';
        const combined=`${l.custSubject}: ${subj}\n\n${res.email_copy||''}\n\nSMS: ${res.sms_copy||''}`;
        box.innerHTML=`
          <div class="ops-ai-card">
            <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
              <strong>${esc(res.segment_name||segmentKey)}</strong>
              <span class="tag">${esc(res.offer_hook||'')}</span>
            </div>
            <p style="margin:10px 0 4px"><strong>${esc(l.custSubject)}:</strong> ${esc(subj)}</p>
            <div class="ops-ai-grid">
              <div class="ops-ai-box"><strong>${esc(l.custSms)}</strong><p style="margin:8px 0 0;white-space:pre-wrap">${esc(res.sms_copy||'')}</p></div>
              <div class="ops-ai-box"><strong>${esc(l.custEmail)}</strong><p style="margin:8px 0 0;white-space:pre-wrap">${esc(res.email_copy||'')}</p></div>
            </div>
            ${emailActionsHtml('ops-seg',subj,emailBody)}
          </div>
        `;
        bindEmailActions('ops-seg',subj,emailBody,combined);
      }catch(err){box.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
      finally{btn.disabled=false;btn.textContent=orig;}
    }

    renderIdle();
    document.addEventListener('ops-language-change',renderIdle);
  }

  // 4. Insights: 30-Day Forecast + Ad & ROAS Coach + Risk Radar in a clean symmetrical grid
  function setupInsightsAI(){
    const insSec=document.getElementById('insights');
    if(!insSec||insSec.querySelector('#ops-ins-forecast'))return;

    const toolsGrid=document.createElement('div');
    toolsGrid.className='ops-ins-tools-grid';
    const box=document.createElement('div');
    box.id='ops-ins-forecast';box.className='ops-ai-bar';
    const adBox=document.createElement('div');
    adBox.id='ops-ins-ad';adBox.className='ops-ai-bar';
    const riskBox=document.createElement('div');
    riskBox.id='ops-ins-risk';riskBox.className='ops-ai-bar';
    toolsGrid.append(box,adBox,riskBox);
    insSec.append(toolsGrid);

    function renderAll(){
      const l=w();
      box.innerHTML=`
        <div class="ops-ai-bar-head">
          <div><strong style="font-size:15px">${esc(l.insForecastTitle)}</strong><div class="muted" style="font-size:13px;margin-top:4px">${esc(l.insForecastSub)}</div></div>
        </div>
        <button type="button" class="secondary" id="ops-forecast-btn" style="align-self:flex-start">${esc(l.insForecastBtn)}</button>
        <div id="ops-forecast-out"></div>
      `;
      box.querySelector('#ops-forecast-btn').onclick=async ()=>{
        const btn=box.querySelector('#ops-forecast-btn'),out=box.querySelector('#ops-forecast-out');
        btn.disabled=true;btn.textContent=l.finWorking;
        try{
          const res=await postAI('forecast',currentLedgerContext());
          const levers=Array.isArray(res.levers)?res.levers:[];
          box.classList.add('is-open');
          out.innerHTML=`<div class="ops-ai-card"><strong>${esc(res.headline||'')}</strong><p class="muted" style="margin:8px 0">${esc(res.projected_note||'')}</p><ul style="margin:8px 0 0;padding-left:18px;line-height:1.7">${levers.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`;
        }catch(err){out.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
        finally{btn.disabled=false;btn.textContent=l.insForecastBtn;}
      };

      adBox.innerHTML=`
        <div class="ops-ai-bar-head">
          <div><strong style="font-size:15px">${esc(l.insAdTitle)}</strong><div class="muted" style="font-size:13px;margin-top:4px">${esc(l.insAdSub)}</div></div>
        </div>
        <button type="button" class="secondary" id="ops-ad-btn" style="align-self:flex-start">${esc(l.insAdBtn)}</button>
        <div id="ops-ad-out"></div>
      `;
      adBox.querySelector('#ops-ad-btn').onclick=async ()=>{
        const btn=adBox.querySelector('#ops-ad-btn'),out=adBox.querySelector('#ops-ad-out');
        btn.disabled=true;btn.textContent=l.finWorking;
        try{
          const res=await postAI('ad_roas_coach',currentLedgerContext());
          const split=Array.isArray(res.split)?res.split:[];
          const angles=Array.isArray(res.creative_angles)?res.creative_angles:[];
          adBox.classList.add('is-open');
          out.innerHTML=`
            <div class="ops-ai-card">
              <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
                <strong>${esc(res.headline||'')}</strong>
                ${res.target_roas?`<span class="tag">${esc(l.insTargetRoas)}: ${esc(res.target_roas)}</span>`:''}
              </div>
              <div class="ops-ai-grid-3">${split.map(s=>`<div class="ops-ai-box"><strong>${esc(s.channel||'')}</strong><div style="font-size:20px;font-weight:700;margin:6px 0">${esc(s.share||'')}</div><div class="muted" style="font-size:12px">${esc(s.goal||'')}</div></div>`).join('')}</div>
              ${angles.length?`<ul style="margin:12px 0 0;padding-left:18px;line-height:1.6">${angles.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>`:''}
            </div>
          `;
        }catch(err){out.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
        finally{btn.disabled=false;btn.textContent=l.insAdBtn;}
      };

      riskBox.innerHTML=`
        <div class="ops-ai-bar-head">
          <div><strong style="font-size:15px">${esc(l.insRiskTitle)}</strong><div class="muted" style="font-size:13px;margin-top:4px">${esc(l.insRiskSub)}</div></div>
        </div>
        <button type="button" class="secondary" id="ops-risk-btn" style="align-self:flex-start">${esc(l.insRiskBtn)}</button>
        <div id="ops-risk-out"></div>
      `;
      riskBox.querySelector('#ops-risk-btn').onclick=async ()=>{
        const btn=riskBox.querySelector('#ops-risk-btn'),out=riskBox.querySelector('#ops-risk-out');
        btn.disabled=true;btn.textContent=l.finWorking;
        try{
          const res=await postAI('risk_radar',currentLedgerContext());
          riskBox.classList.add('is-open');
          out.innerHTML=`
            <div class="ops-ai-card">
              <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
                <strong>${esc(res.headline||'')}</strong>
                <span class="pill">${esc(res.risk_level||'—')}</span>
              </div>
              <div class="ops-ai-grid">${listCard(l.insSignals,res.signals)}${listCard(l.insProtections,res.protections)}</div>
            </div>
          `;
        }catch(err){out.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
        finally{btn.disabled=false;btn.textContent=l.insRiskBtn;}
      };
    }

    renderAll();
    document.addEventListener('ops-language-change',renderAll);
  }

  // 5. Reports: AI Executive Summary generator (stays attached even when report.js re-renders)
  function setupReportsAI(){
    const repSec=document.getElementById('reports');
    if(!repSec)return;
    function ensureBar(){
      if(repSec.querySelector('#ops-rep-ai'))return;
      const panel=repSec.querySelector('.report-panel');
      if(!panel)return;
      const l=w();
      const bar=document.createElement('div');
      bar.id='ops-rep-ai';bar.className='ops-ai-bar';
      bar.innerHTML=`
        <div class="ops-ai-bar-head" style="margin-bottom:0">
          <div><strong style="font-size:15px">${esc(l.repTitle)}</strong><div class="muted" style="font-size:13px">${esc(l.repSub)}</div></div>
          <button type="button" class="primary" id="ops-rep-btn">${esc(l.repBtn)}</button>
        </div>
        <div id="ops-rep-out"></div>
      `;
      panel.before(bar);
      bar.querySelector('#ops-rep-btn').onclick=async ()=>{
        const curL=w(),btn=bar.querySelector('#ops-rep-btn'),out=bar.querySelector('#ops-rep-out');
        btn.disabled=true;btn.textContent=curL.finWorking;
        try{
          const res=await postAI('report_narrative',currentLedgerContext());
          const highlights=Array.isArray(res.highlights)?res.highlights:[];
          const textToCopy=`${res.headline||''}\n\n${res.executive_summary||''}\n\n${highlights.map(h=>'- '+h).join('\n')}`;
          out.innerHTML=`
            <div class="ops-ai-card">
              <strong>${esc(res.headline||'')}</strong>
              <p style="margin:8px 0">${esc(res.executive_summary||'')}</p>
              ${highlights.length?`<ul style="margin:8px 0;padding-left:18px;line-height:1.6">${highlights.map(h=>`<li>${esc(h)}</li>`).join('')}</ul>`:''}
              <button type="button" class="secondary" id="ops-rep-copy" style="margin-top:8px">${esc(curL.custCopy)}</button>
            </div>
          `;
          bindCopy(document.getElementById('ops-rep-copy'),textToCopy);
        }catch(err){out.innerHTML=`<div class="ops-status-msg err">${esc(err.message)}</div>`;}
        finally{btn.disabled=false;btn.textContent=curL.repBtn;}
      };
    }
    ensureBar();
    new MutationObserver(()=>ensureBar()).observe(repSec,{childList:true});
  }

  // 6. Plans, Downgrade & 14-Day Refund Tab
  function setupPlansAndRefunds(){
    const nav=document.querySelector('aside .nav');
    const content=document.querySelector('.content');
    if(!nav||!content||document.getElementById('plans'))return;

    const navBtn=document.createElement('button');
    navBtn.dataset.page='plans';navBtn.innerHTML='<i><svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg></i> <span></span>';
    nav.append(navBtn);

    const section=document.createElement('section');
    section.id='plans';section.className='section';
    content.append(section);

    let billingState={plan:'free',billing_provider:'none',shopify_pricing_url:'',isLockedToShopify:false,hasStandaloneMarketplace:false,canUseStripe:false,referral_code:'',share_url:'',bonus_analyses:0,total_referrals:0};

    async function loadBillingState(){
      if(!getToken()){renderPlans();return;}
      try{
        const [d,ref,mp]=await Promise.all([
          callBackend('/auth/me'),
          callBackend('/referrals/me').catch(()=>({})),
          callBackend('/marketplaces/status').catch(()=>({stores:[]}))
        ]);
        const b=d.billing||{};
        const mpStores=Array.isArray(mp?.stores)?mp.stores:[];
        const hasStandalone=mpStores.some(s=>String(s?.platform||'').toLowerCase()!=='shopify');
        billingState={
          plan:(b.plan||d.user?.plan||'free').toLowerCase(),
          billing_provider:b.billing_provider||'none',
          shopify_pricing_url:b.shopify_pricing_url||b.manage_url||'',
          isLockedToShopify:Boolean(b.is_locked_to_shopify||b.has_shopify_store||b.shopify_billing_active),
          hasStandaloneMarketplace:hasStandalone,
          canUseStripe:Boolean(hasStandalone&&!(b.is_locked_to_shopify||b.has_shopify_store)),
          referral_code:ref.referral_code||d.user?.referral_code||'',
          share_url:ref.share_url||(d.user?.referral_code?`https://opsintelligence.org/app.html?auth=register&ref=${d.user.referral_code}`:''),
          bonus_analyses:Number(ref.bonus_analyses??d.user?.bonus_analyses??0),
          total_referrals:Number(ref.total_referrals||0)
        };
      }catch{}
      renderPlans();
    }

    function setPlanStatus(msg,isOk){
      const el=document.getElementById('ops-plan-status');
      if(!el)return;
      el.className='ops-status-msg '+(isOk?'ok':'err');
      el.textContent=msg;el.hidden=!msg;
    }

    function renderPlans(){
      const l=w();
      navBtn.querySelector('span').textContent=l.navPlans;
      const rawCur=(billingState.plan||'free').toLowerCase();
      const cur=rawCur==='pro'?'growth':rawCur;
      const embeddedShopify=Boolean(window.opsIsEmbeddedShopify||(()=>{try{return window.top!==window;}catch{return true;}})());
      const isShopify=embeddedShopify||billingState.billing_provider==='shopify'||billingState.isLockedToShopify;
      const hasStandalone=!isShopify&&Boolean(billingState.hasStandaloneMarketplace);
      const needsShopifyConnect=!isShopify&&!hasStandalone;
      const viaLabel=isShopify?l.viaShopify:(hasStandalone&&billingState.billing_provider==='stripe'?l.viaStripe:l.viaFree);
      const cards=l.planCards;

      section.innerHTML=`
        <div class="heading">
          <div><div class="eyebrow">${esc(l.plansEyebrow)}</div><h1>${esc(isShopify?l.navPlans:l.plansTitle)}</h1><p class="muted">${esc(isShopify?l.plansSubShopify:l.plansSub)}</p></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${hasStandalone&&cur!=='free'?`<button type="button" class="secondary" id="ops-portal-btn">${esc(l.portalBtn)}</button>`:''}
            ${isShopify?`<button type="button" class="secondary" id="ops-sync-shopify-btn">${esc(l.refreshShopifyPlan)}</button>`:''}
            ${isShopify&&billingState.shopify_pricing_url?`<a class="primary" href="${esc(billingState.shopify_pricing_url)}" target="_top">${esc(l.manageInShopify)}</a>`:''}
          </div>
        </div>
        <div class="card panel" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div><div class="muted">${esc(l.activePlan)}</div><strong style="font-size:20px">${esc(cur.toUpperCase())}</strong></div>
          <div><div class="muted">${esc(l.billingVia)}</div><strong>${esc(viaLabel)}</strong></div>
        </div>
        ${isShopify?`<div class="ops-status-msg" style="background:var(--od-well,#f6efe2);border:1px solid var(--od-line,#e6d6b8);color:#5d4b29">${esc(l.shopifyLockNote)}</div>`:''}
        ${needsShopifyConnect?`<div class="ops-status-msg" style="background:var(--od-well,#f6efe2);border:1px solid var(--od-line,#e6d6b8);color:#5d4b29">${esc(l.connectShopifyNote)}</div>`:''}
        ${billingState.scheduled_plan?`<div class="ops-status-msg" style="background:var(--od-wash-positive,#edf7ed);border:1px solid var(--od-edge-positive,#b9dec3);color:var(--ops-positive,#1b5e20)">Dönem sonu plan değişikliği planlandı: <b>${esc(cur.toUpperCase())}</b> → <b>${esc(String(billingState.scheduled_plan).toUpperCase())}</b> (${billingState.scheduled_effective_at?new Date(billingState.scheduled_effective_at).toLocaleDateString('tr-TR'):'sonraki fatura dönemi'}).</div>`:''}
        <div id="ops-plan-status" hidden></div>
        <div class="ops-plans-grid">
          ${cards.map(c=>{
            const isCur=cur===c.key;
            let btnHtml='';
            if(isCur)btnHtml=`<button type="button" class="secondary" disabled>${esc(l.currentPlan)}</button>`;
            else if(isShopify&&billingState.shopify_pricing_url)btnHtml=`<a class="primary" style="text-align:center" href="${esc(billingState.shopify_pricing_url)}" target="_top">${esc(l.manageInShopify)}</a>`;
            else if(needsShopifyConnect&&c.key==='free')btnHtml=`<button type="button" class="secondary" disabled>${esc(l.currentPlan)}</button>`;
            else if(needsShopifyConnect)btnHtml=`<button type="button" class="primary" data-connect-shopify="${esc(c.key)}">${esc(l.connectShopifyPlan)}</button>`;
            else if(c.key==='free')btnHtml=`<button type="button" class="secondary" data-switch-plan="free">${esc(l.downgradeStandard)}</button>`;
            else btnHtml=`<button type="button" class="primary" data-switch-plan="${esc(c.key)}">${esc(l.selectPlan)}</button>`;
            return `<article class="ops-plan-card ${isCur?'active':''}"><div><div class="eyebrow" style="color:var(--od-accent-text,#c9963a)">${esc(c.name)}</div><div class="ops-plan-price">${esc(c.price)}</div><ul class="ops-plan-list">${c.features.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div>${btnHtml}</article>`;
          }).join('')}
        </div>
        <div class="ops-refund-box" style="background:linear-gradient(135deg,#171611 0%,#282217 100%);color:#fff;border-color:#3a3122">
          <div style="max-width:660px">
            <h3 style="margin:0 0 6px;color:#fff">${esc(l.refTitle)}</h3>
            <p style="margin:0;color:#d6cbb8;line-height:1.55">${esc(l.refSub)}</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px">
              <code style="background:rgba(255,255,255,.1);padding:8px 12px;border-radius:8px;color:#e8b84b;font-weight:700">${esc(billingState.referral_code||'OPS-DAVET')}</code>
              <span class="pill" style="background:rgba(232,184,75,.16);color:#f3db9d;border-color:rgba(232,184,75,.35)">${esc(l.refBonusLabel)}: +${esc(billingState.bonus_analyses)}</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
              <input type="text" id="ops-ref-claim-inp" maxlength="32" placeholder="${esc(l.refClaimLabel)} (OPS-XXXXXX)" style="max-width:250px;background:var(--ops-surface,#fff);color:var(--ops-ink,#171510)">
              <button type="button" class="secondary" id="ops-ref-claim-btn">${esc(l.refClaimBtn)}</button>
            </div>
          </div>
          <button type="button" class="primary" id="ops-ref-copy-btn">${esc(l.refCopy)}</button>
        </div>
        ${hasStandalone&&billingState.billing_provider==='stripe'?`
        <div class="ops-refund-box">
          <div style="max-width:650px">
            <h3 style="margin:0 0 6px">${esc(l.refundTitle)}</h3>
            <p class="muted" style="margin:0">${esc(l.refundDesc)}</p>
            <input type="text" id="ops-refund-reason" maxlength="300" placeholder="${esc(l.refundPlaceholder)}" style="margin-top:12px;max-width:440px">
          </div>
          <button type="button" class="secondary" id="ops-refund-btn" style="color:var(--ops-negative,#8c2d2d);border-color:var(--od-edge-negative,#e8c4bf)">${esc(l.refundBtn)}</button>
        </div>`:''}
      `;

      const refCopyBtn=document.getElementById('ops-ref-copy-btn');
      if(refCopyBtn){
        refCopyBtn.onclick=async ()=>{
          const urlToCopy=billingState.share_url||`https://opsintelligence.org/app.html?auth=register&ref=${billingState.referral_code||''}`;
          try{await navigator.clipboard.writeText(urlToCopy);refCopyBtn.textContent=l.refCopied;}catch{}
        };
      }
      const refClaimBtn=document.getElementById('ops-ref-claim-btn');
      if(refClaimBtn){
        refClaimBtn.onclick=async ()=>{
          const code=(document.getElementById('ops-ref-claim-inp')?.value||'').trim().toUpperCase();
          if(!code)return;
          refClaimBtn.disabled=true;
          try{
            const res=await callBackend('/referrals/claim',{code});
            setPlanStatus(res.message||'Davet kodu uygulandı.',true);
          }catch(e){setPlanStatus(e.message,false);}
          finally{refClaimBtn.disabled=false;}
        };
      }

      const syncShopifyBtn=document.getElementById('ops-sync-shopify-btn');
      if(syncShopifyBtn){
        syncShopifyBtn.onclick=async ()=>{
          syncShopifyBtn.disabled=true;
          try{await loadBillingState();}
          finally{if(document.body.contains(syncShopifyBtn))syncShopifyBtn.disabled=false;}
        };
      }

      const portalBtn=document.getElementById('ops-portal-btn');
      if(portalBtn){
        portalBtn.onclick=async ()=>{
          portalBtn.disabled=true;
          try{const d=await callBackend('/payments/portal',{});if(d.url)window.location.assign(d.url);}
          catch(e){setPlanStatus(e.message,false);}
          finally{portalBtn.disabled=false;}
        };
      }

      section.querySelectorAll('[data-connect-shopify]').forEach(btn=>{
        btn.onclick=()=>{
          document.querySelector('aside .nav button[data-page="connections"]')?.click();
        };
      });

      section.querySelectorAll('[data-switch-plan]').forEach(btn=>{
        btn.onclick=async ()=>{
          const target=btn.dataset.switchPlan;
          if(target==='free'&&!confirm(l.cancelDowngradeConfirm))return;
          const origLabel=btn.textContent;
          btn.disabled=true;btn.textContent=l.working;
          try{
            if(target==='free'){
              const res=await callBackend('/payments/cancel',{});
              setPlanStatus(res.message||'Dönem sonunda Standart sürüme geçiş planlandı.',true);
            }else if(cur==='free'||cur==='pro'){
              const res=await callBackend('/payments/create-checkout',{
                plan:target,
                success_url:'https://opsintelligence.org/app.html?payment=returned',
                cancel_url:'https://opsintelligence.org/app.html?payment=cancelled'
              });
              if(res.checkout_url)window.location.assign(res.checkout_url);
            }else{
              try{
                const res=await callBackend('/payments/change-plan',{plan:target});
                if(res.token){sessionStorage.setItem(sessionKey,res.token);localStorage.setItem(localKey,res.token);}
                if(res.scheduled_downgrade){
                  billingState.plan=res.plan||cur;
                  billingState.scheduled_plan=res.scheduled_plan||target;
                  billingState.scheduled_effective_at=res.effective_at||'';
                }else{
                  billingState.plan=res.plan||target;
                  billingState.scheduled_plan='';
                  billingState.scheduled_effective_at='';
                }
                renderPlans();
                setPlanStatus(res.message||'Plan güncellendi.',true);
              }catch(changeErr){
                if(String(changeErr.message||'').includes('Aktif abonelik bulunamadı')){
                  const co=await callBackend('/payments/create-checkout',{
                    plan:target,
                    success_url:'https://opsintelligence.org/app.html?payment=returned',
                    cancel_url:'https://opsintelligence.org/app.html?payment=cancelled'
                  });
                  if(co.checkout_url)window.location.assign(co.checkout_url);
                }else{
                  throw changeErr;
                }
              }
            }
          }catch(e){setPlanStatus(e.message,false);}
          finally{btn.disabled=false;btn.textContent=origLabel;}
        };
      });

      const refundBtn=document.getElementById('ops-refund-btn');
      if(refundBtn){
        refundBtn.onclick=async ()=>{
          const reason=(document.getElementById('ops-refund-reason')?.value||'').trim();
          if(!confirm(l.refundConfirm+'?'))return;
          refundBtn.disabled=true;refundBtn.textContent=l.working;
          try{
            const res=await callBackend('/payments/refund',{reason});
            if(res.shopify_pricing_url&&res.billing_provider==='shopify'){setPlanStatus(res.message,false);}
            else{if(res.refunded){billingState.plan='free';renderPlans();}setPlanStatus(res.message,true);}
          }catch(e){setPlanStatus(e.message,false);}
          finally{refundBtn.disabled=false;refundBtn.textContent=l.refundBtn;}
        };
      }
    }

    navBtn.onclick=()=>{if(typeof window.go==='function')window.go('plans');loadBillingState();};
    window.addEventListener('focus',()=>{if(section.classList.contains('active')&&getToken())loadBillingState();});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&section.classList.contains('active')&&getToken())loadBillingState();});
    document.addEventListener('ops-language-change',()=>{renderPlans();if(section.classList.contains('active')){const cr=document.getElementById('crumb');if(cr)cr.textContent=w().navPlans;}});
    document.addEventListener('ops-auth-changed',e=>{if(e&&e.detail&&e.detail.token)window.opsAfterSummary('billing',loadBillingState);});
    renderPlans();
    if(getToken()&&!document.documentElement.classList.contains('ops-auth-locked'))window.opsAfterSummary('billing',loadBillingState);
  }

  setupOverviewAI();
  setupFinanceAI();
  setupCustomersAI();
  setupInsightsAI();
  setupReportsAI();
  setupPlansAndRefunds();
})();
