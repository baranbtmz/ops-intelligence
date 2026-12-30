import { test, expect } from '@playwright/test';

// An answer that was asked for by one account must never be shown to the next one, however late it arrives.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';
const EMAIL = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');

test('Late answers for the previous account are dropped and the new account gets its own figures', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  await context.route('https://fonts.g*/**', (r) => r.abort());
  let first = '', asked = 0, late = 0;
  await context.route(`${LIVE_API}/**`, async (route) => {
    const req = route.request(), auth = req.headers().authorization || '';
    const slow = /\/(profit|ads|tax)\/overview|\/exp2\/insights\//.test(req.url());
    if (slow && !first) first = auth;
    if (slow && auth === first) asked += 1;
    const res = await route.fetch({ url: req.url().replace(LIVE_API, API_BASE) });
    if (slow && auth === first) { await new Promise((f) => setTimeout(f, 5000)); late += 1; }
    await route.fulfill({ response: res }).catch(() => {});
  });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/app.html?auth=login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#ops-form-login input[name="email"]', EMAIL);
  await page.fill('#ops-form-login input[name="password"]', PASSWORD);
  await page.click('#ops-form-login .ops-auth-submit');
  await page.waitForFunction(() => !document.documentElement.classList.contains('ops-auth-locked') && Boolean(window.OPS_EXP2));
  await page.evaluate(() => window.OPS_EXP2.navigate('insights', { insightDomain: 'financial' }));
  await expect.poll(() => asked, { timeout: 20_000 }).toBeGreaterThanOrEqual(3); // the first account's requests are now on their way
  await page.evaluate(() => window.opsEnterDemo());
  await page.waitForFunction(() => window.OPS_EXP2.state.bundle?.is_demo, null, { timeout: 20_000 });
  await expect.poll(() => late, { timeout: 20_000 }).toBeGreaterThanOrEqual(3);
  await page.waitForTimeout(2000);

  const seen = await page.evaluate(async (api) => {
    const own = await (await fetch(`${api}/profit/overview?refresh=0`, { headers: { Authorization: `Bearer ${localStorage.getItem('ops_token')}` } })).json();
    const shown = window.opsGetLiveProfitSnapshot();
    return { shown: shown && [shown.pnl.net_sales, shown.pnl.total_cogs, shown.pnl.net_profit], own: [own.pnl.net_sales, own.pnl.total_cogs, own.pnl.net_profit],
      sales: window.OPS_EXP2.state.bundle.kpis.revenue };
  }, LIVE_API);
  expect(seen.shown).toEqual(seen.own);
  expect(seen.shown[0]).toBe(seen.sales);
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  await context.close();
});
