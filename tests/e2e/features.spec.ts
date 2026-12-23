import { expect, test, type Page } from '@playwright/test';
import { DRILLS } from '../../src/content';
import { isMath, isPriority } from '../../src/engine/drill';
import { MT_BEST, MT_PLAUSIBLE } from '../paths';
import { answer, finishStep, missionOf, openHome, playAll, score, start } from './player';

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('mnt2.save.v2')!));

test('mẹo hiện một lần cho mỗi kiểu bước và tắt được', async ({ page }) => {
  await openHome(page, '2d', '2d', true);
  await start(page, 'mt');
  await expect(page.locator('.tip')).toContainText('Chốt');
  await expect(page.locator('.tip')).not.toContainText('Kéo');
  await page.click('#tip-ok');
  await expect(page.locator('.tip')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.progress')).toBeVisible();
  await expect(page.locator('.tip')).toHaveCount(0);
  await answer(page, missionOf('mt').steps[0], MT_BEST);
  await finishStep(page, 0, 11);
  await expect(page.locator('.tip')).toContainText('ghim');
  await page.click('#settings');
  await page.click('#set-tips');
  await page.click('#settings-close');
  for (const i of [1, 2]) { await answer(page, missionOf('mt').steps[i], MT_BEST); await finishStep(page, i, 11); }
  await expect(page.locator('.tip')).toHaveCount(0);
});

test('cài đặt đổi ngay, giữ sau khi tải lại, và xoá được bài làm', async ({ page }) => {
  await openHome(page, '2d');
  await start(page, 'mt');
  await page.click('#settings');
  await page.locator('label:has(#text-2)').click();
  // Máy test bật sẵn giảm chuyển động, nên bấm là tắt.
  await page.click('#set-calm');
  await page.click('#set-sound');
  await page.click('#settings-close');
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-text', '2');
  await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
  expect((await saved(page)).settings.sound).toBe(true);
  await page.click('#settings');
  await page.click('#erase');
  expect((await saved(page)).active).toBe('mt-hat-nang');
  await page.click('#erase');
  await expect(page.locator('[data-key=open-mt-hat-nang]')).toHaveText('Nhận ca');
  expect((await saved(page)).runs).toEqual({});
  expect((await saved(page)).settings.text).toBe(2);
});

test('thử lại một bước cho thấy chênh lệch và không đổi điểm lượt chính', async ({ page }) => {
  await openHome(page, '2d');
  await start(page, 'mt');
  await playAll(page, 'mt', MT_PLAUSIBLE);
  const main = await score(page);
  const at = missionOf('mt').steps.findIndex((s) => s.id === 'plan');
  await page.locator('.review:has([data-retry=plan]) > summary').click();
  await page.click('.review [data-retry=plan]');
  await expect(page.locator('.progress')).toContainText(`Bước ${at + 1}/11`);
  await answer(page, missionOf('mt').steps[at], MT_BEST);
  await page.click('#go');
  await page.click('#go');
  await expect(page.locator('h1')).toContainText('Hơn cách cũ');
  await page.reload();
  await expect(page.locator('h1')).toContainText('Hơn cách cũ');
  await page.click('#go-on');
  await playAll(page, 'mt', MT_BEST, { from: at + 1 });
  expect(await score(page)).toBeGreaterThan(main);
  await expect(page.locator('.practice')).toContainText('Cao hơn lượt chính');
  await page.click('#leave-practice');
  expect(await score(page)).toBe(main);
  const s = await saved(page);
  expect(s.history).toHaveLength(1);
  expect(s.best['mt-hat-nang']).toBe(main);
});

test('hồ sơ kỹ năng nêu chỗ mạnh, chỗ yếu và lượt đã chơi', async ({ page }) => {
  await openHome(page, '2d');
  await page.click('[data-key=profile]');
  await expect(page.locator('.lead')).toContainText('Chưa có đủ dữ liệu');
  await page.click('.brand');
  await start(page, 'mt');
  await playAll(page, 'mt', MT_PLAUSIBLE);
  await page.click('.brand');
  await page.click('[data-key=profile]');
  await expect(page.locator('.lead')).toContainText('mạnh nhất');
  await expect(page.locator('.history li')).toHaveCount(1);
});

for (const set of DRILLS.sets) {
  test(`luyện nhanh ${set.id}: một vòng, câu sai được hỏi lại`, async ({ page }) => {
    await openHome(page, '2d');
    await page.click(`[data-key=drill-${set.id}]`);
    const missed: string[] = [];
    for (let i = 0; i < 5; i++) {
      await expect(page.locator('.progress')).toContainText(`Câu ${i + 1}/5`);
      const text = await page.locator('#prompt').innerText();
      const q = set.questions.find((x) => x.text === text)!;
      const wrong = i < 2;
      if (isMath(q)) await page.fill('#calc-input', String(wrong ? 987654 : q.answer).replace('.', ','));
      else {
        const pick = isPriority(q) ? [...q.options].sort((a, b) => (wrong ? a.points - b.points : b.points - a.points))[0].id : wrong ? DRILLS.bins.find((b) => b.id !== q.answer)!.id : q.answer;
        await page.locator(`label:has([data-key="${q.id}-${pick}"])`).click();
      }
      await page.click('#go');
      await expect(page.locator('.after-title')).toContainText(wrong ? 'Đáp án' : 'Đúng rồi');
      if (wrong) missed.push(q.id);
      await page.click('#go');
    }
    expect(await score(page)).toBe(3);
    expect((await saved(page)).drills[set.id]).toMatchObject({ right: 3, seen: 5, missed });
    await page.click('#again');
    await expect(page.locator('.progress')).toContainText('Câu 1/5');
  });
}

test('phím số chọn phương án và Enter chốt, nhưng không cướp phím khi đang nhập số', async ({ page }) => {
  await openHome(page, '2d');
  await start(page, 'mt');
  await page.keyboard.press('2');
  await expect(page.locator('.option input').nth(1)).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(page.locator('.after')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.progress')).toContainText('Bước 2/11');
  await answer(page, missionOf('mt').steps[1], MT_BEST);
  await finishStep(page, 1, 11);
  await page.click('#calc-input');
  await page.keyboard.type('10');
  await expect(page.locator('#calc-input')).toHaveValue('10');
});
