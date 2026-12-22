// Chọn mẫu cho một địa điểm: bốn bước, chỉ bước cuối được chấm điểm.

import { bestBlend, blendGoals, type BlendItem, type BlendQ, type Goal, type SiteAnswer, type SiteQ } from './exam';

/** Các bước của một địa điểm. Bốn lượt lấy mẫu là bốn màn riêng, vì lượt sau chỉ hiện khi đã chốt lượt trước. */
export const siteSteps = (q: SiteQ) => 3 + q.pool.rounds.length;
/** Bước 1 đến 4 như người chơi thấy. */
export const siteStage = (q: SiteQ, step: number) => (step < 2 ? step + 1 : step < 2 + q.pool.rounds.length ? 3 : 4);
export const newSite = (): SiteAnswer => ({ kind: 'site', step: 0, focus: [], ranges: {}, sort: {}, pool: [], picks: [] });

export function siteReady(q: SiteQ, a: SiteAnswer): boolean {
  if (a.step === 0) return a.focus.length === q.profile.pick && a.focus.every((f) => !q.attrs.includes(f) || (!!a.ranges[f] && a.ranges[f][0] <= a.ranges[f][1]));
  if (a.step === 1) return q.sort.items.every((i) => a.sort[i.id]);
  return a.step < siteSteps(q) - 1 ? !!a.pool[a.step - 2] : a.picks.length === SITE_PICK;
}

/** Nhận xét bước một: đặc điểm nào không nằm trong điều kiện của địa điểm, và khoảng nào đặt lệch. */
export const focusIssues = (q: SiteQ, a: SiteAnswer) => ({
  off: a.focus.filter((f) => !q.profile.accept.includes(f)),
  ranges: q.goals.filter((g) => a.focus.includes(g.stat) && (a.ranges[g.stat]?.[0] !== g.lo || a.ranges[g.stat]?.[1] !== g.hi)),
});

export const SITE_PICK = 3;
/** Kho mẫu của người chơi: phần được cho sẵn và mẫu đã lấy ở từng lượt. */
export const sitePool = (q: SiteQ, taken: string[]): BlendItem[] => [...q.pool.given, ...q.pool.rounds.flat().filter((i) => taken.includes(i.id))];
const asBlend = (q: SiteQ, items: BlendItem[]): BlendQ => ({ ...q, kind: 'blend', pick: SITE_PICK, items });
export const siteGoals = (q: SiteQ, items: BlendItem[], picks: string[]): Goal[] => blendGoals(asBlend(q, items), picks);
export const siteScore = (q: SiteQ, items: BlendItem[], picks: string[]) => { const g = siteGoals(q, items, picks); return picks.length === SITE_PICK ? g.filter((x) => x.met).length / g.length : 0; };
/** Ba mẫu tốt nhất lấy được từ một kho. */
export function bestFrom(q: SiteQ, items: BlendItem[]): { picks: string[]; score: number } {
  const { picks } = bestBlend(asBlend(q, items));
  return { picks, score: siteScore(q, items, picks) };
}
/** Cách lấy mẫu dẫn tới điểm cao nhất. */
export function bestPool(q: SiteQ): { pool: string[]; picks: string[]; score: number } {
  let best = { pool: [] as string[], picks: [] as string[], score: -1 };
  const walk = (round: number, pool: string[]) => {
    if (best.score === 1) return;
    if (round === q.pool.rounds.length) { const b = bestFrom(q, sitePool(q, pool)); if (b.score > best.score) best = { pool, ...b }; return; }
    for (const i of q.pool.rounds[round]) walk(round + 1, [...pool, i.id]);
  };
  walk(0, []);
  return best;
}
