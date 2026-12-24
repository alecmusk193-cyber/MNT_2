import { gradeCalc, isComplete, linesOf, openedSources, picksOf, shuffled, usableCards } from '../engine/engine';
import type { Run } from '../engine/save';
import type { Answer, AnswerOf, Mission, Option, Source, Step, StepOf } from '../engine/types';
import { h } from './dom';
import { hasIcon, icon } from './icons';
import { parseLocal } from '../engine/number';
import { dataTable, dialogue, numberBox, withUnit } from './parts';

/** Những gì khung bước cần từ phần điều khiển. */
export interface StepHost {
  answer(a: Answer): void;
  commit(): void;
  next(): void;
  openSource(id: string): void;
  redraw(): void;
}

/** Nói đúng thứ còn thiếu, để nút khoá không thành câu đố. */
function missing(step: Step, a: Answer | undefined, cards: number): string {
  switch (step.kind) {
    case 'talk': return `Chọn 1 trong ${step.choice!.options.length} câu.`;
    case 'decide': return `Chọn 1 trong ${step.options.length} cách.`;
    case 'inspect': return `Cần xem thêm ${step.minOpen - picksOf(a).length} nơi.`;
    case 'rank': return `Còn ${step.items.length - picksOf(a).length} việc chưa xếp.`;
    case 'classify': return `Còn ${step.items.length - (a?.kind === 'classify' ? Object.keys(a.put).length : 0)} câu chưa xếp.`;
    case 'recommend': {
      const r = a?.kind === 'recommend' ? a : undefined, left = Math.min(step.evidence.pick, cards) - (r?.evidence.length ?? 0);
      return !r?.conclusion ? 'Còn thiếu kết luận.' : left > 0 ? `Chọn thêm ${left} bằng chứng.` : step.assumption && !r.assumption ? 'Còn thiếu giả định.' : 'Còn thiếu bước tiếp theo.';
    }
    default: return '';
  }
}

/** Các phương án có lời đáp: câu trả lời, quyết định, và kết luận trong bước khuyến nghị. */
export function repliesOf(step: Step, a: Answer | undefined): Option[] {
  const find = (list: Option[] | undefined, id: string | undefined) => list?.find((o) => o.id === id);
  const picked = step.kind === 'talk' ? [find(step.choice?.options, picksOf(a)[0])]
    : step.kind === 'decide' ? [find(step.options, picksOf(a)[0])]
      : step.kind === 'recommend' && a?.kind === 'recommend' ? [find(step.conclusions.options, a.conclusion), find(step.next.options, a.next)] : [];
  return picked.filter((o): o is Option => !!(o?.reply || o?.outcome));
}
/** Bước này có phương án nào được đáp lời không; dùng để tên nút không đổi theo phương án đang chọn. */
const mayReply = (step: Step) => (step.kind === 'talk' ? step.choice?.options ?? [] : step.kind === 'decide' ? step.options : []).some((o: Option) => o.reply || o.outcome);
export const hasAftermath = (step: Step, a: Answer | undefined) => step.kind === 'calc' || repliesOf(step, a).length > 0;

export class StepPanel {
  /** Chỗ máy quay đang nhìn trong bước quan sát. */
  looking: string | null = null;
  calcText = '';
  /** Phần đang mở trong bước khuyến nghị. */
  private part = 0;
  private lastPointer = 0;
  private m!: Mission;
  private r!: Run;

  constructor(private host: StepHost) {
    addEventListener('pointerup', () => (this.lastPointer = performance.now()), true);
  }

  reset() { this.looking = null; this.calcText = ''; this.part = 0; }

  view(m: Mission, r: Run, step: Step): Node[] {
    this.m = m; this.r = r;
    const a = r.answers[step.id];
    const prompt = step.kind === 'talk' ? step.choice?.prompt : step.prompt;
    const place = m.places.find((p) => p.id === step.place)?.label ?? (step.place === 'dataroom' ? 'Phòng dữ liệu' : '');
    const book = this.notebook(step);
    return [
      h('div', { class: 'progress' },
        h('span', {}, `Bước ${r.index + 1}/${m.steps.length}`), h('span', {}, step.clock ? `${step.clock}, ${place.toLowerCase()}` : place),
        h('progress', { max: m.steps.length, value: r.index + (r.committed ? 1 : 0), 'aria-label': 'Tiến độ' })),
      h('div', {}, step.twist && h('p', { class: 'twist' }, 'Tình tiết mới'), h('h1', { tabindex: '-1' }, step.title)),
      ...(r.committed && step.kind !== 'calc' ? [] : dialogue(m, linesOf(step, r.answers))),
      ...(prompt ? [h('p', { class: 'prompt', id: 'prompt' }, prompt)] : []),
      // Bước tách sự thật cần nhìn lại nguồn ngay, nên sổ tay nằm phía trên.
      ...(step.kind === 'classify' ? [book] : []),
      ...(r.committed ? this.committed(step) : this.work(step, a)),
      ...(step.kind === 'classify' ? [] : [book]),
      this.cta(step, a),
    ].filter((x): x is HTMLElement => !!x);
  }

  private committed(step: Step): HTMLElement[] {
    const a = this.r.answers[step.id];
    if (step.kind === 'calc') {
      const value = (a as AnswerOf<'calc'>).value, g = gradeCalc(step, value);
      return [
        h('div', { class: `after calc-${g.correct ? 'ok' : g.points > 0 ? 'near' : 'off'}`, tabindex: '-1' },
          h('p', { class: 'after-title' }, g.correct ? `Đúng, ${withUnit(step.answer, step.unit)}.` : `${!g.points ? '' : g.points * 2 < step.max ? 'Đúng một phần. ' : 'Gần đúng. '}Bạn trả lời ${withUnit(value, step.unit)}, đáp án là ${withUnit(step.answer, step.unit)}.`),
          h('p', {}, g.reason)),
        ...(step.table ? [dataTable(null, step.table)] : []),
      ];
    }
    const picked = repliesOf(step, a);
    return [
      h('div', { class: 'chosen' }, h('p', { class: 'chosen-label' }, 'Bạn đã chọn'), ...picked.slice(0, 1).map((o) => h('p', {}, o.text))),
      h('div', { class: 'after', tabindex: '-1' }, picked.flatMap((o) => [...(o.reply ? dialogue(this.m, [o.reply]) : []), o.outcome && h('p', { class: 'outcome' }, o.outcome)])),
    ];
  }

  private work(step: Step, a: Answer | undefined): HTMLElement[] {
    switch (step.kind) {
      case 'talk': return step.choice ? [this.options(step.id, step.choice.options, picksOf(a)[0], (id) => this.host.answer({ kind: 'talk', option: id }))] : [];
      case 'decide': return [this.options(step.id, step.options, picksOf(a)[0], (id) => this.host.answer({ kind: 'decide', option: id }))];
      case 'inspect': return this.inspect(step, picksOf(a));
      case 'calc': return step.table ? [dataTable(null, step.table)] : [];
      case 'rank': return this.rank(step, picksOf(a));
      case 'classify': return this.classify(step, a?.kind === 'classify' ? a.put : {});
      case 'recommend': return this.recommend(step, a?.kind === 'recommend' ? a : { kind: 'recommend', conclusion: '', evidence: [], next: '' });
    }
  }

  private options(name: string, list: { id: string; text: string }[], chosen: string | undefined, pick: (id: string) => void, labelled = 'prompt'): HTMLElement {
    return h('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': labelled }, shuffled(list, this.r.seed).map((o) =>
      h('label', { class: 'option' }, h('input', { type: 'radio', name, value: o.id, checked: o.id === chosen, 'data-key': `${name}-${o.id}`, onchange: () => pick(o.id) }), h('span', {}, o.text))));
  }

  private inspect(step: StepOf<'inspect'>, opened: string[]): HTMLElement[] {
    const limited = step.maxOpen < step.items.length;
    const left = step.maxOpen - opened.length;
    return [
      h('p', { class: 'hint' }, limited ? (left > 0 ? `Còn ${left} lượt mở trong ${step.maxOpen}. Bấm ghim trong cảnh, hoặc chọn ở đây.` : `Đã mở đủ ${step.maxOpen} nguồn. Đọc lại rồi đi tiếp.`) : `Đã xem ${opened.length}/${step.items.length} chỗ. Bấm ghim trong cảnh, hoặc chọn ở đây.`),
      h('div', { class: 'sources' }, shuffled(step.items, this.r.seed).map((s) => opened.includes(s.id)
        ? this.source(s, this.looking === s.place)
        : h('button', { type: 'button', class: 'source-closed', 'data-key': `src-${s.id}`, disabled: left <= 0, onclick: () => this.host.openSource(s.id) },
          placeIcon(s.place), h('span', {}, limited ? this.m.places.find((p) => p.id === s.place)?.label ?? s.title : s.title), h('span', { class: 'source-act' }, 'Mở')))),
    ];
  }

  private source(s: Source, active = false): HTMLElement {
    return h('article', { class: `source ${active ? 'is-active' : ''}`, 'data-source': s.id }, h('h3', {}, placeIcon(s.place), s.title), h('ul', {}, s.info.map((i) => h('li', {}, i))));
  }

  toggleRank(id: string) {
    const step = this.m.steps[this.r.index];
    const order = picksOf(this.r.answers[step.id]);
    this.host.answer({ kind: 'rank', order: order.includes(id) ? order.filter((x) => x !== id) : [...order, id] });
  }

  private rank(step: StepOf<'rank'>, order: string[]): HTMLElement[] {
    const item = (id: string) => step.items.find((i) => i.id === id)!;
    const move = (i: number, d: number) => { const o = [...order]; [o[i], o[i + d]] = [o[i + d], o[i]]; this.host.answer({ kind: 'rank', order: o }); };
    const rest = shuffled(step.items, this.r.seed).filter((i) => !order.includes(i.id));
    return [
      h('p', { class: 'hint' }, order.length === step.items.length ? `Đã xếp ${order.length}/${step.items.length} việc. Dùng mũi tên để đổi thứ tự trước khi chốt.` : 'Bấm lần lượt từ việc làm trước nhất. Bấm lại để bỏ ra.'),
      h('ol', { class: 'ranked' }, order.map((id, i) => h('li', {},
        h('button', { type: 'button', class: 'rank-item', 'data-key': `rank-${id}`, onclick: () => this.toggleRank(id) }, h('b', {}, i + 1), h('span', {}, item(id).text), placeIcon(item(id).place)),
        h('button', { type: 'button', class: 'nudge', 'data-key': `up-${id}`, disabled: i === 0, 'aria-label': `Đưa “${item(id).text}” lên`, onclick: () => move(i, -1) }, '▲'),
        h('button', { type: 'button', class: 'nudge', 'data-key': `down-${id}`, disabled: i === order.length - 1, 'aria-label': `Đưa “${item(id).text}” xuống`, onclick: () => move(i, 1) }, '▼')))),
      h('div', { class: 'unranked' }, rest.map((i) => h('button', { type: 'button', class: 'rank-item', 'data-key': `rank-${i.id}`, onclick: () => this.toggleRank(i.id) }, h('b', {}, '+'), h('span', {}, i.text), placeIcon(i.place)))),
    ];
  }

  private classify(step: StepOf<'classify'>, put: Record<string, string>): HTMLElement[] {
    return shuffled(step.items, this.r.seed).map((s) => h('fieldset', { class: 'statement' }, h('legend', {}, s.text),
      h('div', { class: 'bins' }, step.bins.map((b, i) => h('label', { class: `bin bin-${i}` },
        h('input', { type: 'radio', name: s.id, checked: put[s.id] === b.id, 'data-key': `${s.id}-${b.id}`, onchange: () => this.host.answer({ kind: 'classify', put: { ...put, [s.id]: b.id } }) }), h('span', {}, b.label))))));
  }

  /** Bốn phần mở lần lượt, để mỗi lúc chỉ có một câu hỏi trên màn hình. */
  private recommend(step: StepOf<'recommend'>, a: AnswerOf<'recommend'>): HTMLElement[] {
    const cards = shuffled(usableCards(this.m, step, this.r.answers), this.r.seed);
    const locked = step.evidence.cards.length - cards.length;
    const need = Math.min(step.evidence.pick, cards.length);
    const at = this.part;
    const set = (p: Partial<AnswerOf<'recommend'>>, finished = true) => {
      // Chạm hoặc bấm chuột xong thì sang phần kế. Dùng bàn phím thì ở lại, vì phím mũi tên chọn ngay từng dòng.
      if (finished && performance.now() - this.lastPointer < 500) this.part = at + 1;
      this.host.answer({ ...a, ...p });
      if (this.part !== at) this.showPart(step.id);
    };
    const text = (list: { id: string; text: string }[], id: string | undefined) => list.find((o) => o.id === id)?.text;
    const id = (n: number) => `${step.id}-part-${n}`;
    const parts = [
      { name: 'Kết luận', have: a.conclusion ? 1 : 0, need: 1, picked: text(step.conclusions.options, a.conclusion), body: () => [this.options(`${step.id}-con`, step.conclusions.options, a.conclusion, (x) => set({ conclusion: x }), id(0))] },
      { name: 'Bằng chứng', have: a.evidence.length, need, picked: a.evidence.length ? `Đã chọn ${a.evidence.length} bằng chứng.` : undefined, body: () => [
        h('div', { class: 'options' }, cards.map((c) => {
          const on = a.evidence.includes(c.id);
          return h('label', { class: 'option' }, h('input', { type: 'checkbox', checked: on, disabled: !on && a.evidence.length >= need, 'data-key': `ev-${c.id}`, onchange: () => set({ evidence: on ? a.evidence.filter((x) => x !== c.id) : [...a.evidence, c.id] }, !on && a.evidence.length + 1 === need) }), h('span', {}, c.text));
        })),
        a.evidence.length >= need && h('p', { class: 'hint' }, 'Đã chọn đủ. Bỏ chọn một mục để thay bằng mục khác.'),
        locked > 0 && h('p', { class: 'hint' }, `Còn ${locked} bằng chứng không dùng được vì bạn chưa mở nguồn của chúng.`),
      ] },
      ...(step.assumption ? [{ name: 'Giả định', have: a.assumption ? 1 : 0, need: 1, picked: text(step.assumption.options, a.assumption), body: () => [h('p', { class: 'hint' }, step.assumption!.prompt), this.options(`${step.id}-asm`, step.assumption!.options, a.assumption, (x) => set({ assumption: x }), id(2))] }] : []),
      { name: 'Bước tiếp theo', have: a.next ? 1 : 0, need: 1, picked: text(step.next.options, a.next), body: () => [this.options(`${step.id}-next`, step.next.options, a.next, (x) => set({ next: x }), id(step.assumption ? 3 : 2))] },
    ];
    return [
      ...(step.scenarioTable ? [h('details', { class: 'fold fold-table', open: innerWidth > 820 && innerHeight > 900 }, h('summary', {}, 'Bảng so sánh các hướng'), dataTable(step.scenarioTable.columns, step.scenarioTable.rows), h('p', { class: 'hint' }, `${step.scenarioTable.baseline}.`))] : []),
      h('div', { class: 'parts' }, parts.map((p, i) => h('section', { class: `part ${p.have >= p.need ? 'is-done' : ''}` },
        h('button', { type: 'button', class: 'part-head', id: id(i), 'data-key': `part-${i}`, 'aria-expanded': String(at === i), onclick: () => { this.part = at === i ? -1 : i; this.host.redraw(); } },
          h('b', {}, `${p.have}/${p.need}`), h('span', {}, p.name, at !== i && p.picked && h('small', {}, p.picked))),
        at === i && h('div', { class: 'part-body' }, p.body())))),
    ];
  }

  private showPart(stepId: string) {
    const head = document.getElementById(`${stepId}-part-${this.part}`) ?? document.getElementById('go');
    head?.focus({ preventScroll: true });
    head?.scrollIntoView({ block: head.id === 'go' ? 'nearest' : 'start' });
  }

  private notebook(step: Step): HTMLElement | '' {
    if (step.kind === 'inspect') return '';
    const seen = openedSources(this.m, this.r.answers);
    const facts = this.m.steps.slice(0, this.r.index).filter((s): s is StepOf<'calc'> => s.kind === 'calc');
    if (!seen.length && !facts.length) return '';
    return h('details', { class: 'notebook' }, h('summary', {}, seen.length ? `Sổ tay: ${seen.length} nguồn đã mở` : 'Sổ tay'),
      ...facts.map((s) => h('article', { class: 'source' }, h('h3', {}, s.prompt), h('p', {}, `Đáp án: ${withUnit(s.answer, s.unit)}. ${s.correct}`))),
      ...seen.map((s) => this.source(s)));
  }

  private cta(step: Step, a: Answer | undefined): HTMLElement {
    const last = this.r.index === this.m.steps.length - 1;
    const go = (label: string, ready: boolean, act: () => void) => h('button', { type: 'button', class: 'primary', id: 'go', 'data-key': 'go', disabled: !ready, onclick: act }, label);
    if (this.r.committed) return h('div', { class: 'cta' }, go(last ? 'Xem phản hồi' : 'Tiếp tục', true, () => this.host.next()));
    if (step.kind === 'calc') {
      const btn = go('Chốt', parseLocal(this.calcText, 'vi') !== null, () => this.host.commit());
      return h('div', { class: 'cta cta-calc' }, numberBox({
        value: this.calcText, unit: step.unit, allowNegative: step.allowNegative, onEnter: () => this.host.commit(),
        onInput: (v) => { this.calcText = v; btn.disabled = parseLocal(v, 'vi') === null; },
      }), btn);
    }
    const ready = isComplete(this.m, step, a, this.r.answers);
    const label = step.kind === 'talk' && !step.choice ? 'Tiếp tục' : step.kind === 'inspect' ? 'Xem đủ rồi, đi tiếp' : step.kind === 'rank' ? 'Chốt thứ tự' : step.kind === 'recommend' ? (this.m.site !== 'mt' ? 'Gửi khuyến nghị' : step.title.startsWith('Bàn giao') ? 'Gửi bàn giao' : 'Gửi báo cáo') : last && !hasAftermath(step, a) && !mayReply(step) ? 'Gửi và xem phản hồi' : 'Chốt';
    return h('div', { class: 'cta' }, go(label, ready, () => this.host.commit()), !ready && h('span', { class: 'cta-need' }, missing(step, a, step.kind === 'recommend' ? usableCards(this.m, step, this.r.answers).length : 0)));
  }
}

const placeIcon = (id: string | undefined) => !!id && hasIcon(id) && icon(id);
