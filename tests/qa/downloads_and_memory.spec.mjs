import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Plan of 31 December, 06B.2 to 06B.4: files open and add up, and memory promises only what it does.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

async function start(page, lang, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.route(/fonts\.g|cdn\.shopify\.com/, (r) => r.abort());
  await page.route(`${LIVE}/**`, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => {});
  });
  await page.addInitScript((l) => localStorage.setItem('ops-language', l), lang);
  await page.goto('/app.html?demo=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.OPS_EXP2?.state.bundle, null, { timeout: 30_000 });
}
const go = (page, view, s) => page.evaluate(([v, x]) => window.OPS_EXP2.navigate(v, x), [view, s || {}]);
const json = async (page, click) => {
  const [file] = await Promise.all([page.waitForEvent('download'), click()]);
  return [file.suggestedFilename(), JSON.parse(await readFile(await file.path(), 'utf8'))];
};

for (const [width, lang] of [[1440, 'tr'], [390, 'de']]) {
  test(`the calculation and both data files, ${width}px ${lang}`, async ({ page }) => {
    test.setTimeout(90_000);
    await start(page, lang, width);
    await go(page, 'insights', { insightDomain: 'financial' });
    const button = page.locator('[data-method-file]');
    await button.waitFor({ state: 'attached', timeout: 20_000 });
    expect(await page.locator('#exp2-root a[href^="data:"]').count()).toBe(0); // Shopify Admin blocks these
    await button.evaluate((el) => { for (let d = el.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; });
    await expect(page.locator('.od-method').first()).toContainText(lang === 'tr' ? 'Katkı kârı' : 'Deckungsbeitrag');
    const [name, calc] = await json(page, () => button.click());
    expect(name).toBe('ops-hesap-financial.json');
    const of = (k) => calc.calculation.lines.find((l) => l.key === k).amount;
    expect(of('net_sales') - of('product_costs') - of('shipping') - of('payment_fees') - of('ads')).toBeCloseTo(of('contribution'), 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    await go(page, 'settings', { settingTab: 'privacy' });
    await page.locator('#exp2-export-account-btn').waitFor({ state: 'attached' });
    const open = () => page.locator('#exp2-export-account-btn').evaluate((el) => { for (let d = el.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; });
    await open();
    const [, account] = await json(page, () => page.click('#exp2-export-account-btn'));
    expect(account.format).toBe('ops-account-export-1');
    expect(account.scope.rows.ledger_entries).toBe(account.records.ledger_entries.length);
    await open();
    const [, space] = await json(page, () => page.click('#exp2-export-all-btn'));
    expect(space.kpis).toBeTruthy();
  });
}

test('a file that arrives incomplete is not saved and the reason is shown', async ({ page }) => {
  await start(page, 'tr', 1024);
  await page.route('**/account/export', (r) => r.fulfill({ status: 503, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"detail":"Kayıtlar okunamadı."}' }));
  await go(page, 'settings', { settingTab: 'privacy' });
  let saved = 0;
  page.on('download', () => { saved += 1; });
  await page.locator('#exp2-export-account-btn').evaluate((el) => el.click());
  await expect(page.locator('#exp2-root')).toContainText('eksik bir dosya indirilmedi');
  await expect(page.locator('#exp2-root')).not.toContainText('HTTP 503');
  expect(saved).toBe(0);
});

for (const width of [1440, 1024, 390]) {
  test(`memory promises what it does and nothing covers its switch, ${width}px`, async ({ page }) => {
    await start(page, 'tr', width);
    await go(page, 'memory');
    const root = page.locator('#exp2-root'), toggle = page.locator('#exp2-autolearn-toggle');
    await expect(root).not.toContainText('önerilerini sana göre değiştirir');
    await expect(root).not.toContainText('Hangi öneriler değişecek');
    await expect(root).toContainText('hesaplarını kendiliğinden değiştirmez');
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(600);
    for (const id of ['exp2-autolearn-toggle', 'exp2-mem-sync-btn']) {
      // A redraw between finding the button and measuring it leaves a removed button without a place: find it again.
      let covered = null;
      await expect.poll(async () => (covered = await page.locator('#' + id).evaluate((el) => {
        if (!el.isConnected) return null;
        const b = el.getBoundingClientRect();
        return [.03, .5, .97].flatMap((x) => [.1, .5, .9].map((y) => document.elementFromPoint(b.left + b.width * x, b.top + b.height * y))).filter((n) => n && !el.contains(n)).map((n) => n.className);
      }))).not.toBeNull();
      expect(covered, id).toEqual([]);
    }
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false', { timeout: 15_000 });
    await expect(page.locator('#exp2-mem-sync-btn')).toBeDisabled();
  });
}
