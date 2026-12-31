import { test, expect } from '@playwright/test';

// Plan of 31 December, 07B: four packages everywhere, Growth recommended, nothing squeezed or cut off.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

const columns = (grid) => grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
const clipped = (page, scope) => page.locator(`${scope} :is(h3, .price, .ops-plan-price, li, button, a.btn, th, td)`).evaluateAll((e) => e.filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent.trim().slice(0, 40)));
const noOverflow = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

for (const [width, lang, site, app] of [[1440, 'tr', 4, 2], [768, 'en', 2, 2], [390, 'de', 1, 1]]) {
  test(`package cards on the site and in the app, ${width}px ${lang}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await page.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
    await page.route(`${LIVE}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
      if (res) await route.fulfill({ response: res }).catch(() => {});
    });
    await page.addInitScript((l) => localStorage.setItem('ops-language', l), lang);

    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    const cards = page.locator('#pricing .price-card');
    await expect(cards).toHaveCount(4);
    expect(await cards.evaluateAll((e) => e.map((x) => x.dataset.plan))).toEqual(['free', 'starter', 'growth', 'scale']);
    expect((await cards.locator('.price').allInnerTexts()).map((x) => x.match(/\$\d+/)[0])).toEqual(['$0', '$19', '$49', '$99']);
    await expect(page.locator('#pricing .featured')).toHaveAttribute('data-plan', 'growth');
    await expect(cards.first().locator('a.btn')).toHaveAttribute('href', 'app.html?auth=register'); // free never opens a checkout
    await expect(cards.first().locator('[data-checkout-plan]')).toHaveCount(0);
    expect(await columns(page.locator('#pricing .pricing-grid'))).toBe(site);
    const table = page.locator('#pricing .plan-compare');
    await table.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(table.locator('tbody tr').first()).toBeVisible();
    expect(await clipped(page, '#pricing')).toEqual([]);
    await noOverflow(page);

    await page.goto('/app.html?demo=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
    await page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'billing' }));
    const grid = page.locator('.ops-plans-grid');
    await expect(grid.locator('.ops-plan-card')).toHaveCount(4);
    await expect(grid).toBeVisible();
    await expect.poll(() => columns(grid), { message: 'columns in the app' }).toBe(app); // the section moves into Settings after the first paint
    await page.locator('.ops-plans-wrap .plan-compare summary').click();
    expect(await clipped(page, '.ops-plans-wrap')).toEqual([]);
    const low = await grid.locator('button, a').evaluateAll((e) => e.filter((x) => x.getBoundingClientRect().height < 43.5).length);
    expect(low).toBe(0);
    await noOverflow(page);
  });
}
