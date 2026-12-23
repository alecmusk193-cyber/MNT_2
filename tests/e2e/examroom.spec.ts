import { expect, test, type Page } from '@playwright/test';
import { openHome, pickExam } from './player';

const errors: string[] = [];
test.beforeEach(({ page }) => { errors.length = 0; page.on('pageerror', (e) => errors.push(e.message)); });
test.afterEach(() => expect(errors).toEqual([]));
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

/** Vào câu nhập số của đề làm quen, nơi có ô gõ. */
async function toNumber(page: Page) {
  await pickExam(page, 'lam-quen');
  await page.click('[data-key=exam-lam-quen]');
  await page.click('#go');
  await page.click('[data-nav="4"]');
  await page.click('#go');
  await page.click('#submit');
  await page.click('#go');
  for (let i = 0; i < 3; i++) { await page.click('#skip'); await page.click('#skip'); }
  await page.click('#go');
}

test.describe('điện thoại', () => {
  test.use(phone);
  test('chi tiết đề: Esc và nút đóng trả con trỏ về đúng đề', async ({ page }) => {
    await openHome(page, '2d');
    await pickExam(page, 'casey-kho-lanh');
    await expect(page.locator('dialog.room-ticket')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.room-ticket')).toBeHidden();
    await expect(page.locator('[data-id=casey-kho-lanh]')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.locator('label:has([data-key=muc-casey-kho-lanh-kho])').click();
    await expect(page.locator('dialog.room-ticket')).toBeVisible();
    await expect(page.locator('[data-key=exam-casey-kho-lanh-kho]')).toBeVisible();
    await page.click('.exit-sheet');
    await expect(page.locator('[data-id=casey-kho-lanh]')).toBeFocused();
  });
});

for (const size of [{ width: 1280, height: 760 }, phone.viewport]) test.describe(`${size.width}`, () => {
  test.use({ viewport: size });

  test('đang gõ dở: đồng hồ chạy, đổi 2D/3D và mở dữ liệu đều không mất chữ và con trỏ', async ({ page }) => {
    await openHome(page, '2d');
    await toNumber(page);
    const box = page.locator('#calc-input');
    await box.click();
    await box.pressSequentially('3.6');
    const t = await page.locator('.exam-clock .timer').textContent();
    await page.waitForTimeout(5000);
    expect(await page.locator('.exam-clock .timer').textContent()).not.toBe(t);
    await expect(box).toBeFocused();
    await page.keyboard.type('00');
    await expect(box).toHaveValue('3.600');
    await page.getByRole('button', { name: 'Cài đặt' }).click();
    await page.getByRole('button', { name: 'Chuyển sang bản 3D' }).click();
    await expect(page.locator('.stage')).toHaveAttribute('data-view', '3d');
    await expect(box).toHaveValue('3.600');
  });

  test('mở rộng dữ liệu: đồng hồ trong khung chạy, đóng lại đúng chỗ, hết giờ thì tự sang phần sau', async ({ page }) => {
    await page.clock.install();
    await openHome(page, '2d');
    await pickExam(page, 'mt-tong-hop');
    await page.click('[data-key=exam-mt-tong-hop]');
    await page.click('#go');
    while (!(await page.locator('.data-btn').count())) await page.click('#go');
    await page.locator('.ask .option').first().click();
    await page.click('.data-btn');
    const light = page.locator('.data-dialog');
    await expect(light).toBeVisible();
    const t = await light.locator('.timer').textContent();
    await page.clock.runFor(3000);
    expect(await light.locator('.timer').textContent()).not.toBe(t);
    await page.keyboard.press('Escape');
    await expect(light).toHaveCount(0);
    await expect(page.locator('.panel > .exam-data, .panel .exam-data')).toHaveCount(1);
    await expect(page.locator('.data-btn')).toBeFocused();
    await expect(page.locator('.ask .option input').first()).toBeChecked();
    await page.click('.data-btn');
    // Một thẻ khác lưu trong lúc đang xem thì khung không được tự đóng.
    await page.evaluate(() => { const k = 'mnt2.save.v2', s = JSON.parse(localStorage.getItem(k)!); s.settings.sound = !s.settings.sound; localStorage.setItem(k, JSON.stringify(s)); dispatchEvent(new StorageEvent('storage', { key: k })); });
    await page.clock.runFor(6000);
    await expect(light).toBeVisible();
    await page.clock.runFor(40 * 60_000);
    await expect(light).toHaveCount(0);
    await expect(page.locator('.sr')).toContainText('Hết giờ');
    await expect(page.locator('.rule-facts')).toBeVisible();
    await page.click('#go');
    await expect(page.locator('.exam-clock .timer')).toBeVisible();
  });

  test('phòng 3D: chọn bằng bàn máy, rời phòng thì phố trở lại như cũ', async ({ page }) => {
    await openHome(page, '3d');
    const street = await page.locator('.pin').count();
    await page.click('[data-key=hall]');
    await expect(page.locator('.pin')).toHaveCount(0);
    await page.waitForTimeout(500);
    const box = (await page.locator('.stage canvas').boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.72, box.y + box.height * 0.6);
    await expect(page.locator('.room-pin').nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.exam-tile')).toHaveCount(5);
    await page.click('.brand');
    await expect(page.locator('.pin')).toHaveCount(street);
    await expect(page.locator('.room-pins, .room-ticket, .room-map')).toHaveCount(0);
    await page.click('[data-key=open-mt-hat-nang]');
    await expect(page.locator('.progress')).toContainText('Bước 1/11');
  });

  test('mất WebGL khi đang ở trong phòng: chuyển sang sơ đồ 2D và vẫn chọn được đề', async ({ page }) => {
    await openHome(page, '3d');
    await page.click('[data-key=hall]');
    await page.waitForTimeout(300);
    await page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.stage canvas')!; c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(); });
    await expect(page.locator('.stage')).toHaveAttribute('data-view', '2d');
    await expect(page.locator('.room-map')).toBeVisible();
    await page.locator('.room-pin').nth(1).click();
    await expect(page.locator('.exam-tile')).toHaveCount(5);
  });
});
