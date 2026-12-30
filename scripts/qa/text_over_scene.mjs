// Finds home page text that has the 3D scene (or any picture) behind it.
// It hides the text, photographs what is left, and counts pixels that differ from the plain surface behind each text block.
// CLI:  node scripts/qa/text_over_scene.mjs <base-url> [out.json]   (OPS_CHROMIUM_PATH picks the browser)
import { writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

export const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const TEXT = '.hero-copy :is(h1, p, .btn), .say :is(h2, p, dl, label, .btn, .goal > span)';

/** Moves the page's clock 80 ms per drawn frame: camera moves finish quickly and the "machine too slow" check stays quiet. */
export function steadyClock() {
  const next = window.requestAnimationFrame.bind(window); let clock = 1000, seen = 0;
  performance.now = () => clock;
  window.requestAnimationFrame = (cb) => next((real) => { if (real !== seen) { seen = real; clock += 80; } cb(clock); });
}

export async function textOverScene(page) {
  const boxes = await page.evaluate((sel) => {
    const stage = document.querySelector('.stage'), s = stage.getBoundingClientRect(), z = Number(getComputedStyle(stage).zIndex) || 0;
    const top = Math.max(document.querySelector('.nav').getBoundingClientRect().bottom, z > 0 && s.top < 80 ? s.bottom : 0);
    return [...document.querySelectorAll(sel)].map((e) => {
      const r = e.getBoundingClientRect(), y0 = Math.max(r.top, top), y1 = Math.min(r.bottom, innerHeight);
      return { text: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 36), x: Math.max(0, r.left), y: y0, w: Math.min(innerWidth, r.right) - Math.max(0, r.left), h: y1 - y0 };
    }).filter((b) => b.w > 4 && b.h > 4);
  }, TEXT);
  if (!boxes.length) return [];
  const css = await page.addStyleTag({ content: `${TEXT}, .story-nav, .dock, .opsbot { visibility: hidden !important; } * { transition: none !important; }` });
  const png = PNG.sync.read(await page.screenshot({ scale: 'css' }));
  await css.evaluate((e) => e.remove());
  return boxes.map((b) => {
    const at = (x, y) => { const i = (png.width * y + x) * 4; return [png.data[i], png.data[i + 1], png.data[i + 2]]; };
    const x0 = Math.ceil(b.x), x1 = Math.floor(b.x + b.w), y0 = Math.ceil(b.y), y1 = Math.floor(b.y + b.h), px = [];
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) px.push(at(x, y));
    // Plain surface = cream (251, 247, 239) to white, give or take the rounding of a soft edge. Everything else is a picture.
    const bad = px.filter(([r, g, bl]) => r < 248 || g < 245 || bl < 237).length;
    return { text: b.text, share: px.length ? bad / px.length : 0 };
  }).filter((b) => b.share > 0.002);
}

/** Scrolls through the whole story and returns every position where text had a picture behind it. */
export async function sweep(page, steps = 24) {
  const [top, len] = await page.evaluate(() => { const r = document.querySelector('.story').getBoundingClientRect(); return [r.top + scrollY, r.height - innerHeight]; });
  const out = [];
  for (let i = 0; i <= steps; i++) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.max(0, top + (len * i) / steps));
    // One look while the camera is still moving, one after it has settled.
    for (const wait of [60, 700]) {
      await page.waitForTimeout(wait);
      for (const hit of await textOverScene(page)) out.push({ step: i, moving: wait < 100, ...hit });
    }
  }
  return out;
}

if (process.argv[1]?.endsWith('text_over_scene.mjs')) {
  const { chromium } = await import('@playwright/test');
  const [, , base, file] = process.argv;
  const browser = await chromium.launch({ executablePath: process.env.OPS_CHROMIUM_PATH || undefined, args: GL_ARGS });
  const sizes = (process.env.SIZES || '1440x900,1280x720,1024x768,768x1024,390x844,320x640').split(',').map((s) => s.split('x').map(Number)), report = {};
  await Promise.all(sizes.map(async ([w, h]) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.addInitScript(() => localStorage.setItem('ops-language', 'tr'));
    await page.addInitScript(steadyClock);
    await page.route(/railway\.app/, (r) => r.abort());
    await page.goto(`${base}/index.html`);
    await page.waitForSelector('.story.is-live', { timeout: 40_000 });
    await page.waitForTimeout(1500);
    const hits = await sweep(page, Number(process.env.STEPS) || 16), looks = 2 * ((Number(process.env.STEPS) || 16) + 1);
    report[`${w}x${h}`] = { looks, positionsWithOverlap: new Set(hits.map((x) => `${x.step}${x.moving}`)).size, worstShare: +Math.max(0, ...hits.map((x) => x.share)).toFixed(3), blocks: [...new Set(hits.map((x) => x.text))] };
  }));
  await browser.close();
  console.log(JSON.stringify(report, null, 1));
  if (file) writeFileSync(file, JSON.stringify(report, null, 2));
}
