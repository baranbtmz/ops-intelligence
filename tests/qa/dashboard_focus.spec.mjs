import { test, expect } from '@playwright/test';

// Experience 2.4.2, package 01: store problems in the flow of the page, one account per screen, a side panel that folds, reads that end.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const EMAIL = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
const REAL_SHOP = 'qa-sandbox-store.myshopify.com';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

// `on(path, request)` may return { status, json } to answer itself, { edit } to change the server's answer, or { wait } to hold it back.
async function open(browser, on = () => null, init = {}, size = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport: size, serviceWorkers: 'block' });
  await context.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await context.route(`${LIVE}/**`, async (route) => {
    const req = route.request(), url = req.url().replace(LIVE, API), rule = on(new URL(url).pathname, req) || {};
    if (rule.status) { await route.fulfill({ status: rule.status, json: rule.json || {}, headers: { 'access-control-allow-origin': '*' } }).catch(() => {}); return; }
    const res = await route.fetch({ url }).catch(() => null);
    if (rule.wait) await rule.wait;
    if (!res) return;
    if (!rule.edit) { await route.fulfill({ response: res }).catch(() => {}); return; }
    const json = await res.json();
    rule.edit(json);
    await route.fulfill({ response: res, json }).catch(() => {});
  });
  await context.addInitScript((kv) => {
    if (localStorage.getItem('qa-set')) return;
    Object.entries({ 'ops-language': 'tr', 'ops-theme': 'light', 'qa-set': '1', ...kv }).forEach(([k, v]) => localStorage.setItem(k, v));
  }, init);
  return context;
}
async function signIn(context) {
  const page = await context.newPage();
  await page.goto('/app.html?auth=login', { waitUntil: 'domcontentloaded' });
  await page.fill('#ops-form-login input[name="email"]', EMAIL);
  await page.fill('#ops-form-login input[name="password"]', PASSWORD);
  await page.click('#ops-form-login .ops-auth-submit');
  await page.waitForFunction(() => !document.documentElement.classList.contains('ops-auth-locked') && window.OPS_EXP2);
  return page;
}
const settled = (page) => page.waitForFunction(() => window.OPS_EXP2.state.bundle && !window.OPS_EXP2.state.loading && window.opsGetLiveProfitSnapshot() && window.opsGetConnectionSnapshot().state === 'ready', null, { timeout: 30_000 });
const go = (page, v, o) => page.evaluate(([a, b]) => window.OPS_EXP2.navigate(a, b), [v, o || {}]);
const close = async (context) => { await context.unrouteAll({ behavior: 'ignoreErrors' }); await context.close(); };

test('a store problem is a line above the figures, scrolls away, and leaves after a good sync', async ({ browser }) => {
  let broken = true;
  const context = await open(browser, (path) => (!broken ? null
    : path === '/exp2/bundle' ? { edit: (b) => { b.connected = false; b.kpis = { revenue: null, net_profit: null, margin_pct: null, orders: null, source: 'unavailable' }; } }
    : path === '/profit/overview' ? { edit: (p) => { p.connected = false; p.sync_error = 'Shopify: 503 Server Error: upstream https://internal.example/x'; } } : null));
  const page = await signIn(context);
  await settled(page);
  const line = page.locator('#exp2-root .od-sync');
  await expect(line).toBeVisible();
  await expect(line).toContainText('Mağaza verisi güncellenemedi');
  await expect(line).toContainText(REAL_SHOP);
  await expect(line).not.toContainText(/503|https:|upstream/);
  await expect(page.locator('.od-notice')).toHaveCount(0);
  expect((await line.boundingBox()).height).toBeLessThan(80);
  await expect(page.locator('#exp2-store-pill')).toContainText('Mağaza verisi alınamadı');
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
  await page.waitForTimeout(200);
  expect((await line.boundingBox()).y + (await line.boundingBox()).height).toBeLessThan(0);

  // Linked but failing is not "no store".
  await go(page, 'settings', { settingTab: 'connections' });
  await expect(page.locator('.od-shops')).toHaveAttribute('data-store-state', 'error');
  await expect(page.locator('.od-shops')).toContainText(REAL_SHOP);
  await expect(page.locator('#exp2-root')).not.toContainText(/Henüz bağlı|Tüm bağlı kanallar senkronize/);

  // Put away, it stays away on the next background sync; the header still tells the truth.
  await go(page, 'overview');
  await page.click('#exp2-sync-close');
  await page.evaluate(() => window.OPS_EXP2.refresh(false, true));
  await expect(line).toHaveCount(0);
  await expect(page.locator('#exp2-store-pill')).toContainText('Mağaza verisi alınamadı');

  // An error of something else is not wiped by a good sync.
  await page.evaluate(() => { window.OPS_EXP2.state.lastError = 'Hedef kaydedilemedi'; });
  broken = false;
  await go(page, 'settings', { settingTab: 'connections' });
  await page.click('.od-shops [data-sync-retry]');
  await expect(page.locator('.od-shops')).toHaveAttribute('data-store-state', 'ok');
  await expect(page.locator('#exp2-store-pill')).toContainText('Mağaza canlı');
  await expect(page.locator('.od-notice.bad')).toContainText('Hedef kaydedilemedi');
  await go(page, 'overview');
  await expect(line).toHaveCount(0);
  expect(await page.locator('.od-notice').evaluate((el) => getComputedStyle(el).position)).toBe('static');
  await close(context);
});

test('a demo opened in another tab does not become this tab\'s account', async ({ browser }) => {
  const context = await open(browser);
  const page = await signIn(context);
  await settled(page);
  const other = await context.newPage();
  await other.goto('/app.html?demo=1');
  await other.waitForFunction(() => window.OPS_EXP2?.state.bundle?.is_demo, null, { timeout: 30_000 });
  await page.evaluate(() => window.OPS_EXP2.refresh(false, true));
  await go(page, 'settings', { settingTab: 'connections' });
  expect(await page.evaluate(() => window.OPS_EXP2.state.bundle.is_demo)).toBe(false);
  await expect(page.locator('.od-shops')).toHaveAttribute('data-store-state', 'ok');
  await expect(page.locator('.od-account')).toContainText(EMAIL);
  await go(other, 'settings', { settingTab: 'connections' });
  await expect(other.locator('.od-shops')).toHaveAttribute('data-store-state', 'demo');
  await expect(other.locator('#exp2-root')).not.toContainText(REAL_SHOP);
  await close(context);
});

test('late connection answers never cross accounts: real, demo, back, signed out', async ({ browser }) => {
  let release, slow = '', asked = 0;
  const gate = new Promise((r) => { release = r; });
  const context = await open(browser, (path, req) => {
    if (path !== '/shopify/status' && path !== '/marketplaces/status') return null;
    const auth = req.headers().authorization;
    if (!slow) slow = auth;
    if (auth !== slow || asked >= 2) return null;
    asked += 1;
    return { wait: gate };
  });
  const page = await signIn(context);
  await expect.poll(() => asked, { timeout: 20_000 }).toBe(2);
  await page.evaluate(() => window.opsEnterDemo());
  await page.waitForFunction(() => window.OPS_EXP2.state.bundle?.is_demo, null, { timeout: 20_000 });
  await settled(page);
  release(); // the demo's own stores are on screen when the real account's answer finally lands
  await page.waitForTimeout(1500);
  await go(page, 'settings', { settingTab: 'connections' });
  const all = page.locator('#exp2-root');
  await expect(all).toContainText('Örnek mağaza');
  await expect(all).not.toContainText(REAL_SHOP);
  await expect(all).not.toContainText(EMAIL);
  const demoShop = await page.evaluate(() => window.opsGetConnectionSnapshot().stores[0].domain);

  await page.click('[data-mp-ch="trendyol"]');
  const typed = page.locator('.ops-mp-connect input').first();
  await typed.fill('half-typed');
  await page.evaluate(() => window.opsExitDemo());
  await page.waitForFunction(() => window.OPS_EXP2.state.bundle?.is_demo === false, null, { timeout: 20_000 });
  await settled(page);
  await expect(all).toContainText(REAL_SHOP);
  await expect(all).not.toContainText(demoShop);
  await expect(typed).toHaveValue('');

  await page.reload();
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle?.is_demo === false, null, { timeout: 20_000 });
  await page.evaluate(() => document.getElementById('ops-auth-switch').click());
  await expect(page.locator('html')).toHaveClass(/ops-auth-locked/);
  expect(await page.evaluate(() => [document.querySelector('main').textContent, JSON.stringify(window.opsGetConnectionSnapshot()), JSON.stringify(window.opsGetLiveProfitSnapshot())].join())).not.toContain(REAL_SHOP);
  await close(context);
});

test('unread connections are not "no store"; an account without one says so', async ({ browser }) => {
  let mode = 'unread';
  const context = await open(browser, (path) => (path === '/shopify/status' && mode === 'unread' ? { status: 500 }
    : mode !== 'none' ? null
    : path === '/shopify/status' ? { edit: (d) => { d.stores = []; d.connected_count = 0; } }
    : path === '/profit/overview' ? { edit: (p) => { p.connected = false; p.connected_channels = []; p.sync_error = ''; } }
    : path === '/exp2/bundle' ? { edit: (b) => { b.connected = false; b.onboarding.steps.forEach((s) => { s.done = false; }); } } : null));
  const page = await signIn(context);
  await page.waitForFunction(() => window.opsGetConnectionSnapshot().state === 'error', null, { timeout: 20_000 });
  await go(page, 'settings', { settingTab: 'connections' });
  await expect(page.locator('.od-shops')).toContainText('mağazan olmadığı anlamına gelmez');
  await expect(page.locator('.od-shops-plan')).toHaveCount(0);
  mode = 'none';
  await page.reload();
  await settled(page);
  await go(page, 'settings', { settingTab: 'connections' });
  await expect(page.locator('.od-shops')).toHaveAttribute('data-store-state', 'none');
  await expect(page.locator('#exp2-store-pill')).toContainText('Mağaza bağlı değil');
  await close(context);
});

test('reads end, repeat once at most, and a write is never repeated or called done', async ({ browser }) => {
  const hits = {};
  const context = await open(browser, (path, req) => {
    const m = /^\/qa-net\/(\w+)/.exec(path);
    if (!m) return null;
    hits[m[1]] = (hits[m[1]] || 0) + 1;
    if (m[1] === 'heals' && hits.heals === 2) return { status: 200, json: { ok: 1 } };
    if (m[1] === 'hangs') return { wait: new Promise(() => {}) };
    return { status: m[1] === 'denied' ? 403 : 503 };
  });
  const page = await signIn(context);
  await settled(page);
  const ask = (name, init, opts) => page.evaluate(([u, i, o]) => window.opsFetch(u, i, o).then((r) => r.status, (e) => e.code), [`${LIVE}/qa-net/${name}`, init, opts]);
  expect(await ask('heals')).toBe(200);
  expect(hits.heals).toBe(2);
  expect(await ask('down')).toBe(503);
  expect(hits.down).toBe(2);
  expect(await ask('denied')).toBe(403);
  expect(hits.denied).toBe(1);
  expect(await ask('write', { method: 'POST' })).toBe(503);
  expect(hits.write).toBe(1);
  expect(await ask('hangs', {}, { timeout: 400 })).toBe('timeout');
  expect(await ask('hangs', { method: 'POST' }, { timeout: 400 })).toBe('unconfirmed');
  expect(hits.hangs).toBe(2);

  // An analysis that fails says so and opens on the second try; the other screens stay usable meanwhile.
  let bad = true;
  await context.route(`${LIVE}/exp2/insights/tax**`, (r) => (bad ? r.fulfill({ status: 500, json: {}, headers: { 'access-control-allow-origin': '*' } }) : r.fallback()));
  await go(page, 'insights', { insightDomain: 'tax' });
  await page.locator('#exp2-insight-retry').waitFor();
  await expect(page.locator('.od-answers[aria-busy]')).toHaveCount(0);
  bad = false;
  await page.click('#exp2-insight-retry');
  await expect(page.locator('.od-answers .lead')).toBeVisible();
  await close(context);
});

test('a long first load can be stopped and asked again', async ({ browser }) => {
  let hold = true;
  const context = await open(browser, (path) => (path === '/exp2/bundle' && hold ? { wait: new Promise(() => {}) } : null));
  const page = await signIn(context);
  await page.locator('#exp2-stop-wait').click({ timeout: 15_000 });
  await expect(page.locator('.od-first-load')).toHaveCount(0);
  await expect(page.locator('.od-sync')).toContainText('Beklemeyi durdurdun');
  await expect(page.locator('#exp2-enter-demo-btn')).toHaveCount(0);
  hold = false;
  await page.click('.od-sync [data-sync-retry]');
  await expect(page.locator('.od-sync')).toHaveCount(0);
  expect(await page.evaluate(() => window.OPS_EXP2.state.bundle.connected)).toBe(true);
  await close(context);
});

for (const [width, theme] of [[1440, 'light'], [1280, 'dark']]) {
  test(`the side panel folds, stays folded and gives its room to the page, ${width}px ${theme}`, async ({ browser }) => {
    const context = await open(browser, () => null, { 'ops-theme': theme }, { width, height: 900 });
    const page = await context.newPage();
    await page.goto('/app.html?demo=1');
    await page.locator('#exp2-demo-reset-btn').waitFor({ timeout: 25_000 });
    const measure = () => page.evaluate(() => {
      const lum = (c) => { const m = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
      const aside = document.querySelector('aside'), a = lum(getComputedStyle(aside).backgroundColor), b = lum(getComputedStyle(document.body).backgroundColor), w = (s) => { const el = [...document.querySelectorAll(s)].find((x) => x.getBoundingClientRect().width > 0); return el ? el.getBoundingClientRect().width : 0; };
      return { aside: w('aside'), root: w('#exp2-root'), scene: Math.max(...[...document.querySelectorAll('#exp2-3d-slot svg')].map((x) => x.getBoundingClientRect().width)), over: document.documentElement.scrollWidth - innerWidth, tone: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), edge: getComputedStyle(aside).borderRightWidth,
        buttons: [...aside.querySelectorAll('.exp2-nav-btn')].map((x) => [x.innerText.trim() || x.textContent.trim(), x.getBoundingClientRect().height]) };
    });
    const wide = await measure();
    expect(wide.aside).toBe(240);
    expect(wide.tone).toBeGreaterThan(1.1);
    expect(wide.edge).toBe('1px');
    const toggle = page.locator('#exp2-side-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
    await page.waitForTimeout(500);
    const rail = await measure();
    expect(rail.aside).toBe(72);
    expect(rail.root).toBeGreaterThan(wide.root + 100);
    expect(rail.scene).toBeGreaterThan(wide.scene);
    expect(rail.over).toBeLessThanOrEqual(0);
    expect(rail.buttons.length).toBe(wide.buttons.length);
    expect(rail.buttons.every(([name, h]) => name && h >= 40)).toBe(true);

    await page.reload();
    await page.locator('#exp2-demo-reset-btn').waitFor({ timeout: 25_000 });
    expect((await measure()).aside).toBe(72);
    // Every destination opens from the rail, with its name beside the icon.
    for (const btn of await page.locator('aside .exp2-nav-btn').evaluateAll((els) => els.map((e) => (e.dataset.exp2Nav ? `[data-exp2-nav="${e.dataset.exp2Nav}"]` : `[data-exp2-pin-nav="${e.dataset.exp2PinNav}"]`)))) {
      const item = page.locator(`aside ${btn}`);
      await item.hover();
      await expect(page.locator('#od-tip')).toHaveText(await item.locator('span').first().textContent());
      await item.click();
      await expect(page.locator(`aside ${btn}`)).toHaveClass(/active/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), btn).toBeLessThanOrEqual(0);
    }
    await expect(page.locator('aside .exp2-side-legal a')).toHaveCount(3);
    await page.locator('#exp2-side-toggle').click();
    await page.waitForTimeout(400);
    expect((await measure()).aside).toBe(240);
    await close(context);
  });
}

test('a phone keeps its own menu, whatever was chosen for the side panel', async ({ browser }) => {
  const context = await open(browser, () => null, { ops_side_rail: '1' }, { width: 390, height: 844 });
  const page = await context.newPage();
  await page.goto('/app.html?demo=1');
  await page.locator('#exp2-demo-reset-btn').waitFor({ timeout: 25_000 });
  await page.click('[data-tabbar="menu"]');
  await expect(page.locator('aside [data-exp2-nav="memory"] span')).toBeVisible();
  await expect(page.locator('#exp2-side-toggle')).toBeHidden();
  await page.waitForTimeout(400);
  expect((await page.locator('aside').boundingBox()).width).toBe(280);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.click('aside [data-exp2-nav="memory"]');
  await expect(page.locator('body')).not.toHaveClass(/exp2-drawer-open/);
  await close(context);
});
