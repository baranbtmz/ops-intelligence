/* OPS Intelligence V2.0 — P0 Shared OPS Trust Layer
 * Provides canonical metric provenance, honest missing-vs-zero semantics,
 * Tax Vault progress calculation, connection health evaluation, and cross-module currency normalization.
 */
(() => {
  function tr3(tr, en, de) {
    const l = typeof window.opsLanguage === 'function' ? window.opsLanguage() : (localStorage.getItem('ops-language') || 'tr');
    return l === 'en' ? en : l === 'de' ? de : tr;
  }

  function resolveTaxProgress(saved, target, serverPct) {
    const s = Number(saved || 0);
    const t = Number(target || 0);
    if (!Number.isFinite(t) || t <= 0) {
      return {
        pct: null,
        status: 'no_tax_due',
        badgeText: tr3('Vergi Hedefi Yok', 'No Tax Due', 'Keine Steuerschuld'),
        badgeTone: 'muted',
      };
    }
    let pct;
    if (s <= 0) {
      pct = 0;
    } else if (serverPct !== null && serverPct !== undefined && Number.isFinite(Number(serverPct))) {
      pct = Math.max(0, Math.min(100, Number(serverPct)));
    } else {
      pct = Math.max(0, Math.min(100, Math.round((s / t) * 1000) / 10));
    }
    const status = s >= t ? 'funded' : (s > 0 ? 'partial' : 'empty');
    const badgeText = s >= t
      ? `%${Math.round(pct)} ${tr3('Hazır', 'Funded', 'Gedeckt')}`
      : s > 0
        ? `%${Math.round(pct)} ${tr3('Birikiyor', 'In Progress', 'In Aufbau')}`
        : `%0 ${tr3('Rezerv Yok', 'Unfunded', 'Nicht gedeckt')}`;
    return {
      pct,
      status,
      badgeText,
      badgeTone: status === 'funded' ? 'live' : (status === 'partial' ? 'manual' : 'warn'),
    };
  }

  function convertAmount(amount, fromCur, toCur) {
    const val = Number(amount);
    if (!Number.isFinite(val)) return null;
    const from = String(fromCur || 'TRY').toUpperCase();
    const to = String(toCur || (window.opsFx && window.opsFx.currency ? window.opsFx.currency() : 'TRY')).toUpperCase();
    if (from === to) return val;
    if (window.opsFx && typeof window.opsFx.convert === 'function') {
      const res = window.opsFx.convert(val, from, to);
      if (res !== null && res !== undefined && Number.isFinite(Number(res))) return Number(res);
    }
    return val;
  }

  function formatMoney(amount, currency) {
    if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
      return tr3('Veri Yok', 'Unavailable', 'Nicht verfügbar');
    }
    const cur = String(currency || (window.opsFx && window.opsFx.currency ? window.opsFx.currency() : 'TRY')).toUpperCase();
    if (window.opsFx && typeof window.opsFx.format === 'function') {
      return window.opsFx.format(Number(amount), cur);
    }
    return `${Math.round(Number(amount)).toLocaleString()} ${cur}`;
  }

  function provenanceLabel(source) {
    const s = String(source || 'unavailable');
    const map = {
      live_sync: tr3('✓ Canlı Mağaza Verisi', '✓ Live Store Sync', '✓ Live-Shopdaten'),
      manual: tr3('Manuel Kayıt', 'Manual Entry', 'Manuell'),
      demo_sample: tr3('Örnek Veri (Demo)', 'Sample Data (Demo)', 'Beispieldaten (Demo)'),
      estimated: tr3('Tahmini Varsayım', 'Estimated', 'Geschätzt'),
      synthetic_review: tr3('Sentetik Test Verisi', 'Synthetic Review Data', 'Synthetische Testdaten'),
      needs_reauth: tr3('Yeniden Yetkilendirme Gerekli', 'Reauthorization Required', 'Neuautorisierung nötig'),
      unavailable: tr3('Veri Mevcut Değil', 'Unavailable', 'Nicht verfügbar'),
    };
    return map[s] || s;
  }

  function computeConnectionHealth(input) {
    const stores = Array.isArray(input?.stores) ? input.stores : [];
    const marketplaces = Array.isArray(input?.marketplaces) ? input.marketplaces : [];
    const liveSnap = input?.liveSnap || null;
    const totalChannels = stores.length + marketplaces.length;

    if (!totalChannels) {
      return {
        connected: false,
        ordersPct: 0,
        productsPct: 0,
        customersPct: 0,
        overallPct: 0,
        status: 'unconnected',
        note: tr3(
          'Bağlı mağaza veya pazaryeri yok; canlı akış %0.',
          'No store or marketplace connected yet; live stream 0%.',
          'Kein Shop oder Marktplatz verbunden; Live-Stream 0%.'
        ),
      };
    }

    // A channel that is linked but whose data did not come is not "in sync".
    const syncError = String((liveSnap && liveSnap.sync_error) || '').toLowerCase();
    let failing = 0;
    let okCount = 0;
    let custOkCount = 0;
    let needsReauth = false;
    stores.forEach((st) => {
      const scopes = String(st.scope || '').split(',').map((x) => x.trim()).filter(Boolean);
      const failed = syncError.includes('shopify:');
      if (failed) failing += 1;
      const isConn = st.status === 'connected' && !failed;
      const hasCustScope = scopes.includes('read_customers') && (st.customers_auth_ok !== false);
      if (liveSnap && liveSnap.connected && liveSnap.customers_auth_ok === false) {
        needsReauth = true;
      }
      if (isConn) okCount += 1;
      if (isConn && hasCustScope && !(liveSnap && liveSnap.customers_auth_ok === false)) {
        custOkCount += 1;
      } else if (!failed) {
        needsReauth = true;
      }
    });
    marketplaces.forEach((mp) => {
      if (syncError.includes(`${String(mp.channel || '').toLowerCase()}:`)) { failing += 1; return; }
      okCount += 1;
      custOkCount += 1;
    });

    const ordersPct = Math.round((okCount / totalChannels) * 100);
    const productsPct = Math.round((okCount / totalChannels) * 100);
    const customersPct = Math.round((custOkCount / totalChannels) * 100);
    const overallPct = Math.round((ordersPct + productsPct + customersPct) / 3);
    return {
      connected: okCount > 0,
      ordersPct,
      productsPct,
      customersPct,
      overallPct,
      needsReauth,
      status: needsReauth ? 'needs_reauth' : (overallPct === 100 ? 'healthy' : 'partial'),
      note: needsReauth
        ? tr3(
            'Shopify müşteri yetkisi (read_customers) eksik veya yenilenmeli; müşteri senkronizasyonu doğrulanamadı.',
            'Shopify customer authorization (read_customers) is missing or expired; customer sync unverified.',
            'Shopify-Kundenautorisierung (read_customers) fehlt oder ist abgelaufen.'
          )
        : failing ? tr3(
            `${totalChannels} kanaldan ${failing} tanesinin verisi şu anda alınamadı.`,
            `Data from ${failing} of ${totalChannels} channels could not be read right now.`,
            `Daten von ${failing} der ${totalChannels} Kanäle konnten gerade nicht gelesen werden.`
          )
        : tr3('Tüm bağlı kanallar senkronize.', 'All connected channels verified.', 'Alle verbundenen Kanäle verifiziert.'),
    };
  }

  window.OPS_TRUST = {
    resolveTaxProgress,
    convertAmount,
    formatMoney,
    provenanceLabel,
    computeConnectionHealth,
    tr3,
  };
})();
