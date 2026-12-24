import { describe, expect, it } from 'vitest';
import { EXAMS, MISSIONS, SITTABLE } from '../../src/content';
import { scoreStep } from '../../src/engine/engine';
import { examAttempt, newSitting } from '../../src/engine/exam';
import { parseLocal, parseNumber } from '../../src/engine/number';
import { addAttempt, attemptOf, emptySave, joinSeeds, newRun, parseSave, settle, stampChanges, type Save } from '../../src/engine/save';
import { Sync, type Cloud } from '../../src/engine/sync';
import { mergeSaves, replaceSave } from '../../src/engine/transfer';
import { MT_BEST } from '../paths';

const E = EXAMS.find((e) => e.id === 'mt-tong-hop')!, key = `sit:${E.id}`, MT = MISSIONS[0], ids = E.sections[0].questions.map((q) => q.id);
const say = (...list: number[]) => Object.fromEntries(list.map((i) => [ids[i], { kind: 'single' as const, pick: 'a' }]));
const sit = (answers: ReturnType<typeof say>, phase: 'questions' | 'done', at: number): Save => {
  const s = emptySave(), x = newSitting(E, () => 0.3);
  Object.assign(x, { phase, answers });
  s.sittings[E.id] = x;
  s.stamps[key] = at;
  if (phase === 'done') s.examHistory = [examAttempt(E, x, at)];
  settle(s);
  return s;
};

describe('gộp hai máy, các trường hợp dễ mất bài', () => {
  it('chỉ có câu trả lời được bù thêm thì vẫn báo là có thay đổi, gộp lại lần nữa thì không', () => {
    const mine = sit(say(1, 2), 'questions', 20), from = sit(say(0), 'questions', 10), one = mergeSaves(mine, from);
    expect([one.nothing, one.changed]).toEqual([true, true]);
    expect(Object.keys(one.save.sittings[E.id].answers).sort()).toEqual(ids.slice(0, 3).sort());
    expect(mergeSaves(one.save, from).changed).toBe(false);
  });
  it('thứ tự trả lời khác nhau không phải là thay đổi', () => {
    expect(mergeSaves(sit(say(1, 0), 'questions', 20), sit(say(0, 1), 'questions', 10)).changed).toBe(false);
  });
  it('bài đã xong thì vẫn xong khi máy kia không có gì hơn, có câu mới thì giữ câu đó', () => {
    const done = sit(say(0, 1), 'done', 10), same = sit(say(0), 'questions', 30), more = sit(say(0, 2), 'questions', 30);
    for (const [a, b] of [[done, same], [same, done]]) expect(mergeSaves(a, b).save.sittings[E.id].phase).toBe('done');
    for (const [a, b] of [[done, more], [more, done]]) expect(mergeSaves(a, b).save.sittings[E.id]).toMatchObject({ phase: 'questions', answers: say(0, 1, 2) });
  });
  it('một lượt xong ở hai máy chỉ tính một lần, giữ lần trả lời nhiều hơn', () => {
    const a = sit(say(0), 'done', 10), b = sit(say(0, 1), 'done', 20);
    for (const m of [mergeSaves(a, b), mergeSaves(b, a)]) expect(m.save.examHistory.map((x) => x.at)).toEqual([20]);
    const run = { ...newRun(9), answers: MT_BEST, seconds: 60 }, x = emptySave(), y = emptySave();
    addAttempt(x, attemptOf(MT, run, 1)); addAttempt(y, attemptOf(MT, run, 2));
    for (const m of [mergeSaves(x, y), mergeSaves(y, x)]) expect(m.save.history.map((h) => h.at)).toEqual([2]);
  });
  it('lịch sử cũ chưa có mã lượt vẫn đọc được và không bị gộp nhầm', () => {
    const a = sit(say(0), 'done', 10), b = sit(say(0), 'done', 20);
    for (const s of [a, b]) s.examHistory = s.examHistory.map((x) => { const y = { ...x } as Partial<typeof x> & { seed?: number }; delete y.seed; return y as typeof x; });
    const back = parseSave(JSON.stringify(mergeSaves(a, b).save), MISSIONS, SITTABLE);
    expect(back.examHistory.map((x) => x.at)).toEqual([10, 20]);
  });
  it('nộp sớm ở máy này không làm mất câu làm thêm ở máy kia, trừ câu đã xoá', () => {
    const more = sit(say(0, 1, 2, 3), 'questions', 20), done = sit(say(0, 1), 'done', 30);
    done.sittings[E.id].answers[ids[0]] = { kind: 'single', pick: 'b' };
    done.sittings[E.id].gone = [ids[3]];
    for (const m of [mergeSaves(more, done), mergeSaves(done, more)]) {
      expect(m.save.sittings[E.id].phase).toBe('questions');
      expect(m.save.sittings[E.id].answers).toEqual({ ...say(1, 2), [ids[0]]: { kind: 'single', pick: 'b' } });
    }
  });
  it('lượt mở lại gặp một lượt dở khác thì cả hai được giữ', () => {
    const done = sit(say(0), 'questions', 5);
    done.sittings[E.id].phase = 'done';
    done.examHistory = [examAttempt(E, done.sittings[E.id], 10)];
    stampChanges(done, 10);
    const open = mergeSaves(done, sit(say(0, 1, 2), 'questions', 20)).save, other = sit(say(0), 'questions', 30);
    other.sittings[E.id].seed = 7;
    const both = mergeSaves(open, other).save;
    expect([both.sittings[E.id], ...Object.values(both.shelf)].map((x) => x.seed).sort()).toEqual([7, open.sittings[E.id].seed].sort());
    // Bản dở cũ không có gì thêm thì không quay lại.
    const old = sit(say(0), 'questions', 5);
    expect(mergeSaves(other, { ...old, examHistory: done.examHistory, dropped: done.dropped }).save.shelf).toEqual({});
  });
  it('hai bản của một lượt trong ngăn được gộp câu trả lời', () => {
    const shelf = (...list: number[]) => { const s = emptySave(), x = sit(say(...list), 'questions', 1).sittings[E.id]; s.shelf[`${key}#${x.seed}`] = x; return s; };
    expect(Object.keys(Object.values(mergeSaves(shelf(0, 1), shelf(0, 2, 3)).save.shelf)[0].answers).sort()).toEqual(ids.slice(0, 4).sort());
  });
  it('bỏ sót một nguồn không ghi mất nhiều hơn số điểm bước đó thiếu', () => {
    const m = MISSIONS.find((x) => x.id === 'mt-don-sai')!, step = m.steps.find((x) => x.kind === 'inspect')!;
    const r = scoreStep(m, step, { [step.id]: { kind: 'inspect', opened: ['online', 'chiller', 'dock', 'checkout'] } })!;
    expect([r.max - r.points, ...r.items.filter((i) => !i.points).map((i) => i.max)]).toEqual([2, 2]);
  });
  it('ba máy cùng một lượt, đồng bộ theo thứ tự nào thì sau cùng cũng giống nhau', () => {
    for (let t = 1; t <= 1500; t++) {
      let n = t * 7919, now = 1000, cloud = emptySave();
      const r = () => { n = (Math.imul(n, 1664525) + 1013904223) | 0; return (n >>> 0) / 2 ** 32; };
      const dev = [0, 1, 2].map(() => sit(say(0), 'questions', 1));
      const sync = (i: number) => { const got = cloud; cloud = mergeSaves(cloud, dev[i]).save; const m = mergeSaves(dev[i], got); if (m.changed) replaceSave(dev[i], m.save); };
      for (let k = 0; k < 12; k++) {
        const i = Math.floor(r() * 3), x = dev[i].sittings[E.id], act = r(), id = ids[Math.floor(r() * 4)];
        now += 10;
        if (act > 0.6) sync(i);
        else if (x.phase === 'done') continue;
        else if (act < 0.35) { x.answers[id] = { kind: 'single', pick: 'abc'[Math.floor(r() * 3)] }; stampChanges(dev[i], now); } else if (act < 0.42) { delete x.answers[id]; stampChanges(dev[i], now); }
        // Một nửa số lần xong là do hết giờ, không đóng dấu giờ mới.
        else if (act < 0.52) { x.phase = 'done'; stampChanges(dev[i], r() < 0.5 ? null : now); }
      }
      for (let k = 0; k < 3; k++) for (const i of [0, 1, 2]) sync(i);
      const end = dev.map((d) => { const x = d.sittings[E.id]; return JSON.stringify([x.phase, Object.entries(x.answers).sort()]); });
      expect(new Set(end).size, `tình huống ${t}`).toBe(1);
    }
  });
  it('nhớ hơn 200 lượt đã bỏ, không quên lượt có mã nhỏ', () => {
    expect(joinSeeds(Array.from({ length: 200 }, (_, i) => i + 10), [1])).toContain(1);
  });
});

it('xoá hết rồi đổi tài khoản trong lúc chờ: không ghi vào tài khoản mới', async () => {
  let on: (u: string | null, id?: string) => void = () => {}, free = () => {}, writes = 0;
  const wait = new Promise<void>((r) => { free = r; }), save = emptySave();
  const cloud: Cloud = { watch: (f) => { on = f; }, signIn: async () => {}, signOut: async () => {}, update: async (change) => { if (writes === 0) { writes++; await wait; } else { writes++; await change(null); } } };
  const sync = new Sync(cloud, { save: () => save, missions: MISSIONS, exams: SITTABLE, receive: () => true, changed: () => {}, now: () => 1, build: 1 });
  on('A', 'a');
  addAttempt(save, attemptOf(MT, { ...newRun(9), answers: MT_BEST }, 5));
  const erased = sync.erase();
  on('B', 'b');
  const before = writes;
  free();
  expect(await erased).toBe(false);
  expect(writes).toBe(before);
});

it('ô số: phần trăm chỉ ở cuối, số quá dài thì không nhận', () => {
  for (const f of [parseNumber, (t: string) => parseLocal(t, 'vi')]) {
    expect(['1%5,4', '9'.repeat(309), '%5'].map(f)).toEqual([null, null, null]);
    expect(['15,4%', '15,4 %', '−3', '1 200'].map(f)).toEqual([15.4, 15.4, -3, 1200]);
  }
});
