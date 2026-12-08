import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  // Branded Chrome ships the H.264 decoder; Playwright's bundled Chromium may not (05-architecture risk).
  use: { channel: 'chrome' },
});
