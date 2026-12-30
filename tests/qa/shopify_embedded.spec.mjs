import { test, expect } from '@playwright/test';

// What a Shopify reviewer sees: OPS inside a frame, opened from an English admin, never asking for a store address (2.3.1).
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';
const EMAIL = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
const SHOP = 'qa-sandbox-store.myshopify.com';

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');

async function openInFrame(browser, lang) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 }, serviceWorkers: 'block' }); // the made-up admin page must reach page.route
  await context.route('https://fonts.g*/**', (r) => r.abort());
  await context.route('https://cdn.shopify.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await context.route(`${LIVE_API}/**`, async (route) => {
    if (route.request().url().includes('/shopify/install')) return route.fulfill({ contentType: 'text/html', body: '<title>install</title>' });
    const res = await route.fetch({ url: route.request().url().replace(LIVE_API, API_BASE) });
    return route.fulfill({ response: res }).catch(() => {});
  });
  const login = await (await fetch(`${API_BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) })).json();
  const hash = new URLSearchParams({ shopify_connected: '1', embedded: '1', shop: SHOP, token: login.token || login.access_token, lang });
  const page = await context.newPage();
  await page.route(`${BASE_URL}/shopify-admin.html`, (r) => r.fulfill({ contentType: 'text/html',
    body: `<iframe name="ops" style="width:1240px;height:820px;border:0" src="${BASE_URL}/app.html#${hash}"></iframe>` }));
  await page.goto(`${BASE_URL}/shopify-admin.html`);
  await expect.poll(() => page.frame('ops')?.url() || '').toContain('app.html');
  const frame = page.frame('ops');
  await frame.waitForFunction(() => window.OPS_EXP2 && !document.documentElement.classList.contains('ops-auth-locked'));
  await frame.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'connections' }));
  return { context, page, frame };
}

test('Inside Shopify: the shop language, no store address field, and reconnecting leaves the frame', async ({ browser }) => {
  const { context, page, frame } = await openInFrame(browser, 'en');
  expect(await frame.evaluate(() => [document.documentElement.lang, localStorage.getItem('ops-language')])).toEqual(['en', 'en']);
  await expect(frame.locator('.ops-shopify-embedded-note')).toContainText('Shopify Admin');
  await expect(frame.locator('input[name="shop"]')).toBeHidden();

  await frame.getByRole('button', { name: /reconnect/i }).first().click();
  await page.waitForURL(`${LIVE_API}/shopify/install?shop=${SHOP}`);
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  await context.close();
});

test('A language the merchant chose in OPS is not replaced on the next opening', async ({ browser }) => {
  const { context, page, frame } = await openInFrame(browser, 'en');
  await frame.evaluate(() => localStorage.setItem('ops-language', 'de'));
  await page.reload();
  await expect(page.frameLocator('iframe[name="ops"]').locator('html')).toHaveAttribute('lang', 'de');
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  await context.close();
});

test('A language newly picked on the Shopify page is followed, and the sample link opens in the language it names', async ({ browser }) => {
  const { context, page, frame } = await openInFrame(browser, 'en');
  const next = frame.url().replace('lang=en', 'lang=de');
  await frame.evaluate((u) => { location.replace(u); location.reload(); }, next.includes('lang=de') ? next : `${BASE_URL}/app.html#embedded=1&shop=${SHOP}&lang=de`);
  await expect(page.frameLocator('iframe[name="ops"]').locator('html')).toHaveAttribute('lang', 'de');
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  await context.close();

  const visitor = await browser.newContext({ serviceWorkers: 'block' });
  await visitor.route(`${LIVE_API}/**`, async (route) => { const res = await route.fetch({ url: route.request().url().replace(LIVE_API, API_BASE) }); return route.fulfill({ response: res }).catch(() => {}); });
  const demo = await visitor.newPage();
  await demo.goto(`${BASE_URL}/app.html?demo=1&lang=en`, { waitUntil: 'domcontentloaded' });
  await expect(demo.locator('html')).toHaveAttribute('lang', 'en');
  await demo.waitForFunction(() => window.OPS_EXP2 && !document.documentElement.classList.contains('ops-auth-locked'));
  expect(await demo.evaluate(() => localStorage.getItem('ops-language'))).toBe('en');
  await visitor.unrouteAll({ behavior: 'ignoreErrors' });
  await visitor.close();
});

test('The plan window on the public site asks for no store address', async ({ page }) => {
  await page.goto(`${BASE_URL}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-checkout-plan="growth"]').first().click();
  const box = page.locator('.chk-box');
  await expect(box).toBeVisible();
  await expect(box.locator('input')).toHaveCount(0);
  await expect(box.locator('.chk-go')).toHaveAttribute('href', `${LIVE_API}/shopify/install?plan=growth`);
  await box.screenshot({ path: process.env.OPS_PLAN_SHOT || test.info().outputPath('plan.png') });
});
