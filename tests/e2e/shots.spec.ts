import { test } from '@playwright/test';
import { CONSULTING_PLAUSIBLE, MT_PLAUSIBLE } from '../paths';
import { answer, finishStep, missionOf, openHome, start } from './player';

const out = process.env.SHOTS;
test.skip(!out, 'Chỉ chạy khi cần chụp màn hình: SHOTS=<thư mục> npx playwright test shots');

for (const [device, viewport] of [['desktop', { width: 1280, height: 760 }], ['phone', { width: 390, height: 844 }]] as const) {
  for (const view of ['3d', '2d'] as const) {
    for (const [site, path] of [['mt', MT_PLAUSIBLE], ['consulting', CONSULTING_PLAUSIBLE]] as const) {
      test(`${device} ${view} ${site}`, async ({ browser }) => {
        const page = await browser.newPage({ viewport, deviceScaleFactor: device === 'phone' ? 2 : 1, reducedMotion: 'reduce' });
        let n = 0;
        const shot = async (name: string) => {
          await page.waitForTimeout(350);
          await page.screenshot({ path: `${out}/${device}-${view}-${site}-${String(n++).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 82 });
        };
        await openHome(page, view);
        await shot('home');
        await start(page, site);
        const { steps } = missionOf(site);
        for (let i = 0; i < steps.length; i++) {
          await page.waitForTimeout(100);
          await shot(steps[i].id);
          await answer(page, steps[i], path);
          if (['inspect', 'rank', 'classify'].includes(steps[i].kind)) await shot(`${steps[i].id}-xong`);
          await finishStep(page, i, steps.length);
        }
        await shot('phan-hoi');
        await page.locator('.review').nth(4).evaluate((d: HTMLDetailsElement) => { d.open = true; d.scrollIntoView(); });
        await shot('phan-hoi-chi-tiet');
        await page.close();
      });
    }
  }
}
