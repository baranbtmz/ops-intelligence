// Renders the still pictures the home page shows when 3D cannot run (no WebGL, data saver), plus the sharing image.
// Each picture has the shape of the area the live scene gets: a wide band under the headline, a block beside the text, a strip on phones.
// Rerun after changing home-scene.js:  python3 -m http.server 8000  &  node scripts/render-home-posters.mjs http://127.0.0.1:8000
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const base = process.argv[2] || 'http://127.0.0.1:8000';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
mkdirSync('assets/home', { recursive: true });

async function shot(width, height, chapter) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`${base}/robots.txt`);
  await page.setContent('<body style="margin:0;background:#FBF7EF"><canvas id="c" style="display:block;width:100vw;height:100vh"></canvas></body>');
  await page.addScriptTag({ url: `${base}/home-model.js` });
  await page.evaluate(async (p) => {
    const { createScene } = await import('/home-scene.js');
    const H = window.OPS_HOME_MODEL, m = H.compute({ tiktokSpend: H.base.channels[2].spend });
    m.lights = H.lights(m); m.channels.forEach((c, i) => { c.full = H.base.channels[i].spend; });
    const s = createScene({ canvas: document.getElementById('c'), still: true });
    s.resize(innerWidth, innerHeight);
    // Blank signs: one picture serves every language and currency.
    s.setState(m, { names: ['', '', '', '', ''], values: ['', '', '', '', ''] });
    s.setStory(p);
  }, chapter);
  await page.waitForTimeout(1500);
  return { page, png: await page.screenshot() };
}
async function save({ page, png }, file, type, quality) {
  const data = await page.evaluate(async ([b64, t, q]) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL(t, q).split(',')[1];
  }, [png.toString('base64'), type, quality]);
  writeFileSync(file, Buffer.from(data, 'base64'));
  await page.close();
}

await Promise.all([0, 1, 2, 3, 4].flatMap((i) => [
  shot(...(i ? [1320, 1120] : [1680, 720]), i).then((r) => save(r, `assets/home/scene-${i}.webp`, 'image/webp', 0.82)),
  shot(840, 640, i).then((r) => save(r, `assets/home/scene-${i}-phone.webp`, 'image/webp', 0.8)),
]));

const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await og.goto(`${base}/index.html`);
await og.setContent(`<link rel="stylesheet" href="${base}/ops-design.css"><body style="margin:0;background:#FBF7EF url(${base}/assets/home/scene-0.webp) center 100% / 1060px auto no-repeat;height:630px;overflow:hidden;text-align:center;color:#17140E">
  <p style="font:700 34px 'DM Sans';letter-spacing:-.04em;margin:38px 0 6px">OPS<span style="color:#C9963A">.</span></p><h1 style="font:500 76px/1 Newsreader;letter-spacing:-.032em;margin:0">İşletmenizin tamamını görün.</h1></body>`);
await og.waitForLoadState('networkidle');
await og.evaluate(() => document.fonts.ready);
writeFileSync('assets/home/og.jpg', await og.screenshot({ type: 'jpeg', quality: 86 }));
await browser.close();
