import type { SiteId } from '../world/layout';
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
export interface Save {
  version: 1;
  runs: Partial<Record<SiteId, Run>>;
  best: Partial<Record<SiteId, number>>;
  view?: '3d' | '2d';
  /** Nhiệm vụ đang mở, để tải lại trang là về đúng chỗ. */
  active?: SiteId;
}

const KEY = 'mnt2.save.v1';
export const emptySave = (): Save => ({ version: 1, runs: {}, best: {} });
export const newRun = (seed = Math.floor(Math.random() * 2 ** 31)): Run => ({ seed, index: 0, answers: {}, committed: false, done: false, seconds: 0 });

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isList = (x: unknown): x is string[] => Array.isArray(x) && x.every((v) => typeof v === 'string');

function validAnswer(m: Mission, id: string, a: unknown): boolean {
  if (!isObj(a) || m.steps.find((s) => s.id === id)?.kind !== a.kind) return false;
  switch (a.kind) {
    case 'talk': return a.option === undefined || typeof a.option === 'string';
    case 'decide': return typeof a.option === 'string';
    case 'inspect': return isList(a.opened);
    case 'rank': return isList(a.order);
    case 'calc': return typeof a.value === 'number';
    case 'classify': return isObj(a.put);
    case 'recommend': return typeof a.conclusion === 'string' && typeof a.next === 'string' && isList(a.evidence);
    default: return false;
  }
}

/** Đọc bản lưu; lượt chơi hỏng hoặc không khớp nhiệm vụ thì bỏ riêng lượt đó. */
export function parseSave(raw: string | null, missions: Mission[]): Save {
  const save = emptySave();
  if (!raw) return save;
  let d: unknown;
  try { d = JSON.parse(raw); } catch { return save; }
  if (!isObj(d) || d.version !== 1) return save;
  if (d.view === '2d' || d.view === '3d') save.view = d.view;
  for (const m of missions) {
    const best = isObj(d.best) ? d.best[m.site] : undefined;
    if (typeof best === 'number') save.best[m.site] = best;
    const r = isObj(d.runs) ? d.runs[m.site] : undefined;
    if (!isObj(r) || !isObj(r.answers) || typeof r.index !== 'number' || !m.steps[r.index]) continue;
    if (!Object.entries(r.answers).every(([id, a]) => validAnswer(m, id, a))) continue;
    save.runs[m.site] = {
      seed: Number(r.seed) || 1, index: r.index, answers: r.answers as Answers,
      committed: r.committed === true, done: r.done === true, seconds: Number(r.seconds) || 0,
    };
  }
  const active = missions.find((m) => m.site === d.active)?.site;
  if (active && save.runs[active]) save.active = active;
  return save;
}

export function loadSave(missions: Mission[]): Save {
  try { return parseSave(localStorage.getItem(KEY), missions); } catch { return emptySave(); }
}

/** Trả về false khi trình duyệt chặn lưu, để giao diện báo cho người chơi. */
export function writeSave(s: Save): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
