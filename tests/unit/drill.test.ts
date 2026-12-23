import { describe, expect, it } from 'vitest';
import { DRILLS } from '../../src/content';
import { drawRound, gradeQuestion, isMath, isPriority, mergeDrill, record, ROUND } from '../../src/engine/drill';
import { SKILLS } from '../../src/engine/profile';
import type { DrillStat } from '../../src/engine/save';

describe('luyện nhanh', () => {
  const all = DRILLS.sets.flatMap((s) => s.questions);
  it('mã không trùng, kỹ năng và đáp án đều hợp lệ', () => {
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    for (const q of all) {
      expect(SKILLS.some((k) => k.id === q.skill), q.id).toBe(true);
      if (isMath(q)) {
        expect(gradeQuestion(q, q.answer).level, q.id).toBe('right');
        for (const w of q.wrong) expect(gradeQuestion(q, w.value), q.id).toEqual({ level: 'wrong', reason: w.reason });
      } else if (isPriority(q)) expect(q.options.filter((o) => o.points === 2), q.id).toHaveLength(1);
      else expect(DRILLS.bins.some((b) => b.id === q.answer), q.id).toBe(true);
    }
  });
  it('một vòng có năm câu khác nhau, nhiều nhất một câu khó, và hỏi lại câu đã sai', () => {
    for (const s of DRILLS.sets) for (let i = 0; i < 50; i++) {
      const missed = s.questions.filter((q) => q.level < 3).slice(0, 2).map((q) => q.id);
      const ids = drawRound([s], { [s.id]: { right: 0, seen: 2, missed } });
      expect(new Set(ids.map((q) => q.id)).size).toBe(ROUND);
      expect(ids.filter((q) => q.level === 3).length).toBeLessThanOrEqual(1);
      for (const id of missed) expect(ids.some((q) => q.id === id)).toBe(true);
    }
  });
  it('trả lời đúng thì bỏ khỏi danh sách hỏi lại', () => {
    const once = record({}, 'math', 'm01', false, 'a');
    expect(once).toMatchObject({ right: 0, seen: 1, missed: ['m01'] });
    expect(record({ math: once }, 'math', 'm01', true, 'a')).toEqual({ right: 1, seen: 2, missed: [], by: { a: { right: 1, seen: 2 } } });
  });
});

describe('gộp số luyện nhanh của hai máy', () => {
  const on = (s: DrillStat | undefined, device: string, ...picks: [id: string, right: boolean][]) => picks.reduce<DrillStat | undefined>((x, [id, right]) => record(x ? { s: x } : {}, 's', id, right, device), s)!;
  const start = on(undefined, 'a', ['q1', false], ['q2', true]);
  it('cùng luyện khi mất mạng thì cộng cả hai, gộp lại không đếm trùng', () => {
    const a = on(start, 'a', ['q3', true]), b = on(start, 'b', ['q4', false], ['q5', true]), all = mergeDrill(a, b);
    expect(all).toMatchObject({ right: 3, seen: 5, missed: ['q1', 'q4'] });
    expect(mergeDrill(b, a)).toEqual(all);
    for (const x of [a, b, start, all]) expect([mergeDrill(all, x), mergeDrill(x, all)]).toEqual([all, all]);
  });
  it('câu đã sửa đúng không bị bản cũ đưa vào danh sách hỏi lại', () => {
    const b = on(start, 'b', ['q1', true]);
    expect([mergeDrill(start, b).missed, mergeDrill(b, start).missed]).toEqual([[], []]);
  });
  it('số từ bản game cũ chỉ có tổng: giữ tổng lớn hơn, không cộng trùng', () => {
    const old = { right: 4, seen: 8, missed: ['q9'] }, b = on(old, 'b', ['q1', true]);
    expect(b).toMatchObject({ right: 5, seen: 9 });
    expect([mergeDrill(old, b), mergeDrill(b, old)]).toEqual([b, b]);
    const later = { right: 7, seen: 12, missed: [] };
    expect(mergeDrill(b, later)).toMatchObject({ right: 7, seen: 12, missed: [] });
    expect(mergeDrill(later, b)).toEqual(mergeDrill(b, later));
  });
});
