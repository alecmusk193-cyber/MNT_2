import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/content';
import { emptySave, newRun, parseSave } from '../../src/engine/save';

describe('bản lưu', () => {
  it('đọc lại đúng thứ đã ghi', () => {
    const s = { ...emptySave(), active: 'mt' as const, view: '2d' as const, best: { mt: 80 } };
    s.runs = { mt: { ...newRun(5), index: 1, answers: { brief: { kind: 'talk', option: 'people' } } } };
    expect(parseSave(JSON.stringify(s), MISSIONS)).toEqual(s);
  });
  it('dữ liệu hỏng thì bắt đầu lại, không ném lỗi', () => {
    for (const raw of [null, '', '{', '[]', '{"version":9}', '{"version":1,"runs":5}']) expect(parseSave(raw, MISSIONS)).toEqual(emptySave());
  });
  it('bỏ riêng lượt chơi không còn khớp nhiệm vụ, giữ phần còn lại', () => {
    const run = { ...newRun(5), index: 1 };
    const raw = JSON.stringify({ version: 1, active: 'mt', best: { mt: 70 }, runs: { mt: { ...run, answers: { brief: { kind: 'calc', value: 1 } } }, consulting: run } });
    const s = parseSave(raw, MISSIONS);
    expect(s.runs.mt).toBeUndefined();
    expect(s.active).toBeUndefined();
    expect(s.runs.consulting).toEqual(run);
    expect(s.best.mt).toBe(70);
  });
});
