import { test, expect } from '@playwright/test';

// #15, E241-02/06: text is large and dark enough on every screen, and a thumb can hit every control on a phone.
const BASE_URL = process.env.OPS_BASE_URL || 'http://127.0.0.1:18441';
const API_BASE = process.env.OPS_API_BASE || 'http://127.0.0.1:18442';
const LIVE_API = 'https://ops-intelligence-production.up.railway.app';
const VIEWS = ['overview', 'brief', 'ask', 'actions', 'progress', 'memory', 'journal', 'community', 'settings'];
const DOMAINS = ['financial', 'product', 'inventory', 'customer', 'marketing', 'market', 'forecasting', 'simulator', 'tax', 'reports', 'stage3d'];

test.skip(!/127\.0\.0\.1|localhost/.test(API_BASE), 'Runs against the isolated harness only.');

const audit = () => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = (c) => { const f = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const over = (under, c) => under.map((v, i) => v * (1 - c[3]) + c[i] * c[3]);
  const out = new Set();
  const walk = document.createTreeWalker(document.querySelector('.app') || document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.nodeValue.trim(), e = n.parentElement;
    if (text.length < 2 || parseFloat(getComputedStyle(e || document.body).fontSize) === 0 || !e?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('svg, option, script, style, .sr-only, .ops-acct-avatar, .ops-cust-avatar, .ops-bell-badge, .ops-qn-launch, .oc-avatar, :disabled')) continue;
    const cs = getComputedStyle(e), size = parseFloat(cs.fontSize), name = `${e.tagName}.${String(e.className).split(' ')[0]} "${text.slice(0, 24)}"`;
    if (size < 12.5) out.add(`small ${size}px ${name}`);
    const layers = []; let image = false;
    for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage !== 'none') { image = true; break; } const c = rgba(s.backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] > .99) break; }
    if (image) continue;
    const bg = layers.reverse().reduce(over, [255, 255, 255]), fg = over(bg, rgba(cs.color));
    const [a, b] = [lum(fg), lum(bg)].sort((p, q) => q - p), ratio = (a + .05) / (b + .05);
    const large = size >= 24 || (size >= 18.6 && Number(cs.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) out.add(`contrast ${ratio.toFixed(2)} ${name}`);
  }
  if (innerWidth < 900) for (const e of document.querySelectorAll('#exp2-root :is(button, select, summary, input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="hidden"], [type="file"])), #exp2-tabbar button, header.top :is(button, select)')) {
    const r = e.getBoundingClientRect();
    // Treemap tiles are sized by share of revenue; the same product opens from the table below.
    if (e.checkVisibility({ visibilityProperty: true }) && r.height && r.height < 43.5 && !e.matches('.od-tile')) out.add(`target ${Math.round(r.height)}px ${e.tagName}.${String(e.className).split(' ')[0]} "${(e.textContent || e.id).trim().slice(0, 20)}"`);
  }
  return [...out];
};

for (const [width, lang, theme] of [[1440, 'tr', 'light'], [1440, 'en', 'dark'], [390, 'de', 'light']]) {
  test(`Text and controls are easy to read and hit at ${width}px (${lang}, ${theme})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 900 });
    await context.route(`${LIVE_API}/**`, async (route) => {
      const res = await route.fetch({ url: route.request().url().replace(LIVE_API, API_BASE) });
      await route.fulfill({ response: res }).catch(() => {});
    });
    await context.addInitScript(([l, t]) => { localStorage.setItem('ops-language', l); localStorage.setItem('ops-theme', t); }, [lang, theme]);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}/app.html?demo=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#exp2-demo-reset-btn'), null, { timeout: 20_000 });
    const problems = {};
    for (const [view, domain] of [...VIEWS.map((v) => [v]), ...DOMAINS.map((d) => ['insights', d])]) {
      await page.evaluate(([v, d]) => window.OPS_EXP2.navigate(v, d ? { insightDomain: d } : {}), [view, domain]);
      await page.waitForTimeout(500);
      const found = await page.evaluate(audit);
      if (found.length) problems[domain || view] = found;
    }
    expect(problems).toEqual({});

    const nav = await page.evaluate(() => {
      window.OPS_EXP2.navigate('actions');
      const on = document.querySelector('aside [data-exp2-nav="actions"]'), off = document.querySelector('aside [data-exp2-nav="ask"]'), set = document.querySelector('aside [data-exp2-nav="settings"]').getBoundingClientRect();
      return { current: on.getAttribute('aria-current'), on: Number(getComputedStyle(on).fontWeight), off: Number(getComputedStyle(off).fontWeight), size: parseFloat(getComputedStyle(off).fontSize), settingsInView: set.bottom <= innerHeight };
    });
    expect(nav.current).toBe('page');
    expect(nav.on).toBeGreaterThanOrEqual(600);
    expect(nav.on).toBeGreaterThan(nav.off);
    expect(nav.size).toBeGreaterThanOrEqual(15);
    expect(nav.settingsInView).toBe(true);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  });
}
