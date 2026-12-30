import { test, expect } from '@playwright/test';

// Every feature of the original dashboard (checkpoint 0145032) must stay reachable by
// clicking through today's screens. Losing one of these is a regression, not a cleanup.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_QA_API_URL || 'http://127.0.0.1:18442';

test('every original feature is reachable in the new screens', async ({ page }) => {
  await page.route('https://fonts.g*/**', (r) => r.abort());
  await page.route(`${LIVE}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
  await page.goto('/app.html?demo=1');
  await page.locator('#exp2-demo-reset-btn').waitFor();
  const go = (view, opts) => page.evaluate(([v, o]) => window.OPS_EXP2.navigate(v, o), [view, opts || {}]);

  const sections = {
    finance: '#finance', 'sku-profit': '#sku-profit', customers: '#customers', ads: '#ads',
    benchmark: '#benchmark', insights: '#insights', tax: '#tax', reports: '#reports',
    connections: '#connections', plans: '#plans', personalize: '#personalize', cobuild: '#cobuild',
  };
  for (const [legacy, sel] of Object.entries(sections)) {
    await page.evaluate((x) => window.go(x), legacy);
    await expect(page.locator(sel), legacy).toBeVisible();
  }

  // Blocks of the original overview page
  await go('progress');
  await expect(page.locator('#ops-pers-goal-bar')).toBeVisible();
  // Nobody entered a goal, so none may be shown.
  await expect(page.locator('#ops-pers-goal-bar')).toContainText('Hedef belirlenmedi');
  await expect(page.locator('#ops-pers-goal-bar')).not.toContainText('150.000');
  await go('actions');
  await expect(page.locator('#ops-ov-plan-btn')).toBeVisible();
  await go('insights', { insightDomain: 'financial' });
  await expect(page.locator('#ops-overview-charts')).toBeVisible();
  await expect(page.locator('#finance')).toBeVisible();
  await go('settings', { settingTab: 'onboarding' });
  await expect(page.locator('#ops-onboarding-wizard')).toBeVisible();
  await expect(page.locator('#ops-pwa-install-btn')).toBeVisible();
  await expect(page.locator('#exp2-root')).not.toContainText('connect_store');

  // Hiding the setup steps keeps the install button.
  await page.locator('#ops-onb-hide').click();
  await expect(page.locator('#ops-pwa-install-btn')).toBeVisible();

  // Co-build tools
  await page.evaluate(() => window.go('cobuild'));
  for (const id of ['#ops-tpl-pub', '#ops-mem-save', '#ops-auto-add', '#ops-qa-ask, #ops-fb-send']) {
    const i = ['#ops-tpl-pub', '#ops-mem-save', '#ops-auto-add', '#ops-qa-ask, #ops-fb-send'].indexOf(id) + 1;
    await page.locator('#cobuild .ops-cb-subtab').nth(i).click();
    await expect(page.locator(id).first(), id).toBeVisible();
  }

  // A goal the user saves survives navigation and shows a real percentage.
  await page.evaluate(() => window.go('personalize'));
  await page.locator('#ops-p-target-profit').fill('90000');
  await page.locator('#ops-p-save').click();
  await go('progress');
  await expect(page.locator('#ops-pers-goal-val')).toContainText('90.000');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
