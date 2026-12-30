import { test, expect } from '@playwright/test';

// A demo visitor must be able to press every AI button and get an answer from the sample store.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_QA_API_URL || 'http://127.0.0.1:18442';

test('every AI button answers in the demo', async ({ page }) => {
  await page.route('https://fonts.g*/**', (r) => r.abort());
  await page.route(`${LIVE}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
  await page.goto('/app.html?demo=1');
  await page.locator('#exp2-demo-reset-btn').waitFor();
  const press = async (btn, out) => {
    await page.locator(btn).click();
    await expect(page.locator(btn), btn).toBeEnabled(); // disabled while its own answer is on the way
    const card = page.locator(`${out} .ops-ai-card`);
    await expect(card, btn).toBeVisible();
    await expect(card, btn).not.toContainText(/undefined|null|NaN/);
  };
  await page.evaluate(() => window.OPS_EXP2.navigate('actions'));
  await press('#ops-ov-plan-btn', '#ops-ov-plan-out');
  await expect(page.locator('#ops-ov-plan-out .ops-ai-box')).toHaveCount(3);
  await page.evaluate(() => window.go('finance'));
  await press('#ops-fin-audit-btn', '#ops-fin-ai-out');
  await press('#ops-fin-cash-btn', '#ops-fin-ai-out');
  await press('#ops-sim-btn', '#ops-sim-out');
  await page.locator('#ops-fin-ai-input').fill('4500 TL Meta reklamı');
  await page.locator('#ops-fin-add-btn').click();
  await expect(page.locator('#ops-fin-ai-out')).toContainText('4500');
  await page.evaluate(() => window.go('insights'));
  await press('#ops-forecast-btn', '#ops-forecast-out');
  await press('#ops-ad-btn', '#ops-ad-out');
  await press('#ops-risk-btn', '#ops-risk-out');
  await page.evaluate(() => window.go('reports'));
  await press('#ops-rep-btn', '#ops-rep-out');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
