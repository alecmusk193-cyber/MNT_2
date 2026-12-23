import { describe, expect, it } from 'vitest';
import { MISSIONS, SITTABLE } from '../../src/content';
import { addAttempt, attemptOf, emptySave, newRun, stampChanges, type Save } from '../../src/engine/save';
import { Sync, type Cloud } from '../../src/engine/sync';
import { mergeSaves, replaceSave } from '../../src/engine/transfer';
import { MT_BEST } from '../paths';

const MT = MISSIONS[0];
/** Đám mây giả: một ô nhớ dùng chung cho nhiều máy. */
class Store { code: string | null = null; writes = 0; fail: string | null = null; hold: Promise<void> | null = null; }
function machine(store: Store, save: Save, user: string | null = 'a') {
  let on: (u: string | null) => void = () => {};
  const cloud: Cloud = {
    watch: (f) => { on = f; }, signIn: async () => on('a'), signOut: async () => on(null),
    update: async (change) => { if (store.fail) throw Object.assign(new Error('x'), { code: store.fail }); await store.hold; const next = await change(store.code); if (next !== null) { store.code = next; store.writes++; } },
  };
  const m = { save, busy: false, got: 0, clock: 100, sync: null as unknown as Sync };
  m.sync = new Sync(cloud, { save: () => m.save, missions: MISSIONS, exams: SITTABLE, now: () => ++m.clock, changed: () => {}, receive: (from) => { if (m.busy) return false; replaceSave(m.save, mergeSaves(m.save, from).save); m.got++; return true; } });
  if (user) on(user);
  return m;
}
const played = (at: number) => { const s = emptySave(); addAttempt(s, attemptOf(MT, { ...newRun(1), answers: MT_BEST, seconds: 300 }, at)); return s; };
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
    addAttempt(b.save, attemptOf(MT, { ...newRun(1), answers: MT_BEST, seconds: 300 }, 3));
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

  it('xoá hết thì bản cũ không quay lại', async () => {
    const store = new Store(), a = machine(store, played(1));
    await a.sync.run();
    replaceSave(a.save, emptySave());
    expect(await a.sync.erase()).toBe(true);
    await a.sync.run();
    expect(times(a.save)).toEqual([]);
  });
});
