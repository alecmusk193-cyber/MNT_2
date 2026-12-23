import { expect, test, type Browser, type Page } from '@playwright/test';
import { addAttempt, attemptOf, emptySave, newRun } from '../../src/engine/save';
import { MISSIONS } from '../../src/content';
import { MT_BEST } from '../paths';
import { openHome } from '../e2e/player';

const DOCS = 'http://localhost:8080/v1/projects/demo-mnt2/databases/(default)/documents/progress', AUTH = 'http://localhost:9099';
const times = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('mnt2.save.v2')!).history.map((x: { at: number }) => x.at));
const synced = (page: Page) => expect(page.locator('#cloud-state')).toContainText('Đã đồng bộ lúc');
async function machine(browser: Browser, at: number, viewport = { width: 390, height: 844 }, before = '') {
  const s = emptySave();
  s.settings.tipsOff = true;
  s.wipedBy = before;
  addAttempt(s, attemptOf(MISSIONS[0], { ...newRun(at), answers: MT_BEST, seconds: 300 }, at));
  const context = await browser.newContext({ viewport }), page = await context.newPage();
  await page.addInitScript((x) => localStorage.getItem('mnt2.save.v2') ?? localStorage.setItem('mnt2.save.v2', x), JSON.stringify(s));
  await openHome(page, '2d');
  return { context, page };
}

test.beforeEach(async ({ request }) => {
  await request.delete('http://localhost:8080/emulator/v1/projects/demo-mnt2/databases/(default)/documents');
  await request.delete(`${AUTH}/emulator/v1/projects/demo-mnt2/accounts`);
});

test('hai máy cùng tài khoản thấy tiến trình của nhau, kể cả sau khi mất mạng', async ({ browser }) => {
  const one = await machine(browser, 1000), two = await machine(browser, 2000, { width: 1280, height: 760 });
  await expect(one.page.locator('#cloud-state')).toHaveText('Chưa đăng nhập.');
  await one.page.click('#cloud-in');
  await synced(one.page);
  await expect(one.page.locator('#cloud')).toContainText('thu@example.com');
  await two.page.click('#cloud-in');
  await synced(two.page);
  await expect.poll(() => times(two.page)).toEqual([1000, 2000]);
  await one.page.click('#cloud-now');
  await expect.poll(() => times(one.page)).toEqual([1000, 2000]);
  // Mở lại trang thì vẫn còn đăng nhập.
  await one.page.reload();
  await synced(one.page);
  await one.context.setOffline(true);
  await one.page.click('#cloud-now');
  await expect(one.page.locator('#cloud-state')).toContainText('Đang mất mạng', { timeout: 30_000 });
  expect(await times(one.page)).toEqual([1000, 2000]);
  await one.context.setOffline(false);
  await synced(one.page);
  await one.page.click('#cloud-out');
  await expect(one.page.locator('#cloud-in')).toBeVisible();
  expect(await times(one.page)).toEqual([1000, 2000]);
});

test('xoá toàn bộ bài làm thì xoá cả bản trong tài khoản', async ({ browser }) => {
  const { page } = await machine(browser, 1000);
  await page.click('#cloud-in');
  await synced(page);
  await page.click('#settings');
  await page.click('#erase');
  await expect(page.locator('#erase')).toContainText('trong tài khoản');
  await page.click('#erase');
  await expect.poll(() => times(page)).toEqual([]);
  await page.waitForTimeout(500);
  await page.reload();
  await synced(page);
  expect(await times(page)).toEqual([]);
});

test('máy đã dùng tài khoản khác thì hỏi trước khi gộp', async ({ browser }) => {
  const one = await machine(browser, 1000), two = await machine(browser, 2000, undefined, 'nguoi-khac');
  await one.page.click('#cloud-in');
  await synced(one.page);
  await two.page.click('#cloud-in');
  await expect(two.page.locator('#cloud')).toContainText('khác với tài khoản lần trước');
  if (process.env.SHOTS) await two.page.locator('#cloud').screenshot({ path: `${process.env.SHOTS}/hoi-gop.png` });
  await two.page.reload();
  await expect(two.page.locator('#cloud-join')).toBeVisible();
  expect(await times(two.page)).toEqual([2000]);
  await two.page.click('#cloud-join');
  await synced(two.page);
  await expect.poll(() => times(two.page)).toEqual([1000, 2000]);
});

test('quy tắc bảo mật: chỉ chủ tài khoản đọc và ghi được', async ({ request }) => {
  const join = async (sub: string) => {
    const r = await request.post(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo`, { data: { postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub, email: `${sub}@example.com` }))}&providerId=google.com`, requestUri: 'http://localhost', returnSecureToken: true } });
    const j = await r.json();
    return { uid: j.localId as string, headers: { Authorization: `Bearer ${j.idToken}` } };
  };
  const a = await join('mot'), b = await join('hai'), good = { fields: { code: { stringValue: 'x' }, at: { integerValue: '1' } } };
  const put = async (uid: string, headers: Record<string, string>, data: object = good) => (await request.patch(`${DOCS}/${uid}`, { headers, data })).status();
  const get = async (path: string, headers: Record<string, string>) => (await request.get(`${DOCS}${path}`, { headers })).status();
  expect(await put(a.uid, a.headers)).toBe(200);
  expect(await get(`/${a.uid}`, a.headers)).toBe(200);
  expect([await get(`/${a.uid}`, b.headers), await get(`/${a.uid}`, {}), await get('', b.headers), await put(a.uid, b.headers), await put(a.uid, {})]).toEqual([403, 403, 403, 403, 403]);
  expect(await put(a.uid, a.headers, { fields: { ...good.fields, la: { stringValue: 'x' } } })).toBe(403);
  expect(await put(a.uid, a.headers, { fields: { code: { stringValue: 'x'.repeat(900_000) } } })).toBe(403);
});
