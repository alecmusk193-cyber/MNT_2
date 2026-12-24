import type { DrillStat, Tally } from './save';
import type { SkillId } from './profile';

interface Base { id: string; level: number; skill: SkillId; topic: string; text: string; explain: string; context?: string[] }
export interface MathQ extends Base { unit: string; answer: number; accept: [number, number]; allowNegative?: boolean; table?: string[][]; wrong: { value: number; tolerance?: number; reason: string }[] }
export interface FactQ extends Base { answer: string }
export interface PriorityQ extends Base { options: { id: string; text: string; points: number; reason: string }[] }
export type Question = MathQ | FactQ | PriorityQ;
export interface DrillSet { id: string; title: string; about: string; questions: Question[] }
export interface DrillBank { bins: { id: string; label: string }[]; sets: DrillSet[] }

export const ROUND = 5;
export const isMath = (q: Question): q is MathQ => 'accept' in q;
export const isPriority = (q: Question): q is PriorityQ => 'options' in q;

export interface Verdict { level: 'right' | 'near' | 'wrong'; reason: string }

export function gradeQuestion(q: Question, given: string | number): Verdict {
  if (isMath(q)) {
    const v = Number(given), e = 1e-9;
    if (v >= q.accept[0] - e && v <= q.accept[1] + e) return { level: 'right', reason: q.explain };
    const known = q.wrong.find((w) => Math.abs(w.value - v) <= (w.tolerance ?? 0) + e);
    return { level: 'wrong', reason: known?.reason ?? q.explain };
  }
  if (isPriority(q)) {
    const o = q.options.find((x) => x.id === given)!;
    return { level: o.points >= 2 ? 'right' : o.points > 0 ? 'near' : 'wrong', reason: o.reason };
  }
  return { level: q.answer === given ? 'right' : 'wrong', reason: q.explain };
}

const HARD = 3;

/** Câu sai lần trước được ưu tiên hỏi lại, phần còn lại ngẫu nhiên. Mỗi vòng nhiều nhất một câu khó, dễ hỏi trước. */
export function drawRound(sets: DrillSet[], stats: Record<string, DrillStat>, random: () => number = Math.random): Question[] {
  const pool = sets.flatMap((s) => s.questions.map((q) => ({ q, again: stats[s.id]?.missed.includes(q.id) ?? false, key: random() })));
  const line = pool.sort((a, b) => Number(b.again) - Number(a.again) || a.key - b.key).map((x) => x.q);
  const hard = line.find((q) => q.level >= HARD);
  return line.filter((q) => q.level < HARD || q === hard).slice(0, ROUND).sort((a, b) => a.level - b.level);
}

const totalOf = (by: Record<string, Tally>, missed: string[]): DrillStat => {
  // Khoá xếp theo một thứ tự, để hai máy có cùng nội dung thì ra cùng một bản.
  const list = Object.entries(by).sort(([a], [b]) => (a < b ? -1 : 1));
  return { right: list.reduce((n, [, t]) => n + t.right, 0), seen: list.reduce((n, [, t]) => n + t.seen, 0), missed, by: Object.fromEntries(list) };
};
const partsOf = (s: DrillStat): Record<string, Tally> => s.by ?? { '': { right: s.right, seen: s.seen } };

/** Ghi một câu vào phần của máy đang dùng. */
export function record(stats: Record<string, DrillStat>, set: string, id: string, right: boolean, device: string): DrillStat {
  const s = stats[set], by = s ? partsOf(s) : {}, own = by[device] ?? { right: 0, seen: 0 }, missed = (s?.missed ?? []).filter((x) => x !== id);
  return totalOf({ ...by, [device]: { right: own.right + (right ? 1 : 0), seen: own.seen + 1 } }, right ? missed : [...missed, id]);
}

/** Gộp số luyện nhanh của hai máy. Trả về đúng "a" khi "b" không có gì mới. */
export function mergeDrill(a: DrillStat | undefined, b: DrillStat): DrillStat {
  if (!a) return b;
  if (!a.by || !b.by) {
    // Bản cũ chỉ có tổng, không biết trùng bao nhiêu, nên giữ tổng lớn hơn thay vì cộng.
    if (!a.by && !b.by) return b.seen > a.seen ? b : a;
    const [plain, split] = a.by ? [b, a] : [a, b];
    if (plain.seen <= split.seen) return split;
    const old = split.by![''] ?? { right: 0, seen: 0 }, seen = old.seen + plain.seen - split.seen;
    return totalOf({ ...split.by, '': { seen, right: Math.min(seen, Math.max(0, old.right + plain.right - split.right)) } }, plain.missed);
  }
  const by = { ...a.by };
  let more = false;
  for (const [k, t] of Object.entries(b.by)) if (t.seen > (by[k]?.seen ?? 0)) { by[k] = t; more = true; }
  if (!more) return a;
  // Bên kia có đủ mọi thứ của bên này thì danh sách câu sai của nó mới hơn; hai bên cùng làm thêm thì hỏi lại cả hai.
  const newer = Object.entries(a.by).every(([k, t]) => (b.by![k]?.seen ?? 0) >= t.seen);
  return totalOf(by, newer ? b.missed : [...new Set([...a.missed, ...b.missed])].sort());
}
