import type { Answer, Answers, Assumption, Card, Cond, Line, Mission, Option, Source, Step, StepOf, Variant } from './types';

export function picksOf(a: Answer | undefined): string[] {
  switch (a?.kind) {
    case 'talk': return a.option ? [a.option] : [];
    case 'decide': return [a.option];
    case 'inspect': return a.opened;
    case 'rank': return a.order;
    case 'recommend': return [a.conclusion, a.next, ...a.evidence];
    default: return [];
  }
}

export function holds(c: Cond, answers: Answers): boolean {
  const picks = picksOf(answers[c.step]);
  if (c.notIn && (!answers[c.step] || c.notIn.some((x) => picks.includes(x)))) return false;
  return (!c.in || c.in.some((x) => picks.includes(x))) && (!c.opened || c.opened.every((x) => picks.includes(x)));
}

function vary<T extends { variants?: Variant[]; when?: Cond }>(list: T[], answers: Answers): T[] {
  return list.filter((o) => !o.when || holds(o.when, answers)).map((o) => {
    const v = o.variants?.find((x) => holds(x.if, answers));
    if (!v) return o;
    const { if: _if, ...change } = v;
    return { ...o, ...change };
  });
}

/** Bước sau khi áp dụng mọi biến thể phụ thuộc lựa chọn trước đó. Cả giao diện lẫn phần chấm đều dùng bản này. */
export function resolve<S extends Step>(step: S, answers: Answers): S {
  const s = { ...step } as Step;
  if (s.kind === 'talk' && s.choice) s.choice = { ...s.choice, options: vary(s.choice.options, answers) };
  if (s.kind === 'decide') s.options = vary(s.options, answers);
  if (s.kind === 'recommend') {
    s.conclusions = { ...s.conclusions, options: vary(s.conclusions.options, answers) };
    s.evidence = { ...s.evidence, cards: vary(s.evidence.cards, answers) };
    s.next = { ...s.next, options: vary(s.next.options, answers) };
    if (s.assumption) s.assumption = { ...s.assumption, options: vary(s.assumption.options, answers) };
  }
  return s as S;
}

/** Lời thoại của bước, gồm cả các câu phụ thuộc lựa chọn trước đó. */
export const linesOf = (step: Step, answers: Answers): Line[] =>
  [...(step.lines ?? []), ...(step.conditional ?? []).filter((c) => holds(c.if, answers)).flatMap((c) => c.lines)];

/** Các nguồn đã mở tới lúc này, dùng cho sổ tay và để biết bằng chứng nào dùng được. */
export function openedSources(m: Mission, answers: Answers): Source[] {
  return m.steps.flatMap((s) => (s.kind === 'inspect' ? s.items.filter((i) => picksOf(answers[s.id]).includes(i.id)) : []));
}
const sawSource = (m: Mission, answers: Answers, id: string) => openedSources(m, answers).some((s) => s.id === id);

export const usableCards = (m: Mission, s: StepOf<'recommend'>, answers: Answers): Card[] =>
  s.evidence.cards.filter((c) => !c.requires || sawSource(m, answers, c.requires));

/** Xáo ổn định theo mã lượt chơi: tải lại trang vẫn thấy cùng thứ tự. */
export function shuffled<T extends { id: string }>(list: T[], seed: number): T[] {
  const key = (id: string) => {
    let x = seed ^ 0x9e3779b9;
    for (const ch of id) x = Math.imul(x ^ ch.charCodeAt(0), 0x01000193);
    x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
    return (x ^ (x >>> 13)) >>> 0;
  };
  return [...list].sort((a, b) => key(a.id) - key(b.id));
}

export function isComplete(m: Mission, step: Step, a: Answer | undefined, answers: Answers): boolean {
  if (step.kind === 'talk' && !step.choice) return true;
  if (!a || a.kind !== step.kind) return false;
  switch (step.kind) {
    case 'talk': return step.choice!.options.some((o) => o.id === picksOf(a)[0]);
    case 'decide': return step.options.some((o) => o.id === picksOf(a)[0]);
    case 'inspect': return picksOf(a).length >= step.minOpen && picksOf(a).length <= step.maxOpen;
    case 'rank': return picksOf(a).length === step.items.length;
    case 'calc': return a.kind === 'calc' && Number.isFinite(a.value);
    case 'classify': return a.kind === 'classify' && step.items.every((i) => a.put[i.id]);
    case 'recommend': {
      if (a.kind !== 'recommend') return false;
      const need = Math.min(step.evidence.pick, usableCards(m, step, answers).length);
      return !!a.conclusion && !!a.next && (!step.assumption || !!a.assumption) && a.evidence.length === need;
    }
  }
}

export interface Item { choice: string; points: number; max: number; reason: string }
export interface Alternative { text: string; points: number; max: number; reason: string; chosen: boolean }
export interface StepResult {
  step: Step;
  criterion: string;
  heading: string;
  points: number;
  max: number;
  items: Item[];
  /** Mọi phương án của câu quyết định, để người chơi so với cách mình chọn. */
  alternatives: { heading: string; options: Alternative[] }[];
}

export function gradeAssumption(o: Assumption, conclusion: string): { points: number; reason: string } {
  const points = o.pointsBy[conclusion] ?? 0;
  const best = Math.max(...Object.values(o.pointsBy));
  return { points, reason: points === 0 ? o.reasonLow : points === best ? o.reasonHigh : o.reasonMid ?? o.reasonHigh };
}

const compare = (heading: string, options: Option[], max: number, chosen: string) => ({
  heading,
  options: options.map((o) => ({ text: o.text, points: o.points, max, reason: o.reason, chosen: o.id === chosen })).sort((a, b) => b.points - a.points),
});

export function gradeCalc(step: StepOf<'calc'>, value: number): { points: number; reason: string; correct: boolean } {
  const near = (v: number, t = 0) => Math.abs(value - v) <= t + 1e-9;
  const inRange = step.accept ? value >= step.accept[0] - 1e-9 && value <= step.accept[1] + 1e-9 : near(step.answer, step.tolerance);
  if (inRange) return { points: step.max, reason: step.correct, correct: true };
  const known = step.wrong.find((w) => near(w.value, w.tolerance));
  return { ...(known ? { points: known.points, reason: known.reason } : step.otherwise), correct: false };
}

const vi = (n: number) => n.toLocaleString('vi-VN');

export function scoreStep(m: Mission, raw: Step, answers: Answers): StepResult | null {
  const step = resolve(raw, answers);
  const a = answers[step.id];
  const done = (criterion: string, heading: string, max: number, items: Item[], alternatives: StepResult['alternatives'] = []): StepResult => ({
    step, criterion, heading, max, items, alternatives,
    points: Math.max(0, Math.min(max, items.reduce((t, i) => t + i.points, 0))),
  });
  if (!a || a.kind !== step.kind) return null;

  switch (step.kind) {
    case 'talk':
    case 'decide': {
      const c = step.kind === 'talk' ? step.choice : step;
      const o = c?.options.find((x) => x.id === picksOf(a)[0]);
      if (!c || !o) return null;
      return done(c.criterion, c.prompt, c.max, [{ choice: o.text, points: o.points, max: c.max, reason: o.reason }], [compare('Các cách trả lời khác', c.options, c.max, o.id)]);
    }
    case 'inspect': {
      const opened = picksOf(a);
      const cap = step.scoring?.cap;
      let room = cap?.max ?? Infinity;
      const items: Item[] = [];
      for (const s of step.items) {
        if (opened.includes(s.id)) {
          const capped = cap?.items.includes(s.id);
          const points = capped ? Math.min(room, s.points) : s.points;
          if (capped) room -= points;
          items.push({ choice: `Đã mở: ${s.title}`, points, max: points, reason: s.reason });
        } else if (step.missed[s.id]) {
          items.push({ choice: `Chưa mở: ${s.title}`, points: 0, max: s.points, reason: step.missed[s.id] });
        }
      }
      // Chỉ được mở một số nguồn, nên bỏ sót một nguồn không thể mất nhiều hơn số điểm bước này còn thiếu.
      const lost = Math.max(0, step.max - items.reduce((n, i) => n + i.points, 0));
      return done(step.criterion, step.prompt, step.max, items.map((i) => (i.points === 0 && i.max > lost ? { ...i, max: lost } : i)));
    }
    case 'calc': {
      if (a.kind !== 'calc') return null;
      const g = gradeCalc(step, a.value);
      return done(step.criterion, step.prompt, step.max, [{ choice: `Bạn trả lời: ${vi(a.value)}${step.unit === '%' ? '' : ' '}${step.unit}`, points: g.points, max: step.max, reason: g.reason }]);
    }
    case 'rank': {
      const order = picksOf(a);
      const text = (id: string) => step.items.find((i) => i.id === id)!.text;
      const items: Item[] = step.rules.map((r) => {
        const pos = order.indexOf(r.item);
        const max = Math.max(...r.byPosition);
        const points = r.byPosition[pos] ?? 0;
        return { choice: `Vị trí ${pos + 1}: ${text(r.item)}`, points, max, reason: points >= max * 0.75 ? r.reasonHigh : r.reasonLow };
      });
      if (step.neutral) items.push({ choice: `Vị trí ${order.indexOf(step.neutral.item) + 1}: ${text(step.neutral.item)}`, points: 0, max: 0, reason: step.neutral.reason });
      return done(step.criterion, step.prompt, step.max, items);
    }
    case 'classify': {
      if (a.kind !== 'classify') return null;
      const { sourceSeen, sourceNotSeen, unseenHypothesisReason, unseenGuessReason } = step.scoring;
      const items = step.items.map((s): Item => {
        const put = a.put[s.id];
        const label = step.bins.find((b) => b.id === put)?.label ?? 'chưa xếp';
        const right = put === s.answer;
        let points = right ? sourceSeen.correct : sourceSeen.incorrect;
        let reason = s.reason;
        if (s.source && !sawSource(m, answers, s.source)) {
          if (put === 'hypothesis') [points, reason] = [sourceNotSeen.hypothesis, unseenHypothesisReason];
          else if (right) [points, reason] = [sourceNotSeen.correctButUnseen, unseenGuessReason];
          else points = sourceNotSeen.incorrect;
        }
        return { choice: `${s.text} Bạn xếp: ${label.toLowerCase()}.`, points, max: sourceSeen.correct, reason };
      });
      return done(step.criterion, step.prompt, step.max, items);
    }
    case 'recommend': {
      if (a.kind !== 'recommend') return null;
      const items: Item[] = [];
      const con = step.conclusions.options.find((o) => o.id === a.conclusion);
      const next = step.next.options.find((o) => o.id === a.next);
      if (con) items.push({ choice: con.text, points: con.points, max: step.conclusions.max, reason: con.reason });
      for (const id of a.evidence) {
        const c = step.evidence.cards.find((x) => x.id === id);
        if (c) items.push({ choice: `Bằng chứng: ${c.text}`, points: c.points, max: step.evidence.max / step.evidence.pick, reason: c.reason });
      }
      const asm = step.assumption;
      const guess = asm?.options.find((o) => o.id === a.assumption);
      if (asm && guess) items.push({ choice: `Giả định dễ đổ nhất: ${guess.text}`, max: asm.max, ...gradeAssumption(guess, a.conclusion) });
      if (next) items.push({ choice: `Bước tiếp theo: ${next.text}`, points: next.points, max: step.next.max, reason: next.reason });
      return done(step.criterion, step.prompt, step.max, items, [
        compare('Các kết luận khác', step.conclusions.options, step.conclusions.max, a.conclusion),
        ...(asm ? [compare('Các giả định khác, xét theo kết luận của bạn', asm.options.map((o) => ({ id: o.id, text: o.text, ...gradeAssumption(o, a.conclusion) })), asm.max, a.assumption ?? '')] : []),
        compare('Các bước tiếp theo khác', step.next.options, step.next.max, a.next),
      ]);
    }
  }
}

export interface Result {
  total: number;
  /** Tổng trước khi áp dụng lằn ranh. */
  rawTotal: number;
  max: number;
  gate: string | null;
  band: Mission['bands'][number];
  criteria: { id: string; label: string; about: string; points: number; max: number }[];
  steps: StepResult[];
}

export function scoreMission(m: Mission, answers: Answers): Result {
  const steps = m.steps.map((s) => scoreStep(m, s, answers)).filter((r) => r !== null);
  const criteria = m.criteria.map((c) => ({ ...c, points: Math.min(c.max, steps.filter((s) => s.criterion === c.id).reduce((t, s) => t + s.points, 0)) }));
  const rawTotal = criteria.reduce((t, c) => t + c.points, 0);
  const hit = m.gates.filter((g) => holds(g.if, answers) && !(g.unless && holds(g.unless, answers))).sort((a, b) => a.capTotal - b.capTotal)[0];
  const total = hit ? Math.min(rawTotal, hit.capTotal) : rawTotal;
  const band = [...m.bands].sort((a, b) => b.min - a.min).find((b) => total >= b.min)!;
  return { total, rawTotal, max: criteria.reduce((t, c) => t + c.max, 0), gate: hit ? hit.reason : null, band, criteria, steps };
}
