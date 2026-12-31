import { test, expect } from '@playwright/test';

// The sample store sells in TRY. Picking another display currency must convert every figure, not only swap its sign.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');
const RATES = { base: 'EUR', date: '2026-12-30', rates: { USD: 1.05, TRY: 50 } }; // the shape /api/fx answers with: per euro

async function open(page, currency, rates) {
  await page.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await page.route(`${LIVE}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
  await page.route('**/api/fx', (r) => (rates ? r.fulfill({ json: RATES }) : r.fulfill({ status: 503, json: {} })));
  await page.addInitScript((c) => { localStorage.setItem('ops-language', 'en'); localStorage.setItem('ops-currency', c); }, currency);
  await page.goto('/app.html?demo=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle?.kpis?.revenue, null, { timeout: 30_000 });
  if (rates) await page.waitForFunction(() => window.opsFx.ready());
}
const figure = (page, label) => page.locator('#exp2-root .od-kpi, #exp2-root [class*="kpi"]').filter({ hasText: label }).first();
const money = (page, value, code) => page.evaluate(([v, c]) => window.opsFx.format(v, c), [value, code]);

for (const [code, rate] of [['USD', 1.05 / 50], ['EUR', 1 / 50], ['TRY', 1]]) {
  test(`overview, profit and basket are converted to ${code}`, async ({ page }) => {
    await open(page, code, true);
    const k = await page.evaluate(() => ({ ...window.OPS_EXP2.state.bundle.kpis, cur: window.OPS_EXP2.state.bundle.currency }));
    expect(k.cur).toBe('TRY');
    await expect(figure(page, 'Revenue')).toContainText(await money(page, k.revenue * rate, code));
    await expect(figure(page, 'Orders')).toContainText(await money(page, Math.round(k.revenue / k.orders) * rate, code));
    if (code !== 'TRY') {
      const text = await page.locator('#exp2-root').innerText();
      expect(text).not.toContain(await money(page, k.revenue, code)); // the store's number with a foreign sign
      const city = await page.evaluate(() => [...document.querySelectorAll('#exp2-root svg text')].map((t) => t.textContent).join(' '));
      expect(city).not.toContain('₺');
    }
  });
}

test('without a rate the amounts keep the currency of the store', async ({ page }) => {
  await open(page, 'USD', false);
  const revenue = await page.evaluate(() => window.OPS_EXP2.state.bundle.kpis.revenue);
  await expect(figure(page, 'Revenue')).toContainText(await money(page, revenue, 'TRY'));
});

test('the goal card never adds records of different currencies', async ({ page }) => {
  await open(page, 'USD', true);
  await page.evaluate(() => {
    const snap = window.opsGetLiveProfitSnapshot;
    window.opsGetLiveProfitSnapshot = () => ({ ...(snap?.() || {}), connected: false });
    window.opsGetLedgerItems = () => [{ type: 'income', amount: 1000, currency: 'TRY' }, { type: 'expense', amount: 400, currency: 'TRY' }, { type: 'income', amount: 70, currency: 'USD' }];
    window.OPS_EXP2.navigate('progress');
    document.dispatchEvent(new Event('ops-fx-change'));
    document.dispatchEvent(new Event('ops-language-change'));
  });
  await expect(page.locator('#ops-pers-goal-val')).toContainText(await money(page, 600, 'TRY'));
  await expect(page.locator('.ops-p-goal-left')).toContainText('1 records in another currency');
});
