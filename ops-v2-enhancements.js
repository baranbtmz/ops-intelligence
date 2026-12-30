/* OPS Intelligence V2.0 — Product Preservation & Enhancement Layer
 * Non-destructive enhancements: Collapsible Grouped Nav, Daily Brief, Action Center,
 * Business Memory, OPS Momentum, Pricing Break-Even Simulator & Customer Network.
 */
(() => {
  const GROUPS = [
    { key: 'workspace', tr: 'Çalışma Alanım', en: 'Workspace', de: 'Arbeitsbereich', pages: ['overview', 'insights'] },
    { key: 'finance', tr: 'Finans', en: 'Finance', de: 'Finanzen', pages: ['finance', 'sku-profit', 'tax'] },
    { key: 'growth', tr: 'Büyüme', en: 'Growth', de: 'Wachstum', pages: ['customers', 'ads', 'connections', 'benchmark'] },
    { key: 'reports', tr: 'Raporlar', en: 'Reports', de: 'Berichte', pages: ['reports'] },
    { key: 'community', tr: 'Topluluk', en: 'Community', de: 'Community', pages: ['cobuild'] },
    { key: 'settings', tr: 'Ayarlar', en: 'Settings', de: 'Einstellungen', pages: ['plans', 'personalize'] },
  ];

  let v2State = { coo: null, loading: false };
  const collapsedGroups = new Set(['reports', 'community']);

  function getLang() {
    if (typeof window.opsLanguage === 'function') return window.opsLanguage();
    try { return localStorage.getItem('ops-language') || 'tr'; } catch { return 'tr'; }
  }
  function tr3(tr, en, de) {
    const l = getLang();
    return l === 'en' ? en : l === 'de' ? de : tr;
  }
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function apiBase() {
    try { return (localStorage.getItem('ops_api_base') || 'https://ops-intelligence-production.up.railway.app').replace(/\/$/, ''); }
    catch { return 'https://ops-intelligence-production.up.railway.app'; }
  }
  function getToken() {
    try { if (typeof window.opsAuthToken === 'function') return window.opsAuthToken(); return localStorage.getItem('ops_token') || sessionStorage.getItem('ops_token') || ''; } catch { return ''; }
  }

  async function apiCall(path, opts = {}) {
    const tok = getToken();
    if (!tok) return null;
    const res = await (window.opsFetch || fetch)(`${apiBase()}${path}`, {
      ...opts,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}`, ...(opts.headers || {}) },
    });
    const d = await res.json().catch(() => ({}));
    if (window.opsSameAccount && !window.opsSameAccount(tok, getToken())) throw new Error('account_changed');
    if (!res.ok) throw new Error(d.detail || 'API Error');
    return d;
  }

  // ── 1. COLLAPSIBLE GROUPED NAVIGATION (SECTION 4) ──────────────────────
  function setupGroupedNav() {
    const nav = document.querySelector('aside nav.nav');
    if (!nav) return;
    const buttons = Array.from(nav.querySelectorAll('button[data-page]'));
    if (!buttons.length) return;

    const btnByPage = new Map();
    buttons.forEach((b) => btnByPage.set(b.dataset.page, b));

    nav.replaceChildren();
    GROUPS.forEach((grp) => {
      const box = document.createElement('div');
      box.className = 'ops-nav-group';
      box.dataset.navGroup = grp.key;
      const gBtn = document.createElement('button');
      gBtn.type = 'button';
      gBtn.className = 'ops-nav-group-btn';
      gBtn.innerHTML = `<span>${esc(tr3(grp.tr, grp.en, grp.de))}</span><span class="ops-nav-chevron">▾</span>`;
      const itemsWrap = document.createElement('div');
      itemsWrap.className = 'ops-nav-group-items';

      let hasActive = false;
      grp.pages.forEach((pid) => {
        const b = btnByPage.get(pid);
        if (b) {
          if (b.classList.contains('active')) hasActive = true;
          itemsWrap.appendChild(b);
          btnByPage.delete(pid);
        }
      });
      if (!itemsWrap.children.length) return;

      if (!hasActive && collapsedGroups.has(grp.key)) box.classList.add('is-collapsed');
      gBtn.onclick = () => {
        const nowCol = box.classList.toggle('is-collapsed');
        if (nowCol) collapsedGroups.add(grp.key);
        else collapsedGroups.delete(grp.key);
      };
      box.append(gBtn, itemsWrap);
      nav.appendChild(box);
    });

    // Preserve any unmapped buttons safely inside Settings group
    if (btnByPage.size) {
      const lastItems = nav.querySelector('.ops-nav-group:last-child .ops-nav-group-items') || nav;
      btnByPage.forEach((b) => lastItems.appendChild(b));
    }

    if (typeof window.go === 'function' && !window._opsV2GoWrapped) {
      const origGo = window.go;
      window.go = function wrappedGo(id) {
        const res = origGo(id);
        const activeBtn = document.querySelector(`aside nav.nav button[data-page="${id}"]`);
        const grp = activeBtn?.closest('.ops-nav-group');
        if (grp) {
          grp.classList.remove('is-collapsed');
          collapsedGroups.delete(grp.dataset.navGroup);
        }
        return res;
      };
      window._opsV2GoWrapped = true;
    }
  }

  // ── 2. LOCALIZE EXISTING CO-BUILD GOAL BAR ON LANGUAGE SWITCH ───────────
  function patchGoalBarLocalization() {
    const bar = document.getElementById('ops-goal-bar');
    if (!bar) return;
    const h = bar.querySelector('strong');
    if (h && getLang() !== 'tr' && /KİŞİSEL|Kişisel/.test(h.textContent || '')) {
      h.textContent = tr3('Kişisel kâr ve büyüme hedefleri', 'Personal profit and growth goals', 'Persönliche Gewinn- und Wachstumsziele');
    }
  }

  // ── 3. DAILY BRIEF, OPS MOMENTUM, ACTION CENTER & BUSINESS MEMORY ──────
  function renderOverviewV2Panels() {
    const ov = document.getElementById('overview');
    if (!ov) return;
    const bottom = ov.querySelector('.bottom');
    let host = document.getElementById('ops-v2-overview-suite');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-v2-overview-suite';
      host.className = 'ops-v2-grid2';
      if (bottom) bottom.before(host);
      else ov.appendChild(host);
    }

    const state = v2State.coo || buildFallbackCooState();
    const brief = state.daily_brief || { items: [] };
    const mom = state.momentum || { weekly_objectives_completed: 0, weekly_objectives_total: 0, progress_pct: null, goals: [] };

    host.innerHTML = `
      <div class="ops-v2-card" style="margin-top:0">
        <div class="ops-v2-head">
          <div>
            <h3>✦ ${esc(tr3('OPS Günlük Brifing', 'OPS Daily Brief', 'OPS Daily Brief'))}</h3>
            <div style="font-size:12px;color:var(--ops-text-muted)">${esc(brief.headline || '')}</div>
          </div>
          <span class="ops-src-pill ${brief.connected ? 'live_sync' : 'demo_sample'}">${brief.connected ? esc(tr3('Canlı Veri', 'Live Data', 'Live-Daten')) : esc(tr3('Örnek / Beklemede', 'Sample / Standby', 'Beispiel / Bereit'))}</span>
        </div>
        <div class="ops-v2-list">
          ${(brief.items || []).map((it) => `
            <div class="ops-v2-row">
              <div style="flex:1;min-width:220px">
                <div style="font-size:11px;font-weight:700;color:var(--ops-gold-ink);text-transform:uppercase">${esc(it.category)}</div>
                <strong>${esc(it.title)}</strong>
                <div style="font-size:12.5px;color:var(--ops-text-muted);margin-top:3px">${esc(it.what_happened)}</div>
                <div style="font-size:12px;margin-top:4px"><b>${esc(tr3('Öneri:', 'Next:', 'Nächster Schritt:'))}</b> ${esc(it.next_action)}</div>
              </div>
              <button type="button" class="ops-v2-btn ghost" data-v2-go="${esc(it.target_page || 'insights')}">${esc(tr3('İncele →', 'Inspect →', 'Prüfen →'))}</button>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="ops-v2-card" style="margin-top:0">
        <div class="ops-v2-head">
          <div>
            <h3>${esc(tr3('OPS Momentum', 'OPS Momentum', 'OPS Momentum'))}</h3>
            <div style="font-size:12px;color:var(--ops-text-muted)">Understand. Act. Grow.</div>
          </div>
          <span class="ops-src-pill manual">${mom.progress_pct !== null ? `%${Math.round(mom.progress_pct)}` : esc(tr3('Hedef Yok', 'No Goals', 'Keine Ziele'))}</span>
        </div>
        <div class="ops-tabular" style="font-size:26px;font-weight:800;margin-bottom:6px">${mom.progress_pct !== null ? `%${Math.round(mom.progress_pct)}` : '—'} <span style="font-size:13px;font-weight:600;color:var(--ops-text-muted)">(${Number(mom.weekly_objectives_completed || 0)} / ${Number(mom.weekly_objectives_total || 0)} ${esc(tr3('hedef tamamlandı', 'objectives done', 'Ziele erreicht'))})</span></div>
        <div style="height:8px;background:var(--od-well,#efe9dd);border-radius:999px;overflow:hidden;margin-bottom:12px">
          <div style="height:100%;width:${mom.progress_pct ?? 0}%;background:var(--ops-gold-deep);border-radius:999px"></div>
        </div>
        <div class="ops-v2-list">
          ${(mom.goals || []).slice(0, 4).map((g) => `
            <div class="ops-v2-row" style="padding:9px 11px">
              <div style="flex:1">
                <span style="font-size:13px;font-weight:600;${g.status === 'completed' ? 'text-decoration:line-through;opacity:.7' : ''}">${esc(g.title)}</span>
                <div style="font-size:11px;color:var(--ops-text-muted)">${esc(g.evidence_type === 'observed' ? tr3('Gözlemlenen İlerleme', 'Observed', 'Beobachtet') : tr3('Kullanıcı Beyanı', 'Self-Reported', 'Selbstauskunft'))}</div>
              </div>
              <button type="button" class="ops-v2-btn ${g.status === 'completed' ? 'ghost' : 'gold'}" data-mom-toggle="${esc(g.id)}" data-mom-cur="${esc(g.status)}">${g.status === 'completed' ? '✓' : esc(tr3('Tamamla', 'Complete', 'Erledigen'))}</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    host.querySelectorAll('[data-v2-go]').forEach((b) => {
      b.onclick = () => { if (typeof window.go === 'function') window.go(b.dataset.v2Go); };
    });
    host.querySelectorAll('[data-mom-toggle]').forEach((b) => {
      b.onclick = async () => {
        const nextSt = b.dataset.momCur === 'completed' ? 'active' : 'completed';
        if (getToken()) {
          await apiCall('/v2/coo/momentum', { method: 'POST', body: JSON.stringify({ goal_id: b.dataset.momToggle, status: nextSt }) }).catch(() => {});
          await refreshCooState();
        }
      };
    });
  }

  function renderInsightsV2Workspace() {
    const sec = document.getElementById('insights');
    if (!sec) return;
    let host = document.getElementById('ops-v2-insights-workspace');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-v2-insights-workspace';
      host.className = 'ops-v2-grid2';
      sec.appendChild(host);
    }

    const state = v2State.coo || buildFallbackCooState();
    const actions = state.actions || [];
    const memory = state.memory || [];

    host.innerHTML = `
      <div class="ops-v2-card" style="margin-top:0">
        <div class="ops-v2-head">
          <div>
            <h3>🎯 ${esc(tr3('Aksiyon Merkezi', 'Action Center', 'Aktionszentrum'))}</h3>
            <div style="font-size:12px;color:var(--ops-text-muted)">${esc(tr3('Etki · Aciliyet · Güven · Uygulama Kolaylığı puanlı öncelikler', 'Ranked by Impact, Urgency, Confidence & Ease', 'Priorisiert nach Wirkung, Dringlichkeit, Vertrauen & Aufwand'))}</div>
          </div>
        </div>
        <div class="ops-v2-list">
          ${actions.map((a) => `
            <div class="ops-v2-row">
              <div style="flex:1;min-width:210px">
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:3px">
                  <span class="ops-src-pill manual">${esc(a.status)}</span>
                  <small style="color:var(--ops-text-muted)">Skor: ${Number(a.priority_score || 0)}</small>
                </div>
                <strong>${esc(a.title)}</strong>
                <div style="font-size:12.5px;color:var(--ops-text-muted);margin-top:3px">${esc(a.evidence_text || a.description)}</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button type="button" class="ops-v2-btn gold" data-act-id="${esc(a.id)}" data-act-st="Accepted">${esc(tr3('Kabul Et', 'Accept', 'Akzeptieren'))}</button>
                <button type="button" class="ops-v2-btn ghost" data-act-id="${esc(a.id)}" data-act-st="Completed">${esc(tr3('Tamamla', 'Complete', 'Erledigen'))}</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="ops-v2-card" style="margin-top:0">
        <div class="ops-v2-head">
          <div>
            <h3>🧠 ${esc(tr3('Business Memory (İşletme Hafızası)', 'Business Memory', 'Business Memory'))}</h3>
            <div style="font-size:12px;color:var(--ops-text-muted)">${esc(tr3('Kurucu gerçekleri ve gözlemler ayrıştırılır; dışa aktarılabilir.', 'Separates merchant facts from observations; fully exportable.', 'Trennt Gründerfakten von Beobachtungen; exportierbar.'))}</div>
          </div>
          <button type="button" class="ops-v2-btn ghost" id="ops-v2-mem-export">JSON ↓</button>
        </div>
        <div style="display:grid;gap:8px;margin-bottom:12px">
          <input id="ops-v2-mem-title" placeholder="${esc(tr3('Başlık (Örn. Hedef Net Marj %25)', 'Title (e.g. Target Margin 25%)', 'Titel'))}" style="padding:8px 10px;border:1px solid var(--ops-border-strong);border-radius:8px">
          <div style="display:flex;gap:8px">
            <input id="ops-v2-mem-val" placeholder="${esc(tr3('İşletme kuralı / kısıtı...', 'Operating constraint or context...', 'Geschäftskontext...'))}" style="flex:1;padding:8px 10px;border:1px solid var(--ops-border-strong);border-radius:8px">
            <button type="button" class="ops-v2-btn" id="ops-v2-mem-add">+ ${esc(tr3('Ekle', 'Add', 'Hinzufügen'))}</button>
          </div>
        </div>
        <div class="ops-v2-list">
          ${memory.map((m) => `
            <div class="ops-v2-row">
              <div style="flex:1">
                <span class="ops-src-pill manual">${esc(m.provenance)}</span>
                <strong style="margin-left:6px">${esc(m.title)}</strong>
                <div style="font-size:12.5px;color:var(--ops-text-muted);margin-top:3px">${esc(m.value_text)}</div>
              </div>
              <button type="button" class="ops-v2-btn ghost" data-mem-del="${esc(m.id)}">×</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    host.querySelectorAll('[data-act-id]').forEach((b) => {
      b.onclick = async () => {
        if (!getToken()) return;
        await apiCall(`/v2/coo/actions/${encodeURIComponent(b.dataset.actId)}`, {
          method: 'POST',
          body: JSON.stringify({ status: b.dataset.actSt }),
        }).catch(() => {});
        await refreshCooState();
      };
    });
    const addBtn = host.querySelector('#ops-v2-mem-add');
    if (addBtn) {
      addBtn.onclick = async () => {
        const title = host.querySelector('#ops-v2-mem-title')?.value?.trim();
        const val = host.querySelector('#ops-v2-mem-val')?.value?.trim();
        if (!title || !val || !getToken()) return;
        await apiCall('/v2/coo/memory', { method: 'POST', body: JSON.stringify({ category: 'operational_constraints', title, value_text: val, provenance: 'merchant_provided' }) }).catch(() => {});
        await refreshCooState();
      };
    }
    host.querySelectorAll('[data-mem-del]').forEach((b) => {
      b.onclick = async () => {
        if (!getToken()) return;
        await apiCall(`/v2/coo/memory/${encodeURIComponent(b.dataset.memDel)}`, { method: 'DELETE' }).catch(() => {});
        await refreshCooState();
      };
    });
    const expBtn = host.querySelector('#ops-v2-mem-export');
    if (expBtn) {
      expBtn.onclick = () => {
        const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), memory }, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'ops-business-memory.json';
        a.click();
      };
    }
  }

  // ── 4. SIGNATURE: PRICING / DISCOUNT BREAK-EVEN SIMULATOR (#finance) ────
  function renderPricingSimulatorSpotlight() {
    const fin = document.getElementById('finance');
    if (!fin) return;
    let host = document.getElementById('ops-v2-pricing-sim');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-v2-pricing-sim';
      host.className = 'ops-v2-card';
      fin.appendChild(host);
    }
    host.style.background = '#171611';
    host.style.color = '#f5f1e8';
    host.style.borderColor = '#3a3121';
    host.innerHTML = `
      <div class="ops-v2-head">
        <div>
          <h3 style="color:#fff">OPS Pricing &amp; Discount Break-Even Simulator</h3>
          <div style="font-size:12.5px;color:#b8aa8f">${esc(tr3('İndirim kararı vermeden önce gereken satış adedi artışını deterministik olarak görün.', 'Check required volume uplift deterministically before discounting.', 'Berechnen Sie den nötigen Mengenanstieg vor Rabatten.'))}</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px">
        <div><label style="font-size:12px;color:#d6cbb8">${esc(tr3('Satış fiyatı', 'Selling price', 'Verkaufspreis'))}</label><input id="ops-sim-price" type="number" value="100" min="1" style="background:#26231c;color:#fff;border-color:#4a4132"></div>
        <div><label style="font-size:12px;color:#d6cbb8">${esc(tr3('Birim değişken maliyet', 'Variable unit cost', 'Variable Stückkosten'))}</label><input id="ops-sim-cost" type="number" value="60" min="0" style="background:#26231c;color:#fff;border-color:#4a4132"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:4px">
        <span>${esc(tr3('Uygulanacak indirim', 'Discount %', 'Rabatt %'))}</span>
        <span id="ops-sim-pct-lbl" style="color:var(--ops-gold)">%20</span>
      </div>
      <input id="ops-sim-pct" type="range" min="0" max="60" step="1" value="20" style="width:100%;accent-color:#e8b84b;cursor:pointer">
      <div id="ops-sim-out" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-top:14px;padding-top:14px;border-top:1px solid rgba(255,255,255,.1)"></div>
      <div style="font-size:11.5px;color:var(--ops-muted,#9e9483);margin-top:10px">${esc(tr3('Sabit birim değişken maliyet varsayımıyla hesaplanır; talep esnekliğini tahmin etmez.', 'Calculated under constant variable cost assumption; does not predict demand elasticity.', 'Berechnet bei konstanten variablen Stückkosten.'))}</div>
    `;

    const calc = () => {
      const p = Math.max(0.01, Number(host.querySelector('#ops-sim-price').value || 100));
      const c = Math.max(0, Number(host.querySelector('#ops-sim-cost').value || 0));
      const d = Number(host.querySelector('#ops-sim-pct').value || 0);
      host.querySelector('#ops-sim-pct-lbl').textContent = `%${d}`;
      const curCm = p - c;
      const newPrice = p * (1 - d / 100);
      const newCm = newPrice - c;
      const upliftTxt = newCm > 0 ? `%${(((curCm / newCm) - 1) * 100).toFixed(1)}` : tr3('Başabaş İmkânsız (Zarar)', 'Unprofitable', 'Unrentabel');
      host.querySelector('#ops-sim-out').innerHTML = `
        <div><small style="color:#a89c86">${esc(tr3('Mevcut birim katkı kârı', 'Current unit margin', 'Aktueller DB'))}</small><div class="ops-tabular" style="font-size:20px;font-weight:800">${curCm.toFixed(2)}</div></div>
        <div><small style="color:#a89c86">${esc(tr3('İndirim sonrası katkı', 'Post-discount margin', 'Nach Rabatt'))}</small><div class="ops-tabular" style="font-size:20px;font-weight:800;color:${newCm > 0 ? '#4ade80' : '#fca5a5'}">${newCm.toFixed(2)}</div></div>
        <div><small style="color:#a89c86">${esc(tr3('Yeni satış fiyatı', 'New price', 'Neuer Preis'))}</small><div class="ops-tabular" style="font-size:20px;font-weight:800">${newPrice.toFixed(2)}</div></div>
        <div><small style="color:#a89c86">${esc(tr3('Kârı korumak için hacim artışı', 'Volume uplift needed', 'Nötiges Volumenplus'))}</small><div class="ops-tabular" style="font-size:20px;font-weight:800;color:var(--ops-gold)">${esc(upliftTxt)}</div></div>
      `;
    };
    host.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', calc));
    calc();
  }

  // ── 5. SIGNATURE: OPS CUSTOMER NETWORK CONCEPT (#customers) ─────────────
  function renderCustomerNetwork() {
    const sec = document.getElementById('customers');
    if (!sec) return;
    let host = document.getElementById('ops-v2-cust-network');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ops-v2-cust-network';
      host.className = 'ops-v2-card';
      sec.appendChild(host);
    }
    const live = typeof window.opsGetLiveProfitSnapshot === 'function' ? window.opsGetLiveProfitSnapshot() : null;
    const isLive = Boolean(live && live.connected && Array.isArray(live.customers));
    const custs = isLive ? live.customers : [];
    const loyal = isLive ? custs.filter((c) => Number(c.orders || 0) >= 3).length : 3;
    const growing = isLive ? custs.filter((c) => Number(c.orders || 0) === 2).length : 2;
    const newer = isLive ? custs.filter((c) => Number(c.orders || 0) <= 1).length : 3;

    host.style.background = '#171611';
    host.style.color = '#f5f1e8';
    host.style.borderColor = '#3a3121';
    host.innerHTML = `
      <div class="ops-v2-head">
        <div>
          <h3 style="color:#fff">🕸️ OPS Customer Network</h3>
          <div style="font-size:12.5px;color:#b8aa8f">${isLive ? esc(tr3('Canlı mağaza müşteri segment ağınız', 'Live store customer segment topology', 'Live-Kundensegment-Topologie')) : esc(tr3('Örnek müşteri ağı konsepti (canlı mağaza bağlı değil)', 'Sample Customer Network illustration (connect store for live nodes)', 'Beispiel-Kundennetzwerk (nicht live)'))}</div>
        </div>
        <span class="ops-src-pill ${isLive ? 'live_sync' : 'demo_sample'}">${isLive ? esc(tr3('Canlı Veri', 'Live', 'Live')) : esc(tr3('Örnek Konsept', 'Sample', 'Beispiel'))}</span>
      </div>
      <svg viewBox="0 0 600 230" style="width:100%;max-height:240px;display:block" role="img" aria-label="OPS Customer Network">
        <line x1="300" y1="115" x2="115" y2="55" stroke="#4ade80" stroke-opacity=".45" stroke-width="2"/>
        <line x1="300" y1="115" x2="115" y2="175" stroke="#e8b84b" stroke-opacity=".45" stroke-width="2"/>
        <line x1="300" y1="115" x2="485" y2="55" stroke="#60a5fa" stroke-opacity=".45" stroke-width="2"/>
        <line x1="300" y1="115" x2="485" y2="175" stroke="#f87171" stroke-opacity=".45" stroke-width="2"/>
        <circle cx="300" cy="115" r="46" fill="#0d0c0a" stroke="#e8b84b" stroke-width="3"/>
        <text x="300" y="110" text-anchor="middle" fill="#ffffff" font-size="19" font-weight="800">OPS.</text>
        <text x="300" y="129" text-anchor="middle" fill="#e8b84b" font-size="10" font-weight="700">YOUR STORE</text>
        <circle cx="115" cy="55" r="29" fill="#2f6b3e" opacity=".9"/>
        <text x="115" y="59" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">${loyal} Sadık</text>
        <circle cx="115" cy="175" r="29" fill="#c9963a" opacity=".9"/>
        <text x="115" y="179" text-anchor="middle" fill="#171611" font-size="11.5" font-weight="700">${growing} Gelişen</text>
        <circle cx="485" cy="55" r="29" fill="#3b82f6" opacity=".88"/>
        <text x="485" y="59" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700">${newer} Yeni</text>
        <circle cx="485" cy="175" r="29" fill="#b45309" opacity=".88"/>
        <text x="485" y="179" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="700">Geri Kazanım</text>
      </svg>
    `;
  }

  function buildFallbackCooState() {
    const conn = typeof window.opsGetConnectionSnapshot === 'function' ? window.opsGetConnectionSnapshot() : { stores: [] };
    const connected = Boolean((conn.stores || []).some((s) => s.status === 'connected'));
    return {
      daily_brief: {
        connected,
        headline: tr3('Canlı mağaza veya defter veriniz özetlendi.', 'Workspace operational summary.', 'Operative Übersicht.'),
        items: [{ category: 'Durum', title: tr3('Hesap doğrulaması için mağaza bağlayın', 'Connect store to verify live unit economics', 'Shop verbinden für Live-Zahlen'), what_happened: tr3('Mevcut görünüm örnek/manuel verilerden oluşuyor.', 'Currently showing sample/manual records.', 'Aktuell Beispiel-/Manuell-Daten.'), next_action: tr3('Bağlantılar sekmesini açın.', 'Open Connections tab.', 'Verbindungen öffnen.'), target_page: 'connections' }],
      },
      actions: [{ id: 'local-1', status: 'New', priority_score: 82, title: tr3('İlk veri kaynağını doğrula', 'Verify primary commerce source', 'Primärquelle prüfen'), evidence_text: tr3('Canlı sipariş ve müşteri kapsamları bağlandığında otomatik yenilenir.', 'Updates automatically after Shopify sync.', 'Wird nach Sync aktualisiert.') }],
      memory: [{ id: 'm-local', provenance: 'merchant_provided', title: tr3('Kâr Önceliği', 'Profit-First Standard', 'Gewinn-Priorität'), value_text: tr3('İndirim ve reklam kararları gerçek net marj üzerinden alınır.', 'Decisions anchored in true contribution margin.', 'Entscheidungen auf Basis der Nettomarge.') }],
      momentum: { weekly_objectives_completed: 0, weekly_objectives_total: 2, progress_pct: 0, goals: [{ id: 'g1', title: tr3('Mağaza / Reklam kaynağını bağla', 'Connect store / ad source', 'Shop / Werbung verbinden'), status: 'active', evidence_type: 'self_reported' }, { id: 'g2', title: tr3('Vergi kasası hedefini doğrula', 'Review tax vault target', 'Steuerziel prüfen'), status: 'active', evidence_type: 'self_reported' }] },
    };
  }

  async function refreshCooState() {
    if (getToken()) {
      try {
        const res = await apiCall('/v2/coo/state');
        if (res && res.success) v2State.coo = res;
      } catch {}
    }
    renderOverviewV2Panels();
    renderInsightsV2Workspace();
  }

  function init() {
    setupGroupedNav();
    patchGoalBarLocalization();
    renderOverviewV2Panels();
    renderInsightsV2Workspace();
    renderPricingSimulatorSpotlight();
    renderCustomerNetwork();
    refreshCooState();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  document.addEventListener('ops-auth-changed', () => { v2State.coo = null; refreshCooState(); });
  document.addEventListener('ops-stores-changed', () => { refreshCooState(); renderCustomerNetwork(); });
  document.addEventListener('ops-customers-updated', renderCustomerNetwork);
  document.addEventListener('ops-language-change', () => {
    setupGroupedNav();
    patchGoalBarLocalization();
    renderOverviewV2Panels();
    renderInsightsV2Workspace();
    renderPricingSimulatorSpotlight();
    renderCustomerNetwork();
  });
})();
