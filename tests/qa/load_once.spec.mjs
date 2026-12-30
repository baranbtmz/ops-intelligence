import { test, expect } from '@playwright/test';

// Speed (issues #15, #16): one request where several used to overlap, and never an old or foreign answer on screen.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API = process.env.OPS_QA_API_URL || 'http://127.0.0.1:18442';
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const EMAIL = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';

test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

let page, seen, holdBundle, change;
const count = (part) => seen.filter((u) => u.includes(part)).length;
const signIn = async () => {
  await page.fill('#ops-form-login input[name="email"]', EMAIL);
  await page.fill('#ops-form-login input[name="password"]', PASSWORD);
  await page.click('#ops-form-login .ops-auth-submit');
};
const loaded = () => page.waitForFunction(() => window.OPS_EXP2?.state.bundle && !window.OPS_EXP2.state.loading);

test.beforeEach(async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 }, serviceWorkers: 'block' });
  await context.route('https://fonts.g*/**', (r) => r.abort());
  await context.route('https://cdn.shopify.com/**', (r) => r.abort());
  seen = []; holdBundle = null; change = null;
  await context.route(`${LIVE}/**`, async (route) => {
    const req = route.request(), url = req.url();
    if (req.method() === 'GET') seen.push(url);
    const isBundle = url.includes('/exp2/bundle'), hold = holdBundle, edit = change;
    const res = await route.fetch({ url: url.replace(LIVE, API) }).catch(() => null);
    if (!res) return;
    if (!isBundle) { await route.fulfill({ response: res }).catch(() => {}); return; }
    if (hold) await hold;
    const json = await res.json();
    if (edit) edit(json);
    await route.fulfill({ response: res, json }).catch(() => {});
  });
  page = await context.newPage();
  await page.goto(`${BASE_URL}/app.html?auth=login`, { waitUntil: 'domcontentloaded' });
});
test.afterEach(async () => { await page.context().unrouteAll({ behavior: 'ignoreErrors' }); await page.context().close(); });

test('signing in asks for the summary once and for hidden screens afterwards', async () => {
  let release; holdBundle = new Promise((r) => { release = r; });
  await signIn();
  await expect.poll(() => count('/exp2/bundle')).toBe(1);
  await expect(page.locator('.od-first-load')).toBeVisible(); // says data is coming, shows no made-up figure
  await page.waitForTimeout(1000);
  const heavy = ['/profit/overview', '/ads/overview', '/tax/', '/alerts/live', '/cobuild/', '/shopify/status'];
  expect(heavy.filter((p) => count(p))).toEqual([]);
  release();
  await loaded();
  await expect.poll(() => count('/profit/overview')).toBe(1);
  await page.waitForTimeout(1500);
  expect(count('/exp2/bundle')).toBe(1);
  expect(count('/ads/overview')).toBe(1);
  expect(count('/v2/coo/journal')).toBe(0);
  expect(count('/cobuild/templates')).toBe(0);
  await page.evaluate(() => window.go('cobuild'));
  await expect.poll(() => count('/cobuild/templates')).toBe(1);
  await page.evaluate(() => window.go('benchmark'));
  await expect.poll(() => count('/cobuild/benchmark')).toBe(1);
});

test('the summary does not wait for the other screens', async () => {
  await page.context().route(new RegExp(`${LIVE}/(profit|ads|tax|cobuild|alerts|shopify|marketplaces|circle|v2)/`), () => {}); // never answered
  await signIn();
  await loaded();
  await expect(page.locator('.od-first-load')).toHaveCount(0);
});

test('a class change on the page is no reason to reload', async () => {
  await signIn();
  await loaded();
  const before = count('/exp2/bundle');
  await page.evaluate(() => { for (let i = 0; i < 5; i += 1) document.documentElement.classList.toggle('x-test'); });
  await page.waitForTimeout(500);
  expect(count('/exp2/bundle')).toBe(before);
});

test('changing the language asks once and drops the answer in the old language', async () => {
  await signIn();
  await loaded();
  let release; holdBundle = new Promise((r) => { release = r; });
  await page.evaluate(() => { window.OPS_EXP2.refresh(false, true); });
  await expect.poll(() => count('/exp2/bundle')).toBe(2);
  const slow = release; holdBundle = null;
  change = (d) => { d.tagline = 'NEW'; };
  await page.evaluate(() => { localStorage.setItem('ops-language', 'de'); document.dispatchEvent(new CustomEvent('ops-language-change', { bubbles: true, detail: { language: 'de' } })); });
  await page.waitForFunction(() => window.OPS_EXP2.state.bundle?.tagline === 'NEW');
  slow();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.OPS_EXP2.state.bundle.tagline)).toBe('NEW');
  expect(seen.filter((u) => u.includes('/exp2/bundle')).map((u) => u.split('lang=')[1])).toEqual(['tr', 'tr', 'de']);
});

test('a save always reads again, even while a refresh is on its way', async () => {
  await signIn();
  await loaded();
  let release; holdBundle = new Promise((r) => { release = r; });
  await page.evaluate(() => { window.OPS_EXP2.refresh(false, true); });
  await expect.poll(() => count('/exp2/bundle')).toBe(2);
  holdBundle = null;
  change = (d) => { d.tagline = 'AFTER_SAVE'; };
  await page.evaluate(() => window.OPS_EXP2.refresh(true));
  expect(count('/exp2/bundle')).toBe(3);
  release();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.OPS_EXP2.state.bundle.tagline)).toBe('AFTER_SAVE');
});

test('focus, visibility and reconnect together ask once, and only after a pause', async () => {
  await page.clock.install();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await signIn();
  await loaded();
  const comeBack = () => page.evaluate(() => { window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('online')); });
  const before = count('/exp2/bundle'), notes = count('/v2/coo/journal');
  await comeBack();
  await page.clock.runFor(300);
  expect(count('/exp2/bundle')).toBe(before);
  await page.clock.runFor(16_000);
  await comeBack();
  await expect.poll(() => count('/exp2/bundle')).toBe(before + 1);
  await page.clock.runFor(500);
  expect(count('/exp2/bundle')).toBe(before + 1);
  expect(count('/v2/coo/journal')).toBe(notes);
  await page.clock.runFor(61_000); // the page also looks by itself while it stays open
  await expect.poll(() => count('/exp2/bundle')).toBeGreaterThan(before + 1);
});

test('signing out clears the figures and drops an answer that is still on its way', async () => {
  await signIn();
  await loaded();
  let release; holdBundle = new Promise((r) => { release = r; });
  await page.evaluate(() => { window.OPS_EXP2.refresh(false, true); });
  await expect.poll(() => count('/exp2/bundle')).toBe(2);
  await page.evaluate(() => { document.getElementById('ops-auth-switch').click(); });
  release();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.OPS_EXP2.state.bundle)).toBeNull();
  expect(await page.evaluate(() => window.opsGetLiveProfitSnapshot())).toBeNull();
});

test('switching account shows only the new account', async () => {
  await signIn();
  await loaded();
  let release; holdBundle = new Promise((r) => { release = r; });
  change = (d) => { d.tagline = 'OLD_ACCOUNT'; };
  await page.evaluate(() => { window.OPS_EXP2.refresh(false, true); });
  await expect.poll(() => count('/exp2/bundle')).toBe(2);
  holdBundle = null; change = null;
  await page.evaluate(() => window.opsEnterDemo());
  await page.waitForFunction(() => window.OPS_EXP2.state.bundle?.is_demo);
  release();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => [window.OPS_EXP2.state.bundle.is_demo, window.OPS_EXP2.state.bundle.tagline])).not.toContain('OLD_ACCOUNT');
  await expect.poll(() => page.evaluate(() => window.opsGetLiveProfitSnapshot()?.demo)).toBe(true);
});

test('the report libraries arrive with the first download, not with the page', async () => {
  const files = [];
  page.on('request', (r) => { if (/pdf-lib|fontkit|jszip|report-font/.test(r.url())) files.push(r.url()); });
  await signIn();
  await loaded();
  expect(files).toEqual([]);
  await page.evaluate(() => window.go('reports'));
  for (const [id, ext] of [['#report-pdf', '.pdf'], ['#report-xlsx', '.xlsx']]) {
    const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate((sel) => document.querySelector(sel).click(), id)]);
    expect(file.suggestedFilename()).toContain(ext);
  }
  expect(files.length).toBe(4);
});

test('an ended session returns to the sign-in page once; one refused answer or a lost connection does not', async () => {
  await signIn();
  await loaded();
  const locked = () => page.evaluate(() => document.documentElement.classList.contains('ops-auth-locked'));
  const refuse = (part, how) => page.context().route((u) => u.href.startsWith(LIVE) && u.pathname.startsWith(part), how);
  const ended = (r) => { seen.push(r.request().url()); return r.fulfill({ status: 401, json: { detail: 'Session expired.' }, headers: { 'access-control-allow-origin': '*' } }); };
  await refuse('/exp2/bundle', ended);
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('ops-journal-changed')));
  await page.waitForTimeout(800);
  expect(await locked()).toBe(false); // the account check still says yes
  await refuse('/auth/me', (r) => r.abort());
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('ops-journal-changed')));
  await page.waitForTimeout(800);
  expect(await locked()).toBe(false);
  await refuse('/auth/me', ended);
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('ops-journal-changed')));
  await expect.poll(locked).toBe(true);
  expect(await page.evaluate(() => [window.opsAuthToken(), window.OPS_EXP2.state.bundle])).toEqual(['', null]);
  await expect(page.locator('#ops-form-login input[name="email"]')).toBeVisible();
});
