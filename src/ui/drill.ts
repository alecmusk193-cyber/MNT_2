import { DRILLS } from '../content';
import { drawRound, gradeQuestion, isMath, isPriority, record, type DrillSet, type Question, type Verdict } from '../engine/drill';
import { deviceId, type Save } from '../engine/save';
import { h } from './dom';
import { parseLocal } from '../engine/number';
import { dataTable, numberBox, withUnit } from './parts';
import type { Cue } from './sound';

/** Một vòng luyện nhanh năm câu. Kết quả từng câu ghi ngay, nên thoát giữa chừng không mất. */
export class DrillPanel {
  private round: Question[] = [];
  private at = 0;
  private given: string | number | null = null;
  private verdict: Verdict | null = null;
  private results: Verdict['level'][] = [];
  private text = '';
  private setId = '';

  constructor(private save: Save, private o: { redraw(toTop?: boolean): void; persist(): void; home(): void; cue(c: Cue): void }) {}

  start(setId: string) {
    this.setId = setId;
    this.round = drawRound(setId === 'mix' ? DRILLS.sets : DRILLS.sets.filter((s) => s.id === setId), this.save.drills);
    this.at = 0;
    this.results = [];
    this.clear();
  }
  private clear() { this.given = null; this.verdict = null; this.text = ''; }

  private setOf(q: Question): DrillSet { return DRILLS.sets.find((s) => s.questions.includes(q))!; }

  private check() {
    const q = this.round[this.at];
    const given = isMath(q) ? parseLocal(this.text, 'vi') : this.given;
    if (given === null || this.verdict) return;
    this.given = given;
    this.verdict = gradeQuestion(q, given);
    this.results.push(this.verdict.level);
    const set = this.setOf(q).id;
    // Lấy số mà thẻ khác của cùng máy vừa lưu trước khi cộng thêm.
    this.o.persist();
    this.save.drills[set] = record(this.save.drills, set, q.id, this.verdict.level === 'right', deviceId());
    this.o.persist();
    this.o.cue(this.verdict.level === 'wrong' ? 'wrong' : 'right');
    this.o.redraw();
    document.querySelector<HTMLElement>('.after')?.focus({ preventScroll: true });
    document.querySelector('.after')?.scrollIntoView({ block: 'nearest' });
  }

  private next() { this.at++; this.clear(); this.o.redraw(true); }

  view(): Node[] {
    if (this.at >= this.round.length) return this.summary();
    const q = this.round[this.at], v = this.verdict;
    const go = h('button', { type: 'button', class: 'primary', id: 'go', 'data-key': 'go', disabled: !v && (isMath(q) ? parseLocal(this.text, 'vi') === null : this.given === null), onclick: () => (v ? this.next() : this.check()) },
      !v ? 'Trả lời' : this.at + 1 < this.round.length ? 'Câu tiếp' : 'Xem kết quả');
    const pick = (list: { id: string; text: string }[]) => h('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': 'prompt' }, list.map((o) => h('label', { class: 'option' },
      h('input', { type: 'radio', name: q.id, checked: this.given === o.id, 'data-key': `${q.id}-${o.id}`, onchange: () => { this.given = o.id; this.o.redraw(); } }), h('span', {}, o.text))));
    const bins = DRILLS.bins.map((b) => ({ id: b.id, text: b.label }));
    const answerText = isMath(q) ? withUnit(q.answer, q.unit) : isPriority(q) ? [...q.options].sort((a, b) => b.points - a.points)[0].text : bins.find((b) => b.id === q.answer)!.text;
    const given = isMath(q) ? withUnit(Number(this.given), q.unit) : [...(isPriority(q) ? q.options : bins)].find((x) => x.id === this.given)?.text;
    return [
      h('div', { class: 'progress' }, h('span', {}, `Câu ${this.at + 1}/${this.round.length}`), h('span', {}, q.topic), h('progress', { max: this.round.length, value: this.at + (v ? 1 : 0), 'aria-label': 'Tiến độ' })),
      h('h1', { tabindex: '-1' }, this.setOf(q).title),
      ...(q.context ?? []).map((c) => h('p', { class: 'context' }, c)),
      ...(isMath(q) && q.table ? [dataTable(null, q.table)] : []),
      h('p', { class: 'prompt', id: 'prompt' }, q.text),
      ...(v ? [
        h('div', { class: 'chosen' }, h('p', { class: 'chosen-label' }, 'Bạn trả lời'), h('p', {}, given ?? '')),
        h('div', { class: `after calc-${v.level === 'right' ? 'ok' : v.level === 'near' ? 'near' : 'off'}`, tabindex: '-1' },
          h('p', { class: 'after-title' }, v.level === 'right' ? 'Đúng rồi.' : `${v.level === 'near' ? 'Gần đúng' : 'Chưa đúng'}. Đáp án: ${answerText}`),
          h('p', {}, v.reason), v.reason !== q.explain && h('p', {}, q.explain)),
      ] : isMath(q) ? [] : [pick(isPriority(q) ? q.options : bins)]),
      h('div', { class: `cta ${isMath(q) && !v ? 'cta-calc' : ''}` },
        isMath(q) && !v && numberBox({ value: this.text, unit: q.unit, allowNegative: q.allowNegative, onEnter: () => this.check(), onInput: (t) => { this.text = t; go.disabled = parseLocal(t, 'vi') === null; } }), go),
    ];
  }

  private summary(): Node[] {
    const right = this.results.filter((r) => r === 'right').length;
    const missed = this.round.filter((_, i) => this.results[i] !== 'right');
    return [
      h('div', { class: 'score' }, h('p', { class: 'score-num' }, h('b', {}, right), h('span', {}, `/${this.round.length}`)),
        h('div', {}, h('h1', { tabindex: '-1' }, right === this.round.length ? 'Đúng hết cả vòng' : right >= 3 ? 'Khá chắc tay' : 'Nên làm thêm một vòng'),
          h('p', {}, missed.length ? 'Những câu dưới đây sẽ được hỏi lại ở vòng sau.' : 'Làm thêm một vòng để gặp các câu khác.'))),
      ...missed.map((q) => h('article', { class: 'source' }, h('h3', {}, q.text), h('p', {}, q.explain))),
      h('div', { class: 'cta' },
        h('button', { type: 'button', class: 'primary', id: 'again', onclick: () => { this.start(this.setId); this.o.redraw(true); } }, 'Thêm một vòng'),
        h('button', { type: 'button', class: 'ghost', onclick: () => this.o.home() }, 'Về phố')),
    ];
  }
}
