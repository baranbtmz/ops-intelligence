import { test, expect } from '@playwright/test';

// Plan 05C2: customer value is observed, the estimate is named, and the ad return says who claims it.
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

for (const [width, lang, theme, words] of [[1440, 'tr', 'light', ['Tahmin', 'Reklamsız gelenler']], [320, 'de', 'dark', ['Schätzung', 'ohne Werbekontakt']]]) {
  test(`customer value and ad return, ${width}px ${lang}`, async ({ page }) => {
    await open(page, width, lang, theme);
    const lp = await page.evaluate(() => { const p = window.opsGetLiveProfitSnapshot(); return { i: p.customer_insights, pnl: p.pnl }; });
    const num = (n, d = 0) => Number(n).toLocaleString(lang === 'tr' ? 'tr-TR' : 'de-DE', { maximumFractionDigits: d });
    await page.evaluate(() => window.OPS_EXP2.navigate('insights', { insightDomain: 'customer' }));
    const card = page.locator('#od-cust');
    const at90 = (rows) => rows.find((r) => r.days === 90);
    for (const n of [at90(lp.i.value).sales, at90(lp.i.value).kept, lp.i.cac.value, at90(lp.i.repeat).customers]) await expect(card.locator('dl')).toContainText(num(n));
    await expect(card.locator('.od-cust-est')).toContainText(words[0]);
    await expect(card.locator('.od-st-notes')).toContainText(words[1]);
    await card.locator('summary').click();
    await expect(card.locator('.od-cust-heat tbody tr')).toHaveCount(lp.i.cohorts.length);
    // A redraw may remove the element between finding and measuring it; one that is too small still fails.
    await expect.poll(async () => (await card.locator('summary').boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    expect(await fits(page)).toBeLessThanOrEqual(0);
    // A second render must not show a figure for a window nobody has completed.
    const thin = await page.evaluate(() => window.OPS_CUSTOMER_VALUE.customers({ t3: (a) => a, esc: String, lang: () => 'tr', live: { currency: 'TRY', customer_insights: { available: false, reason: 'no_permission' } } }));
    expect(thin).toContain('izni olmadan');
    expect(thin).not.toMatch(/₺|%0/);

    await page.evaluate(() => window.OPS_EXP2.navigate('insights', { insightDomain: 'marketing' }));
    const src = page.locator('#od-ads-src');
    await expect(src).toContainText(num(lp.pnl.channel_roas, 2));
    await expect(src).toContainText(num(lp.pnl.mer, 2));
    expect(await fits(page)).toBeLessThanOrEqual(0);
  });
}
