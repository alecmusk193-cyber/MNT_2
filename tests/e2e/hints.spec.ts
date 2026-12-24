import { expect, test, type Page } from '@playwright/test';
import { EXAMS, MISSIONS } from '../../src/content';
import { openHome, pickExam } from './player';

/** Mở thẳng một bước của nhiệm vụ, còn đủ mẹo lần đầu. */
async function at(page: Page, id: string, step: number) {
  await page.addInitScript(([mission, index]) => localStorage.setItem('mnt2.save.v2', JSON.stringify({ version: 2, active: mission, runs: { [mission]: { index, answers: {}, committed: false, done: false, seconds: 0, seed: 3 } } })), [id, step] as const);
  await page.goto('/?view=2d');
  await expect(page.locator('.progress')).toContainText(`Bước ${step + 1}/`);
}

test('bước chỉ có lời thoại không nhắc chọn câu hay bấm Chốt', async ({ page }) => {
  const m = MISSIONS.find((x) => x.id === 'consulting-dong-cua')!, i = m.steps.findIndex((s) => s.kind === 'talk' && !s.choice);
  await at(page, m.id, i);
  await expect(page.locator('#go')).toHaveText('Tiếp tục');
  await expect(page.locator('.panel')).not.toContainText('bấm Chốt');
});

for (const m of MISSIONS) test(`${m.id}: tên nút ở bước cuối không đổi khi chọn phương án khác`, async ({ page }) => {
  await at(page, m.id, m.steps.length - 1);
  const name = await page.locator('#go').textContent();
  for (const option of await page.locator('.option').all()) {
    if (!(await option.isVisible())) break;
    await option.click();
    await expect(page.locator('#go')).toHaveText(name!);
  }
});

test('câu nhiều đáp án và câu xếp hạng ghi cách làm ngay dưới câu hỏi', async ({ page }) => {
  await openHome(page, '2d');
  const e = EXAMS.find((x) => x.id === 'casey-kho-lanh')!;
  await pickExam(page, e.id);
  await page.click(`[data-key=exam-${e.id}]`);
  await page.click('#go');
  await expect(page.locator('.how')).toHaveText(/^Chọn \d đáp án\.$/);
});

for (const id of ['mt-tinh-toan-kho', 'bain-testgorilla']) test(`${id}: bấm đúp nút vào thi và nút bắt đầu chỉ tính một lần`, async ({ page }) => {
  await openHome(page, '2d');
  await pickExam(page, id);
  await page.dblclick(`[data-key=exam-${id}]`);
  await expect(page.locator('#go')).toHaveText('Bắt đầu tính giờ');
  await page.waitForTimeout(500);
  await page.dblclick('#go');
  await expect(page.locator('#prompt')).toHaveText(EXAMS.find((x) => x.id === id)!.sections[0].questions[0].text);
});

test('còn phương án khuất dưới thanh nút thì báo còn mấy cái, bấm thì cuộn tới', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await at(page, 'mt-hat-nang', 9);
  await page.locator('.peek').click();
  await expect(page.locator('.peek')).toBeHidden();
  await expect(page.locator('.option').last()).toBeInViewport({ ratio: 1 });
});

test('bản 2D: thông báo không chạy được 3D nằm trên sơ đồ phòng thi và đóng được', async ({ page }) => {
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest); } as typeof get; });
  await page.goto('/?view=3d');
  const ok = page.locator('.overlay').getByRole('button', { name: 'Đã hiểu' });
  await expect(ok).toBeVisible();
  await page.click('[data-key=hall]');
  await ok.click();
  await expect(ok).toBeHidden();
});

test('nút bước cuối gọi đúng tên việc gửi', async ({ page }) => {
  await at(page, 'mt-khuyen-mai', MISSIONS.find((x) => x.id === 'mt-khuyen-mai')!.steps.findIndex((x) => x.kind === 'recommend'));
  await expect(page.locator('#go')).toHaveText('Gửi báo cáo');
});
