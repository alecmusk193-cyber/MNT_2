import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { attemptOf, addAttempt, emptySave, newRun } from '../../src/engine/save';
import { MISSIONS } from '../../src/content';
import { MT_BEST } from '../paths';
import { openHome } from './player';

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('mnt2.save.v2')!));
function save(at: number) {
  const s = emptySave();
  s.settings.tipsOff = true;
  addAttempt(s, attemptOf(MISSIONS[0], { ...newRun(at), answers: MT_BEST, seconds: 300 }, at));
  return JSON.stringify(s);
}
const seed = (page: Page, raw: string) => page.addInitScript((x) => localStorage.getItem('mnt2.save.v2') ?? localStorage.setItem('mnt2.save.v2', x), raw);

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 760 }]) test(`chuyển tiến trình bằng tệp và mã sang trình duyệt khác, ${viewport.width}px`, async ({ browser }) => {
  const a = await browser.newContext({ viewport, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] }), one = await a.newPage();
  await seed(one, save(1000));
  await openHome(one, '2d');
  await one.click('[data-key=transfer]');
  await expect(one.locator('.dialog')).toContainText('chỉ lưu trong trình duyệt này');
  const [file] = await Promise.all([one.waitForEvent('download'), one.click('#export-file')]);
  expect(file.suggestedFilename()).toMatch(/^mnt2-tien-trinh-\d{4}-\d\d-\d\d\.json$/);
  const path = await file.path();
  await one.click('#export-copy');
  await expect(one.locator('#export-note')).toContainText('Đã chép mã');
  const code = await one.locator('#export-code').inputValue();
  expect(await one.evaluate(() => navigator.clipboard.readText())).toBe(code);

  const b = await browser.newContext({ viewport }), two = await b.newPage();
  await seed(two, save(5000));
  await openHome(two, '2d');
  await two.click('#settings');
  await two.click('#transfer');
  const before = await stored(two);
  await two.setInputFiles('#import-file', { name: 'la.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(two.locator('.import-bad')).toContainText('giữ nguyên');
  await two.fill('#import-code', code.slice(0, -20));
  await two.click('#import-read');
  await expect(two.locator('.import-bad')).toContainText('chép lại toàn bộ');
  expect(await stored(two)).toEqual(before);

  await two.setInputFiles('#import-file', { name: 'mnt2.json', mimeType: 'application/json', buffer: readFileSync(path) });
  await expect(two.locator('#import-preview')).toContainText('1 lượt chơi nhiệm vụ');
  expect(await stored(two)).toEqual(before);
  expect(await two.locator('.dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await two.click('#import-apply');
  await expect(two.locator('.import-ok')).toBeVisible();
  expect((await stored(two)).history.map((x: { at: number }) => x.at)).toEqual([1000, 5000]);
  await two.fill('#import-code', code);
  await two.click('#import-read');
  await expect(two.locator('#import-preview')).toContainText('không có gì mới');
  await two.reload();
  await expect(two.locator('.pin').first()).toBeVisible();
  expect((await stored(two)).history).toHaveLength(2);
  await a.close();
  await b.close();
});
