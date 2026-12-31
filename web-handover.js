/* OPS in a browser tab of its own, opened from inside Shopify. Loaded first, by app.html and by the OPS page inside Shopify Admin.
   The address of the new tab carries a one-time code (never a session), and only behind the # that browsers do not send. */
(() => {
  const TEXT = {
    tr: { open: 'OPS’u tam ekranda aç ↗', opening: 'OPS açılıyor…', back: 'Shopify’a dön', ready: 'Yeni sekme açılamadı. OPS’u buradan aç:', link: 'OPS’u aç ↗',
      failed: 'OPS şu an yeni sekmede açılamadı. Buradan çalışmaya devam edebilirsin.', session: 'Shopify oturumu doğrulanamadı. Sayfayı Shopify içinde yenileyip yeniden dene.', close: 'Kapat',
      expired: 'Bu geçişin süresi doldu veya daha önce kullanıldı. Shopify’da “OPS’u tam ekranda aç”a yeniden bas ya da hesabınla giriş yap.', offline: 'OPS’a ulaşılamadı. Bağlantını kontrol et, sonra Shopify’dan yeniden aç.' },
    en: { open: 'Open OPS in full screen ↗', opening: 'Opening OPS…', back: 'Back to Shopify', ready: 'The new tab was blocked. Open OPS here:', link: 'Open OPS ↗',
      failed: 'OPS could not be opened in a new tab right now. You can keep working here.', session: 'Your Shopify session could not be confirmed. Refresh the page in Shopify and try again.', close: 'Close',
      expired: 'This link has expired or was already used. Press “Open OPS in full screen” in Shopify again, or sign in with your account.', offline: 'OPS could not be reached. Check your connection, then open it from Shopify again.' },
    de: { open: 'OPS im Vollbild öffnen ↗', opening: 'OPS wird geöffnet…', back: 'Zurück zu Shopify', ready: 'Der neue Tab wurde blockiert. OPS hier öffnen:', link: 'OPS öffnen ↗',
      failed: 'OPS konnte gerade nicht in einem neuen Tab geöffnet werden. Sie können hier weiterarbeiten.', session: 'Ihre Shopify-Sitzung konnte nicht bestätigt werden. Laden Sie die Seite in Shopify neu und versuchen Sie es erneut.', close: 'Schließen',
      expired: 'Dieser Link ist abgelaufen oder wurde schon benutzt. Drücken Sie in Shopify erneut „OPS im Vollbild öffnen“ oder melden Sie sich an.', offline: 'OPS ist nicht erreichbar. Prüfen Sie die Verbindung und öffnen Sie OPS erneut aus Shopify.' },
  };
  const read = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
  const lang = () => { const l = document.documentElement.lang || read('ops-language'); return TEXT[l] ? l : 'tr'; };
  const t = (k) => TEXT[lang()][k];
  window.opsWebText = t;

  /* ── The new tab: take the code out of the address before anything else reads or keeps it ── */
  const part = new URLSearchParams(location.hash.slice(1)), code = part.get('handover');
  if (code !== null) {
    const pick = (k, ok) => (ok.includes(part.get(k)) ? part.get(k) : '');
    const l = pick('lang', ['tr', 'en', 'de']), c = pick('currency', ['TRY', 'USD', 'EUR']), th = pick('theme', ['light', 'dark']);
    if (l) { write('ops-language', l); document.documentElement.lang = l; }
    if (c) write('ops-currency', c);
    if (th) write('ops-theme', th);
    window.OPS_HANDOVER = { code, shop: part.get('shop') || '', section: part.get('section') || '' };
    history.replaceState(null, '', location.pathname);
  }

  /* ── Inside Shopify: ask for a code and open the tab ── */
  function say(text, url) {
    document.querySelector('.ops-web-note')?.remove();
    if (!text) return;
    const box = document.createElement('div'), p = document.createElement('p'), x = document.createElement('button');
    box.className = 'ops-web-note'; box.setAttribute('role', 'status');
    p.textContent = text; box.append(p);
    if (url) {
      const a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'exp2-btn exp2-btn-primary'; a.textContent = t('link');
      a.onclick = () => setTimeout(say, 0);
      box.append(a);
    }
    x.type = 'button'; x.className = 'exp2-btn exp2-btn-tertiary'; x.textContent = t('close'); x.onclick = () => say();
    box.append(x); document.body.append(box);
  }
  let busy = false;
  window.opsOpenWeb = async ({ api = '', shop, section = '' }) => {
    if (busy) return;
    busy = true; say();
    // Opened now, while the click still counts; browsers block a window that comes after an answer from a server.
    let tab = null;
    try { tab = window.open('about:blank', '_blank'); if (tab) { tab.opener = null; tab.document.title = 'OPS'; tab.document.body.textContent = t('opening'); } } catch { /* the address below still works */ }
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20000);
    try {
      if (!(window.shopify && typeof window.shopify.idToken === 'function')) throw Object.assign(new Error(), { status: 401 });
      const pass = await Promise.race([window.shopify.idToken(), new Promise((_, no) => setTimeout(() => no(Object.assign(new Error(), { status: 401 })), 8000))]);
      const res = await fetch(`${api}/shopify/app/web-code`, { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pass}` },
        body: JSON.stringify({ shop, section, lang: lang(), currency: read('ops-currency'), theme: read('ops-theme') }) });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.url) throw Object.assign(new Error(), { status: res.status });
      if (tab && !tab.closed) tab.location.replace(d.url); else say(t('ready'), d.url);
    } catch (e) {
      try { tab?.close(); } catch { /* already gone */ }
      say(t(e.status === 401 ? 'session' : 'failed'));
    } finally { clearTimeout(timer); busy = false; }
  };
})();
