import { test, expect } from '@playwright/test';

// #20: a visitor without an account uses the whole product on a private, clearly labelled sample store.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');

for (const width of [390, 1440]) {
  test(`Interactive demo at ${width}px: start, use, reload, reset and leave`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, locale: 'en-US' });
    const failures = [];
    const starts = [];
    await context.route('https://fonts.g*/**', (r) => r.abort());
    await context.route(`${LIVE_API}/**`, async (route) => {
      const req = route.request();
      if (req.url().includes('/demo/session')) starts.push({ url: req.url(), auth: req.headers().authorization || '' });
      const res = await route.fetch({ url: req.url().replace(LIVE_API, API_BASE) });
      if (res.status() >= 400) failures.push(`${res.status()} ${req.method()} ${req.url().replace(LIVE_API, '')}`);
      await route.fulfill({ response: res }).catch(() => {}); // the page was left while this answer was on its way
    });
    const page = await context.newPage();
    const pageErrors = [];
    // Shopify's own App Bridge script reports a missing shop whenever the app is opened outside Shopify admin.
    page.on('pageerror', (e) => { if (!e.message.startsWith('App Bridge Next:')) pageErrors.push(e.message); });
    const ready = () => page.waitForFunction(() => !document.documentElement.classList.contains('ops-auth-locked') && document.querySelector('#exp2-demo-reset-btn'), null, { timeout: 20_000 });

    await page.goto(`${BASE_URL}/app.html?demo=1`, { waitUntil: 'domcontentloaded' });
    await ready();
    const bundle = () => page.evaluate(async (api) => (await fetch(`${api}/exp2/bundle?lang=tr`, { headers: { Authorization: `Bearer ${localStorage.getItem('ops_token')}` } })).json(), LIVE_API);
    const first = await bundle();
    expect(first.is_demo).toBe(true);
    expect(first.kpis.orders).toBeGreaterThan(1000);

    for (const view of ['brief', 'ask', 'actions', 'insights', 'progress', 'memory', 'journal', 'community', 'settings', 'overview']) {
      await page.evaluate((v) => window.OPS_EXP2.navigate(v), view);
      await page.waitForTimeout(150);
      const box = await page.evaluate(() => ({
        text: document.getElementById('exp2-root').innerText,
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      expect(box.text.length, `${view} has content`).toBeGreaterThan(80);
      expect(box.text, view).not.toMatch(/undefined|NaN|\[object/);
      expect(box.wide, `${view} fits the screen`).toBeLessThanOrEqual(1);
    }

    // OPS Circle: every control does what it says, on the visitor's own copy of the community.
    await page.evaluate(() => window.OPS_EXP2.navigate('community'));
    const posts = page.locator('#ops-circle [data-circle-post]');
    await expect(posts).toHaveCount(6);
    await page.click('.oc-start-main');
    await page.fill('#exp2-c-body', 'Bu metin beğeniden sonra da durmalı');
    await page.keyboard.press('Escape');
    await page.locator('[data-circle-react="like"]').first().click();
    await page.locator('[data-circle-follow]').first().click();
    await expect(page.locator('[data-circle-follow][aria-pressed="true"]').first()).toBeVisible();
    await page.click('.oc-start-main');
    expect(await page.inputValue('#exp2-c-body')).toBe('Bu metin beğeniden sonra da durmalı');
    await page.fill('#exp2-c-title', 'Deneme paylaşımı');
    await page.click('#exp2-c-publish-btn');
    await expect(posts).toHaveCount(7);
    await posts.filter({ hasText: 'Deneme paylaşımı' }).locator('.oc-menu summary').click();
    await page.locator('[data-circle-delete]').click();
    await page.locator('[data-circle-delete]').click();
    await expect(posts).toHaveCount(6);
    await posts.first().locator('.oc-menu summary').click();
    await posts.first().locator('[data-circle-block]').click();
    await expect(posts).toHaveCount(5);
    await page.click('[data-circle-tab="profile"]');
    await page.locator('[data-circle-unblock]').click();
    await expect(page.locator('[data-circle-unblock]')).toHaveCount(0);
    await page.click('[data-circle-tab="feed"]');
    await expect(posts).toHaveCount(6);
    await page.click('.oc-tabs [data-circle-tab="challenges"]');
    await page.locator('[data-circle-join-ch]').first().click();
    await expect(page.locator('[data-circle-join-ch][aria-pressed="true"]')).toHaveCount(1);

    // The same visitor comes back to the same store, proven by their own token and not by an address.
    await page.goto(`${BASE_URL}/app.html?demo=1`, { waitUntil: 'domcontentloaded' });
    await ready();
    expect((await bundle()).user.email).toBe(first.user.email);
    expect(starts.length).toBeGreaterThanOrEqual(2);
    expect(starts.at(-1).auth).toMatch(/^Bearer /);
    expect(starts.every((s) => !s.url.includes('existing_email'))).toBe(true);

    await Promise.all([page.waitForResponse((r) => r.url().includes('/demo/reset') && r.ok()), page.click('#exp2-demo-reset-btn')]);
    await ready();
    await page.click('#exp2-demo-exit-btn');
    await page.waitForFunction(() => document.documentElement.classList.contains('ops-auth-locked'));
    expect(failures).toEqual([]);
    expect(pageErrors).toEqual([]);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  });
}

test('A demo that cannot start says so instead of doing nothing', async ({ page }) => {
  await page.route(`${LIVE_API}/**`, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
  await page.goto(`${BASE_URL}/app.html?demo=1`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#ops-demo-error')).toBeVisible();
});
