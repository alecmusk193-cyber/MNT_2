import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/content';
import { profile, SKILLS, standouts } from '../../src/engine/profile';
import { addAttempt, attemptOf, emptySave, newRun } from '../../src/engine/save';
import type { Answers } from '../../src/engine/types';
import { CONSULTING_BEST, MT_BEST } from '../paths';

const after = (...runs: [number, Answers][]) => {
  const s = emptySave();
  for (const [m, answers] of runs) addAttempt(s, attemptOf(MISSIONS[m], { ...newRun(1), answers }, 1));
  return profile(s, MISSIONS);
};

describe('hồ sơ kỹ năng', () => {
  it('mỗi tiêu chí của mọi nhiệm vụ thuộc đúng một kỹ năng', () => {
    for (const m of MISSIONS) for (const c of m.criteria) expect(SKILLS.filter((k) => k.criteria.includes(c.id)), `${m.id} ${c.id}`).toHaveLength(1);
  });
  it('chưa chơi thì chưa có số, chơi trọn điểm thì không bịa điểm yếu', () => {
    expect(standouts(after())).toBeNull();
    expect(standouts(after([0, MT_BEST], [2, CONSULTING_BEST]))?.weak).toBeUndefined();
  });
  it('tính đúng hết nhưng bán hàng hỏng thì không bị bảo là yếu tính toán', () => {
    const sold = after([0, { ...MT_BEST, kpi_conflict: { kind: 'decide', option: 'run_promo' } }]);
    expect(sold.find((s) => s.id === 'numbers')!.percent).toBeNull();
    expect(standouts(sold)?.weak?.id).toBe('prioritise');
  });
  it('nhiệm vụ đã trọn điểm được gợi ý sau nhiệm vụ chưa chơi', () => {
    for (const s of after([0, MT_BEST])) expect(s.mission?.id).not.toBe(MISSIONS[0].id);
  });
  it('điểm thấp đều thì không khen', () => {
    expect(standouts(after([0, { brief: { kind: 'talk', option: 'target' } }]))?.best).toBeUndefined();
  });
  it('dùng lượt gần nhất của mỗi nhiệm vụ', () => {
    expect(after([0, {}], [0, MT_BEST]).every((s) => s.percent === null || s.percent === 100)).toBe(true);
  });
});
