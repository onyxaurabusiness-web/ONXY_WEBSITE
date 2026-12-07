import { Page } from '@playwright/test';
// Load a page, scroll through it so lazy images and reveal animations run, then return to the top.
export async function settle(page: Page, p: string) {
  await page.goto(p, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.evaluate(async () => {
    const h = () => document.documentElement.scrollHeight;
    for (let y = 0; y < h(); y += Math.round(innerHeight * 0.8)) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
    scrollTo(0, 0); await new Promise(r => setTimeout(r, 300));
    await document.fonts.ready;
  });
}
export const widths = [320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920];
export const name = (p: string) => p.replace(/\W+/g, '_').replace(/^_|_$/g, '') || 'home';
