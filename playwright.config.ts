import { defineConfig } from '@playwright/test';

/**
 * Browser tests run against the dev server. They use the installed Google
 * Chrome (channel "chrome") so no extra browser download is required; set
 * PW_CHANNEL= (empty) to use Playwright's bundled Chromium instead.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL: process.env.PW_BASE_URL ?? 'http://localhost:5173',
    viewport: { width: 1600, height: 960 },
    channel: process.env.PW_CHANNEL ?? 'chrome',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev:web',
    url: process.env.PW_BASE_URL ?? 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
