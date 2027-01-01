import { test, expect } from '@playwright/test';
import { createHmac } from 'node:crypto';

// The OPS home inside Shopify Admin, opened the way Shopify does it: a frame, a signed session token, then the page.
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const SHOP = 'qa-sandbox-store.myshopify.com';
const ADMIN = `${API_BASE}/qa-shopify-admin.html`;

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');

const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function sessionToken() {
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ iss: `https://${SHOP}/admin`, dest: `https://${SHOP}`, aud: 'qa-shopify-key', sub: '1', nbf: now - 5, iat: now - 5, exp: now + 600 })}`;
  return `${body}.${createHmac('sha256', 'qa-shopify-secret-not-a-real-one-32b').update(body).digest('base64url')}`;
}
async function open(page, { width = 1280, height = 900, locale = 'en', bridge = true } = {}) {
  await page.setViewportSize({ width, height });
  await page.route('https://cdn.shopify.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: bridge ? `window.shopify = { idToken: async () => ${JSON.stringify(sessionToken())} };` : '' }));
  // Browsers follow frame-ancestors; the made-up admin page lives on another address than the real one.
  await page.route(`${API_BASE}/shopify/app?**`, async (r) => {
    const res = await r.fetch(), headers = { ...res.headers() };
    expect(headers['content-security-policy']).toBe(`frame-ancestors https://${SHOP} https://admin.shopify.com;`);
    delete headers['content-security-policy'];
    await r.fulfill({ response: res, headers });
  });
  await page.route(ADMIN, (r) => r.fulfill({ contentType: 'text/html', body: `<body style="margin:0"><iframe name="ops" style="width:100%;height:${height}px;border:0;display:block" src="${API_BASE}/shopify/app?shop=${SHOP}&embedded=1&locale=${locale}"></iframe>` }));
  await page.goto(ADMIN);
  return page.frameLocator('iframe[name="ops"]');
}
const frameOf = (page) => page.frame('ops');

for (const [width, locale, words] of [[1440, 'tr', ['Katkı kârı', 'Mağazanda bugün.']], [390, 'en', ['Contribution profit', 'Your store today.']], [320, 'de', ['Deckungsbeitrag', 'Ihr Shop heute.']]]) {
  test(`The home shows this store's own figures and building (${width}px, ${locale})`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const ops = await open(page, { width, locale });
    await expect(ops.locator('h1')).toHaveText(words[1]);
    await expect(ops.locator('html')).toHaveAttribute('lang', locale);
    await expect(ops.locator('#sh-kpis')).toHaveAttribute('aria-busy', 'false');
    await expect(ops.locator('#sh-kpis .od-kpi')).toHaveCount(4);

    // The figure on the page is the one the full workspace shows.
    const answer = await frameOf(page).evaluate(() => ({ profit: window.OPS_EXP2.state.bundle.kpis.net_profit, cur: window.OPS_EXP2.state.bundle.currency }));
    const digits = String(Math.round(answer.profit));
    await expect.poll(async () => (await ops.locator('#sh-kpis .od-kpi').nth(1).innerText()).replace(/[^\d]/g, '')).toContain(digits);
    await expect(ops.locator('#sh-kpis .od-kpi').nth(1)).toContainText(words[0]);
    await expect(ops.locator('#sh-kpi-note')).toContainText(answer.cur);

    await expect(ops.locator('.ops-iso-floor')).toHaveCount(5);
    await expect(ops.locator('.ops-iso-floor').nth(3)).toContainText(words[0]);
    await expect(ops.locator('.ops-iso-floor').nth(3).locator('.win.on').first()).toBeVisible();
    await ops.locator('[data-3d-mode="mindmap"]').click();
    await expect(ops.locator('[data-mm-pick]')).toHaveCount(7);
    await ops.locator('[data-3d-mode="tower"]').click();
    await expect(ops.locator('.od-next li')).toHaveCount(3);
    await expect(ops.locator('.sh-mod')).toHaveCount(6);
    // One way into the full workspace, and the sample store is always in reach, in the language on the page.
    await expect(ops.locator('[data-t="openFullBtn"]')).toHaveCount(1);
    await expect(ops.locator('#sh-sample')).toBeVisible();
    await expect(ops.locator('#sh-sample')).toHaveAttribute('href', new RegExp(`demo=1&lang=${locale}$`));
for (const name of ['mindmap', 'stairs', 'vault', 'towers']) {
      await ops.locator(`[data-3d-mode="${name}"]`).click();
      await expect(ops.locator(`[data-3d-mode="${name}"]`)).toHaveAttribute('aria-pressed', 'true');
      expect(await frameOf(page).evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
    await ops.locator('[data-3d-mode="tower"]').click();
    await expect(ops.locator('.sh-plan')).toHaveCount(4);

    // No address field, nothing wider than the frame, no jargon left over from the old page.
    await expect(ops.locator('input:not([type="range"])')).toHaveCount(0);
    expect(await frameOf(page).evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await ops.locator('main').innerText()).not.toMatch(/COGS|read_orders|undefined|NaN/);
    expect(errors).toEqual([]);
    await expect(ops.locator('.sh-src')).toHaveCount(6);
    await expect(ops.locator('#sh-src-orders')).toHaveText(await ops.locator('#sh-kpis .exp2-kpi-val').nth(3).innerText());
    await expect(ops.locator('.sh-path li')).toHaveCount(4);
    await expect(ops.locator('.sh-plan.on')).toHaveCount(1);
    // Inside a store row nothing may lie over its neighbour.
    expect(await ops.locator('.sh-src').evaluateAll((rows) => rows.filter((r) => { const a = document.createRange(); a.selectNodeContents(r.querySelector('.od-grow')); return a.getBoundingClientRect().right > r.querySelector('strong').getBoundingClientRect().left + 1; }).length)).toBe(0);
    if (process.env.OPS_SHOTS) {
      const h = await frameOf(page).evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height: h });
      await page.locator('iframe').evaluate((f, px) => { f.style.height = `${px}px`; }, h);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${process.env.OPS_SHOTS}/shopify-home-${width}-${locale}.png` });
    }
  });
}

test('A floor, a step and a module open inside the frame, in the language on the page', async ({ page }) => {
  const ops = await open(page);
  const asked = [];
  await page.route('**/shopify/app/launch?**', (r) => { asked.push(new URL(r.request().url()).searchParams); return r.fulfill({ status: 204, body: '' }); });
  // The made-up launch leaves the page in place, and Safari cancels what is still loading: the figures must be in before the clicks.
  await expect(ops.locator('.od-next li')).toHaveCount(3);
  await expect(ops.locator('.ops-iso-floor')).toHaveCount(5);
  await ops.locator('#embLang').selectOption('de');
  await expect(ops.locator('h1')).toHaveText('Ihr Shop heute.');
  await expect(ops.locator('.ops-iso-floor').nth(3)).toContainText('Deckungsbeitrag');
  for (const click of [() => ops.locator('#ops-3d-jump').click(), () => ops.locator('.od-next button').first().click(), () => ops.locator('.sh-mod').nth(3).click()]) await click();
  await expect.poll(() => asked.length).toBe(3);
  expect(asked.map((p) => p.get('section'))).toEqual(['finance', expect.stringMatching(/^[a-z-]+$/), 'ads']);
  for (const p of asked) expect([p.get('embedded'), p.get('lang'), p.get('shop')]).toEqual(['1', 'de', SHOP]);
  expect(page.url()).toBe(ADMIN);
});

test('A store without orders is told what is known, without a sales pace or a score', async ({ page }) => {
  await page.route('**/shopify/app/overview', async (r) => {
    const res = await r.fetch(), d = await res.json();
    Object.assign(d.bundle.kpis, { orders: 0, revenue: 0, net_profit: 0, margin_pct: 0, revenue_delta_pct: null, profit_delta_pct: null, margin_delta_pp: null });
    d.bundle.facts = { products: 26, cost_items: 26, estimated_costs: 26, stock_out: 6, stock_low: 0, orders: 0, customers: null, read_at: d.bundle.facts.read_at };
    d.bundle.steps = [{ title: 'Enter the real cost of 26 products', why: 'Your profit moves from an estimate to a real figure', page: 'sku-profit' }, { title: 'Check the stock of 6 products', why: 'Shopify shows 0 in stock', page: 'inventory' }];
    d.ads = null;
    await r.fulfill({ response: res, json: d });
  });
  await page.route('**/shopify/app/analyze', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ counted: true, analysis: { overall_health_score: 25, executive_summary: 'No orders yet.' }, metrics: { revenue: { total: 0, orders: 0, aov: 0 }, inventory: { critical_count: 6 } }, record_counts: { products: 26 } }) }));
  const ops = await open(page);
  await expect(ops.locator('#sh-src-products')).toHaveText('26');
  await expect(ops.locator('#sh-src-inventory')).toHaveText('6 at zero');
  await expect(ops.locator('#sh-src-customers')).toHaveText('Can be read');
  await expect(ops.locator('.sh-path li.done')).toHaveCount(2);
  await expect(ops.locator('#sh-kpis .od-kpi').nth(2)).toContainText('No data');
  await expect(ops.locator('#ops-3d-cockpit')).toContainText('The margin is worked out from the first sale.');
  await expect(ops.locator('.sh-path')).toContainText('Real costs: 0 of 26');
  await expect(ops.locator('#sh-src-inventory')).not.toHaveText('Nothing missing');
  if (process.env.OPS_SHOTS) {
    await page.waitForTimeout(1200);
    const h = await frameOf(page).evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: 1280, height: h }); await page.locator('iframe').evaluate((f, px) => { f.style.height = `${px}px`; }, h);
    await page.screenshot({ path: `${process.env.OPS_SHOTS}/shopify-home-empty.png` });
  }
  const left = Number(await ops.locator('#sh-left').innerText());
  await ops.locator('#sh-check').click();
  await expect(ops.locator('#result')).toContainText('Health score after the first order');
  await expect(ops.locator('#result')).not.toContainText('25/100');
  await expect(ops.locator('#sh-left')).toHaveText(String(left - 1));
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('Stock that Shopify does not track is said to be untracked, not fine', async ({ page }) => {
  await page.route('**/shopify/app/overview', async (r) => {
    const res = await r.fetch(), d = await res.json();
    Object.assign(d.bundle.facts, { products: 9, stock_out: 0, stock_low: 0, stock_unknown: 4 });
    await r.fulfill({ response: res, json: d });
  });
  const ops = await open(page);
  await expect(ops.locator('#sh-src-inventory')).toHaveText('4 not tracked');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('Figures that do not arrive are unknown, not zero, and can be asked for again', async ({ page }) => {
  let fail = true;
  await page.route('**/shopify/app/overview', (r) => (fail ? r.fulfill({ status: 503, contentType: 'application/json', body: '{"detail":"x"}' }) : r.continue()));
  const ops = await open(page);
  await expect(ops.locator('#sh-status')).toContainText('unknown, not zero');
  for (const box of await ops.locator('#sh-kpis .exp2-kpi-val').all()) await expect(box).toHaveText('No data');
  fail = false;
  await ops.getByRole('button', { name: 'Try again' }).click();
  await expect(ops.locator('#sh-kpis .od-kpi').first()).not.toContainText('No data');
});

test('Opening a module before the figures arrive shows no error on the way out', async ({ page }) => {
  let cancel;
  const held = new Promise((r) => { cancel = r; });
  await page.route('**/shopify/app/overview', async (r) => { await held; await r.abort(); });
  await page.route('**/shopify/app/launch?**', (r) => r.fulfill({ status: 204, body: '' }));
  const ops = await open(page);
  // Safari drops the request at the click itself, so listen before it.
  const gone = page.waitForEvent('requestfailed', (r) => r.url().endsWith('/shopify/app/overview'));
  await ops.locator('.sh-mod').nth(3).click();
  cancel();
  await gone;
  await page.waitForTimeout(300);
  await expect(ops.locator('#sh-status')).toHaveText('Getting your store figures ready.');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('A refresh that fails keeps the figures and steps already read, and offers another try', async ({ page }) => {
  const ops = await open(page);
  await expect(ops.locator('.od-next li')).toHaveCount(3);
  const before = await ops.locator('#sh-kpis .exp2-kpi-val').nth(3).innerText();
  await page.route('**/shopify/app/overview', (r) => r.abort());
  await ops.locator('#embLang').selectOption('de');
  await expect(ops.locator('#sh-retry')).toBeVisible();
  await expect(ops.locator('.od-next li')).toHaveCount(3);
  expect((await ops.locator('#sh-kpis .exp2-kpi-val').nth(3).innerText()).replace(/\D/g, '')).toBe(before.replace(/\D/g, ''));
  await expect(ops.locator('#sh-status')).not.toContainText('nicht abrufbar');
});

test('The quick check shows its result, and a failed one says why', async ({ page }) => {
  let ok = false;
  await page.route('**/shopify/app/analyze', (r) => r.fulfill(ok
    ? { contentType: 'application/json', body: JSON.stringify({ analysis: { overall_health_score: 81, executive_summary: 'Net sales were 12,500 TRY.', findings: [{ severity: 'high', title: 'Two products run out soon', root_cause: 'Sales are faster than stock.', recommendation: 'Order <b>40</b> units.' }] }, metrics: { revenue: { total: 12500, orders: 40, aov: 312.5 }, inventory: { critical_count: 2 } }, record_counts: { products: 9 } }) }
    : { status: 504, contentType: 'application/json', body: '{"detail":"Shopify API timed out. Please retry."}' }));
  const ops = await open(page);
  await expect(ops.locator('#sh-kpis')).toHaveAttribute('aria-busy', 'false');
  await ops.locator('#sh-check').click();
  await expect(ops.locator('#result')).toContainText('Shopify API timed out');
  ok = true;
  await ops.locator('#sh-check').click();
  await expect(ops.locator('#result')).toContainText('81/100');
  await expect(ops.locator('#result')).toContainText('₺12,500');
  await expect(ops.locator('.sh-notes li')).toHaveCount(1);
  await expect(ops.locator('.sh-notes li')).toContainText('Two products run out soon');
  await expect(ops.locator('.sh-notes li')).toContainText('Order <b>40</b> units.'); // text, never markup
});

test('While the quick check runs the page shows the step the server has reached, and keeps the last one when it cannot ask', async ({ page }) => {
  let release, step = 'read', asked = [];
  const wait = new Promise((r) => { release = r; });
  await page.route('**/shopify/app/analyze', async (r) => { asked.push(r.request().postDataJSON().request_id); await wait; await r.fulfill({ contentType: 'application/json', body: '{"analysis":{"overall_health_score":81}}' }).catch(() => {}); });
  await page.route('**/shopify/app/analyze/step', (r) => { asked.push(r.request().postDataJSON().request_id); return step ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ step }) }) : r.fulfill({ status: 503, body: '{}' }); });
  const ops = await open(page, { width: 390, locale: 'tr' });
  await expect(ops.locator('#sh-kpis')).toHaveAttribute('aria-busy', 'false');
  await ops.locator('#sh-check').click();
  const now = ops.locator('#result .od-steps-run [aria-current="step"]');
  await expect(now).toContainText('Mağaza verileri okunuyor');
  step = 'write';
  await expect(now).toContainText('Analiz yazılıyor');
  await expect(ops.locator('.od-steps-run .done')).toHaveCount(1);
  await expect(ops.locator('.od-steps-time')).toHaveText(/[1-9]\d* saniye geçti/);
  await expect(ops.locator('#result')).not.toContainText('%');
  step = null;
  await page.waitForTimeout(3000);
  await expect(now).toContainText('Analiz yazılıyor');
  release();
  await expect(ops.locator('#result')).toContainText('81/100');
  expect(new Set(asked).size).toBe(1);
  await expect(ops.locator('.od-steps-run')).toHaveCount(0);
});

test("OPS opens in the admin's language whatever language it opened in before, and keeps a language picked by hand", async ({ page }) => {
  const langIs = async (locale, lang) => { const ops = await open(page, { locale }); await expect(ops.locator('html')).toHaveAttribute('lang', lang); await expect(ops.locator('#embLang')).toHaveValue(lang); return ops; };
  await langIs('tr', 'tr');
  await frameOf(page).evaluate(() => localStorage.setItem('ops-embedded-lang', 'tr')); // what earlier versions left behind
  const ops = await langIs('en', 'en'); // opened in Turkish before, never picked
  await expect(ops.locator('h1')).toHaveText('Your store today.');
  await ops.locator('#embLang').selectOption('de');
  await expect(ops.locator('h1')).toHaveText('Ihr Shop heute.');
  await langIs('en', 'de');
  await langIs('tr', 'tr');
  await langIs('en-GB', 'de');
});

test('Opening outside Shopify says what to do, and an opening that keeps coming back stops', async ({ page }) => {
  const ops = await open(page, { locale: 'tr', bridge: false });
  await expect(ops.locator('#status')).toContainText('Shopify Admin', { timeout: 15000 });
  await expect(ops.locator('#boot-retry')).toBeVisible();

  await page.unrouteAll({ behavior: 'ignoreErrors' });
  let asked = 0;
  await page.route('**/shopify/app/bootstrap', (r) => { asked++; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ url: `/shopify/app?shop=${SHOP}&session=broken` }) }); });
  const again = await open(page, { locale: 'tr' });
  await expect(again.locator('#boot-retry')).toBeVisible({ timeout: 20000 });
  await expect(again.locator('#status')).toContainText('Bağlantı kurulamadı');
  expect(asked).toBe(4);
});
