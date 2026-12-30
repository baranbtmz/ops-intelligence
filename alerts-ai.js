(() => {
  const API_BASE = 'https://ops-intelligence-production.up.railway.app';

  const WORDS = {
    tr: {
      bellTitle: 'Canlı Risk & Kâr Erimesi Radarı',
      bellSub: 'Mağaza marjları, başabaş ROAS, stok hızı ve vergi tarihleri',
      dispatchBtn: 'Telegram / E-postaya Gönder',
      dispatching: 'Gönderiliyor…',
      dispatchOk: 'Risk özeti aktif kanallarınıza gönderildi ✓',
      refreshBtn: 'Yenile',
      emptyAlerts: 'Harika! Aktif kritik kâr erimesi, ROAS veya stok alarmı bulunmuyor.',
      goBtn: 'İncele →',
      scanEyebrow: 'AI BELGE & FİŞ TARAMA',
      scanTitle: 'Fatura veya Dekont Yükle, AI Deftere İşlesin',
      scanSub: 'Meta Ads, Google Ads, kargo veya tedarikçi faturanızı (PDF / PNG / JPG) yükleyin ya da metni yapıştırın; AI tutar, KDV ve kategoriyi otomatik çıkarsın.',
      scanFileLbl: 'Fatura Dosyası (PDF / Görsel)',
      scanTextPh: 'Veya fatura / fiş metnini buraya yapıştırın (Örn. Meta Ads Faturası 14.500 TL KDV dahil)...',
      scanBtn: 'AI ile Faturayı Oku',
      scanning: 'Okunuyor…',
      saveLedgerBtn: '+ Deftere Gider Olarak İşle',
      savedOk: 'Fatura kaydı Gelir & Gider defterine eklendi ✓',
      vendorLbl: 'Açıklama / Kurum',
      amtLbl: 'Tutar',
      vatLbl: 'Tahmini KDV',
      curLbl: 'Para Birimi',
      dateLbl: 'Tarih',
      needInput: 'Lütfen bir dosya seçin veya fatura metni girin.',
    },
    en: {
      bellTitle: 'Live Profit-Bleed & Risk Radar',
      bellSub: 'Store margins, Break-Even ROAS, stock velocity, and tax dates',
      dispatchBtn: 'Send to Telegram / Email',
      dispatching: 'Sending…',
      dispatchOk: 'Alert digest sent to active channels ✓',
      refreshBtn: 'Refresh',
      emptyAlerts: 'All clear! No critical profit-bleed, ROAS, or stock alerts right now.',
      goBtn: 'Inspect →',
      scanEyebrow: 'AI RECEIPT & INVOICE OCR',
      scanTitle: 'Scan Invoice or Receipt into Ledger',
      scanSub: 'Upload a Meta Ads, Google Ads, shipping, or supplier invoice (PDF / PNG / JPG) or paste text; AI extracts amount, VAT, and vendor automatically.',
      scanFileLbl: 'Invoice File (PDF / Image)',
      scanTextPh: 'Or paste invoice text here (e.g. Meta Ads Invoice $450.00)...',
      scanBtn: 'Scan Invoice with AI',
      scanning: 'Scanning…',
      saveLedgerBtn: '+ Add to Revenue & Expenses',
      savedOk: 'Invoice added to Revenue & Expenses ledger ✓',
      vendorLbl: 'Description / Vendor',
      amtLbl: 'Amount',
      vatLbl: 'Estimated VAT',
      curLbl: 'Currency',
      dateLbl: 'Date',
      needInput: 'Please upload a file or paste invoice text.',
    },
    de: {
      bellTitle: 'Live Gewinn- & Risikoradar',
      bellSub: 'Shop-Margen, Break-Even-ROAS, Bestand & Steuerfristen',
      dispatchBtn: 'An Telegram / E-Mail senden',
      dispatching: 'Wird gesendet…',
      dispatchOk: 'Risiko-Zusammenfassung gesendet ✓',
      refreshBtn: 'Aktualisieren',
      emptyAlerts: 'Alles im grünen Bereich! Aktuell keine kritischen Margen- oder Bestandsalarme.',
      goBtn: 'Prüfen →',
      scanEyebrow: 'KI-BELEG- & RECHNUNGSSCAN',
      scanTitle: 'Rechnung hochladen, KI bucht automatisch',
      scanSub: 'Laden Sie Meta Ads-, Google Ads-, Versand- oder Lieferantenrechnungen (PDF / PNG / JPG) hoch; KI extrahiert Betrag, MwSt. & Anbieter.',
      scanFileLbl: 'Rechnungsdatei (PDF / Bild)',
      scanTextPh: 'Oder Rechnungstext einfügen (z.B. Meta Ads Rechnung 450,00 EUR)...',
      scanBtn: 'Mit KI scannen',
      scanning: 'Wird gescannt…',
      saveLedgerBtn: '+ Als Ausgabe verbuchen',
      savedOk: 'Rechnung wurde in Einnahmen & Ausgaben gebucht ✓',
      vendorLbl: 'Beschreibung / Anbieter',
      amtLbl: 'Betrag',
      vatLbl: 'MwSt.',
      curLbl: 'Währung',
      dateLbl: 'Datum',
      needInput: 'Bitte Datei auswählen oder Text eingeben.',
    },
  };

  const w = () => WORDS[localStorage.getItem('ops-language')] || WORDS.tr;
  const getToken = () => {
    try {
      return (typeof window.opsAuthToken === 'function' && window.opsAuthToken()) || sessionStorage.getItem('ops_account_session') || localStorage.getItem('ops_token') || '';
    } catch { return ''; }
  };
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const state = {
    alerts: [],
    counts: { critical: 0, warning: 0, opportunity: 0, total: 0 },
    open: false,
    dispatchMsg: '',
    extracted: null,
    scanMsg: '',
    scanErr: false,
  };

  function injectStyles() {
    if (document.getElementById('ops-alerts-ai-css')) return;
    const s = document.createElement('style');
    s.id = 'ops-alerts-ai-css';
    s.textContent = `
      .ops-bell-wrap{position:relative;display:inline-flex;align-items:center}
      .ops-bell-btn{position:relative;width:36px;height:36px;border-radius:10px;border:1px solid var(--od-line,#e4ddd2);background:var(--ops-surface,#fff);color:var(--ops-ink,#171510);display:grid;place-items:center;cursor:pointer;transition:background .15s,border-color .15s}
      .ops-bell-btn:hover{background:var(--od-well,#faf8f3);border-color:#cbb994}
      .ops-bell-btn svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
      .ops-bell-badge{position:absolute;top:-5px;right:-5px;min-width:17px;height:17px;padding:0 4px;border-radius:99px;background:#c9963a;color:#171510;font-size:10px;font-weight:800;display:grid;place-items:center;border:2px solid var(--od-line,#fff)}
      .ops-bell-badge.crit{background:#b91c1c;color:#fff}
      .ops-bell-badge[hidden]{display:none!important}
      .ops-bell-pop{position:absolute;right:0;top:calc(100% + 8px);width:370px;max-width:calc(100vw - 24px);background:var(--ops-surface,#fff);border:1px solid var(--od-line,#e4ddd2);border-radius:16px;box-shadow:0 22px 54px rgba(23,21,16,.2);padding:14px;z-index:210;max-height:76vh;overflow-y:auto}
      .ops-bell-pop[hidden]{display:none!important}
      .ops-al-list{display:grid;gap:8px;margin-top:10px}
      .ops-al-item{border:1px solid var(--od-line,#ebe4d7);border-radius:12px;padding:10px 12px;background:var(--od-well,#fcfbf8);display:grid;gap:5px}
      .ops-al-item.critical{border-color:var(--od-edge-negative,#fecaca);background:var(--od-wash-negative,#fef2f2)}
      .ops-al-item.warning{border-color:var(--od-line,#fde68a);background:var(--od-well,#fffbeb)}
      .ops-al-item.opportunity{border-color:var(--od-edge-positive,#bbf7d0);background:var(--od-wash-positive,#f0fdf4)}
      .ops-al-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .ops-al-top strong{font-size:12.5px;color:var(--ops-ink,#171510)}
      .ops-al-metric{font-size:11px;font-weight:800;padding:2px 7px;border-radius:99px;background:rgba(23,21,16,.08);color:var(--ops-ink,#171510);white-space:nowrap}
      .ops-scan-card{margin-top:18px;padding:22px}
      .ops-scan-drop{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
      @media(max-width:700px){.ops-scan-drop{grid-template-columns:1fr}.ops-bell-pop{right:-40px;width:min(340px,calc(100vw - 20px))}}
    `;
    document.head.appendChild(s);
  }

  let bellWrap = null;
  function ensureBellUi() {
    const topRight = document.querySelector('header.top .topright');
    if (!topRight) return;
    if (!bellWrap) {
      bellWrap = document.createElement('div');
      bellWrap.id = 'ops-alert-bell-wrap';
      bellWrap.className = 'ops-bell-wrap';
      const acctMenu = topRight.querySelector('.ops-acct-menu-wrap');
      if (acctMenu) topRight.insertBefore(bellWrap, acctMenu);
      else topRight.appendChild(bellWrap);
      document.addEventListener('click', (e) => {
        if (state.open && bellWrap && !bellWrap.contains(e.target)) {
          state.open = false;
          renderBell();
        }
      });
    }
    renderBell();
  }

  function renderBell() {
    if (!bellWrap) return;
    const t = w();
    const total = Number(state.counts?.total || 0);
    const crit = Number(state.counts?.critical || 0);

    bellWrap.innerHTML = `
      <button type="button" class="ops-bell-btn" id="ops-bell-trigger" aria-label="${esc(t.bellTitle)}" title="${esc(t.bellTitle)}">
        <svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        <span class="ops-bell-badge${crit > 0 ? ' crit' : ''}"${total > 0 ? '' : ' hidden'}>${total > 9 ? '9+' : total}</span>
      </button>
      <div class="ops-bell-pop"${state.open ? '' : ' hidden'}>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div>
            <strong style="font-size:14px;color:var(--ops-ink,#171510)">${esc(t.bellTitle)}</strong>
            <div style="font-size:11.5px;color:var(--ops-muted,#786f60);margin-top:2px">${esc(t.bellSub)}</div>
          </div>
          <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" id="ops-al-refresh">${esc(t.refreshBtn)}</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
          <button type="button" class="ops-cb-btn ops-cb-btn-sm" id="ops-al-dispatch">${esc(t.dispatchBtn)}</button>
        </div>
        ${state.dispatchMsg ? `<div class="ops-cb-msg ok" style="margin-top:8px">${esc(state.dispatchMsg)}</div>` : ''}
        <div class="ops-al-list">
          ${state.alerts.length ? state.alerts.map((a) => `
            <div class="ops-al-item ${esc(a.severity)}">
              <div class="ops-al-top">
                <strong>${esc(a.title)}</strong>
                ${a.metric ? `<span class="ops-al-metric">${esc(a.metric)}</span>` : ''}
              </div>
              <div style="font-size:12px;color:var(--ops-muted,#4f483d);line-height:1.45">${esc(a.detail)}</div>
              <div>
                <button type="button" class="ops-cb-btn-ghost ops-cb-btn-sm" data-al-go="${esc(a.target_page || 'overview')}" data-al-sub="${esc(a.target_sub || '')}">${esc(t.goBtn)}</button>
              </div>
            </div>
          `).join('') : `<div style="padding:14px 4px;font-size:12.5px;color:var(--ops-muted,#6f685d)">${esc(t.emptyAlerts)}</div>`}
        </div>
      </div>
    `;

    const trig = bellWrap.querySelector('#ops-bell-trigger');
    if (trig) {
      trig.onclick = (e) => {
        e.stopPropagation();
        state.open = !state.open;
        renderBell();
      };
    }
    const refBtn = bellWrap.querySelector('#ops-al-refresh');
    if (refBtn) refBtn.onclick = () => fetchAlerts();
    const dispBtn = bellWrap.querySelector('#ops-al-dispatch');
    if (dispBtn) {
      dispBtn.onclick = async () => {
        dispBtn.disabled = true;
        dispBtn.textContent = t.dispatching;
        try {
          const r = await fetch(`${API_BASE}/alerts/dispatch`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json' },
            body: '{}',
          });
          if (r.ok) state.dispatchMsg = t.dispatchOk;
        } catch {}
        renderBell();
      };
    }
    bellWrap.querySelectorAll('[data-al-go]').forEach((btn) => {
      btn.onclick = () => {
        state.open = false;
        renderBell();
        const pg = btn.getAttribute('data-al-go');
        const sub = btn.getAttribute('data-al-sub');
        if (pg && typeof window.go === 'function') window.go(pg);
        if (pg === 'sku-profit' && sub) {
          setTimeout(() => {
            const tabBtn = document.querySelector(`#sku-profit [data-pr-tab="${sub}"]`);
            if (tabBtn) tabBtn.click();
          }, 80);
        }
      };
    });
  }

  async function fetchAlerts() {
    const tok = getToken();
    if (!tok || document.documentElement.classList.contains('ops-auth-locked')) return;
    try {
      const r = await (window.opsFetch || fetch)(`${API_BASE}/alerts/live`, { headers: { Authorization: `Bearer ${tok}` }, cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      if (window.opsSameAccount && !window.opsSameAccount(tok, getToken())) return;
      state.alerts = Array.isArray(d.alerts) ? d.alerts : [];
      state.counts = d.counts || { critical: 0, warning: 0, opportunity: 0, total: state.alerts.length };
      renderBell();
    } catch {}
  }

  function renderInvoiceScanner() {
    const finSec = document.getElementById('finance');
    if (!finSec) return;
    let card = document.getElementById('ops-invoice-scan-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'ops-invoice-scan-card';
      card.className = 'card panel ops-scan-card';
      finSec.appendChild(card);
    }
    const t = w();
    const ex = state.extracted;

    card.innerHTML = `
      <div class="panelhead">
        <div>
          <div class="eyebrow">${esc(t.scanEyebrow)}</div>
          <h2 style="margin-top:4px">${esc(t.scanTitle)}</h2>
          <p>${esc(t.scanSub)}</p>
        </div>
      </div>
      <div class="ops-scan-drop">
        <div class="ops-cb-field" style="margin-bottom:0">
          <label for="ops-inv-file">${esc(t.scanFileLbl)}</label>
          <input id="ops-inv-file" type="file" accept=".pdf,image/png,image/jpeg,image/webp,.txt">
        </div>
        <div class="ops-cb-field" style="margin-bottom:0">
          <label for="ops-inv-text">${esc(t.vendorLbl)}</label>
          <input id="ops-inv-text" type="text" placeholder="${esc(t.scanTextPh)}">
        </div>
      </div>
      <div class="ops-cb-actions" style="margin-top:12px">
        <button type="button" class="ops-cb-btn" id="ops-inv-scan-btn">${esc(t.scanBtn)}</button>
      </div>
      ${state.scanMsg ? `<div class="ops-cb-msg ${state.scanErr ? 'err' : 'ok'}">${esc(state.scanMsg)}</div>` : ''}
      ${ex ? `
        <div style="margin-top:14px;padding:14px;border:1px solid var(--od-line,#e4ddd2);border-radius:12px;background:var(--od-well,#fcfbf8)">
          <div class="ops-cb-grid2">
            <div class="ops-cb-field"><label>${esc(t.vendorLbl)}</label><input id="ops-ex-vendor" type="text" value="${esc(ex.vendor || '')}"></div>
            <div class="ops-cb-field"><label>${esc(t.amtLbl)}</label><input id="ops-ex-amt" type="number" step="0.01" value="${esc(ex.amount || 0)}"></div>
            <div class="ops-cb-field"><label>${esc(t.vatLbl)}</label><input id="ops-ex-vat" type="number" step="0.01" value="${esc(ex.vat_amount || 0)}"></div>
            <div class="ops-cb-field"><label>${esc(t.curLbl)}</label>
              <select id="ops-ex-cur">
                <option value="TRY"${ex.currency === 'TRY' ? ' selected' : ''}>₺ TRY</option>
                <option value="USD"${ex.currency === 'USD' ? ' selected' : ''}>$ USD</option>
                <option value="EUR"${ex.currency === 'EUR' ? ' selected' : ''}>€ EUR</option>
              </select>
            </div>
          </div>
          <div class="ops-cb-actions">
            <button type="button" class="ops-cb-btn" id="ops-ex-save">${esc(t.saveLedgerBtn)}</button>
          </div>
        </div>
      ` : ''}
    `;

    const scanBtn = card.querySelector('#ops-inv-scan-btn');
    if (scanBtn) {
      scanBtn.onclick = async () => {
        const fInp = card.querySelector('#ops-inv-file');
        const tInp = card.querySelector('#ops-inv-text');
        const file = fInp?.files?.[0];
        const rawText = tInp?.value?.trim() || '';
        if (!file && !rawText) {
          state.scanMsg = t.needInput;
          state.scanErr = true;
          renderInvoiceScanner();
          return;
        }
        scanBtn.disabled = true;
        scanBtn.textContent = t.scanning;
        state.scanMsg = '';
        state.scanErr = false;
        try {
          const fd = new FormData();
          if (file) fd.append('file', file);
          fd.append('raw_text', rawText);
          const r = await fetch(`${API_BASE}/finance/scan-invoice`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${getToken()}` },
            body: fd,
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok || !d.invoice) throw new Error(d.detail || t.needInput);
          state.extracted = d.invoice;
        } catch (err) {
          state.scanMsg = err?.message || t.needInput;
          state.scanErr = true;
        } finally {
          renderInvoiceScanner();
        }
      };
    }

    const saveBtn = card.querySelector('#ops-ex-save');
    if (saveBtn) {
      saveBtn.onclick = () => {
        const desc = card.querySelector('#ops-ex-vendor')?.value.trim() || 'Fatura';
        const amount = Number(card.querySelector('#ops-ex-amt')?.value || 0);
        const currency = card.querySelector('#ops-ex-cur')?.value || 'TRY';
        if (amount <= 0) return;
        if (typeof window.opsAddLedgerItem === 'function') {
          window.opsAddLedgerItem({
            description: desc,
            type: (state.extracted && state.extracted.type === 'income') ? 'income' : 'expense',
            amount,
            currency,
            date: new Date().toLocaleDateString('tr-TR'),
          });
        }
        state.extracted = null;
        state.scanMsg = t.savedOk;
        state.scanErr = false;
        renderInvoiceScanner();
      };
    }
  }

  function init() {
    injectStyles();
    ensureBellUi();
    renderInvoiceScanner();
    if (getToken() && !document.documentElement.classList.contains('ops-auth-locked')) {
      window.opsAfterSummary('alerts', fetchAlerts);
    }
  }

  document.addEventListener('ops-auth-changed', (e) => {
    if (e && e.detail && e.detail.token) {
      window.opsAfterSummary('alerts', fetchAlerts);
    } else {
      state.alerts = [];
      state.counts = { critical: 0, warning: 0, opportunity: 0, total: 0 };
      renderBell();
    }
  });
  document.addEventListener('ops-stores-changed', () => setTimeout(fetchAlerts, 300));
  document.addEventListener('ops-language-change', () => {
    renderBell();
    renderInvoiceScanner();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
