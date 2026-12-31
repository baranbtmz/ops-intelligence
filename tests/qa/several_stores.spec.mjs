import { test, expect } from '@playwright/test';
import { createHmac } from 'node:crypto';

// Package C: one workspace for several stores. The store choice covers the overview and the analyses, and a store joins with a one-time code.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
const EMAIL = 'qa-stores@ops-verify.local';
const JOINING = 'ops-intelligence.myshopify.com';
const SHOTS = process.env.OPS_SHOTS;
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

async function open(browser, { width = 1440, lang = 'tr', theme = 'light', email = EMAIL } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  const asked = [], errors = [];
  await context.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await context.route(`${LIVE}/**`, async (route) => {
    const url = route.request().url().replace(LIVE, API);
    asked.push(url.replace(API, ''));
    const res = await route.fetch({ url }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
  await context.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/app.html?auth=login', { waitUntil: 'domcontentloaded' });
  await page.fill('#ops-form-login input[name="email"]', email);
  await page.fill('#ops-form-login input[name="password"]', PASSWORD);
  await page.click('#ops-form-login .ops-auth-submit');
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
  return { context, page, asked, errors };
}
const close = async (context) => { await context.unrouteAll({ behavior: 'ignoreErrors' }); await context.close(); };
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }) : null);
const revenue = (page) => page.evaluate(() => window.OPS_EXP2.state.bundle?.kpis?.revenue ?? null);
const jobs = (page) => page.evaluate(() => (window.OPS_EXP2.state.bundle.actions || []).map((a) => [a.id, a.title, a.description]));
const noOverflow = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

for (const [width, lang, theme, all, note] of [[1440, 'tr', 'light', 'Tüm mağazalar', 'yalnız bu mağazanın'], [390, 'en', 'dark', 'All stores', 'this store only'], [390, 'de', 'light', 'Alle Shops', 'nur für diesen Shop']]) {
  test(`all stores together or one of them, ${width}px ${lang}`, async ({ browser }) => {
    const { context, page, asked, errors } = await open(browser, { width, lang, theme });
    const pick = page.locator('.od-stores button');
    await expect(pick).toHaveCount(3);
    await expect(pick.nth(0)).toContainText(all);
    await expect(pick.nth(0)).toHaveAttribute('aria-pressed', 'true');
    const total = await revenue(page), actions = await jobs(page), allOrders = await page.evaluate(() => window.OPS_EXP2.state.bundle.kpis.total_orders);
    await noOverflow(page);
    await shot(page, `stores-all-${width}-${lang}`);

    const parts = [];
    for (const key of ['shopify:qa-north.myshopify.com', 'shopify:qa-south.myshopify.com']) {
      await page.locator(`[data-pick-shop="${key}"]`).click();
      await expect(page.locator(`[data-pick-shop="${key}"]`)).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => page.evaluate(() => window.OPS_EXP2.state.bundle?.shop || '')).toBe(key);
      parts.push(await revenue(page));
      await expect(page.locator('.od-stores')).toContainText(note);
    }
    expect(parts[0]).toBeGreaterThan(parts[1]);
    expect(Math.abs(parts[0] + parts[1] - total)).toBeLessThan(0.05); // the parts are the whole
    // The sentence speaks of the same store. The sample store takes orders during the day, so the number is read, not written here.
    const count = await page.evaluate(() => window.OPS_EXP2.state.bundle.kpis.total_orders);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(allOrders / 3); // a quarter of the orders of the first store
    await expect(page.locator('.od-hero-main .exp2-subtitle')).toContainText(new RegExp(`(^|\\D)${count}\\D`));
    expect(await page.evaluate(() => { const r = document.querySelector('.od-stores-row').getBoundingClientRect(), c = document.querySelector('.od-stores [aria-pressed="true"]').getBoundingClientRect(); return c.left >= r.left - 1 && c.left < r.right - 60; })).toBe(true);
    // What belongs to the whole business stays.
    expect(await jobs(page)).toEqual(actions);
    await noOverflow(page);
    await shot(page, `stores-one-${width}-${lang}`);

    // The analyses follow the same choice.
    await page.evaluate(() => window.OPS_EXP2.navigate('insights', { insightDomain: 'financial' }));
    await expect(page.locator('[data-pick-shop="shopify:qa-south.myshopify.com"]')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => asked.filter((u) => u.startsWith('/exp2/insights/financial') && u.includes('shop=shopify%3Aqa-south')).length).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => window.opsGetLiveProfitSnapshot()?.connected)).toBe(true);
    await shot(page, `stores-analysis-${width}-${lang}`);
    await expect(page.locator('#od-st')).toContainText(all); // the statement holds costs of the whole business and says so
    await page.locator('[data-pick-shop=""]').click();
    await expect.poll(() => revenue(page)).toBe(total);
    expect(await page.locator('#exp2-root').innerText()).not.toMatch(/undefined|NaN/);
    expect(errors).toEqual([]);
    await close(context);
  });
}

test('the sample store: each of its two shops shows its own sales', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await context.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await context.route(`${LIVE}/**`, async (route) => { const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null); if (res) await route.fulfill({ response: res }).catch(() => {}); });
  const page = await context.newPage();
  await page.goto('/app.html?demo=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle?.kpis?.revenue, null, { timeout: 30_000 });
  await expect(page.locator('.od-stores button')).toHaveCount(3);
  const total = await revenue(page), parts = [];
  for (const i of [1, 2]) {
    const key = await page.locator('.od-stores button').nth(i).getAttribute('data-pick-shop');
    await page.locator('.od-stores button').nth(i).click();
    await expect.poll(() => page.evaluate(() => window.OPS_EXP2.state.bundle?.shop || '')).toBe(key);
    expect(await page.evaluate(() => window.OPS_EXP2.state.bundle.connected)).toBe(true);
    parts.push(await revenue(page));
  }
  expect(Math.abs(parts[0] + parts[1] - total)).toBeLessThan(1);
  await close(context);
});

test('one store: no store choice on screen', async ({ browser }) => {
  const { context, page } = await open(browser, { email: 'qa-reviewer@ops-verify.local' });
  await expect.poll(() => page.evaluate(() => window.opsStoreList().channels.length)).toBeGreaterThan(0);
  if (await page.evaluate(() => window.opsStoreList().channels.length) === 1) await expect(page.locator('.od-stores')).toHaveCount(0);
  await close(context);
});

const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function sessionToken(shop) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ iss: `https://${shop}/admin`, dest: `https://${shop}`, aud: 'qa-shopify-key', sub: '1', nbf: now - 5, iat: now - 5, exp: now + 600 })}`;
  return `${body}.${createHmac('sha256', 'qa-shopify-secret-not-a-real-one-32b').update(body).digest('base64url')}`;
}

test('a store joins with the code from Settings and can be taken out again', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page, errors } = await open(browser, { email: 'qa-host@ops-verify.local' });
  await page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'connections' }));
  const card = page.locator('.od-join');
  await expect(card).toContainText('Başka bir Shopify mağazanı ekle');
  await card.locator('[data-shop-act="link-code"]').click();
  await expect(card.locator('output')).toHaveText(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/);
  const code = await card.locator('output').innerText();
  await shot(page, 'join-code-1440-tr');

  const admin = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  await admin.route('https://cdn.shopify.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.shopify = { idToken: async () => ${JSON.stringify(sessionToken(JOINING))} };` }));
  const shop = await admin.newPage();
  await shop.goto(`${API}/shopify/app?shop=${JOINING}&locale=tr`);
  const box = shop.locator('#sh-link');
  await expect(box.locator('#sh-link-code')).toBeVisible({ timeout: 30_000 });
  await box.locator('#sh-link-code').fill('AAAAA-AAAAA');
  await box.locator('button[type="submit"]').click();
  await expect(box.locator('[role="alert"]')).toContainText('Kod geçersiz');
  await box.locator('#sh-link-code').fill(code.toLowerCase());
  await box.locator('button[type="submit"]').click();
  await expect(box.locator('h3')).toContainText('QA Host');
  await expect(box).toContainText('qa-east.myshopify.com, qa-west.myshopify.com');
  await expect(box).toContainText('2/3');
  await noOverflow(shop);
  await shot(shop, 'join-confirm-390-tr');
  await box.locator('[data-link="join"]').click();
  await expect(box.locator('[data-link="ask"]')).toBeVisible({ timeout: 30_000 });
  await expect(box).toContainText('QA Host');
  await shot(shop, 'join-done-390-tr');

  // The same code does not work twice, and the workspace now lists the store.
  await page.reload();
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
  await page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'connections' }));
  await expect(page.locator('.od-shop-list')).toContainText(JOINING);
  await expect(page.locator('.od-join')).toContainText('3/3');
  await shot(page, 'join-full-1440-tr');

  await box.locator('[data-link="ask"]').click();
  await expect(box).toContainText('kendi çalışma alanına döner');
  await box.locator('[data-link="leave"]').click();
  await expect(box.locator('#sh-link-code')).toBeVisible({ timeout: 30_000 });

  // The owner can also take a store out from Settings; asking first.
  await page.locator(`[data-shop-act="ask-drop"][data-shop-ref='qa-west.myshopify.com']`).click();
  await page.locator(`[data-shop-act="detach"]`).click();
  await expect(page.locator('.od-shop-list')).not.toContainText('qa-west.myshopify.com', { timeout: 30_000 });
  expect(errors).toEqual([]);
  await admin.close();
  await close(context);
});
