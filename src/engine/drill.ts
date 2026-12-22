import type { DrillStat } from './save';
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

export function record(stats: Record<string, DrillStat>, set: string, id: string, right: boolean): DrillStat {
  const s = stats[set] ?? { right: 0, seen: 0, missed: [] };
  const missed = s.missed.filter((x) => x !== id);
  return { right: s.right + (right ? 1 : 0), seen: s.seen + 1, missed: right ? missed : [...missed, id] };
}
