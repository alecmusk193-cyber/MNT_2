import { expect, type Page } from '@playwright/test';
import { MISSIONS } from '../../src/content';
import type { Answers, Step } from '../../src/engine/types';

/** Mã nhiệm vụ; hai mã ngắn dành cho nhiệm vụ đầu của mỗi hướng. */
export type MissionKey = string;
const SHORT: Record<string, string> = { mt: 'mt-hat-nang', consulting: 'consulting-may-trang' };
export const missionOf = (key: MissionKey) => MISSIONS.find((m) => m.id === (SHORT[key] ?? key))!;

/** Mẹo lần đầu có bài test riêng, còn lại tắt để không che ghim. */
export async function openHome(page: Page, view: '2d' | '3d', kind = view, tips = false) {
  if (!tips) await page.addInitScript(() => localStorage.getItem('mnt2.save.v2') ?? localStorage.setItem('mnt2.save.v2', JSON.stringify({ version: 2, settings: { tipsOff: true } })));
  await page.goto(`/?view=${view}`);
  await expect(page.locator(`.stage[data-view="${kind}"]`)).toBeVisible();
  await expect(page.locator('.pin')).toHaveCount(4);
}
export const start = (page: Page, key: MissionKey) => page.click(`[data-key=open-${missionOf(key).id}]`);

/** Trả lời một bước bằng thao tác thật trên giao diện, chưa bấm Chốt. */
export async function answer(page: Page, step: Step, answers: Answers, viaPins = false) {
  const a = answers[step.id];
  const pick = (group: string, id: string) => page.locator(`label:has([data-key="${group}-${id}"])`).click();
  if (!a) throw new Error(`Thiếu câu trả lời cho ${step.id}`);
  switch (a.kind) {
    case 'talk': if (a.option) await pick(step.id, a.option); break;
    case 'decide': await pick(step.id, a.option); break;
    case 'inspect':
      for (const id of a.opened) {
        if (viaPins) { if (await page.locator('.wide').isVisible()) await page.click('.wide'); await page.click(`[data-pin="${id}"]`); } else await page.click(`[data-key="src-${id}"]`);
        await expect(page.locator(`[data-source="${id}"]`)).toBeVisible();
      }
      break;
    case 'calc': await page.fill('#calc-input', String(a.value).replace('.', ',')); break;
    case 'rank': for (const id of a.order) await page.click(viaPins ? `[data-pin="${id}"]` : `[data-key="rank-${id}"]`); break;
    case 'classify': for (const [id, bin] of Object.entries(a.put)) await pick(id, bin); break;
    case 'recommend':
      // Mỗi phần xong thì phần kế tự mở.
      await pick(`${step.id}-con`, a.conclusion);
      for (const id of a.evidence) await pick('ev', id);
      if (a.assumption) await pick(`${step.id}-asm`, a.assumption);
      await pick(`${step.id}-next`, a.next);
  }
}

export async function finishStep(page: Page, index: number, count: number) {
  await page.click('#go');
  const after = page.locator('.after');
  if (await after.isVisible()) await page.click('#go');
  if (index + 1 < count) await expect(page.locator('.progress')).toContainText(`Bước ${index + 2}/${count}`);
}

export async function playAll(page: Page, site: MissionKey, answers: Answers, opts: { from?: number; viaPins?: boolean; each?: (step: Step) => Promise<void> } = {}) {
  const { steps } = missionOf(site);
  for (let i = opts.from ?? 0; i < steps.length; i++) {
    await expect(page.locator('.progress')).toContainText(`Bước ${i + 1}/${steps.length}`);
    await answer(page, steps[i], answers, opts.viaPins);
    await opts.each?.(steps[i]);
    await finishStep(page, i, steps.length);
  }
  await expect(page.locator('.score-num')).toBeVisible();
}

export const score = async (page: Page) => Number(await page.locator('.score-num b').innerText());

/** Mở phòng thi rồi chọn đề trong danh sách; trên điện thoại phần chi tiết hiện thành bảng trượt. */
export async function pickExam(page: Page, base: string) {
  await page.click('[data-key=hall]');
  await page.click(`.exam-tile[data-id="${base}"]`);
}
