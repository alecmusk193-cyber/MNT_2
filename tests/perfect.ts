import { bestBlend, selfRated, type ExamAnswer, type ExamQuestion, type PartQ } from '../src/engine/exam';
import { siteSteps } from '../src/engine/site';

/** Câu trả lời đúng của một câu trong phòng thi. */
export function perfect(q: ExamQuestion | PartQ): ExamAnswer {
  switch (q.kind) {
    case 'single': return { kind: 'single', pick: q.answer };
    case 'multi': return { kind: 'multi', picks: q.answer };
    case 'rank': return { kind: 'rank', picks: q.answer };
    case 'number': return { kind: 'number', value: q.answer };
    case 'judge': { const by = [...q.options].sort((a, b) => b.value - a.value); return { kind: 'judge', most: by[0].id, least: by.at(-1)!.id }; }
    case 'blend': return { kind: 'blend', picks: bestBlend(q).picks };
    case 'write': case 'short': return { kind: q.kind, text: 'Kết luận.', ticks: [] };
    case 'parts': return { kind: 'parts', parts: Object.fromEntries(q.parts.map((p) => [p.id, perfect(p)])) };
    case 'fill': return { kind: 'fill', blanks: Object.fromEntries(Object.entries(q.blanks).map(([id, b]) => [id, b.answer])) };
    case 'chart': return { kind: 'chart', plot: q.answer, values: q.points.map((p) => p.answer) };
    case 'site': return { kind: 'site', step: siteSteps(q) - 1, focus: q.profile.best, ranges: Object.fromEntries(q.profile.best.filter((f) => q.attrs.includes(f)).map((f) => [f, q.goals.filter((g) => g.stat === f).flatMap((g) => [g.lo, g.hi]) as [number, number]])), sort: q.sort.answer, pool: q.bestPath.rounds, picks: q.bestPath.picks };
  }
}

/** Điểm cao nhất đạt được: có địa điểm mà không cách nào đủ cả năm điều kiện. */
export const topScore = (list: ExamQuestion[]) => list.reduce((n, q) => n + (q.kind === 'site' ? q.bestScore / 100 : Number(!selfRated(q))), 0);
