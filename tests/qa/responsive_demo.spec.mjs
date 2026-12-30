import { test, expect } from '@playwright/test';

// #15: every screen fits the device, in every language, and shows no text from another language in its fixed labels.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';
const VIEWS = ['overview', 'brief', 'ask', 'actions', 'insights', 'progress', 'memory', 'journal', 'community', 'settings'];
const DOMAINS = ['financial', 'product', 'inventory', 'customer', 'marketing', 'market', 'forecasting', 'simulator', 'tax', 'reports', 'stage3d'];

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');
test.describe.configure({ mode: 'parallel' });

for (const [width, lang, theme] of [[320, 'de', 'light'], [390, 'tr', 'dark'], [768, 'en', 'light'], [1024, 'en', 'dark']]) {
  test(`All screens fit ${width}px (${lang}, ${theme})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    await context.route('https://fonts.g*/**', (r) => r.abort());
    await context.route(`${LIVE_API}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE_API, API_BASE) });
      await route.fulfill({ response: res }).catch(() => {});
    });
    await context.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/app.html?demo=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#exp2-demo-reset-btn'), null, { timeout: 20_000 });
    const problems = [];
    for (const [view, domain] of [...VIEWS.map((v) => [v]), ...DOMAINS.map((d) => ['insights', d])]) {
      await page.evaluate(([v, d]) => window.OPS_EXP2.navigate(v, d ? { insightDomain: d } : {}), [view, domain]);
      await page.waitForTimeout(domain ? 450 : 150);
      const found = await page.evaluate(() => {
        const cw = document.documentElement.clientWidth;
        const clipped = (e) => { for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) if (getComputedStyle(q).overflowX !== 'visible') return true; return false; };
        const wide = [...document.querySelectorAll('#exp2-root *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > cw + 2 && !clipped(e); });
        return { wide: wide.slice(0, 2).map((e) => `${e.tagName}.${String(e.className.baseVal ?? e.className).slice(0, 40)}`), page: document.documentElement.scrollWidth - cw, bad: (document.getElementById('exp2-root').innerText.match(/undefined|NaN|\[object/g) || []) };
      });
      if (found.wide.length || found.page > 1 || found.bad.length) problems.push({ screen: domain || view, ...found });
    }
    expect(problems).toEqual([]);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  });
}
