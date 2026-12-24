import { expect, test, type Page } from '@playwright/test';
import { EXAMS } from '../../src/content';
import { forwardOnly, questionOf, reportOf, type Exam, type ExamQuestion, type FillQ, type PartQ, type PartsQ, type Sitting } from '../../src/engine/exam';
import { factsOf, isStudy, type StudySection } from '../../src/engine/study';
import { perfect, topScore } from '../perfect';
import { openHome, pickExam } from './player';

const LQ = EXAMS.find((e) => e.id === 'lam-quen')!;
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('mnt2.save.v2')!));
const errors: string[] = [];
test.beforeEach(({ page }) => { errors.length = 0; page.on('pageerror', (e) => errors.push(e.message)); });
test.afterEach(() => expect(errors).toEqual([]));

async function openExam(page: Page, id: string) {
  const e = EXAMS.find((x) => x.id === id)!;
  await pickExam(page, e.base ?? id);
  if (EXAMS.some((x) => x.base === (e.base ?? id))) await page.locator(`label:has([data-key="muc-${id}"])`).click();
  await page.click(`[data-key=exam-${id}]`);
}

async function fill(page: Page, e: Exam, q: ExamQuestion | PartQ, key = q.id): Promise<void> {
  const a = perfect(q), tap = (k: string) => page.locator(`label:has([data-key="${k}"])`).click(), num = (n: number) => n.toLocaleString(e.lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 6 });
  switch (a.kind) {
    case 'single': await tap(`${key}-${a.pick}`); break;
    case 'multi': case 'blend': for (const p of a.picks) await tap(`${key}-${p}`); break;
    case 'rank': for (const p of a.picks) await page.click(`[data-key="rank-${p}"]`); break;
    case 'judge': await tap(`most-${a.most}`); await tap(`least-${a.least}`); break;
    case 'number': await page.fill(key === q.id ? '#calc-input' : `[data-key="${key}"]`, num(a.value)); break;
    case 'write': case 'short': await page.fill('#write', a.text); break;
    case 'parts': for (const p of (q as PartsQ).parts) await fill(page, e, p, `${key}.${p.id}`); break;
    case 'fill': for (const [id, b] of Object.entries((q as FillQ).blanks)) { const box = page.locator(`[data-key="${key}.${id}"]`); if (b.kind === 'number') await box.fill(num(b.answer)); else await box.selectOption(String(b.answer)); } break;
    case 'chart': await tap(`${key}-${a.plot}`); for (const [i, v] of a.values.entries()) await page.fill(`[data-key="${key}.${i}"]`, num(v!)); break;
    case 'site': {
      const look = async (what: string) => expect.soft(await layoutProblems(page), `${q.id}, ${what}`).toEqual([]);
      for (const f of a.focus) await tap(`${key}-${f}`);
      for (const [f, r] of Object.entries(a.ranges)) for (const k of [0, 1]) await page.selectOption(`[data-key="${key}-${f}-${k}"]`, String(r[k]));
      await look('đặc điểm'); await page.click('#go');
      for (const [id, bin] of Object.entries(a.sort)) await tap(`${id}-${bin}`);
      await look('phân loại'); await page.click('#go');
      for (const id of a.pool) { await tap(`${key}-${id}`); await look('lấy thẻ'); await page.click('#go'); }
      for (const id of a.picks) await tap(`${key}-${id}`);
    }
  }
}

/** Trên điện thoại: không tràn ngang và nút nào cũng đủ to để bấm. */
const layoutProblems = (page: Page) => page.evaluate(() => {
  const out: string[] = [], panel = document.querySelector('.panel')!;
  if (panel.scrollWidth > panel.clientWidth) out.push('tràn ngang');
  for (const el of document.querySelectorAll<HTMLElement>('.panel button, .option, .bin, .blend-pick, .panel summary')) {
    const r = el.getBoundingClientRect();
    if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push(`nhỏ: ${el.textContent} ${r.width}x${r.height}`);
  }
  for (const t of document.querySelectorAll('.blend .table-wrap')) if (t.scrollWidth > t.clientWidth) out.push('bảng chọn bị cắt');
  for (const t of document.querySelectorAll('.chart text')) {
    const r = t.getBoundingClientRect(), box = t.closest('.exhibit, .plotter')!.getBoundingClientRect();
    if (r.left < box.left || r.right > box.right) out.push(`chữ biểu đồ bị cắt: ${t.textContent}`);
  }
  return out;
});

/** Ba bước đầu của phần nghiên cứu: ghi đủ dữ kiện, rồi trả lời phân tích và báo cáo. */
async function research(page: Page, e: Exam, sec: StudySection) {
  for (const f of factsOf(sec).filter((x) => x.needed)) await page.click(`[data-fact="${f.id}"]`);
  await expect(page.locator('.journal > summary')).toHaveText(`Sổ ghi (${factsOf(sec).filter((x) => x.needed).length})`);
  expect.soft(await layoutProblems(page), 'tài liệu').toEqual([]);
  await page.click('#go');
  for (const stage of ['analysis', 'report'] as const) {
    for (const id of sec.phases[stage]) await fill(page, e, questionOf(e, id));
    await expect(page.locator('#need')).toHaveText(`Đã xong ${sec.phases[stage].length}/${sec.phases[stage].length} câu.`);
    expect.soft(await layoutProblems(page), stage).toEqual([]);
    await page.click('#go');
    await expect(page.locator('#need')).toContainText('Bấm lần nữa');
    await page.click('#go');
  }
}

test.describe('điện thoại', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  for (const e of EXAMS) {
    test(`${e.id}: làm đúng cả đề bằng thao tác thật`, async ({ page }) => {
      await openHome(page, '2d');
      await openExam(page, e.id);
      for (const [i, sec] of e.sections.entries()) {
        await expect(page.locator('h1')).toHaveText(sec.title);
        await page.click('#go');
        await expect(page.locator('.stage-wrap')).toBeHidden();
        if (isStudy(sec)) await research(page, e, sec);
        for (const q of isStudy(sec) ? sec.phases.cases.map((id) => questionOf(e, id)) : sec.questions) {
          if (q.kind !== 'site' && q.kind !== 'fill') await expect(page.locator('#prompt')).toHaveText(q.text);
          await fill(page, e, q);
          expect.soft(await layoutProblems(page), q.id).toEqual([]);
          // Trả lời xong vẫn thấy dữ liệu, không phải cuộn ngược lên.
          if (q.exhibits) expect.soft(await page.evaluate(() => {
            const pane = document.querySelector('.exam-data')!.getBoundingClientRect(), x = document.querySelector('.exhibit')!.getBoundingClientRect();
            return Math.min(pane.bottom, x.bottom, innerHeight) - Math.max(pane.top, x.top, 0) - (document.querySelector<HTMLElement>('.data-tabs')?.offsetHeight ?? 0) * Number(x.top < pane.top);
          }), q.id).toBeGreaterThanOrEqual(80);
          await page.click('#go');
        }
        if (!forwardOnly(sec)) { await expect(page.locator('h1')).toHaveText('Đã trả lời hết'); await page.click('#submit'); }
        if (i + 1 < e.sections.length) await expect(page.locator('.rules')).toBeVisible();
      }
      
      expect(await layoutProblems(page)).toEqual([]);
      const h = (await saved(page)).examHistory;
      expect(h).toHaveLength(1);
      expect(h[0].got).toBeCloseTo(topScore(e.sections.flatMap((s) => s.questions)));
    });
  }
});

test('đồng hồ: tải lại thì tạm dừng, hết giờ thì tự nộp phần đó', async ({ page }) => {
  await page.clock.install();
  await openHome(page, '2d');
  await openExam(page, 'lam-quen');
  await page.click('#go');
  await fill(page, LQ, questionOf(LQ, 'q1'));
  await page.clock.runFor(60_000);
  await expect(page.locator('.timer')).toHaveText(/^(6:00|5:59)$/);
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Bài đang tạm dừng');
  await page.clock.runFor(120_000);
  await page.click('#go');
  await expect(page.locator('.timer')).toHaveText(/^(6:0\d|5:5\d)$/);
  await expect(page.locator('[data-key="q1-c"]')).toBeChecked();
  await page.clock.runFor(365_000);
  await expect(page.locator('h1')).toHaveText('Tình huống và chọn tổ hợp');
  await expect(page.locator('.sr')).toContainText('Hết giờ');
});

test('phần tự do: đánh dấu, nhảy câu, xem lại; không lộ đáp án trước khi nộp', async ({ page }) => {
  await openHome(page, '2d');
  await openExam(page, 'lam-quen');
  await page.click('#go');
  await page.locator('label:has([data-key="q1-a"])').click();
  await expect(page.locator('.panel')).not.toContainText('44%');
  await page.click('[data-key=flag]');
  await page.click('[data-nav="4"]');
  await page.click('#go');
  await expect(page.locator('h1')).toHaveText('Còn 4 câu chưa trả lời');
  await page.getByRole('button', { name: 'Câu 1', exact: true }).last().click();
  await expect(page.locator('[data-key="q1-a"]')).toBeChecked();
});

test('case dạng chat: không quay lại được, bỏ trống phải bấm hai lần, báo cáo khớp phần chấm', async ({ page }) => {
  await openHome(page, '2d');
  await openExam(page, 'lam-quen');
  for (let i = 0; i < 2; i++) {
    await page.click('#go');
    if (i === 0) { await page.click('[data-nav="4"]'); await page.click('#go'); await page.click('#submit'); }
    else for (let k = 0; k < 3; k++) { await expect(page.locator('#go')).toBeDisabled(); await page.click('#skip'); await expect(page.locator('#need')).toContainText('không quay lại'); await page.click('#skip'); }
  }
  await page.click('#go');
  await page.fill('#calc-input', '3.600');
  await expect(page.locator('#need')).toHaveText('Ghi nhận: 3.600 nghìn đồng');
  await page.click('.calculator summary');
  await page.fill('.calculator input', '200*(30-12)');
  await expect(page.locator('.calculator output')).toHaveText('= 3.600');
  await page.locator('#calc-input').press('Enter');
  await expect(page.locator('.transcript')).toContainText('Xem lại các câu trước (1)');
  await expect(page.locator('.exam-nav')).toHaveCount(0);
  await page.locator('label:has([data-key="q10-a"])').click();
  await page.click('#go');
  await page.fill('#write', 'Chưa nên giảm giá.');
  await page.click('#go');
  await expect(page.locator('.score-num')).toHaveText('1/10');
  const s = (await saved(page)).sittings['lam-quen'] as Sitting;
  expect(reportOf(LQ, s)).toMatchObject({ got: 1, max: 10, blank: 8 });
  await page.click('[data-tabid=solutions]');
  await page.click('[data-key=f-all]');
  await expect(page.locator('.review')).toHaveCount(11);
  await page.click('[data-row=q10] summary');
  await expect(page.locator('[data-row=q10]')).toContainText('Không nên, vì lãi gộp mỗi ngày giảm.');
  await page.click('[data-tabid=overview]');
  await expect(page.locator('.lesson')).toContainText('Bạn bỏ trống 8 câu, hãy cải thiện tốc độ trước');
  await page.click('[data-key=to-hall]');
  await expect(page.locator('[data-exam=lam-quen]')).toContainText('Lần gần nhất 1/10');
});

test('vào phòng thi từ phố 3D, rời giữa chừng rồi làm tiếp, nhiệm vụ cũ vẫn mở được', async ({ page }) => {
  await openHome(page, '3d');
  await page.click('[data-pin=hall]');
  await page.click('.exam-tile[data-id=mt-tong-hop]');
  await page.click('[data-key=exam-mt-tong-hop]');
  await page.click('#go');
  await page.click('#go');
  await page.click('.brand');
  await expect(page.locator('.stage-wrap')).toBeVisible();
  await page.click('[data-key=open-mt-hat-nang]');
  await expect(page.locator('.progress')).toContainText('Bước 1/11');
  await page.click('.brand');
  await page.click('[data-key=hall]');
  await expect(page.locator('.exam-tile[aria-current]')).toHaveAttribute('data-id', 'mt-tong-hop');
  await page.click('[data-key=exam-mt-tong-hop]');
  await page.click('#go');
  await expect(page.locator('.exam-top')).toContainText('Câu 2/10');
});

test('báo cáo gợi ý dạng yếu nhất và mở ngay bài luyện năm câu', async ({ page }) => {
  await openHome(page, '2d');
  await openExam(page, 'mt-tong-hop');
  const e = EXAMS.find((x) => x.id === 'mt-tong-hop')!;
  for (const sec of e.sections) {
    await page.click('#go');
    if (sec.id === 'ver') { const [q] = sec.questions; await page.locator(`label:has([data-key="v1-${q.kind === 'single' && q.options.find((o) => o.id !== q.answer)!.id}"])`).click(); }
    await page.click(`[data-nav="${sec.questions.length - 1}"]`);
    await page.click('#go');
    await page.click('#submit');
  }
  await expect(page.locator('.lesson')).toContainText('mất nhiều điểm nhất ở Ngôn ngữ: đạt 0/1');
  await page.click('[data-key=next-drill]');
  await page.click('#go');
  await expect(page.locator('.dot')).toHaveCount(5);
  await page.reload();
  await page.click('#go');
  await expect(page.locator('.dot')).toHaveCount(5);
});

test('bản luyện không tính giờ; lời khuyến nghị tự chấm theo thang và không đổi điểm', async ({ page }) => {
  await openHome(page, '2d');
  await pickExam(page, 'casey-kho-lanh');
  await page.click('[data-key=practice-casey-kho-lanh]');
  const e = EXAMS.find((x) => x.id === 'casey-kho-lanh')!;
  for (const sec of e.sections) {
    await expect(page.locator('.rule-facts')).toContainText('Không giới hạn giờ');
    await page.click('#go');
    for (const q of sec.questions) {
      if (q.kind === 'write') await expect(page.locator('.exam-data .exhibit')).toHaveCount(e.exhibits.length);
      await fill(page, e, q);
      const last = q === sec.questions.at(-1);
      await expect(page.locator('#go')).toHaveText(!last ? 'Gửi câu trả lời' : sec === e.sections[0] ? 'Gửi và sang phần khuyến nghị' : 'Gửi và nộp bài');
      await page.click('#go');
    }
  }
  await expect(page.locator('.score-num')).toHaveText('8/8');
  await page.click('[data-tabid=solutions]');
  const w = page.locator('[data-row=c11]');
  await w.locator('summary').click();
  for (let i = 0; i < 5; i++) await w.locator(`label:has([data-key="rubric-${i}-${i % 3}"])`).click();
  await expect(w).toContainText('Bạn tự chấm 4/10');
  await page.reload();
  await expect(page.locator('.score-num')).toHaveText('8/8');
  await page.click('[data-tabid=solutions]');
  await page.locator('[data-row=c11] summary').click();
  await expect(page.locator('[data-row=c11]')).toContainText('Bạn tự chấm 4/10');
});

test.describe('390x844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  for (const e of EXAMS) {
    test(`${e.id}: mở câu nào cũng thấy ngay ô nhập hoặc hai phương án`, async ({ page }) => {
      await openHome(page, '2d');
      await openExam(page, e.id);
      for (const sec of e.sections) {
        await page.click('#go');
        if (isStudy(sec)) await research(page, e, sec);
        for (const q of isStudy(sec) ? sec.phases.cases.map((id) => questionOf(e, id)) : sec.questions) {
          if (q.kind !== 'site' && q.kind !== 'fill') await expect(page.locator('#prompt')).toHaveText(q.text);
          await page.waitForTimeout(60);
          const gap = await page.evaluate(() => {
            const list = document.querySelectorAll('.ask .option, .ask .rank-item, .ask .statement, .ask .blend-pick'), el = document.querySelector('#calc-input, #write') ?? document.querySelector('.part-q :is(.calc, .option)') ?? list[1];
            return document.querySelector('.cta')!.getBoundingClientRect().top - el.getBoundingClientRect().bottom;
          });
          // Câu mở đầu case có lời giới thiệu dài và không có bảng, nên phải cuộn để đọc.
          if (q.exhibits || !q.say) expect.soft(gap, q.id).toBeGreaterThanOrEqual(0);
          if (await page.locator('.figs:not(.figs-one)').count()) expect.soft(await page.locator('.figs .fig').evaluateAll((l) => new Set(l.map((x) => Math.round(x.getBoundingClientRect().top))).size), q.id).toBe(await page.locator('.figs-rows').count() ? 2 : 1);
          if (q.sets) expect.soft(await page.locator('.sets').evaluate((el) => { const pane = el.closest('.exam-data')!; return { boxes: el.querySelectorAll('.fig').length, fits: pane.scrollHeight <= pane.clientHeight + 1 }; }), q.id).toEqual({ boxes: 11, fits: true });
          if (await page.locator('.data-tabs').count()) expect.soft(await page.locator('.data-tabs').evaluate((el) => el.scrollWidth <= el.clientWidth && [...el.children].every((b) => b.scrollWidth <= b.clientWidth)), q.id).toBe(true);
          await fill(page, e, q);
          await page.click('#go');
        }
        if (!forwardOnly(sec)) await page.click('#submit');
      }
    });
  }
});

test('đổi câu trả lời thì huỷ lần bấm Bỏ qua trước đó', async ({ page }) => {
  await openHome(page, '2d');
  await openExam(page, 'bain-testgorilla');
  await page.click('#go');
  const [first, second] = EXAMS.find((x) => x.id === 'bain-testgorilla')!.sections[0].questions;
  await page.click('#skip');
  await page.locator('.option').first().click();
  await page.click('#skip');
  await expect(page.locator('#prompt')).toHaveText(first.text);
  await expect(page.locator('#need')).toContainText('Bấm lần nữa');
  await expect(page.locator('.option input').first()).toBeChecked();
  await page.click('#skip');
  await expect(page.locator('#prompt')).toHaveText(second.text);
  expect((await saved(page)).sittings['bain-testgorilla'].answers).toEqual({});
});

test('hết giờ phần: đề Bain mất câu chưa gửi, đề Casey giữ câu đang làm', async ({ page }) => {
  await page.clock.install();
  await openHome(page, '2d');
  for (const id of ['bain-testgorilla', 'casey-kho-lanh']) {
    const e = EXAMS.find((x) => x.id === id)!, [a, b] = e.sections[0].questions;
    await openExam(page, id);
    await page.click('#go');
    await fill(page, e, a);
    await page.click('#go');
    await fill(page, e, b);
    await page.clock.runFor((e.sections[0].minutes! + 0.1) * 60_000);
    await expect(page.locator('h1')).toHaveText(e.sections[1].title);
    expect(Object.keys((await saved(page)).sittings[id].answers)).toEqual(id === 'bain-testgorilla' ? [a.id] : [a.id, b.id]);
    await page.click('.brand');
  }
});

test('chọn mức cực khó trên thẻ, kết quả hai mức để riêng', async ({ page }) => {
  await openHome(page, '2d');
  await openExam(page, 'solve-dam-lay-kho');
  await page.click('#go');
  for (let i = 0; i < 3; i++) { await page.click('#skip'); await page.click('#skip'); }
  await page.click('[data-key=to-hall]');
  const card = page.locator('[data-exam=solve-dam-lay]');
  await expect(card.locator('[data-key=muc-solve-dam-lay-kho]')).toBeChecked();
  await expect(card).toContainText('Lần gần nhất 0/3');
  await card.locator('label:has([data-key=muc-solve-dam-lay])').click();
  await expect(card).not.toContainText('Lần gần nhất');
  await expect(card.locator('[data-key=exam-solve-dam-lay]')).toHaveText('Thi tính giờ');
});

test('nhịp làm bài: bấm một câu thì mở lời giải của câu đó', async ({ page }) => {
  await openHome(page, '2d');
  await openExam(page, 'solve-lab');
  await page.click('#go');
  await fill(page, EXAMS.find((e) => e.id === 'solve-lab')!, questionOf(EXAMS.find((e) => e.id === 'solve-lab')!, 'g1'));
  await page.click('#go');
  for (let i = 0; i < 12; i++) { await page.click('#skip'); await page.click('#skip'); }
  await expect(page.locator('.beat')).toHaveCount(13);
  await page.click('[data-beat=g1]');
  await expect(page.locator('.beat.is-picked')).toHaveCount(1);
  await expect(page.locator('[data-row=g1] .solution')).toBeVisible();
});

test('bản luyện hai nhóm hình giải thích ngay sau mỗi câu và khoá câu đã xem', async ({ page }) => {
  const e = EXAMS.find((x) => x.id === 'mt-hai-nhom-kho')!;
  await openHome(page, '2d');
  await pickExam(page, e.id);
  await page.click(`[data-key=practice-${e.id}]`);
  await page.click('#go');
  await page.locator('.ask .option').first().click();
  await expect(page.locator('.explained')).toHaveCount(0);
  await page.click('#go');
  await expect(page.locator('.explained')).toContainText('Dạng: ');
  await expect(page.locator('.ask .option input').first()).toBeDisabled();
  await page.reload();
  await page.click('#go');
  await expect(page.locator('.explained')).toBeVisible();
  await page.click('#go');
  await expect(page.locator('[data-nav="1"]')).toHaveAttribute('aria-current', /.+/);
  await expect(page.locator('.explained')).toHaveCount(0);
});

test.describe('điện thoại, góp ý từ thử chơi', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('Casey: nút chuyển bảng giữ một thứ tự và tô đúng bảng đang mở', async ({ page }) => {
    const e = EXAMS.find((x) => x.id === 'casey-kho-lanh')!, order = e.exhibits.map((x) => x.id);
    await openHome(page, '2d');
    await openExam(page, e.id);
    await page.click('#go');
    for (const q of e.sections[0].questions) {
      const tabs = await page.locator('[data-tab]').evaluateAll((l) => l.map((b) => (b as HTMLElement).dataset.tab!));
      expect(tabs, q.id).toEqual(order.filter((id) => tabs.includes(id)));
      if (tabs.length) {
        const open = page.locator('[data-tab][aria-current]');
        await expect(open).toHaveCount(1);
        if (q.exhibits) await expect(open, q.id).toHaveAttribute('data-tab', q.exhibits[0]);
        await page.locator('[data-tab]').last().click();
        await expect(open).toHaveAttribute('data-tab', tabs.at(-1)!);
      }
      await fill(page, e, q);
      await page.click('#go');
    }
  });

  test('Solve: quy tắc phân loại tự thu gọn khi cuộn qua, điều kiện vẫn thấy và mở lại được', async ({ page }) => {
    const e = EXAMS.find((x) => x.id === 'solve-dam-lay')!;
    await openHome(page, '2d');
    await openExam(page, e.id);
    await page.click('#go');
    await page.locator('.ask input[type=checkbox]').nth(0).click();
    await page.locator('.ask input[type=checkbox]').nth(1).click();
    await page.click('#go');
    const rules = page.locator('.sort-rules');
    await expect(rules).toHaveAttribute('open', '');
    await page.locator('.site-cards .statement').nth(3).evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await expect(rules).not.toHaveAttribute('open');
    await expect(page.locator('.site-goals')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.site-cards .statement').nth(3)).toBeInViewport();
    await rules.locator('summary').click();
    await expect(rules.locator('p')).toBeInViewport();
  });
});
