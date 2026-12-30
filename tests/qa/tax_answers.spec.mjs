import { test, expect } from '@playwright/test';

// The tax screen and the public calculator show what the one tax engine answers, in the currency of the chosen country.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_QA_API_URL || 'http://127.0.0.1:18442';

test.beforeEach(async ({ page }) => {
  await page.route('https://fonts.g*/**', (r) => r.abort());
  await page.route(`${LIVE}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
});

test('tax profile asks what it needs and never relabels a currency', async ({ page }) => {
  await page.goto('/app.html?demo=1');
  await page.locator('#exp2-demo-reset-btn').waitFor();
  await page.evaluate(() => { localStorage.setItem('ops-language', 'en'); window.go('tax'); });
  const tax = page.locator('#tax');
  await tax.locator('[data-tax-preset="DE:ltd"]').click();
  await expect(tax.locator('label[for="ops-tx-rev"]')).toContainText('EUR');
  await expect(tax.locator('#ops-tx-rev')).toHaveValue('0'); // lira amounts do not turn into euros
  await tax.locator('#ops-tx-rev').fill('20000');
  await tax.locator('#ops-tx-year').selectOption('2026');
  await expect(tax).toContainText('5,965 EUR'); // 3,000 corporate + 165 surcharge + 2,800 trade tax
  await tax.locator('#ops-tx-hebesatz').fill('490');
  await tax.locator('#ops-tx-hebesatz').blur();
  await expect(tax).toContainText('6,595 EUR');
  await tax.locator('[data-tax-preset="TR:sole"]').click();
  await expect(tax.locator('label[for="ops-tx-rev"]')).toContainText('TRY');
  await expect(tax.locator('#ops-tx-rev')).not.toHaveValue('0'); // the lira figures are still there
  await tax.locator('#ops-tx-btype').selectOption('ecommerce_micro');
  await tax.locator('#ops-tx-rev').fill('500000');
  await tax.locator('#ops-tx-exp').fill('0');
  await tax.locator('#ops-tx-year').selectOption('2027');
  await expect(tax).toContainText('97,500 TRY');
  await expect(tax.locator('#ops-tax-tariff')).toContainText(/2026 rates|Official 2027/);
  await tax.locator('#ops-tx-young').check();
  await expect(tax).toContainText('15,000 TRY');
  if (process.env.OPS_SHOT_DIR) await tax.screenshot({ path: `${process.env.OPS_SHOT_DIR}/tax.png` });
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('figures typed while a calculation is on its way are not replaced', async ({ page }) => {
  await page.goto('/app.html?demo=1');
  await page.locator('#exp2-demo-reset-btn').waitFor();
  await page.evaluate(() => { localStorage.setItem('ops-language', 'en'); window.go('tax'); });
  let release;
  const held = new Promise((r) => { release = r; });
  let first = true;
  await page.route('**/tax/preview**', async (route) => {
    if (first) { first = false; await held; }
    await route.fallback();
  });
  const tax = page.locator('#tax');
  await tax.locator('[data-tax-preset="TR:sole"]').click();
  await tax.locator('#ops-tx-rev').fill('500000');
  await tax.locator('#ops-tx-exp').fill('0');
  const answered = page.waitForResponse('**/tax/preview**');
  release();
  await answered;
  await page.waitForTimeout(500);
  await expect(tax.locator('#ops-tx-rev')).toHaveValue('500000');
  await tax.locator('#ops-tx-btype').selectOption('ecommerce_micro');
  await expect(tax).toContainText('500,000 TRY');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('public calculator uses the same engine and admits when it cannot answer', async ({ page }) => {
  await page.goto('/calculators.html');
  await page.locator('#calc-lang').selectOption('en');
  await page.locator('#c2-country').selectOption('DE');
  await page.locator('#c2-btype').selectOption('ltd');
  await page.locator('#c2-rev').fill('10000');
  await page.locator('#c2-exp').fill('0');
  await expect(page.locator('#r2-matrah')).toHaveText('€120,000');
  await expect(page.locator('#r2-reserve')).toHaveText('€2,983'); // 35,790 a year
  await expect(page.locator('#r2-note')).toContainText('does not apply to companies');
  if (process.env.OPS_SHOT_DIR) await page.screenshot({ path: `${process.env.OPS_SHOT_DIR}/calc.png` });
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.route(`${LIVE}/**`, (r) => r.abort());
  await page.locator('#c2-rev').fill('11000');
  await expect(page.locator('#r2-reserve')).toHaveText('—');
  await expect(page.locator('#r2-note')).toContainText('unavailable');
});
