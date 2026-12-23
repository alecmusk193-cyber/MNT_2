import { expect, test } from '@playwright/test';
import { scoreMission } from '../../src/engine/engine';
import { CONSULTING2_BEST, CONSULTING2_PLAUSIBLE, CONSULTING3_BEST, CONSULTING3_PLAUSIBLE, CONSULTING_BEST, CONSULTING_PLAUSIBLE, MT2_BEST, MT2_PLAUSIBLE, MT3_BEST, MT3_PLAUSIBLE, MT_BEST, MT_PLAUSIBLE } from '../paths';
import { answer, finishStep, missionOf, openHome, playAll, score, start } from './player';

const errors: string[] = [];
test.beforeEach(({ page }) => { errors.length = 0; page.on('pageerror', (e) => errors.push(e.message)); });
test.afterEach(() => expect(errors).toEqual([]));

for (const [site, best] of [['mt', MT_BEST], ['mt-don-sai', MT2_BEST], ['mt-khuyen-mai', MT3_BEST], ['consulting', CONSULTING_BEST], ['consulting-khach-san', CONSULTING2_BEST], ['consulting-dong-cua', CONSULTING3_BEST]] as const) {
  test(`${site}: trọn màn trong 3D, thao tác bằng ghim trong cảnh`, async ({ page }) => {
    await openHome(page, '3d');
    // Bấm toà nhà ngoài phố thì khung bên phải đưa tới đúng hướng.
    await page.click(`[data-pin=${missionOf(site).site}]`);
    await expect(page.locator(`#track-${missionOf(site).site} .primary`).first()).toBeFocused();
    await start(page, site);
    await playAll(page, site, best, { viaPins: true });
    expect(await score(page)).toBe(100);
  });
}

for (const [site, answers, why] of [['mt', MT_PLAUSIBLE, 'biển tạm'], ['mt-don-sai', MT2_PLAUSIBLE, 'Đưa một cái tên'], ['mt-khuyen-mai', MT3_PLAUSIBLE, 'Bạn mới bù lãi tuần thường'], ['consulting', CONSULTING_PLAUSIBLE, 'thêm đơn chỉ thêm lỗ'], ['consulting-khach-san', CONSULTING2_PLAUSIBLE, '1.000 kg một ngày'], ['consulting-dong-cua', CONSULTING3_PLAUSIBLE, '67 triệu chi phí chung cũng hết']] as const) {
  test(`${site}: lựa chọn sai nhưng có lý bị trừ điểm và có giải thích, 2D và 3D cho cùng kết quả`, async ({ browser }) => {
    const texts: string[] = [];
    for (const view of ['2d', '3d'] as const) {
      const page = await browser.newPage();
      await openHome(page, view);
      await start(page, site);
      await playAll(page, site, answers);
      const expected = scoreMission(missionOf(site), answers).total;
      expect(await score(page)).toBe(expected);
      expect(expected).toBeLessThan(75);
      await page.locator('.review').evaluateAll((els) => els.forEach((d) => ((d as HTMLDetailsElement).open = true)));
      const all = (await page.locator('.review').allInnerTexts()).join('\n');
      expect(all).toContain(why);
      texts.push(all);
      await page.close();
    }
    expect(texts[0]).toBe(texts[1]);
  });
}

test('tải lại trang giữa bước, sau khi chốt và ở màn kết quả đều giữ bài', async ({ page }) => {
  const m = missionOf('mt');
  await openHome(page, '2d');
  await start(page, 'mt');
  for (let i = 0; i < 3; i++) { await answer(page, m.steps[i], MT_BEST); await finishStep(page, i, m.steps.length); }
  await page.click('[data-key=rank-mai]');
  await page.click('[data-key=rank-chiller]');
  await page.reload();
  await expect(page.locator('.ranked li')).toHaveCount(2);
  await expect(page.locator('.ranked li').first()).toContainText('cô Mai');
  for (const id of ['dock', 'queue', 'online', 'promo']) await page.click(`[data-key=rank-${id}]`);
  await finishStep(page, 3, m.steps.length);
  await answer(page, m.steps[4], MT_BEST);
  const order = await page.locator('.option').allInnerTexts();
  await page.reload();
  expect(await page.locator('.option').allInnerTexts()).toEqual(order);
  await expect(page.locator('[data-key=plan-self_chiller]')).toBeChecked();
  await page.click('#go');
  await page.reload();
  await expect(page.locator('.after')).toBeVisible();
  await page.click('#go');
  await playAll(page, 'mt', MT_BEST, { from: 5 });
  const s = await score(page);
  await page.reload();
  expect(await score(page)).toBe(s);
  await page.click('.brand');
  await expect(page.locator('[data-mission=mt-hat-nang]')).toContainText(`${s}/100`);
});

test('mất WebGL giữa màn thì sang 2D và giữ bài', async ({ page }) => {
  await openHome(page, '3d');
  await start(page, 'consulting');
  await answer(page, missionOf('consulting').steps[0], CONSULTING_BEST);
  await finishStep(page, 0, 8);
  await page.click('[data-pin=orders]');
  await page.evaluate(() => (document.querySelector('.world-canvas') as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.locator('.stage[data-view="2d"]')).toBeVisible();
  await expect(page.locator('.notice')).toContainText('2D');
  await expect(page.locator('[data-source=orders]')).toBeVisible();
  for (const id of ['delivery', 'pnl', 'competitor']) await page.click(`[data-key=src-${id}]`);
  await finishStep(page, 1, 8);
  await playAll(page, 'consulting', CONSULTING_BEST, { from: 2 });
  expect(await score(page)).toBe(100);
});

test('chơi hết màn MT chỉ bằng bàn phím', async ({ page }) => {
  await openHome(page, '2d');
  const tabTo = async (key: string) => {
    for (let i = 0; i < 60; i++) {
      if (await page.evaluate((k) => (document.activeElement as HTMLElement)?.dataset.key === k, key)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error(`Không tới được ${key} bằng Tab`);
  };
  /** Trong một nhóm lựa chọn, Tab vào mục đầu rồi dùng phím mũi tên. */
  const choose = async (group: string, id: string) => {
    for (let i = 0; i < 60; i++) {
      const at = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.key ?? '');
      if (at === `${group}-${id}`) { await page.keyboard.press('Space'); return; }
      await page.keyboard.press(at.startsWith(`${group}-`) ? 'ArrowDown' : 'Tab');
    }
    throw new Error(`Không chọn được ${group}-${id}`);
  };
  await tabTo('open-mt-hat-nang');
  await page.keyboard.press('Enter');
  const { steps } = missionOf('mt');
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i], a = MT_BEST[s.id];
    await expect(page.locator('.progress')).toContainText(`Bước ${i + 1}/`);
    if (a.kind === 'talk' && a.option) await choose(s.id, a.option);
    if (a.kind === 'decide') await choose(s.id, a.option);
    if (a.kind === 'inspect') for (const k of a.opened) { await tabTo(`src-${k}`); await page.keyboard.press('Enter'); }
    if (a.kind === 'rank') for (const k of a.order) { await tabTo(`rank-${k}`); await page.keyboard.press('Enter'); }
    if (a.kind === 'calc') { await tabTo('calc'); await page.keyboard.type(String(a.value)); }
    if (a.kind === 'recommend') {
      await choose(`${s.id}-con`, a.conclusion);
      await tabTo('part-1'); await page.keyboard.press('Enter');
      for (const k of a.evidence) { await tabTo(`ev-${k}`); await page.keyboard.press('Space'); }
      await tabTo('part-2'); await page.keyboard.press('Enter');
      await choose(`${s.id}-next`, a.next);
    }
    await tabTo('go');
    await page.keyboard.press('Enter');
    if (await page.locator('.after').isVisible()) { await tabTo('go'); await page.keyboard.press('Enter'); }
  }
  expect(await score(page)).toBe(100);
});

test.describe('khi chuyển động đang bật', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test('bấm ghim lúc máy quay và nhân vật đang di chuyển vẫn chơi trọn màn', async ({ page }) => {
    await openHome(page, '3d');
    await start(page, 'mt-don-sai');
    await playAll(page, 'mt-don-sai', MT2_BEST, { viaPins: true });
    expect(await score(page)).toBe(100);
  });
});

test('câu tính: dưới nửa điểm là đúng một phần, từ nửa điểm mới là gần đúng', async ({ page }) => {
  const { steps } = missionOf('mt-khuyen-mai'), said: string[] = [];
  await openHome(page, '2d');
  await start(page, 'mt-khuyen-mai');
  for (let i = 0; i < 5; i++) {
    await answer(page, steps[i], MT3_PLAUSIBLE);
    if (steps[i].kind !== 'calc') { await finishStep(page, i, steps.length); continue; }
    await page.click('#go');
    said.push((await page.locator('.after-title').textContent())!.split('.')[0]);
    await page.click('#go');
  }
  expect(said).toEqual(['Đúng một phần', 'Gần đúng']);
});
