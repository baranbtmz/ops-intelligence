import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = (process.env.OPS_BASE_URL || 'http://127.0.0.1:18441').replace(/\/+$/, '');
const API_BASE = (process.env.OPS_API_BASE || 'http://127.0.0.1:18442').replace(/\/+$/, '');
const REVIEWER_EMAIL = process.env.OPS_DURABILITY_EMAIL || 'qa-durability@ops-verify.local';
const REVIEWER_PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
const SHOTS_DIR = path.resolve('qa/reports/latest/screenshots');
const SKIP_SHOTS = process.env.OPS_SKIP_VISUAL_SHOTS === '1';
if (!SKIP_SHOTS) fs.mkdirSync(SHOTS_DIR, { recursive: true });

test('Issue #12 Mobile 390px Action Center: double-tap idempotency, draft preservation on 503, and refresh-only recovery', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });

  let mode = 'normal';
  let postActionCount = 0;
  let bundleFailOnce = false;
  let failRefreshAfterNextSave = false; // armed by the save itself, so an earlier refresh still in flight cannot use it up

  if (API_BASE.includes('127.0.0.1') || API_BASE.includes('localhost')) {
    await context.route('https://fonts.googleapis.com/**', (r) => r.abort());
    await context.route('https://fonts.gstatic.com/**', (r) => r.abort());
    await context.route('https://ops-intelligence-production.up.railway.app/**', async (route) => {
      const url = route.request().url();
      const method = route.request().method();

      if (url.includes('/exp2/actions') && method === 'POST') {
        postActionCount += 1;
        if (mode === 'fail_503') {
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ detail: 'Simulated durable write outage (503)' }),
          });
          return;
        }
      }

      if (url.includes('/exp2/bundle') && method === 'GET' && bundleFailOnce) {
        bundleFailOnce = false;
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ detail: 'Simulated list refresh outage (500)' }),
        });
        return;
      }

      const localUrl = url.replace('https://ops-intelligence-production.up.railway.app', API_BASE);
      try {
        const res = await route.fetch({ url: localUrl });
        if (failRefreshAfterNextSave && url.includes('/exp2/actions') && method === 'POST') {
          failRefreshAfterNextSave = false;
          bundleFailOnce = true;
        }
        await route.fulfill({ response: res });
      } catch (_) {
        await route.abort();
      }
    });
    await context.route(`${BASE_URL}/api/**`, async (route) => {
      const localUrl = route.request().url().replace(BASE_URL, API_BASE);
      try {
        const res = await route.fetch({ url: localUrl });
        await route.fulfill({ response: res });
      } catch (_) {
        await route.abort();
      }
    });
  }

  const page = await context.newPage();
  await page.goto(`${BASE_URL}/app.html?auth=login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#ops-form-login input[name="email"]', { timeout: 15_000 });
  await page.fill('#ops-form-login input[name="email"]', REVIEWER_EMAIL);
  await page.fill('#ops-form-login input[name="password"]', REVIEWER_PASSWORD);
  await page.click('#ops-form-login .ops-auth-submit');

  await page.waitForFunction(
    () => !document.documentElement.classList.contains('ops-auth-locked') && Boolean(window.OPS_EXP2),
    null,
    { timeout: 25_000 },
  );

  // Switch to English & navigate to Action Center at 390px
  await page.evaluate(() => {
    localStorage.setItem('ops-language', 'en');
    document.dispatchEvent(new CustomEvent('ops-language-change', { detail: { language: 'en' } }));
    window.OPS_EXP2.navigate('actions');
  });
  await page.waitForSelector('#exp2-add-action-toggle');

  // Scenario A: Write failure (HTTP 503) preserves draft + client_request_id, then retry succeeds
  await page.click('#exp2-add-action-toggle');
  await page.waitForSelector('#exp2-na-title');
  const titleFailRetry = '390px Retry Action ' + Date.now();
  await page.fill('#exp2-na-title', titleFailRetry);
  await page.fill('#exp2-na-sug', 'Audit carrier invoices');
  await page.fill('#exp2-na-due', '2026-12-30');

  mode = 'fail_503';
  await page.click('#exp2-na-save');
  await page.waitForSelector('#exp2-msg-close', { timeout: 10_000 });

  expect(await page.inputValue('#exp2-na-title')).toBe(titleFailRetry);
  expect(await page.inputValue('#exp2-na-sug')).toBe('Audit carrier invoices');
  expect(await page.inputValue('#exp2-na-due')).toBe('2026-12-30');
  if (!SKIP_SHOTS) {
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mobile_390_action_draft_fail.png'), animations: 'disabled', timeout: 15_000 });
  }

  mode = 'normal';
  await page.click('#exp2-na-save');
  await page.waitForFunction(
    (t) => (document.getElementById('exp2-root')?.innerText || '').includes(t),
    titleFailRetry,
    { timeout: 10_000 },
  );

  // Scenario B: Rapid double-tap Save at 390px fires only ONE POST
  postActionCount = 0;
  await page.click('#exp2-add-action-toggle');
  await page.waitForSelector('#exp2-na-title');
  const titleDoubleTap = '390px DoubleTap Action ' + Date.now();
  await page.fill('#exp2-na-title', titleDoubleTap);

  await page.evaluate(() => {
    const btn = document.getElementById('exp2-na-save');
    if (btn) {
      btn.click();
      btn.click();
    }
  });
  await page.waitForFunction(
    (t) => (document.getElementById('exp2-root')?.innerText || '').includes(t),
    titleDoubleTap,
    { timeout: 10_000 },
  );
  expect(postActionCount).toBe(1);

  // Scenario C: POST 200 OK + GET /exp2/bundle 500 -> Refresh-only banner without duplicate POST
  postActionCount = 0;
  failRefreshAfterNextSave = true;
  await page.click('#exp2-add-action-toggle');
  await page.waitForSelector('#exp2-na-title');
  const titleRefreshRecover = '390px RefreshRecover Action ' + Date.now();
  await page.fill('#exp2-na-title', titleRefreshRecover);
  await page.click('#exp2-na-save');

  await page.waitForSelector('#exp2-refresh-only-btn', { timeout: 10_000 });
  const noticeTxt = await page.locator('#exp2-root').innerText();
  expect(noticeTxt).toContain('Saved; list could not refresh');
  if (!SKIP_SHOTS) {
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mobile_390_action_refresh_recovery.png'), animations: 'disabled', timeout: 15_000 });
  }

  const postsBeforeRefresh = postActionCount;
  await page.click('#exp2-refresh-only-btn');
  await page.waitForFunction(() => !document.getElementById('exp2-refresh-only-btn'), null, { timeout: 10_000 });
  expect(postActionCount).toBe(postsBeforeRefresh);
  expect(await page.locator('#exp2-root').innerText()).toContain(titleRefreshRecover);
  if (!SKIP_SHOTS) {
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mobile_390_action_saved.png'), animations: 'disabled', timeout: 15_000 });
  }

  await context.close();
});
