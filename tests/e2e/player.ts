import { expect, type Page } from '@playwright/test';
import { MISSIONS } from '../../src/content';
import type { Answers, Step } from '../../src/engine/types';

export type Site = 'mt' | 'consulting';
export const missionOf = (site: Site) => MISSIONS.find((m) => m.site === site)!;

export async function openHome(page: Page, view: '2d' | '3d', kind = view) {
  await page.goto(`/?view=${view}`);
  await expect(page.locator(`.stage[data-view="${kind}"]`)).toBeVisible();
  await expect(page.locator('.pin')).toHaveCount(2);
}
export const start = (page: Page, site: Site) => page.click(`[data-key=open-${site}]`);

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

export async function playAll(page: Page, site: Site, answers: Answers, opts: { from?: number; viaPins?: boolean; each?: (step: Step) => Promise<void> } = {}) {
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
