import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Experience 2.4.2, package 04B: the owner's plan for a product, worked out by the server, saved and reopened. Demo workspaces, so tests never share data.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

async function open(page, lang, theme, net = {}) {
  await page.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await page.route(`${LIVE}/**`, async (route) => {
    if (net.fail && route.request().url().includes(net.fail)) { await route.fulfill({ status: 503, json: {}, headers: { 'access-control-allow-origin': '*' } }); return; }
    const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
  await page.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
  await page.goto('/app.html?demo=1', { waitUntil: 'domcontentloaded' });
  await show(page);
}
async function show(page) {
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
  await page.evaluate(() => window.OPS_EXP2.navigate('insights', { insightDomain: 'simulator' }));
  await expect(page.locator('.od-plan-table')).toBeVisible();
}
const planned = (page) => page.waitForResponse((r) => r.url().endsWith('/exp2/plan') && r.request().method() === 'POST');

for (const [width, lang, theme] of [[1440, 'tr', 'light'], [320, 'de', 'dark']]) {
  test(`a plan is worked out, saved, reopened and deleted, ${width}px ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, lang, theme);
    const kpis = () => page.evaluate(() => JSON.stringify(window.OPS_EXP2.state.bundle.kpis));
    const before = await kpis();
    await expect(page.locator('#exp2-sim-price')).toBeVisible(); // the older discount calculator stays
    const [res] = await Promise.all([planned(page), page.fill('[data-plan="price"]', '500')]);
    const first = (await res.json()).result;
    expect(first.planned.price).toBe(500);
    await expect(page.locator('[data-plan="price"]')).toBeFocused();
    await expect(page.locator('.od-plan-verdict')).toHaveClass(first.profit_delta < 0 ? /bad/ : /good/);
    const [res2] = await Promise.all([planned(page), page.fill('[data-plan="lead_days"]', '14')]);
    const stock = (await res2.json()).result.stock;
    await expect(page.locator('.od-plan-stock p')).toContainText(String(stock.order_qty));
    await page.locator('.od-plan-why summary').click();
    await expect(page.locator('.od-plan-why li')).not.toHaveCount(0);
    expect(await page.locator('#od-plan').innerText()).not.toMatch(/SKU|COGS|EOQ|ROP|null|NaN|undefined/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const small = await page.locator('#od-plan :is(button, input, select)').evaluateAll((e) => e.filter((x) => x.getBoundingClientRect().height < 43.5).map((x) => x.outerHTML.slice(0, 80)));
    expect(small).toEqual([]);

    await page.fill('#od-plan-name', '<i>Yaz</i>');
    await page.press('#od-plan-name', 'Enter');
    await expect(page.locator('.od-plan-saved b')).toHaveText('<i>Yaz</i>');
    await page.reload();
    await show(page);
    await expect(page.locator('[data-plan="price"]')).toHaveValue('');
    await page.click('[data-plan-do="open"]');
    await expect(page.locator('[data-plan="price"]')).toHaveValue('500');
    await expect(page.locator('[data-plan="lead_days"]')).toHaveValue('14');
    await expect(page.locator('.od-plan-verdict')).toHaveClass(first.profit_delta < 0 ? /bad/ : /good/);
    await page.click('[data-plan-do="delete"]');
    await expect(page.locator('.od-plan-saved li')).toHaveCount(1); // the first press only asks
    await page.click('[data-plan-do="delete"]');
    await expect(page.locator('.od-plan-saved')).toHaveCount(0);
    expect(await kpis()).toBe(before);
  });
}

test('a failed calculation or save is said, and no old answer stands next to new values', async ({ page }) => {
  const net = {};
  await open(page, 'tr', 'light', net);
  net.fail = '/exp2/plan';
  await page.fill('[data-plan="price"]', '450');
  await expect(page.locator('.od-plan-bad')).toBeVisible();
  await expect(page.locator('.od-plan-table')).toHaveCount(0);
  net.fail = '';
  await page.click('[data-plan-do="retry"]');
  await expect(page.locator('.od-plan-table')).toBeVisible();
  await expect(page.locator('[data-plan="price"]')).toHaveValue('450');
  net.fail = '/exp2/scenarios';
  await page.click('#od-plan-save [type="submit"]');
  await expect(page.locator('.od-plan-note')).toContainText('kaydedilemedi');
  await expect(page.locator('.od-plan-saved')).toHaveCount(0);
  net.fail = '';
  await page.click('[data-plan-do="action"]');
  await expect(page.locator('#exp2-root')).toContainText('Satış fiyatı: ₺450');
});

test('a saved plan stands next to what happened, and the order draft carries the same quantity', async ({ page }) => {
  await open(page, 'tr', 'light');
  await page.route('**/exp2/scenarios', (r) => r.fulfill({ json: { success: true, scenarios: [{ id: 'sc_1', name: 'Yaz', sku_key: 'gone', title: 'Serum', plan: { price: 500 }, outcome: { days: 9, early: true, units: 12, units_month: 40, kept_month: 8000, planned_units: 60, planned_kept: 13000 } }] }, headers: { 'access-control-allow-origin': '*' } }));
  const [res] = await Promise.all([planned(page), page.fill('[data-plan="lead_days"]', '30')]);
  const stock = (await res.json()).result.stock;
  await expect(page.locator('.od-plan-stock p')).toContainText(String(stock.order_qty));
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-plan-do="draft"]')]);
  const text = await readFile(await file.path(), 'utf8');
  expect(text).toContain(`"${stock.order_qty}"`);
  expect(text).toContain('Gönderilmedi');
  await page.reload();
  await show(page);
  await expect(page.locator('.od-plan-real')).toContainText('Planın ayda 60 satıştı, gerçekleşen hız 40.');
  await expect(page.locator('.od-plan-real')).toContainText('9 güne göre, henüz erken');
});
