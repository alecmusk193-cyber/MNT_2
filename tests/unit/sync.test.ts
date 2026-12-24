import { describe, expect, it } from 'vitest';
import { MISSIONS, SITTABLE } from '../../src/content';
import { addAttempt, attemptOf, emptySave, newRun, settle, stampChanges, type Save } from '../../src/engine/save';
import { newSitting } from '../../src/engine/exam';
import { Sync, type Cloud } from '../../src/engine/sync';
import { mergeSaves, packCode, replaceSave } from '../../src/engine/transfer';
import { MT_BEST } from '../paths';

const MT = MISSIONS[0];
/** Đám mây giả: một ô nhớ dùng chung cho nhiều máy. */
class Store { code: string | null = null; writes = 0; fail: string | null = null; hold: Promise<void> | null = null; }
function machine(store: Store, save: Save, user: string | null = 'a') {
  let on: (u: string | null, id?: string) => void = () => {};
  const cloud: Cloud = {
    watch: (f) => { on = f; }, signIn: async () => on('a'), signOut: async () => on(null),
    update: async (change) => { if (store.fail) throw Object.assign(new Error('x'), { code: store.fail }); await store.hold; const next = await change(store.code); if (next !== null) { store.code = next; store.writes++; } },
  };
  const m = { on: (u: string | null) => on(u, u ?? undefined), save, busy: false, got: 0, clock: 100, sync: null as unknown as Sync };
  m.sync = new Sync(cloud, { save: () => m.save, missions: MISSIONS, exams: SITTABLE, now: () => ++m.clock, build: 5, changed: () => {}, receive: (from) => { if (m.busy) return false; replaceSave(m.save, mergeSaves(m.save, from).save); m.got++; return true; } });
  if (user) on(user);
  return m;
}
const played = (at: number) => { const s = emptySave(); addAttempt(s, attemptOf(MT, { ...newRun(at), answers: MT_BEST, seconds: 300 }, at)); return s; };
const going = (seed: number, n: number, at: number) => { const s = emptySave(); settle(s); s.runs[MT.id] = { ...newRun(seed), index: n, answers: Object.fromEntries(MT.steps.slice(0, n).map((x) => [x.id, MT_BEST[x.id]])) }; stampChanges(s, at); return s; };
const times = (s: Save) => s.history.map((x) => x.at);

describe('đồng bộ', () => {
  it('chưa đăng nhập thì không gửi gì', async () => {
    const store = new Store(), a = machine(store, played(1), null);
    await a.sync.run();
    expect([store.writes, a.sync.state.phase, a.sync.waiting]).toEqual([0, 'off', false]);
  });

  it('hai máy gộp vào nhau, và không ghi lại khi không có gì mới', async () => {
    const store = new Store(), a = machine(store, played(1));
    await a.sync.run();
    const b = machine(store, played(2));
    await b.sync.run();
    await a.sync.run();
    expect([times(a.save), times(b.save)]).toEqual([[1, 2], [1, 2]]);
    const { writes } = store;
    await a.sync.run(); await b.sync.run();
    expect([store.writes, a.sync.waiting, b.sync.waiting, a.sync.state.phase]).toEqual([writes, false, false, 'ok']);
  });

  it('đang làm dở thì đợi, và vẫn nhớ là còn bài chưa nhận', async () => {
    const store = new Store(), a = machine(store, played(1));
    await a.sync.run();
    const b = machine(store, played(2));
    b.busy = true;
    await b.sync.run();
    expect([times(b.save), b.sync.waiting]).toEqual([[2], true]);
    b.busy = false;
    await b.sync.run();
    expect([times(b.save), b.sync.waiting]).toEqual([[1, 2], false]);
  });

  it('bài làm thêm trong lúc chờ mạng vẫn được gửi sau', async () => {
    const store = new Store(), a = machine(store, played(1));
    await a.sync.run();
    const b = machine(store, played(2), null);
    let go = () => {};
    const { update } = (b.sync as unknown as { cloud: Cloud }).cloud;
    (b.sync as unknown as { cloud: Cloud }).cloud.update = async (f) => { await update(f); await new Promise<void>((r) => { go = r; }); };
    await b.sync.signIn();
    while (store.writes < 2) await new Promise((r) => setTimeout(r));
    addAttempt(b.save, attemptOf(MT, { ...newRun(3), answers: MT_BEST, seconds: 300 }, 3));
    go();
    while (b.sync.state.phase === 'busy') await new Promise((r) => setTimeout(r));
    expect([times(b.save), b.sync.waiting]).toEqual([[1, 2, 3], true]);
  });

  it('bài làm lại từ đầu không bị bản cũ trên đám mây thay', async () => {
    const store = new Store(), s = emptySave();
    s.runs[MT.id] = { ...newRun(1), index: 1, answers: Object.fromEntries(Object.entries(MT_BEST).slice(0, 1)) };
    stampChanges(s, 10);
    const a = machine(store, s);
    await a.sync.run();
    s.runs[MT.id] = { ...s.runs[MT.id], seed: 2 };
    stampChanges(s, 20);
    await a.sync.run();
    const b = machine(store, emptySave());
    await b.sync.run();
    expect(a.save.runs[MT.id].seed).toBe(2);
    expect(b.save.runs[MT.id].seed).toBe(2);
  });

  it('không ghi đè khi bản trên đám mây không đọc được', async () => {
    const store = new Store(), a = machine(store, played(1));
    await a.sync.run();
    store.code = 'MNT2Z.hong';
    await a.sync.run();
    expect([store.code, a.sync.state.phase]).toEqual(['MNT2Z.hong', 'error']);
    expect(times(a.save)).toEqual([1]);
  });

  it('mất mạng hoặc bị chặn thì giữ nguyên bản trên máy và nói rõ lý do', async () => {
    const store = new Store(), a = machine(store, played(1), null);
    store.fail = 'unavailable';
    await a.sync.signIn();
    await a.sync.run();
    expect(a.sync.state).toMatchObject({ phase: 'offline' });
    store.fail = 'permission-denied';
    await a.sync.run();
    expect(a.sync.state.why).toContain('Quy tắc bảo mật');
    expect([times(a.save), a.sync.waiting]).toEqual([[1], true]);
    store.fail = null;
    await a.sync.run();
    expect([a.sync.state.phase, a.sync.waiting]).toEqual(['ok', false]);
  });

  it('lượt dở trên máy để mở không kéo lùi máy đang làm, dù đồng hồ vẫn chạy', async () => {
    const store = new Store(), a = machine(store, going(1, 2, 10));
    await a.sync.run();
    const b = machine(store, emptySave());
    await b.sync.run();
    b.save.runs[MT.id] = { ...going(1, 5, 0).runs[MT.id] };
    stampChanges(b.save, 20);
    await b.sync.run();
    a.busy = true;
    settle(a.save);
    a.save.runs[MT.id].seconds += 500;
    stampChanges(a.save, 30);
    await a.sync.run(); await b.sync.run();
    a.busy = false;
    await a.sync.run();
    expect([a, b].map((m) => m.save.runs[MT.id].index)).toEqual([5, 5]);
  });

  it('hai lượt dở khác nhau: giữ lượt làm nhiều hơn, lượt kia chờ người chơi chọn, chọn xong thì mọi máy theo', async () => {
    const store = new Store(), key = `run:${MT.id}#2`, a = machine(store, going(1, 5, 10)), b = machine(store, going(2, 1, 20), null);
    await a.sync.run(); await b.sync.signIn(); await b.sync.run(); await a.sync.run();
    for (const m of [a, b]) expect([m.save.runs[MT.id].seed, m.save.shelf[key]?.seed]).toEqual([1, 2]);
    settle(a.save);
    a.save.runs[MT.id] = a.save.shelf[key] as Save['runs'][string];
    delete a.save.shelf[key];
    stampChanges(a.save, 30);
    await a.sync.run(); await b.sync.run(); await a.sync.run();
    for (const m of [a, b]) expect([m.save.runs[MT.id].seed, m.save.shelf[key]]).toEqual([2, undefined]);
  });

  it('chủ động làm lại từ đầu thì lượt cũ không quay về', async () => {
    const store = new Store(), a = machine(store, going(1, 5, 10));
    await a.sync.run();
    const b = machine(store, emptySave());
    await b.sync.run();
    settle(a.save);
    a.save.runs[MT.id] = newRun(9);
    stampChanges(a.save, 20);
    await a.sync.run(); await b.sync.run(); await a.sync.run();
    for (const m of [a, b]) expect([m.save.runs[MT.id].seed, m.save.shelf]).toEqual([9, {}]);
  });

  it('máy để mở tới hết giờ không thắng máy đang làm, và câu trả lời ở hai bên được giữ cả', async () => {
    const e = SITTABLE.find((x) => x.id === 'mt-tong-hop')!, ids = e.sections[0].questions.map((q) => q.id), at = (section: number, picks: string[], stamp: number) => {
      const s = emptySave(), sit = newSitting(e, () => .5);
      Object.assign(sit, { seed: 7, section, phase: 'questions', answers: Object.fromEntries(picks.map((id) => [id, { kind: 'single', pick: 'a' }])) });
      s.sittings[e.id] = sit; s.stamps[`sit:${e.id}`] = stamp;
      return s;
    };
    const idle = at(1, [ids[0], ids[2]], 10), used = at(0, [ids[0], ids[3], ids[4]], 20);
    for (const [x, y] of [[idle, used], [used, idle]]) {
      const got = mergeSaves(x, y).save.sittings[e.id];
      expect([got.section, Object.keys(got.answers).sort()]).toEqual([0, [ids[0], ids[2], ids[3], ids[4]].sort()]);
    }
  });

  it('câu trả lời đã bỏ không quay lại khi gộp, trừ khi được trả lời lại', () => {
    const e = SITTABLE.find((x) => x.id === 'mt-tong-hop')!, id = e.sections[0].questions[0].id, key = `sit:${e.id}`, pick = (x: string) => ({ kind: 'single' as const, pick: x });
    const s = emptySave(), sit = Object.assign(newSitting(e, () => .5), { seed: 7, phase: 'questions', answers: { [id]: pick('a') } });
    s.sittings[e.id] = sit;
    stampChanges(s, 10);
    const cloud = structuredClone(s);
    // Bỏ câu vì hết giờ: không đóng dấu giờ mới nhưng vẫn nhớ là đã bỏ.
    sit.answers = {} as typeof sit.answers;
    sit.section = 1;
    stampChanges(s, null);
    expect(s.stamps[key]).toBe(10);
    for (const m of [mergeSaves(s, cloud), mergeSaves(cloud, s)]) expect(m.save.sittings[e.id].answers).toEqual({});
    sit.answers = { [id]: pick('b') };
    stampChanges(s, 20);
    expect(sit).not.toHaveProperty('gone');
    expect(mergeSaves(cloud, s).save.sittings[e.id].answers).toEqual({ [id]: pick('b') });
  });

  it('đăng nhập tài khoản khác thì hỏi trước khi gộp, và chưa đồng ý thì không gửi gì', async () => {
    const store = new Store(), m = machine(store, played(2), null);
    m.on('mot');
    await m.sync.run();
    m.on(null);
    const other = new Store();
    await machine(other, played(1)).sync.run();
    store.code = other.code;
    const { writes } = store;
    m.on('hai');
    await m.sync.run();
    expect([m.sync.state.phase, m.sync.waiting, store.writes, times(m.save)]).toEqual(['ask', false, writes, [2]]);
    // Quay lại tài khoản cũ thì không cần hỏi.
    m.on('mot');
    expect(m.sync.state.phase).toBe('busy');
    await m.sync.run();
    m.on('ba');
    expect(m.sync.state.phase).toBe('ask');
    await m.sync.join();
    expect([m.sync.state.phase, m.save.wipedBy, times(m.save)]).toEqual(['ok', 'ba', [1, 2]]);
  });

  it('đang chờ chọn mà xoá hết bài trên máy thì bản của tài khoản mới còn nguyên', async () => {
    const store = new Store(), m = machine(store, played(2), null);
    m.save.wipedBy = 'mot';
    await machine(store, played(1)).sync.run();
    m.on('hai');
    replaceSave(m.save, { ...emptySave(), wipedBy: 'mot', wipedHere: 50 });
    await m.sync.erase();
    expect([m.sync.state.phase, times(m.save), m.save.wiped]).toEqual(['ok', [1], 0]);
  });

  it('xoá hết ở tài khoản này không xoá bài của tài khoản khác', async () => {
    const one = new Store(), other = new Store();
    await machine(other, played(1)).sync.run();
    const m = machine(one, played(2), null);
    m.on('mot');
    await m.sync.run();
    replaceSave(m.save, { ...emptySave(), wiped: 50, wipedBy: 'mot' });
    await m.sync.erase();
    m.on(null);
    one.code = other.code;
    m.on('hai');
    await m.sync.run();
    expect([times(m.save), m.save.wiped]).toEqual([[1], 0]);
  });

  it('bản trên đám mây chỉ toàn mục cũ không đọc được thì ghi bản mới, của bản game mới hơn thì để yên', async () => {
    const odd = emptySave(), store = new Store();
    odd.examHistory.push({ exam: 'de-khong-con', at: 1, got: 1, max: 2, seconds: 3, types: {} });
    const newer = store.code = await packCode(odd, 1, 6), a = machine(store, played(2));
    await a.sync.run();
    expect([a.sync.state.phase, store.code]).toEqual(['error', newer]);
    store.code = await packCode(odd, 1, 5);
    await a.sync.run();
    expect([a.sync.state.phase, a.sync.waiting]).toEqual(['ok', false]);
  });

  it('nội dung đã bỏ khỏi game không làm kẹt, còn dữ liệu của bản mới hơn thì không bị đè', async () => {
    const odd = played(1);
    odd.examHistory.push({ exam: 'de-khong-con', at: 1, got: 1, max: 2, seconds: 3, types: {} });
    const store = new Store();
    store.code = await packCode(odd, 1, 5);
    const a = machine(store, played(2));
    await a.sync.run();
    expect([a.sync.state.phase, times(a.save)]).toEqual(['ok', [1, 2]]);
    const newer = store.code = await packCode(odd, 1, 6);
    await a.sync.run();
    expect([a.sync.state.phase, store.code]).toEqual(['error', newer]);
  });

  it('xoá hết khi đang đăng nhập thì máy khác cũng xoá bài cũ, bài làm sau đó vẫn còn', async () => {
    const store = new Store(), a = machine(store, played(1));
    await a.sync.run();
    const b = machine(store, played(2));
    await b.sync.run();
    replaceSave(a.save, { ...emptySave(), wiped: 50 });
    await a.sync.erase();
    addAttempt(b.save, attemptOf(MT, { ...newRun(1), answers: MT_BEST, seconds: 300 }, 60));
    await b.sync.run(); await a.sync.run();
    expect([times(a.save), times(b.save)]).toEqual([[60], [60]]);
    expect(b.save.best[MT.id]).toBeGreaterThan(0);
  });

  it('xoá hết thì bản cũ không quay lại', async () => {
    const store = new Store(), a = machine(store, played(1));
    await a.sync.run();
    replaceSave(a.save, emptySave());
    expect(await a.sync.erase()).toBe(true);
    await a.sync.run();
    expect(times(a.save)).toEqual([]);
  });
});
