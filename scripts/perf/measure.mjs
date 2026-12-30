// The service worker is left out: the browser cannot slow its downloads down, which would flatter the 4G numbers.
// Measures sign-in, first figures, reload and moving between screens on the isolated QA server.
// node scripts/perf/measure.mjs --label before --net desktop|mobile4g --n 30 --out file.json [--static 18451 --api 18442]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SITE = `http://127.0.0.1:${arg('static', '18451')}`, API = `http://127.0.0.1:${arg('api', '18442')}`;
const N = Number(arg('n', '30')), NET = arg('net', 'desktop'), OUT = arg('out', '');
const EMAIL = 'qa-reviewer@ops-verify.local', PASSWORD = 'OpsQaLocalPass!2026';
const nets = {
  desktop: { viewport: { width: 1440, height: 900 }, down: 50e6 / 8, up: 20e6 / 8, latency: 20, cpu: 1 },
  mobile4g: { viewport: { width: 390, height: 844 }, down: 9e6 / 8, up: 9e6 / 8, latency: 170, cpu: 4, mobile: true },
}[NET];

const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
const samples = [], failures = [];
const quiet = (ms) => new Promise((r) => setTimeout(r, ms));

const probe = (api) => {
  localStorage.setItem('ops_api_base', api);
  const seen = window.__perf = { t: {} };
  const mark = (k) => { if (!(k in seen.t)) seen.t[k] = performance.now(); };
  const look = () => {
    const html = document.documentElement;
    const form = document.querySelector('#ops-form-login input[name=email]');
    if (form && form.offsetParent) mark('form');
    if (html && document.querySelector('.ops-auth-gate, #ops-auth-gate, .ops-auth-card') && !html.classList.contains('ops-auth-locked')) mark('unlocked');
    const x = window.OPS_EXP2, root = document.getElementById('exp2-root');
    if (x && x.state.bundle && x.state.bundle.kpis.revenue != null && root && !root.querySelector('.od-first-load') && root.innerText.length > 300) mark('figures');
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};

// Files the site itself had to send since the last question (counted at the server, so a cached file does not count).
const sent = async () => (await fetch(SITE + '/__stats')).json();

async function sample(i) {
  await fetch(API + '/qa/cold', { method: 'POST' });
  const s = { i };
  await sent();
  const context = await browser.newContext({ viewport: nets.viewport, isMobile: Boolean(nets.mobile), hasTouch: Boolean(nets.mobile), serviceWorkers: 'block' });
  await context.addInitScript(probe, API);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  // Nothing outside this machine: no production API, no Shopify or Google file (their cost is not in these numbers).
  await cdp.send('Network.setBlockedURLs', { urls: ['*://*.shopify.com/*', '*://*.railway.app/*', '*://*.googleapis.com/*', '*://*.gstatic.com/*'] });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, downloadThroughput: nets.down, uploadThroughput: nets.up, latency: nets.latency });
  if (nets.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: nets.cpu });
  let calls = [], open = 0, last = Date.now();
  page.on('request', (r) => { open += 1; last = Date.now(); if (r.url().startsWith(API) && r.method() !== 'OPTIONS') calls.push({ url: r.url().slice(API.length), t: Date.now() }); });
  const done = () => { open -= 1; last = Date.now(); };
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  page.on('response', (r) => { if (r.status() >= 500) failures.push({ i, status: r.status(), url: r.url() }); });
  const settle = async () => { const until = Date.now() + 40_000; while (Date.now() < until && (open > 0 || Date.now() - last < 900)) await quiet(50); return last; };
  const mark = (k) => page.waitForFunction((n) => window.__perf.t[n], k, { timeout: 30_000 }).then((h) => h.jsonValue());

  // 1. Cold: nothing cached, the sign-in page
  await page.goto(`${SITE}/app.html?auth=login`, { waitUntil: 'commit' });
  s.cold_shell = await mark('form');
  await page.waitForFunction(() => window.OPS_EXP2 && document.readyState === 'complete');
  s.cold_ready = await page.evaluate(() => performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd);
  await settle();
  ({ files: s.cold_files, bytes: s.cold_bytes } = await sent());

  // 2. Sign in, first figures
  const before = await (await fetch(API + '/qa/counters')).json();
  await page.fill('#ops-form-login input[name=email]', EMAIL);
  await page.fill('#ops-form-login input[name=password]', PASSWORD);
  calls = [];
  const clicked = Date.now();
  const t0 = await page.evaluate(() => { const t = performance.now(); document.querySelector('#ops-form-login .ops-auth-submit').click(); return t; });
  s.login_unlocked = await mark('unlocked') - t0;
  s.login_figures = await mark('figures') - t0;
  s.login_settled = await settle() - clicked;
  s.login_calls = calls.length;
  s.login_bundles = calls.filter((c) => c.url.startsWith('/exp2/bundle')).length;
  s.login_waterfall = i === 0 ? calls.map((c) => ({ url: c.url, at: c.t - clicked })) : undefined;
  const after = await (await fetch(API + '/qa/counters')).json();
  s.login_db_calls = after.db_calls - before.db_calls;
  s.login_shop_downloads = after.shop_downloads - before.shop_downloads;

  // 3. Moving between screens: first visit, then again
  const go = (view, opts) => page.evaluate(([v, o]) => new Promise((done) => {
    const t = performance.now();
    window.OPS_EXP2.navigate(v, o);
    requestAnimationFrame(() => setTimeout(() => done(performance.now() - t), 0));
  }), [view, opts || {}]);
  const views = [['actions'], ['insights', { insightDomain: 'financial' }], ['memory'], ['progress'], ['overview']];
  s.tab_first = []; s.tab_again = [];
  for (const v of views) { s.tab_first.push(await go(...v)); await settle(); }
  for (const v of views) { s.tab_again.push(await go(...v)); await quiet(120); }
  await settle();

  // 4. Warm: the same signed-in visitor opens the app again
  calls = []; await sent();
  await page.goto(`${SITE}/app.html`, { waitUntil: 'commit' });
  s.warm_shell = await mark('unlocked');
  s.warm_figures = await mark('figures');
  await settle();
  ({ files: s.warm_files, bytes: s.warm_bytes } = await sent());
  s.warm_calls = calls.length;
  s.warm_bundles = calls.filter((c) => c.url.startsWith('/exp2/bundle')).length;
  if (i === 0 && OUT) await page.screenshot({ path: OUT.replace(/\.json$/, '.png') });
  await context.close();
  return s;
}

for (let i = -1; i < N; i += 1) { // the first round only warms the server up and is thrown away
  try { const s = await sample(i); if (i >= 0) samples.push(s); if (i % 5 === 0) console.log(NET, i, Math.round(s.login_figures), Math.round(s.warm_figures)); }
  catch (e) { failures.push({ i, error: String(e).slice(0, 300) }); console.log('fail', i, String(e).slice(0, 200)); }
}
await browser.close();

const q = (xs, p) => { const a = [...xs].sort((x, y) => x - y); return a.length ? Math.round(a[Math.min(a.length - 1, Math.ceil(p * a.length) - 1)] * 10) / 10 : null; };
const summary = {};
for (const k of Object.keys(samples[0] || {})) {
  if (['i', 'login_waterfall'].includes(k)) continue;
  const xs = samples.flatMap((s) => s[k]);
  summary[k] = { n: xs.length, p50: q(xs, 0.5), p95: q(xs, 0.95), max: q(xs, 1) };
}
const report = { label: arg('label', ''), net: NET, samples: samples.length, failures, delays: arg('delays', ''), at: new Date().toISOString(), summary, waterfall: samples[0]?.login_waterfall, raw: samples.map(({ login_waterfall, ...r }) => r) };
if (OUT) fs.writeFileSync(OUT, JSON.stringify(report, null, 1));
console.table(summary);
if (failures.length) console.log('failures', failures.length, JSON.stringify(failures.slice(0, 5)));
