import { expect, test } from '@playwright/test';
import { CONSULTING_BEST, MT_BEST } from '../paths';
import { openHome, playAll, score, start } from './player';

// Trình duyệt tắt hẳn WebGL, không phải giả lập.
test.use({ launchOptions: { args: ['--disable-3d-apis', '--disable-gpu'] } });

for (const [site, best] of [['mt', MT_BEST], ['consulting', CONSULTING_BEST]] as const) {
  test(`không có WebGL: ${site} tự sang 2D và chơi trọn màn`, async ({ page }) => {
    await openHome(page, '3d', '2d');
    await expect(page.locator('.notice')).toContainText('không chạy được 3D');
    await expect(page.locator('#view-toggle')).toBeHidden();
    await page.click('.notice button');
    await start(page, site);
    await playAll(page, site, best, { viaPins: true });
    expect(await score(page)).toBe(100);
  });
}
