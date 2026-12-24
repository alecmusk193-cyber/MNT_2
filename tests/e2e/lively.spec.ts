import { expect, test, type Page } from '@playwright/test';
import { openHome } from './player';

const errors: string[] = [];
test.beforeEach(({ page }) => { errors.length = 0; page.on('pageerror', (e) => errors.push(e.message)); });
test.afterEach(() => expect(errors).toEqual([]));

/** Chạm lần lượt khắp cảnh cho tới khi có người đáp lời. */
async function tapPeople(page: Page) {
  const box = (await page.locator('.stage canvas').boundingBox())!;
  for (let y = box.height * 0.9; y > box.height * 0.35; y -= 14) for (let x = box.width * 0.05; x < box.width * 0.95; x += 14) {
    await page.mouse.click(box.x + x, box.y + y);
    if (await page.locator('.say').isVisible()) return;
  }
}

test('chạm vào một người thì họ đáp lời, nhiệm vụ không đổi', async ({ page }) => {
  await openHome(page, '3d');
  await page.click('[data-key=open-mt-hat-nang]');
  await expect(page.locator('.progress')).toContainText('Bước 1/11');
  await page.waitForTimeout(500);
  await tapPeople(page);
  await expect(page.locator('.say')).toHaveText(/.+/);
  await expect(page.locator('.say')).toBeHidden({ timeout: 6000 });
  await expect(page.locator('.progress')).toContainText('Bước 1/11');
});

test('máy đang giảm chuyển động: có nút cho mọi người cử động, chọn rồi thì nhớ', async ({ page }) => {
  await openHome(page, '3d');
  const stir = page.getByRole('button', { name: 'Cho mọi người cử động' });
  await stir.click();
  await expect(stir).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
  await page.reload();
  await expect(page.locator('.stage')).toHaveAttribute('data-view', '3d');
  await expect(stir).toBeHidden();
});

test('bấm vào cảnh rồi thì Enter vẫn chốt câu trả lời; đổi 2D, 3D qua lại không báo lỗi', async ({ page }) => {
  await openHome(page, '3d');
  await page.click('[data-key=open-mt-khuyen-mai]');
  await page.locator('.stage canvas').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await expect(page.locator('.option').first()).toBeHidden();
  await expect(page.locator('.say')).toBeHidden();
  for (const view of ['2d', '3d', '2d', '3d']) {
    await page.getByRole('button', { name: view === '2d' ? /2D/ : /3D/ }).click();
    await expect(page.locator('.stage')).toHaveAttribute('data-view', view);
  }
  await page.waitForTimeout(300);
  await expect(page.locator('.stage')).toHaveAttribute('data-view', '3d');
});
