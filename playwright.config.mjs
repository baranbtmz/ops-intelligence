import { defineConfig } from '@playwright/test';
import fs from 'node:fs';

const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// Lets a sandbox or CI image reuse a preinstalled Chromium instead of downloading one.
const customChromium = process.env.OPS_CHROMIUM_PATH || '';
const useMacChrome = !process.env.CI && fs.existsSync(macChrome);

export default defineConfig({
  testDir: './tests/qa',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  workers: process.env.OPS_PW_WORKERS ? Number(process.env.OPS_PW_WORKERS) : 2,
  fullyParallel: false,
  reporter: [
    ['list'],
    ['json', { outputFile: 'qa/reports/latest/playwright-raw.json' }],
  ],
  use: {
    // OPS_BROWSER=webkit runs the same specs in Safari's engine.
    browserName: process.env.OPS_BROWSER || 'chromium',
    baseURL: process.env.OPS_BASE_URL || 'http://127.0.0.1:18441',
    headless: true,
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: customChromium ? { executablePath: customChromium } : useMacChrome ? { executablePath: macChrome } : {},
  },
});
