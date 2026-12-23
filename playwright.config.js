import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 45_000,
  // Compressing a photo takes seconds, more so on a busy machine.
  expect: { timeout: 15_000 },
  reporter: 'line',
  // Uses the installed Chrome instead of downloading another browser.
  use: { baseURL: 'http://localhost:4173', channel: 'chrome' },
  webServer: [
    {
      // The built site, with the production security headers.
      command: 'pnpm preview --port 4173 --strictPort',
      url: 'http://localhost:4173',
    },
    {
      // The engine harness, which is never part of the build.
      command: 'pnpm dev --port 4174 --strictPort',
      url: 'http://localhost:4174/e2e/harness/',
    },
  ],
});
