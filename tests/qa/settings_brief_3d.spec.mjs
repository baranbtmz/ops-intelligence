import { test, expect } from '@playwright/test';

// #15, E241-07, E241-08, E241-09: the morning brief, Settings and the 3D business answer to touch and keyboard with the engine's own numbers.
const LIVE = 'https://ops-intelligence-production.up.railway.app';
const API = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
test.skip(!/127\.0\.0\.1|localhost/.test(API), 'Runs against the isolated harness only.');

const TECHNICAL = /\bundefined\b|\bnull\b|\bNaN\b|COGS|SKU\(s\)|API scope|Supabase|\bRLS\b|read_customers|\{|\d{4}-\d{2}-\d{2}/;

for (const [width, lang, theme] of [[1440, 'tr', 'light'], [390, 'en', 'dark'], [320, 'de', 'light']]) {
  test(`brief, settings and 3D, ${width}px ${lang}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height: 900 });
    await page.route('https://cdn.shopify.com/**', (r) => r.abort());
    await page.route(`${LIVE}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE, API) }).catch(() => null);
      if (res) await route.fulfill({ response: res }).catch(() => {});
    });
    await page.addInitScript(([l, t]) => { if (!sessionStorage.getItem('qa-set')) { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); sessionStorage.setItem('qa-set', '1'); } }, [lang, theme]);
    await page.goto('/app.html?demo=1');
    await page.locator('#exp2-demo-reset-btn').waitFor({ timeout: 25_000 });
    await page.waitForFunction(() => window.opsGetLiveProfitSnapshot?.()?.skus?.length > 0);
    const go = (v, o) => page.evaluate(([a, b]) => window.OPS_EXP2.navigate(a, b), [v, o || {}]);
    const fits = async (what) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), what).toBeLessThanOrEqual(0);
    const amount = (text) => page.evaluate((t) => window.opsReadAmount(t.replace(/[^\d.,-]/g, '')), text);

    // ── Brief: two weeks of the store's own days, one main button.
    await go('brief');
    const days = await page.evaluate(() => window.opsGetLiveProfitSnapshot().demand_forecast.daily_actuals.slice(-14));
    const sum = (a) => a.reduce((t, d) => t + d.revenue, 0);
    const bars = page.locator('[data-brief-day]');
    await expect(bars).toHaveCount(14);
    const totals = page.locator('.od-morning .od-chart-meta dd');
    expect(Math.abs(await amount(await totals.nth(0).innerText()) - sum(days.slice(-7)))).toBeLessThan(1);
    expect(Math.abs(await amount(await totals.nth(1).innerText()) - sum(days.slice(0, 7)))).toBeLessThan(1);
    await bars.nth(3).focus();
    await page.keyboard.press('Enter');
    await expect(bars.nth(3)).toHaveAttribute('aria-pressed', 'true');
    await expect(bars.nth(3)).toBeFocused();
    await expect(page.locator('.od-fortnight > p')).toContainText(String(days[3].orders));
    await expect(page.locator('#exp2-root .exp2-btn-primary:visible')).toHaveCount(1);
    expect(await page.locator('.od-brief').innerText()).not.toMatch(TECHNICAL);
    await fits('brief');
    // A product named in the stock line opens the planner on that very product.
    const watch = await page.evaluate(() => window.opsGetLiveProfitSnapshot().stock_watch);
    const named = page.locator('[data-brief-sku]');
    await expect(named).toHaveCount(watch.rows.length);
    expect(watch.rows.length).toBeGreaterThan(0);
    await named.first().click();
    await expect(page.locator('#od-plan-sku')).toHaveValue(watch.rows[0].sku_key);
    await go('brief');
    await page.locator('[data-brief-go]').first().click();
    await expect(page.locator('.od-insight')).toBeVisible();

    // ── Settings: a preference changes in place and stays; the account menu opens without signing anyone out.
    for (const tab of ['connections', 'onboarding', 'billing', 'preferences', 'privacy']) {
      await go('settings', { settingTab: tab });
      await expect(page.locator(`[data-set-tab="${tab}"]`)).toHaveAttribute('aria-current', 'page');
      const own = page.locator('.od-set-body > section');
      if (await own.count()) expect(await own.first().innerText(), tab).not.toMatch(TECHNICAL);
      await fits(tab);
    }
    await go('settings', { settingTab: 'connections' });
    await expect(page.locator('.od-shop-list li')).toHaveCount(await page.evaluate(() => window.opsGetLiveProfitSnapshot().connected_channels.length));
    await go('settings', { settingTab: 'preferences' });
    const other = theme === 'dark' ? 'light' : 'dark';
    await page.locator(`[data-pref="theme"][data-pref-value="${other}"]`).click();
    await expect(page.locator(`[data-pref="theme"][data-pref-value="${other}"]`)).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => localStorage.getItem('ops-theme'))).toBe(other);
    await expect(page.locator('.od-saved')).not.toBeEmpty();
    await page.locator('[data-pref="currency"][data-pref-value="EUR"]').click();
    await expect(page.locator('[data-pref="currency"][data-pref-value="EUR"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-pref="currency"][data-pref-value="TRY"]').click();
    const next = lang === 'en' ? 'de' : 'en';
    await page.locator(`[data-pref="language"][data-pref-value="${next}"]`).click();
    await expect(page.locator('.od-prefs h2')).toHaveText(next === 'en' ? 'The basics' : 'Grundeinstellungen');
    await page.locator(`[data-pref="language"][data-pref-value="${lang}"]`).click();
    await expect(page.locator('[data-set-tab="preferences"]')).toHaveAttribute('aria-current', 'page');
    const quick = page.locator('#exp2-qn-hc-toggle'), before = await quick.getAttribute('aria-checked');
    await quick.click();
    await expect(page.locator('#exp2-qn-hc-toggle')).not.toHaveAttribute('aria-checked', before);
    await page.locator('#exp2-account-open').click();
    await expect(page.locator('.ops-acct-trigger')).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');

    // ── 3D: every view, every part, by pointer and by keyboard, says something about what was picked.
    await go('insights', { insightDomain: 'stage3d' });
    const stage = page.locator('#ops-3d-cockpit');
    await expect(stage.locator('.ops-3d-stage')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.od-chart-meta').first()).toBeVisible();
    const engine = await page.evaluate(() => window.opsGetLiveProfitSnapshot().pnl);
    const sales = stage.locator('.ops-3d-item[data-3d-pick="0"]');
    await sales.click();
    expect(Math.abs(await amount(await stage.locator('.ops-3d-big').innerText()) - engine.net_sales)).toBeLessThan(1);
    // The same press again lets go of the selection.
    await sales.focus();
    await page.keyboard.press('Enter');
    await expect(sales).toHaveAttribute('aria-pressed', 'false');
    // Data arriving in the background redraws the screen; the keyboard stays where it was, in the drawing, the list and the buttons.
    for (const spot of ['.ops-iso-floor[data-3d-pick="0"]', '.ops-3d-item[data-3d-pick="2"]', '#ops-3d-collapse', '[data-3d-mode="tower"]']) {
      for (const cause of ['ops-tax-updated', 'ops-fx-change', 'refresh']) {
        await stage.locator(spot).focus();
        const seen = await page.evaluate(async (c) => {
          const root = document.getElementById('exp2-root'), was = document.activeElement;
          if (c === 'refresh') await window.OPS_EXP2.refresh(); else document.dispatchEvent(new CustomEvent(c));
          await new Promise((r) => setTimeout(r, 350));
          return { redrawn: !was.isConnected, inside: root.contains(document.activeElement) };
        }, cause);
        expect(seen, `${spot} after ${cause}`).toEqual({ redrawn: true, inside: true });
        await expect(stage.locator(spot), `${spot} after ${cause}`).toBeFocused();
      }
    }
    const modes = await stage.locator('[data-3d-mode]').evaluateAll((e) => e.map((x) => x.getAttribute('data-3d-mode')));
    expect(modes).toHaveLength(5);
    for (const mode of modes) {
      await stage.locator(`[data-3d-mode="${mode}"]`).click();
      await expect(stage.locator(`[data-3d-mode="${mode}"]`)).toHaveAttribute('aria-pressed', 'true');
      if (await stage.locator('#ops-3d-reset').count()) await stage.locator('#ops-3d-reset').click();
      const attr = mode === 'mindmap' ? 'data-mm-pick' : 'data-3d-pick';
      const ids = await stage.locator(`.ops-3d-stage [${attr}]`).evaluateAll((e, a) => e.map((x) => x.getAttribute(a)), attr);
      expect(ids.length, mode).toBeGreaterThan(1);
      const heard = new Set();
      for (const id of ids) {
        const part = stage.locator(`.ops-3d-stage [${attr}="${id}"]`);
        await part.focus();
        await page.keyboard.press('Enter');
        await expect(stage.locator(`.ops-3d-stage [${attr}="${id}"]`), `${mode} ${id}`).toHaveAttribute('aria-pressed', 'true');
        heard.add(await stage.locator('.od-info-main').innerText());
      }
      expect(heard.size, mode).toBe(ids.length);
      expect([...heard].join(' '), mode).not.toMatch(TECHNICAL);
      await fits(mode);
    }
  });
}
