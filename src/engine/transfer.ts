// Mang tiến trình sang máy khác: đóng gói bản lưu thành chữ, đọc lại, và gộp vào bản lưu đang có.

import type { Exam, Sitting } from './exam';
import { emptySave, HISTORY_MAX, parseSave, settle, type Run, type Save } from './save';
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
export const packFile = (save: Save, at: number) => JSON.stringify({ app: APP, format: 1, at, save });

/** Mã để chép: cùng nội dung nhưng nén lại cho ngắn. */
export async function packCode(save: Save, at: number): Promise<string> {
  const bytes = new TextEncoder().encode(packFile(save, at));
  if (typeof CompressionStream === 'undefined') return PLAIN + toText(bytes);
  return PACKED + toText(new Uint8Array(await through(bytes, new CompressionStream('gzip')).arrayBuffer()));
}

export type Unpacked = { ok: true; save: Save; at: number; /** Số mục mà bản game này không đọc được. */ skipped: number } | { ok: false; why: string; /** Đọc được nhưng chưa có tiến trình nào. */ blank?: boolean };
const no = (why: string, blank?: boolean): Unpacked => ({ ok: false, why, blank });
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
  if (isBlank(save)) return skipped ? no('Tệp này bị hỏng nên không đọc được tiến trình nào.') : no('Tệp này chưa có tiến trình nào.', true);
  return { ok: true, save, at: typeof d.at === 'number' && Number.isFinite(d.at) ? d.at : 0, skipped };
}

const runGoing = (r?: Run) => !!r && !r.done && (r.index > 0 || Object.keys(r.answers).length > 0);
const sitGoing = (s?: Sitting) => !!s && s.phase !== 'done' && (s.section > 0 || s.phase !== 'intro');
const isBlank = (s: Save) => !s.history.length && !s.examHistory.length && !Object.keys(s.drills).length && !Object.keys(s.best).length
  && !Object.values(s.runs).some((r) => r.done || runGoing(r)) && !Object.values(s.sittings).some((x) => x.phase === 'done' || sitGoing(x)) && !s.practice;

export interface Merged {
  save: Save;
  /** Số thứ được thêm, để cho người chơi xem trước. */
  added: { attempts: number; exams: number; best: number; going: number; drills: number; reviews: number; settings: boolean };
  /** Bài đang làm dở ở cả hai máy. */
  clashes: number;
  nothing: boolean;
}

const union = <T extends { at: number }>(a: T[], b: T[], key: (x: T) => string) => {
  const seen = new Set(a.map(key)), fresh = b.filter((x) => !seen.has(key(x)) && seen.add(key(x)));
  return { list: fresh.length ? [...a, ...fresh].sort((x, y) => x.at - y.at).slice(-HISTORY_MAX) : a, fresh: fresh.length };
};

/** Gộp "from" vào "mine" và trả về bản mới; hai bản gốc giữ nguyên. Gộp lại lần nữa thì không thêm gì. */
export function mergeSaves(mine: Save, from: Save): Merged {
  const save = structuredClone(mine), other = structuredClone(from);
  const attempts = union(save.history, other.history, (x) => `${x.mission}|${x.at}|${x.total}|${x.seconds}`), exams = union(save.examHistory, other.examHistory, (x) => `${x.exam}|${x.at}`);
  const added = { attempts: attempts.fresh, exams: exams.fresh, best: 0, going: 0, drills: 0, reviews: 0, settings: false };
  let clashes = 0;
  for (const [id, v] of Object.entries(other.best)) if (v > (save.best[id] ?? -1)) { save.best[id] = v; added.best++; }

  // Cùng một lượt làm thì bản sửa sau thắng. Khác lượt thì bài đang dở của máy này không bị bài đã xong thay,
  // còn lại vẫn là bản sửa sau thắng. Bản lưu cũ chưa có giờ sửa thì xem bên nào làm được nhiều hơn.
  const take = (key: string, going: [boolean, boolean], done: [number, number], far: [number, number], same: boolean, change: () => void) => {
    const at = [mine.stamps[key] ?? 0, from.stamps[key] ?? 0], put = () => { change(); if (at[1]) save.stamps[key] = at[1]; else delete save.stamps[key]; };
    if (at[0] && at[1]) {
      // Bài mới mở ra mà chưa trả lời gì thì coi như chưa có, để không che mất bài đang dở ở máy kia.
      if (!going[1] && !done[1]) return;
      if ((going[0] || done[0]) && (at[1] <= at[0] || (!same && going[0] && !going[1]))) return;
      if (going[0] && going[1]) clashes++;
      put();
      if (going[1]) added.going++; else added.reviews++;
      return;
    }
    if (going[0] && going[1]) { if (far[0] !== far[1]) clashes++; if (far[1] > far[0]) { put(); added.going++; } } else if (going[1]) { put(); added.going++; } else if (!going[0] && done[1] > done[0]) { put(); added.reviews++; }
  };
  const size = (x?: { answers: object }) => (x ? Object.keys(x.answers).length : 0);
  const last = (list: { at: number }[]) => (list.length ? Math.max(...list.map((x) => x.at)) + 2 : 1);
  for (const [id, r] of Object.entries(other.runs)) {
    const own = save.runs[id], when = (s: Save, x?: Run) => (x?.done ? last(s.history.filter((h) => h.mission === id)) : 0);
    take(`run:${id}`, [runGoing(own), runGoing(r)], [when(mine, own), when(from, r)], [size(own), size(r)], own?.seed === r.seed, () => { save.runs[id] = r; });
  }
  for (const [id, s] of Object.entries(other.sittings)) {
    const own = save.sittings[id], when = (x: Save, y?: Sitting) => (y?.phase === 'done' ? last(x.examHistory.filter((h) => h.exam === id)) : 0);
    take(`sit:${id}`, [sitGoing(own), sitGoing(s)], [when(mine, own), when(from, s)], [size(own), size(s)], own?.seed === s.seed, () => { save.sittings[id] = s; });
  }
  // Số lần luyện nhanh không ghi từng lượt, nên giữ bên luyện nhiều hơn thay vì cộng trùng.
  for (const [id, d] of Object.entries(other.drills)) if (d.seen > (save.drills[id]?.seen ?? 0)) { save.drills[id] = d; added.drills++; }
  if (!save.practice && other.practice) { save.practice = other.practice; added.going++; }
  save.history = attempts.list;
  save.examHistory = exams.list;
  // Máy chưa có gì thì lấy luôn cài đặt; máy đang dùng thì giữ cài đặt của nó.
  if (isBlank(mine) && JSON.stringify({ ...other.settings, tips: [] }) !== JSON.stringify({ ...mine.settings, tips: [] })) { save.settings = other.settings; added.settings = true; }
  save.settings.tips = [...new Set([...save.settings.tips, ...other.settings.tips])];
  return { save, added, clashes, nothing: !Object.values(added).some(Boolean) };
}

/** Đặt nội dung mới vào đúng đối tượng mà giao diện đang giữ. */
export const replaceSave = (target: Save, next: Save) => { Object.assign(target, emptySave(), { practice: undefined, active: undefined, practising: undefined, sitting: undefined }, next); settle(target); };
