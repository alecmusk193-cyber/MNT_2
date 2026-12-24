import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/content';
import { scoreMission } from '../../src/engine/engine';
import { addAttempt, attemptOf, emptySave, isBroken, newRun, parseSave } from '../../src/engine/save';
import { MT_BEST } from '../paths';

const MT = MISSIONS[0];

describe('bản lưu', () => {
  it('đọc lại đúng thứ đã ghi, gồm lịch sử, cài đặt, luyện nhanh và lượt luyện', () => {
    const run = { ...newRun(5), index: 1, answers: { brief: { kind: 'talk' as const, option: 'people' } } };
    const s = { ...emptySave(), active: MT.id, view: '2d' as const, practising: true, practice: { mission: MT.id, from: 1, before: 60, run }, runs: { [MT.id]: run } };
    addAttempt(s, attemptOf(MT, { ...newRun(1), answers: MT_BEST, seconds: 300 }, 1000));
    s.settings = { text: 2, calm: true, sound: true, tips: ['talk'], tipsOff: true };
    s.drills = { math: { right: 3, seen: 5, missed: ['m01'] } };
    expect(parseSave(JSON.stringify(s), MISSIONS)).toEqual(s);
    expect(s.best[MT.id]).toBe(100);
  });
  it('dữ liệu hỏng thì bắt đầu lại, không ném lỗi', () => {
    for (const raw of [null, '', '{', '[]', '{"version":9}', '{"version":1,"runs":5}', '{"version":2,"history":3,"settings":[],"drills":{"math":1},"practice":{"mission":"x"}}']) expect(parseSave(raw, MISSIONS)).toEqual(emptySave());
  });
  it('bỏ riêng lượt chơi không còn khớp nhiệm vụ, giữ phần còn lại', () => {
    const run = { ...newRun(5), index: 1 };
    const raw = JSON.stringify({ version: 2, active: MT.id, best: { [MT.id]: 70 }, runs: { [MT.id]: { ...run, answers: { brief: { kind: 'calc', value: 1 } } }, 'consulting-may-trang': run } });
    const s = parseSave(raw, MISSIONS);
    expect(s.runs[MT.id]).toBeUndefined();
    expect(s.active).toBeUndefined();
    expect(s.runs['consulting-may-trang']).toEqual(run);
    expect(s.best[MT.id]).toBe(70);
  });
  it('bản lưu cũ theo tên hướng được chuyển sang nhiệm vụ đầu của hướng đó', () => {
    const run = { ...newRun(5), index: 10, done: true, answers: MT_BEST };
    const s = parseSave(JSON.stringify({ version: 1, active: 'mt', view: '3d', best: { mt: 100 }, runs: { mt: run } }), MISSIONS);
    expect(s.active).toBe(MT.id);
    expect(s.runs[MT.id]).toEqual(run);
    expect(s.history).toHaveLength(1);
    expect(s.history[0].total).toBe(scoreMission(MT, MT_BEST).total);
  });
});

it('nhận ra bản lưu hỏng hẳn, không nhầm với bản cũ hoặc máy chưa có bài', () => {
  for (const raw of ['{"version":2,"runs":', 'null', '[]', '{"version":9}']) expect(isBroken(raw)).toBe(true);
  for (const raw of [null, '{"version":1}', JSON.stringify(emptySave())]) expect(isBroken(raw)).toBe(false);
});
