import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { MISSIONS } from '../../src/content';
import { addAttempt, attemptOf, emptySave, newRun, type Save } from '../../src/engine/save';
import { MT_BEST } from '../paths';
import { openHome, pickExam } from './player';

const MT = MISSIONS[0], key = `run:${MT.id}`;
const stored = (page: Page): Promise<Save> => page.evaluate(() => JSON.parse(localStorage.getItem('mnt2.save.v2')!));
async function open(c: BrowserContext, s: Save) {
  const page = await c.newPage();
  await page.addInitScript((x) => localStorage.getItem('mnt2.save.v2') ?? localStorage.setItem('mnt2.save.v2', x), JSON.stringify(s));
  await openHome(page, '2d');
  return page;
}
const fresh = () => { const s = emptySave(); s.settings.tipsOff = true; return s; };
const going = (seed: number, n: number) => ({ ...newRun(seed), index: n, answers: Object.fromEntries(MT.steps.slice(0, n).map((x) => [x.id, MT_BEST[x.id]])) });

test('hai thẻ cùng mở không xoá bài của nhau, và xoá hết ở một thẻ thì bài không quay lại', async ({ browser }) => {
  const c = await browser.newContext(), a = await open(c, fresh()), b = await open(c, fresh());
  await pickExam(b, 'lam-quen');
  await b.click('[data-key="exam-lam-quen"]');
  await b.click('#go');
  await b.locator('.option').first().click();
  await expect.poll(async () => Object.keys((await stored(b)).sittings['lam-quen']?.answers ?? {}).length).toBe(1);
  await a.click('#settings');
  await a.click('#set-sound');
  await a.reload();
  await b.close();
  await a.click('#settings');
  await a.click('#set-sound');
  await a.click('#settings-close');
  expect(Object.keys((await stored(a)).sittings['lam-quen'].answers)).toHaveLength(1);
  const d = await open(c, fresh());
  await a.click('#settings');
  await a.click('#erase');
  await a.click('#erase');
  await expect.poll(async () => Object.keys((await stored(a)).sittings)).toEqual([]);
  await d.reload();
  await d.close();
  expect(Object.keys((await stored(a)).sittings)).toEqual([]);
});

test('thẻ đang rảnh thấy ngay bài mà thẻ khác vừa lưu', async ({ browser }) => {
  const c = await browser.newContext(), a = await open(c, fresh()), done = fresh();
  addAttempt(done, attemptOf(MT, { ...newRun(1), answers: MT_BEST, seconds: 300 }, 1000));
  const b = await open(c, fresh());
  await b.evaluate((x) => localStorage.setItem('mnt2.save.v2', x), JSON.stringify(done));
  await a.click('#settings');
  await a.click('#set-sound');
  expect((await stored(a)).history).toHaveLength(1);
});

for (const take of [true, false]) test(`hai lượt dở: ${take ? 'lấy lượt từ máy khác' : 'giữ lượt đang có'}`, async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } }), s = fresh();
  s.runs[MT.id] = going(1, 5);
  s.shelf[`${key}#2`] = going(2, 2);
  const page = await open(c, s);
  await expect(page.locator('[data-shelf]')).toContainText('đã trả lời 5 câu, lượt từ máy khác 2 câu');
  await page.click(`[data-key="${take ? 'take' : 'keep'}-${key}#2"]`);
  await expect(page.locator('[data-shelf]')).toHaveCount(0);
  const now = await stored(page);
  expect([now.runs[MT.id].seed, now.shelf, now.dropped[key]]).toEqual(take ? [2, {}, [1]] : [1, {}, [2]]);
});

test('luyện nhanh hiểu dấu chấm hàng nghìn', async ({ browser }) => {
  const { DRILLS } = await import('../../src/content'), math = DRILLS.sets.find((x) => x.questions.some((q) => q.id === 'm04'))!, s = fresh();
  s.drills[math.id] = { right: 0, seen: 1, missed: ['m04'] };
  const page = await open(await browser.newContext(), s);
  await page.click(`[data-key="drill-${math.id}"]`);
  // Câu này thuộc vòng vì từng làm sai, nhưng vòng xếp theo độ khó nên có thể không đứng đầu.
  for (let i = 0; i < 5 && !(await page.locator('#app').innerText()).includes('Quán tốn 36 triệu đồng'); i++) {
    await page.locator('input[type=text]').fill('1');
    await page.click('#go');
    await page.click('#go');
  }
  await expect(page.locator('#app')).toContainText('Quán tốn 36 triệu đồng');
  const before = (await stored(page)).drills[math.id].right;
  await page.locator('input[type=text]').fill('1.800');
  await page.click('#go');
  await expect.poll(async () => (await stored(page)).drills[math.id].right).toBe(before + 1);
});

test('bản lưu hỏng được cất riêng, và hết chỗ lưu giữa bài thì báo ngay', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('mnt2.save.v2', '{"version":2,"runs":'); } });
  await openHome(page, '2d');
  expect(await page.evaluate(() => localStorage.getItem('mnt2.save.hong'))).toBe('{"version":2,"runs":');
  await pickExam(page, 'lam-quen');
  await page.click('[data-key="exam-lam-quen"]');
  await page.click('#go');
  await expect(page.locator('#no-storage')).toHaveCount(0);
  await page.evaluate(() => { const p = Storage.prototype as Storage & { real?: Storage['setItem'] }; p.real = p.setItem; p.setItem = () => { throw new Error('full'); }; });
  await page.locator('.option').first().click();
  await expect(page.locator('#no-storage')).toBeVisible();
  await page.evaluate(() => { const p = Storage.prototype as Storage & { real?: Storage['setItem'] }; p.setItem = p.real!; });
  await page.locator('.option').nth(1).click();
  await expect(page.locator('#no-storage')).toHaveCount(0);
});
