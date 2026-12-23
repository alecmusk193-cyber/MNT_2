import { describe, expect, it } from 'vitest';
import { EXAMS, MISSIONS, SITTABLE } from '../../src/content';
import { calculate } from '../../src/engine/calculator';
import { advance, CAUSES, causesOf, blendGoals, currentId, examAttempt, goNext, goTo, gradeExam, newSitting, practiceExam, questionOf, readSitting, reportOf, shownOptions, solvedIds, submitSection, weakTypes, type BlendQ, type Exam } from '../../src/engine/exam';
import { emptySave, parseSave } from '../../src/engine/save';
import { parseLocal } from '../../src/engine/number';
import { perfect, topScore } from '../perfect';

const LQ = EXAMS.find((e) => e.id === 'lam-quen')!;
const q = (id: string) => questionOf(LQ, id);
const begin = (e: Exam) => { const s = newSitting(e); s.phase = 'questions'; return s; };

describe.each(SITTABLE.map((e) => [e.id, e] as const))('đề %s', (_, e) => {
  const qs = e.sections.flatMap((s) => s.questions);
  it('mã không trùng, dữ liệu và đáp án đều tồn tại', () => {
    expect(new Set(qs.map((x) => x.id)).size).toBe(qs.length);
    expect(new Set(e.exhibits.map((x) => x.id)).size).toBe(e.exhibits.length);
    expect(e.basis.length).toBeGreaterThan(20);
    for (const x of qs) {
      for (const id of x.exhibits ?? []) expect(e.exhibits.some((d) => d.id === id), `${x.id}: ${id}`).toBe(true);
      expect(x.explain, x.id).toBeTruthy();
      if ('options' in x) expect(new Set(x.options.map((o) => o.id)).size).toBe(x.options.length);
      if (x.kind === 'judge') { const v = x.options.map((o) => o.value); expect([v.filter((n) => n === Math.max(...v)).length, v.filter((n) => n === Math.min(...v)).length], x.id).toEqual([1, 1]); }
      if (x.kind === 'number') { expect(x.accept[0]).toBeLessThanOrEqual(x.answer); expect(x.accept[1]).toBeGreaterThanOrEqual(x.answer); }
    }
    for (const d of e.exhibits) {
      d.table?.rows.forEach((r) => expect(r.length, d.id).toBe(d.table!.columns.length));
      d.chart?.series.forEach((r) => expect(r.values.length, d.id).toBe(d.chart!.x.length));
      if (d.chart) expect(d.chart.series.length).toBeLessThanOrEqual(4);
    }
  });
  it('làm đúng hết thì đạt điểm tối đa, bỏ trống hết thì 0', () => {
    const s = newSitting(e);
    expect(reportOf(e, s)).toMatchObject({ got: 0, percent: 0 });
    for (const id of s.order.flat()) s.answers[id] = perfect(questionOf(e, id));
    const r = reportOf(e, s);
    expect(r.got).toBeCloseTo(topScore(s.order.flat().map((id) => questionOf(e, id))));
    expect(r.max).toBeGreaterThan(0);
    expect(readSitting(e, JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

describe('chấm từng dạng câu', () => {
  it('tình huống: mỗi lựa chọn đúng được nửa điểm', () => {
    expect(gradeExam(q('q6'), { kind: 'judge', most: 'a', least: 'c' })).toEqual({ got: 0.5, mark: 'part' });
    expect(gradeExam(q('q6'), { kind: 'judge', most: 'a' })).toEqual({ got: 0.5, mark: 'part' });
  });
  it('tổ hợp: điểm theo số điều kiện đạt; chọn thiếu thì tính là bỏ trống', () => {
    const b = q('q7') as BlendQ;
    expect(blendGoals(b, ['a', 'c', 'e']).every((g) => g.met)).toBe(true);
    expect(gradeExam(b, { kind: 'blend', picks: ['a', 'c', 'd'] }).got).toBe(0.25);
    expect(gradeExam(b, { kind: 'blend', picks: ['a', 'c'] }).mark).toBe('blank');
  });
  it('nhiều đáp án phải đủ và không thừa', () => {
    expect(gradeExam(q('q5'), { kind: 'multi', picks: ['a'] }).got).toBe(0);
    expect(gradeExam(q('q5'), { kind: 'multi', picks: ['b', 'a'] }).got).toBe(1);
    expect(gradeExam(q('q5'), { kind: 'multi', picks: ['a', 'b', 'c'] }).got).toBe(0);
  });
  it('nhận ra lỗi hay gặp ở câu nhập số, và mọi con số sai đã liệt kê đều nằm ngoài đáp án', () => {
    for (const e of EXAMS) for (const x of e.sections.flatMap((s) => s.questions)) {
      if (x.kind === 'number') for (const w of x.wrong ?? []) { expect(gradeExam(x, { kind: 'number', value: w.value }).got, x.id).toBe(0); expect(causesOf(x, { kind: 'number', value: w.value }), x.id).toEqual([w.cause]); }
      if ('options' in x) for (const o of x.options) if ('cause' in o) expect(CAUSES, `${x.id} ${o.id}`).toHaveProperty(o.cause as string);
    }
  });
  it('trừ điểm câu sai nhưng không trừ câu bỏ trống', () => {
    const e = { ...LQ, wrongPenalty: 0.25 }, s = begin(e);
    s.answers = { q1: { kind: 'single', pick: 'c' }, q3: { kind: 'single', pick: 'dung' } };
    expect(reportOf(e, s)).toMatchObject({ got: 0.75, penalty: 0.25 });
  });
});

describe('đồng hồ và chuyển câu', () => {
  it('phần tự do đi lại được, câu cuối dẫn tới màn kiểm tra', () => {
    const s = begin(LQ);
    goTo(LQ, s, 4);
    goNext(LQ, s);
    expect(s.phase).toBe('check');
    goTo(LQ, s, 1);
    expect([s.phase, currentId(s)]).toEqual(['questions', 'q2']);
    submitSection(LQ, s);
    expect([s.section, s.phase]).toEqual([1, 'intro']);
  });
  it('phần một chiều không quay lại được', () => {
    const s = begin(LQ);
    submitSection(LQ, s);
    s.phase = 'questions';
    goNext(LQ, s);
    goTo(LQ, s, 0);
    expect(currentId(s)).toBe('q7');
  });
  it('hết giờ phần thì tự nộp, và thời gian không chảy sang màn giới thiệu', () => {
    const s = begin(LQ);
    expect(advance(LQ, s, 60_000)).toBe(false);
    goNext(LQ, s);
    expect(advance(LQ, s, 3_600_000)).toBe(true);
    expect([s.section, s.phase, s.used[0], s.used[1]]).toEqual([1, 'intro', 420_000, 0]);
    expect([s.spent.q1, s.spent.q2]).toEqual([60_000, 360_000]);
  });
  it('giờ từng câu: máy ngủ lâu thì đi qua đúng số câu đã hết giờ', () => {
    const e: Exam = { ...LQ, sections: [{ ...LQ.sections[0], minutes: undefined, secondsPerQuestion: 30 }] }, s = begin(e);
    expect(advance(e, s, 70_000)).toBe(true);
    expect([s.at, s.spent[currentId(s)]]).toEqual([2, 10_000]);
    advance(e, s, 1e9);
    expect([s.phase, s.used[0]]).toEqual(['done', 150_000]);
  });
  it('đề kiểu TestGorilla: hết giờ thì mất câu chưa gửi, giữ câu đã gửi; bản luyện không có giờ', () => {
    const e = EXAMS.find((x) => x.id === 'bain-testgorilla')!, s = begin(e), [a, b] = s.order[0];
    for (const id of [a, b]) { s.answers[id] = perfect(questionOf(e, id)); if (id === a) goNext(e, s); }
    advance(e, s, 1e9);
    expect([a in s.answers, b in s.answers, s.section]).toEqual([true, false, 1]);
    const p = SITTABLE.find((x) => x.id === 'tap:bain-testgorilla')!, t = begin(p);
    expect(advance(p, t, 1e9)).toBe(false);
    goNext(p, t); goTo(p, t, 0);
    expect(t.at).toBe(0);
  });
  it('rút câu ngẫu nhiên nhưng giữ thứ tự trong đề', () => {
    const e: Exam = { ...LQ, sections: [{ ...LQ.sections[0], draw: 3 }] };
    for (let i = 0; i < 20; i++) { const [ids] = newSitting(e).order; expect(ids).toHaveLength(3); expect([...ids].sort()).toEqual(ids); }
  });
});

it('phương án được xáo theo lượt, cố định trong một lượt, và đáp án đúng rải đều các vị trí', () => {
  const e = EXAMS.find((x) => x.id === 'bain-testgorilla')!, qs = e.sections.flatMap((s) => s.questions).filter((x) => x.kind === 'single' && !x.keepOrder && x.options.length === 4);
  const at = [0, 0, 0, 0];
  for (let i = 0; i < 40; i++) {
    const s = newSitting(e);
    for (const x of qs) { const list = shownOptions(s, x); expect(shownOptions(s, x)).toEqual(list); at[list.findIndex((o) => x.kind === 'single' && o.id === x.answer)]++; }
  }
  const all = at.reduce((a, b) => a + b, 0);
  for (const n of at) expect(n / all).toBeGreaterThan(0.18);
  const kept = e.sections.flatMap((s) => s.questions).find((x) => x.keepOrder)!;
  expect(shownOptions(newSitting(e), kept)).toEqual('options' in kept && kept.options);
});

describe('bản lưu của phòng thi', () => {
  it('đọc lại đúng, và bỏ lượt làm không khớp đề mà vẫn giữ phần khác', () => {
    const s = begin(LQ);
    s.answers.q2 = { kind: 'number', value: 15 };
    s.flags = ['q3'];
    const save = { ...emptySave(), sittings: { [LQ.id]: s }, sitting: LQ.id, examHistory: [examAttempt(LQ, s, 5)] };
    expect(parseSave(JSON.stringify(save), MISSIONS, EXAMS)).toEqual(save);
    const bad = JSON.stringify({ ...save, sittings: { [LQ.id]: { ...s, order: [['x'], [], []] } } });
    const back = parseSave(bad, MISSIONS, EXAMS);
    expect([back.sittings, back.sitting, back.examHistory.length]).toEqual([{}, undefined, 1]);
  });
  it('dạng yếu chỉ lấy lượt gần nhất và cần ít nhất hai câu', () => {
    const a = (at: number, got: number) => ({ exam: 'lam-quen', at, got, max: 3, seconds: 9, types: { 'Đọc biểu đồ': { got, max: 2 }, 'Quy luật hình': { got: 0, max: 1 } } });
    expect(weakTypes([a(1, 0), a(2, 1)])).toEqual([{ type: 'Đọc biểu đồ', percent: 50 }]);
    expect(weakTypes([a(1, 0), a(2, 2)])).toEqual([]);
  });
});

it('báo cáo: bỏ trống không bị coi là yếu một dạng', () => {
  const e = EXAMS.find((x) => x.id === 'mt-tong-hop')!, s = newSitting(e), v1 = questionOf(e, 'v1');
  s.answers.v1 = { kind: 'single', pick: 'options' in v1 ? v1.options.find((o) => v1.kind === 'single' && o.id !== v1.answer)!.id : '' };
  const r = reportOf(e, s);
  expect(r.types.filter((t) => t.lost > 0).map((t) => [t.type, t.answered, t.lost])).toEqual([['Ngôn ngữ', 1, 1]]);
  expect(Object.keys(examAttempt(e, s, 1).types)).toEqual(['Ngôn ngữ']);
});
it('bài luyện rút câu chưa làm đúng trước', () => {
  const d = SITTABLE.find((x) => x.id.startsWith('luyen:'))!, ids = d.sections[0].questions.map((x) => x.id), known = new Set(ids.slice(3));
  for (let i = 0; i < 10; i++) expect(newSitting(d, Math.random, known).order[0]).toEqual(expect.arrayContaining(ids.slice(0, 3)));
  const e = EXAMS.find((x) => x.id === 'mt-tong-hop')!, s = newSitting(e);
  s.phase = 'done'; s.answers.n1 = perfect(questionOf(e, 'n1'));
  expect([...solvedIds(SITTABLE, { [e.id]: s })]).toEqual(['mt-tong-hop.n1']);
});

it('đọc số theo ngôn ngữ của đề', () => {
  expect(['1.200', '1.200,5', '0,125', '0.125', '12,5%', '-3', 'abc', '1200'].map((t) => parseLocal(t, 'vi'))).toEqual([1200, 1200.5, 0.125, 0.125, 12.5, -3, null, 1200]);
  expect(['1,200', '1,234,567.8', '1.5', '0.125'].map((t) => parseLocal(t, 'en'))).toEqual([1200, 1234567.8, 1.5, 0.125]);
});
it('máy tính', () => {
  expect(['1200*0,15', '(2+3)×4−6÷3', '-2*-3', '0.1+0.2', '5/0', '2+', '2 3)', ''].map((t) => calculate(t, 'vi'))).toEqual([180, 18, 6, 0.3, null, null, null, null]);
  // Dấu ngăn hàng nghìn, theo ngôn ngữ của đề.
  expect(['12,000*0.05', '1,200+300', '4,800-3,600', '1200*0,15', '1,234.5*2', '1,2,3'].map((t) => calculate(t, 'en'))).toEqual([600, 1500, 1200, 180, 2469, null]);
  expect(['15.400/2', '1.200,5+1', '0,125*8', '0.125*8'].map((t) => calculate(t, 'vi'))).toEqual([7700, 1201.5, 1, 1]);
});

it('mỗi đề cực khó gắn với một đề chuẩn, và không lẫn vào bài luyện năm câu', () => {
  for (const e of EXAMS.filter((x) => x.level || x.base)) {
    expect(e.level).toBe('hard');
    // Đề chỉ có mức cực khó thì có thẻ riêng trong danh sách.
    if (!e.base) continue;
    const base = EXAMS.find((x) => x.id === e.base);
    expect(base && !base.level && base.track === e.track, e.id).toBe(true);
    expect(e.sections.map((s) => s.minutes)).toEqual(base!.sections.map((s) => s.minutes));
    expect(SITTABLE.filter((x) => x.id.startsWith('luyen:')).flatMap((x) => x.sections[0].questions).some((q) => q.id.startsWith(`${e.id}.`))).toBe(false);
  }
});

describe('câu hai nhóm hình', () => {
  const e = EXAMS.find((x) => x.id === 'mt-hai-nhom-kho')!, all = e.sections.flatMap((s) => s.questions), tap = practiceExam(e).sections.flatMap((s) => s.questions);
  it('đủ năm hình mỗi nhóm, một hình mới và có kiểu quy luật', () => {
    for (const q of all) { expect([q.sets?.a.length, q.sets?.b.length, !!q.sets?.item, !!q.group], q.id).toEqual([5, 5, true, true]); expect(q.explain, q.id).not.toBe(''); }
  });
  it('bản luyện gom theo kiểu quy luật, không mất câu nào', () => {
    const runs = tap.filter((q, i) => q.group !== tap[i - 1]?.group).length;
    expect(runs).toBe(new Set(all.map((q) => q.group)).size);
    expect(tap.map((q) => q.id).sort()).toEqual(all.map((q) => q.id).sort());
  });
});
