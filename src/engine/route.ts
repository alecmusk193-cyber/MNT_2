import { gradeAssumption, picksOf, resolve, scoreMission, scoreStep, usableCards } from './engine';
import type { Answer, Answers, Mission, Option, Step } from './types';

function orders(ids: string[]): string[][] {
  return ids.length < 2 ? [ids] : ids.flatMap((id, i) => orders([...ids.slice(0, i), ...ids.slice(i + 1)]).map((rest) => [id, ...rest]));
}

/** Phương án mạnh gần với người chơi nhất: giữ lựa chọn đã đủ điểm, chỉ thay chỗ còn mất điểm. */
const better = (list: Option[], max: number, mine: string | undefined): Option => {
  const top = [...list].sort((a, b) => b.points - a.points)[0];
  const chosen = list.find((o) => o.id === mine);
  return chosen && chosen.points >= Math.min(max, top.points) ? chosen : top;
};

function strongAnswer(m: Mission, raw: Step, answers: Answers, route: Answers): Answer {
  const step = resolve(raw, route);
  const mine = answers[step.id];
  switch (step.kind) {
    case 'talk': return { kind: 'talk', option: step.choice && better(step.choice.options, step.choice.max, picksOf(mine)[0]).id };
    case 'decide': return { kind: 'decide', option: better(step.options, step.max, picksOf(mine)[0]).id };
    case 'calc': return { kind: 'calc', value: step.answer };
    case 'inspect': {
      const kept = picksOf(mine);
      const got = scoreStep(m, step, { ...route, [step.id]: { kind: 'inspect', opened: kept } });
      if (got && got.points >= step.max) return { kind: 'inspect', opened: kept };
      // Cùng điểm thì ưu tiên nguồn người chơi đã mở.
      const by = [...step.items].sort((a, b) => b.points - a.points || Number(kept.includes(b.id)) - Number(kept.includes(a.id)));
      return { kind: 'inspect', opened: by.slice(0, step.maxOpen).map((i) => i.id) };
    }
    case 'rank': {
      const own = picksOf(mine);
      const far = (o: string[]) => o.reduce((t, id, i) => t + Math.abs(i - own.indexOf(id)), 0);
      const points = (o: string[]) => scoreStep(m, step, { [step.id]: { kind: 'rank', order: o } })!.points;
      const all = orders(step.items.map((i) => i.id)).map((o) => ({ o, p: points(o), d: far(o) }));
      const top = Math.max(...all.map((x) => x.p));
      return { kind: 'rank', order: all.filter((x) => x.p === top).sort((a, b) => a.d - b.d)[0].o };
    }
    case 'classify': {
      const put: Record<string, string> = {};
      for (const it of step.items) {
        // Chọn cột được nhiều điểm nhất với những nguồn đã mở trong cách chơi này.
        const worth = (bin: string) => scoreStep(m, { ...step, items: [it] }, { ...route, [step.id]: { kind: 'classify', put: { [it.id]: bin } } })!.items[0].points;
        put[it.id] = [...step.bins].sort((a, b) => worth(b.id) - worth(a.id))[0].id;
      }
      return { kind: 'classify', put };
    }
    case 'recommend': {
      const a = mine?.kind === 'recommend' ? mine : undefined;
      const conclusion = better(step.conclusions.options, step.conclusions.max, a?.conclusion).id;
      const cards = [...usableCards(m, step, route)].sort((x, y) => y.points - x.points || Number(a?.evidence.includes(y.id)) - Number(a?.evidence.includes(x.id)));
      const assumption = step.assumption && [...step.assumption.options].sort((x, y) => gradeAssumption(y, conclusion).points - gradeAssumption(x, conclusion).points)[0].id;
      return { kind: 'recommend', conclusion, evidence: cards.slice(0, step.evidence.pick).map((c) => c.id), assumption, next: better(step.next.options, step.next.max, a?.next).id };
    }
  }
}

export function strongRoute(m: Mission, answers: Answers): Answers {
  const route: Answers = {};
  for (const s of m.steps) route[s.id] = strongAnswer(m, s, answers, route);
  return route;
}

/** Câu trả lời viết thành lời, để đặt hai cách chơi cạnh nhau. */
export function describe(step: Step, a: Answer | undefined): string[] {
  const name = (list: { id: string; text?: string; title?: string }[], id: string) => { const o = list.find((x) => x.id === id); return o?.text ?? o?.title ?? id; };
  if (!a) return [];
  switch (step.kind) {
    case 'talk': return step.choice ? [name(step.choice.options, picksOf(a)[0])] : [];
    case 'decide': return [name(step.options, picksOf(a)[0])];
    case 'inspect': return picksOf(a).map((id) => name(step.items, id));
    case 'rank': return picksOf(a).map((id, i) => `${i + 1}. ${name(step.items, id)}`);
    case 'calc': return a.kind === 'calc' ? [`${a.value.toLocaleString('vi-VN')}${step.unit === '%' ? '' : ' '}${step.unit}`] : [];
    case 'classify': return a.kind === 'classify' ? step.items.map((i) => `${i.text} ${step.bins.find((b) => b.id === a.put[i.id])?.label ?? ''}.`) : [];
    case 'recommend':
      return a.kind !== 'recommend' ? [] : [
        name(step.conclusions.options, a.conclusion), ...a.evidence.map((id) => `Bằng chứng: ${name(step.evidence.cards, id)}`),
        ...(a.assumption && step.assumption ? [`Giả định: ${name(step.assumption.options, a.assumption)}`] : []), `Bước tiếp theo: ${name(step.next.options, a.next)}`,
      ];
  }
}

export interface Difference { step: Step; index: number; mine: string[]; theirs: string[]; minePoints: number; theirPoints: number; max: number }

/** Những bước hai cách chơi khác nhau, chỉ giữ phần chữ không trùng. */
export function compareRoutes(m: Mission, answers: Answers): { total: number; differences: Difference[] } {
  const route = strongRoute(m, answers);
  const differences = m.steps.flatMap((step, index): Difference[] => {
    const a = scoreStep(m, step, answers), b = scoreStep(m, step, route);
    if (!a || !b || b.points <= a.points) return [];
    const mine = describe(resolve(step, answers), answers[step.id]), theirs = describe(resolve(step, route), route[step.id]);
    return [{ step, index, mine: mine.filter((x) => !theirs.includes(x)), theirs: theirs.filter((x) => !mine.includes(x)), minePoints: a.points, theirPoints: b.points, max: b.max }];
  });
  return { total: scoreMission(m, route).total, differences };
}
