// The public home page: the sample business must add up, answer a decision, and work without 3D, on phones and by keyboard.
import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { steadyClock, sweep } from '../../scripts/qa/text_over_scene.mjs';

test.use({ launchOptions: {
  ...(process.env.OPS_CHROMIUM_PATH ? { executablePath: process.env.OPS_CHROMIUM_PATH } : {}),
  // Chromium's own switches; Safari's engine refuses to start with them.
  ...(process.env.OPS_BROWSER === 'webkit' ? {} : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }),
} });

const digits = (s) => Number(s.replace(/[^\d]/g, ''));

async function open(page, { lang = 'tr', noGl = false, w = 1440, h = 900 } = {}) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/railway\.app/, (r) => r.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: w, height: h });
  await page.addInitScript(([l, off]) => {
    localStorage.setItem('ops-language', l);
    if (off) HTMLCanvasElement.prototype.getContext = () => null;
  }, [lang, noGl]);
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(noGl ? '.story.is-flat' : '.story.is-live', { timeout: 30_000 });
  return errors;
}

test('sample figures add up and are labelled as sample', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('.sample')).toHaveText('Örnek veri');
  const rows = (await page.locator('.ledger dd').allInnerTexts()).map(digits);
  const [sales, ...rest] = rows, left = rest.pop();
  expect(sales - rest.reduce((a, b) => a + b, 0)).toBe(left);
  expect(left).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('stopping the losing channel changes every figure, and can be undone', async ({ page }) => {
  await open(page);
  const cell = (row, tag) => page.locator(`.change [data-row="${row}"] ${tag}`);
  const before = digits(await page.locator('.ledger .total dd').innerText());
  await page.locator('#tiktok-btn').click();
  await expect(cell('spend', 'b')).toHaveText('₺0');
  const profit = digits(await cell('profit', 'b').innerText());
  const salesLost = digits(await cell('sales', 's').innerText()) - digits(await cell('sales', 'b').innerText());
  // Sales fall while profit rises: the point of the story, checked with the page's own numbers.
  expect(salesLost).toBeGreaterThan(0);
  expect(profit).toBeGreaterThan(before);
  await page.locator('#tiktok-btn').click();
  await expect(cell('profit', 'b')).toHaveText(new RegExp(before.toLocaleString('tr-TR').replace('.', '\\.')));
  await page.locator('#tiktok-range').focus();
  await page.keyboard.press('Home');
  await expect(cell('spend', 'b')).toHaveText('₺0');
});

test('without WebGL a still picture stands in and the decision still works', async ({ page }) => {
  const errors = await open(page, { noGl: true });
  expect(await page.locator('.stage-poster').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  for (const n of [0, 1, 2, 3, 4]) for (const v of ['', '-phone']) expect((await page.request.get(`/assets/home/scene-${n}${v}.webp`)).ok()).toBe(true);
  expect((await page.request.get('/assets/home/og.jpg')).ok()).toBe(true);
  await page.locator('#tiktok-btn').click();
  await expect(page.locator('.change [data-row="spend"] b')).toHaveText('₺0');
  expect(errors).toEqual([]);
});

for (const [name, frame] of [['quick', 16], ['very slow', 150], ['almost frozen', 2500]]) {
  test(`${name} machine: the 3D scene ${frame < 100 ? 'stays' : 'gives way to the still picture, also after a reload'}`, async ({ page }) => {
    // The page's clock moves by a fixed step per frame, so the result does not depend on the speed of the test machine.
    await page.addInitScript((ms) => {
      const next = window.requestAnimationFrame.bind(window); let clock = 1000, seen = 0; window.__frames = 0;
      performance.now = () => clock;
      window.requestAnimationFrame = (cb) => next((real) => { if (real !== seen) { seen = real; clock += ms; window.__frames++; } cb(clock); });
    }, frame);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/railway\.app/, (r) => r.abort());
    await page.setViewportSize({ width: 390, height: 844 });
    const load = () => page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await load();
    if (frame < 100) {
      await page.waitForSelector('.story.is-live', { timeout: 30_000 });
      const from = await page.evaluate(() => window.__frames);
      await page.waitForFunction((n) => { requestAnimationFrame(() => {}); return window.__frames > n + 60; }, from, { timeout: 60_000 });
      await expect(page.locator('.story')).toHaveClass(/is-live/);
      await expect(page.locator('.story')).not.toHaveClass(/is-flat/);
    } else {
      await page.waitForSelector('.story.is-flat:not(.is-live)', { timeout: 30_000 });
      await expect(page.locator('.stage-poster')).toHaveCSS('opacity', '1');
      await expect(page.locator('#stage-canvas')).toHaveCSS('opacity', '0');
      await page.locator('#tiktok-btn').click();
      await expect(page.locator('.change [data-row="spend"] b')).toHaveText('₺0');
      const scenes = []; page.on('request', (r) => { if (r.url().includes('/home-scene.js')) scenes.push(r.url()); });
      await load();
      await page.waitForSelector('.story.is-flat', { timeout: 30_000 });
      expect(scenes).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

for (const lang of ['tr', 'en', 'de']) {
  test(`${lang}: fits every width, story text clears the header, no missing text`, async ({ page }) => {
    const errors = await open(page, { lang });
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    for (const [w, h] of [[1440, 900], [1280, 720], [768, 1024], [390, 844], [320, 640]]) {
      await page.setViewportSize({ width: w, height: h });
      // On a slow machine the 3D scene can hold the page on the previous size for longer than any fixed pause.
      await page.waitForFunction(([x, y]) => innerWidth === x && innerHeight === y, [w, h]);
      // The new width is readable before the page has applied its rules for it, so let two whole frames pass, however long they take.
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      await page.waitForTimeout(150);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `overflow at ${w}`).toBeLessThanOrEqual(0);
      const wide = await page.evaluate(() => [...document.querySelectorAll('main :is(h1,h2,h3,p,dd,dt,button,.btn)')]
        .filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.strip, .tags') && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.textContent.trim().slice(0, 40)));
      expect(wide, `text off screen at ${w}`).toEqual([]);
      if (w > 860) {
        const tall = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.say')].map((e) => e.offsetHeight)));
        expect(tall, `story text must fit between header and chapter links at ${w}x${h}`).toBeLessThanOrEqual(h - 72 - 64);
      }
    }
    expect(await page.locator('main').innerText()).not.toMatch(/undefined|NaN|\[object/);
    expect(errors).toEqual([]);
  });
}

for (const [w, h] of [[1440, 900], [1280, 720], [1024, 768], [768, 1024], [390, 844], [320, 640]]) {
  test(`${w}x${h}: no text ever has the 3D scene behind it, while the camera moves and after`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.addInitScript(steadyClock);
    await page.route(/railway\.app/, (r) => r.abort());
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.story.is-live', { timeout: 40_000 });
    expect(await sweep(page, 10)).toEqual([]);
  });
}

// Package 03: headline, scene and controls each have a place of their own at every scroll position, with the 3D scene or its still picture.
for (const [w, h, lang] of [[1440, 900, 'tr'], [1280, 720, 'de'], [390, 844, 'tr']]) {
  test(`zones ${w}x${h} ${lang}: controls stay off the scene and the opening leaves no hole`, async ({ page }) => {
    await page.addInitScript(steadyClock);
    await page.addInitScript((l) => localStorage.setItem('ops-language', l), lang);
    await page.route(/railway\.app/, (r) => r.abort());
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.story:is(.is-live, .is-flat)', { timeout: 40_000 });
    const marks = await page.evaluate(() => {
      const story = document.querySelector('.story'), len = story.offsetHeight - innerHeight, edge = (c) => c.getBoundingClientRect().top + scrollY;
      const at = [0, 0.25, 0.5, 0.75, 1].map((f) => len * f);
      // Around each chapter's arrival, where the parts used to cross: entering, half way, in place.
      document.querySelectorAll('.chapter:not(.hero)').forEach((c, i) => [1.02, 0.95, 0.5, 0].slice(i ? 2 : 0).forEach((k) => at.push(edge(c) - innerHeight * k)));
      return [...at, innerHeight * 0.12, innerHeight * 0.24].map((y) => Math.round(Math.max(0, Math.min(len, y)))).sort((a, b) => a - b);
    });
    const problems = [];
    for (const y of marks) {
      await page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y);
      await page.waitForTimeout(500);
      const now = await page.evaluate(() => {
        const box = (s) => { const e = document.querySelector(s); if (!e || getComputedStyle(e).visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
        return { header: box('.nav'), words: box('.hero-copy'), stage: box('.stage'), dock: box('.dock'), links: box('.story-nav a:first-child') && { ...box('.story-nav a:first-child'), r: box('.story-nav a:last-child').r }, out: document.documentElement.scrollWidth - innerWidth };
      });
      const cross = (a, b) => Boolean(a && b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1);
      if (now.out > 0) problems.push(`${y}: ${now.out}px too wide`);
      if (cross(now.dock, now.links)) problems.push(`${y}: dock on the chapter links`);
      if (now.words && now.words.b > now.header.b && cross(now.words, now.dock)) problems.push(`${y}: dock on the headline`);
      if (w <= 860) { // the scene is a strip in the page's flow; what scrolls up passes beneath it
        if (now.dock && y < 40 && now.dock.t < now.stage.b - 1) problems.push(`${y}: dock on the scene`);
        continue;
      }
      if (now.dock && Math.abs(now.dock.b - (h - 24)) > 2) problems.push(`${y}: dock moved to ${Math.round(now.dock.b)}`);
      const css = await page.addStyleTag({ content: '.dock, .story-nav, .opsbot, .sample, .tags { visibility: hidden !important; } * { transition: none !important; }' });
      const png = PNG.sync.read(await page.screenshot({ scale: 'css' }));
      await css.evaluate((e) => e.remove());
      const drawn = (px, py) => { const i = (png.width * Math.round(py) + Math.round(px)) * 4; return png.data[i] < 244 || png.data[i + 1] < 238 || png.data[i + 2] < 226; };
      const share = (b) => { let n = 0, bad = 0; for (let py = b.t; py < b.b; py += 3) for (let px = Math.max(0, b.l); px < b.r; px += 3) { n++; if (drawn(px, py)) bad++; } return bad / n; };
      for (const name of ['dock', 'links']) if (now[name] && share(now[name]) > 0.01) problems.push(`${y}: scene behind ${name} (${share(now[name]).toFixed(3)})`);
      if (now.dock) { // the opening: the scene follows the words up
        const from = Math.max(now.header.b, now.words ? now.words.b : 0); let first = from;
        while (first < h - 100 && ![...Array(w / 4 | 0)].some((_, i) => drawn(i * 4, first))) first += 2;
        if (first - from > h * 0.16) problems.push(`${y}: ${Math.round(first - from)}px of nothing under the words`);
      }
    }
    expect(problems).toEqual([]);
  });
}

test('phone: menu opens, dock and assistant do not overlap, targets are large enough', async ({ page }) => {
  await open(page, { w: 390, h: 844 });
  await page.locator('.nav-toggle').click();
  await expect(page.locator('.navlinks a[href="#pricing"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.nav-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.opsbot')).toBeHidden();
  for (const b of await page.locator('.dock-keys button').all()) {
    const r = await b.boundingBox();
    expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44);
    await expect(b).toHaveAccessibleName(/\S/);
  }
  await page.locator('#ozellikler').scrollIntoViewIfNeeded();
  await expect(page.locator('.opsbot')).toBeVisible();
});
