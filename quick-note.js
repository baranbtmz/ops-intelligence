(() => {
  const L = {
    tr: {
      btn: 'Hızlı Not',
      title: 'OPS Quick Note',
      sub: 'Anında not al, tarih seç ve kaydet.',
      hcOn: 'Hızlı Köşe: Açık',
      hcOff: 'Hızlı Köşe: Kapalı',
      titlePh: 'Başlık (isteğe bağlı)',
      bodyPh: 'Notunu, kararını veya hatırlatmayı yaz… (taslak hesabına göre korunur)',
      moreBtn: 'Seçenekler',
      dateLbl: 'Tarih',
      timeLbl: 'Saat',
      catLbl: 'Kategori',
      recLbl: 'Tekrar',
      linkLbl: 'Bağlı Alan (İsteğe bağlı)',
      aiOptIn: 'OPS Asistanı bu notu bağlam olarak kullanabilsin (varsayılan kapalı)',
      pinLbl: 'Sabitle',
      save: 'Kaydet',
      saving: 'Kaydediliyor…',
      saved: 'Hesabına kaydedildi.',
      openJournal: 'Günlük →',
      searchPh: 'Notlarda ara…',
      empty: 'Henüz kayıtlı not yok.',
      draftTag: 'Taslak korundu',
      cats: {
        general: 'Genel Not',
        decision: 'İşletme Kararı',
        finance: 'Finans & Nakit',
        product: 'Ürün & Maliyet',
        marketing: 'Kampanya & ROAS',
        inventory: 'Stok & Tedarik',
        tax: 'Vergi & Kasa',
        reminder: 'Hatırlatıcı',
      },
      recs: { none: 'Tek Seferlik', daily: 'Her Gün', weekly: 'Her Hafta', monthly: 'Her Ay' },
    },
    en: {
      btn: 'Quick Note',
      title: 'OPS Quick Note',
      sub: 'Jot a quick note, pick a date & save in seconds.',
      hcOn: 'Hot Corner: On',
      hcOff: 'Hot Corner: Off',
      titlePh: 'Title (optional)',
      bodyPh: 'Write a quick note, decision or reminder… (auto-saved)',
      moreBtn: 'Options',
      dateLbl: 'Date',
      timeLbl: 'Time',
      catLbl: 'Category',
      recLbl: 'Repeat',
      linkLbl: 'Linked Area (Optional)',
      aiOptIn: 'Allow OPS Assistant to use this note (off by default)',
      pinLbl: 'Pin',
      save: 'Save',
      saving: 'Saving…',
      saved: 'Saved to your account.',
      openJournal: 'Journal →',
      searchPh: 'Search notes…',
      empty: 'No notes yet.',
      draftTag: 'Draft saved',
      cats: {
        general: 'General Note',
        decision: 'Business Decision',
        finance: 'Finance & Cash',
        product: 'Product & COGS',
        marketing: 'Campaign & ROAS',
        inventory: 'Stock & Supply',
        tax: 'Tax Vault',
        reminder: 'Reminder',
      },
      recs: { none: 'One-off', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' },
    },
    de: {
      btn: 'Quick Note',
      title: 'OPS Quick Note',
      sub: 'Schnell notieren, Datum wählen & speichern.',
      hcOn: 'Aktive Ecke: Ein',
      hcOff: 'Aktive Ecke: Aus',
      titlePh: 'Titel (optional)',
      bodyPh: 'Kurze Notiz, Entscheidung oder Erinnerung…',
      moreBtn: 'Optionen',
      dateLbl: 'Datum',
      timeLbl: 'Uhrzeit',
      catLbl: 'Kategorie',
      recLbl: 'Wiederholung',
      linkLbl: 'Verknüpfung (Optional)',
      aiOptIn: 'OPS-Assistent darf diese Notiz nutzen (Standard aus)',
      pinLbl: 'Anheften',
      save: 'Speichern',
      saving: 'Speichern…',
      saved: 'Im Konto gespeichert.',
      openJournal: 'Journal →',
      searchPh: 'Notizen durchsuchen…',
      empty: 'Noch keine Notizen.',
      draftTag: 'Entwurf gesichert',
      cats: {
        general: 'Allgemein',
        decision: 'Entscheidung',
        finance: 'Finanzen',
        product: 'Produkt & COGS',
        marketing: 'Kampagne & ROAS',
        inventory: 'Bestand',
        tax: 'Steuertresor',
        reminder: 'Erinnerung',
      },
      recs: { none: 'Einmalig', daily: 'Täglich', weekly: 'Wöchentlich', monthly: 'Monatlich' },
    },
  };

  function getLang() {
    try { return String((window.opsLanguage && window.opsLanguage()) || localStorage.getItem('ops-language') || 'tr').toLowerCase(); } catch (_) { return 'tr'; }
  }
  function t() { return L[getLang()] || L.tr; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function apiBase() {
    try { return String(localStorage.getItem('ops_api_base') || 'https://ops-intelligence-production.up.railway.app').replace(/\/+$/, ''); } catch (_) { return 'https://ops-intelligence-production.up.railway.app'; }
  }
  function tok() {
    try { if (typeof window.opsAuthToken === 'function') return window.opsAuthToken(); return localStorage.getItem('ops_token') || sessionStorage.getItem('ops_account_session') || ''; } catch (_) { return ''; }
  }
  function currentEmailScope() {
    try {
      const tk = tok();
      if (!tk) return 'anon';
      const part = tk.split('.')[1];
      if (!part) return 'anon';
      const payload = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
      return String(payload.sub || 'anon').toLowerCase().trim();
    } catch (_) { return 'anon'; }
  }
  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function tzName() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul'; } catch (_) { return 'Europe/Istanbul'; }
  }
  function draftKey() {
    return 'ops_qn_draft_v2:' + currentEmailScope();
  }
  function hotCornerEnabled() {
    try { return localStorage.getItem('ops_qn_hotcorner') !== 'off'; } catch (_) { return true; }
  }
  function setHotCornerEnabled(v) {
    try { localStorage.setItem('ops_qn_hotcorner', v ? 'on' : 'off'); } catch (_) {}
  }

  let isOpen = false;
  let showOptions = false;
  let notesCache = [];
  let searchQ = '';
  let editId = '';
  let hoverTimer = null;

  function loadDraft() {
    try {
      const raw = JSON.parse(localStorage.getItem(draftKey()) || '{}');
      return typeof raw === 'object' && raw ? raw : {};
    } catch (_) { return {}; }
  }
  function saveDraft(patch) {
    try {
      const next = { ...loadDraft(), ...patch, updated_at: Date.now() };
      localStorage.setItem(draftKey(), JSON.stringify(next));
    } catch (_) {}
  }
  function clearDraft() {
    try { localStorage.removeItem(draftKey()); } catch (_) {}
  }

  function applyMobileViewportOffset() {
    const panel = document.getElementById('ops-qn-panel');
    if (!panel || !window.visualViewport) return;
    const vv = window.visualViewport;
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    if (kb > 80 && isOpen) {
      panel.style.bottom = (kb + 10) + 'px';
      panel.style.maxHeight = Math.max(220, vv.height - 28) + 'px';
    } else {
      panel.style.bottom = '';
      panel.style.maxHeight = '';
    }
  }

  function injectCss() {
    if (document.getElementById('ops-qn-css')) return;
    const s = document.createElement('style');
    s.id = 'ops-qn-css';
    s.textContent = `
      .ops-qn-hotcorner{position:fixed;right:0;bottom:0;width:32px;height:32px;z-index:94;cursor:pointer;background:radial-gradient(circle at 100% 100%,rgba(201,150,58,.28),transparent 72%);border-top-left-radius:18px;transition:opacity .2s}
      .ops-qn-hotcorner.disabled{display:none!important}
      .ops-qn-launch{position:fixed;right:20px;bottom:74px;z-index:96;display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:7px 15px;border-radius:999px;border:1px solid rgba(201,150,58,.45);background:var(--ops-surface,#fff);color:var(--ops-ink,#191815);font:600 12.5px 'DM Sans',sans-serif;box-shadow:0 8px 22px rgba(20,19,16,.10);cursor:pointer;transition:transform .2s cubic-bezier(.22,1,.36,1),box-shadow .2s ease}
      .ops-qn-launch:hover{transform:translateY(-2px);border-color:var(--ops-gold,#C9963A);box-shadow:0 12px 28px rgba(201,150,58,.18)}
      .ops-qn-panel{position:fixed;right:20px;bottom:124px;width:min(380px,calc(100vw - 24px));max-height:min(76dvh,560px);overflow-y:auto;z-index:1010;background:var(--ops-surface,#fff);color:var(--ops-ink,#191815);border:1px solid var(--ops-border,#E5E0D6);border-radius:22px;box-shadow:0 22px 56px rgba(20,19,16,.22);padding:16px 18px;display:none;gap:10px}
      .ops-qn-panel.open{display:grid;animation:opsQnSlide .2s cubic-bezier(.22,1,.36,1)}
      @keyframes opsQnSlide{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
      .ops-qn-row{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
      .ops-qn-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      .ops-qn-inp,.ops-qn-sel,.ops-qn-ta{width:100%;padding:9px 12px;border:1px solid var(--ops-border,#E5E0D6);border-radius:12px;background:var(--ops-bg,#FAF7F2);color:var(--ops-ink,#191815);font:inherit;font-size:13px;box-sizing:border-box}
      .ops-qn-pillbtn{padding:6px 12px;border-radius:999px;border:1px solid var(--ops-border,#E5E0D6);background:var(--ops-surface-muted,#F5F1E8);color:var(--ops-ink,#191815);font-size:12px;font-weight:600;cursor:pointer;min-height:34px}
      .ops-qn-pillbtn.gold{background:var(--ops-gold,#C9963A);border-color:var(--ops-gold,#C9963A);color:#141310}
      .ops-qn-item{padding:8px 10px;border:1px solid var(--ops-border,#E5E0D6);border-radius:12px;background:var(--ops-bg,#FAF7F2);display:grid;gap:3px}
      html.ops-auth-locked .ops-qn-hotcorner,html.ops-auth-locked .ops-qn-launch,html.ops-auth-locked .ops-qn-panel{display:none!important}
      @media(max-width:600px){
        .ops-qn-launch{right:12px;bottom:calc(64px + env(safe-area-inset-bottom,0px));min-height:42px;padding:7px 12px;font-size:12px}
        .ops-qn-panel{right:12px;left:12px;width:auto;bottom:calc(114px + env(safe-area-inset-bottom,0px));max-height:66dvh}
        .ops-qn-grid2{grid-template-columns:1fr}
      }
      @media(prefers-reduced-motion:reduce){.ops-qn-panel.open{animation:none!important}.ops-qn-launch{transition:none!important}}
    `;
    document.head.appendChild(s);
  }

  function ensureShell() {
    if (document.getElementById('ops-qn-launch')) return;
    const hc = document.createElement('div');
    hc.id = 'ops-qn-hotcorner';
    hc.className = 'ops-qn-hotcorner' + (hotCornerEnabled() ? '' : ' disabled');
    hc.title = 'OPS Quick Note';
    hc.onmouseenter = () => {
      if (!hotCornerEnabled() || isOpen) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => openPanel(), 220);
    };
    hc.onmouseleave = () => clearTimeout(hoverTimer);
    hc.onclick = () => togglePanel();

    const btn = document.createElement('button');
    btn.id = 'ops-qn-launch';
    btn.type = 'button';
    btn.className = 'ops-qn-launch';
    btn.setAttribute('aria-label', 'OPS Quick Note');

    const panel = document.createElement('section');
    panel.id = 'ops-qn-panel';
    panel.className = 'ops-qn-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'OPS Quick Note');

    document.body.append(hc, btn, panel);

    document.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('.opsbot-launch')) {
        closePanel();
      }
    });
    btn.onclick = () => togglePanel();
    document.addEventListener('keydown', (e) => {
      if (e.altKey && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        togglePanel();
      } else if (e.key === 'Escape' && isOpen) {
        closePanel();
      }
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', applyMobileViewportOffset);
      window.visualViewport.addEventListener('scroll', applyMobileViewportOffset);
    }
  }

  // Coming back to the page only matters while the list is open; opening it always reads again.
  let notesAskedAt = 0;
  function refreshOpenNotes() {
    if (isOpen && !document.hidden && Date.now() - notesAskedAt > 15000) fetchNotes();
  }

  async function fetchNotes() {
    notesAskedAt = Date.now();
    const token = tok();
    if (!token) { notesCache = []; return; }
    try {
      const r = await (window.opsFetch || fetch)(`${apiBase()}/v2/coo/journal`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      if (window.opsSameAccount && !window.opsSameAccount(token, tok())) return;
      if (d && Array.isArray(d.notes)) {
        notesCache = d.notes;
        if (isOpen) {
          const panel = document.getElementById('ops-qn-panel');
          const focused = document.activeElement && panel && panel.contains(document.activeElement);
          if (!focused) renderPanel();
          else updateRecentList();
        }
      }
    } catch (_) {}
  }

  function openPanel(opts) {
    if (opts && opts.editNote) {
      editId = opts.editNote.id || '';
      showOptions = true;
      saveDraft({
        title: opts.editNote.title || '',
        body: opts.editNote.body || '',
        target_date: opts.editNote.target_date || todayStr(),
        target_time: opts.editNote.target_time || '',
        category: opts.editNote.category || 'general',
        recurrence: opts.editNote.recurrence || 'none',
        pinned: Boolean(opts.editNote.pinned),
        allow_ai_context: Boolean(opts.editNote.allow_ai_context),
        linked_entity_label: opts.editNote.linked_entity_label || '',
      });
    } else if (opts && opts.targetDate) {
      editId = '';
      saveDraft({ target_date: opts.targetDate });
    } else {
      showOptions = false;
    }
    isOpen = true;
    const botPanel = document.querySelector('.opsbot-panel');
    if (botPanel) botPanel.classList.remove('open');
    renderPanel();
    applyMobileViewportOffset();
    fetchNotes();
    setTimeout(() => document.getElementById('ops-qn-body')?.focus(), 40);
  }

  function closePanel() {
    isOpen = false;
    const p = document.getElementById('ops-qn-panel');
    if (p) { p.classList.remove('open'); p.style.bottom = ''; p.style.maxHeight = ''; }
  }

  function togglePanel() {
    if (isOpen) closePanel();
    else openPanel();
  }

  function renderButtonLabel() {
    const btn = document.getElementById('ops-qn-launch');
    if (btn) btn.innerHTML = `${window.OPS_DESIGN ? window.OPS_DESIGN.icon('note') : ''}<span>${esc(t().btn)}</span>`;
    const hc = document.getElementById('ops-qn-hotcorner');
    if (hc) hc.classList.toggle('disabled', !hotCornerEnabled());
  }

  function updateRecentList() {
    const listEl = document.getElementById('ops-qn-recent-list');
    if (!listEl) return;
    const w = t();
    const filtered = notesCache.filter((n) => {
      if (!searchQ) return true;
      const s = searchQ.toLowerCase();
      return String(n.title || '').toLowerCase().includes(s) || String(n.body || '').toLowerCase().includes(s) || String(n.linked_entity_label || '').toLowerCase().includes(s);
    }).slice(0, 4);
    listEl.innerHTML = filtered.length ? filtered.map((n) => `
      <div class="ops-qn-item">
        <div class="ops-qn-row">
          <strong style="font-size:12px">${n.pinned ? '📌 ' : ''}${esc(n.title || (n.body || '').slice(0, 42))}</strong>
          <div style="display:flex;gap:4px">
            <button type="button" class="ops-qn-pillbtn" data-qn-edit="${esc(n.id)}" style="padding:2px 8px;font-size:11px;min-height:26px">✎</button>
            <button type="button" class="ops-qn-pillbtn" data-qn-del="${esc(n.id)}" style="padding:2px 8px;font-size:11px;min-height:26px">×</button>
          </div>
        </div>
        <div style="font-size:11px;color:var(--ops-muted,#716E66)">${esc(n.target_date)} ${esc(n.target_time || '')} · ${esc(w.cats[n.category] || n.category)}</div>
      </div>
    `).join('') : `<div style="font-size:11.5px;color:var(--ops-muted,#716E66)">${esc(w.empty)}</div>`;
    listEl.querySelectorAll('[data-qn-edit]').forEach((b) => {
      b.onclick = () => {
        const n = notesCache.find((x) => x.id === b.dataset.qnEdit);
        if (n) openPanel({ editNote: n });
      };
    });
    listEl.querySelectorAll('[data-qn-del]').forEach((b) => {
      b.onclick = async () => {
        const r = await fetch(`${apiBase()}/v2/coo/journal/${encodeURIComponent(b.dataset.qnDel)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tok()}` },
        });
        if (r.ok) {
          await fetchNotes();
          updateRecentList();
          document.dispatchEvent(new CustomEvent('ops-journal-changed'));
        }
      };
    });
  }

  function renderPanel(statusMsg) {
    renderButtonLabel();
    const panel = document.getElementById('ops-qn-panel');
    if (!panel) return;
    panel.classList.toggle('open', isOpen);
    if (!isOpen) return;

    const w = t();
    const draft = loadDraft();
    const td = draft.target_date || todayStr();
    const cat = draft.category || 'general';
    const rec = draft.recurrence || 'none';

    panel.innerHTML = `
      <div class="ops-qn-row">
        <div>
          <div style="font-size:10.5px;font-weight:700;letter-spacing:.1em;color:var(--ops-gold,#C9963A)">OPS QUICK NOTE</div>
          <div style="font-size:11.5px;color:var(--ops-muted,#716E66)">${esc(w.sub)}</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center">
          <button type="button" class="ops-qn-pillbtn" id="ops-qn-journal-btn">${esc(w.openJournal)}</button>
          <button type="button" class="ops-qn-pillbtn" id="ops-qn-close" aria-label="Close">×</button>
        </div>
      </div>

      <textarea id="ops-qn-body" class="ops-qn-ta" rows="3" placeholder="${esc(w.bodyPh)}">${esc(draft.body || '')}</textarea>

      <div class="ops-qn-row">
        <div style="display:flex;gap:6px;align-items:center;flex:1;min-width:140px">
          <input id="ops-qn-date" type="date" class="ops-qn-inp" style="padding:7px 10px" value="${esc(td)}" aria-label="${esc(w.dateLbl)}">
          <button type="button" class="ops-qn-pillbtn" id="ops-qn-more-btn">⚙ ${esc(w.moreBtn)}</button>
        </div>
        <button type="button" class="ops-qn-pillbtn gold" id="ops-qn-save">${esc(w.save)}</button>
      </div>

      <div id="ops-qn-more" style="display:${showOptions ? 'grid' : 'none'};gap:8px;padding-top:8px;border-top:1px solid var(--ops-border,#E5E0D6)">
        <input id="ops-qn-title" class="ops-qn-inp" placeholder="${esc(w.titlePh)}" value="${esc(draft.title || '')}" maxlength="160">
        <div class="ops-qn-grid2">
          <select id="ops-qn-cat" class="ops-qn-sel">${Object.entries(w.cats).map(([k, v]) => `<option value="${k}"${cat === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
          <select id="ops-qn-rec" class="ops-qn-sel">${Object.entries(w.recs).map(([k, v]) => `<option value="${k}"${rec === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
        </div>
        <div class="ops-qn-grid2">
          <input id="ops-qn-time" type="time" class="ops-qn-inp" value="${esc(draft.target_time || '')}" aria-label="${esc(w.timeLbl)}">
          <input id="ops-qn-link" class="ops-qn-inp" placeholder="${esc(w.linkLbl)}" value="${esc(draft.linked_entity_label || '')}" maxlength="120">
        </div>
        <div style="display:grid;gap:5px;font-size:11.5px">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
            <input id="ops-qn-pin" type="checkbox"${draft.pinned ? ' checked' : ''}> <span>📌 ${esc(w.pinLbl)}</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
            <input id="ops-qn-ai" type="checkbox"${draft.allow_ai_context ? ' checked' : ''}> <span>🔒 ${esc(w.aiOptIn)}</span>
          </label>
        </div>
        <div class="ops-qn-row">
          <button type="button" class="ops-qn-pillbtn" id="ops-qn-hc-btn">${esc(hotCornerEnabled() ? w.hcOn : w.hcOff)}</button>
          <span style="font-size:11px;color:var(--ops-muted,#716E66)">${(draft.title || draft.body) ? esc(w.draftTag) : ''}</span>
        </div>
      </div>

      ${statusMsg ? `<div style="font-size:12px;color:var(--ops-positive,#287A46);font-weight:600">${esc(statusMsg)}</div>` : ''}

      <details style="border-top:1px solid var(--ops-border,#E5E0D6);padding-top:8px">
        <summary style="font-size:11.5px;font-weight:600;color:var(--ops-muted,#716E66);cursor:pointer">${esc(w.searchPh)} (${notesCache.length})</summary>
        <div style="display:grid;gap:6px;margin-top:8px">
          <input id="ops-qn-search" class="ops-qn-inp" placeholder="${esc(w.searchPh)}" value="${esc(searchQ)}">
          <div id="ops-qn-recent-list" style="display:grid;gap:6px"></div>
        </div>
      </details>
    `;
    updateRecentList();

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.oninput = fn; };
    bind('ops-qn-title', (e) => saveDraft({ title: e.target.value }));
    bind('ops-qn-body', (e) => saveDraft({ body: e.target.value }));
    bind('ops-qn-date', (e) => saveDraft({ target_date: e.target.value }));
    bind('ops-qn-time', (e) => saveDraft({ target_time: e.target.value }));
    bind('ops-qn-cat', (e) => saveDraft({ category: e.target.value }));
    bind('ops-qn-rec', (e) => saveDraft({ recurrence: e.target.value }));
    bind('ops-qn-link', (e) => saveDraft({ linked_entity_label: e.target.value }));
    const pinEl = document.getElementById('ops-qn-pin');
    if (pinEl) pinEl.onchange = () => saveDraft({ pinned: pinEl.checked });
    const aiEl = document.getElementById('ops-qn-ai');
    if (aiEl) aiEl.onchange = () => saveDraft({ allow_ai_context: aiEl.checked });

    document.getElementById('ops-qn-more-btn').onclick = () => {
      showOptions = !showOptions;
      const box = document.getElementById('ops-qn-more');
      if (box) box.style.display = showOptions ? 'grid' : 'none';
    };
    document.getElementById('ops-qn-close').onclick = closePanel;
    document.getElementById('ops-qn-hc-btn').onclick = () => {
      setHotCornerEnabled(!hotCornerEnabled());
      renderPanel();
      document.dispatchEvent(new CustomEvent('ops-journal-changed'));
    };
    document.getElementById('ops-qn-journal-btn').onclick = () => {
      closePanel();
      if (window.OPS_EXP2?.navigate) window.OPS_EXP2.navigate('journal');
    };
    document.getElementById('ops-qn-search').oninput = (e) => {
      searchQ = e.target.value;
      updateRecentList();
    };
    document.getElementById('ops-qn-save').onclick = async () => {
      const title = (document.getElementById('ops-qn-title')?.value || '').trim();
      const body = (document.getElementById('ops-qn-body')?.value || '').trim();
      if (!title && !body) return;
      const btn = document.getElementById('ops-qn-save');
      btn.disabled = true;
      btn.textContent = w.saving;
      try {
        const payload = {
          id: editId || undefined,
          title: title || body.slice(0, 80),
          body,
          target_date: document.getElementById('ops-qn-date').value || todayStr(),
          target_time: document.getElementById('ops-qn-time')?.value || '',
          timezone_name: tzName(),
          category: document.getElementById('ops-qn-cat')?.value || 'general',
          recurrence: document.getElementById('ops-qn-rec')?.value || 'none',
          pinned: Boolean(document.getElementById('ops-qn-pin')?.checked),
          allow_ai_context: Boolean(document.getElementById('ops-qn-ai')?.checked),
          linked_entity_label: (document.getElementById('ops-qn-link')?.value || '').trim(),
          client_request_id: editId ? '' : ('qn-' + Date.now() + '-' + Math.random().toString(16).slice(2, 7)),
        };
        const r = await fetch(`${apiBase()}/v2/coo/journal`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok()}` },
          body: JSON.stringify(payload),
        });
        if (!r.ok) throw new Error();
        const savedJson = await r.json().catch(() => ({}));
        editId = '';
        showOptions = false;
        clearDraft();
        await fetchNotes();
        renderPanel(w.saved);
        document.dispatchEvent(new CustomEvent('ops-journal-changed', { detail: { note: savedJson.note } }));
      } catch (_) {
        btn.disabled = false;
        btn.textContent = w.save;
      }
    };
  }

  function boot() {
    injectCss();
    ensureShell();
    renderButtonLabel();
  }

  window.OPS_QUICK_NOTE = {
    open: openPanel,
    close: closePanel,
    toggle: togglePanel,
    isHotCornerEnabled: hotCornerEnabled,
    setHotCornerEnabled: (v) => { setHotCornerEnabled(v); renderButtonLabel(); },
    refresh: fetchNotes,
  };

  document.addEventListener('ops-language-change', () => { renderButtonLabel(); if (isOpen) renderPanel(); });
  document.addEventListener('ops-auth-changed', () => { notesCache = []; if (isOpen) { renderPanel(); fetchNotes(); } });
  window.addEventListener('focus', refreshOpenNotes);
  document.addEventListener('visibilitychange', refreshOpenNotes);
  window.addEventListener('online', refreshOpenNotes);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
