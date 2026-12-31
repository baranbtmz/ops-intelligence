import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// 05B2: suppliers, a budget and the purchase plan, in a demo workspace of its own.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

for (const [width, lang, theme, noBudget] of [[1440, 'tr', 'light', 'Bütçen'], [320, 'de', 'dark', 'Ihr Budget']]) {
  test(`purchase plan follows budget and supplier, ${width}px ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
    await page.route(`${LIVE}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
      if (res) await route.fulfill({ response: res }).catch(() => {}); // the page was left while this answer was on its way
    });
    await page.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
    await page.goto('/app.html?demo=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.OPS_EXP2?.state.bundle && window.opsGetLiveProfitSnapshot?.()?.skus, null, { timeout: 30_000 });
    await page.evaluate(() => window.OPS_EXP2.navigate('insights', { insightDomain: 'inventory' }));
    const box = page.locator('#od-sup');
    await expect(box.locator('.od-sup-facts')).toContainText(noBudget, { timeout: 15_000 });
    const change = async (method, act) => { const [res] = await Promise.all([page.waitForResponse((r) => r.url().includes('/exp2/supply/') && r.request().method() === method), act()]); expect(res.status()).toBe(200); return (await res.json()).plan; };

    await box.locator('#od-sup-settings > summary').click();
    await page.fill('#od-sup-budget', '20000');
    const tight = await change('POST', () => page.press('#od-sup-budget', 'Enter'));
    expect(tight.over_budget && tight.total <= 20000 && tight.total > 0).toBe(true);
    await page.fill('#od-sup-budget', '');
    const open = await change('POST', () => page.press('#od-sup-budget', 'Enter'));
    expect(open.budget).toBeNull();
    await expect(box.locator('.od-sup-facts')).not.toContainText(noBudget);

    await box.locator('#od-sup-suppliers > summary').click();
    await page.fill('#od-sup-name', '=1+1 Lab');
    await page.fill('#od-sup-lead', '45');
    await page.check('#od-sup-default');
    const slow = await change('POST', () => page.press('#od-sup-lead', 'Enter'));
    const key = open.order_now[0].sku_key, of = (p) => p.order_now.find((r) => r.sku_key === key).order_qty;
    expect(of(slow)).toBeGreaterThan(of(open)); // a longer delivery needs more
    await expect.poll(() => page.evaluate((k) => window.opsGetLiveProfitSnapshot().skus.find((s) => s.sku_key === k).suggested_reorder_qty, key)).toBe(of(slow)); // other screens follow

    await box.locator(`[data-sup="rule"][data-id="${key}"]`).click();
    await page.fill('#od-sup-r-pack', '100');
    expect(of(await change('POST', () => page.press('#od-sup-r-pack', 'Enter'))) % 100).toBe(0);

    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await box.locator(':is(button, input:not([type=checkbox]), select, summary):visible').evaluateAll((e) => e.filter((x) => x.getBoundingClientRect().height < 43.5).map((x) => x.outerHTML.slice(0, 80)))).toEqual([]);
    const [file] = await Promise.all([page.waitForEvent('download'), box.locator('[data-sup="file"]').click()]);
    expect(await readFile(await file.path(), 'utf8')).toContain('"\'=1+1 Lab"'); // a name never becomes a formula in Excel

    for (let left = 3; left; left--) {
      await box.locator('[data-sup="delete"]').first().click();
      await change('DELETE', () => box.locator('[data-sup="delete"]').first().click());
    }
    await expect(box.locator('#od-sup-name')).toBeVisible(); // without a supplier the form is all there is
    await expect(box.locator('[data-sup-row]')).toHaveCount(0);
    await expect(box.locator('[data-sup="file"]')).toBeHidden();
  });
}
