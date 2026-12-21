/* OPS Intelligence — Phase B COO Experience & OPS Momentum (Understand. Act. Grow.) */
(() => {
  const API = 'https://ops-intelligence-production.up.railway.app';

  function getLang() {
    const l = (localStorage.getItem('ops-language') || 'tr').toLowerCase();
    return ['tr', 'en', 'de'].includes(l) ? l : 'tr';
  }

  function tr3(tr, en, de) {
    const l = getLang();
    return l === 'en' ? en : (l === 'de' ? (de || en) : tr);
  }

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function getToken() {
    return (typeof window.opsAuthToken === 'function' ? window.opsAuthToken() : '')
      || localStorage.getItem('ops_token')
      || sessionStorage.getItem('ops_account_session')
      || '';
  }

  async function cooFetch(path, opts = {}) {
    const tok = getToken();
    if (!tok) {
      const err = new Error(tr3('Canlı COO verileri için oturum açın.', 'Sign in to access live COO workspace.', 'Bitte anmelden für den Live-COO-Bereich.'));
      err.status = 401;
      throw err;
    }
    const headers = { ...(opts.headers || {}), Authorization: `Bearer ${tok}` };
    if (opts.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    const r = await fetch(API + path, { ...opts, headers });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(data.detail || tr3('İstek tamamlanamadı.', 'Request failed.', 'Anfrage fehlgeschlagen.'));
      e.status = r.status;
      throw e;
    }
    return data;
  }

  function injectStyles() {
    if (document.getElementById('ops-coo-v11-css')) return;
    const style = document.createElement('style');
    style.id = 'ops-coo-v11-css';
    style.textContent = `
      .coo-philosophy-bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;background:#171611;color:#f5f1e8;padding:16px 20px;border-radius:14px;margin-bottom:18px;border:1px solid rgba(201,150,58,.3)}
      .coo-philosophy-bar strong{font-size:15px;letter-spacing:.02em;color:#f3cb6c}
      .coo-philosophy-sub{font-size:12.5px;color:#cfc7b7}
      .coo-grid-2{display:grid;grid-template-columns:1.35fr 1fr;gap:16px;margin-bottom:18px}
      @media(max-width:960px){.coo-grid-2{grid-template-columns:1fr}}
      .coo-card{background:var(--ops-surface,#fff);border:1px solid var(--ops-border,#e6dfd2);border-radius:var(--ops-radius-md,14px);padding:20px;color:var(--ops-text,#24211b);box-shadow:var(--ops-shadow,none)}
      .coo-card h3{margin:0 0 6px;font-size:16px;color:var(--ops-text,#171611);display:flex;align-items:center;justify-content:space-between;gap:8px}
      .coo-muted{color:var(--ops-text-muted,#6f675a);font-size:13px;line-height:1.55}
      .coo-pill{display:inline-block;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--ops-accent-soft,#f5eedf);color:var(--ops-accent-ink,#8c5f17)}
      .coo-pill.ok{background:var(--ops-success-bg,#e7f6ec);color:var(--ops-success-text,#166534)}
      .coo-pill.warn{background:var(--ops-warn-bg,#fef2f2);color:var(--ops-warn-text,#991b1b)}
      .coo-progress-track{height:7px;background:var(--ops-border,#eee7da);border-radius:999px;overflow:hidden;margin:10px 0}
      .coo-progress-fill{height:100%;background:var(--ops-accent,#171611);border-radius:999px;transition:width .25s ease}
      .coo-row-list{display:flex;flex-direction:column;gap:8px;margin-top:12px}
      .coo-item{padding:11px 13px;border:1px solid var(--ops-border,#ece5d8);border-radius:10px;background:var(--ops-surface-muted,#fcfbf8);color:var(--ops-text,#24211b)}
      .coo-btn{background:var(--ops-surface-ink,#171611);color:var(--ops-ink-text,#fff);border:0;border-radius:8px;padding:8px 13px;font-size:12.5px;font-weight:600;cursor:pointer}
      .coo-btn.gold{background:var(--ops-accent,#c9963a);color:#171611}
      .coo-btn.ghost{background:var(--ops-surface,#fff);color:var(--ops-text,#24211b);border:1px solid var(--ops-border-strong,#dbd2c2)}
      .coo-btn:disabled{opacity:.55;cursor:not-allowed}
      .coo-input,.coo-select{border:1px solid var(--ops-border-strong,#dcd3c4);border-radius:8px;padding:8px 10px;font-size:13px;background:var(--ops-surface,#fff);color:var(--ops-text,#171611);width:100%;box-sizing:border-box}
      .coo-secondary-toggle{width:100%;text-align:left;background:transparent;border:0;border-top:1px solid rgba(255,255,255,.1);color:#a69a85;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:12px 12px 6px;margin-top:10px;cursor:pointer;display:flex;justify-content:space-between;align-items:center}
      .coo-secondary-hidden{display:none!important}
      .coo-nav-badge{margin-left:auto;font-size:10.5px;padding:2px 6px;border-radius:999px;background:rgba(201,150,58,.2);color:#f3cb6c}
    `;
    document.head.appendChild(style);
  }

  let cooState = {
    home: null,
    actions: [],
    memory: [],
    timeline: [],
    reviewPeriod: 'weekly_momentum',
    review: null,
    secondaryExpanded: false,
  };

  function setupNavigationHierarchy() {
    const nav = document.querySelector('aside .nav') || document.querySelector('.nav');
    const content = document.querySelector('main .content') || document.querySelector('.content') || document.querySelector('main');
    if (!nav || !content) return;

    const primaryOrder = [
      { id: 'overview', label: tr3('Ana Sayfa (Home)', 'Home', 'Startseite') },
      { id: 'ask-ops', label: tr3("OPS'e Sor (Ask OPS)", 'Ask OPS', 'OPS fragen') },
      { id: 'action-center', label: tr3('Aksiyon Merkezi', 'Action Center', 'Aktionszentrum') },
      { id: 'insights', label: tr3('İçgörüler & İncelemeler', 'Insights & Reviews', 'Einblicke & Berichte') },
      { id: 'business-memory', label: tr3('İş Hafızası', 'Business Memory', 'Geschäftsgedächtnis') },
      { id: 'momentum-timeline', label: tr3('OPS Momentum & Zaman Tüneli', 'OPS Momentum & Timeline', 'OPS Momentum & Verlauf') },
      { id: 'connections', label: tr3('Ayarlar & Bağlantılar', 'Settings & Connections', 'Einstellungen & Verbindungen') },
    ];

    const ensureSection = (id) => {
      if (!document.getElementById(id)) {
        const sec = document.createElement('section');
        sec.id = id;
        sec.className = 'section';
        content.appendChild(sec);
      }
    };

    primaryOrder.forEach((p) => {
      ensureSection(p.id);
      let btn = nav.querySelector(`[data-page="${p.id}"]`);
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.page = p.id;
        btn.innerHTML = `<i>•</i><span>${esc(p.label)}</span>`;
        nav.appendChild(btn);
      } else {
        const sp = btn.querySelector('span');
        if (sp) sp.textContent = p.label;
      }
      btn.classList.remove('coo-secondary-hidden');
      btn.onclick = () => {
        if (typeof window.go === 'function') window.go(p.id);
        if (p.id === 'overview') refreshCOOHome();
        if (p.id === 'action-center') renderActionCenterSection();
        if (p.id === 'business-memory') renderBusinessMemorySection();
        if (p.id === 'momentum-timeline') renderMomentumTimelineSection();
        if (p.id === 'ask-ops') renderAskOPSSection();
        if (p.id === 'insights') renderInsightsIESection();
        if (p.id === 'connections') renderCOOPreferencesCard();
      };
    });

    // Reorder primary buttons cleanly at top of nav
    const secondaryIds = new Set(['sku-profit', 'finance', 'customers', 'ads', 'tax', 'reports', 'plans', 'personalize', 'benchmark', 'cobuild']);
    let toggleBtn = nav.querySelector('#coo-secondary-toggle');
    if (!toggleBtn) {
      toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.id = 'coo-secondary-toggle';
      toggleBtn.className = 'coo-secondary-toggle';
      nav.appendChild(toggleBtn);
    }
    toggleBtn.innerHTML = `<span>${esc(tr3('Detaylı Analizler', 'Detailed Analytics', 'Detailanalysen'))}</span><span>${cooState.secondaryExpanded ? '−' : '+'}</span>`;
    toggleBtn.onclick = () => {
      cooState.secondaryExpanded = !cooState.secondaryExpanded;
      setupNavigationHierarchy();
    };

    // Place primary items before toggle, secondary items after toggle
    primaryOrder.forEach((p) => {
      const b = nav.querySelector(`[data-page="${p.id}"]`);
      if (b) nav.insertBefore(b, toggleBtn);
    });
    Array.from(nav.querySelectorAll('button[data-page]')).forEach((b) => {
      const pid = b.dataset.page;
      if (secondaryIds.has(pid)) {
        nav.appendChild(b);
        b.classList.toggle('coo-secondary-hidden', !cooState.secondaryExpanded);
      }
    });
  }

  function ensureHomeMount() {
    const ov = document.getElementById('overview');
    if (!ov) return null;
    let mount = document.getElementById('coo-home-cockpit');
    if (!mount) {
      mount = document.createElement('div');
      mount.id = 'coo-home-cockpit';
      const heading = ov.querySelector('.heading');
      if (heading && heading.nextSibling) ov.insertBefore(mount, heading.nextSibling);
      else ov.prepend(mount);
    }
    return mount;
  }

  function renderHomeCockpit() {
    const mount = ensureHomeMount();
    if (!mount) return;
    const tok = getToken();
    const h = cooState.home;

    if (!tok) {
      mount.innerHTML = `
        <div class="coo-philosophy-bar">
          <div>
            <strong>Understand. Act. Grow.</strong>
            <div class="coo-philosophy-sub">${esc(tr3('İşletmeniz. İlerlemeniz. Sizin OPS’iniz. — Anla: Önemli olanı gör · Harekete Geç: Doğru karar al · Büyü: İlerlemeni kanıtla.', 'Your business. Your progress. Your OPS. — Understand what matters · Act with confidence · Grow with verified progress.', 'Ihr Geschäft. Ihr Fortschritt. Ihr OPS.'))}</div>
          </div>
          <span class="coo-pill">${esc(tr3('Demo Görünümü', 'Preview Mode', 'Vorschau'))}</span>
        </div>
      `;
      return;
    }

    if (!h) {
      mount.innerHTML = `<div class="coo-card" style="margin-bottom:16px;"><div class="coo-muted">${esc(tr3('Günlük COO brifingi ve Haftalık Momentum yükleniyor…', 'Loading Daily Brief & Weekly Momentum…', 'Tagesbriefing & Weekly Momentum werden geladen…'))}</div></div>`;
      return;
    }

    const db = h.daily_brief || {};
    const wm = h.weekly_momentum || {};
    const priorities = h.top_priorities || [];
    const recent = h.recent_progress || [];
    const pct = wm.goal_completion_pct;

    mount.innerHTML = `
      <div class="coo-philosophy-bar">
        <div>
          <strong>Understand. Act. Grow.</strong>
          <div class="coo-philosophy-sub">${esc(db.greeting || '')} · ${esc(tr3('İşletmeniz. İlerlemeniz. Sizin OPS’iniz.', 'Your business. Your progress. Your OPS.', 'Ihr Geschäft. Ihr Fortschritt. Ihr OPS.'))}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="coo-btn gold" id="coo-home-ask-btn">${esc(tr3("OPS'e Sor", 'Ask OPS', 'OPS fragen'))}</button>
          <button type="button" class="coo-btn ghost" id="coo-home-actions-btn">${esc(tr3('Aksiyon Merkezi', 'Action Center', 'Aktionszentrum'))}</button>
        </div>
      </div>

      <div class="coo-grid-2">
        <div class="coo-card">
          <h3>
            <span>${esc(tr3('Günlük Brifing (Understand)', 'Daily Brief (Understand)', 'Tagesbriefing (Understand)'))}</span>
            <span class="coo-pill ${db.business_health_summary === 'healthy' ? 'ok' : (db.business_health_summary === 'attention_needed' ? 'warn' : '')}">${esc(db.business_health_summary || 'insufficient_data')}</span>
          </h3>
          <div class="coo-muted" style="margin-bottom:10px;">${esc(db.ops_commentary || '')}</div>
          ${(db.important_changes || []).slice(0, 2).map((ins) => `
            <div class="coo-item" style="margin-bottom:8px;">
              <strong>${esc(ins.what_happened)}</strong>
              <div class="coo-muted">${esc(ins.why_it_matters)}</div>
              <div style="font-size:12px;margin-top:4px;"><strong>${esc(tr3('Öneri:', 'Next step:', 'Nächster Schritt:'))}</strong> ${esc(ins.what_to_do)} · <em>${esc(ins.confidence)} (${esc(ins.data_freshness)})</em></div>
            </div>
          `).join('') || `<div class="coo-item coo-muted">${esc(tr3('Yeterli canlı sipariş verisi biriktiğinde doğrulanmış günlük içgörüler burada görünecektir. Veri yokken risk veya fırsat uydurulmaz.', 'Once verified live store history is available, evidence-backed insights will appear here without fabricated metrics.', 'Sobald Live-Bestelldaten vorliegen, erscheinen hier verifizierte Einblicke.'))}</div>`}
        </div>

        <div class="coo-card">
          <h3>
            <span>${esc(tr3('Haftalık Momentum (Grow)', 'Weekly Momentum (Grow)', 'Weekly Momentum (Grow)'))}</span>
            <span class="coo-pill">${pct === null || pct === undefined ? esc(tr3('Hedef bekleniyor', 'No goals set', 'Keine Ziele')) : `${esc(pct)}%`}</span>
          </h3>
          <div class="coo-muted">${esc(wm.goal_vs_health_note || '')}</div>
          ${pct !== null && pct !== undefined ? `<div class="coo-progress-track"><div class="coo-progress-fill" style="width:${Math.min(100, Math.max(0, Number(pct)))}%"></div></div>` : ''}
          <div style="display:flex;gap:14px;font-size:12.5px;margin:8px 0;color:#4a443b;">
            <span><strong>${esc(wm.completed_goals_count || 0)}</strong> ${esc(tr3('Tamamlanan', 'Completed', 'Erledigt'))}</span>
            <span><strong>${esc(wm.remaining_goals_count || 0)}</strong> ${esc(tr3('Kalan', 'Remaining', 'Offen'))}</span>
            <span><strong>${esc((wm.verified_achievements || []).length)}</strong> ${esc(tr3('Doğrulanmış Kazanım', 'Verified Wins', 'Verifizierte Erfolge'))}</span>
          </div>
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
            <input id="coo-quick-goal-title" class="coo-input" style="flex:1;min-width:140px" placeholder="${esc(tr3('Haftalık hedef ekle…', 'Add weekly objective…', 'Wochenziel hinzufügen…'))}">
            <button type="button" class="coo-btn" id="coo-quick-goal-save">${esc(tr3('Ekle', 'Add', 'Hinzufügen'))}</button>
          </div>
          ${(wm.remaining_objectives || []).slice(0, 2).map((g) => `
            <div class="coo-item" style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span style="font-size:12.5px;">${esc(g.title)}</span>
              <button type="button" class="coo-btn ghost coo-complete-goal-btn" data-gkey="${esc(g.goal_key)}" style="padding:4px 9px;font-size:11.5px;">${esc(tr3('Tamamla', 'Complete', 'Abschließen'))}</button>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="coo-grid-2">
        <div class="coo-card">
          <h3><span>${esc(tr3('En Önemli 3 Öncelik (Act)', 'Top 3 Priorities (Act)', 'Top 3 Prioritäten (Act)'))}</span></h3>
          <div class="coo-row-list">
            ${priorities.slice(0, 3).map((a) => `
              <div class="coo-item">
                <div style="display:flex;justify-content:space-between;gap:8px;"><strong>${esc(a.title)}</strong><span class="coo-pill">${esc(a.category)} · ${esc(a.priority_score)}</span></div>
                <div class="coo-muted">${esc(a.suggested_action || a.description || '')}</div>
              </div>
            `).join('') || `<div class="coo-muted">${esc(tr3('Henüz açık aksiyon yok. Action Center üzerinden yeni bir öncelik oluşturabilirsiniz.', 'No open actions yet. Create one in Action Center.', 'Noch keine offenen Aktionen.'))}</div>`}
          </div>
        </div>
        <div class="coo-card">
          <h3><span>${esc(tr3('Son Doğrulanmış İlerleme', 'Recent Verified Progress', 'Letzte verifizierte Fortschritte'))}</span></h3>
          <div class="coo-row-list">
            ${recent.slice(0, 3).map((e) => `
              <div class="coo-item"><strong>${esc(e.title)}</strong><div class="coo-muted">${esc(e.summary || '')}</div></div>
            `).join('') || `<div class="coo-muted">${esc(tr3('Tamamlanan aksiyonlar ve hedefler kanıtlarıyla burada birikir.', 'Verified actions and goals appear here with evidence.', 'Verifizierte Aktionen erscheinen hier.'))}</div>`}
          </div>
        </div>
      </div>
    `;

    document.getElementById('coo-home-ask-btn')?.addEventListener('click', () => { window.go?.('ask-ops'); renderAskOPSSection(); });
    document.getElementById('coo-home-actions-btn')?.addEventListener('click', () => { window.go?.('action-center'); renderActionCenterSection(); });
    document.getElementById('coo-quick-goal-save')?.addEventListener('click', async () => {
      const inp = document.getElementById('coo-quick-goal-title');
      const title = (inp?.value || '').trim();
      if (!title) return;
      await cooFetch('/coo/goals', { method: 'POST', body: JSON.stringify({ title }) });
      inp.value = '';
      await refreshCOOHome();
    });
    document.querySelectorAll('.coo-complete-goal-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await cooFetch(`/coo/goals/${encodeURIComponent(btn.dataset.gkey)}/complete`, { method: 'POST', body: JSON.stringify({}) });
        await refreshCOOHome();
      });
    });
  }

  async function refreshCOOHome() {
    renderHomeCockpit();
    if (!getToken()) return;
    try {
      cooState.home = await cooFetch(`/coo/home?lang=${encodeURIComponent(getLang())}`);
    } catch (_) {}
    renderHomeCockpit();
  }

  async function renderActionCenterSection() {
    const sec = document.getElementById('action-center');
    if (!sec) return;
    try {
      const res = await cooFetch('/coo/actions');
      cooState.actions = res.actions || [];
    } catch (e) {
      sec.innerHTML = `<div class="coo-card"><h3>Action Center</h3><div class="coo-muted">${esc(e.message)}</div></div>`;
      return;
    }
    const cats = ['Revenue', 'Profit', 'Inventory', 'Marketing', 'Customers', 'Fulfillment', 'Pricing', 'Risk', 'Growth', 'Data Quality', 'Strategic Planning'];
    sec.innerHTML = `
      <div class="coo-card" style="margin-bottom:16px;">
        <h3><span>${esc(tr3('Action Center (Act) — Öncelik Motoru', 'Action Center (Act) — Priority Engine', 'Aktionszentrum'))}</span></h3>
        <div style="display:grid;grid-template-columns:1fr 160px auto;gap:8px;margin-top:10px;">
          <input id="coo-act-title" class="coo-input" placeholder="${esc(tr3('Yeni karar veya aksiyon başlığı…', 'New action title…', 'Neuer Aktionstitel…'))}">
          <select id="coo-act-cat" class="coo-select">${cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select>
          <button type="button" class="coo-btn gold" id="coo-act-add">${esc(tr3('Aksiyon Ekle', 'Create Action', 'Erstellen'))}</button>
        </div>
      </div>
      <div class="coo-card">
        <div class="coo-row-list">
          ${cooState.actions.map((a) => `
            <div class="coo-item">
              <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <strong>${esc(a.title)}</strong>
                <span class="coo-pill">${esc(a.category)} · Score ${esc(a.priority_score)} · ${esc(a.status)}</span>
              </div>
              <div class="coo-muted" style="margin:6px 0;">${esc(a.suggested_action || a.description || '')} · <em>Est: ${esc(a.estimated_impact)}</em>${a.actual_outcome ? ` · <strong>Measured: ${esc(a.actual_outcome)}</strong>` : ''}</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${['Accepted', 'In Progress', 'Completed', 'Verified', 'Snoozed', 'Dismissed'].map((st) => `
                  <button type="button" class="coo-btn ghost coo-act-state" data-fp="${esc(a.action_fingerprint)}" data-st="${esc(st)}" style="padding:4px 9px;font-size:11.5px;">${esc(st)}</button>
                `).join('')}
              </div>
            </div>
          `).join('') || `<div class="coo-muted">${esc(tr3('Henüz aksiyon kaydı bulunmuyor.', 'No actions recorded yet.', 'Noch keine Aktionen.'))}</div>`}
        </div>
      </div>
    `;
    document.getElementById('coo-act-add')?.addEventListener('click', async () => {
      const title = document.getElementById('coo-act-title').value.trim();
      const category = document.getElementById('coo-act-cat').value;
      if (!title) return;
      await cooFetch('/coo/actions', { method: 'POST', body: JSON.stringify({ title, category }) });
      renderActionCenterSection();
    });
    sec.querySelectorAll('.coo-act-state').forEach((b) => {
      b.addEventListener('click', async () => {
        const st = b.dataset.st;
        let actual = '';
        let reason = '';
        if (st === 'Verified') actual = window.prompt(tr3('Ölçülen gerçek sonuç:', 'Measured outcome:', 'Gemessenes Ergebnis:')) || 'Verified';
        if (st === 'Dismissed') reason = window.prompt(tr3('Reddetme nedeni:', 'Dismissal reason:', 'Ablehnungsgrund:')) || 'Dismissed by merchant';
        await cooFetch(`/coo/actions/${encodeURIComponent(b.dataset.fp)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: st, actual_outcome: actual, dismiss_reason: reason }),
        });
        renderActionCenterSection();
      });
    });
  }

  async function renderBusinessMemorySection() {
    const sec = document.getElementById('business-memory');
    if (!sec) return;
    try {
      const res = await cooFetch('/coo/memory');
      cooState.memory = res.items || [];
    } catch (e) {
      sec.innerHTML = `<div class="coo-card"><h3>Business Memory</h3><div class="coo-muted">${esc(e.message)}</div></div>`;
      return;
    }
    const cats = ['business_profile', 'business_goals', 'communication_preferences', 'operational_constraints', 'supplier_lead_times', 'financial_targets', 'campaign_history', 'seasonal_patterns', 'decision_history', 'action_history', 'verified_outcomes', 'model_performance_history'];
    sec.innerHTML = `
      <div class="coo-card" style="margin-bottom:16px;">
        <h3><span>${esc(tr3('İş Hafızası (Business Memory)', 'Business Memory', 'Geschäftsgedächtnis'))}</span><button type="button" class="coo-btn ghost" id="coo-mem-export">${esc(tr3('JSON Dışa Aktar', 'Export JSON', 'JSON exportieren'))}</button></h3>
        <div class="coo-muted" style="margin-bottom:10px;">${esc(tr3('Satıcı tarafından sağlanan bilgiler ile AI çıkarımları açıkça ayrılır; korumalı müşteri PII bilgisi saklanmaz.', 'Merchant-provided facts are clearly distinguished from AI inferences; protected customer PII is excluded.', 'Vom Händler angegebene Fakten und KI-Schlüsse sind klar getrennt.'))}</div>
        <div style="display:grid;grid-template-columns:180px 1fr 1fr auto;gap:8px;">
          <select id="coo-mem-cat" class="coo-select">${cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select>
          <input id="coo-mem-title" class="coo-input" placeholder="${esc(tr3('Kayıt başlığı…', 'Title…', 'Titel…'))}">
          <input id="coo-mem-note" class="coo-input" placeholder="${esc(tr3('Detay / kural…', 'Note / value…', 'Hinweis / Wert…'))}">
          <button type="button" class="coo-btn gold" id="coo-mem-save">${esc(tr3('Kaydet', 'Save', 'Speichern'))}</button>
        </div>
      </div>
      <div class="coo-card">
        <div class="coo-row-list">
          ${cooState.memory.map((m) => `
            <div class="coo-item" style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
              <div>
                <strong>${esc(m.title)}</strong> <span class="coo-pill">${esc(m.category)} · ${esc(m.provenance)}</span>
                <div class="coo-muted">${esc(JSON.stringify(m.content))}</div>
              </div>
              <button type="button" class="coo-btn ghost coo-mem-del" data-cat="${esc(m.category)}" data-key="${esc(m.memory_key)}" style="padding:4px 9px;font-size:11.5px;">${esc(tr3('Sil', 'Delete', 'Löschen'))}</button>
            </div>
          `).join('') || `<div class="coo-muted">${esc(tr3('Henüz iş hafızası kaydı yok.', 'No Business Memory records yet.', 'Noch keine Einträge.'))}</div>`}
        </div>
      </div>
    `;
    document.getElementById('coo-mem-save')?.addEventListener('click', async () => {
      const category = document.getElementById('coo-mem-cat').value;
      const title = document.getElementById('coo-mem-title').value.trim();
      const note = document.getElementById('coo-mem-note').value.trim();
      if (!title) return;
      await cooFetch('/coo/memory', { method: 'POST', body: JSON.stringify({ category, title, content: { note } }) });
      renderBusinessMemorySection();
    });
    document.getElementById('coo-mem-export')?.addEventListener('click', async () => {
      const data = await cooFetch('/coo/memory/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `ops-business-memory-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    });
    sec.querySelectorAll('.coo-mem-del').forEach((b) => {
      b.addEventListener('click', async () => {
        await cooFetch(`/coo/memory/${encodeURIComponent(b.dataset.cat)}/${encodeURIComponent(b.dataset.key)}`, { method: 'DELETE' });
        renderBusinessMemorySection();
      });
    });
  }

  async function renderMomentumTimelineSection() {
    const sec = document.getElementById('momentum-timeline');
    if (!sec) return;
    try {
      const [tl, rev] = await Promise.all([
        cooFetch('/coo/timeline'),
        cooFetch(`/coo/reviews/${encodeURIComponent(cooState.reviewPeriod)}`),
      ]);
      cooState.timeline = tl.timeline || [];
      cooState.review = rev.review || null;
    } catch (e) {
      sec.innerHTML = `<div class="coo-card"><h3>OPS Momentum &amp; Growth Timeline</h3><div class="coo-muted">${esc(e.message)}</div></div>`;
      return;
    }
    const periods = [
      ['daily_wins', tr3('Günlük Kazanımlar', 'Daily Wins', 'Tageserfolge')],
      ['weekly_momentum', tr3('Haftalık Momentum', 'Weekly Momentum', 'Wochen-Momentum')],
      ['monthly_business_review', tr3('Aylık İnceleme', 'Monthly Review', 'Monatsbericht')],
      ['quarterly_growth_review', tr3('Çeyreklik Büyüme', 'Quarterly Growth', 'Quartalsbericht')],
      ['annual_business_review', tr3('Yıllık İnceleme', 'Annual Review', 'Jahresbericht')],
    ];
    const r = cooState.review || {};
    sec.innerHTML = `
      <div class="coo-card" style="margin-bottom:16px;">
        <h3><span>${esc(tr3('Dönemsel İş İncelemeleri', 'Periodic Business Reviews', 'Periodische Geschäftsberichte'))}</span></h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0;">
          ${periods.map(([k, lbl]) => `<button type="button" class="coo-btn ${cooState.reviewPeriod === k ? 'gold' : 'ghost'} coo-rev-tab" data-p="${esc(k)}">${esc(lbl)}</button>`).join('')}
        </div>
        <div class="coo-item">
          <div class="coo-muted">${esc(r.ops_commentary || '')}</div>
          <div style="font-size:12.5px;margin-top:6px;">Completed Actions: <strong>${esc((r.meaningful_progress || {}).completed_actions_count || 0)}</strong> · Verified Wins: <strong>${esc(((r.meaningful_progress || {}).verified_achievements || []).length)}</strong></div>
        </div>
      </div>
      <div class="coo-card">
        <h3><span>${esc(tr3('Büyüme Zaman Tüneli (Growth Timeline)', 'Business Growth Timeline', 'Wachstums-Zeitleiste'))}</span></h3>
        <div class="coo-row-list">
          ${cooState.timeline.map((e) => `
            <div class="coo-item" style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
              <div><strong>${esc(e.title)}</strong> <span class="coo-pill">${esc(e.event_type)}</span><div class="coo-muted">${esc(e.summary || '')} · ${esc(String(e.occurred_at || '').slice(0, 10))}</div></div>
              <button type="button" class="coo-btn ghost coo-tl-del" data-eid="${esc(e.entry_id)}" style="padding:4px 9px;font-size:11.5px;">${esc(tr3('Sil', 'Delete', 'Löschen'))}</button>
            </div>
          `).join('') || `<div class="coo-muted">${esc(tr3('Henüz zaman tüneli kaydı bulunmuyor.', 'No timeline events yet.', 'Noch keine Einträge.'))}</div>`}
        </div>
      </div>
    `;
    sec.querySelectorAll('.coo-rev-tab').forEach((b) => {
      b.addEventListener('click', () => { cooState.reviewPeriod = b.dataset.p; renderMomentumTimelineSection(); });
    });
    sec.querySelectorAll('.coo-tl-del').forEach((b) => {
      b.addEventListener('click', async () => {
        await cooFetch(`/coo/timeline/${encodeURIComponent(b.dataset.eid)}`, { method: 'DELETE' });
        renderMomentumTimelineSection();
      });
    });
  }

  function renderAskOPSSection() {
    const sec = document.getElementById('ask-ops');
    if (!sec) return;
    sec.innerHTML = `
      <div class="coo-card">
        <h3><span>${esc(tr3("OPS'e Sor — Yapay Zekâ Operasyon Direktörünüz (AI COO)", 'Ask OPS — Your AI Chief Operating Officer', 'OPS fragen — Ihr KI-COO'))}</span></h3>
        <div class="coo-muted" style="margin-bottom:12px;">${esc(tr3('Yanıtlar yalnızca doğrulanmış mağaza verilerinize ve İş Hafızanıza dayanır; onayınız olmadan mağazada hiçbir değişiklik yapılmaz.', 'Answers rely strictly on your verified store context and Business Memory. No consequential store actions run without your explicit confirmation.', 'Antworten basieren auf Ihren verifizierten Shopdaten und dem Geschäftsgedächtnis.'))}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <input id="coo-ask-q" class="coo-input" style="flex:1;min-width:240px;" placeholder="${esc(tr3('Örn: Bu hafta kârlılığı en çok ne düşürüyor?', 'Ask e.g.: What is eroding net margin this week?', 'Frage z.B.: Was drückt diese Woche die Marge?'))}">
          <button type="button" class="coo-btn gold" id="coo-ask-submit">${esc(tr3('Analiz Et', 'Ask OPS', 'Fragen'))}</button>
        </div>
        <div id="coo-ask-answer" class="coo-item coo-muted">${esc(tr3('Bir soru sorun veya Hızlı Öneri isteyin.', 'Enter a question to get an evidence-based operational response.', 'Stellen Sie eine Frage für eine fundierte Antwort.'))}</div>
      </div>
    `;
    document.getElementById('coo-ask-submit')?.addEventListener('click', async () => {
      const q = (document.getElementById('coo-ask-q')?.value || '').trim();
      const box = document.getElementById('coo-ask-answer');
      if (!q || !box) return;
      box.textContent = tr3('OPS değerlendiriyor…', 'Analyzing verified context…', 'Analysiere verifizierte Daten…');
      try {
        const res = await cooFetch('/ai/ask', {
          method: 'POST',
          body: JSON.stringify({ question: q, mode: 'coo', language: getLang(), context: cooState.home?.daily_brief || {} }),
        });
        box.innerHTML = `<strong>${esc(res.confidence || '')}</strong><div style="margin-top:6px;">${esc(res.answer || '')}</div>`;
      } catch (e) {
        box.textContent = e.message;
      }
    });
  }

  async function renderInsightsIESection() {
    const sec = document.getElementById('insights');
    if (!sec) return;
    let mount = document.getElementById('coo-ie-insights-mount');
    if (!mount) {
      mount = document.createElement('div');
      mount.id = 'coo-ie-insights-mount';
      mount.style.marginTop = '18px';
      sec.appendChild(mount);
    }
    if (!getToken()) {
      mount.innerHTML = `<div class="coo-card"><h3>Sales Outlook &amp; Inventory Controls</h3><div class="coo-muted">${esc(tr3('Mühendislik tabanlı talep tahmini (MAE/WAPE), Emniyet Stoğu (Inventory Protection) ve Ne-Olursa Simülatörü için oturum açın.', 'Sign in to run validated Sales Outlook, Inventory Protection, and What-If simulations.', 'Bitte anmelden für Sales Outlook & Simulationen.'))}</div></div>`;
      return;
    }
    let suite = null;
    try {
      const res = await cooFetch('/coo/analytics/ie', { method: 'POST', body: JSON.stringify({ lead_time_days: 14 }) });
      suite = res.analytics || {};
    } catch (e) {
      mount.innerHTML = `<div class="coo-card"><div class="coo-muted">${esc(e.message)}</div></div>`;
      return;
    }
    const so = suite.sales_outlook || {};
    const ic = suite.inventory_controls || {};
    const rfm = suite.customer_loyalty || {};
    const abc = suite.product_priorities_abc || {};
    mount.innerHTML = `
      <div class="coo-card" style="margin-bottom:16px;">
        <h3><span>${esc(tr3('Endüstri Mühendisliği Analitik Motoru (Deterministic)', 'Operations Intelligence Engine (Deterministic)', 'Deterministische Operations-Analyse'))}</span><span class="coo-pill">${esc(so.status || 'insufficient_history')}</span></h3>
        <div class="coo-grid-2" style="margin-top:12px;margin-bottom:0;">
          <div class="coo-item">
            <strong>Sales Outlook (${esc(so.technical_name || 'Revenue Forecast')})</strong>
            <div class="coo-muted">${esc(so.confidence || '')} · ${esc(so.methodology || '')}</div>
            <div style="font-size:12px;margin-top:4px;">WAPE: <strong>${so.validation_metrics?.wape ?? 'unavailable'}</strong> · MAE: <strong>${so.validation_metrics?.mae ?? 'unavailable'}</strong></div>
          </div>
          <div class="coo-item">
            <strong>Inventory Protection &amp; Smart Restock</strong>
            <div class="coo-muted">Safety Stock: <strong>${esc(ic.inventory_protection_safety_stock ?? 0)}</strong> · Reorder Point (ROP): <strong>${esc(ic.smart_restock_reorder_point ?? 0)}</strong> · EOQ: <strong>${ic.eoq ?? esc(ic.eoq_status)}</strong></div>
          </div>
        </div>
        <div class="coo-grid-2" style="margin-top:10px;margin-bottom:0;">
          <div class="coo-item">
            <strong>Customer Loyalty (RFM)</strong>
            <div class="coo-muted">${esc(rfm.statistical_caveat || rfm.warning_note || '')}</div>
          </div>
          <div class="coo-item">
            <strong>Product Priorities (ABC / Pareto)</strong>
            <div class="coo-muted">Top 20% SKU Revenue Share: <strong>${abc.top_20_pct_revenue_share ?? 'unavailable'}%</strong></div>
          </div>
        </div>
      </div>
      <div class="coo-card">
        <h3><span>${esc(tr3('Ne-Olursa Simülatörü (What-If Simulator)', 'What-If Simulator', 'Was-wäre-wenn-Simulator'))}</span></h3>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(100px,1fr)) auto;gap:8px;margin-top:10px;">
          <input id="wi-price" class="coo-input" type="number" step="0.5" value="49" placeholder="Unit Price">
          <input id="wi-cost" class="coo-input" type="number" step="0.5" value="18" placeholder="Unit COGS">
          <input id="wi-var" class="coo-input" type="number" step="0.5" value="6" placeholder="Shipping/Fees">
          <input id="wi-dp" class="coo-input" type="number" step="1" value="10" placeholder="Price Δ %">
          <button type="button" class="coo-btn gold" id="wi-run-btn">${esc(tr3('Hesapla', 'Simulate', 'Simulieren'))}</button>
        </div>
        <div id="wi-result" class="coo-muted" style="margin-top:10px;"></div>
      </div>
    `;
    document.getElementById('wi-run-btn')?.addEventListener('click', async () => {
      const unit_price = Number(document.getElementById('wi-price').value || 0);
      const unit_cost = Number(document.getElementById('wi-cost').value || 0);
      const variable_cost_per_order = Number(document.getElementById('wi-var').value || 0);
      const price_change_pct = Number(document.getElementById('wi-dp').value || 0);
      const r = await cooFetch('/coo/analytics/what-if', {
        method: 'POST',
        body: JSON.stringify({ unit_price, unit_cost, variable_cost_per_order, fixed_monthly_costs: 1500, price_change_pct, baseline_units: 120 }),
      });
      const s = r.simulation || {};
      document.getElementById('wi-result').innerHTML = `New Price: <strong>${esc(s.adjusted_unit_price)}</strong> · True Product Profit/Unit: <strong>${esc(s.contribution_margin_per_unit)} (${esc(s.contribution_margin_pct)}%)</strong> · Break-Even Units: <strong>${esc(s.break_even_units ?? 'N/A')}</strong> · Operating Profit: <strong>${esc(s.projected_operating_profit)}</strong><br><small>${esc(s.confounding_warning || '')}</small>`;
    });
  }

  function renderCOOPreferencesCard() {
    const sec = document.getElementById('connections');
    if (!sec) return;
    let card = document.getElementById('coo-prefs-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'coo-prefs-card';
      card.className = 'coo-card';
      card.style.marginTop = '18px';
      sec.appendChild(card);
    }
    const p = cooState.home?.preferences || { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', brief_frequency: 'daily', motivation_tone: 'calm_executive' };
    const currentTheme = (document.documentElement.dataset.theme === 'dark') ? 'dark' : 'light';
    card.innerHTML = `
      <h3><span>${esc(tr3('OPS COO Tercihleri & Veri Taşınabilirliği', 'OPS COO Preferences & Data Portability', 'OPS COO-Einstellungen & Datenportabilität'))}</span></h3>
      <div class="coo-muted" style="margin-bottom:10px;">${esc(tr3('Brifing sıklığı, tema, üslup ve veri kontrolü her zaman tamamen sizin kontrolünüzdedir (oturum veya dil değişmeden uygulanır).', 'Configure brief cadence, theme, tone, and export your Business Memory & Timeline without losing your current view.', 'Steuern Sie Briefing-Frequenz, Design, Tonfall und Datenexport jederzeit ohne Verlust der aktuellen Ansicht.'))}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;">
        <input id="coo-pref-tz" class="coo-input" value="${esc(p.timezone || 'UTC')}" placeholder="Timezone">
        <select id="coo-pref-freq" class="coo-select">
          <option value="daily"${p.brief_frequency === 'daily' ? ' selected' : ''}>Daily Brief</option>
          <option value="weekly"${p.brief_frequency === 'weekly' ? ' selected' : ''}>Weekly Digest Only</option>
          <option value="muted"${p.brief_frequency === 'muted' ? ' selected' : ''}>Muted</option>
        </select>
        <select id="coo-pref-tone" class="coo-select">
          <option value="calm_executive"${p.motivation_tone === 'calm_executive' ? ' selected' : ''}>Calm Executive</option>
          <option value="direct_operator"${p.motivation_tone === 'direct_operator' ? ' selected' : ''}>Direct Operator</option>
          <option value="encouraging_analytical"${p.motivation_tone === 'encouraging_analytical' ? ' selected' : ''}>Supportive Analytical</option>
        </select>
        <select id="coo-pref-theme" class="coo-select" aria-label="Theme">
          <option value="light"${currentTheme === 'light' ? ' selected' : ''}>☀️ ${esc(tr3('Açık Tema', 'Light Theme', 'Helles Design'))}</option>
          <option value="dark"${currentTheme === 'dark' ? ' selected' : ''}>🌙 ${esc(tr3('Koyu Tema', 'Dark Theme', 'Dunkles Design'))}</option>
        </select>
        <button type="button" class="coo-btn gold" id="coo-pref-save">${esc(tr3('Kaydet', 'Save', 'Speichern'))}</button>
      </div>
      <div id="coo-pref-status" class="coo-muted" style="margin-top:8px;"></div>
    `;
    document.getElementById('coo-pref-theme')?.addEventListener('change', (e) => {
      if (typeof window.opsSetTheme === 'function') window.opsSetTheme(e.target.value);
    });
    document.getElementById('coo-pref-save')?.addEventListener('click', async () => {
      const timezone = document.getElementById('coo-pref-tz').value.trim() || 'UTC';
      const brief_frequency = document.getElementById('coo-pref-freq').value;
      const motivation_tone = document.getElementById('coo-pref-tone').value;
      const theme = document.getElementById('coo-pref-theme')?.value || 'light';
      if (typeof window.opsSetTheme === 'function') window.opsSetTheme(theme);
      await cooFetch('/coo/preferences', { method: 'POST', body: JSON.stringify({ timezone, brief_frequency, motivation_tone, language: getLang() }) });
      document.getElementById('coo-pref-status').textContent = tr3('Tercihler kaydedildi.', 'Preferences saved.', 'Gespeichert.');
    });
  }

  function applyTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('ops-theme', next); } catch (_) {}
    const topBtn = document.getElementById('ops-top-theme-toggle');
    if (topBtn) {
      topBtn.textContent = next === 'dark' ? '☀️' : '🌙';
      topBtn.setAttribute('aria-pressed', String(next === 'dark'));
    }
    const sel = document.getElementById('coo-pref-theme');
    if (sel && sel.value !== next) sel.value = next;
    document.dispatchEvent(new CustomEvent('ops-theme-change', { detail: { theme: next } }));
  }
  window.opsSetTheme = applyTheme;

  function init() {
    let savedTheme = 'light';
    try { savedTheme = localStorage.getItem('ops-theme') === 'dark' ? 'dark' : 'light'; } catch (_) {}
    applyTheme(savedTheme);
    document.getElementById('ops-top-theme-toggle')?.addEventListener('click', () => {
      const next = (document.documentElement.dataset.theme === 'dark') ? 'light' : 'dark';
      applyTheme(next);
    });
    injectStyles();
    setupNavigationHierarchy();
    refreshCOOHome();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  document.addEventListener('ops-language-change', () => {
    setupNavigationHierarchy();
    refreshCOOHome();
  });
  document.addEventListener('ops-auth-changed', refreshCOOHome);
  document.addEventListener('ops-stores-changed', refreshCOOHome);
})();
