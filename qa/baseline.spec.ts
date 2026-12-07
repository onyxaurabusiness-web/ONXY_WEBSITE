import { test } from '@playwright/test';
import { settle, widths, name } from './shoot';
const pages: string[] = require('./routes');
// Baseline: full-page screenshots of the site as it was before this round, in qa/before/<page>-<width>.png
for (const p of pages) for (const w of widths) {
  test(`before ${p} @${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await settle(page, p);
    await page.screenshot({ path: `before/${name(p)}-${w}.png`, fullPage: true });
  });
}
