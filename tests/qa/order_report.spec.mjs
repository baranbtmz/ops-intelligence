import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Plan 05C1: the statement can be followed to its orders, and the tax reserve answers the owner's own assumptions.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

async function open(page, width, lang, theme) {
  await page.setViewportSize({ width, height: 900 });
  await page.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await page.route(`${LIVE}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
  await page.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
  await page.goto('/app.html?demo=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle && window.opsGetLiveProfitSnapshot?.()?.pnl, null, { timeout: 30_000 });
}
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const small = (page, root) => page.locator(`${root} :is(button, input, summary)`).evaluateAll((e) => e.filter((x) => x.offsetParent && x.getBoundingClientRect().height < 43.5).map((x) => x.outerHTML.slice(0, 90)));

for (const [width, lang, theme] of [[1440, 'tr', 'light'], [320, 'de', 'dark']]) {
  test(`orders behind the statement, ${width}px ${lang}`, async ({ page }) => {
    await open(page, width, lang, theme);
    await page.evaluate(() => window.OPS_EXP2.navigate('insights', { insightDomain: 'financial' }));
    const pnl = await page.evaluate(() => window.opsGetLiveProfitSnapshot().pnl);
    const answer = (part) => page.waitForResponse((r) => r.url().includes('/exp2/order-report') && r.url().includes(part)).then(async (r) => (await r.json()).report);
    const [all] = await Promise.all([answer('show=all'), page.locator('#od-ord-box > summary').click()]);
    expect(all.matches_statement).toBe(true);
    expect(all.totals.net).toBe(pnl.net_sales);
    expect(all.totals.kept).toBeCloseTo(pnl.profit_before_ads, 2);
    await expect(page.locator('.od-ord-list > li')).toHaveCount(25);
    const [older] = await Promise.all([answer('page=2'), page.click('#od-ord-next')]);
    await expect(page.locator('.od-ord-list > li b').first()).toHaveText(older.rows[0].ref);
    await expect(page.locator('#od-ord-next')).toBeFocused();

    const [foreign] = await Promise.all([answer('show=currency'), page.click('#od-ord-currency')]);
    expect(foreign.count).toBeGreaterThan(0);
    await expect(page.locator('#od-ord-currency')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.od-ord-list summary').first().click();
    await expect(page.locator('.od-ord-list details[open]')).toContainText('1 EUR = 50 TRY');
    await expect(page.locator('.od-ord-list details[open]')).toContainText('Shopify');
    expect(await fits(page)).toBeLessThanOrEqual(0);
    expect(await small(page, '#od-ord')).toEqual([]);

    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#od-ord-file')]);
    const lines = (await readFile(await file.path(), 'utf8')).split('\r\n');
    expect(lines.length).toBe(foreign.count + 1);
    expect(lines[1]).toContain('"EUR";50;');
  });

  test(`tax reserve under own assumptions, ${width}px ${lang}`, async ({ page }) => {
    await open(page, width, lang, theme);
    await page.evaluate(() => window.go('tax'));
    const tax = page.locator('#tax');
    await tax.locator('#ops-tx-year').selectOption('2026');
    await expect(tax.locator('#ops-tax-tariff')).toContainText('2026');
    await tax.locator('#ops-scn-cost').fill('30');
    const [res] = await Promise.all([page.waitForResponse((r) => r.url().includes('/tax/scenarios')), tax.locator('#ops-scn-cost').press('Enter')]);
    const d = await res.json(), of = (k) => d.cases.find((c) => c.key === k);
    expect(d.available).toBe(true);
    expect(of('changed').tax).toBeLessThan(of('same_pace').tax);
    await expect(tax.locator('[data-case]')).toHaveCount(3);
    await expect(tax.locator('#ops-scn-cost')).toHaveValue('30');
    expect(await fits(page)).toBeLessThanOrEqual(0);
    expect(await small(page, '#ops-tax-scn')).toEqual([]);
    await page.route('**/tax/scenarios', (r) => r.abort());
    await tax.locator('#ops-tax-scn-go').click();
    await expect(tax.locator('#ops-tax-scn-out .err')).toBeVisible();
    await expect(tax.locator('#ops-scn-cost')).toHaveValue('30');
  });
}
