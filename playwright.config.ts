import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 4317);
// Set PW_CHANNEL=msedge to use an installed browser instead of Playwright's.
const channel = process.env.PW_CHANNEL;

// Chromium everywhere; the projects differ in viewport, pixel ratio and touch.
const device = (name: string) => {
  return {
    ...devices[name]!,
    defaultBrowserType: 'chromium' as const,
    channel,
  };
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}/trainle/`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'iphone', use: device('iPhone 13') },
    { name: 'pixel', use: device('Pixel 7') },
    { name: 'desktop', use: device('Desktop Chrome') },
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}/trainle/`,
    reuseExistingServer: !process.env.CI,
  },
});
