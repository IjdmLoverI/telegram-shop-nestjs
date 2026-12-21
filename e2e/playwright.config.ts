import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  // All tests share one running shop.
  workers: 2,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list']],
  use: {
    baseURL: process.env.SHOP_URL ?? 'http://localhost:3400',
    locale: 'uk-UA',
    timezoneId: 'Europe/Kyiv',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'layout', testMatch: 'layout.spec.ts', use: devices['Desktop Chrome'] },
    {
      name: 'desktop',
      testIgnore: 'layout.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
    },
    {
      name: 'phone',
      testIgnore: 'layout.spec.ts',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
  ],
});
