import { expect, test, type Page } from '@playwright/test';
import { EXAM_DRILLS, EXAMS } from '../../src/content';
import { newSitting, type Exam } from '../../src/engine/exam';
import { emptySave, type Save } from '../../src/engine/save';
import { packCode } from '../../src/engine/transfer';
import { openHome, pickExam } from './player';

const E = EXAMS.find((x) => x.id === 'mt-tong-hop')!, first = E.sections[0].questions[0];
const seed = (page: Page, s: Save) => { s.settings.tipsOff = true; return page.addInitScript((x) => localStorage.getItem('mnt2.save.v2') ?? localStorage.setItem('mnt2.save.v2', x), JSON.stringify(s)); };
const stored = (page: Page): Promise<Save> => page.evaluate(() => JSON.parse(localStorage.getItem('mnt2.save.v2')!));
const half = (e: Exam, patch: object) => Object.assign(newSitting(e, () => 0.3), patch);

test('bài luyện 5 câu đang dở thì làm tiếp, không bị thay bằng bài mới', async ({ page }) => {
  const d = EXAM_DRILLS.find((x) => x.sections[0].questions[0].type === first.type)!, s = emptySave();
  s.sittings[d.id] = half(d, { phase: 'questions', at: 2 });
  // Có một lượt điểm thấp ở dạng này thì phòng thi mới gợi ý luyện.
  s.examHistory = [{ exam: E.id, at: 1, got: 0, max: 10, seconds: 60, types: { [first.type]: { got: 0, max: 5 } } }];
  await seed(page, s);
  await openHome(page, '2d');
  await page.click('[data-key=hall]');
  await page.locator('.more-weak > summary').click();
  await page.getByRole('button', { name: `Làm tiếp 5 câu ${first.type} đang dở` }).first().click();
  expect((await stored(page)).sittings[d.id]).toMatchObject({ seed: s.sittings[d.id].seed, at: 2 });
});

test('bản luyện đang ở màn giới thiệu của phần sau thì làm tiếp từ đó', async ({ page }) => {
  const s = emptySave(), id = `tap:${E.id}`;
  s.sittings[id] = half({ ...E, id }, { section: 1, phase: 'intro', answers: { [first.id]: { kind: 'single', pick: 'a' } } });
  await seed(page, s);
  await openHome(page, '2d');
  await pickExam(page, E.id);
  await page.getByRole('button', { name: /Luyện tiếp|Tiếp tục bản luyện/ }).first().click();
  expect((await stored(page)).sittings[id]).toMatchObject({ seed: s.sittings[id].seed, section: 1 });
});

test('nhập mã chỉ có thêm câu trả lời thì vẫn gộp được', async ({ page }) => {
  const mine = emptySave(), from = emptySave(), [, second] = E.sections[0].questions;
  mine.sittings[E.id] = half(E, { phase: 'questions', answers: { [first.id]: { kind: 'single', pick: 'a' } } });
  from.sittings[E.id] = half(E, { phase: 'questions', answers: { [second.id]: { kind: 'number', value: 5 } } });
  mine.stamps[`sit:${E.id}`] = 20;
  from.stamps[`sit:${E.id}`] = 10;
  await seed(page, mine);
  await openHome(page, '2d');
  await page.click('[data-key=transfer]');
  await page.fill('#import-code', await packCode(from, 9));
  await page.click('#import-read');
  await expect(page.locator('#import-preview')).toContainText('bổ sung phần còn thiếu');
  await page.click('#import-apply');
  await expect(page.locator('.import-ok')).toBeVisible();
  expect(Object.keys((await stored(page)).sittings[E.id].answers).sort()).toEqual([first.id, second.id].sort());
});

test('nút số câu đọc đúng trạng thái ngay sau khi trả lời và đánh dấu', async ({ page }) => {
  await openHome(page, '2d');
  await pickExam(page, E.id);
  await page.click(`[data-key=exam-${E.id}]`);
  await page.click('#go');
  await page.locator('.option').first().click();
  await expect(page.locator('[data-nav="0"]')).toHaveAttribute('aria-label', 'Câu 1, đã trả lời');
  await page.click('[data-key=flag]');
  await expect(page.locator('[data-nav="0"]')).toHaveAttribute('aria-label', 'Câu 1, đã trả lời, đã đánh dấu');
});

test('đổi cảnh trong lúc 3D còn đang mở thì chỉ có một cảnh', async ({ page }) => {
  await openHome(page, '3d');
  await page.evaluate(() => { const b = [...document.querySelectorAll<HTMLButtonElement>('.bar button')].find((x) => /bản [23]D/.test(x.getAttribute('aria-label') ?? ''))!; b.click(); b.click(); b.click(); b.click(); });
  await page.waitForTimeout(800);
  await expect(page.locator('.stage')).toHaveAttribute('data-view', '3d');
  expect(await page.locator('.stage canvas').count()).toBe(1);
  await expect(page.locator('.pin')).toHaveCount(4);
});
