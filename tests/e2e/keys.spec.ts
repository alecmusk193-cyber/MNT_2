import { expect, test, type Page } from '@playwright/test';
import { openHome } from './player';

const answers = (page: Page, id: string) => page.evaluate((x) => JSON.parse(localStorage.getItem('mnt2.save.v2')!).sittings[x].answers, id);
async function start(page: Page, id: string) {
  await openHome(page, '2d');
  await page.click('[data-key=hall]');
  await page.click(`[data-key="exam-${id}"]`);
  await page.click('#go');
}

test('phím số chỉ trả lời câu đang có con trỏ', async ({ page }) => {
  await start(page, 'solve-dao');
  await page.click('#go');
  const many = page.locator('.study-q:has(.option input)');
  await expect(many.nth(1)).toBeVisible();
  const last = (await many.count()) - 1, id = (await many.nth(last).getAttribute('data-q'))!;
  await many.nth(last).locator('.option').first().click();
  await page.keyboard.press('2');
  await expect(many.nth(last).locator('.option input').nth(1)).toBeChecked();
  expect(Object.keys(await answers(page, 'solve-dao'))).toEqual([id]);
});

test('gõ số trong ô chọn không đổi phương án', async ({ page }) => {
  await start(page, 'solve-dam-lay');
  await page.locator('.option').nth(0).click();
  await page.locator('.option').nth(1).click();
  const picked = () => page.locator('.option input').evaluateAll((l) => l.map((x) => (x as HTMLInputElement).checked)), before = await picked();
  await page.locator('.site-ranges select').first().focus();
  await page.keyboard.press('1');
  expect(await picked()).toEqual(before);
});
