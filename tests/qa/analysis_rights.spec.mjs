import { test, expect } from '@playwright/test';

// Packages A and B: the plan cards read the one catalogue, a deep analysis says what it costs before it starts, and Settings shows rights and history.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const EMAIL = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

const COSTS = { analysis: 1, marketplace: 1, upload: 1, shopify_check: 1 };
const rights = (over = {}) => ({ plan: 'growth', plan_name: 'Growth', plan_limit: 50, plan_used: 12, plan_left: 38, bonus_left: 5, bonus_used: 0, used: 12, left: 43, costs: COSTS, renews_on: '2027-01-01', history: [
  { type: 'use', kind: 'analysis', source: 'plan', status: 'settled', created_at: '2026-12-30T10:00:00+00:00' },
  { type: 'use', kind: 'marketplace', source: 'plan', status: 'released', created_at: '2026-12-29T10:00:00+00:00' },
  { type: 'bonus', reason: 'referral', amount: 15, status: 'applied', created_at: '2026-12-28T10:00:00+00:00' }], ...over });

async function open(browser, answer, { width = 1440, lang = 'tr', theme = 'light', tab = 'billing', demo = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  const runs = [];
  await context.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await context.route(`${LIVE}/**`, async (route) => {
    const url = route.request().url().replace(LIVE, API), path = new URL(url).pathname, cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (path === '/auth/analysis-rights' && answer) return route.fulfill({ status: answer.status || 200, json: answer, headers: cors }).catch(() => {});
    if (path === '/analysis/run' && route.request().method() === 'POST') { runs.push(route.request().postDataJSON()); return route.fulfill({ status: 502, json: { detail: 'QA: mağaza kapalı' }, headers: cors }).catch(() => {}); }
    const res = await route.fetch({ url }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
  await context.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
  const page = await context.newPage();
  await page.goto(demo ? '/app.html?demo=1' : '/app.html?auth=login', { waitUntil: 'domcontentloaded' });
  if (!demo) {
    await page.fill('#ops-form-login input[name="email"]', EMAIL);
    await page.fill('#ops-form-login input[name="password"]', PASSWORD);
    await page.click('#ops-form-login .ops-auth-submit');
  }
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
  await page.evaluate((t) => window.OPS_EXP2.navigate('settings', { settingTab: t }), tab);
  return { context, page, runs, card: page.locator('.od-rights'), ask: page.locator('#ops-right-ask') };
}
const close = async (context) => { await context.unrouteAll({ behavior: 'ignoreErrors' }); await context.close(); };

for (const [width, lang, theme] of [[1440, 'tr', 'light'], [390, 'en', 'dark'], [390, 'de', 'light']]) {
  test(`what is left, what it costs and the history, ${width}px ${lang}`, async ({ browser }) => {
    const { context, page, card } = await open(browser, rights(), { width, lang, theme });
    await expect(card.locator('.od-right-figs b')).toHaveText(['43', '38', '5']);
    await expect(card.locator('.od-right-log li')).toHaveCount(3);
    await expect(card.locator('.od-right-n')).toHaveText(['−1', '0', '+15']);
    await expect(card).toContainText({ tr: 'hak iade edildi', en: 'given back', de: 'zurückgegeben' }[lang]);
    expect(await card.innerText()).not.toMatch(/undefined|NaN|null|shopify_check|referral/);
    // The package cards under it say the catalogue's numbers.
    const cards = await page.locator('.ops-plan-card').allInnerTexts();
    const plans = await page.evaluate(() => window.opsPlanCards('app', localStorage.getItem('ops-language')));
    expect(cards).toHaveLength(4);
    plans.forEach((p, i) => { expect(cards[i]).toContain(`$${p.price}`); p.items.forEach((x) => expect(cards[i]).toContain(x)); });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `qa/reports/latest/rights-${width}-${lang}.png` });
    await close(context);
  });
}

test('an analysis starts only after its cost is shown and accepted', async ({ browser }) => {
  const { context, page, runs, ask } = await open(browser, rights(), { tab: 'connections' });
  const start = page.locator('[data-shop-act="analyze"]').first();
  await start.click();
  await expect(ask).toContainText('1 hak kullanır');
  await expect(ask).toContainText('43 hakkın var');
  await ask.locator('[data-right="no"]').click();
  await expect(ask).toBeHidden();
  expect(runs).toHaveLength(0);
  await start.click();
  await ask.locator('[data-right="go"]').click();
  await expect.poll(() => runs.length).toBe(1);
  expect(runs[0].request_id).toBeTruthy();
  await close(context);
});

test('the store page shows the step the running analysis has reached', async ({ browser }) => {
  const { context, page, ask } = await open(browser, rights(), { tab: 'connections', width: 390 });
  let release;
  const wait = new Promise((r) => { release = r; }), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await page.route('**/analysis/run', async (r) => { if (r.request().method() !== 'POST') return r.fallback(); await wait; await r.fulfill({ status: 502, json: { detail: 'QA: mağaza kapalı' }, headers: cors }).catch(() => {}); });
  await page.route('**/analysis/step?**', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { step: 'write' }, headers: cors }) : r.fallback()));
  await page.locator('[data-shop-act="analyze"]').first().click();
  await ask.locator('[data-right="go"]').click();
  const now = page.locator('.od-steps-run [aria-current="step"]');
  await expect(now).toBeInViewport();
  await expect(now).toContainText('Analiz yazılıyor');
  await page.screenshot({ path: 'qa/reports/latest/analysis-steps-390.png' });
  release();
  await expect(page.locator('.od-steps-run')).toHaveCount(0);
  await close(context);
});

test('with nothing left it offers the packages instead of an analysis', async ({ browser }) => {
  const { context, page, runs, ask, card } = await open(browser, rights({ plan_used: 50, plan_left: 0, bonus_left: 0, left: 0 }), { tab: 'connections' });
  await page.locator('[data-shop-act="analyze"]').first().click();
  await expect(ask).toContainText('hakların bitti');
  await expect(ask.locator('[data-right="go"]')).toHaveCount(0);
  await ask.locator('[data-right="plans"]').click();
  await expect(card).toContainText('yapay zekâ yardımcıları durdu');
  expect(runs).toHaveLength(0);
  await close(context);
});

test('rights that cannot be read are unknown, not zero', async ({ browser }) => {
  const { context, card } = await open(browser, { status: 503, detail: 'x' });
  await expect(card).toContainText('okunamadı', { timeout: 30_000 });
  await expect(card.locator('.od-right-figs')).toHaveCount(0);
  await expect(card.locator('[data-rights-retry]')).toBeVisible();
  await close(context);
});

test('the real answer of the server and the sample store', async ({ browser }) => {
  const live = await open(browser, null);
  await expect(live.card.locator('.od-right-figs b')).toHaveCount(3);
  await close(live.context);
  const demo = await open(browser, null, { demo: true });
  await expect(demo.card).toContainText('Demoda hak sayılmaz');
  await close(demo.context);
});
