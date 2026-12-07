import { defineConfig, devices } from '@playwright/test';

const channel = process.env.MOPED_BROWSER_CHANNEL;
const devOrigin = process.env.MOPED_TEST_ORIGIN ?? 'http://127.0.0.1:5174';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [['list']],
  use: {
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [
    { name: 'desktop', testMatch: 'sandbox.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 }, baseURL: devOrigin } },
    { name: 'mobile', testMatch: 'mobile.spec.ts', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium', baseURL: devOrigin } },
    { name: 'production', testMatch: 'production.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 }, baseURL: 'http://127.0.0.1:5175' } },
  ],
  webServer: [
    ...(process.env.MOPED_TEST_ORIGIN ? [] : [{
      // Vite 8 otherwise rejects a second dev process while a player has this checkout open.
      command: 'npm run dev -- --port 5174 --strictPort --bypass-lock',
      url: devOrigin,
      reuseExistingServer: false,
      timeout: 30_000,
    }]),
    {
      command: 'npm run build && npm run preview -- --port 5175 --strictPort',
      url: 'http://127.0.0.1:5175',
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
