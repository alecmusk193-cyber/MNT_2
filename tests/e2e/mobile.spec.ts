import { expect, test } from '@playwright/test';
import { CONSULTING_BEST, MT_BEST } from '../paths';
import { openHome, playAll, score, start } from './player';

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

for (const [site, best, view] of [['mt', MT_BEST, '3d'], ['consulting', CONSULTING_BEST, '3d'], ['mt', MT_BEST, '2d'], ['consulting', CONSULTING_BEST, '2d']] as const) {
  test(`mobile ${view}: ${site} trọn màn, không tràn ngang, vùng bấm đủ lớn, ghim không đè nhau`, async ({ page }) => {
    await openHome(page, view);
    await start(page, site);
    await playAll(page, site, best, {
      each: async (step) => {
        const bad = await page.evaluate(() => {
          const out: string[] = [];
          const panel = document.querySelector('.panel')!;
          if (document.documentElement.scrollWidth > innerWidth || panel.scrollWidth > panel.clientWidth) out.push('tràn ngang');
          for (const el of document.querySelectorAll<HTMLElement>('.panel button, .option, .bin, .bar button, .panel summary')) {
            const r = el.getBoundingClientRect();
            if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push(`nhỏ: ${el.textContent} ${r.width}x${r.height}`);
          }
          return out;
        });
        expect(bad, step.id).toEqual([]);
      },
    });
    expect(await score(page)).toBe(100);
    expect(await page.evaluate(() => document.querySelector('.panel')!.scrollWidth <= document.querySelector('.panel')!.clientWidth)).toBe(true);
  });

  test(`mobile ${view}: ${site}, ghim ở bước quan sát không đè nhau`, async ({ page }) => {
    await openHome(page, view);
    await start(page, site);
    await page.locator('.option').first().click();
    await page.click('#go');
    await page.click('#go');
    await expect(page.locator('.pin').nth(5)).toBeVisible();
    await page.waitForTimeout(600);
    const overlaps = await page.evaluate(() => {
      const r = [...document.querySelectorAll('.pin')].map((e) => ({ t: e.textContent, b: e.getBoundingClientRect() }));
      const hit: string[] = [];
      r.forEach((a, i) => r.slice(i + 1).forEach((c) => {
        const w = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left), h = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top);
        if (w > 10 && h > 10) hit.push(`${a.t} và ${c.t}`);
      }));
      return hit;
    });
    expect(overlaps).toEqual([]);
  });
}
