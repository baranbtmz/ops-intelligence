import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Experience 2.4.2, package 05: the profit statement and regular fixed costs, in a demo workspace of its own.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

for (const [width, lang, theme] of [[1440, 'tr', 'light'], [320, 'de', 'dark']]) {
  test(`statement, fixed cost and file agree, ${width}px ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
    await page.route(`${LIVE}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
      if (res) await route.fulfill({ response: res }).catch(() => {});
    });
    await page.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
    await page.goto('/app.html?demo=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
    await page.evaluate(() => window.OPS_EXP2.navigate('insights', { insightDomain: 'financial' }));
    await expect(page.locator('[data-line="fixed_costs"] td').first()).toHaveText(lang === 'tr' ? 'Girilmedi' : 'Nicht erfasst');
    await page.waitForFunction(() => window.opsGetLiveProfitSnapshot?.()?.pnl); // the figures arrive separately from the statement
    const pnl = await page.evaluate(() => window.opsGetLiveProfitSnapshot().pnl);
    await page.locator('#od-st-costs summary').click();
    await page.fill('#od-st-name', '=1+1 Kira');
    await page.fill('#od-st-amount', '1000');
    const [res] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/exp2/fixed-costs') && r.request().method() === 'POST'), page.press('#od-st-amount', 'Enter')]);
    const s = (await res.json()).statement, of = (k) => s.lines.find((l) => l.key === k).amount;
    expect(of('contribution')).toBe(pnl.net_profit); // the same figure as everywhere else
    expect(of('after_fixed')).toBeCloseTo(pnl.net_profit - 1000 * 12 / 365 * s.days, 0);
    await expect(page.locator('#od-st-costs')).toHaveAttribute('open', '');
    await expect(page.locator('#od-st-costs li b')).toHaveText('=1+1 Kira');
    await expect(page.locator('[data-line="after_fixed"] td').first()).toContainText(/\d/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const small = await page.locator('#od-st :is(button, input, select, summary)').evaluateAll((e) => e.filter((x) => x.getBoundingClientRect().height < 43.5).map((x) => x.outerHTML.slice(0, 80)));
    expect(small).toEqual([]);
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-st="file"]')]);
    const text = await readFile(await file.path(), 'utf8');
    expect(text).toContain(of('after_fixed').toFixed(2).replace('.', ','));
    expect(text).toContain('"\'=1+1 Kira"'); // a name never becomes a formula in Excel
    await page.click('[data-st="delete"]');
    await page.click('[data-st="delete"]');
    await expect(page.locator('#od-st-costs li')).toHaveCount(0);
    await expect(page.locator('[data-line="fixed_costs"] td').first()).toHaveText(lang === 'tr' ? 'Girilmedi' : 'Nicht erfasst');
  });
}
