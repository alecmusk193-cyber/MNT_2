import { scoreMission } from './engine';
import { readExamHistory, readSitting, type Exam, type ExamAttempt, type Sitting } from './exam';
import type { Answers, Mission } from './types';

export interface Run {
  /** Quyết định thứ tự hiển thị các phương án của lượt này. */
  seed: number;
  index: number;
  answers: Answers;
  /** Câu trả lời ở bước hiện tại đã chốt, đang xem lời đáp. */
  committed: boolean;
  done: boolean;
  seconds: number;
}

/** Lượt luyện từ giữa màn. Không ghi vào điểm cao nhất hay lịch sử. */
export interface Practice {
  mission: string; from: number; before: number; run: Run;
  /** Vừa thử xong bước "from", đang chọn thử tiếp hay chơi tới cuối. */
  pause?: boolean;
}

export interface Attempt { mission: string; at: number; total: number; seconds: number; criteria: Record<string, number>; /** Mã lượt, để một lượt xong ở hai máy chỉ tính một lần. Lịch sử cũ không có. */ seed?: number }

export interface Tally { right: number; seen: number }
export interface DrillStat extends Tally {
  /** Mã câu trả lời sai lần gần nhất, lần sau hỏi lại trước. */
  missed: string[];
  /** Phần của từng máy trong tổng, để gộp hai máy thì cộng được mà không đếm trùng. Khoá rỗng là số có từ trước khi tách theo máy. */
  by?: Record<string, Tally>;
}

export interface Settings {
  text: 0 | 1 | 2;
  /** null: theo cài đặt của máy. */
  calm: boolean | null;
  sound: boolean;
  /** Mẹo đã đọc, theo loại bước. */
  tips: string[];
  tipsOff: boolean;
}

export interface Save {
  version: 2;
  runs: Record<string, Run>;
  best: Record<string, number>;
  history: Attempt[];
  practice?: Practice;
  drills: Record<string, DrillStat>;
  settings: Settings;
  view?: '3d' | '2d';
  /** Màn đang mở, để tải lại trang là về đúng chỗ. */
  active?: string;
  practising?: boolean;
  /** Lượt làm gần nhất của mỗi đề trong phòng thi. */
  sittings: Record<string, Sitting>;
  examHistory: ExamAttempt[];
  /** Đề đang mở. */
  sitting?: string;
  /** Lúc sửa gần nhất của từng bài, để gộp với máy khác thì biết bản nào mới hơn. */
  stamps: Record<string, number>;
  /** Mã của những lượt đã chủ động bỏ, và dưới khoá có "xong:" là những lượt đã làm xong, để bản dở cũ của chúng ở máy khác không quay lại. */
  dropped: Record<string, number[]>;
  /** Những lượt dở khác của cùng một bài, đến từ máy khác, chờ người chơi chọn. Khoá là khoá của bài kèm mã lượt. */
  shelf: Record<string, Run | Sitting>;
  /** Lúc xoá hết bài làm khi đang đăng nhập: mọi máy bỏ những gì cũ hơn. */
  wiped: number;
  /** Mã tài khoản mà "wiped" thuộc về, để đăng nhập tài khoản khác thì không xoá bài của tài khoản đó. */
  wipedBy: string;
  /** Lúc xoá hết trong trình duyệt này: chỉ có nghĩa với các thẻ khác của cùng trình duyệt. */
  wipedHere: number;
}

const KEY = 'mnt2.save.v2';
const OLD_KEY = 'mnt2.save.v1';
const BROKEN_KEY = 'mnt2.save.hong';
const DEVICE_KEY = 'mnt2.may';
export const HISTORY_MAX = 300;

export const emptySave = (): Save => ({ version: 2, runs: {}, best: {}, history: [], drills: {}, settings: { text: 0, calm: null, sound: false, tips: [], tipsOff: false }, sittings: {}, examHistory: [], stamps: {}, dropped: {}, shelf: {}, wiped: 0, wipedBy: '', wipedHere: 0 });
export const newRun = (seed = Math.floor(Math.random() * 2 ** 31)): Run => ({ seed, index: 0, answers: {}, committed: false, done: false, seconds: 0 });

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const obj = (x: unknown): Obj => (isObj(x) ? x : {});
const isList = (x: unknown): x is string[] => Array.isArray(x) && x.every((v) => typeof v === 'string');
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Câu trả lời còn dùng được với nội dung hiện tại không: đúng loại, và mọi mã đều còn tồn tại. */
function validAnswer(m: Mission, id: string, a: unknown): boolean {
  const s = m.steps.find((x) => x.id === id);
  if (!s || !isObj(a) || s.kind !== a.kind) return false;
  const known = (list: { id: string }[], ids: unknown[]) => ids.every((x) => x === '' || list.some((o) => o.id === x));
  switch (s.kind) {
    case 'talk': return a.option === undefined || known(s.choice?.options ?? [], [a.option]);
    case 'decide': return known(s.options, [a.option]);
    case 'inspect': return isList(a.opened) && known(s.items, a.opened);
    case 'rank': return isList(a.order) && known(s.items, a.order);
    case 'calc': return isNum(a.value);
    case 'classify': return isObj(a.put) && known(s.items, Object.keys(a.put)) && known(s.bins, Object.values(a.put));
    case 'recommend':
      return known(s.conclusions.options, [a.conclusion]) && known(s.next.options, [a.next]) && isList(a.evidence) && known(s.evidence.cards, a.evidence)
        && (a.assumption === undefined || known(s.assumption?.options ?? [], [a.assumption]));
  }
}

function readRun(m: Mission, r: unknown): Run | null {
  if (!isObj(r) || !isObj(r.answers) || !isNum(r.index) || !m.steps[r.index]) return null;
  if (!Object.entries(r.answers).every(([id, a]) => validAnswer(m, id, a))) return null;
  return { seed: Number(r.seed) || 1, index: r.index, answers: r.answers as Answers, committed: r.committed === true, done: r.done === true, seconds: Number(r.seconds) || 0 };
}

export function attemptOf(m: Mission, run: Run, at: number): Attempt {
  const r = scoreMission(m, run.answers);
  return { mission: m.id, at, total: r.total, seconds: run.seconds, criteria: Object.fromEntries(r.criteria.map((c) => [c.id, c.points])), seed: run.seed };
}

export function addAttempt(s: Save, a: Attempt) {
  s.history = [...s.history.filter((x) => x.mission !== a.mission || a.seed === undefined || x.seed !== a.seed), a].slice(-HISTORY_MAX);
  s.best[a.mission] = Math.max(a.total, s.best[a.mission] ?? 0);
}

/** Đọc bản lưu bản 1 hoặc 2. Phần nào hỏng hoặc không khớp nhiệm vụ thì bỏ riêng phần đó. */
export function parseSave(raw: string | null, missions: Mission[], exams: Exam[] = []): Save {
  const save = emptySave();
  if (!raw) return save;
  let d: unknown;
  try { d = JSON.parse(raw); } catch { return save; }
  if (!isObj(d) || (d.version !== 1 && d.version !== 2)) return save;
  const old = d.version === 1;
  if (d.view === '2d' || d.view === '3d') save.view = d.view;

  for (const m of missions) {
    // Bản 1 chỉ có một nhiệm vụ mỗi hướng và ghi theo tên hướng.
    if (old && missions.find((x) => x.site === m.site) !== m) continue;
    const key = old ? m.site : m.id;
    const best = obj(d.best)[key];
    if (isNum(best)) save.best[m.id] = best;
    const run = readRun(m, obj(d.runs)[key]);
    if (!run) continue;
    save.runs[m.id] = run;
    if (d.active === key) save.active = m.id;
    if (old && run.done) addAttempt(save, attemptOf(m, run, 0));
  }
  if (old) return save;

  if (Array.isArray(d.history)) {
    save.history = d.history.filter((h): h is Attempt => isObj(h) && missions.some((m) => m.id === h.mission) && isNum(h.at) && isNum(h.total) && isNum(h.seconds) && isObj(h.criteria) && Object.values(h.criteria).every(isNum)).slice(-HISTORY_MAX);
  }
  for (const [k, v] of Object.entries(obj(d.drills))) if (isObj(v) && isNum(v.right) && isNum(v.seen) && isList(v.missed)) {
    const by = Object.entries(obj(v.by)).filter((x): x is [string, Tally] => isObj(x[1]) && isNum(x[1].right) && isNum(x[1].seen)).map(([id, t]) => [id, { right: t.right, seen: t.seen }] as const);
    save.drills[k] = { right: v.right, seen: v.seen, missed: v.missed, ...(by.length && { by: Object.fromEntries(by) }) };
  }
  const st = obj(d.settings);
  save.settings = {
    text: st.text === 1 || st.text === 2 ? st.text : 0, calm: typeof st.calm === 'boolean' ? st.calm : null,
    sound: st.sound === true, tips: isList(st.tips) ? st.tips : [], tipsOff: st.tipsOff === true,
  };
  const p = obj(d.practice), pm = missions.find((m) => m.id === p.mission);
  const prun = pm && readRun(pm, p.run);
  if (pm && prun && isNum(p.from) && isNum(p.before)) {
    save.practice = { mission: pm.id, from: p.from, before: p.before, run: prun, ...(p.pause === true && { pause: true }) };
    if (d.practising === true && d.active === pm.id) { save.practising = true; save.active = pm.id; }
  }
  for (const e of exams) {
    const s = readSitting(e, obj(d.sittings)[e.id]);
    if (!s) continue;
    save.sittings[e.id] = s;
    if (d.sitting === e.id) save.sitting = e.id;
  }
  save.examHistory = readExamHistory(d.examHistory, exams);
  for (const [k, at] of Object.entries(obj(d.stamps))) if (isNum(at) && k in itemsOf(save)) save.stamps[k] = at;
  for (const [k, seeds] of Object.entries(obj(d.dropped))) if (Array.isArray(seeds) && seeds.every(isNum)) save.dropped[k] = seeds;
  for (const [k, v] of Object.entries(obj(d.shelf))) {
    const key = k.split('#')[0], [kind, id] = [key.slice(0, 4), key.slice(4)], m = missions.find((x) => x.id === id), e = exams.find((x) => x.id === id);
    const item = kind === 'run:' && m ? readRun(m, v) : kind === 'sit:' && e ? readSitting(e, v) : null;
    if (item) save.shelf[shelfKey(key, item)] = item;
  }
  if (isNum(d.wiped)) save.wiped = d.wiped;
  if (typeof d.wipedBy === 'string') save.wipedBy = d.wipedBy;
  if (isNum(d.wipedHere)) save.wipedHere = d.wipedHere;
  return save;
}

/** Bản lưu hỏng tới mức không đọc được chút nào. */
export function isBroken(raw: string | null): boolean {
  if (raw === null) return false;
  try { const d: unknown = JSON.parse(raw); return !isObj(d) || (d.version !== 1 && d.version !== 2); } catch { return true; }
}

export function loadSave(missions: Mission[], exams: Exam[]): Save {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    // Game sẽ ghi đè ngay sau đây, nên cất bản hỏng sang chỗ khác để còn cứu được.
    if (isBroken(raw)) try { localStorage.setItem(BROKEN_KEY, raw!); } catch { /* Hết chỗ thì vẫn phải mở được game. */ }
    return parseSave(raw, missions, exams);
  } catch { return emptySave(); }
}

/** Từng bài có thể đang làm, theo khoá dùng trong stamps. */
export const itemsOf = (s: Save): Record<string, Run | Sitting> => Object.fromEntries([...Object.entries(s.runs).map(([k, v]) => [`run:${k}`, v]), ...Object.entries(s.sittings).map(([k, v]) => [`sit:${k}`, v])]);
/** Bài đã bắt đầu làm nhưng chưa xong. */
export const isGoing = (x?: Run | Sitting): boolean => !!x && ('phase' in x ? x.phase !== 'done' && (x.section > 0 || x.phase !== 'intro') : !x.done && (x.index > 0 || Object.keys(x.answers).length > 0));
export const isDone = (x: Run | Sitting) => ('phase' in x ? x.phase === 'done' : x.done);
export const shelfKey = (key: string, x: { seed: number }) => `${key}#${x.seed}`;
/** Phần do người chơi làm ra. Không tính đồng hồ, vì máy để mở không làm gì thì đồng hồ vẫn chạy. */
const work = (x: Run | Sitting) => JSON.stringify({ ...x, seconds: 0, used: 0, spent: 0 });
interface Seen { seed: number; going: boolean; work: string; answered: string[] }
const known = new WeakMap<Save, Record<string, Seen>>();
export const doneKey = (key: string) => `xong:${key}`;
export function drop(s: Save, key: string, seed: number) { s.dropped[key] = joinSeeds(s.dropped[key], [seed]); }
/** Luôn cùng một thứ tự, để hai máy gộp xong thì giống hệt nhau. Mã không cho biết lượt nào cũ hơn, nên giới hạn để rất xa. */
export const joinSeeds = (a: number[] = [], b: number[] = []) => [...new Set([...a, ...b])].sort((x, y) => x - y).slice(-5000);
/** Ghi nhớ trạng thái hiện tại là đã lưu, không tính là vừa sửa. */
export const settle = (s: Save) => { known.set(s, Object.fromEntries(Object.entries(itemsOf(s)).map(([k, v]) => [k, { seed: v.seed, going: isGoing(v), work: work(v), answered: Object.keys(v.answers) }]))); };
/** Đóng dấu giờ cho những bài đã đổi từ lần lưu trước. "now" là null khi bài đổi vì hết giờ chứ không phải do người chơi. */
export function stampChanges(s: Save, now: number | null) {
  const before = known.get(s) ?? {};
  for (const [k, v] of Object.entries(itemsOf(s))) {
    const was = before[k];
    if ('phase' in v && was?.seed === v.seed) {
      const gone = [...new Set([...(v.gone ?? []), ...was.answered])].filter((id) => !(id in v.answers)).sort();
      if (gone.length) v.gone = gone; else delete v.gone;
    }
    if (was?.work === work(v)) continue;
    if (isDone(v)) drop(s, doneKey(k), v.seed);
    if (now === null) continue;
    s.stamps[k] = now;
    if (was?.going && was.seed !== v.seed) drop(s, k, was.seed);
  }
  settle(s);
}

let device = '';
/** Mã ngẫu nhiên của trình duyệt này. Để ngoài bản lưu, vì bản lưu được chép sang máy khác. */
export function deviceId(): string {
  if (device) return device;
  const fresh = `m${Math.random().toString(36).slice(2, 10)}`;
  try { device = localStorage.getItem(DEVICE_KEY) ?? fresh; localStorage.setItem(DEVICE_KEY, device); } catch { device ||= fresh; }
  return device;
}

export const readRaw = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const SAVE_KEY = KEY;
/** Trả về false khi trình duyệt chặn lưu, để giao diện báo cho người chơi. */
export function writeSave(s: Save): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
