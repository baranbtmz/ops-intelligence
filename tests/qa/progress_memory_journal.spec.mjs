import { test, expect } from '@playwright/test';

// #15, E241-07: the week finishes step by step, a learning is corrected in place, a note lands on its day.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

const TECHNICAL = /undefined|null|NaN|COGS|self_reported|observed|merchant_provided|weekly|\d{4}-\d{2}-\d{2}/;
const open = (page, view, state = {}) => page.evaluate(([v, s]) => { Object.assign(window.OPS_EXP2.state, s); window.OPS_EXP2.navigate(v); }, [view, state]);
const fits = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

for (const [width, lang] of [[1440, 'tr'], [390, 'en'], [320, 'de']]) {
  test(`progress, memory and journal, ${width}px ${lang}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 900 });
    await page.route('https://cdn.shopify.com/**', (r) => r.abort());
    await page.route(`${LIVE}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
      if (res) await route.fulfill({ response: res }).catch(() => {});
    });
    await page.addInitScript((l) => localStorage.setItem('ops-language', l), lang);
    await page.goto('/app.html?demo=1');
    await page.locator('#exp2-demo-reset-btn').waitFor({ timeout: 25_000 });
    const root = page.locator('#exp2-root');

    // The week: finish what is left, one next step at a time, until the flag is reached.
    await open(page, 'progress', { progressTab: 'momentum' });
    await expect(page.locator('.od-path .next')).toHaveCount(1);
    await expect(page.locator('.od-week .exp2-btn-primary')).toHaveCount(1);
    await expect(root).not.toContainText(TECHNICAL);
    for (let left = await page.locator('.od-path li:not(.done, .od-finish)').count(); left > 0; left--) {
      await page.locator('.od-path .next [data-toggle-goal]').click();
      await expect(page.locator('.od-path li:not(.done, .od-finish)')).toHaveCount(left - 1, { timeout: 15_000 });
    }
    await expect(page.locator('.od-week.all')).toBeVisible();
    // Finished steps are not counted as a measured result.
    await expect(page.locator('.od-impact .proven em')).toHaveText('0');
    const month = page.locator('.exp2-bar-col').first();
    await month.click();
    const read = page.locator('.od-month-read');
    const first = await page.evaluate(() => window.OPS_EXP2.state.bundle.monthly_series.slice(-12)[0].revenue);
    expect((await read.innerText()).replace(/[^\d ]/g, '')).toContain(String(Math.floor(first)));
    await fits(page);

    await open(page, 'progress', { progressTab: 'timeline' });
    await page.fill('#exp2-tl-title', 'QA milestone');
    await page.fill('#exp2-tl-before', '28%');
    await page.fill('#exp2-tl-after', '34%');
    await page.click('#exp2-tl-add-btn');
    const mile = page.locator('.od-trail li', { hasText: 'QA milestone' });
    await expect(mile.locator('.od-change')).toContainText('34%', { timeout: 15_000 });
    await expect(root).not.toContainText(TECHNICAL);
    await fits(page);

    // Memory: correct a suggestion where it stands, approve the next, forget one, tell OPS about an unknown topic.
    await open(page, 'memory');
    const asked = page.locator('.od-noticed article');
    const before = await asked.count();
    expect(before).toBeGreaterThan(1);
    await expect(root).not.toContainText(TECHNICAL);
    await asked.first().locator('[data-mem-edit]').click();
    await expect(page.locator('#exp2-mem-edit-input')).toBeFocused();
    await page.fill('#exp2-mem-edit-input', 'QA corrected fact');
    await page.click('[data-mem-save]');
    await expect(page.locator('.od-learned article', { hasText: 'QA corrected fact' })).toBeVisible({ timeout: 15_000 });
    await page.locator('.od-noticed [data-mem-dec="approve"]').first().click();
    await expect(asked).toHaveCount(before - 2, { timeout: 15_000 });
    await page.locator('.od-learned article', { hasText: 'QA corrected fact' }).locator('[data-del-mem]').click();
    await expect(page.locator('.od-learned article', { hasText: 'QA corrected fact' })).toHaveCount(0, { timeout: 15_000 });
    await page.click('[data-mem-teach="seasonal_patterns"]');
    await expect(page.locator('#exp2-mem-cat')).toHaveValue('seasonal_patterns');
    await expect(page.locator('#exp2-mem-title')).toBeFocused();
    const learn = page.locator('#exp2-autolearn-toggle');
    await learn.click();
    await expect(learn).toHaveAttribute('aria-checked', 'false', { timeout: 15_000 });
    await fits(page);

    // Journal: one field, saved on the chosen day, private until allowed, gone after delete.
    await open(page, 'journal', { journalSelectedDate: '2025-11-15', journalMonth: '2025-11' });
    await page.fill('#exp2-jrn-quick', 'QA supplier called');
    await page.click('#exp2-jrn-quick-save');
    const note = page.locator('[data-jrn-note-id]', { hasText: 'QA supplier called' });
    await expect(note).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#exp2-jrn-quick')).toHaveValue('');
    await expect(page.locator('[data-jrn-day="2025-11-15"] .ops-jrn-dot')).toHaveCount(1);
    await expect(root).not.toContainText(TECHNICAL);
    const share = note.locator('[data-jrn-toggle-ai]');
    await expect(share).toHaveAttribute('aria-checked', 'false');
    await share.click();
    await expect(share).toHaveAttribute('aria-checked', 'true', { timeout: 15_000 });
    await note.locator('[data-jrn-del]').click();
    await expect(note).toHaveCount(0, { timeout: 15_000 });
    await page.fill('#exp2-jrn-goto', '2030-01-07');
    await page.locator('#exp2-jrn-goto').dispatchEvent('change');
    await page.check('#exp2-jrn-remind');
    await page.fill('#exp2-jrn-quick', 'QA renew contract');
    await page.click('#exp2-jrn-quick-save');
    await expect(page.locator('[data-jrn-complete-rem]')).toBeVisible({ timeout: 15_000 });
    await page.click('[data-jrn-complete-rem]');
    await expect(page.locator('[data-jrn-complete-rem]')).toHaveCount(0, { timeout: 15_000 });
    await page.click('[data-jrn-mode="week"]');
    await expect(page.locator('.od-days button')).toHaveCount(7);
    await fits(page);
  });
}
