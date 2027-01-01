import { test, expect } from '@playwright/test';

// Experience 2.4.2, package 02: Settings names every store once, says one true thing about it, and the sample store never acts on a real one.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const EMAIL = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
const REAL_SHOP = 'qa-sandbox-store.myshopify.com';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

// `on(path)` may return { edit } to change the server's answer, { status, json } to answer itself, or { hold } to never answer.
async function open(browser, on = () => null, { width = 1440, lang = 'tr', theme = 'light', demo = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  const writes = [];
  await context.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await context.route(`${LIVE}/**`, async (route) => {
    const req = route.request(), url = req.url().replace(LIVE, API), path = new URL(url).pathname, rule = on(path, req) || {};
    if (req.method() !== 'GET') writes.push(`${req.method()} ${path}`);
    if (rule.hold) return;
    if (rule.status) { await route.fulfill({ status: rule.status, json: rule.json || {}, headers: { 'access-control-allow-origin': '*' } }).catch(() => {}); return; }
    const res = await route.fetch({ url }).catch(() => null);
    if (!res) return;
    if (!rule.edit) { await route.fulfill({ response: res }).catch(() => {}); return; }
    const json = await res.json();
    rule.edit(json);
    await route.fulfill({ response: res, json }).catch(() => {});
  });
  await context.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
  const page = await context.newPage();
  await page.goto(demo ? '/app.html?demo=1' : '/app.html?auth=login', { waitUntil: 'domcontentloaded' });
  if (!demo) {
    await page.fill('#ops-form-login input[name="email"]', EMAIL);
    await page.fill('#ops-form-login input[name="password"]', PASSWORD);
    await page.click('#ops-form-login .ops-auth-submit');
  }
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
  await page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'connections' }));
  return { context, page, writes, card: page.locator('.od-shops') };
}
const close = async (context) => { await context.unrouteAll({ behavior: 'ignoreErrors' }); await context.close(); };
const oneMain = async (card) => expect(card.locator('.od-shops-head .exp2-btn-primary')).toHaveCount(1);
const timesShown = (page, text) => page.evaluate((t) => document.getElementById('exp2-root').innerText.split(t).length - 1, text);

for (const [width, lang, theme] of [[1440, 'tr', 'light'], [390, 'en', 'dark'], [390, 'de', 'light']]) {
  test(`a connected store is named once with one main action, ${width}px ${lang}`, async ({ browser }) => {
    const { context, page, card } = await open(browser, () => null, { width, lang, theme });
    await expect(card).toHaveAttribute('data-store-state', 'ok');
    await expect(card.locator('.od-shop-list > li')).toHaveCount(1);
    await expect(card.locator('.od-state')).toHaveText({ tr: 'Bağlı', en: 'Connected', de: 'Verbunden' }[lang]);
    await oneMain(card);
    expect(await timesShown(page, REAL_SHOP)).toBe(1);
    // Codes only behind "technical details".
    expect(await page.locator('.od-set-body').innerText()).not.toMatch(/read_\w+|OAuth|\bAPI\b|undefined|NaN|SKU/);
    await card.locator('details summary').click();
    await expect(card.locator('details p')).toContainText('read_orders');
    // The plan line agrees with the server.
    const quota = await page.evaluate(() => window.opsGetConnectionSnapshot().channelQuota.max_stores);
    await expect(card.locator('.od-shops-plan')).toContainText(String(quota));
    // Every platform opens its own form.
    for (const ch of await page.locator('[data-mp-ch]').evaluateAll((e) => e.map((x) => x.dataset.mpCh))) {
      await page.click(`[data-mp-ch="${ch}"]`);
      await expect(page.locator(ch === 'shopify' ? '.ops-connect' : '.ops-mp-connect')).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await card.locator('[data-shop-act="plans"]').click();
    await expect(page.locator('[data-set-tab="billing"]')).toHaveAttribute('aria-current', 'page');
    await close(context);
  });
}

test('no store, missing permission, failed sync and loading each say their own thing', async ({ browser }) => {
  let mode = 'none';
  const { context, page, card } = await open(browser, (path) => {
    if (mode === 'none') {
      return path === '/shopify/status' ? { edit: (d) => { d.stores = []; } }
        : path === '/profit/overview' ? { edit: (p) => { p.connected = false; p.connected_channels = []; p.sync_error = ''; } }
        : path === '/exp2/bundle' ? { edit: (b) => { b.connected = false; b.onboarding.steps.forEach((s) => { s.done = false; }); } } : null;
    }
    if (mode === 'reauth') return path === '/shopify/status' ? { edit: (d) => { d.stores.forEach((s) => { s.needs_reauth = true; s.customers_auth_ok = false; }); } } : path === '/shopify/connect/start' ? { status: 503 } : null;
    if (mode === 'error') return path === '/profit/overview' ? { edit: (p) => { p.connected = false; p.sync_error = 'Shopify: 503 upstream'; } } : path === '/exp2/bundle' ? { edit: (b) => { b.connected = false; } } : null;
    if (mode === 'loading') return /shopify\/status|marketplaces\/status|profit\/overview/.test(path) ? { hold: true } : path === '/exp2/bundle' ? { edit: (b) => { b.connected = false; b.onboarding.steps.forEach((s) => { s.done = false; }); } } : null;
    return null;
  });
  await expect(card).toHaveAttribute('data-store-state', 'none');
  await expect(card.locator('.od-shop-list')).toHaveCount(0);
  await oneMain(card);
  await card.locator('.exp2-btn-primary').click();
  // Shopify requirement 2.3.1: the way in is Shopify's own admin and a code, never a typed address.
  await expect(page.locator('.ops-connect [data-shopify-open]')).toBeFocused();
  await expect(page.locator('.ops-connect [data-shopify-open]')).toHaveAttribute('href', 'https://admin.shopify.com');
  await expect(page.locator('#connections input[name="shop"], .ops-connect input')).toHaveCount(0);
  await page.click('.ops-connect [data-shopify-code]');
  await expect(page.locator('.od-join output')).toHaveText(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/);
  await expect(page.locator('#exp2-root')).not.toContainText(REAL_SHOP);

  const reopen = async (next) => {
    mode = next;
    await page.reload();
    await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
    await page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'connections' }));
  };
  await reopen('reauth');
  await expect(card).toHaveAttribute('data-store-state', 'reauth');
  await expect(card.locator('.od-state')).toHaveText('İzin yenilenmeli');
  await expect(card.locator('.od-reads .no')).toHaveCount(1);
  await expect(page.locator('#exp2-store-pill')).toContainText('izni yenilenmeli');
  await oneMain(card);
  const asked = page.waitForRequest((r) => r.url().endsWith('/shopify/connect/start') && r.method() === 'POST');
  await card.locator('.exp2-btn-primary').click();
  expect((await asked).postDataJSON().shop).toBe(REAL_SHOP);
  await expect(page.locator('.ops-account-state.err')).toBeVisible(); // a permission page that did not open is not shown as done

  await reopen('error');
  await expect(card).toHaveAttribute('data-store-state', 'error');
  await expect(card.locator('.od-state')).toHaveText('Veri alınamıyor');
  await expect(card).not.toContainText(/503|upstream/);
  await oneMain(card);

  await reopen('loading');
  await expect(card).toHaveAttribute('data-store-state', 'checking');
  await expect(card.locator('.od-shop-list, .exp2-btn')).toHaveCount(0);
  await close(context);
});

test('ending a marketplace connection asks once more, then tells the server', async ({ browser }) => {
  let there = true;
  const mp = { id: 'qa-mp', channel: 'trendyol', channel_name: 'Trendyol', store_label: 'QA Trendyol', store_identifier: '1', status: 'connected', credential_hint: 'Seller #1', currency: 'TRY', last_orders_count: 12, last_products_count: 3, last_synced_at: '2026-12-01T10:00:00Z' };
  const { context, page, card, writes } = await open(browser, (path, req) => {
    if (path === '/marketplaces/status') return { edit: (d) => { d.stores = there ? [mp] : []; } };
    if (path === '/marketplaces/qa-mp' && req.method() === 'DELETE') { there = false; return { status: 200, json: { success: true } }; }
    return null;
  });
  const row = card.locator('.od-shop-list > li').filter({ hasText: 'QA Trendyol' });
  await expect(row).toContainText('12 sipariş, 3 ürün');
  await row.locator('[data-shop-act="ask-drop"]').click();
  await row.locator('[data-shop-act="keep"]').click();
  expect(writes.filter((x) => x.startsWith('DELETE'))).toEqual([]);
  await row.locator('[data-shop-act="ask-drop"]').click();
  await row.locator('[data-shop-act="drop"]').click();
  await expect(row).toHaveCount(0);
  expect(writes.filter((x) => x.startsWith('DELETE'))).toEqual(['DELETE /marketplaces/qa-mp']);
  await expect(page.locator('.ops-account-state')).toContainText('kaldırıldı');
  await close(context);
});

for (const [width, lang] of [[1440, 'tr'], [390, 'de']]) {
  test(`the sample store says so on every screen and starts nothing real, ${width}px ${lang}`, async ({ browser }) => {
    const { context, page, card, writes } = await open(browser, () => null, { width, lang, demo: true });
    await expect(card).toHaveAttribute('data-store-state', 'demo');
    await expect(card.locator('.od-shop-list > li')).toHaveCount(2);
    await expect(card.locator('.od-shops-plan')).toHaveCount(0);
    const before = writes.length, dialog = page.locator('#ops-mp-guide-dialog');
    const guided = async (press) => { await press(); await expect(dialog.locator('.ops-demo-guide')).toBeVisible(); await dialog.locator('[data-demo-stay]').click(); await expect(dialog).toBeHidden(); };
    for (const act of ['connect', 'analyze', 'reconnect', 'analyze-mp', 'ask-drop']) await guided(() => card.locator(`[data-shop-act="${act}"]`).first().click());
    await guided(() => page.click('.ops-connect [data-shopify-open]'));
    await guided(() => page.click('.ops-connect [data-shopify-code]'));
    expect(writes.slice(before).filter((x) => /shopify|marketplaces|analysis|payments/.test(x))).toEqual([]);
    for (const [view, opts] of [['overview'], ['brief'], ['ask'], ['actions'], ['insights', { insightDomain: 'financial' }], ['progress'], ['memory'], ['journal'], ['community'], ['settings', { settingTab: 'billing' }]]) {
      await page.evaluate(([v, o]) => window.OPS_EXP2.navigate(v, o), [view, opts || {}]);
      await expect(page.locator('.exp2-demo-banner'), view).toBeVisible();
      await expect(page.locator('#exp2-demo-exit-btn'), view).toBeVisible();
      // The sentence is readable: at most three lines, and no button on top of it.
      expect(await page.evaluate(() => { const t = document.querySelector('.exp2-demo-banner p').getBoundingClientRect(), b = document.querySelector('.exp2-demo-actions').getBoundingClientRect(); return t.height > 10 && t.height <= 66 && (b.top >= t.bottom - 1 || b.left >= t.right - 1); }), view).toBe(true);
      await expect(page.locator('#exp2-root'), view).not.toContainText(REAL_SHOP);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), view).toBeLessThanOrEqual(0);
    }
    await close(context);
  });
}

test('the customer tick follows the last read, not the permission, and a saved connection is no sync', async ({ browser }) => {
  const read = (customers, customers_count) => ({ domain: REAL_SHOP, at: '2026-12-31T08:14:00Z', customers, customers_count });
  let answer = read('counts_only', 3);
  const { context, page, card } = await open(browser, (path) => path === '/profit/overview' ? { edit: (p) => { p.shopify_read = answer; } }
    : path === '/shopify/status' ? { edit: (d) => { d.stores.forEach((s) => { s.last_synced_at = ''; s.updated_at = '2026-12-31T05:00:00Z'; }); } } : null);
  const reopen = async (next) => {
    answer = next;
    await page.reload();
    await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
    await page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'connections' }));
  };
  const people = card.locator('.od-reads > span').filter({ hasText: 'Müşteri sayıları' });
  await expect(people).toHaveClass('yes');
  await expect(people).toHaveText('Müşteri sayıları: 3');
  const at = await page.evaluate(() => new Date('2026-12-31T08:14:00Z').toLocaleString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
  await expect(card.locator('.od-shop-top small')).toContainText(at);
  await reopen(read('refused', null));
  await expect(people).toHaveClass('no');
  await expect(people).toContainText('okunamıyor');
  await reopen(null);
  await expect(people).toHaveClass('wait');
  await expect(people).toContainText('henüz okunmadı');
  await expect(card.locator('.od-shop-top small')).not.toContainText('Son eşitleme');
  await close(context);
});

test('all orders and orders not refunded are shown apart', async ({ browser }) => {
  const { context, page } = await open(browser, (path) => path === '/exp2/bundle' ? { edit: (b) => { Object.assign(b.kpis, { orders: 3, total_orders: 4, gift_card_orders: 1, revenue: 2324 }); } } : null);
  await page.evaluate(() => window.OPS_EXP2.navigate('overview'));
  const cell = page.locator('.od-kpi').filter({ hasText: 'Sipariş' }).first();
  await expect(cell.locator('.exp2-kpi-val')).toHaveText('4');
  await expect(cell).toContainText('İade edilmemiş: 3');
  await expect(cell).toContainText('Yalnız hediye kartı: 1');
  await expect(cell).toContainText('1.162'); // the basket leaves out the order that holds only a gift card
  await close(context);
});
