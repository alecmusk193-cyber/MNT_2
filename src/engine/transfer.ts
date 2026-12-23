// Mang tiến trình sang máy khác: đóng gói bản lưu thành chữ, đọc lại, và gộp vào bản lưu đang có.

import { mergeDrill } from './drill';
import type { Exam, ExamAttempt, Sitting } from './exam';
import { doneKey, emptySave, HISTORY_MAX, isDone, isGoing, itemsOf, joinSeeds, parseSave, settle, shelfKey, type Run, type Save } from './save';
import type { Mission } from './types';

const APP = 'mnt2-tien-trinh';
const PACKED = 'MNT2Z.', PLAIN = 'MNT2.';
const MAX_CHARS = 8_000_000;

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

const toText = (bytes: Uint8Array) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const toBytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const through = (bytes: Uint8Array, by: CompressionStream | DecompressionStream) => new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(by as unknown as ReadableWritablePair<Uint8Array, Uint8Array>));

/** Nội dung của tệp: JSON đọc được bằng mắt. */
export const packFile = (save: Save, at: number, build = 0) => JSON.stringify({ app: APP, format: 1, at, build, save });

/** Mã để chép: cùng nội dung nhưng nén lại cho ngắn. */
export async function packCode(save: Save, at: number, build = 0): Promise<string> {
  const bytes = new TextEncoder().encode(packFile(save, at, build));
  if (typeof CompressionStream === 'undefined') return PLAIN + toText(bytes);
  return PACKED + toText(new Uint8Array(await through(bytes, new CompressionStream('gzip')).arrayBuffer()));
}

export type Unpacked = { ok: true; save: Save; at: number; /** Số mục mà bản game này không đọc được. */ skipped: number; /** Bản game đã đóng gói, để biết gói này mới hơn hay cũ hơn. */ build: number } | { ok: false; why: string; /** Đúng định dạng nhưng không có tiến trình nào dùng được. */ blank?: boolean; skipped?: number; build?: number };
const no = (why: string): Unpacked => ({ ok: false, why });
const sizeOf = (x: unknown) => (Array.isArray(x) ? x.length : isObj(x) ? Object.keys(x).length : 0);

/** Đọc tệp hoặc mã. Không đụng tới bản lưu đang có. */
export async function unpack(text: string, missions: Mission[], exams: Exam[]): Promise<Unpacked> {
  let t = text.trim();
  if (!t) return no('Chưa có gì để đọc. Hãy chọn tệp hoặc dán mã.');
  if (t.length > MAX_CHARS) return no('Tệp này quá lớn, không phải tệp tiến trình của game.');
  if (t.startsWith(PACKED) || t.startsWith(PLAIN)) {
    const zip = t.startsWith(PACKED);
    if (zip && typeof DecompressionStream === 'undefined') return no('Trình duyệt này không đọc được mã nén. Hãy dùng tệp thay cho mã.');
    try {
      // Ứng dụng nhắn tin hay chèn dấu xuống dòng vào mã dài.
      const bytes = toBytes(t.slice((zip ? PACKED : PLAIN).length).replace(/\s+/g, ''));
      t = zip ? await through(bytes, new DecompressionStream('gzip')).text() : new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch { return no('Mã bị thiếu hoặc bị sửa. Hãy chép lại toàn bộ mã.'); }
  }
  let d: unknown;
  try { d = JSON.parse(t); } catch { return no('Đây không phải tệp hoặc mã tiến trình của game, hoặc nó đã bị hỏng.'); }
  if (!isObj(d) || d.app !== APP || !isObj(d.save)) return no('Đây không phải tệp tiến trình của game này.');
  if (d.format !== 1 || d.save.version !== 2) return no('Tệp này đến từ bản game khác. Hãy tải lại trang ở cả hai máy rồi xuất lại.');
  const save = parseSave(JSON.stringify(d.save), missions, exams), raw = d.save;
  const skipped = (['runs', 'history', 'drills', 'sittings', 'examHistory'] as const).reduce((n, k) => n + Math.max(0, sizeOf(raw[k]) - sizeOf(save[k])), 0);
  const build = typeof d.build === 'number' ? d.build : 0;
  // Bản chỉ còn dấu vết của việc bỏ hay xoá bài vẫn phải tới được máy khác.
  if (isBlank(save) && !Object.keys(save.dropped).length && !save.wiped) return { ok: false, why: skipped ? 'Tệp này bị hỏng nên không đọc được tiến trình nào.' : 'Tệp này chưa có tiến trình nào.', blank: true, skipped, build };
  return { ok: true, save, at: typeof d.at === 'number' && Number.isFinite(d.at) ? d.at : 0, skipped, build };
}

/** Chưa có bài làm nào đáng giữ. */
export const isBlank = (s: Save) => !s.history.length && !s.examHistory.length && !Object.keys(s.drills).length && !Object.keys(s.best).length
  && !Object.values(s.runs).some((r) => r.done || isGoing(r)) && !Object.values(s.sittings).some((x) => x.phase === 'done' || isGoing(x)) && !s.practice;

export interface Merged {
  save: Save;
  /** Số thứ được thêm, để cho người chơi xem trước. */
  added: { attempts: number; exams: number; best: number; going: number; drills: number; reviews: number; settings: boolean };
  /** Bài có hai lượt dở khác nhau; lượt thua nằm trong save.shelf. */
  clashes: number;
  /** Không có gì đáng kể với người chơi. */
  nothing: boolean;
  /** Bản mới có khác bản cũ không, kể cả phần không hiện ra. */
  changed: boolean;
}

/** Gộp hai lịch sử. Một lượt xong ở cả hai máy chỉ giữ một lần: lần làm được nhiều câu hơn, bằng nhau thì lần sau. */
const union = <T extends { at: number; seed?: number }>(a: T[], b: T[], name: (x: T) => string, key: (x: T) => string, size: (x: T) => number) => {
  const seen = new Set(a.map(key)), kept = new Map<string, T>();
  const turn = (x: T) => (x.seed === undefined ? key(x) : `${name(x)}#${x.seed}`), had = new Set(a.map(turn));
  for (const x of [...a, ...b.filter((y) => !seen.has(key(y)) && seen.add(key(y)))]) {
    const old = kept.get(turn(x));
    if (!old || compare([size(old), size(x)], [old.at, x.at]) > 0) kept.set(turn(x), x);
  }
  const list = [...kept.values()], same = list.length === a.length && list.every((x, i) => x === a[i]);
  return { list: same ? a : list.sort((x, y) => x.at - y.at).slice(-HISTORY_MAX), fresh: [...kept.keys()].filter((k) => !had.has(k)).length };
};

const answered = (x?: ExamAttempt) => (x ? x.n ?? Object.values(x.types).reduce((n, t) => n + t.max, 0) : Infinity);

/** Bỏ mọi thứ có trước lúc xoá hết bài làm. */
export function afterWipe(s: Save, at: number): Save {
  const keep = <T>(kind: string, list: Record<string, T>) => Object.fromEntries(Object.entries(list).filter(([id]) => (s.stamps[kind + id] ?? 0) > at));
  const out: Save = { ...structuredClone(s), history: s.history.filter((x) => x.at > at), examHistory: s.examHistory.filter((x) => x.at > at), runs: keep('run:', s.runs), sittings: keep('sit:', s.sittings), best: {}, drills: {}, shelf: {}, practice: undefined };
  for (const x of out.history) out.best[x.mission] = Math.max(x.total, out.best[x.mission] ?? 0);
  if (out.practising) out.active = out.practising = undefined;
  if (out.active && !out.runs[out.active]) out.active = undefined;
  if (out.sitting && !out.sittings[out.sitting]) out.sitting = undefined;
  return out;
}

type Item = Run | Sitting;
const size = (x: Item) => Object.keys(x.answers).length;
const place = (x: Item) => ('phase' in x ? x.section : x.index);
/** So lần lượt từng cặp; dương nghĩa là bên thứ hai hơn. */
const compare = (...pairs: [number, number][]) => { for (const [a, b] of pairs) if (a !== b) return b - a; return 0; };
/** Hai bản của cùng một lượt thi, kèm giờ sửa. "better" dương nghĩa là lấy bản "b"; bản được lấy đã có thêm câu trả lời của bản kia. */
function joinSame(a: Sitting, b: Sitting, at: [number, number]): { better: number; at: number } {
  const known = !!(at[0] && at[1]), far: [number, number][] = [[+isDone(a), +isDone(b)], [place(a), place(b)], [size(a), size(b)]];
  /** Bản "x" có câu trả lời hay sổ ghi mà bản đã xong "done" thiếu. Câu chỉ khác nội dung thì tính khi "x" sửa sau. */
  const more = (x: Sitting, done: Sitting, later: boolean) => Object.keys(x.answers).some((id) => !(id in done.answers) && !done.gone?.includes(id))
    || (later && (Object.entries(x.answers).some(([id, v]) => JSON.stringify(v) !== JSON.stringify(done.answers[id])) || JSON.stringify(x.study ?? {}) !== JSON.stringify(done.study ?? {})));
  const inA = isDone(a) && !more(b, a, !known || at[1] > at[0]), inB = isDone(b) && !more(a, b, !known || at[0] > at[1]);
  let better: number;
  // Bài đã xong thì vẫn xong, trừ khi bản còn dở có thứ mà bản đã xong thiếu: không để mất câu trả lời.
  if (isDone(a) !== isDone(b)) better = isDone(a) ? (inA ? -1 : 1) : inB ? 1 : -1;
  // Hai bên đều xong thì bên gồm đủ câu của bên kia thắng.
  else if (inA !== inB) better = inB ? 1 : -1;
  // Đề thi hết giờ thì tự sang phần, nên bên người chơi sửa sau cùng thắng.
  else better = known ? compare(at, ...far) : compare(...far, at);
  const win = better > 0 ? b : a;
  if (!isDone(win)) {
    const [fresh, old] = (known && at[0] !== at[1] ? at[1] > at[0] : better > 0) ? [b, a] : [a, b];
    // Trừ những câu mà người chơi đã xoá, bỏ qua hoặc để hết giờ khi chưa gửi.
    const all = { ...Object.fromEntries(Object.entries(old.answers).filter(([id]) => !fresh.gone?.includes(id))), ...fresh.answers }, gone = [...new Set([...(a.gone ?? []), ...(b.gone ?? [])])].filter((id) => !(id in all)).sort();
    if (sorted(all) !== sorted(win.answers)) win.answers = all;
    if (gone.length) win.gone = gone; else delete win.gone;
  }
  return { better, at: Math.max(...at) };
}
const sorted = (x: object) => JSON.stringify(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1)));
const last = (list: { at: number }[]) => (list.length ? Math.max(...list.map((x) => x.at)) : 0);

/** Gộp "from" vào "mine" và trả về bản mới; hai bản gốc giữ nguyên. Gộp lại lần nữa thì không thêm gì. "held" là bài đang mở, không bị đổi sang lượt khác. */
export function mergeSaves(mine: Save, from: Save, held?: string): Merged {
  const wiped = Math.max(mine.wiped, from.wiped);
  if (mine.wiped < wiped) return { ...mergeSaves({ ...afterWipe(mine, wiped), wiped }, from, held), changed: true, nothing: false };
  const save = structuredClone(mine), other = from.wiped < wiped ? afterWipe(from, wiped) : structuredClone(from);
  const attempts = union(save.history, other.history, (x) => x.mission, (x) => `${x.mission}|${x.at}|${x.total}|${x.seconds}`, () => 0), exams = union(save.examHistory, other.examHistory, (x) => x.exam, (x) => `${x.exam}|${x.at}`, answered);
  const added = { attempts: attempts.fresh, exams: exams.fresh, best: 0, going: 0, drills: 0, reviews: 0, settings: false };
  let clashes = 0;
  for (const [id, v] of Object.entries(other.best)) if (v > (save.best[id] ?? -1)) { save.best[id] = v; added.best++; }

  for (const [key, seeds] of Object.entries(other.dropped)) save.dropped[key] = joinSeeds(save.dropped[key], seeds);
  /** Bản dở cũ của một lượt đã bỏ, hoặc đã xong ở nơi khác mà bản này không có thêm câu nào. */
  const out = (key: string, x: Item) => !isDone(x) && (!!save.dropped[key]?.includes(x.seed) || (!!save.dropped[doneKey(key)]?.includes(x.seed) && !('phase' in x && size(x) > answered(exams.list.find((h) => h.exam === key.slice(4) && h.seed === x.seed)))));
  /** Lúc xong của một bài, lấy theo lịch sử khi bản lưu cũ chưa có giờ sửa. */
  const time = (s: Save, key: string) => s.stamps[key] ?? last(key.startsWith('run:') ? s.history.filter((x) => x.mission === key.slice(4)) : s.examHistory.filter((x) => x.exam === key.slice(4)));
  const shelve = (key: string, x: Item) => { const k = shelfKey(key, x), old = save.shelf[k]; if (!old || ('phase' in old && 'phase' in x ? joinSame(old, x, [0, 0]).better > 0 : size(x) > size(old))) save.shelf[k] = x; };
  const own = itemsOf(save);
  for (const [key, b] of Object.entries(itemsOf(other))) {
    const a = own[key], blank = (x: Item) => !isGoing(x) && !isDone(x);
    let better: number, newest = 0;
    if (!a) better = 1;
    else if (a.seed === b.seed) {
      const at: [number, number] = [mine.stamps[key] ?? 0, from.stamps[key] ?? 0];
      // Nhiệm vụ không tự chạy tiếp, nên bên đi xa hơn thắng.
      if ('phase' in a && 'phase' in b) { const one = joinSame(a, b, at); better = one.better; if (at[0] && at[1]) newest = one.at; }
      else better = compare([+isDone(a), +isDone(b)], [place(a), place(b)], [size(a), size(b)], at);
    }
    else if (out(key, a) !== out(key, b)) better = out(key, a) ? 1 : -1;
    // Bài mới mở ra mà chưa trả lời gì thì coi như chưa có.
    else if (blank(b)) better = -1;
    else if (blank(a)) better = 1;
    else if (isGoing(a) && isGoing(b)) {
      better = key === held ? -1 : compare([size(a), size(b)], [mine.stamps[key] ?? 0, from.stamps[key] ?? 0], [a.seed, b.seed]);
      // Hai lượt dở khác nhau: giữ cả hai để người chơi chọn.
      if (!out(key, a)) shelve(key, better > 0 ? a : b);
    } else better = compare([+isGoing(a), +isGoing(b)], [time(mine, key), time(from, key)], [a.seed, b.seed]);
    // Hai bản của một lượt gộp lại thì mang giờ mới nhất của hai bên, để ba máy gộp theo thứ tự nào cũng ra một kết quả.
    if (newest) save.stamps[key] = newest;
    if (better <= 0) continue;
    if (key.startsWith('run:')) save.runs[key.slice(4)] = b as Run; else save.sittings[key.slice(4)] = b as Sitting;
    if (newest) save.stamps[key] = newest; else if (from.stamps[key]) save.stamps[key] = from.stamps[key]; else delete save.stamps[key];
    if (isGoing(b)) added.going++; else if (isDone(b)) added.reviews++;
  }
  for (const [k, x] of Object.entries(other.shelf)) shelve(k.split('#')[0], x);
  const now = itemsOf(save);
  for (const [k, x] of Object.entries(save.shelf)) {
    const key = k.split('#')[0], open = now[key];
    // Lượt đang mở cũng nằm trong ngăn của máy kia: lấy thêm câu trả lời rồi bỏ khỏi ngăn.
    if (open?.seed === x.seed && 'phase' in open && 'phase' in x && !out(key, x) && joinSame(open, x, [2, 1]).better > 0) save.sittings[key.slice(4)] = x;
    if (out(key, x) || open?.seed === x.seed) delete save.shelf[k]; else if (!mine.shelf[k]) clashes++;
  }
  save.shelf = Object.fromEntries(Object.entries(save.shelf).sort(([a], [b]) => (a < b ? -1 : 1)));

  for (const [id, d] of Object.entries(other.drills)) {
    const old = save.drills[id], all = mergeDrill(old, d);
    if (JSON.stringify(all) === JSON.stringify(old)) continue;
    save.drills[id] = all;
    if (all.seen > (old?.seen ?? 0)) added.drills++;
  }
  if (!save.practice && other.practice) { save.practice = other.practice; added.going++; }
  save.history = attempts.list;
  save.examHistory = exams.list;
  // Máy chưa có gì thì lấy luôn cài đặt; máy đang dùng thì giữ cài đặt của nó.
  if (isBlank(mine) && JSON.stringify({ ...other.settings, tips: [] }) !== JSON.stringify({ ...mine.settings, tips: [] })) { save.settings = other.settings; added.settings = true; }
  save.settings.tips = [...new Set([...save.settings.tips, ...other.settings.tips])];
  const nothing = !Object.values(added).some(Boolean) && !clashes;
  return { save, added, clashes, nothing, changed: !nothing || progress(save) !== progress(mine) };
}

/** Phần tiến trình của bản lưu, để so hai bản. Không có cài đặt và chỗ đang mở. */
export const progress = (s: Save) => JSON.stringify([s.runs, s.best, s.history, s.drills, s.sittings, s.examHistory, s.shelf, s.dropped, s.wiped]);

/** Đặt nội dung mới vào đúng đối tượng mà giao diện đang giữ. */
export const replaceSave = (target: Save, next: Save) => { Object.assign(target, emptySave(), { practice: undefined, active: undefined, practising: undefined, sitting: undefined }, next); settle(target); };
