import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = (process.env.OPS_BASE_URL || 'http://127.0.0.1:18441').replace(/\/+$/, '');
const API_BASE = (process.env.OPS_API_BASE || 'http://127.0.0.1:18442').replace(/\/+$/, '');
const REVIEWER_EMAIL = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const REVIEWER_PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
const EXP21_DIR = path.resolve('qa/reports/exp21_after');
const SKIP_SHOTS = process.env.OPS_SKIP_VISUAL_SHOTS === '1';
if (!SKIP_SHOTS) fs.mkdirSync(EXP21_DIR, { recursive: true });
else fs.mkdirSync(EXP21_DIR, { recursive: true });

const WIDTHS = [320, 360, 390, 430, 768, 1024, 1280, 1440];
const nextFrame = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

test('EXP 2.1 Design Recovery: Homepage, Auth Gate form/lang preservation, 8-width matrix, Dark Mode & Legacy Feature Parity', async ({ browser }) => {
  const startedAt = Date.now();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });

  if (API_BASE.includes('127.0.0.1') || API_BASE.includes('localhost')) {
    await context.route('https://fonts.googleapis.com/**', async (route) => {
      try {
        const res = await Promise.race([
          route.fetch({ timeout: 2500 }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('font-timeout')), 2500)),
        ]);
        await route.fulfill({ response: res });
      } catch (_) {
        await route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      }
    });
    await context.route('https://fonts.gstatic.com/**', async (route) => {
      try {
        const res = await Promise.race([
          route.fetch({ timeout: 2500 }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('font-timeout')), 2500)),
        ]);
        await route.fulfill({ response: res });
      } catch (_) {
        await route.fulfill({ status: 200, contentType: 'font/woff2', body: Buffer.alloc(0) });
      }
    });
    await context.route('https://ops-intelligence-production.up.railway.app/**', async (route) => {
      const localUrl = route.request().url().replace('https://ops-intelligence-production.up.railway.app', API_BASE);
      try {
        const res = await route.fetch({ url: localUrl });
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

  // 1. Homepage (Experience 2.2 Living Interface): orbs, marquee strip, clean nav, sample label & section visibility
  await page.goto(`${BASE_URL}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.nav-more', { timeout: 10_000 });
  await nextFrame(page);
  expect(await page.locator('.orb').count()).toBeGreaterThanOrEqual(2);
  expect(await page.locator('.strip').count()).toBe(1);
  expect(await page.locator('.nav-more').count()).toBe(1);
  expect(await page.locator('body').innerText()).toContain('ÖRNEK VERİ');

  // Verify interactive #live-demo 5-tab showcase, IE-value spotlight cards & honest case-study scenarios
  await expect(page.locator('#live-demo')).toBeVisible();
  expect(await page.locator('.mk-value-card').count()).toBeGreaterThanOrEqual(4);
  expect(await page.locator('.mk-scenario').count()).toBeGreaterThanOrEqual(3);
  for (const [tabKey, expected] of [
    ['vault', 'Vergi'],
    ['mindmap', 'OPS.'],
    ['roas', 'ROAS'],
    ['network', 'Müşteri Ağı'],
    ['ai', 'OPS AI ASSISTANT'],
    ['stage3d', '1. Kat'],
  ]) {
    await page.locator(`[data-demo-tab="${tabKey}"]`).click();
    await expect(page.locator('.mk-demo-shell .mk-demo-grid')).toContainText(expected);
  }

  // Homepage MUST remain crisp light white/cream even if OS prefers dark mode
  await page.emulateMedia({ colorScheme: 'dark' });
  await nextFrame(page);
  const hpBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(hpBg, 'Homepage must remain light regardless of OS dark mode').toBe('rgb(255, 255, 255)');
  await page.emulateMedia({ colorScheme: 'light' });

  // Verify Homepage sections (#ozellikler & #pricing) are NOT hidden by dashboard .section CSS and nav clicks reach them
  for (const secId of ['ozellikler', 'pricing']) {
    const link = page.locator(`.navlinks a[href="#${secId}"]`).first();
    await link.click();
    const box = await page.locator(`#${secId}`).boundingBox();
    const disp = await page.locator(`#${secId}`).evaluate((el) => getComputedStyle(el).display);
    expect(disp, `#${secId} must not be display:none on homepage`).not.toBe('none');
    expect(box && box.height > 100, `#${secId} must render with non-trivial height`).toBe(true);
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  for (const w of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width: w, height: 844 });
    await nextFrame(page);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(ov, `Homepage horizontal overflow at ${w}px`).toBe(false);
    if (!SKIP_SHOTS && (w === 1440 || w === 320)) {
      await page.screenshot({ path: path.join(EXP21_DIR, `index_${w}.png`), animations: 'disabled', timeout: 15_000 });
    }
  }

  // 2. Auth Gate (Section 6.2): no unverified quote/orbs, mobile form-first, preserve typed input & tab on TR->EN->DE switch
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}/app.html?auth=login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#ops-form-login input[name="email"]', { timeout: 15_000 });
  expect(await page.locator('.ops-auth-quote, .ops-auth-orb, .ops-auth-preview').count()).toBe(0);

  await page.fill('#ops-form-login input[name="email"]', 'founder-preserve@test.local');
  await page.locator('#ops-auth-gate select[data-language]').selectOption('en');
  await nextFrame(page);
  expect(await page.inputValue('#ops-form-login input[name="email"]')).toBe('founder-preserve@test.local');
  await page.locator('#ops-auth-gate select[data-language]').selectOption('de');
  await nextFrame(page);
  expect(await page.inputValue('#ops-form-login input[name="email"]')).toBe('founder-preserve@test.local');
  await page.locator('#ops-auth-gate select[data-language]').selectOption('tr');

  if (!SKIP_SHOTS) {
    await page.screenshot({ path: path.join(EXP21_DIR, 'auth_1440.png'), animations: 'disabled', timeout: 15_000 });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await nextFrame(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2)).toBe(true);
  if (!SKIP_SHOTS) {
    await page.screenshot({ path: path.join(EXP21_DIR, 'auth_390.png'), animations: 'disabled', timeout: 15_000 });
  }

  // 3. Authenticate and verify Layout Architecture (240px grid, zero 230/248 margin hacks, no overflow:hidden on main)
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.fill('#ops-form-login input[name="email"]', REVIEWER_EMAIL);
  await page.fill('#ops-form-login input[name="password"]', REVIEWER_PASSWORD);
  await page.click('#ops-form-login .ops-auth-submit');
  await page.waitForFunction(
    () => !document.documentElement.classList.contains('ops-auth-locked') && Boolean(window.OPS_EXP2),
    null,
    { timeout: 25_000 },
  );

  const arch = await page.evaluate(() => {
    const bodyCs = getComputedStyle(document.body);
    const asideCs = getComputedStyle(document.querySelector('aside'));
    const mainCs = getComputedStyle(document.querySelector('main'));
    return {
      gridCols: bodyCs.gridTemplateColumns,
      asideWidth: asideCs.width,
      mainMarginLeft: mainCs.marginLeft,
      mainOverflowX: mainCs.overflowX,
    };
  });
  expect(arch.asideWidth).toBe('240px');
  expect(arch.mainMarginLeft).toBe('0px');
  expect(arch.mainOverflowX).toBe('visible');

  // 4. Verify 17+ Preserved Features & Experience 2.2 Living Interface visuals
  await page.waitForSelector('.exp2-auto-loop', { timeout: 8_000 });
  await page.waitForSelector('#ops-contextual-assistant-btn', { timeout: 8_000 });
  await page.waitForSelector('#ops-3d-stage', { timeout: 8_000 }); // Visible directly on Overview!
  await page.locator('[data-3d-mode="mindmap"]').click();
  await page.waitForSelector('.ops-3d-mm-svg', { timeout: 5_000 });

  // Zero raw developer UX-2xx codes in merchant headings/actions/memory/community
  for (const cleanView of ['actions', 'memory', 'community']) {
    await page.evaluate((vn) => window.OPS_EXP2.navigate(vn), cleanView);
    await nextFrame(page);
    const vTxt = await page.locator('#exp2-root').innerText();
    expect(vTxt, `Raw UX-2xx code leaked in ${cleanView}`).not.toMatch(/UX-2\d\d/);
  }
  await page.evaluate(() => window.OPS_EXP2.navigate('overview'));

  const featureChecks = [
    ['stage3d', () => { window.OPS_EXP2.navigate('insights', { insightDomain: 'stage3d' }); }, '#ops-3d-stage'],
    ['financial', () => { window.go('finance'); }, '#exp2-legacy-slot #finance'],
    ['product', () => { window.go('sku-profit'); }, '#exp2-legacy-slot #sku-profit'],
    ['customers_network', () => { window.go('customers'); }, '[aria-label="Customer Network Graph"]'],
    ['marketing_towers', () => { window.go('ads'); }, '.exp2-roas-towers'],
    ['market', () => { window.go('benchmark'); }, '#exp2-legacy-slot #benchmark'],
    ['simulator', () => { window.go('simulator'); }, '#exp2-sim-disc'],
    ['tax_vault', () => { window.go('tax'); }, '.exp2-vault-chamber'],
    ['reports', () => { window.go('reports'); }, '#exp2-legacy-slot #reports'],
    ['connections', () => { window.go('connections'); }, '#exp2-legacy-slot #connections'],
    ['personalize', () => { window.go('personalize'); }, '#exp2-legacy-slot #personalize'],
    ['cobuild_rewards', () => { window.go('cobuild'); }, '#exp2-legacy-slot #cobuild'],
  ];

  for (const [label, navFn, sel] of featureChecks) {
    await page.evaluate(navFn);
    await page.waitForSelector(sel, { timeout: 8_000 });
    const present = await page.locator(sel).count();
    expect(present, `Preserved feature '${label}' missing selector ${sel}`).toBeGreaterThan(0);
  }

  // 5. All 8 Screen Widths (320, 360, 390, 430, 768, 1024, 1280, 1440) across Overview, Ask OPS, Action Center, Insights, Progress
  const matrixResults = [];
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: w >= 1024 ? 900 : 844 });
    for (const v of ['overview', 'ask', 'actions', 'insights', 'progress', 'memory', 'community']) {
      await page.evaluate((viewName) => {
        if (viewName === 'ask') window.OPS_EXP2.state.activeConvId = '__NEW__';
        if (viewName === 'insights') window.OPS_EXP2.state.insightDomain = 'product';
        window.OPS_EXP2.navigate(viewName);
      }, v);
      await nextFrame(page);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      matrixResults.push({ width: w, view: v, horizontalOverflow: ov });
      expect(ov, `Overflow at ${w}px on '${v}'`).toBe(false);
    }
    if (!SKIP_SHOTS) {
      await page.evaluate(() => window.OPS_EXP2.navigate('overview'));
      await nextFrame(page);
      await page.screenshot({ path: path.join(EXP21_DIR, `overview_${w}.png`), animations: 'disabled', timeout: 15_000 });
    }
  }

  // 6. Dark Theme Contrast & Visual Check via topbar #exp2-theme-toggle button
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.click('#exp2-theme-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark', null, { timeout: 5_000 });
  const darkCheck = await page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    const goldCard = document.querySelector('.exp2-card-soft-gold');
    return {
      bodyBg: cs.backgroundColor,
      bodyInk: cs.color,
      goldBg: goldCard ? getComputedStyle(goldCard).backgroundColor : null,
      goldInk: goldCard ? getComputedStyle(goldCard).color : null,
    };
  });
  expect(darkCheck.bodyBg).not.toBe(darkCheck.bodyInk);
  if (darkCheck.goldBg && darkCheck.goldInk) {
    expect(darkCheck.goldBg).not.toBe(darkCheck.goldInk);
  }
  if (!SKIP_SHOTS) {
    await page.screenshot({ path: path.join(EXP21_DIR, 'overview_1440_dark.png'), animations: 'disabled', timeout: 15_000 });
  }

  fs.writeFileSync(path.join(EXP21_DIR, 'exp21-matrix-report.json'), JSON.stringify({
    generated_at: new Date().toISOString(),
    duration_ms: Date.now() - startedAt,
    suite_tier: SKIP_SHOTS ? 'targeted_fast' : 'full_visual',
    widths_tested: WIDTHS,
    layout_architecture: arch,
    preserved_features_verified: featureChecks.map((f) => f[0]),
    matrix_results: matrixResults,
    dark_contrast: darkCheck,
  }, null, 2));

  await context.close();
});
