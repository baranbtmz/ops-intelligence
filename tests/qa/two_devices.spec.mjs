import { test, expect } from '@playwright/test';

// #12: what is saved on one device appears on the other, without wiping what is being typed there.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';
const EMAIL = 'qa-durability@ops-verify.local';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');

async function device(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 850 } });
  await context.route('https://fonts.g*/**', (r) => r.abort());
  await context.route(`${LIVE_API}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE_API, API_BASE) });
    await route.fulfill({ response: res }).catch(() => {});
  });
  const page = await context.newPage();
  await page.clock.install();
  await page.goto(`${BASE_URL}/app.html?auth=login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#ops-form-login input[name="email"]', EMAIL);
  await page.fill('#ops-form-login input[name="password"]', PASSWORD);
  await page.click('#ops-form-login .ops-auth-submit');
  await page.waitForFunction(() => !document.documentElement.classList.contains('ops-auth-locked') && Boolean(window.OPS_EXP2));
  await page.evaluate(() => window.OPS_EXP2.navigate('actions'));
  await page.waitForSelector('#exp2-add-action-toggle');
  return page;
}

test('An action saved on the phone appears on the open desktop, and the half-written text there stays', async ({ browser }) => {
  const [desktop, phone] = await Promise.all([device(browser, 1440), device(browser, 390)]);
  const title = `Telefondan eklendi ${Date.now()}`;

  await desktop.click('#exp2-add-action-toggle');
  await desktop.fill('#exp2-na-title', 'Yarım kalan metin');
  await phone.click('#exp2-add-action-toggle');
  await phone.fill('#exp2-na-title', title);
  await phone.click('#exp2-na-save');
  await expect(phone.locator('#exp2-root')).toContainText(title);

  await desktop.clock.runFor(61_000);
  await expect(desktop.locator('#exp2-root')).toContainText(title);
  expect(await desktop.inputValue('#exp2-na-title')).toBe('Yarım kalan metin');
  expect(await desktop.evaluate(() => document.activeElement.id)).toBe('exp2-na-title');
  for (const p of [desktop, phone]) {
    await p.context().unrouteAll({ behavior: 'ignoreErrors' });
    await p.context().close();
  }
});
