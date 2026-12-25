(() => {
  const _vlang = () => {
    try { return String((window.opsLanguage && window.opsLanguage()) || localStorage.getItem('ops-language') || 'tr').toLowerCase(); } catch (_) { return 'tr'; }
  };
  const tr3 = (tr, en, de) => _vlang() === 'de' ? de : (_vlang() === 'en' ? en : tr);
  const L = {
    tr: {
      eyebrow: 'CANLI 3D İŞLETME SAHNESİ',
      title: 'Rakamları 3D görsel olarak okuyun.',
      sub: 'Karmaşık tablolar yerine şirketinizin durumunu apartman katları, başarı merdiveni ve 3D kasa olarak gezin; her katın üzerine tıklayıp detayını görün.',
      hideBtn: '3D Sahneyi Küçült',
      showBtn: '3D Sahneyi Aç',
      modes: {
        tower: '🏢 Apartman Katları',
        mindmap: '🧠 İşletme Zihin Haritası',
        stairs: '🪜 Büyüme Merdiveni',
        vault: '🏦 3D Kasa & Likidite',
        towers: '📡 Kanal Kuleleri',
      },
      inspectHint: 'Detayını görmek için herhangi bir kata veya basamağa tıklayın.',
      openSec: 'Sekmeye Git →',
      f5Title: '5. Kat · Çatı & Hedefler',
      f5Sub: 'Aylık net kâr hedefinize ulaşma oranı',
      f4Title: '4. Kat · Gerçek Net Kâr',
      f4Sub: 'Gelirden giderler düştükten sonra kasada kalan net kâr',
      f3Title: '3. Kat · Vergi Kasası',
      f3Sub: 'Tahmini vergi yüküne karşı kenara ayrılan güvence',
      f2Title: '2. Kat · Reklam & ROAS Motoru',
      f2Sub: 'Aktif reklam harcaması ve geri dönüş çarpanı',
      f1Title: '1. Kat (Lobi) · Brüt Ciro Akışı',
      f1Sub: 'Tüm kayıtlı satış ve gelir hareketlerinin taban hacmi',
      taxMiniTitle: '3D Vergi & Kasa Görseli',
      taxMiniSub: 'Net kârınız ile ayrılan vergi güvencesinin 3 boyutlu doluluk görünümü',
      adsMiniTitle: '3D Kanal Güç Kuleleri',
      adsMiniSub: 'Her reklam kanalının harcamaya kıyasla getiri gücü yüksekliği',
      curPos: 'BURADASINIZ',
      targetWord: 'Hedef',
      savedWord: 'Kasa',
    },
    en: {
      eyebrow: 'LIVE 3D BUSINESS STAGE',
      title: 'Read your numbers in 3D motion.',
      sub: 'Skip dense spreadsheets — explore your company as illuminated building floors, a climbing growth staircase, or a live 3D liquidity vault.',
      hideBtn: 'Collapse 3D Stage',
      showBtn: 'Expand 3D Stage',
      modes: {
        tower: '🏢 Building Floors',
        mindmap: '🧠 Business Mind Map',
        stairs: '🪜 Growth Staircase',
        vault: '🏦 3D Liquidity Vault',
        towers: '📡 Channel Towers',
      },
      inspectHint: 'Click any floor or step to inspect live metrics and jump to its tab.',
      openSec: 'Open Tab →',
      f5Title: '5th Floor · Roof & Profit Goal',
      f5Sub: 'Completion progress toward your monthly profit target',
      f4Title: '4th Floor · True Net Profit',
      f4Sub: 'Cash retained after deducting operating and product expenses',
      f3Title: '3rd Floor · Tax Reserve Vault',
      f3Sub: 'Cash safely set aside vs estimated tax obligation',
      f2Title: '2nd Floor · Ads & ROAS Engine',
      f2Sub: 'Paid acquisition spend and live blended ROAS multiplier',
      f1Title: '1st Floor (Lobby) · Gross Revenue',
      f1Sub: 'Total revenue volume flowing into the business',
      taxMiniTitle: '3D Tax Vault & Pillars',
      taxMiniSub: '3D fill visualization comparing taxable profit, estimated tax, and saved vault',
      adsMiniTitle: '3D Channel Power Towers',
      adsMiniSub: 'Relative height of each channel’s attributed revenue and ROAS performance',
      curPos: 'YOU ARE HERE',
      targetWord: 'Target',
      savedWord: 'Saved',
    },
    de: {
      eyebrow: 'LIVE 3D-UNTERNEHMENSBÜHNE',
      title: 'Zahlen räumlich in 3D erleben.',
      sub: 'Statt trockener Tabellen: Erkunden Sie Ihr Geschäft als Etagen-Gebäude, Wachstums-Treppe oder animierten 3D-Liquiditätstresor.',
      hideBtn: '3D-Bühne minimieren',
      showBtn: '3D-Bühne öffnen',
      modes: {
        tower: '🏢 Gebäude-Etagen',
        mindmap: '🧠 Business-Mindmap',
        stairs: '🪜 Wachstums-Treppe',
        vault: '🏦 3D-Tresor',
        towers: '📡 Kanal-Türme',
      },
      inspectHint: 'Klicken Sie auf eine Etage oder Stufe für Live-Details.',
      openSec: 'Bereich öffnen →',
      f5Title: '5. Etage · Dach & Gewinnziel',
      f5Sub: 'Fortschritt zu Ihrem monatlichen Nettogewinnziel',
      f4Title: '4. Etage · Echter Nettogewinn',
      f4Sub: 'Nach Kosten verbleibender Gewinn im Unternehmen',
      f3Title: '3. Etage · Steuerrücklagen-Tresor',
      f3Sub: 'Zurückgelegtes Kapital gegenüber geschätzter Steuer',
      f2Title: '2. Etage · Ads & ROAS-Motor',
      f2Sub: 'Aktive Werbeausgaben und Blended ROAS',
      f1Title: '1. Etage (Lobby) · Bruttoumsatz',
      f1Sub: 'Gesamtes Umsatzvolumen im Arbeitsbereich',
      taxMiniTitle: '3D-Steuertresor-Ansicht',
      taxMiniSub: 'Räumliche Füllstandsanzeige für Gewinn, Steuerschätzung und Rücklage',
      adsMiniTitle: '3D-Kanal-Türme',
      adsMiniSub: 'Vergleich der Kanalumsätze und ROAS-Effizienz in 3D',
      curPos: 'AKTUELL',
      targetWord: 'Ziel',
      savedWord: 'Tresor',
    },
  };

  function getLang() {
    const l = localStorage.getItem('ops-language') || 'tr';
    return L[l] ? l : 'tr';
  }
  function words() {
    return L[getLang()] || L.tr;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const st = {
    mode: localStorage.getItem('ops_3d_mode') || 'tower',
    collapsed: localStorage.getItem('ops_3d_collapsed') === '1',
    selectedIdx: 3, // default focus on Net Profit floor
  };

  function injectCss() {
    if (document.getElementById('ops-3d-css')) return;
    const s = document.createElement('style');
    s.id = 'ops-3d-css';
    s.textContent = `
      .ops-3d-wrap{background:linear-gradient(155deg,#191610 0%,#0f0d09 100%);border:1px solid #352d1f;border-radius:26px;padding:24px 26px;margin:18px 0 22px;color:#f5efe4;box-shadow:0 24px 54px rgba(19,16,10,.22),inset 0 1px 0 rgba(255,255,255,.07);position:relative;overflow:hidden}
      .ops-3d-wrap::before{content:'';position:absolute;inset:-40% auto auto -10%;width:420px;height:420px;background:radial-gradient(circle,rgba(232,184,75,.16),transparent 65%);pointer-events:none}
      .ops-3d-top{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;position:relative;z-index:2}
      .ops-3d-eyebrow{font-size:10.5px;font-weight:700;letter-spacing:.14em;color:#e8b84b;text-transform:uppercase}
      .ops-3d-top h2{margin:6px 0 4px;font-family:'Instrument Serif',Georgia,serif;font-weight:400;font-size:28px;color:#fff;letter-spacing:-.02em}
      .ops-3d-top p{margin:0;font-size:13px;color:#bdb2a0;max-width:650px;line-height:1.5}
      .ops-3d-tabs{display:inline-flex;gap:6px;flex-wrap:wrap;background:rgba(255,255,255,.05);padding:6px;border-radius:999px;border:1px solid rgba(255,255,255,.1);margin-top:16px;position:relative;z-index:2}
      .ops-3d-tab{border:0;background:transparent;color:#cfc5b4;padding:8px 16px;border-radius:999px;font-size:12.5px;font-weight:600;cursor:pointer;transition:all .2s cubic-bezier(.22,1,.36,1)}
      .ops-3d-tab:hover{color:#fff;background:rgba(255,255,255,.08)}
      .ops-3d-tab.active{background:linear-gradient(180deg,#f2cb68 0%,#d7a02f 100%);color:#17140d;font-weight:700;box-shadow:0 6px 18px rgba(232,184,75,.32)}
      .ops-3d-toggle{border:1px solid rgba(232,184,75,.34);background:rgba(255,255,255,.06);color:#f3cf75;padding:8px 16px;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer;transition:all .2s ease}
      .ops-3d-toggle:hover{background:rgba(232,184,75,.16)}
      .ops-3d-grid{display:grid;grid-template-columns:1.15fr .95fr;gap:20px;align-items:stretch;margin-top:16px;position:relative;z-index:2}
      .ops-3d-stage-col{display:flex;flex-direction:column;gap:10px;min-width:0;height:100%}
      .ops-3d-stage{flex:1;min-height:310px;border-radius:22px;background:radial-gradient(circle at 50% 42%,rgba(232,184,75,.12),rgba(255,255,255,.02) 72%);border:1px solid rgba(255,255,255,.09);display:flex;align-items:center;justify-content:center;perspective:1150px;position:relative;overflow:hidden;padding:16px}
      .ops-3d-stage-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);font-size:11.5px;color:#cfc5b4}
      .ops-3d-stage-bar b{color:#f3cb6c;font-variant-numeric:tabular-nums}
      .ops-3d-mm-svg{width:100%;max-width:440px;height:290px;display:block}
      .ops-3d-mm-node{cursor:pointer;transition:transform .2s cubic-bezier(.22,1,.36,1)}
      .ops-3d-mm-node:hover{filter:brightness(1.18)}
      .ops-3d-floor-grid-bg{position:absolute;inset:auto -20% -35% -20%;height:210px;background-image:linear-gradient(rgba(232,184,75,.14) 1px,transparent 1px),linear-gradient(90deg,rgba(232,184,75,.14) 1px,transparent 1px);background-size:28px 28px;transform:rotateX(72deg);pointer-events:none;mask-image:radial-gradient(ellipse at center,#000 20%,transparent 75%)}

      /* Mode 1: Non-overlapping Isometric Building Floors (Exploded 3D Rail) */
      .ops-iso-bldg{position:relative;width:236px;display:flex;flex-direction:column;gap:10px;transform-style:preserve-3d;transform:rotateX(28deg) rotateZ(-14deg);animation:opsFloat3d 7s ease-in-out infinite;transition:transform .28s ease;pointer-events:none}
      .ops-3d-stage:hover .ops-iso-bldg,.ops-3d-stage:focus-within .ops-iso-bldg{animation-play-state:paused}
      .ops-iso-floor{position:relative;width:236px;height:46px;transform-style:preserve-3d;cursor:pointer;transform:translateZ(calc((var(--fl-idx,0) + 1) * 8px));transition:transform .28s cubic-bezier(.22,1,.36,1),filter .2s;pointer-events:auto;outline:none}
      .ops-iso-floor:hover{transform:translateX(-14px) translateZ(calc((var(--fl-idx,0) + 1) * 8px + 10px)) scale(1.02)}
      .ops-iso-floor.active{transform:translateX(-28px) translateY(-2px) translateZ(calc((var(--fl-idx,0) + 1) * 8px + 18px)) scale(1.04)}
      .ops-iso-floor:focus-visible .ops-iso-top{outline:2px solid #fde69a;outline-offset:2px}
      .ops-iso-top{position:relative;width:100%;height:100%;border-radius:16px;background:linear-gradient(135deg,#2a2419 0%,#1b1710 100%);border:1.5px solid rgba(232,184,75,.38);box-shadow:0 10px 22px rgba(0,0,0,.42),inset 0 0 18px rgba(232,184,75,.12);display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;pointer-events:auto}
      .ops-iso-floor.active .ops-iso-top{background:linear-gradient(135deg,#473616 0%,#241c0e 100%);border-color:#f3cb6c;box-shadow:inset 0 0 26px rgba(243,203,108,.34),0 14px 28px rgba(232,184,75,.28)}
      .ops-iso-front,.ops-iso-side{pointer-events:none}
      .ops-iso-front{position:absolute;left:6px;right:6px;bottom:-10px;height:10px;background:linear-gradient(180deg,#5b4720,#2e2412);border-radius:0 0 10px 10px;border:1px solid rgba(232,184,75,.28);border-top:0;display:flex;align-items:center;gap:6px;padding:0 12px;opacity:.9}
      .ops-iso-side{display:none}
      .ops-iso-win{height:4px;flex:1;border-radius:99px;background:rgba(232,184,75,.24)}
      .ops-iso-floor.active .ops-iso-win{background:#f3cb6c;box-shadow:0 0 8px rgba(243,203,108,.8)}
      .ops-iso-lbl{font-size:10.5px;font-weight:800;letter-spacing:.05em;color:#f3cb6c;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .ops-iso-val{font-size:13.5px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}
      .ops-iso-beacon{width:8px;height:8px;border-radius:50%;background:#4ade80;box-shadow:0 0 12px #4ade80;animation:opsPulse3d 2.2s infinite;flex-shrink:0}

      /* Mode 2: 3D Ascending Staircase (Merdiven) */
      .ops-3d-stairs{display:flex;align-items:flex-end;gap:8px;height:240px;padding:24px 10px 8px;transform-style:preserve-3d;transform:rotateX(12deg) rotateY(-12deg);animation:opsSway3d 6.5s ease-in-out infinite}
      .ops-step3d{position:relative;flex:1;min-width:52px;background:linear-gradient(180deg,#2d261a 0%,#17130c 100%);border:1.5px solid rgba(232,184,75,.34);border-radius:10px 10px 4px 4px;cursor:pointer;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding:8px 4px;transition:transform .25s ease,border-color .2s,box-shadow .2s;box-shadow:10px 14px 24px rgba(0,0,0,.45)}
      .ops-step3d:hover,.ops-step3d.active{transform:translateY(-8px) scale(1.04);border-color:#f3cb6c;background:linear-gradient(180deg,#523e18 0%,#241c0e 100%);box-shadow:0 16px 30px rgba(232,184,75,.25)}
      .ops-step3d::after{content:'';position:absolute;top:-7px;left:4px;right:-4px;height:7px;background:linear-gradient(90deg,#f3cb6c,#a77522);border-radius:4px 4px 0 0;transform:skewX(-38deg);opacity:.85}
      .ops-step-num{font-size:10px;font-weight:800;color:#e8b84b}
      .ops-step-tag{font-size:9.5px;font-weight:700;color:#ede4d3;text-align:center;margin-top:2px;line-height:1.15}
      .ops-climber{position:absolute;top:-38px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,#fde69a,#d79d29);color:#17140d;font-size:9px;font-weight:800;padding:4px 8px;border-radius:99px;white-space:nowrap;box-shadow:0 6px 16px rgba(232,184,75,.55);animation:opsBob 2s ease-in-out infinite}

      /* Mode 3: 3D Glass Vault Cube */
      .ops-vault3d-wrap{display:flex;gap:34px;align-items:flex-end;justify-content:center;flex-wrap:wrap}
      .ops-vault-cube{position:relative;width:138px;height:170px;border-radius:16px;border:2px solid rgba(232,184,75,.5);background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.02));overflow:hidden;box-shadow:16px 20px 38px rgba(0,0,0,.55),inset 0 0 24px rgba(232,184,75,.12);transform:perspective(600px) rotateY(-12deg) rotateX(6deg);animation:opsSway3d 6s ease-in-out infinite}
      .ops-vault-liquid{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(180deg,#f5cf70 0%,#b88121 100%);transition:height .6s ease;box-shadow:0 -4px 18px rgba(245,207,112,.6)}
      .ops-vault-liquid::before{content:'';position:absolute;inset:0 auto auto 0;width:100%;height:7px;background:rgba(255,255,255,.45);filter:blur(1px)}
      .ops-vault-center{position:relative;z-index:2;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:10px}
      .ops-vault-center strong{font-size:28px;font-weight:800;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.55)}
      .ops-vault-center span{font-size:10.5px;font-weight:700;letter-spacing:.08em;color:#fde8ad;text-transform:uppercase;text-shadow:0 1px 6px rgba(0,0,0,.6)}

      /* Mode 4: 3D Channel Power Towers */
      .ops-skyline3d{display:flex;align-items:flex-end;gap:18px;height:230px;padding:16px 12px 6px;transform:perspective(750px) rotateX(10deg)}
      .ops-twr{width:64px;position:relative;border-radius:10px 10px 4px 4px;border:1.5px solid rgba(255,255,255,.18);cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:10px 6px;transition:transform .24s ease,filter .2s;box-shadow:10px 14px 28px rgba(0,0,0,.45)}
      .ops-twr:hover,.ops-twr.active{transform:translateY(-9px) scale(1.05);border-color:#f3cb6c;box-shadow:0 18px 34px rgba(232,184,75,.28)}
      .ops-twr::after{content:'';position:absolute;top:-7px;left:5px;right:-5px;height:7px;background:rgba(255,255,255,.28);border-radius:4px 4px 0 0;transform:skewX(-40deg)}
      .ops-twr b{font-size:11px;color:#fff;font-variant-numeric:tabular-nums;text-align:center}
      .ops-twr span{font-size:9.5px;font-weight:700;color:rgba(255,255,255,.85);text-transform:uppercase;letter-spacing:.05em}

      /* Right Inspector */
      .ops-3d-info{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.11);border-radius:22px;padding:18px 20px;display:flex;flex-direction:column;justify-content:space-between;gap:10px;height:100%}
      .ops-3d-badge{display:inline-flex;align-items:center;gap:6px;width:max-content;padding:4px 12px;border-radius:999px;background:rgba(232,184,75,.14);border:1px solid rgba(232,184,75,.34);color:#f3cb6c;font-size:11px;font-weight:700}
      .ops-3d-info h3{margin:0;font-size:17px;color:#fff}
      .ops-3d-big{font-size:26px;font-weight:800;color:#f3cb6c;font-variant-numeric:tabular-nums;line-height:1.1}
      .ops-3d-desc{margin:0;font-size:12.5px;line-height:1.45;color:#cbc0ae}
      .ops-3d-list{display:grid;gap:6px}
      .ops-3d-item{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);cursor:pointer;font-size:12px;transition:all .18s ease}
      .ops-3d-item:hover,.ops-3d-item.active{background:rgba(232,184,75,.14);border-color:rgba(232,184,75,.42)}
      .ops-3d-item b{color:#f3cb6c;font-variant-numeric:tabular-nums}

      /* Mini 3D Widgets in #tax & #ads */
      .ops-3d-mini{background:linear-gradient(145deg,#181510 0%,#100e0a 100%);border:1px solid #352d1f;border-radius:22px;padding:20px 22px;color:#f5efe4;display:grid;grid-template-columns:1fr auto;gap:18px;align-items:center;margin-bottom:4px}
      .ops-3d-mini h3{margin:0 0 4px;font-size:16px;color:#fff}
      .ops-3d-mini p{margin:0;font-size:12.5px;color:#bdb2a0;line-height:1.45}

      @keyframes opsFloat3d{0%,100%{transform:rotateX(28deg) rotateZ(-14deg) translateY(0)}50%{transform:rotateX(26deg) rotateZ(-12deg) translateY(-5px)}}
      @keyframes opsSway3d{0%,100%{transform:perspective(650px) rotateY(-8deg) rotateX(5deg)}50%{transform:perspective(650px) rotateY(6deg) rotateX(4deg)}}
      @keyframes opsBob{0%,100%{transform:translateX(-50%) translateY(0)}50%{transform:translateX(-50%) translateY(-5px)}}
      @keyframes opsPulse3d{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.55;transform:scale(1.3)}}
      @media(max-width:980px){.ops-3d-grid,.ops-3d-mini{grid-template-columns:1fr}}
      @media(max-width:600px){.ops-iso-bldg{width:100%;max-width:250px;transform:rotateX(14deg) rotateZ(-5deg)}.ops-iso-floor{width:100%;min-height:46px}.ops-iso-floor.active{transform:translateX(-10px) scale(1.03)}}
      @media(prefers-reduced-motion:reduce){.ops-iso-bldg,.ops-3d-stairs,.ops-vault-cube,.ops-climber,.ops-iso-beacon{animation:none!important}.ops-iso-floor,.ops-step3d,.ops-twr,.ops-3d-mm-node,.ops-3d-tab{transition:none!important}}
    `;
    document.head.appendChild(s);
  }

  function gatherData() {
    const expBundle = window.OPS_EXP2?.state?.bundle || null;
    const bKpi = expBundle?.kpis || null;
    const live = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot() : null;
    const adsSnap = typeof window.opsGetAdsSnapshot === 'function' ? (window.opsGetAdsSnapshot() || {}) : {};
    const adsSm = adsSnap.summary || {};
    const isDemo = Boolean(expBundle?.is_demo || live?.demo);
    const cur = expBundle?.currency || (live && live.connected ? live.currency : null) || window.opsFx?.currency() || 'TRY';
    const adsCur = (Array.isArray(adsSnap.campaigns) && adsSnap.campaigns[0]?.currency) || 'USD';
    let rev = 0, exp = 0, profit = 0, marginPct = 0, roas = Number(adsSm.roas || adsSm.blended_roas || 0);
    let adSpend = Number(adsSm.total_spend || 0);
    if (window.OPS_TRUST?.convertAmount && adsCur !== cur) {
      adSpend = Number(window.OPS_TRUST.convertAmount(adSpend, adsCur, cur) ?? adSpend);
    }
    const isLive = Boolean((live && live.connected) || (expBundle && expBundle.connected)) && !isDemo;
    if (bKpi && bKpi.revenue !== null && bKpi.revenue !== undefined && (isDemo || expBundle?.connected || bKpi.source === 'manual')) {
      rev = Number(bKpi.revenue || 0);
      profit = Number(bKpi.net_profit ?? 0);
      marginPct = Number(bKpi.margin_pct ?? (rev > 0 ? Math.round((profit / rev) * 1000) / 10 : 0));
      exp = Math.max(0, rev - profit);
    } else if (live && live.connected) {
      const pnl = live.pnl || {};
      rev = Number(pnl.net_sales || 0);
      exp = Number(pnl.total_cogs || 0) + Number(pnl.total_shipping || 0) + Number(pnl.total_gateway || 0) + Number(pnl.ad_spend || 0);
      profit = Number(pnl.net_profit ?? (rev - exp));
      marginPct = Number(pnl.net_margin_pct ?? (rev > 0 ? Math.round((profit / rev) * 1000) / 10 : 0));
      if (Number(pnl.ad_spend || 0) > 0) adSpend = Number(pnl.ad_spend || 0);
      if (Number(pnl.blended_roas || 0) > 0) roas = Number(pnl.blended_roas || 0);
    } else {
      const items = typeof window.opsGetLedgerItems === 'function' ? window.opsGetLedgerItems() : [];
      items.forEach((x) => {
        const val = window.opsFx?.convert ? Number(window.opsFx.convert(Number(x.amount || 0), x.currency || 'TRY', cur) || 0) : Number(x.amount || 0);
        if (x.type === 'income') rev += val;
        else exp += val;
      });
      profit = Math.max(0, rev - exp);
      marginPct = rev > 0 ? Math.round((profit / rev) * 1000) / 10 : 0;
    }
    const taxSnap = typeof window.opsGetTaxSnapshot === 'function' ? (window.opsGetTaxSnapshot() || {}) : {};
    const taxCalc = taxSnap.calculations || {};
    const taxProf = taxSnap.profile || {};
    const taxCur = String(taxProf.currency || cur).toUpperCase();
    let taxSaved = bKpi && bKpi.cash_reserve !== null && bKpi.cash_reserve !== undefined ? Number(bKpi.cash_reserve) : Number(taxProf.reserve_saved || 0);
    let taxDue = (taxCalc.estimated_tax_due !== undefined && taxCalc.estimated_tax_due !== null)
      ? Number(taxCalc.estimated_tax_due)
      : (bKpi && bKpi.tax_gap !== null && bKpi.tax_gap !== undefined ? (taxSaved + Number(bKpi.tax_gap)) : Math.round(profit * 0.2));
    const trustTax = window.OPS_TRUST?.resolveTaxProgress
      ? window.OPS_TRUST.resolveTaxProgress(taxSaved, taxDue, taxCalc.reserve_progress_pct)
      : { pct: taxDue > 0 ? (taxSaved <= 0 ? 0 : Math.min(100, Math.round((taxSaved / taxDue) * 100))) : null, status: taxDue > 0 ? 'partial' : 'no_tax_due' };
    const taxPct = trustTax.pct === null ? 0 : trustTax.pct;
    const taxHasTarget = trustTax.pct !== null && taxDue > 0;

    let goalTarget = 150000;
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith('ops_personalize:'));
      if (keys.length) {
        const parsed = JSON.parse(localStorage.getItem(keys[0]) || '{}');
        if (parsed && Number(parsed.targetMonthlyProfit) > 0) goalTarget = Number(parsed.targetMonthlyProfit);
      }
    } catch {}
    const goalPct = Math.max(0, Math.min(100, Math.round((profit / Math.max(1, goalTarget)) * 100)));

    const fmt = (n) => window.opsFx?.format ? window.opsFx.format(n, cur) : `${Math.round(n).toLocaleString()} ${cur}`;
    const fmtTax = (n) => window.opsFx?.format ? window.opsFx.format(n, taxCur) : `${Math.round(n).toLocaleString()} ${taxCur}`;
    return { isLive, isDemo, cur, rev, exp, profit, marginPct, roas, adSpend, adsSnap, taxSaved, taxDue, taxPct, taxHasTarget, taxCur, goalTarget, goalPct, fmt, fmtTax };
  }

  function buildNodes(d) {
    const t = words();
    const srcTag = d.isDemo ? tr3('Örnek Demo', 'Sample Demo', 'Demo-Daten') : (d.isLive ? tr3('Canlı', 'Live', 'Live') : tr3('Manuel', 'Manual', 'Manuell'));
    return [
      { key: 'rev', page: 'finance', title: t.f1Title, short: tr3('1. Ciro', '1. Revenue', '1. Umsatz'), value: d.fmt(d.rev), desc: `${t.f1Sub} (${srcTag})`, pct: d.rev > 0 ? 100 : 0, color: '#334155' },
      { key: 'ads', page: 'ads', title: t.f2Title, short: '2. ROAS', value: `${d.roas.toFixed(2)}× · ${d.fmt(d.adSpend)}`, desc: t.f2Sub, pct: Math.min(100, Math.round(d.roas * 25)), color: '#2563eb' },
      { key: 'tax', page: 'tax', title: t.f3Title, short: tr3('3. Vergi', '3. Tax', '3. Steuer'), value: d.taxHasTarget ? `%${Math.round(d.taxPct)} (${d.fmtTax(d.taxSaved)} / ${d.fmtTax(d.taxDue)})` : tr3('Vergi Hedefi Yok', 'No Tax Due', 'Keine Steuerschuld'), desc: t.f3Sub, pct: d.taxPct, color: '#2f6b3e' },
      { key: 'profit', page: 'overview', title: t.f4Title, short: tr3('4. Net Kâr', '4. Profit', '4. Gewinn'), value: `${d.fmt(d.profit)} (%${d.marginPct})`, desc: `${t.f4Sub} (${srcTag})`, pct: Math.min(100, Math.max(0, Math.round(d.marginPct * 2.5))), color: '#c9963a' },
      { key: 'goal', page: 'personalize', title: t.f5Title, short: tr3('5. Hedef', '5. Goal', '5. Ziel'), value: `%${d.goalPct} (${d.fmt(d.goalTarget)})`, desc: t.f5Sub, pct: d.goalPct, color: '#e8b84b' },
    ];
  }

  function renderOverview3D() {
    const ov = document.getElementById('overview');
    if (!ov) return;
    const stats = ov.querySelector('.stats');
    if (!stats) return;
    let host = document.getElementById('ops-3d-cockpit');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-3d-cockpit';
      stats.after(host);
    }

    const t = words();
    const d = gatherData();
    const nodes = buildNodes(d);
    const hasSel = st.selectedIdx !== null && st.selectedIdx !== undefined && st.selectedIdx >= 0 && st.selectedIdx < nodes.length;
    const sel = hasSel ? nodes[st.selectedIdx] : {
      short: tr3('TÜM İŞLETME · ÖZET', 'BUSINESS OVERVIEW', 'GESAMTÜBERSICHT'),
      title: tr3('Katman Seçilmedi (Başlangıç Görünümü)', 'All Layers Visible (Neutral Stage)', 'Alle Ebenen sichtbar'),
      value: d.fmt(d.profit),
      pct: Math.round(d.marginPct),
      desc: tr3('İncelemek için soldaki katmanlardan birine tıklayın, dokunun veya ok tuşlarıyla gezinin.', 'Click, tap, or use arrow keys on any layer to bring it forward without blocking neighbors.', 'Klicken oder tippen Sie auf eine Ebene für Details.'),
      page: 'overview',
    };
    const activeStepIdx = d.goalPct >= 85 ? 4 : d.profit > 0 && d.taxPct >= 50 ? 3 : d.profit > 0 ? 2 : d.rev > 0 ? 1 : 0;

    const expBundle = window.OPS_EXP2?.state?.bundle || {};
    const bmDomains = Array.isArray(expBundle.business_mind?.nodes) && expBundle.business_mind.nodes.length === 7
      ? expBundle.business_mind.nodes
      : [
          { id: 'finance', name: tr3('Finans','Finance','Finanzen'), route: 'insights:financial', summary: tr3('Net kâr, nakit akışı ve kasa güvencesi.','Net profit, cashflow & vault reserve.','Nettogewinn & Cashflow.'), metric: `${Math.round(d.marginPct)}%` },
          { id: 'products', name: tr3('Ürünler','Products','Produkte'), route: 'insights:product', summary: tr3('Birim ekonomisi, COGS ve öncelikli ürünler.','Unit economics & priority SKUs.','Stückkosten & Fokus-SKUs.'), metric: tr3('Kâr Odağı','SKU Focus','SKU-Fokus') },
          { id: 'customers', name: tr3('Müşteriler','Customers','Kunden'), route: 'insights:customer', summary: tr3('Müşteri ağı, sadakat, LTV ve tekrar satın alma.','Customer network, loyalty, LTV & repeat purchases.','Kundennetzwerk & LTV.'), metric: tr3('Sadakat','Loyalty','Treue') },
          { id: 'marketing', name: tr3('Pazarlama','Marketing','Marketing'), route: 'insights:marketing', summary: tr3('Reklam kuleleri, başabaş ROAS ve kanal bütçesi.','ROAS towers & channel spend efficiency.','ROAS-Türme & Kanäle.'), metric: `${d.roas.toFixed(1)}×` },
          { id: 'operations', name: tr3('Operasyon','Operations','Betrieb'), route: 'insights:inventory', summary: tr3('Stok koruma, vergi kasası ve günlük aksiyonlar.','Inventory buffer, tax vault & actions.','Bestand & Steuertresor.'), metric: d.taxHasTarget ? `%${Math.round(d.taxPct)}` : '—' },
          { id: 'future', name: tr3('Gelecek','Future','Zukunft'), route: 'insights:forecasting', summary: tr3('Ay/çeyrek/yıl projeksiyonu ve senaryo bantları.','Month/quarter/year projections & 3 bands.','Prognosen & Szenarien.'), metric: tr3('3 Senaryo','3 Bands','3 Bänder') },
          { id: 'economy', name: tr3('Ekonomi','Economy','Ökonomie'), route: 'insights:simulator', summary: tr3('Enflasyon, döviz kuru, maliyet ve fiyat duyarlılığı.','Inflation, FX, cost & price sensitivity.','Inflation, Kurse & Preise.'), metric: d.cur },
        ];
    const mindPos = [
      [220, 38, '#4BA96B'],
      [345, 78, '#C9963A'],
      [365, 178, '#60A5FA'],
      [285, 250, '#C084FC'],
      [155, 250, '#38BDF8'],
      [75, 178, '#FB923C'],
      [95, 78, '#FBBF24'],
    ];

    let stageHtml = '';
    if (st.mode === 'mindmap') {
      const mmIdx = Math.max(0, Math.min(bmDomains.length - 1, Number(st.mmIdx ?? 2)));
      stageHtml = `
        <svg class="ops-3d-mm-svg" viewBox="0 0 440 290" role="img" aria-label="OPS Business Mind Map">
          ${bmDomains.map((nd, idx) => {
            const [nx, ny, col] = mindPos[idx];
            const active = idx === mmIdx;
            return `<line x1="220" y1="145" x2="${nx}" y2="${ny}" stroke="${col}" stroke-width="${active ? '3' : '1.6'}" stroke-dasharray="5 5" opacity="${active ? '0.95' : '0.45'}"/>`;
          }).join('')}
          <circle cx="220" cy="145" r="44" fill="#141310" stroke="#C9963A" stroke-width="2.5"/>
          <text x="220" y="142" text-anchor="middle" fill="#FAF7F2" font-size="16" font-weight="800">OPS.</text>
          <text x="220" y="159" text-anchor="middle" fill="#C9963A" font-size="10">${esc(tr3('İşletmem','My Business','Mein Shop'))}</text>
          ${bmDomains.map((nd, idx) => {
            const [nx, ny, col] = mindPos[idx];
            const active = idx === mmIdx;
            return `
              <g class="ops-3d-mm-node" data-mm-pick="${idx}">
                <circle cx="${nx}" cy="${ny}" r="${active ? 32 : 28}" fill="${active ? 'rgba(201,150,58,0.22)' : '#1D1A14'}" stroke="${col}" stroke-width="${active ? 2.6 : 1.6}"/>
                <text x="${nx}" y="${ny + 3}" text-anchor="middle" fill="#FAF7F2" font-size="10.5" font-weight="700">${esc(nd.name)}</text>
              </g>
            `;
          }).join('')}
        </svg>
      `;
    } else if (st.mode === 'tower') {
      // Exploded non-overlapping 3D floor stack from Roof (index 4) down to Lobby (index 0)
      const floors = [...nodes].map((n, i) => ({ ...n, idx: i })).reverse();
      stageHtml = `
        <div class="ops-iso-bldg" id="ops-iso-bldg" role="list">
          ${floors.map((f) => {
            const isAct = hasSel && f.idx === st.selectedIdx;
            return `
            <div class="ops-iso-floor${isAct ? ' active' : ''}" style="--fl-idx:${f.idx}" data-3d-pick="${f.idx}" role="button" tabindex="0" aria-pressed="${isAct ? 'true' : 'false'}" aria-label="${esc(f.title + ' ' + f.value)}">
              <div class="ops-iso-top">
                <div style="display:flex;align-items:center;gap:6px;min-width:0">
                  ${f.idx === 4 ? '<div class="ops-iso-beacon"></div>' : ''}
                  <div class="ops-iso-lbl">${esc(f.short)}</div>
                </div>
                <div class="ops-iso-val">${esc(f.value)}</div>
              </div>
              <div class="ops-iso-front"><div class="ops-iso-win"></div><div class="ops-iso-win"></div><div class="ops-iso-win"></div></div>
            </div>`;
          }).join('')}
        </div>
      `;
    } else if (st.mode === 'stairs') {
      const heights = [62, 92, 128, 166, 204];
      stageHtml = `
        <div class="ops-3d-stairs">
          ${nodes.map((n, i) => {
            const isAct = hasSel && i === st.selectedIdx;
            return `
            <div class="ops-step3d${isAct ? ' active' : ''}" data-3d-pick="${i}" role="button" tabindex="0" aria-pressed="${isAct ? 'true' : 'false'}" style="height:${heights[i]}px">
              ${i === activeStepIdx ? `<div class="ops-climber">★ ${esc(t.curPos)}</div>` : ''}
              <span class="ops-step-num">${i + 1}.</span>
              <span class="ops-step-tag">${esc(n.short.replace(/^\d+\.\s*/, ''))}</span>
            </div>`;
          }).join('')}
        </div>
      `;
    } else if (st.mode === 'vault') {
      const liqH = d.taxHasTarget ? Math.max(8, Math.min(96, Math.round((d.taxPct + d.goalPct) / 2))) : Math.max(8, Math.min(96, Math.round(d.goalPct)));
      const taxH = d.taxHasTarget ? Math.max(d.taxSaved > 0 ? 14 : 4, Math.min(96, Math.round(d.taxPct))) : 0;
      stageHtml = `
        <div class="ops-vault3d-wrap">
          <div class="ops-vault-cube${hasSel && st.selectedIdx === 3 ? ' active' : ''}" data-3d-pick="3" role="button" tabindex="0" aria-pressed="${hasSel && st.selectedIdx === 3 ? 'true' : 'false'}" style="cursor:pointer">
            <div class="ops-vault-liquid" style="height:${liqH}%"></div>
            <div class="ops-vault-center">
              <strong>%${Math.round(d.marginPct)}</strong>
              <span>Net Marj · ${esc(t.targetWord)} %${d.goalPct}</span>
            </div>
          </div>
          <div class="ops-vault-cube${hasSel && st.selectedIdx === 2 ? ' active' : ''}" data-3d-pick="2" role="button" tabindex="0" aria-pressed="${hasSel && st.selectedIdx === 2 ? 'true' : 'false'}" style="width:124px;height:146px;cursor:pointer;border-color:rgba(74,222,128,.45)">
            <div class="ops-vault-liquid" style="height:${taxH}%;background:linear-gradient(180deg,#4ade80 0%,#1f6a3b 100%)"></div>
            <div class="ops-vault-center">
              <strong>${d.taxHasTarget ? `%${Math.round(d.taxPct)}` : '—'}</strong>
              <span>${esc(d.taxHasTarget ? t.savedWord : tr3('Muaf', 'No Tax', 'Steuerfrei'))}</span>
            </div>
          </div>
        </div>
      `;
    } else {
      const maxBar = Math.max(1, d.rev, d.profit, d.exp, d.adSpend * 30 || 1);
      const bars = [
        { idx: 0, lbl: tr3('Ciro', 'Revenue', 'Umsatz'), val: d.fmt(d.rev), h: Math.max(46, Math.min(195, Math.round((d.rev / maxBar) * 195))), bg: 'linear-gradient(180deg,#475569,#1e293b)' },
        { idx: 3, lbl: tr3('Net Kâr', 'Net Profit', 'Gewinn'), val: d.fmt(d.profit), h: Math.max(46, Math.min(195, Math.round((d.profit / maxBar) * 195))), bg: 'linear-gradient(180deg,#f3cb6c,#b88121)' },
        { idx: 2, lbl: tr3('Vergi', 'Tax', 'Steuer'), val: `%${Math.round(d.taxPct)}`, h: Math.max(46, Math.min(195, Math.round((d.taxPct / 100) * 195))), bg: 'linear-gradient(180deg,#4ade80,#1f6a3b)' },
        { idx: 1, lbl: 'ROAS', val: `${d.roas.toFixed(1)}×`, h: Math.max(46, Math.min(195, Math.round((Math.min(d.roas, 5) / 5) * 195))), bg: 'linear-gradient(180deg,#60a5fa,#1d4ed8)' },
      ];
      stageHtml = `
        <div class="ops-skyline3d">
          ${bars.map((b) => `
            <div class="ops-twr${hasSel && b.idx === st.selectedIdx ? ' active' : ''}" data-3d-pick="${b.idx}" role="button" tabindex="0" aria-pressed="${hasSel && b.idx === st.selectedIdx ? 'true' : 'false'}" style="height:${b.h}px;background:${b.bg}">
              <b>${esc(b.val)}</b>
              <span>${esc(b.lbl)}</span>
            </div>
          `).join('')}
        </div>
      `;
    }

    host.innerHTML = `
      <div class="ops-3d-wrap">
        <div class="ops-3d-top">
          <div>
            <div class="ops-3d-eyebrow">✦ ${esc(t.eyebrow)}</div>
            <h2>${esc(t.title)}</h2>
            <p>${esc(t.sub)}</p>
          </div>
          <button type="button" class="ops-3d-toggle" id="ops-3d-collapse">${esc(st.collapsed ? t.showBtn : t.hideBtn)}</button>
        </div>

        ${st.collapsed ? '' : `
          <div class="ops-3d-tabs">
            ${Object.entries(t.modes).map(([mk, ml]) => `<button type="button" class="ops-3d-tab${st.mode === mk ? ' active' : ''}" data-3d-mode="${mk}">${esc(ml)}</button>`).join('')}
          </div>

          <div class="ops-3d-grid">
            <div class="ops-3d-stage-col">
              <div class="ops-3d-stage" id="ops-3d-stage">
                <div class="ops-3d-floor-grid-bg"></div>
                ${stageHtml}
              </div>
              <div class="ops-3d-stage-bar">
                <span>${d.isDemo ? esc(tr3('✦ Demo Örnek İşletme Verisi', '✦ Sample Demo Data', '✦ Demo-Daten')) : (d.isLive ? esc(tr3('● Canlı Mağaza Özeti', '● Live Store Summary', '● Live-Shop')) : esc(tr3('○ Manuel Defter Özeti', '○ Manual Ledger Summary', '○ Manuelle Buchung')))}</span>
                <span>${esc(tr3('Marj:', 'Margin:', 'Marge:'))} <b>%${Math.round(d.marginPct * 10) / 10}</b> · ROAS: <b>${d.roas.toFixed(2)}×</b> · ${esc(t.savedWord)}: <b>%${Math.round(d.taxPct)}</b></span>
              </div>
            </div>

            <div class="ops-3d-info">
              ${st.mode === 'mindmap' ? (() => {
                const mmIdx = Math.max(0, Math.min(bmDomains.length - 1, Number(st.mmIdx ?? 2)));
                const curNode = bmDomains[mmIdx];
                return `
                  <span class="ops-3d-badge">OPS BUSINESS MIND MAP · 7 DÜĞÜM</span>
                  <h3>${esc(curNode.name)}</h3>
                  <div class="ops-3d-big">${esc(curNode.metric || '—')}</div>
                  <p class="ops-3d-desc">${esc(curNode.summary)}</p>
                  <div class="ops-3d-list">
                    ${bmDomains.map((nd, idx) => `<div class="ops-3d-item${idx === mmIdx ? ' active' : ''}" data-mm-pick="${idx}"><span>${esc(nd.name)}</span><b>${esc(nd.metric || '—')}</b></div>`).join('')}
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                    <small style="color:#9e9483;font-size:11.5px">${esc(tr3('Bir düğüme tıklayıp doğrudan bağlı analiz modülünü açın.', 'Click any domain node to inspect & open its live module.', 'Klicken Sie auf einen Knoten für Details.'))}</small>
                    <button type="button" class="ops-cb-btn ops-cb-btn-sm" id="ops-3d-mm-jump" style="border-radius:999px">${esc(t.openSec)}</button>
                  </div>
                `;
              })() : `
                <span class="ops-3d-badge">${esc(sel.short)} · %${Math.round(sel.pct)}</span>
                <h3>${esc(sel.title)}</h3>
                <div class="ops-3d-big">${esc(sel.value)}</div>
                <p class="ops-3d-desc">${esc(sel.desc)}</p>
                <div class="ops-3d-list">
                  ${nodes.slice().reverse().map((n, ri) => {
                    const origIdx = nodes.length - 1 - ri;
                    const isAct = hasSel && origIdx === st.selectedIdx;
                    return `<div class="ops-3d-item${isAct ? ' active' : ''}" data-3d-pick="${origIdx}" role="button" tabindex="0"><span>${esc(n.title)}</span><b>${esc(n.value)}</b></div>`;
                  }).join('')}
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                  <small style="color:#9e9483;font-size:11.5px">${esc(t.inspectHint)}</small>
                  <div style="display:flex;gap:8px;flex-wrap:wrap">
                    ${hasSel ? `<button type="button" class="ops-3d-toggle" id="ops-3d-reset" style="padding:6px 12px;font-size:11.5px">✕ ${esc(tr3('Seçimi Kapat', 'Reset Stage', 'Auswahl aufheben'))}</button>` : ''}
                    ${sel.page !== 'overview' ? `<button type="button" class="ops-cb-btn ops-cb-btn-sm" id="ops-3d-jump" style="border-radius:999px">${esc(t.openSec)}</button>` : ''}
                  </div>
                </div>
              `}
            </div>
          </div>
        `}
      </div>
    `;

    const colBtn = host.querySelector('#ops-3d-collapse');
    if (colBtn) {
      colBtn.onclick = () => {
        st.collapsed = !st.collapsed;
        localStorage.setItem('ops_3d_collapsed', st.collapsed ? '1' : '0');
        renderOverview3D();
      };
    }
    host.querySelectorAll('[data-3d-mode]').forEach((mb) => {
      mb.onclick = () => {
        st.mode = mb.getAttribute('data-3d-mode') || 'tower';
        localStorage.setItem('ops_3d_mode', st.mode);
        renderOverview3D();
      };
    });
    host.querySelectorAll('[data-3d-pick]').forEach((pk) => {
      const togglePick = () => {
        const idx = Number(pk.getAttribute('data-3d-pick') || 0);
        st.selectedIdx = (st.selectedIdx === idx) ? null : idx;
        renderOverview3D();
      };
      pk.onclick = togglePick;
      pk.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePick(); }
        else if (e.key === 'Escape') { st.selectedIdx = null; renderOverview3D(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); st.selectedIdx = st.selectedIdx === null ? 0 : Math.min(nodes.length - 1, st.selectedIdx + 1); renderOverview3D(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); st.selectedIdx = st.selectedIdx === null ? nodes.length - 1 : Math.max(0, st.selectedIdx - 1); renderOverview3D(); }
      };
    });
    const resetBtn = host.querySelector('#ops-3d-reset');
    if (resetBtn) {
      resetBtn.onclick = () => { st.selectedIdx = null; renderOverview3D(); };
    }
    host.querySelectorAll('[data-mm-pick]').forEach((mp) => {
      mp.onclick = () => {
        st.mmIdx = Number(mp.getAttribute('data-mm-pick') || 0);
        renderOverview3D();
      };
    });
    const mmJump = host.querySelector('#ops-3d-mm-jump');
    if (mmJump) {
      mmJump.onclick = () => {
        const curNode = bmDomains[Math.max(0, Math.min(bmDomains.length - 1, Number(st.mmIdx ?? 2)))];
        if (curNode && curNode.route && window.OPS_EXP2?.navigate) {
          const [, dom] = curNode.route.split(':');
          window.OPS_EXP2.navigate('insights', { insightDomain: dom || 'financial' });
        }
      };
    }
    const jumpBtn = host.querySelector('#ops-3d-jump');
    if (jumpBtn) {
      jumpBtn.onclick = () => {
        if (typeof window.go === 'function') window.go(sel.page);
      };
    }
  }

  function renderSection3DMinis() {
    const t = words();
    const d = gatherData();

    // Mini 3D Vault in #tax
    const taxWrap = document.querySelector('#tax .ops-cb-wrap');
    if (taxWrap) {
      let taxMini = document.getElementById('ops-3d-tax-mini');
      if (!taxMini) {
        taxMini = document.createElement('div');
        taxMini.id = 'ops-3d-tax-mini';
        const hero = taxWrap.querySelector('.ops-cb-hero');
        if (hero) hero.after(taxMini);
      }
      const fillH = d.taxHasTarget ? Math.max(d.taxSaved > 0 ? 12 : 4, Math.min(96, Math.round(d.taxPct))) : 0;
      taxMini.innerHTML = `
        <div class="ops-3d-mini">
          <div>
            <div class="ops-3d-eyebrow">✦ ${esc(t.taxMiniTitle)}</div>
            <h3>${d.taxHasTarget ? `${esc(t.savedWord)}: %${Math.round(d.taxPct)} (${esc(d.fmtTax(d.taxSaved))} / ${esc(d.fmtTax(d.taxDue))})` : esc(tr3('Vergi Hedefi Yok (Muafiyet Altında / ₺0 Borç)', 'No Tax Reserve Target Due', 'Keine Steuerschuld fällig'))}</h3>
            <p>${esc(t.taxMiniSub)}</p>
          </div>
          <div class="ops-vault-cube" style="width:94px;height:106px">
            <div class="ops-vault-liquid" style="height:${fillH}%;background:linear-gradient(180deg,${fillH >= 99 ? '#4ade80,#1f6a3b' : '#f3cb6c,#b88121'})"></div>
            <div class="ops-vault-center"><strong style="font-size:20px">${d.taxHasTarget ? `%${Math.round(d.taxPct)}` : '—'}</strong><span>${esc(d.taxHasTarget ? t.savedWord : tr3('Muaf', 'N/A', 'Frei'))}</span></div>
          </div>
        </div>
      `;
    }

    // Mini 3D Channel Towers in #ads
    const adsWrap = document.querySelector('#ads .ops-cb-wrap');
    if (adsWrap) {
      let adsMini = document.getElementById('ops-3d-ads-mini');
      if (!adsMini) {
        adsMini = document.createElement('div');
        adsMini.id = 'ops-3d-ads-mini';
        const hero = adsWrap.querySelector('.ops-cb-hero');
        if (hero) hero.after(adsMini);
      }
      const chList = Array.isArray(d.adsSnap.channels) ? d.adsSnap.channels.filter((c) => Number(c.spend || 0) > 0 || Number(c.revenue || 0) > 0).slice(0, 4) : [];
      const palette = { meta: 'linear-gradient(180deg,#60a5fa,#1d4ed8)', google: 'linear-gradient(180deg,#f3cb6c,#b88121)', tiktok: 'linear-gradient(180deg,#c084fc,#6d28d9)', organic: 'linear-gradient(180deg,#4ade80,#1f6a3b)', influencer: 'linear-gradient(180deg,#f472b6,#be185d)', other: 'linear-gradient(180deg,#94a3b8,#475569)' };
      const maxR = Math.max(1, ...chList.map((c) => Number(c.roas || 0)));
      adsMini.innerHTML = `
        <div class="ops-3d-mini">
          <div>
            <div class="ops-3d-eyebrow">✦ ${esc(t.adsMiniTitle)}</div>
            <h3>${chList.length ? `Blended ROAS: ${d.roas.toFixed(2)}×` : esc(tr3('Reklam Verisi Yok (Henüz Bağlanmadı)', 'No Ad Spend Recorded Yet', 'Noch keine Werbedaten'))}</h3>
            <p>${esc(t.adsMiniSub)}</p>
          </div>
          ${chList.length ? `
          <div style="display:flex;align-items:flex-end;gap:10px;height:105px;transform:perspective(500px) rotateX(10deg)">
            ${chList.map((c) => {
              const h = Math.max(24, Math.min(98, Math.round((Number(c.roas || 0) / maxR) * 98)));
              return `<div class="ops-twr" style="width:48px;height:${h}px;background:${palette[c.channel] || palette.other}"><b>${Number(c.roas || 0).toFixed(1)}×</b><span>${esc(c.channel)}</span></div>`;
            }).join('')}
          </div>` : `<div style="font-size:12px;color:#b8aa8f;padding:12px;border:1px dashed rgba(255,255,255,.18);border-radius:10px">${esc(tr3('Kampanya ekleyince 3D kuleler gerçek veriden çizilir.', 'Add a campaign or connect an ad account to render real 3D towers.', 'Kampagne hinzufügen für echte 3D-Türme.'))}</div>`}
        </div>
      `;
    }
  }

  function renderAll3D() {
    renderOverview3D();
    renderSection3DMinis();
  }

  function init() {
    injectCss();
    renderAll3D();
    const txBody = document.getElementById('transactions');
    if (txBody && !txBody._v3dObs) {
      new MutationObserver(() => setTimeout(renderAll3D, 30)).observe(txBody, { childList: true });
      txBody._v3dObs = true;
    }
  }

  document.addEventListener('ops-language-change', () => setTimeout(renderAll3D, 40));
  document.addEventListener('ops-fx-change', () => setTimeout(renderAll3D, 40));
  document.addEventListener('ops-auth-changed', () => setTimeout(renderAll3D, 250));
  document.addEventListener('ops-bundle-updated', () => setTimeout(renderAll3D, 20));
  document.addEventListener('ops-report-data-changed', () => setTimeout(renderAll3D, 50));
  document.addEventListener('ops-tax-updated', () => setTimeout(renderAll3D, 50));

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
