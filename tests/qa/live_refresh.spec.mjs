import { test, expect } from '@playwright/test';

// A background refresh must not undo what the person just did on the page.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_QA_API_URL || 'http://127.0.0.1:18442';

test('a slow refresh keeps the chosen theme and the open form', async ({ page }) => {
  let theme = 'light';
  let hold = null;
  await page.route('https://fonts.g*/**', (r) => r.abort());
  await page.route(`${LIVE}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
    if (!res) return;
    if (!route.request().url().includes('/exp2/bundle')) { await route.fulfill({ response: res }).catch(() => {}); return; }
    const body = await res.json();
    body.preferences = { ...(body.preferences || {}), preferred_theme: theme };
    if (hold) await hold;
    await route.fulfill({ response: res, json: body }).catch(() => {});
  });
  await page.goto('/app.html?demo=1');
  await page.locator('#exp2-demo-reset-btn').waitFor();
  const html = page.locator('html');
  await expect(html).not.toHaveAttribute('data-theme', 'dark');

  await page.evaluate(() => window.OPS_EXP2.navigate('memory'));
  await page.click('#exp2-mem-teach summary');
  await page.fill('#exp2-mem-title', 'Kargo sınırı');

  // This refresh left the server before the choice below and arrives after it.
  let release;
  hold = new Promise((r) => { release = r; });
  const sent = page.waitForRequest((r) => r.url().includes('/exp2/bundle'));
  await page.evaluate(() => { window.__done = window.OPS_EXP2.refresh(false, true); });
  await sent;
  await page.evaluate(() => window.OPS_EXP2.setTheme('dark'));
  release();
  hold = null;
  await page.evaluate(() => window.__done);
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#exp2-mem-val')).toBeVisible();
  await expect(page.locator('#exp2-mem-title')).toHaveValue('Kargo sınırı');

  // A change made on another device still arrives.
  await page.evaluate(() => window.OPS_EXP2.setTheme('light'));
  theme = 'dark';
  await page.evaluate(() => window.OPS_EXP2.refresh(false, true));
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
