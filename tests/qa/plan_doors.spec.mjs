import { test, expect } from '@playwright/test';
import { createHmac } from 'node:crypto';

// 07C: what an account sees when its package does not include a function: its own 30 days, samples that say so, and the package that opens the rest.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';
const PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');
test.use({ serviceWorkers: 'block' });

async function open(page, { email = 'qa-standard@ops-verify.local', lang = 'tr', width = 1280 } = {}) {
  const calls = [], errors = [];
  await page.setViewportSize({ width, height: 900 });
  await page.route('https://fonts.g*/**', (r) => r.abort());
  await page.route(`${LIVE_API}/**`, async (r) => { try { await r.fulfill({ response: await r.fetch({ url: r.request().url().replace(LIVE_API, API_BASE) }) }); } catch { /* the page closed first */ } });
  page.on('response', (r) => calls.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`));
  page.on('pageerror', (e) => { if (!/App Bridge/.test(e.message)) errors.push(e.message); });
  const login = await (await fetch(`${API_BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD }) })).json();
  await page.addInitScript(([d, l]) => { localStorage.setItem('ops_token', d.token); localStorage.setItem('ops_user', JSON.stringify(d.user)); localStorage.setItem('ops-language', l); }, [login, lang]);
  await page.goto(`${BASE_URL}/app.html`);
  await page.waitForFunction(() => window.OPS_EXP2?.state?.bundle?.rights, null, { timeout: 30000 });
  await expect(page.locator('.od-kpis').first()).toBeVisible();
  return { calls, errors };
}
const go = (page, id) => page.evaluate((v) => window.go(v), id);
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const OPENS = { finance: 'Starter', 'sku-profit': 'Starter', customers: 'Starter', inventory: 'Starter', tax: 'Starter', insights: 'Growth', simulator: 'Growth', benchmark: 'Scale' };
const WORDS = { tr: ['Örnek veri', 'Son 30 gün', 'Paketleri gör'], en: ['Sample data', 'Last 30 days', 'See the plans'], de: ['Beispieldaten', 'Letzte 30 Tage', 'Tarife ansehen'] };

for (const [lang, width] of [['tr', 1280], ['en', 390], ['de', 320]]) {
  test(`The free package shows its own 30 days and a labelled sample behind every closed analysis (${lang}, ${width}px)`, async ({ page }) => {
    const { calls, errors } = await open(page, { lang, width });
    const b = await page.evaluate(() => window.OPS_EXP2.state.bundle);
    expect([b.kpis.net_profit, b.kpis.margin_pct]).toEqual([null, null]);
    const kpis = page.locator('.od-kpis').first();
    await expect(kpis).toContainText(WORDS[lang][1]);
    await expect(kpis.locator('.od-kpi-door')).toHaveCount(2);
    await expect(kpis.locator('.od-kpi-door .exp2-kpi-val').first()).toHaveText('Starter');
    await expect(page.locator('.od-month')).toContainText(b.top_product.title);
    await expect(page.locator('#ops-3d-cockpit, #ops-3d-card').first()).toBeVisible();
    for (const [id, plan] of Object.entries(OPENS)) {
      await go(page, id);
      const door = page.locator('.od-door');
      await expect(door.locator('.od-door-sample')).toHaveText(WORDS[lang][0]);
      await expect(door.locator('.od-door-art > *').first()).toBeVisible();
      const price = await page.evaluate((k) => window.OPS_PLANS.plans[k].price, plan.toLowerCase());
      await expect(door.locator('.next p')).toContainText(plan);
      await expect(door.locator('.next p')).toContainText(`$${price}`);
      await expect(door.locator('[data-door-plans]')).toHaveText(WORDS[lang][2]);
      // No older module draws zeros next to the sample; the forecast page keeps the monthly analysis.
      await expect(page.locator('#exp2-legacy-slot .section')).toHaveCount(id === 'insights' ? 1 : 0);
      await expect(page.locator('.exp2-legacy-mounted')).toHaveCount(id === 'insights' ? 1 : 0);
      expect(await fits(page), id).toBeLessThanOrEqual(0);
    }
    await go(page, 'insights');
    await expect(page.locator('#ops-insights-charts')).toBeHidden(); // a health score needs a profit
    expect(calls.filter((c) => c.startsWith('403'))).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('Records entered earlier can be read and deleted, and the data can be downloaded', async ({ page }) => {
  await fetch(`${API_BASE}/qa/standard-record`, { method: 'POST' });
  const { calls } = await open(page);
  await go(page, 'finance');
  const row = page.locator('.od-door-rows li').filter({ hasText: 'Eski kira kaydı' });
  await expect(row).toContainText('1.200');
  await row.locator('[data-del]').click();
  await expect(row.locator('[data-del]')).toHaveText('Kalıcı olarak sil');
  expect(calls.some((c) => c.includes('DELETE'))).toBe(false);
  await row.locator('[data-del]').click();
  await expect(row).toHaveCount(0);
  expect(calls.some((c) => c.startsWith('200 DELETE /ledger/items/'))).toBe(true);
  await page.locator('[data-door-export]').click();
  await expect.poll(() => page.evaluate(() => window.OPS_EXP2.state.settingTab)).toBe('privacy');
});

test('A closed tool stays in sight, names its package and explains itself instead of failing', async ({ page }) => {
  const { calls } = await open(page);
  await go(page, 'insights');
  const tool = page.locator('#ops-ad-btn');
  await expect(tool).toHaveAttribute('data-needs', 'Scale');
  await tool.click();
  const box = page.locator('#od-door-box');
  await expect(box).toBeVisible();
  await expect(box).toContainText('Reklam ve ROAS koçu');
  await expect(box).toContainText('Scale paketiyle açılır, ayda $99');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await expect(tool).toBeFocused();
  await tool.click();
  await box.locator('[data-door-plans]').click();
  await expect(page.locator('#plans')).toBeVisible();
  await expect(page.locator('.plan-compare')).toHaveCount(1);
  expect(calls.filter((c) => c.includes('/api/ai/workspace'))).toEqual([]);
});

test('A question goes to the general assistant, not to an answer from figures the package does not include', async ({ page }) => {
  const { calls } = await open(page);
  await page.route('**/api/chat', (r) => r.fulfill({ json: { answer: 'Genel yanıt' } }));
  await page.locator('#exp2-overview-ask-input').fill('Katkı kârı nedir?');
  await page.locator('#exp2-overview-ask-btn').click();
  await expect(page.locator('.opsbot-panel')).toHaveClass(/open/);
  await expect(page.locator('.opsbot-messages')).toContainText('Genel yanıt');
  expect(calls.filter((c) => c.includes('/exp2/ask'))).toEqual([]);
});

test('An account whose package includes everything sees no door and no label', async ({ page }) => {
  await open(page, { email: 'qa-reviewer@ops-verify.local' });
  await expect(page.locator('.od-kpi-door, .od-month')).toHaveCount(0);
  for (const id of ['finance', 'insights', 'simulator', 'tax']) {
    await go(page, id);
    await expect(page.locator('.od-insight')).toBeVisible();
    await expect(page.locator('.od-door, [data-needs]')).toHaveCount(0);
  }
});

test('The page inside Shopify names the package for profit and says the figures cover 30 days', async ({ page }) => {
  const shop = 'qa-standard.myshopify.com', part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ iss: `https://${shop}/admin`, dest: `https://${shop}`, aud: 'qa-shopify-key', sub: '1', nbf: now - 5, iat: now - 5, exp: now + 600 })}`;
  const pass = `${body}.${createHmac('sha256', 'qa-shopify-secret-not-a-real-one-32b').update(body).digest('base64url')}`;
  await page.route('https://fonts.g*/**', (r) => r.abort());
  await page.route('https://cdn.shopify.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.shopify = { idToken: async () => ${JSON.stringify(pass)} };` }));
  await page.goto(`${API_BASE}/shopify/app?shop=${shop}&embedded=1&locale=en`);
  const kpis = page.locator('#sh-kpis');
  await expect(kpis).toHaveAttribute('aria-busy', 'false');
  await expect(kpis.locator('.od-kpi-door .exp2-kpi-val')).toHaveText(['Starter', 'Starter']);
  await expect(page.locator('#sh-kpi-note')).toContainText('last 30 days');
  await expect(kpis).not.toContainText('No data');
});
