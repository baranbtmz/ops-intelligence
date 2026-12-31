import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Plan 08A: a decision shows what sales did before and after it, and the journal can be taken along.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

for (const [width, lang, theme, days] of [[1440, 'tr', 'light', 'Önceki ve sonraki 14 gün'], [320, 'de', 'dark', '14 Tage davor und danach']]) {
  test(`decision effect and journal file, ${width}px ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
    await page.route(`${LIVE}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
      if (res) await route.fulfill({ response: res }).catch(() => {});
    });
    await page.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
    await page.goto('/app.html?demo=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.OPS_EXP2?.state.bundle?.journal && window.opsGetLiveProfitSnapshot?.()?.pnl, null, { timeout: 30_000 });
    await page.evaluate(() => window.OPS_EXP2.navigate('journal'));
    // The sample decision is 18 days old: two whole weeks can be compared.
    const effect = page.locator('.od-decided .od-effect').first();
    await expect(effect).toContainText(days);
    const e = await page.evaluate(() => window.OPS_EXP2.state.bundle.journal.decision_comparisons[0].effect);
    const n = (v) => Math.round(v).toLocaleString(lang === 'tr' ? 'tr-TR' : 'de-DE');
    await expect(effect).toContainText(n(e.before.sales));
    await expect(effect).toContainText(n(e.after.sales));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    const button = page.locator('#exp2-jrn-file');
    // A redraw may remove the element between finding and measuring it; one that is too small still fails.
    await expect.poll(async () => (await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
    const text = await readFile(await file.path(), 'utf8');
    const notes = await page.evaluate(() => window.OPS_EXP2.state.bundle.journal.notes.map((x) => x.title));
    expect(text.split('\r\n').length).toBe(notes.length + 1);
    for (const title of notes) expect(text).toContain(title);
  });
}
