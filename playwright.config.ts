import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests drive the production build in a real browser. The suite
 * starts its own server on a free port with an isolated database and storage
 * directory, so no dev server needs to be running.
 *
 * `channel: 'chrome'` uses the Google Chrome installed on the machine instead
 * of downloading a separate Chromium build. On machines without Chrome, run
 * `npx playwright install chrome` (or change the channel to `chromium`).
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    channel: 'chrome',
    headless: true,
    acceptDownloads: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
