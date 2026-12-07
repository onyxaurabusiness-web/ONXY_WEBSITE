import { test, expect, Page } from '@playwright/test';
import { settle, widths, name } from './shoot';
const pages: string[] = require('./routes');

/* Responsive and overlap checks for every page at every width, with a full-page screenshot in qa/after/<page>-<width>.png.
   Run from qa/:  npx playwright test responsive.spec.ts
   - nothing sticks out past the right or left edge (body has overflow-x: clip, so scrollWidth alone would hide it:
     each element's box is compared with the viewport instead; rows that scroll sideways on purpose are skipped)
   - the header is solid and sticky, and the page's first section starts below it
   - product cards never overlap each other, nor do the buttons in a button row
   - buttons are at least 44px tall on phones and tablets
   - the type is Playfair Display and Hanken Grotesk only */

async function overflow(page: Page) {
  return page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const clips = (el: Element) => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const ox = getComputedStyle(a).overflowX;
        if (ox !== 'visible') return true;
      }
      return false;
    };
    const hidden = (el: Element) => {
      for (let a: Element | null = el; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') return true;
        if ((a as HTMLElement).inert) return true;
      }
      return false;
    };
    const out: string[] = [];
    document.querySelectorAll('body *').forEach(el => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (r.right <= W + 1 && r.left >= -1) return;
      if (r.right <= 0) return; // wholly off the left edge on purpose (the forms' spam-trap field); it cannot scroll into view
      if (clips(el) || hidden(el)) return;
      if (getComputedStyle(el).position === 'fixed' && (r.left >= W || r.right <= 0)) return; // an off-canvas panel, closed
      out.push(`${el.tagName.toLowerCase()}.${String((el as HTMLElement).className || '').trim().split(/\s+/).join('.')} [${Math.round(r.left)}, ${Math.round(r.right)}]`);
    });
    return out.slice(0, 10);
  });
}

async function headerAndOverlaps(page: Page) {
  return page.evaluate(() => {
    const issues: string[] = [];
    const head = document.querySelector('header.nav') as HTMLElement | null;
    if (!head) issues.push('no header');
    else {
      const cs = getComputedStyle(head);
      if (!/sticky|fixed/.test(cs.position)) issues.push('header is not sticky: ' + cs.position);
      // the solid colour is painted by ::before (behind the menu panel)
      const bg = getComputedStyle(head, '::before').backgroundColor;
      const a = bg.startsWith('rgba') ? parseFloat(bg.split(',')[3]) : 1;
      if (a < 0.95) issues.push('header background is see-through: ' + bg);
      const first = document.querySelector('main > *') as HTMLElement | null;
      if (first) {
        const hb = head.getBoundingClientRect().bottom, ft = first.getBoundingClientRect().top + scrollY;
        if (ft < hb - 1) issues.push(`first section starts under the header (${Math.round(ft)} < ${Math.round(hb)})`);
      }
    }
    const boxes = (sel: string) => [...document.querySelectorAll(sel)].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
    const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    document.querySelectorAll('.pgrid').forEach((g, gi) => {
      const rs = [...g.children].map(c => c.getBoundingClientRect());
      rs.forEach((r, i) => rs.slice(i + 1).forEach((q, j) => { if (hit(r, q)) issues.push(`product cards ${i} and ${i + j + 1} overlap in grid ${gi}`); }));
    });
    document.querySelectorAll('.btnrow').forEach((row, ri) => {
      const rs = [...row.querySelectorAll(':scope > .btn, :scope > a, :scope > button')].map(c => c.getBoundingClientRect()).filter(r => r.width);
      rs.forEach((r, i) => rs.slice(i + 1).forEach(q => { if (hit(r, q)) issues.push(`buttons overlap in button row ${ri}`); }));
    });
    if (innerWidth <= 1024) {
      boxes('main .btn').forEach((r, i) => { if (r.height < 43.5) issues.push(`button ${i} is ${Math.round(r.height)}px tall`); });
    }
    return issues;
  });
}

async function fonts(page: Page) {
  return page.evaluate(() => {
    const fams = new Set<string>();
    document.querySelectorAll('body, h1, h2, h3, p, a, button').forEach(e => fams.add(getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()));
    return [...fams].filter(f => !/^(Playfair Display|Hanken Grotesk)$/.test(f));
  });
}

for (const p of pages) for (const w of widths) {
  test(`after ${p} @${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await settle(page, p);
    await page.screenshot({ path: `after/${name(p)}-${w}.png`, fullPage: true });
    expect.soft(await overflow(page), 'elements past the edge').toEqual([]);
    expect.soft(await headerAndOverlaps(page), 'header and overlaps').toEqual([]);
    expect.soft(await fonts(page), 'fonts other than the brand pair').toEqual([]);
  });
}
