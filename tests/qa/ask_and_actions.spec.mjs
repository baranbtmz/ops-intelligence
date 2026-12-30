import { test, expect } from '@playwright/test';

// #15, E241-07/09: a question gets a drawn answer that turns into an action, and an action goes from suggestion to measured result.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

async function demo(page, lang) {
  await page.route('https://cdn.shopify.com/**', (r) => r.abort());
  await page.route(`${LIVE}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
  await page.addInitScript((l) => localStorage.setItem('ops-language', l), lang);
  await page.goto('/app.html?demo=1');
  await page.locator('#exp2-demo-reset-btn').waitFor({ timeout: 25_000 });
}

for (const [width, lang] of [[1440, 'tr'], [390, 'de']]) {
  test(`question to measured result, ${width}px ${lang}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await demo(page, lang);
    await page.evaluate(() => window.OPS_EXP2.navigate('ask'));
    await expect(page.locator('.od-asks button')).toHaveCount(6);
    await expect(page.locator('.exp2-h1')).toContainText('Demo');

    // The stock question is first because products are running out; its answer is drawn against the 14-day line.
    await page.locator('.od-asks button').first().click();
    const answer = page.locator('.od-answer');
    await expect(answer.locator('.od-answer-chart li')).toHaveCount(3, { timeout: 20_000 });
    await expect(answer.locator('.od-mark-note')).toContainText('14');
    await expect(answer).not.toContainText(/undefined|null|NaN|->|İçgörüler|Erkenntnisse|deterministi/);
    await answer.locator('summary').click();
    await expect(answer.locator('.od-facts')).toBeVisible();
    // The figures quoted are the store's, the same ones as on the overview.
    const revenue = await page.evaluate(() => window.OPS_EXP2.state.bundle.kpis.revenue);
    const shown = (await answer.locator('.od-facts').innerText()).replace(/[^\d\n]/g, '');
    expect(shown).toContain(String(Math.round(revenue)));

    const title = await answer.locator('.od-answer-next b').first().innerText();
    await answer.locator('[data-create-action-title]').first().click();
    const row = page.locator('[data-select-action]', { hasText: title }).first();
    await expect(row).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.od-top3 li')).toHaveCount(3);
    await expect(page.locator('.od-top3 .od-levels').first().locator('dd')).toHaveCount(3);

    await row.click();
    const detail = page.locator('#exp2-act-detail');
    await expect(detail.locator('h3')).toHaveText(title);
    await expect(detail).toBeInViewport();
    await expect(detail.locator('.exp2-btn-primary')).toHaveCount(1); // one main step at a time
    const st = (s) => page.waitForFunction(([t, want]) => window.OPS_EXP2.state.bundle.actions.some((a) => a.title === t && a.status === want), [title, s], { timeout: 15_000 });

    await detail.locator('[data-quick-act-st="Snoozed"]').nth(1).click();
    await st('Snoozed');
    expect(await page.evaluate((t) => window.OPS_EXP2.state.bundle.actions.find((a) => a.title === t).snoozed_until, title)).toMatch(/^\d{4}-\d\d-\d\d/);
    await detail.locator('[data-quick-act-st="In Progress"]').click();
    await st('In Progress');
    await detail.locator('[data-quick-act-st="Completed"]').click();
    await st('Completed');
    await detail.locator('#exp2-act-outcome').fill('Bestellt');
    await detail.locator('.od-act-more summary').click();
    await detail.locator('#exp2-act-source').selectOption('live_sync');
    await detail.locator('#exp2-act-verify-btn').click();
    await st('Verified');
    await expect(detail.locator('.exp2-measured')).toBeVisible();
    await page.locator('.od-lane [data-act-filter-st="Verified"]').click();
    await expect(page.locator('.od-act-rest li')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
}
