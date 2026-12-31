(() => {
  const words = {
    tr: {
      open: 'OPS Asistanı',
      title: 'OPS Contextual COO',
      sub: 'Bulunduğun ekranı ve verini anlayarak yanıtlar.',
      intro: 'Merhaba! Bulunduğun ekranı analiz ederek deterministik kâr, stok ve aksiyon önerileri sunabilirim. Hazır sorulardan birini seçebilir veya yazabilirsin.',
      placeholder: 'Bu ekran veya işletmenle ilgili sor…',
      send: 'Gönder',
      wait: 'Veriler ve İşletme Hafızası kontrol ediliyor…',
      error: 'Şu anda yanıt alınamadı. Lütfen biraz sonra tekrar deneyin.',
      notice: 'Canlı oturumda OPS deterministik motorunu ve Business Memory kayıtlarını kullanır.',
      ctxPrefix: 'Bağlam',
      openActions: '→ Aksiyon Merkezine Git',
      openInsights: '→ Analizleri Aç',
    },
    en: {
      open: 'OPS Assistant',
      title: 'OPS Contextual COO',
      sub: 'Aware of your active screen, live data & memory.',
      intro: 'Hello! I can interpret the active screen using deterministic store math and Business Memory. Pick a 1-click prompt below or ask anything.',
      placeholder: 'Ask about this screen or your business…',
      send: 'Send',
      wait: 'Checking verified metrics & Business Memory…',
      error: 'Unable to get a response right now. Please try again later.',
      notice: 'Signed-in sessions query deterministic OPS math + Business Memory with uncertainty labels.',
      ctxPrefix: 'Context',
      openActions: '→ Open Action Center',
      openInsights: '→ Open Insights',
    },
    de: {
      open: 'OPS-Assistent',
      title: 'OPS Kontext-COO',
      sub: 'Versteht den aktiven Bildschirm & Ihre Daten.',
      intro: 'Hallo! Ich erkläre diesen Bereich anhand deterministischer Shop-Zahlen und des Business Memory. Wählen Sie einen Vorschlag oder schreiben Sie.',
      placeholder: 'Frage zu dieser Ansicht oder Ihrem Shop…',
      send: 'Senden',
      wait: 'Prüfe verifizierte Zahlen & Business Memory…',
      error: 'Derzeit ist keine Antwort möglich. Bitte versuchen Sie es später erneut.',
      notice: 'Angemeldete Sitzungen nutzen deterministische OPS-Logik & Business Memory.',
      ctxPrefix: 'Kontext',
      openActions: '→ Zum Aktionszentrum',
      openInsights: '→ Erkenntnisse öffnen',
    },
  };

  const lang = () => (localStorage.getItem('ops-language') || 'tr').toLowerCase();
  const w = () => words[lang()] || words.tr;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function apiBase() {
    try {
      const o = localStorage.getItem('ops_api_base');
      if (o) return String(o).replace(/\/+$/, '');
    } catch (_) {}
    return 'https://ops-intelligence-production.up.railway.app';
  }

  const general = () => Boolean(window.OPS_DOORS && window.OPS_DOORS.closed('ask'));
  function screenContext() {
    const exp2 = window.OPS_EXP2;
    if (!exp2 || !exp2.state) {
      return {
        isDashboard: false,
        screenLabel: document.title || 'OPS',
        dataMode: 'public',
        prompts: lang() === 'en'
          ? ['How does OPS calculate net profit?', 'Which marketplaces are supported?']
          : lang() === 'de'
            ? ['Wie berechnet OPS den Nettogewinn?', 'Welche Marktplätze werden unterstützt?']
            : ['OPS gerçek net kârı nasıl hesaplar?', 'Hangi pazaryerlerini destekliyor?'],
      };
    }
    const st = exp2.state;
    const b = st.bundle || {};
    const memCount = (b.memory || []).length;
    const dataLabel = b.is_demo
      ? (lang() === 'en' ? 'Demo Sample · 12-Mo Data' : lang() === 'de' ? 'Demo-Daten · 12 Monate' : 'Örnek Demo · 12 Aylık Veri')
      : b.connected
        ? (lang() === 'en' ? 'Live Store · Verified Sync' : lang() === 'de' ? 'Live-Shop · Verifiziert' : 'Canlı Mağaza · Doğrulanmış')
        : (lang() === 'en' ? 'Manual Data · Awaiting Store' : lang() === 'de' ? 'Manuell · Shop ausstehend' : 'Mağaza Bekleniyor · Manuel Kayıt');

    const mapPrompts = {
      overview: lang() === 'en'
        ? ['What should I prioritize today?', 'Why did my profit change?', 'Summarize Business Memory rules']
        : ['Bugün ilk neye odaklanmalıyım?', 'Kârım neden değişti?', 'İşletme Hafızasındaki kurallarımı özetle'],
      actions: lang() === 'en'
        ? ['Which action gives the fastest profit lift?', 'How does OPS verify completed actions?']
        : ['Hangi aksiyon en hızlı kâr artışı sağlar?', 'Tamamlanan aksiyonlar nasıl doğrulanır?'],
      'insights:tax': lang() === 'en'
        ? ['How much should I reserve for taxes?', 'Explain Tax Vault assumptions']
        : ['Vergi kasasına ne kadar ayırmalıyım?', 'Vergi varsayımlarını ve sınırları açıkla'],
      'insights:product': lang() === 'en'
        ? ['Which SKU needs COGS verification?', 'Show top margin products']
        : ['Hangi SKU’larda COGS eksik veya marj düşük?', 'En kârlı ürünlerimi özetle'],
      'insights:marketing': lang() === 'en'
        ? ['Is my ROAS above break-even?', 'Where should ad spend shift?']
        : ['Reklam ROAS’ım başabaşın üstünde mi?', 'Bütçeyi hangi kanala kaydırmalıyım?'],
    };
    const key = st.view === 'insights' ? `insights:${st.insightDomain}` : st.view;
    const screenMap = {
      overview: lang() === 'en' ? 'Overview' : lang() === 'de' ? 'Übersicht' : 'Genel Bakış',
      brief: lang() === 'en' ? 'Daily Brief' : lang() === 'de' ? 'Tagesbriefing' : 'Günlük Brifing',
      ask: lang() === 'en' ? 'Ask OPS' : lang() === 'de' ? 'OPS fragen' : 'OPS Asistan',
      actions: lang() === 'en' ? 'Action Center' : lang() === 'de' ? 'Aktionszentrum' : 'Aksiyon Merkezi',
      progress: lang() === 'en' ? 'My Progress' : lang() === 'de' ? 'Fortschritt' : 'Gelişimim',
      memory: lang() === 'en' ? 'Living Memory' : lang() === 'de' ? 'Wissensspeicher' : 'İşletme Hafızası',
      journal: lang() === 'en' ? 'Business Journal' : lang() === 'de' ? 'Business-Journal' : 'İşletme Günlüğü',
      community: 'OPS Circle',
      'insights:financial': lang() === 'en' ? 'Financial Intelligence' : 'Finansal Zekâ',
      'insights:product': lang() === 'en' ? 'Product Profitability' : 'Ürün Kârlılığı',
      'insights:inventory': lang() === 'en' ? 'Inventory Intelligence' : 'Stok Zekâsı',
      'insights:customer': lang() === 'en' ? 'Customer Retention' : 'Müşteri Sadakati',
      'insights:marketing': lang() === 'en' ? 'Marketing & ROAS' : 'Pazarlama & ROAS',
      'insights:market': lang() === 'en' ? 'Market Intelligence' : 'Pazar & Rekabet',
      'insights:forecasting': lang() === 'en' ? 'Demand Forecast' : 'Satış Tahmini',
      'insights:simulator': lang() === 'en' ? 'Profit Simulator' : 'Kâr Simülatörü',
      'insights:tax': lang() === 'en' ? 'Tax Vault' : 'Vergi & Kasa',
      'insights:reports': lang() === 'en' ? 'Reports' : 'Raporlar',
      'insights:stage3d': lang() === 'en' ? '3D Business Stage' : '3D İşletme Sahnesi',
    };
    const memLabel = lang() === 'en' ? `Memory: ${memCount}` : lang() === 'de' ? `Speicher: ${memCount}` : `Hafıza: ${memCount}`;
    return {
      isDashboard: true,
      view: st.view,
      insightDomain: st.insightDomain,
      screenLabel: screenMap[key] || (document.title || 'OPS'),
      dataMode: `${dataLabel} · ${memLabel}`,
      prompts: mapPrompts[key] || mapPrompts.overview,
    };
  }

  const root = document.createElement('div');
  root.innerHTML = `<style>.opsbot{position:fixed;right:22px;bottom:22px;z-index:1000;font:14px 'DM Sans',system-ui,sans-serif}.opsbot button{cursor:pointer;font:inherit}.opsbot-launch{background:#141310;color:#fff;border:1px solid #c9963a;border-radius:50px;padding:7px 16px 7px 7px;display:flex;align-items:center;gap:10px;box-shadow:0 8px 30px rgba(0,0,0,.22)}.opsbot-panel{display:none;position:absolute;bottom:60px;right:0;width:min(390px,calc(100vw - 24px));height:min(520px,calc(100vh - 100px));background:#fff;border:1px solid #e5e0d6;border-radius:16px;box-shadow:0 16px 55px rgba(0,0,0,.26);overflow:hidden;flex-direction:column}.opsbot-panel.open{display:flex}.opsbot-mark{display:block;flex:0 0 auto;background:#fff url(/ops-logo.png) center / 165% auto no-repeat;border-radius:9px;width:44px;height:28px;box-shadow:inset 0 0 0 1px #eadfc9}.opsbot-head{background:#141310;color:#FAF7F2;padding:14px 16px;display:flex;justify-content:space-between;align-items:start;gap:10px}.opsbot-head strong{font-size:15px}.opsbot-head small{display:block;color:#d2bf99;margin-top:3px;font-size:11.5px}.opsbot-ctx-bar{padding:7px 14px;background:rgba(201,150,58,.12);border-bottom:1px solid #e5e0d6;font-size:11px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;color:#716E66}.opsbot-close{border:0;background:transparent;color:#FAF7F2;font-size:22px;line-height:1}.opsbot-messages{padding:14px;overflow:auto;flex:1;background:#FAF7F2;display:flex;flex-direction:column;gap:8px}.opsbot-message{white-space:pre-wrap;padding:10px 12px;border-radius:12px;background:#fff;border:1px solid #e5e0d6;line-height:1.48;font-size:13px}.opsbot-message.user{background:#F5E9CF;border-color:#d8b774;align-self:flex-end;max-width:86%}.opsbot-quick-wrap{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px 4px;border-top:1px solid #eee7dc}.opsbot-quick-chip{border:1px solid #e5e0d6;background:#fff;color:#191815;border-radius:999px;padding:5px 10px;font-size:11.5px;text-align:left}.opsbot-quick-chip:hover{border-color:#c9963a}.opsbot-nav-cta{display:inline-flex;gap:6px;margin-top:8px;flex-wrap:wrap}.opsbot-nav-cta button{border:1px solid #c9963a;background:rgba(201,150,58,.14);color:#191815;border-radius:8px;padding:5px 9px;font-size:11.5px;font-weight:600}.opsbot-privacy{font-size:10.5px;color:#716E66;line-height:1.35;padding:6px 14px 0}.opsbot-form{display:flex;gap:8px;padding:10px 12px 12px}.opsbot-input{flex:1;min-width:0;padding:10px;border:1px solid #ddd4c5;border-radius:9px;font:inherit;font-size:13px}.opsbot-send{border:0;border-radius:9px;background:#c9963a;color:#141310;padding:10px 14px;font-weight:700}</style><div class="opsbot"><div class="opsbot-panel" role="dialog" aria-label="OPS Assistant"><div class="opsbot-head"><div style="display:flex;align-items:center;gap:10px"><span class="opsbot-mark" aria-hidden="true"></span><div><strong></strong><small></small></div></div><button class="opsbot-close" type="button" aria-label="Close">×</button></div><div class="opsbot-ctx-bar"></div><div class="opsbot-messages" aria-live="polite"></div><div class="opsbot-quick-wrap"></div><div class="opsbot-privacy"></div><form class="opsbot-form"><input class="opsbot-input" maxlength="1200" required><button class="opsbot-send" type="submit"></button></form></div><button class="opsbot-launch" type="button" id="ops-contextual-assistant-btn"><span class="opsbot-mark" aria-hidden="true"></span><span class="opsbot-launch-label"></span></button></div>`;
  document.body.append(root);

  const q = (s) => root.querySelector(s);
  const history = [];

  function syncContextBar() {
    const ctx = screenContext();
    const t = w();
    q('.opsbot-ctx-bar').innerHTML = `<span><b>${esc(t.ctxPrefix)}:</b> ${esc(ctx.screenLabel)}</span><span>${esc(ctx.dataMode)}</span>`;
    const wrap = q('.opsbot-quick-wrap');
    wrap.innerHTML = ctx.prompts.map((p) => `<button type="button" class="opsbot-quick-chip">${esc(p)}</button>`).join('');
    wrap.querySelectorAll('.opsbot-quick-chip').forEach((btn) => {
      btn.onclick = () => submitQuestion(btn.textContent);
    });
  }

  function labels() {
    const t = w();
    q('.opsbot-launch-label').textContent = t.open;
    q('.opsbot-head strong').textContent = t.title;
    q('.opsbot-head small').textContent = t.sub;
    q('.opsbot-input').placeholder = t.placeholder;
    q('.opsbot-send').textContent = t.send;
    q('.opsbot-privacy').textContent = t.notice;
    if (!history.length) q('.opsbot-messages').textContent = t.intro;
    syncContextBar();
  }

  labels();
  document.addEventListener('ops-language-change', labels);

  function addMessage(text, cls, navControls) {
    const d = document.createElement('div');
    d.className = 'opsbot-message ' + (cls || '');
    d.textContent = text;
    if (navControls && window.OPS_EXP2) {
      const bar = document.createElement('div');
      bar.className = 'opsbot-nav-cta';
      const t = w();
      bar.innerHTML = `<button type="button" data-cta="actions">${esc(t.openActions)}</button><button type="button" data-cta="insights">${esc(t.openInsights)}</button>`;
      bar.querySelector('[data-cta="actions"]').onclick = () => { window.OPS_EXP2.navigate('actions'); q('.opsbot-panel').classList.remove('open'); };
      bar.querySelector('[data-cta="insights"]').onclick = () => { window.OPS_EXP2.navigate('insights'); q('.opsbot-panel').classList.remove('open'); };
      d.appendChild(bar);
    }
    q('.opsbot-messages').append(d);
    q('.opsbot-messages').scrollTop = q('.opsbot-messages').scrollHeight;
    return d;
  }

  async function submitQuestion(msgText) {
    const msg = String(msgText || '').trim();
    if (!msg) return;
    const t = w();
    if (!history.length) q('.opsbot-messages').textContent = '';
    addMessage(msg, 'user', false);
    history.push({ role: 'user', content: msg });
    const placeholder = addMessage(t.wait, '', false);
    q('.opsbot-send').disabled = true;

    const tok = (() => {
      try { if (typeof window.opsAuthToken === 'function') return window.opsAuthToken(); return localStorage.getItem('ops_token') || sessionStorage.getItem('ops_account_session') || ''; } catch (_) { return ''; }
    })();
    const ctx = screenContext();

    try {
      let answer = '';
      if (tok && ctx.isDashboard && !general()) {
        const res = await fetch(`${apiBase()}/exp2/ask`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({
            question: `[Active Screen: ${ctx.screenLabel}] ${msg}`,
            lang: lang(),
          }),
        });
        const data = await res.json();
        if (res.ok && data && data.reply) {
          const rep = data.reply;
          const bullets = Array.isArray(rep.findings) && rep.findings.length ? ('\n\n• ' + rep.findings.slice(0, 3).join('\n• ')) : '';
          const unc = rep.uncertainty ? (`\n\n⚠ ${rep.uncertainty}`) : '';
          answer = (rep.summary || '') + bullets + unc;
        }
      }
      if (!answer) {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
          body: JSON.stringify({ messages: history.slice(-8), language: lang(), active_screen: ctx.screenLabel }),
        });
        const data = await res.json();
        if (res.status === 429 && data.detail) throw Object.assign(new Error(), { say: String(data.detail) });
        if (!res.ok || !data.answer) throw new Error();
        answer = data.answer;
      }
      placeholder.textContent = answer;
      if (ctx.isDashboard && window.OPS_EXP2) {
        const bar = document.createElement('div');
        bar.className = 'opsbot-nav-cta';
        bar.innerHTML = `<button type="button" data-cta="actions">${esc(t.openActions)}</button><button type="button" data-cta="insights">${esc(t.openInsights)}</button>`;
        bar.querySelector('[data-cta="actions"]').onclick = () => { window.OPS_EXP2.navigate('actions'); q('.opsbot-panel').classList.remove('open'); };
        bar.querySelector('[data-cta="insights"]').onclick = () => { window.OPS_EXP2.navigate('insights'); q('.opsbot-panel').classList.remove('open'); };
        placeholder.appendChild(bar);
      }
      history.push({ role: 'assistant', content: answer });
    } catch (err) {
      placeholder.textContent = (err && err.say) || t.error;
      history.pop();
    } finally {
      q('.opsbot-send').disabled = false;
    }
  }

  const applyKbOffset = () => {
    const p = q('.opsbot-panel');
    if (!p || !window.visualViewport) return;
    const vv = window.visualViewport;
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    if (kb > 80 && p.classList.contains('open')) {
      p.style.bottom = (kb + 8) + 'px';
      p.style.height = Math.max(240, vv.height - 28) + 'px';
    } else {
      p.style.bottom = '';
      p.style.height = '';
    }
  };
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', applyKbOffset);
    window.visualViewport.addEventListener('scroll', applyKbOffset);
  }
  q('.opsbot-launch').onclick = () => {
    syncContextBar();
    q('.opsbot-panel').classList.toggle('open');
    applyKbOffset();
    if (q('.opsbot-panel').classList.contains('open')) q('.opsbot-input').focus();
  };
  // Asked from a screen whose own answers the package does not include: the assistant explains OPS and business in general.
  window.opsAssistant = (text) => { q('.opsbot-panel').classList.add('open'); syncContextBar(); applyKbOffset(); if (String(text || '').trim()) submitQuestion(text); else q('.opsbot-input').focus(); };
  q('.opsbot-close').onclick = () => { q('.opsbot-panel').classList.remove('open'); applyKbOffset(); };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { q('.opsbot-panel').classList.remove('open'); applyKbOffset(); }
  });
  q('.opsbot-form').onsubmit = (e) => {
    e.preventDefault();
    const input = q('.opsbot-input');
    const msg = input.value.trim();
    input.value = '';
    submitQuestion(msg);
  };
})();
