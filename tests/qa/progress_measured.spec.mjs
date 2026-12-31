// Plan 08B: what counts as measured, from when it can be measured, and steps of earlier weeks.
import { test, expect } from '@playwright/test';

const LIVE = 'https://ops-intelligence-production.up.railway.app', API = 'http://127.0.0.1:18442';
const day = (ago) => new Date(Date.now() - ago * 864e5).toISOString();

for (const [width, lang, up, unclear, from, unmeasured, earlier] of [
  [1440, 'tr', 'Satış %50 arttı', 'Belirgin bir değişim yok', 'itibaren ölçülebilir', 'Etkisi ölçülmedi', 'Önceki haftalarda bitirdiklerin: 1'],
  [320, 'de', 'Umsatz stieg um 50', 'Keine klare Veränderung', 'Messbar ab', 'Wirkung nicht gemessen', 'In früheren Wochen erledigt: 1'],
]) {
  test(`measured results and earlier weeks, ${width}px ${lang}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await page.route('https://cdn.shopify.com/**', (r) => r.abort());
    await page.route(`${LIVE}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
      if (res) await route.fulfill({ response: res }).catch(() => {});
    });
    await page.addInitScript((l) => localStorage.setItem('ops-language', l), lang);
    await page.goto('/app.html?demo=1');
    await page.locator('#exp2-demo-reset-btn').waitFor({ timeout: 25_000 });
    await page.waitForLoadState('networkidle');
    await page.evaluate(([old, recent]) => {
      const s = window.OPS_EXP2.state, act = (id, status, more) => ({ id, title: id, category: 'Profit', status, related_metrics: [], ...more });
      s.bundle.actions = [
        act('Clear', 'Verified', { measurement: { result: 'improved', effect: { change_pct: 50, days: 14 } }, verified_measurement: 'x' }),
        act('Flat', 'Verified', { measurement: { result: 'unclear', effect: { change_pct: 1, days: 14 } }, verified_measurement: 'x' }),
        act('Totals', 'Verified', { measurement: { result: 'improved' }, verified_measurement: '1 → 2' }), // stored before 08B
        act('Fresh', 'Completed', { related_metrics: [{ key: 'done', at: recent }] }),
      ];
      s.bundle.momentum.earlier_goals = [{ id: 'g-old', title: 'Old step', status: 'completed', updated_at: old }];
      s.progressTab = 'momentum';
      window.OPS_EXP2.navigate('progress');
    }, [day(12), day(1)]);
    const proven = page.locator('.od-impact-col.proven'), wait = page.locator('.od-impact-col').nth(1);
    await expect(proven.locator('em')).toHaveText('2');
    await expect(proven).toContainText(up);
    await expect(proven).toContainText(unclear);
    await expect(wait.locator('em')).toHaveText('2');
    await expect(wait).toContainText(unmeasured);
    await expect(wait).toContainText(from);
    await expect(page.locator('.od-path')).not.toContainText('Old step');
    const past = page.locator('#exp2-earlier-steps');
    await expect(past.locator('summary')).toHaveText(earlier);
    await past.locator('summary').click();
    await expect(past.locator('li [data-toggle-goal]')).toBeVisible(); // an old step can still be reopened
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (process.env.OPS_SHOT) await page.screenshot({ path: `${process.env.OPS_SHOT}-${width}.png`, fullPage: true });
    await page.evaluate(() => { window.OPS_EXP2.state.selectedActionId = 'Fresh'; window.OPS_EXP2.navigate('actions'); });
    await expect(page.locator('#exp2-act-detail')).toContainText(from);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
}
