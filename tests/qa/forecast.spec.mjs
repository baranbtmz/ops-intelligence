import { test, expect } from '@playwright/test';

// 05B1: the forecast shows its range, how it was chosen and how sure it is, in the visitor's language, and fits a phone.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');

for (const [width, lang, method, range] of [[1280, 'tr', 'Yöntem:', 'Beklenen aralık'], [320, 'en', 'Method:', 'Expected range'], [390, 'de', 'Methode:', 'Erwartete Spanne']]) {
  test(`Forecast at ${width}px in ${lang}: range, method and confidence`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    await context.route(`${LIVE_API}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE_API, API_BASE) }).catch(() => null);
      if (res) await route.fulfill({ response: res }).catch(() => {}); // the page was left while this answer was on its way
    });
    await context.addInitScript((l) => localStorage.setItem('ops-language', l), lang);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/app.html?demo=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.OPS_EXP2?.state.bundle && window.opsGetLiveProfitSnapshot?.()?.demand_forecast, null, { timeout: 30_000 });
    await page.evaluate(() => (window.goTo || window.go)('sku-profit'));
    await page.locator('[data-pr-tab="forecast"]').first().click();
    await expect(page.locator('[data-forecast-basis]')).toContainText(method);
    await expect(page.locator('[data-forecast-range]')).toHaveCount(3);
    await expect(page.locator('[data-forecast-range]').first()).toContainText(range);
    const f = await page.evaluate(() => { const d = window.opsGetLiveProfitSnapshot(); return { h: d.demand_forecast.horizons, rows: d.demand_forecast.sku_demand, skus: d.skus }; });
    for (const h of f.h) expect(h.revenue_low <= h.projected_revenue && h.projected_revenue <= h.revenue_high).toBe(true);
    for (const r of f.rows) expect(r.recommended_buy_qty).toBe(f.skus.find((s) => s.sku_key === r.sku_key).suggested_reorder_qty);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  });
}
