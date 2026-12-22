import { describe, expect, it } from 'vitest';
import { DRILLS } from '../../src/content';
import { drawRound, gradeQuestion, isMath, isPriority, record, ROUND } from '../../src/engine/drill';
import { SKILLS } from '../../src/engine/profile';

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
    const once = record({}, 'math', 'm01', false);
    expect(once).toEqual({ right: 0, seen: 1, missed: ['m01'] });
    expect(record({ math: once }, 'math', 'm01', true)).toEqual({ right: 1, seen: 2, missed: [] });
  });
});
