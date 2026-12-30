import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { comparePngFiles } from '../../scripts/qa/visual_diff.mjs';

const BASE_URL = (process.env.OPS_BASE_URL || 'http://127.0.0.1:18441').replace(/\/+$/, '');
const API_BASE = (process.env.OPS_API_BASE || 'http://127.0.0.1:18442').replace(/\/+$/, '');
const REVIEWER_EMAIL = process.env.OPS_REVIEWER_EMAIL || 'qa-reviewer@ops-verify.local';
const REVIEWER_PASSWORD = process.env.OPS_REVIEWER_PASSWORD || 'OpsQaLocalPass!2026';
const REPORT_DIR = path.resolve('qa/reports/latest');
const SHOTS_DIR = path.join(REPORT_DIR, 'screenshots');
const COMPARE_DIR = path.join(REPORT_DIR, 'comparisons');
const BASELINE_DIR = path.resolve('qa/baselines/approved');
const SKIP_VISUAL_SHOTS = process.env.OPS_SKIP_VISUAL_SHOTS === '1';
const SUITE_TIER = process.env.OPS_QA_TIER || (SKIP_VISUAL_SHOTS ? 'targeted_fast' : 'full_visual');
const nextFrame = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

fs.mkdirSync(SHOTS_DIR, { recursive: true });
fs.mkdirSync(COMPARE_DIR, { recursive: true });

function redact(str) {
  let out = String(str || '');
  out = out.replace(/Bearer\s+[A-Za-z0-9\-_\.=]+/gi, 'Bearer [REDACTED]');
  out = out.replace(/eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/g, '[JWT_REDACTED]');
  if (REVIEWER_EMAIL) out = out.split(REVIEWER_EMAIL).join('[REVIEWER_EMAIL]');
  if (REVIEWER_PASSWORD) out = out.split(REVIEWER_PASSWORD).join('[REDACTED]');
  return out;
}

const EXPERIENCE_2_SCREENS = [
  ['UX-201_overview', 'overview', {}],
  ['UX-202_daily_brief', 'brief', {}],
  ['UX-203_ask_ops', 'ask', {}],
  ['UX-204_action_center', 'actions', {}],
  ['UX-206_ops_momentum', 'progress', { progressTab: 'momentum' }],
  ['UX-207_growth_timeline', 'progress', { progressTab: 'timeline' }],
  ['UX-208_business_memory', 'memory', {}],
  ['UX-209_financial_intel', 'insights', { insightDomain: 'financial' }],
  ['UX-210_product_intel', 'insights', { insightDomain: 'product' }],
  ['UX-211_inventory_intel', 'insights', { insightDomain: 'inventory' }],
  ['UX-212_customer_intel', 'insights', { insightDomain: 'customer' }],
  ['UX-213_marketing_intel', 'insights', { insightDomain: 'marketing' }],
  ['UX-214_market_intel', 'insights', { insightDomain: 'market' }],
  ['UX-215_sales_forecasting', 'insights', { insightDomain: 'forecasting' }],
  ['UX-216_scenario_simulator', 'insights', { insightDomain: 'simulator' }],
  ['UX-217_tax_cash_planning', 'insights', { insightDomain: 'tax' }],
  ['UX-218_reports', 'insights', { insightDomain: 'reports' }],
  ['UX-219_store_connections', 'settings', { settingTab: 'connections' }],
  ['UX-220_onboarding', 'settings', { settingTab: 'onboarding' }],
  ['UX-220_settings_privacy', 'settings', { settingTab: 'privacy' }],
  ['UX-220_settings_billing', 'settings', { settingTab: 'billing' }],
  ['UX-220_settings_prefs', 'settings', { settingTab: 'preferences' }],
  ['UX-220_settings_goals', 'settings', { settingTab: 'goals' }],
];

const LEGACY_REQUIRED_ROUTES = [
  'overview', 'finance', 'sku-profit', 'customers', 'insights',
  'connections', 'tax', 'ads', 'reports', 'plans', 'benchmark',
  'cobuild', 'personalize',
];

test('OPS Work-Independent Full QA Suite', async ({ browser }) => {
  test.setTimeout(360_000);
  const qaStartedAt = Date.now();
  const defects = [];
  const consoleErrors = [];
  const failedRequests = [];
  const visualComparisons = [];
  const viewportResults = [];

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  // Route production API URL & Netlify /api/* proxy to local isolated server ONLY when testing local server
  if (API_BASE.includes('127.0.0.1') || API_BASE.includes('localhost')) {
    await context.route('https://ops-intelligence-production.up.railway.app/**', async (route) => {
      const reqUrl = route.request().url().replace('https://ops-intelligence-production.up.railway.app', API_BASE);
      try {
        const res = await route.fetch({ url: reqUrl });
        await route.fulfill({ response: res });
      } catch (e) {
        await route.abort();
      }
    });
    await context.route(`${BASE_URL}/api/**`, async (route) => {
      const reqUrl = route.request().url().replace(BASE_URL, API_BASE);
      try {
        const res = await route.fetch({ url: reqUrl });
        await route.fulfill({ response: res });
      } catch (e) {
        await route.abort();
      }
    });
    await context.route('https://fonts.googleapis.com/**', async (route) => {
      try {
        const res = await Promise.race([
          route.fetch({ timeout: 2500 }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('font-css-timeout')), 2500)),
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
          new Promise((_, rej) => setTimeout(() => rej(new Error('font-woff-timeout')), 2500)),
        ]);
        await route.fulfill({ response: res });
      } catch (_) {
        await route.fulfill({ status: 200, contentType: 'font/woff2', body: Buffer.alloc(0) });
      }
    });
  }

  async function safeShot(p, outPath) {
    await p.screenshot({ path: outPath, animations: 'disabled', timeout: 15_000 });
  }

  const page = await context.newPage();

  page.on('pageerror', (err) => {
    const txt = String(err?.stack || err?.message || err);
    if (txt.includes('App Bridge Next')) return; // expected outside Shopify Admin iframe
    consoleErrors.push(redact(txt.split('\n').slice(0, 3).join(' @ ')));
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (txt.includes('App Bridge Next') || txt.includes('cdn.shopify.com')) return;
      consoleErrors.push(redact(txt));
    }
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('cdn.shopify.com')) {
      failedRequests.push({ status: res.status(), url: redact(res.url()) });
    }
  });

  // 0. Traceability verification (/release-manifest.json & /version parity)
  const manifestRes = await page.request.get(`${BASE_URL}/release-manifest.json`).catch(() => null);
  const apiVerRes = await page.request.get(`${API_BASE}/version`).catch(() => null);
  const releaseMeta = { frontend_sha: null, backend_sha: null };
  if (manifestRes && manifestRes.ok()) {
    const mj = await manifestRes.json().catch(() => ({}));
    releaseMeta.frontend_sha = mj.commit_sha || null;
  }
  if (apiVerRes && apiVerRes.ok()) {
    const vj = await apiVerRes.json().catch(() => ({}));
    releaseMeta.backend_sha = vj.commit_sha || null;
  }
  if (!releaseMeta.backend_sha || releaseMeta.backend_sha === 'unknown') {
    defects.push({ defect_key: 'missing_backend_revision', category: 'release_traceability', severity: 'high', title: 'Backend /version missing source commit_sha', screen_id: 'version' });
  }

  // 1. Public Homepage verification
  await page.goto(`${BASE_URL}/index.html`, { waitUntil: 'domcontentloaded' });
  await nextFrame(page);
  if (!SKIP_VISUAL_SHOTS) {
    await safeShot(page, path.join(SHOTS_DIR, '00_public_index.png'));
  }

  // 2. Real Authentication Flow through Login Form (#ops-form-login)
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
  await page.waitForSelector('[data-exp2-nav="overview"]');
  await page.evaluate(() => {
    if (window.OPS_EXP2 && typeof window.OPS_EXP2.setTheme === 'function') {
      window.OPS_EXP2.setTheme('light', true);
    }
  });

  // 3. Navigate every dashboard category, subcategory & capture Desktop (1440x900)
  for (const [name, view, opts] of EXPERIENCE_2_SCREENS) {
    await page.evaluate(({ v, o }) => {
      if (o.progressTab) window.OPS_EXP2.state.progressTab = o.progressTab;
      if (v === 'ask') window.OPS_EXP2.state.activeConvId = '__NEW__';
      window.OPS_EXP2.navigate(v, o);
    }, { v: view, o: opts });
    await nextFrame(page);

    const hasRootText = await page.evaluate(() => (document.getElementById('exp2-root')?.innerText || '').trim().length > 20);
    if (!hasRootText) {
      defects.push({ defect_key: `empty_${name}`, category: 'navigation', severity: 'high', title: `Empty render on ${name}`, screen_id: name });
    }

    if (!SKIP_VISUAL_SHOTS) {
      const shotPath = path.join(SHOTS_DIR, `${name}.png`);
      await safeShot(page, shotPath);

      // Visual baseline comparison (never overwrites approved baseline)
      const diff = comparePngFiles(
        path.join(BASELINE_DIR, `${name}.png`),
        shotPath,
        path.join(COMPARE_DIR, `${name}__compare.png`),
      );
      visualComparisons.push({ screen: name, ...diff });
      if (process.env.OPS_STRICT_VISUAL_BASELINE === '1' && (diff.status === 'visual_drift' || diff.status === 'dimension_changed')) {
        defects.push({
          defect_key: `visual_drift_${name}`,
          category: 'visual_regression',
          severity: 'medium',
          title: `Visual diff (${diff.diffPct}%) on ${name}`,
          detail: `Compared against immutable approved baseline; diff=${diff.diffPct}%`,
          screen_id: name,
        });
      }
    }
  }

  // 4. Test Interactive Components: Ask OPS, Actions, Memory, Timeline, Simulator, Charts
  // 4a. Ask OPS prompt
  await page.click('[data-exp2-nav="ask"]');
  await page.fill('#exp2-chat-input', 'Can I run a 20% discount safely?');
  await page.click('#exp2-chat-send');
  await page.waitForSelector('.exp2-card-soft-gold', { timeout: 15_000 });

  // 4b. Action Center: filter buttons, create action, Action Detail save
  await page.click('[data-exp2-nav="actions"]');
  await page.click('[data-act-filter-st="New"]');
  await nextFrame(page);
  await page.click('[data-act-filter-st="all"]');
  await nextFrame(page);
  await page.click('#exp2-add-action-toggle');
  await page.fill('#exp2-na-title', 'Automated QA Restock Check');
  await page.click('#exp2-na-save');
  await page.waitForFunction(() => (window.OPS_EXP2.state.bundle.actions || []).some((a) => a.title === 'Automated QA Restock Check'));
  await page.locator('[data-select-action]', { hasText: 'Automated QA Restock Check' }).first().click();
  await page.fill('#exp2-act-outcome', 'QA outcome checked');
  await page.click('#exp2-act-save-btn');
  await page.waitForFunction(() => (window.OPS_EXP2.state.bundle.actions || []).some((a) => a.actual_outcome === 'QA outcome checked'), null, { timeout: 10_000 });

  // 4c. Business Memory create & export button presence (manual teach collapsed inside #exp2-mem-teach details)
  await page.click('[data-exp2-nav="memory"]');
  await page.waitForSelector('#exp2-autolearn-toggle', { timeout: 8_000 });
  if ((await page.locator('#exp2-mem-teach').count()) > 0 && !(await page.locator('#exp2-mem-title').isVisible())) {
    await page.click('#exp2-mem-teach summary');
  }
  await page.fill('#exp2-mem-title', 'QA Guardrail');
  await page.fill('#exp2-mem-val', 'Minimum 25% CM');
  await page.click('#exp2-mem-add-btn');
  await page.waitForFunction(() => (window.OPS_EXP2.state.bundle.memory || []).some((m) => m.title === 'QA Guardrail'));
  const hasExportBtn = (await page.locator('#exp2-export-mem-btn').count()) > 0;
  if (!hasExportBtn) {
    defects.push({ defect_key: 'missing_memory_export', category: 'functional', severity: 'medium', title: 'Missing Business Memory JSON export button', screen_id: 'UX-208' });
  }

  // 4d. Growth Timeline form create & delete (UX-207)
  await page.click('[data-exp2-nav="progress"]');
  await page.click('[data-prog-tab="timeline"]');
  await page.fill('#exp2-tl-title', 'QA Timeline Milestone');
  await page.fill('#exp2-tl-before', '28%');
  await page.fill('#exp2-tl-after', '34%');
  await page.click('#exp2-tl-add-btn');
  await page.waitForFunction(() => (document.getElementById('exp2-root')?.innerText || '').includes('QA Timeline Milestone'));
  const delTlBtn = page.locator('[data-del-tl]').first();
  if (await delTlBtn.count()) {
    await delTlBtn.click();
    await nextFrame(page);
  }

  // 4e. What-if Simulator calculation + Overview charts + OPS Experience 2.0 Design Reference Comparison
  await page.evaluate(() => window.go('simulator'));
  await page.waitForSelector('#exp2-sim-disc');
  await page.fill('#exp2-sim-disc', '10');
  await page.dispatchEvent('#exp2-sim-disc', 'change');
  const simText = await page.locator('#exp2-root').innerText();
  if (!simText.includes('50')) {
    defects.push({ defect_key: 'sim_calc_broken', category: 'functional', severity: 'high', title: 'What-if simulator failed reactive recalculation', screen_id: 'UX-216' });
  }

  await page.click('[data-exp2-nav="overview"]');
  await page.waitForSelector('#exp2-root svg', { timeout: 8_000 });
  const svgCount = await page.locator('#exp2-root svg').count();
  if (svgCount < 2) {
    defects.push({ defect_key: 'missing_charts', category: 'charts', severity: 'medium', title: 'Missing SVG sparklines/charts on Overview', screen_id: 'UX-201' });
  }

  const designChecks = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    const navCount = document.querySelectorAll('[data-exp2-nav]').length;
    const h1 = document.querySelector('.exp2-h1');
    const h1Font = h1 ? getComputedStyle(h1).fontFamily : '';
    const bodyText = document.body.innerText || '';
    return {
      bg_token: (cs.getPropertyValue('--ops-bg') || '').trim().toLowerCase(),
      obsidian_token: (cs.getPropertyValue('--ops-obsidian') || '').trim().toLowerCase(),
      gold_token: (cs.getPropertyValue('--ops-gold') || '').trim().toLowerCase(),
      serif_loaded: h1Font.toLowerCase().includes('instrument serif') || h1Font.toLowerCase().includes('georgia'),
      nav_items_count: navCount,
      has_brand_philosophy: bodyText.includes('Understand. Act. Grow.'),
    };
  });
  if (
    designChecks.bg_token !== '#faf7f2' ||
    designChecks.obsidian_token !== '#141310' ||
    designChecks.gold_token !== '#c9963a' ||
    designChecks.nav_items_count < 7 ||
    !designChecks.has_brand_philosophy
  ) {
    defects.push({
      defect_key: 'design_reference_mismatch',
      category: 'design_reference',
      severity: 'high',
      title: 'OPS Experience 2.0 design reference tokens/nav/philosophy mismatch',
      detail: JSON.stringify(designChecks),
      screen_id: 'UX-201',
    });
  }

  // 5. Legacy Preservation Audit (all 13 routes resolvable via window.go)
  for (const legacyId of LEGACY_REQUIRED_ROUTES) {
    const ok = await page.evaluate((id) => {
      try {
        if (typeof window.go !== 'function') return false;
        window.go(id);
        return Boolean(document.getElementById('exp2-root')?.innerText?.trim());
      } catch {
        return false;
      }
    }, legacyId);
    if (!ok) {
      defects.push({ defect_key: `missing_legacy_${legacyId}`, category: 'legacy_parity', severity: 'high', title: `Legacy route window.go('${legacyId}') broken`, screen_id: legacyId });
    }
  }

  // 6. Language Switching Verification (TR / EN / DE) without logout or redirect
  const langChecks = {};
  for (const [code, expectedWord] of [['tr', 'Günaydın'], ['en', 'Good morning'], ['de', 'Guten Morgen'], ['tr', 'Günaydın']]) {
    await page.click('[data-exp2-nav="overview"]');
    const sel = page.locator('main select[data-language]').first();
    if (await sel.count()) {
      await sel.selectOption(code);
    } else {
      await page.evaluate((c) => {
        localStorage.setItem('ops-language', c);
        document.dispatchEvent(new CustomEvent('ops-language-change', { detail: { language: c } }));
      }, code);
    }
    await page.waitForFunction(
      (word) => (document.getElementById('exp2-root')?.innerText || '').includes(word),
      expectedWord,
      { timeout: 6_000 },
    ).catch(() => {});
    const locked = await page.evaluate(() => document.documentElement.classList.contains('ops-auth-locked'));
    const onApp = page.url().includes('/app.html');
    const txt = await page.locator('#exp2-root').innerText();
    const matched = txt.includes(expectedWord);
    langChecks[code] = { locked, onApp, matched };
    if (locked || !onApp || !matched) {
      defects.push({
        defect_key: `lang_switch_${code}`,
        category: 'localization',
        severity: 'high',
        title: `Language switch '${code}' failed (locked=${locked}, onApp=${onApp}, matched=${matched})`,
        screen_id: 'UX-201',
      });
    }
  }

  // 7. Light & Dark Theme Verification (verify genuine visual palette shift)
  const themePalettes = {};
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.evaluate((s) => window.OPS_EXP2.setTheme && window.OPS_EXP2.setTheme(s), scheme);
    await nextFrame(page);
    themePalettes[scheme] = await page.evaluate(() => {
      const cs = getComputedStyle(document.body);
      return { bg: cs.backgroundColor, color: cs.color };
    });
    if (!SKIP_VISUAL_SHOTS) {
      const themeShot = path.join(SHOTS_DIR, `theme_${scheme}_overview.png`);
      await safeShot(page, themeShot);
    }
  }
  const themeDiff = !SKIP_VISUAL_SHOTS
    ? comparePngFiles(
        path.join(SHOTS_DIR, 'theme_light_overview.png'),
        path.join(SHOTS_DIR, 'theme_dark_overview.png'),
        path.join(COMPARE_DIR, 'theme_light_vs_dark__compare.png'),
      )
    : {
        status: themePalettes.light.bg !== themePalettes.dark.bg ? 'matched' : 'no_effect',
        diffPct: themePalettes.light.bg !== themePalettes.dark.bg ? 100.0 : 0.0,
      };
  if (themePalettes.light.bg === themePalettes.dark.bg || (!SKIP_VISUAL_SHOTS && (!themeDiff || themeDiff.diffPct === null || themeDiff.diffPct < 5.0))) {
    defects.push({ defect_key: 'dark_theme_no_effect', category: 'theme', severity: 'high', title: 'Dark theme did not visibly alter UI palette', detail: JSON.stringify({ themePalettes, themeDiff }), screen_id: 'UX-201' });
  }
  await page.evaluate(() => window.OPS_EXP2.setTheme && window.OPS_EXP2.setTheme('light'));
  await page.emulateMedia({ colorScheme: 'light' });

  // 8. Responsive Multi-Viewport Captures (Desktop 1440, 1280, Tablet 768, Mobile 390) across primary Exp 2.0 surfaces
  for (const [label, w, h] of [['desktop_1440', 1440, 900], ['desktop_1280', 1280, 800], ['tablet_768', 768, 1024], ['mobile_390', 390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    const viewsForViewport = ['overview', 'ask', 'actions', 'progress'];
    for (const v of viewsForViewport) {
      await page.evaluate((viewName) => {
        if (viewName === 'ask') window.OPS_EXP2.state.activeConvId = '__NEW__';
        window.OPS_EXP2.navigate(viewName);
      }, v);
      await nextFrame(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      const shotName = v === 'overview' ? `viewport_${label}.png` : `viewport_${label}_${v}.png`;
      viewportResults.push({ label: `${label}:${v}`, width: w, height: h, horizontalOverflow: overflow });
      if (!SKIP_VISUAL_SHOTS) {
        await safeShot(page, path.join(SHOTS_DIR, shotName));
      }
      if (overflow) {
        defects.push({ defect_key: `overflow_${label}_${v}`, category: 'responsive', severity: 'high', title: `Horizontal overflow detected at ${label} on ${v} (${w}x${h})`, screen_id: `${label}_${v}` });
      }
    }
  }

  // 9. Console errors & Failed API requests become tracked QA defects
  if (consoleErrors.length) {
    defects.push({ defect_key: 'console_errors', category: 'runtime', severity: 'high', title: `${consoleErrors.length} console/page runtime error(s)`, detail: consoleErrors.slice(0, 5).join(' | '), screen_id: 'global' });
  }
  if (failedRequests.length) {
    defects.push({ defect_key: 'failed_network', category: 'network', severity: 'high', title: `${failedRequests.length} failed API request(s)`, detail: JSON.stringify(failedRequests.slice(0, 5)), screen_id: 'global' });
  }

  // 10. Save sanitized machine-readable JSON + Markdown QA report
  const durationMs = Date.now() - qaStartedAt;
  const report = {
    generated_at: new Date().toISOString(),
    commit_sha: process.env.GITHUB_SHA || 'local',
    target_url: BASE_URL,
    status: defects.length ? 'failed' : 'passed',
    summary: {
      suite_tier: SUITE_TIER,
      duration_ms: durationMs,
      visual_shots_skipped: SKIP_VISUAL_SHOTS,
      screens_checked: EXPERIENCE_2_SCREENS.length,
      legacy_routes_verified: LEGACY_REQUIRED_ROUTES.length,
      viewports: viewportResults,
      localization: langChecks,
      svg_charts_on_overview: svgCount,
      design_reference_checks: designChecks,
      theme_light_vs_dark_diff_pct: themeDiff.diffPct,
      console_error_count: consoleErrors.length,
      failed_request_count: failedRequests.length,
      defect_count: defects.length,
    },
    visual_comparisons: visualComparisons,
    defects,
    screenshots: fs.readdirSync(SHOTS_DIR).filter((f) => f.endsWith('.png')),
  };

  fs.writeFileSync(path.join(REPORT_DIR, 'ops-qa-report.json'), JSON.stringify(report, null, 2));

  const md = [
    `# OPS Automated QA Report (${report.status.toUpperCase()})`,
    `- **Timestamp:** ${report.generated_at}`,
    `- **Target:** ${BASE_URL}`,
    `- **Commit:** ${report.commit_sha}`,
    `- **Screens Checked:** ${report.summary.screens_checked}`,
    `- **Legacy Routes Checked:** ${report.summary.legacy_routes_verified}`,
    `- **Defects:** ${defects.length}`,
    '',
    '## Viewports',
    ...viewportResults.map((v) => `- ${v.label} (${v.width}x${v.height}): overflow=${v.horizontalOverflow}`),
    '',
    '## Defects',
    ...(defects.length ? defects.map((d) => `- **[${d.severity.toUpperCase()}]** ${d.title} (${d.screen_id}) — ${d.detail || ''}`) : ['- None detected.']),
  ].join('\n');
  fs.writeFileSync(path.join(REPORT_DIR, 'ops-qa-report.md'), md);

  // Product defects are asserted before the reporting step, so a broken ingest can never mask them (#16).
  expect.soft(defects, `QA Defects detected: ${JSON.stringify(defects)}`).toEqual([]);

  // Push sanitized run to OPS HQ Quality Control if ingest key provided (assert 200 OK — never swallow 422/500!)
  const ingestKey = process.env.OPS_QA_INGEST_KEY || '';
  if (ingestKey) {
    const ingestRes = await fetch(`${API_BASE}/ops-hq/qa/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ingestKey}` },
      body: JSON.stringify({
        run_source: process.env.CI ? 'github_actions' : 'local_playwright',
        commit_sha: report.commit_sha,
        target_url: BASE_URL,
        status: report.status,
        summary: report.summary,
        defects,
        screenshots: report.screenshots.slice(0, 60),
      }),
    });
    expect(ingestRes.ok, `OPS HQ QA ingest failed with status ${ingestRes.status}`).toBe(true);
    const latestRes = await fetch(`${API_BASE}/ops-hq/qa/latest`, {
      headers: { Authorization: `Bearer ${ingestKey}` },
    });
    expect(latestRes.ok, `OPS HQ QA /latest failed with status ${latestRes.status}`).toBe(true);
  }

  await context.close();
});
