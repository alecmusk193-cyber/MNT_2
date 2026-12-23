import { expect, test } from '@playwright/test';
import { CONSULTING2_BEST, CONSULTING3_BEST, CONSULTING_BEST, MT2_BEST, MT3_BEST, MT_BEST } from '../paths';
import { answer, finishStep, missionOf, openHome, playAll, score, start } from './player';

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

for (const [site, best, view] of [['mt', MT_BEST, '3d'], ['consulting', CONSULTING_BEST, '3d'], ['mt', MT_BEST, '2d'], ['consulting', CONSULTING_BEST, '2d'], ['mt-don-sai', MT2_BEST, '2d'], ['consulting-khach-san', CONSULTING2_BEST, '2d']] as const) {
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

test.describe('điện thoại 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const [site, best] of [['mt', MT_BEST], ['mt-don-sai', MT2_BEST], ['mt-khuyen-mai', MT3_BEST], ['consulting', CONSULTING_BEST], ['consulting-khach-san', CONSULTING2_BEST], ['consulting-dong-cua', CONSULTING3_BEST]] as const) {
    test(`${site}: mở bước nào cũng thấy ngay một lựa chọn hoặc ô nhập`, async ({ page }) => {
      await openHome(page, '2d');
      await start(page, site);
      const { steps } = missionOf(site);
      for (let i = 0; i < steps.length; i++) {
        await expect(page.locator('.progress')).toContainText(`Bước ${i + 1}/`);
        const gap = await page.evaluate(() => {
          const el = document.querySelector('#calc-input, .option, .source-closed, .unranked .rank-item, .bin, .part-head');
          return el ? document.querySelector('.cta')!.getBoundingClientRect().top - el.getBoundingClientRect().bottom : 0;
        });
        if (steps[i].kind !== 'calc') expect.soft(gap, steps[i].id).toBeGreaterThanOrEqual(0);
        await answer(page, steps[i], best);
        await finishStep(page, i, steps.length);
      }
    });
  }
  test('mẹo lần đầu không che ghim nào và vẫn thấy lựa chọn đầu tiên', async ({ page }) => {
    await openHome(page, '2d', '2d', true);
    await start(page, 'mt-don-sai');
    const { steps } = missionOf('mt-don-sai');
    const room = () => page.evaluate(() => document.querySelector('.cta')!.getBoundingClientRect().top - document.querySelector('.option, .source-closed')!.getBoundingClientRect().bottom);
    await expect(page.locator('.tip')).toBeVisible();
    expect(await room()).toBeGreaterThanOrEqual(0);
    await answer(page, steps[0], MT2_BEST);
    await finishStep(page, 0, steps.length);
    await expect(page.locator('.tip')).toBeVisible();
    expect(await room()).toBeGreaterThanOrEqual(0);
    const hidden = await page.locator('.pin').evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).length);
    expect(hidden).toBe(0);
  });
});

test('cỡ chữ rất lớn trên màn 360px không làm tràn ngang ở bước nào', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mnt2.save.v2', localStorage.getItem('mnt2.save.v2') ?? JSON.stringify({ version: 2, settings: { text: 2, tipsOff: true } })));
  await openHome(page, '2d');
  await start(page, 'consulting');
  const fits = () => page.evaluate(() => { const p = document.querySelector('.panel')!; return p.scrollWidth <= p.clientWidth && document.documentElement.scrollWidth <= innerWidth; });
  await playAll(page, 'consulting', CONSULTING_BEST, { each: async (step) => expect.soft(await fits(), step.id).toBe(true) });
  expect(await fits()).toBe(true);
});
