import { test, expect } from '@playwright/test';

// #15, E241-07, E241-09: every analysis is one tap away, says its period, currency and source, and its drawing matches the engine.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

const TECHNICAL = /\bundefined\b|\bnull\b|\bNaN\b|COGS|WAPE|[Ww]alk-forward|[Dd]eterministi|OAuth|read_customers|\bROP\b|RFM|ABC Inventory|-SERUM-|\{|\d{4}-\d{2}-\d{2}/;
const DOMAINS = ['financial', 'tax', 'reports', 'marketing', 'customer', 'market', 'product', 'inventory', 'forecasting', 'simulator'];

for (const [width, lang] of [[1440, 'tr'], [390, 'en'], [320, 'de']]) {
  test(`insights, ${width}px ${lang}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height: 900 });
    await page.route('https://cdn.shopify.com/**', (r) => r.abort());
    await page.route(`${LIVE}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
      if (res) await route.fulfill({ response: res }).catch(() => {});
    });
    await page.addInitScript((l) => localStorage.setItem('ops-language', l), lang);
    await page.goto('/app.html?demo=1');
    await page.locator('#exp2-demo-reset-btn').waitFor({ timeout: 25_000 });
    await page.waitForFunction(() => window.opsGetLiveProfitSnapshot?.()?.skus?.length > 0);

    for (const dom of DOMAINS) {
      await page.evaluate((d) => window.OPS_EXP2.navigate('insights', { insightDomain: d }), dom);
      // A wide screen shows all eleven; a phone shows the open area and gets to the others through it.
      await expect(page.locator('[data-ins-tab]:visible')).toHaveCount(width > 1000 ? 11 : await page.locator('.od-cluster.active [data-ins-tab]').count());
      await expect(page.locator('[data-ins-tab][aria-current="page"]')).toBeVisible();
      await expect(page.locator('.od-answers .lead')).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('.od-answers .exp2-btn-primary')).toHaveCount(1);
      await expect(page.locator('.od-chart-meta').first()).toBeVisible();
      await page.locator('.od-answers > details > summary').click();
      const read = await page.locator('.od-insight').innerText();
      expect(read, dom).not.toMatch(TECHNICAL);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), dom).toBeLessThanOrEqual(0);
    }

    const go = (d) => page.evaluate((x) => window.OPS_EXP2.navigate('insights', { insightDomain: x }), d);
    // One sale: what the costs take and what is left add up to the average price, for the product that was picked.
    await go('product');
    await page.locator('#exp2-unit-sku').selectOption({ index: 1 });
    const want = await page.evaluate(() => {
      const s = window.opsGetLiveProfitSnapshot().skus.filter((x) => x.units_sold > 0)[1];
      return { parts: [s.total_cogs, s.shipping_alloc, s.gateway_alloc, s.net_profit].map((v) => v / s.units_sold), price: s.gross_revenue / s.units_sold, key: s.sku_key };
    });
    expect(want.parts.reduce((a, b) => a + b, 0)).toBeCloseTo(want.price, 1);
    await expect(page.locator('#exp2-unit-sku')).toHaveValue(want.key);
    const shown = await page.evaluate(() => [...document.querySelectorAll('.od-unit-list dd')].map((e) => window.opsReadAmount(e.textContent.replace(/[^\d.,-]/g, ''))));
    shown.forEach((v, i) => expect(Math.abs(v - want.parts[i])).toBeLessThan(0.51));

    // Stock: the product that runs out first leads the list, with a quantity only where a pace is known.
    await go('inventory');
    const days = await page.evaluate(() => window.opsGetLiveProfitSnapshot().skus.map((s) => ({ t: s.title, d: s.inventory <= 0 ? 0 : s.days_of_stock_left })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9)));
    await expect(page.locator('.od-lasts li b')).toHaveText(days.slice(0, 8).map((x) => x.t));

    // Long tables open on demand; nothing is removed and the search still finds a hidden row.
    await go('customer');
    const rows = page.locator('#customers table').first().locator('tbody tr');
    const more = page.locator('#customers .od-table-more').first();
    await expect(more).toBeVisible({ timeout: 15_000 });
    const total = await rows.count();
    expect(total).toBeGreaterThan(10);
    await expect(rows.filter({ visible: true })).toHaveCount(10);
    await more.click();
    await expect(rows.filter({ visible: true })).toHaveCount(total);
    await more.click();
    const last = (await rows.nth(total - 1).locator('strong').first().textContent()).trim();
    await page.locator('#ops-cust-toolbar input').fill(last);
    await expect(rows.filter({ visible: true }).first()).toContainText(last);

    // The links lead to their part of the page.
    const link = page.locator('#exp2-page-parts button').last(), name = (await link.innerText()).trim();
    await link.click();
    await expect(page.locator('#exp2-legacy-slot :focus')).toContainText(name);

    // The report opens as a file from its first page.
    await go('reports');
    const file = page.waitForEvent('download', { timeout: 30_000 });
    await page.locator('[data-report-dl="xlsx"]').click();
    expect((await file).suggestedFilename()).toMatch(/\.xlsx$/);
  });
}
