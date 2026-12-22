import { bestBlend, type ExamAnswer, type ExamQuestion } from '../src/engine/exam';

/** Câu trả lời đúng của một câu trong phòng thi. */
export function perfect(q: ExamQuestion): ExamAnswer {
  switch (q.kind) {
    case 'single': return { kind: 'single', pick: q.answer };
    case 'multi': return { kind: 'multi', picks: q.answer };
    case 'rank': return { kind: 'rank', picks: q.answer };
    case 'number': return { kind: 'number', value: q.answer };
    case 'judge': { const by = [...q.options].sort((a, b) => b.value - a.value); return { kind: 'judge', most: by[0].id, least: by.at(-1)!.id }; }
    case 'blend': return { kind: 'blend', picks: bestBlend(q).picks };
    case 'write': return { kind: 'write', text: 'Kết luận.', ticks: [] };
  }
}
