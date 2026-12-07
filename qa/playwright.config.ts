import { defineConfig } from '@playwright/test';
// Uses the Google Chrome already installed on this computer (no browser download).
export default defineConfig({
  testDir: '.',
  timeout: 90_000,
  workers: 4,
  reporter: 'list',
  use: { baseURL: 'http://localhost:5181', channel: 'chrome', reducedMotion: 'reduce' },
  webServer: { command: 'node ../scripts/dev.js 5181', url: 'http://localhost:5181', reuseExistingServer: true },
});
