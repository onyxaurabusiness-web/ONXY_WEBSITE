import { defineConfig } from '@playwright/test';
// Baseline run: serves a clean copy of main (the site before this round) on port 5182.
export default defineConfig({
  testDir: '.', testMatch: 'baseline.spec.ts', timeout: 90_000, workers: 4, reporter: 'dot',
  use: { baseURL: 'http://localhost:5182', channel: 'chrome', reducedMotion: 'reduce' },
  webServer: { command: 'node "C:/Users/Director/AppData/Local/Temp/claude/s/441460903979/scratchpad/before-site/scripts/dev.js" 5182', url: 'http://localhost:5182', reuseExistingServer: false },
});
