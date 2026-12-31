import { test, expect } from '@playwright/test';
import { createHmac } from 'node:crypto';

// 07A: from the OPS page inside Shopify Admin into a browser tab of its own, and what happens when that does not work.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';
const SHOP = 'qa-sandbox-store.myshopify.com';
const ADMIN = `${API_BASE}/qa-shopify-admin.html`;

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');

const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function sessionToken() {
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ iss: `https://${SHOP}/admin`, dest: `https://${SHOP}`, aud: 'qa-shopify-key', sub: '1', nbf: now - 5, iat: now - 5, exp: now + 600 })}`;
  return `${body}.${createHmac('sha256', 'qa-shopify-secret-not-a-real-one-32b').update(body).digest('base64url')}`;
}
async function setUp(browser, { width = 1280, locale = 'en', frame = `${API_BASE}/shopify/app?shop=${SHOP}&embedded=1&locale=${locale}` } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
  await context.route('https://fonts.g*/**', (r) => r.abort());
  await context.route('https://cdn.shopify.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: `if (window.top !== window) window.shopify = { idToken: async () => ${JSON.stringify(sessionToken())} };` }));
  await context.route(`${LIVE_API}/**`, async (r) => r.fulfill({ response: await r.fetch({ url: r.request().url().replace(LIVE_API, API_BASE) }) }).catch(() => {}));
  // The server names the real site; the test serves the same files from here.
  await context.route('https://opsintelligence.org/**', async (r) => r.fulfill({ response: await r.fetch({ url: r.request().url().replace('https://opsintelligence.org', BASE_URL) }) }).catch(() => {}));
  await context.route(`${API_BASE}/shopify/app?**`, async (r) => {
    const res = await r.fetch(), headers = { ...res.headers() };
    delete headers['content-security-policy'];
    await r.fulfill({ response: res, headers });
  });
  // Playwright does not route the target of a redirect, so the page follows it by itself.
  await context.route('**/shopify/app/launch?**', async (r) => {
    const to = (await r.fetch({ url: r.request().url().replace(LIVE_API, API_BASE), maxRedirects: 0 })).headers().location;
    await r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(to)})</script>` });
  });
  const page = await context.newPage();
  await page.route(ADMIN, (r) => r.fulfill({ contentType: 'text/html', body: `<body style="margin:0"><iframe name="ops" style="width:100%;height:850px;border:0;display:block" src="${frame}"></iframe>` }));
  await page.goto(ADMIN);
  return { context, page, ops: page.frameLocator('iframe[name="ops"]'), done: async () => { await context.unrouteAll({ behavior: 'ignoreErrors' }); await context.close(); } };
}
const open = (tab) => tab.waitForFunction(() => window.OPS_EXP2 && !document.documentElement.classList.contains('ops-auth-locked'));

for (const [width, locale, words, back] of [[1280, 'en', 'Open OPS in full screen ↗', 'Back to Shopify'], [390, 'de', 'OPS im Vollbild öffnen ↗', 'Zurück zu Shopify']]) {
  test(`A tab of its own, the same store and figures, no session in the address, and a way back (${width}px, ${locale})`, async ({ browser }) => {
    const { page, ops, context, done } = await setUp(browser, { width, locale });
    await expect(ops.locator('#sh-kpis')).toHaveAttribute('aria-busy', 'false');
    await expect(ops.locator('[data-t="openFullBtn"]')).toHaveCount(1); // the way inside Shopify stays
    await expect(ops.locator('#sh-web')).toHaveText(words);
    const inside = await page.frame('ops').evaluate(() => ({ rev: window.OPS_EXP2.state.bundle.kpis.revenue, profit: window.OPS_EXP2.state.bundle.kpis.net_profit }));
    const seen = [];
    context.on('request', (r) => seen.push(r.url() + (r.headers().referer || '')));
    const [tab] = await Promise.all([context.waitForEvent('page'), ops.locator('#sh-web').click()]);
    await open(tab);
    expect(tab.url()).toBe('https://opsintelligence.org/app.html');
    expect(await tab.evaluate(() => [window.opener, document.documentElement.lang, window.opsIsEmbeddedShopify, window.OPS_HANDOVER])).toEqual([null, locale, false, undefined]);
    await expect.poll(() => tab.evaluate(() => window.OPS_EXP2.state.bundle && { rev: window.OPS_EXP2.state.bundle.kpis.revenue, profit: window.OPS_EXP2.state.bundle.kpis.net_profit })).toEqual(inside);
    await expect(tab.locator('#exp2-web-link')).toHaveText(back);
    await expect(tab.locator('#exp2-web-link')).toBeVisible();
    expect(await tab.locator('#exp2-web-link').getAttribute('href')).toBe('https://admin.shopify.com/store/qa-sandbox-store/apps/qa-shopify-key');
    expect(await tab.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(seen.filter((u) => /[?&](token|code|handover)=/.test(u))).toEqual([]);
    // Signing out there ends it, also after a refresh.
    await tab.reload(); await open(tab);
    await tab.locator('.ops-acct-trigger').first().click();
    await tab.getByRole('button', { name: /sign out|abmelden/i }).last().click();
    await tab.reload();
    await expect(tab.locator('html')).toHaveClass(/ops-auth-locked/);
    await done();
  });
}

test('A blocked tab leaves a link that works, and a refusal leaves the page inside Shopify as it was', async ({ browser }) => {
  const { page, ops, context, done } = await setUp(browser);
  await expect(ops.locator('#sh-kpis')).toHaveAttribute('aria-busy', 'false');
  await page.frame('ops').evaluate(() => { window.open = () => null; });
  await ops.locator('#sh-web').click();
  const [tab] = await Promise.all([context.waitForEvent('page'), ops.locator('.ops-web-note a').click()]);
  await open(tab);
  await context.route('**/shopify/app/web-code', (r) => r.fulfill({ status: 409, json: { detail: 'x' } }));
  await ops.locator('#sh-web').click();
  await expect(ops.locator('.ops-web-note')).toContainText('You can keep working here');
  await ops.locator('.ops-web-note button').click();
  await expect(ops.locator('.ops-web-note')).toHaveCount(0);
  await expect(ops.locator('#sh-kpis .od-kpi')).toHaveCount(4);
  await done();
});

test('A used code says so and opens nothing, not even another account that is signed in', async ({ browser }) => {
  const { context, done } = await setUp(browser);
  const d = await (await fetch(`${API_BASE}/shopify/app/web-code`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken()}` }, body: JSON.stringify({ shop: SHOP, lang: 'en', section: 'finance' }) })).json();
  const first = await context.newPage();
  await first.goto(d.url); await open(first);
  await expect.poll(() => first.evaluate(() => [window.OPS_EXP2.state.view, window.OPS_EXP2.state.insightDomain])).toEqual(['insights', 'financial']);
  const second = await context.newPage();
  await second.goto(d.url);
  await expect(second.locator('#ops-msg-login')).toContainText('expired or was already used');
  await expect(second.locator('html')).toHaveClass(/ops-auth-locked/);
  expect(second.url()).toBe('https://opsintelligence.org/app.html');
  await done();
});

test('From a page of the workspace inside Shopify the new tab opens on that page', async ({ browser }) => {
  const { page, ops, context, done } = await setUp(browser);
  await expect(ops.locator('#sh-kpis')).toHaveAttribute('aria-busy', 'false');
  await page.frame('ops').evaluate(() => window.openOpsDashboard('inventory')).catch(() => {});
  await expect.poll(() => page.frame('ops')?.url() || '').toContain('app.html');
  const frame = page.frame('ops');
  await open(frame);
  await expect(frame.locator('#exp2-web-link')).toHaveText('Open OPS in full screen ↗');
  await expect.poll(() => frame.evaluate(() => [window.OPS_EXP2.state.view, window.OPS_EXP2.state.insightDomain])).toEqual(['insights', 'inventory']);
  const [tab] = await Promise.all([context.waitForEvent('page'), frame.locator('#exp2-web-link').click()]);
  await open(tab);
  await expect.poll(() => tab.evaluate(() => [window.OPS_EXP2.state.view, window.OPS_EXP2.state.insightDomain])).toEqual(['insights', 'inventory']);
  await frame.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'connections' }));
  await expect(frame.locator('.ops-web-open')).toBeVisible();
  await done();
});

test('Every module on the Shopify page opens the module it names', async ({ browser }) => {
  const { page, ops, done } = await setUp(browser);
  for (const [section, domain] of [['customers', 'customer'], ['sku-profit', 'product'], ['ads', 'marketing'], ['finance', 'financial']]) {
    await expect(ops.locator('#sh-kpis')).toHaveAttribute('aria-busy', 'false');
    await page.frame('ops').evaluate((s) => window.openOpsDashboard(s), section).catch(() => {});
    await expect.poll(() => page.frame('ops').evaluate(() => window.OPS_EXP2 && [window.OPS_EXP2.state.view, window.OPS_EXP2.state.insightDomain]).catch(() => null)).toEqual(['insights', domain]);
    await page.reload();
  }
  await done();
});
