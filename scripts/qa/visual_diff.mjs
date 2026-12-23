/**
 * Visual Baseline Comparator & Before-After Side-by-Side Diff Generator.
 * Never overwrites qa/baselines/approved/ unless explicitly invoked with --init-baseline.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

export function comparePngFiles(baselinePath, currentPath, compareOutPath) {
  if (!fs.existsSync(baselinePath) || !fs.existsSync(currentPath)) {
    return { status: 'no_baseline', diffPct: null, compareFile: null };
  }
  const baseImg = PNG.sync.read(fs.readFileSync(baselinePath));
  const currImg = PNG.sync.read(fs.readFileSync(currentPath));

  const w = Math.min(baseImg.width, currImg.width);
  const h = Math.min(baseImg.height, currImg.height);
  const sizeMismatch = baseImg.width !== currImg.width || baseImg.height !== currImg.height;

  // Create 3-panel Before | Visual Diff | After composite PNG
  const out = new PNG({ width: w * 3, height: h });
  let changedPixels = 0;
  const totalPixels = w * h;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const iB = (y * baseImg.width + x) * 4;
      const iC = (y * currImg.width + x) * 4;

      const r1 = baseImg.data[iB], g1 = baseImg.data[iB + 1], b1 = baseImg.data[iB + 2], a1 = baseImg.data[iB + 3];
      const r2 = currImg.data[iC], g2 = currImg.data[iC + 1], b2 = currImg.data[iC + 2], a2 = currImg.data[iC + 3];

      const delta = Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2);
      const isDiff = delta > 28;
      if (isDiff) changedPixels++;

      // Panel 1: Approved Baseline ("Before")
      const o1 = (y * out.width + x) * 4;
      out.data[o1] = r1; out.data[o1 + 1] = g1; out.data[o1 + 2] = b1; out.data[o1 + 3] = a1;

      // Panel 2: Diff overlay (Red highlight where changed, dimmed elsewhere)
      const o2 = (y * out.width + (w + x)) * 4;
      if (isDiff) {
        out.data[o2] = 220; out.data[o2 + 1] = 38; out.data[o2 + 2] = 38; out.data[o2 + 3] = 255;
      } else {
        out.data[o2] = Math.round(r2 * 0.4 + 240 * 0.6);
        out.data[o2 + 1] = Math.round(g2 * 0.4 + 240 * 0.6);
        out.data[o2 + 2] = Math.round(b2 * 0.4 + 240 * 0.6);
        out.data[o2 + 3] = 255;
      }

      // Panel 3: Current Build ("After")
      const o3 = (y * out.width + (w * 2 + x)) * 4;
      out.data[o3] = r2; out.data[o3 + 1] = g2; out.data[o3 + 2] = b2; out.data[o3 + 3] = a2;
    }
  }

  fs.mkdirSync(path.dirname(compareOutPath), { recursive: true });
  fs.writeFileSync(compareOutPath, PNG.sync.write(out));

  const diffPct = Number(((changedPixels / Math.max(1, totalPixels)) * 100).toFixed(2));
  return {
    status: sizeMismatch ? 'dimension_changed' : (diffPct > 5.0 ? 'visual_drift' : 'matched'),
    diffPct,
    sizeMismatch,
    compareFile: compareOutPath,
  };
}

// CLI mode for explicit founder baseline initialization (`node scripts/qa/visual_diff.mjs --init-baseline`)
if (process.argv.includes('--init-baseline')) {
  const srcDir = path.resolve('qa/reports/latest/screenshots');
  const dstDir = path.resolve('qa/baselines/approved');
  fs.mkdirSync(dstDir, { recursive: true });
  if (fs.existsSync(srcDir)) {
    for (const f of fs.readdirSync(srcDir)) {
      if (f.endsWith('.png')) fs.copyFileSync(path.join(srcDir, f), path.join(dstDir, f));
    }
    console.log('Initialized approved visual baselines cleanly from latest verified captures.');
  }
}
