import { test, expect } from '@playwright/test';

// Experience 2.4.2, package 04A: the owner arranges their own OPS. It follows them to another device, can be undone, and never changes a figure.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const EMAIL = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

const DEFAULT = ['kpis', 'city', 'parts', 'week', 'loop'];
async function open(browser, { width = 1440, lang = 'tr', theme = 'light', demo = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  const net = { fail: false };
  await context.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await context.route(`${LIVE}/**`, async (route) => {
    const req = route.request();
    if (net.fail && req.method() === 'POST' && req.url().endsWith('/exp2/preferences')) { await route.fulfill({ status: 503, json: { detail: 'down' }, headers: { 'access-control-allow-origin': '*' } }); return; }
    const res = await route.fetch({ url: req.url().replace(LIVE, API) }).catch(() => null);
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
  await page.evaluate(() => window.OPS_EXP2.navigate('overview'));
  await expect(page.locator('[data-my="edit"]')).toBeVisible();
  return { context, page, net };
}
const close = async (context) => { await context.unrouteAll({ behavior: 'ignoreErrors' }); await context.close(); };
const saved = (page) => page.waitForResponse((r) => r.url().endsWith('/exp2/preferences') && r.request().method() === 'POST' && r.ok());
const act = (what, id, kind) => `[data-my="${what}"]${id ? `[data-my-id="${id}"]` : ''}${kind ? `[data-my-kind="${kind}"]` : ''}`;
// Which parts are on the screen, from top to bottom.
const order = (page) => page.evaluate(() => {
  const at = { kpis: '.od-kpis', city: '#exp2-3d-slot', parts: '.od-dir', week: '.od-momentum', loop: '.exp2-auto-loop' };
  return Object.entries(at).filter(([, s]) => document.querySelector('#exp2-root ' + s)).map(([k, s]) => { const r = document.querySelector('#exp2-root ' + s).getBoundingClientRect(); return [k, r.top + r.left / 1e4]; }).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
});
const labels = (page) => page.locator('.od-kpis .od-kpi-top > span:first-child').allInnerTexts();

test('arranging the overview reaches the other device, changes no figure, and can be undone', async ({ browser }) => {
  const a = await open(browser);
  const figures = () => a.page.evaluate(() => JSON.stringify(window.OPS_EXP2.state.bundle.kpis));
  const pins = () => a.page.locator('[data-exp2-pin-nav]').evaluateAll((e) => e.slice(0, 4).map((x) => x.dataset.exp2PinNav));
  const before = await figures(), pinsBefore = await pins();
  expect(await order(a.page)).toEqual(DEFAULT);
  await a.page.click(act('edit'));
  try {
    // With the keyboard: the button keeps the focus, so it can be pressed again.
    await a.page.locator(act('up', 'week', 'sections')).focus();
    for (let i = 0; i < 3; i++) { await a.page.keyboard.press('Enter'); await expect(a.page.locator(act('up', 'week', 'sections'))).toBeFocused(); }
    await expect(a.page.locator(act('up', 'week', 'sections'))).toHaveAttribute('aria-disabled', 'true');
    await a.page.click(act('show', 'loop'));
    await expect(a.page.locator(act('show', 'loop'))).toHaveAttribute('aria-checked', 'false');
    // Four is the most; one must stay.
    await expect(a.page.locator(act('kpi', 'basket'))).toHaveAttribute('aria-disabled', 'true');
    await a.page.click(act('kpi', 'revenue'));
    await a.page.click(act('kpi', 'basket'));
    await a.page.click(act('down', pinsBefore[0], 'pins'));
    await a.page.waitForLoadState('networkidle');
    expect(await order(a.page)).toEqual(['week', 'kpis', 'city', 'parts']);
    expect(await labels(a.page)).toEqual(['Katkı kârı', 'Kâr marjı', 'Sipariş', 'Ortalama sepet']);
    expect(await pins()).toEqual([pinsBefore[1], pinsBefore[0], ...pinsBefore.slice(2)]);
    expect(await figures()).toBe(before);

    const b = await open(browser, { width: 390, lang: 'de' });
    expect(await order(b.page)).toEqual(['week', 'kpis', 'city', 'parts']);
    expect(await labels(b.page)).toEqual(['Deckungsbeitrag', 'Gewinnmarge', 'Bestellungen', 'Ø Warenkorb']);
    // Hidden from the overview is not gone from the product.
    for (const view of ['progress', 'actions', 'brief']) { await b.page.evaluate((v) => window.OPS_EXP2.navigate(v), view); await expect(b.page.locator('#exp2-root h1').first()).toBeVisible(); }
    // Two devices, two different changes: neither undoes the other.
    await b.page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'preferences' }));
    await Promise.all([saved(b.page), b.page.click(act('focus', 'stock'))]);
    await Promise.all([saved(a.page), a.page.click(act('show', 'parts'))]);
    await b.page.reload();
    await b.page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
    expect(await b.page.evaluate(() => { const m = window.opsMyOps(); return [m.focus, m.hidden]; })).toEqual(['stock', ['loop', 'parts']]);
    await close(b.context);
  } finally {
    await Promise.all([saved(a.page), a.page.click(act('reset'))]);
    await expect.poll(() => order(a.page)).toEqual(DEFAULT);
    await a.page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'preferences' }));
    await Promise.all([saved(a.page), a.page.click(act('focus') + '[data-my-id=""]')]);
  }
  expect(await a.page.evaluate(() => window.opsMyOps().kpis)).toEqual(['revenue', 'profit', 'margin', 'orders']);
  expect(await figures()).toBe(before);
  await close(a.context);
});

test('a choice the server did not store is taken back and said so', async ({ browser }) => {
  const { context, page, net } = await open(browser, { demo: true });
  await page.click(act('edit'));
  net.fail = true;
  await page.click(act('show', 'city'));
  await expect(page.locator('#exp2-root [role="alert"]')).toContainText('kaydedilemedi');
  await expect(page.locator(act('show', 'city'))).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.od-mine .od-mine-saved')).toBeEmpty();
  net.fail = false;
  await Promise.all([saved(page), page.click(act('show', 'city'))]);
  await expect(page.locator(act('show', 'city'))).toHaveAttribute('aria-checked', 'false');
  await close(context);
});

for (const [width, lang, theme] of [[1440, 'tr', 'light'], [390, 'de', 'dark'], [320, 'en', 'light']]) {
  test(`name, focus and brief follow the owner, ${width}px ${lang}`, async ({ browser }) => {
    const { context, page } = await open(browser, { width, lang, theme, demo: true });
    const fits = async (where) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0);
    await page.click(act('edit'));
    await fits('editor');
    // Found and measured in one step: a redraw in between leaves replaced buttons, which measure 0.
    const { count, small } = await page.evaluate(() => { const e = [...document.querySelectorAll('.od-mine button')]; return { count: e.length, small: e.filter((x) => { const r = x.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((x) => x.outerHTML.slice(0, 90)) }; });
    expect(count).toBeGreaterThan(20);
    expect(small).toEqual([]);
    await page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'preferences' }));
    await page.fill('#od-my-name', '<b>Atölye & Söhne</b>');
    await Promise.all([saved(page), page.press('#od-my-name', 'Enter')]);
    await Promise.all([saved(page), page.click(act('focus', 'cash'))]);
    await Promise.all([saved(page), page.click(act('brief', 'totals'))]);
    await fits('settings');
    await page.evaluate(() => window.OPS_EXP2.navigate('brief'));
    await expect(page.locator('.od-stories > li').first()).toHaveAttribute('data-fam', /tax|finance/);
    await expect(page.locator('.od-stories > li').first().locator('.od-mine-tag')).toBeVisible();
    await expect(page.locator('.od-kpis')).toHaveCount(0);
    await expect(page.locator('.od-first')).toBeVisible(); // the most important job cannot be switched off
    await fits('brief');
    await page.evaluate(() => window.OPS_EXP2.navigate('overview'));
    // The name is text on the building, never markup.
    await expect(page.locator('.od-bldg .sign-t')).toHaveText('<b>Atölye & Söhne</b>');
    await expect(page.locator('.od-3d-head h2')).toContainText('Atölye & Söhne');
    await fits('overview');
    await close(context);
  });
}

for (const [width, lang, theme] of [[1440, 'tr', 'light'], [390, 'de', 'dark']]) {
  test(`logo and alert topics follow the owner, ${width}px ${lang}`, async ({ browser }) => {
    const { context, page } = await open(browser, { width, lang, theme, demo: true });
    const fits = async (where) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0);
    const settings = () => page.evaluate(() => window.OPS_EXP2.navigate('settings', { settingTab: 'preferences' }));
    // A large drawing becomes a small picture in the browser.
    const big = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#0a5'; x.fillRect(0, 0, 900, 600); x.fillStyle = '#fff'; x.fillRect(300, 200, 300, 200); return c.toDataURL('image/png').split(',')[1]; }), 'base64');
    await settings();
    const put = page.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/exp2/logo'));
    await page.setInputFiles('#od-my-logo', { name: 'logo.png', mimeType: 'image/png', buffer: big });
    expect((await put).postData().length).toBeLessThan(130_000);
    const seen = page.locator('.od-mine-logo img');
    await expect(seen).toBeVisible();
    expect(await seen.evaluate((i) => i.decode().then(() => [i.naturalWidth, i.naturalHeight]))).toEqual([192, 128]);
    // A file that is no picture is refused, and the logo stays.
    await page.setInputFiles('#od-my-logo', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('no picture') });
    await expect(page.locator('.od-notice.bad')).toBeVisible();
    await expect(seen).toBeVisible();
    await fits('settings');
    await page.evaluate(() => window.OPS_EXP2.navigate('overview'));
    await expect(page.locator('.od-bldg image')).toHaveAttribute('href', /^data:image\/png;base64,/);

    // The bell opens its own list; a topic that is switched off is silent there and counted.
    const bell = page.locator('#ops-bell-trigger'), pop = page.locator('.ops-bell-pop');
    await expect(page.locator('.ops-bell-badge')).toBeVisible({ timeout: 20_000 });
    await bell.click();
    await expect(pop).toBeVisible();
    const before = await pop.locator('.ops-al-item').count();
    expect(before).toBeGreaterThan(0);
    if (lang === 'de') expect(await pop.innerText()).not.toMatch(/[ğışİĞŞ]|stok|Kalan/);
    await fits('bell');
    const box = await pop.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y).toBeGreaterThanOrEqual((await bell.boundingBox()).y);
    await page.click('#ops-al-topics');
    await expect(page.locator(act('topic', 'stock'))).toHaveAttribute('aria-checked', 'true');
    const again = page.waitForResponse((r) => r.url().includes('/alerts/live') && r.ok());
    await Promise.all([again, page.click(act('topic', 'stock'))]);
    await expect(page.locator(act('topic', 'stock'))).toHaveAttribute('aria-checked', 'false');
    await bell.click();
    await expect.poll(() => pop.locator('.ops-al-item').count()).toBeLessThan(before);
    await expect(pop).toContainText(lang === 'de' ? 'ausgeschalteten' : 'Kapattığın');
    await page.click('#ops-al-brief');
    await expect(page.locator('.od-first')).toBeVisible();

    await settings();
    await page.click(act('logo-off'));
    await expect(seen).toHaveCount(0);
    await close(context);
  });
}
