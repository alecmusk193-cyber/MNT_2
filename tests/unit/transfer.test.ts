import { describe, expect, it } from 'vitest';
import { EXAMS, MISSIONS, SITTABLE } from '../../src/content';
import { examAttempt, newSitting, submitSection } from '../../src/engine/exam';
import { addAttempt, attemptOf, emptySave, newRun, settle, stampChanges, type Save } from '../../src/engine/save';
import { mergeSaves, packCode, packFile, replaceSave, unpack } from '../../src/engine/transfer';
import { MT_BEST } from '../paths';
import { perfect } from '../perfect';

const MT = MISSIONS[0], E = EXAMS[0], read = (t: string) => unpack(t, MISSIONS, SITTABLE);
/** Một bản lưu có đủ loại tiến trình. */
function played(at: number): Save {
  const s = emptySave();
  addAttempt(s, attemptOf(MT, { ...newRun(at), answers: MT_BEST, seconds: 300 }, at));
  s.runs[MT.id] = { ...newRun(1), index: MT.steps.length - 1, answers: MT_BEST, done: true };
  const done = newSitting(E, () => 0.3), q = E.sections[0].questions[0];
  done.phase = 'questions';
  done.answers[q.id] = perfect(q);
  for (const _ of E.sections) { done.phase = 'questions'; submitSection(E, done); }
  s.sittings[E.id] = done;
  s.examHistory.push({ ...examAttempt(E, done, at + 5), seed: at });
  s.drills.math = { right: 3, seen: 5, missed: [] };
  s.settings = { text: 2, calm: true, sound: true, tips: ['talk'], tipsOff: false };
  return s;
}

describe('chuyển tiến trình', () => {
  it('tệp và mã đọc lại đúng thứ đã xuất, kể cả khi mã bị chèn xuống dòng', async () => {
    const s = played(1000);
    for (const text of [packFile(s, 9), await packCode(s, 9), (await packCode(s, 9)).replace(/(.{60})/g, '$1\n')]) expect(await read(text)).toEqual({ ok: true, save: s, at: 9, skipped: 0, build: 0 });
  });

  it('từ chối tệp lạ, tệp hỏng và mã thiếu', async () => {
    const s = played(1000), code = await packCode(s, 9), file = packFile(s, 9);
    const bad = ['', 'xin chào', '{}', '[1]', 'null', JSON.stringify(s), file.slice(0, -20), code.slice(0, -30), `${code.slice(0, 40)}AAAA${code.slice(44)}`, 'MNT2.%%%', file.replace('"format":1', '"format":7'), packFile(emptySave(), 9), JSON.stringify({ app: 'mnt2-tien-trinh', format: 1, save: { version: 2, history: [{ x: 1 }] } })];
    for (const text of bad) { const r = await read(text); expect(r.ok, text.slice(0, 40)).toBe(false); }
  });

  it('báo số mục hỏng mà vẫn đọc phần còn lại', async () => {
    const d = JSON.parse(packFile(played(1000), 9)) as { save: { history: unknown[] } };
    d.save.history.push({ mission: 'khong-co' });
    expect(await read(JSON.stringify(d))).toMatchObject({ ok: true, skipped: 1 });
  });

  it('máy trống thì nhận hết, gồm cài đặt', () => {
    const from = played(1000), { save, added } = mergeSaves(emptySave(), from);
    expect(save).toEqual(from);
    expect(added).toMatchObject({ attempts: 1, exams: 1, best: 1, reviews: 2, drills: 1, settings: true });
  });

  it('giữ lịch sử cả hai máy, không trùng, và gộp lại lần nữa thì không thêm gì', () => {
    const mine = played(5000), from = played(1000);
    mine.settings.text = 0;
    const before = structuredClone(mine), one = mergeSaves(mine, from);
    expect(mine).toEqual(before);
    expect(one.save.history.map((x) => x.at)).toEqual([1000, 5000]);
    expect(one.save.examHistory.map((x) => x.at)).toEqual([1005, 5005]);
    expect(one.save.settings.text).toBe(0);
    expect(mergeSaves(one.save, from).nothing).toBe(true);
    const back = mergeSaves(from, one.save);
    expect(back.save.history).toEqual(one.save.history);
    expect(back.save.examHistory).toEqual(one.save.examHistory);
  });

  it('bài đang dở ở máy này không bị thay; cùng dở thì giữ bản đi xa hơn', () => {
    const run = (n: number) => ({ ...newRun(n), index: n, answers: Object.fromEntries(Object.entries(MT_BEST).slice(0, n)) }), mine = emptySave(), from = played(1000);
    mine.runs[MT.id] = run(2);
    expect(mergeSaves(mine, from).save.runs[MT.id]).toEqual(run(2));
    from.runs[MT.id] = run(4);
    expect(mergeSaves(mine, from)).toMatchObject({ clashes: 1, save: { runs: { [MT.id]: { index: 4 } } } });
    mine.runs[MT.id] = run(5);
    expect(mergeSaves(mine, from)).toMatchObject({ clashes: 1, save: { runs: { [MT.id]: { index: 5 } } } });
  });

  it('có giờ sửa thì bản sau thắng: xong ở máy kia, hay đã làm lại từ đầu ở máy này', () => {
    const key = `run:${MT.id}`, half = { ...newRun(7), index: 2, answers: Object.fromEntries(Object.entries(MT_BEST).slice(0, 2)) }, full = { ...half, index: MT.steps.length - 1, answers: MT_BEST, done: true };
    const at = (run: typeof half, t: number): Save => ({ ...emptySave(), runs: { [MT.id]: run }, stamps: { [key]: t } });
    expect(mergeSaves(at(half, 10), at(full, 20)).save.runs[MT.id]).toEqual(full);
    expect(mergeSaves(at(full, 20), at(half, 10)).nothing).toBe(true);
    const again = { ...half, seed: 8, index: 1, answers: Object.fromEntries(Object.entries(MT_BEST).slice(0, 1)) };
    // Hai lượt dở khác nhau thì giữ lượt làm nhiều hơn và cất lượt kia; lượt đang mở thì không bị đổi.
    const both = mergeSaves(at(again, 30), at(half, 10));
    expect([both.save.runs[MT.id], both.save.shelf[`${key}#8`], both.clashes]).toEqual([half, again, 1]);
    expect(mergeSaves(at(again, 30), at(half, 10), key).save.runs[MT.id]).toEqual(again);
    // Mới mở mà chưa trả lời thì không che bài đang dở, dù mở sau.
    expect(mergeSaves(at(newRun(8) as typeof half, 30), at(half, 10)).save.runs[MT.id]).toEqual(half);
    // Một lượt khác đang dở ở máy này không bị lượt đã xong của máy kia xoá mất.
    expect(mergeSaves(at({ ...half, seed: 9 }, 5), at(full, 20)).save.runs[MT.id].seed).toBe(9);
    // Gộp hai chiều cho cùng kết quả.
    expect(mergeSaves(at(half, 10), at(full, 20)).save.runs).toEqual(mergeSaves(at(full, 20), at(half, 10)).save.runs);
  });

  it('chỉ đóng dấu giờ cho bài vừa đổi', () => {
    const s = played(1000);
    settle(s);
    stampChanges(s, 50);
    expect(s.stamps).toEqual({});
    s.runs[MT.id].seconds++;
    stampChanges(s, 55);
    expect(s.stamps).toEqual({});
    s.runs[MT.id].seed++;
    stampChanges(s, 60);
    expect(s.stamps).toEqual({ [`run:${MT.id}`]: 60 });
  });

  it('thay nội dung mà giữ nguyên đối tượng giao diện đang dùng', () => {
    const live = played(1), next = emptySave(), same = live;
    live.active = MT.id;
    replaceSave(live, next);
    expect(live).toBe(same);
    expect(live.active).toBeUndefined();
    expect(live.history).toEqual([]);
  });
});
