import type { Result, StepResult } from '../engine/engine';
import { STEP_TITLE } from '../content/titles';
import type { Mission } from '../engine/types';
import { h } from './dom';

const pts = (n: number, max: number) => `${n}/${max}`;

export function resultView(m: Mission, r: Result, seconds: number, again: () => void, home: () => void): Node[] {
  const label = new Map(m.criteria.map((c) => [c.id, c.label]));
  const losses = r.steps.flatMap((s) => s.items.map((i) => ({ ...i, step: s }))).filter((i) => i.max - i.points > 0).sort((a, b) => b.max - b.points - (a.max - a.points)).slice(0, 3);
  const wins = r.steps.flatMap((s) => s.items.map((i) => ({ ...i, step: s }))).filter((i) => i.max > 0 && i.points === i.max).sort((a, b) => b.points - a.points).slice(0, 2);
  const minutes = Math.max(1, Math.round(seconds / 60));

  return [
    h('div', { class: 'score' }, h('p', { class: 'score-num' }, h('b', {}, r.total), h('span', {}, `/${r.max}`)), h('div', {}, h('h1', { tabindex: '-1' }, r.band.title), h('p', {}, r.band.text), h('p', { class: 'fine' }, `${m.title}, khoảng ${minutes} phút.`))),
    ...(r.gate ? [h('p', { class: 'gate' }, r.gate, r.rawTotal > r.total ? ` Nếu không bị giới hạn, bạn có ${r.rawTotal} điểm.` : ' Lần này điểm của bạn vốn đã dưới mức đó.')] : []),
    h('h2', {}, 'Điểm theo kỹ năng'),
    h('ul', { class: 'criteria' }, r.criteria.map((c) => h('li', {}, h('div', { class: 'crit-top' }, h('b', {}, c.label), h('span', {}, pts(c.points, c.max))), h('div', { class: 'meter' }, h('i', { style: `width:${(c.points / c.max) * 100}%` })), h('p', {}, c.about)))),
    ...(wins.length ? [h('h2', {}, 'Bạn làm tốt nhất ở'), ...wins.map((i) => reason(i.choice, i.points, i.max, i.reason))] : []),
    ...(losses.length ? [h('h2', {}, 'Mất nhiều điểm nhất ở'), ...losses.map((i) => reason(i.choice, i.points, i.max, i.reason))] : []),
    h('h2', {}, 'Xem lại từng quyết định'),
    ...r.steps.map((s) => stepBlock(s, label.get(s.criterion) ?? '')),
    h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'again', onclick: again }, 'Chơi lại với cách khác'), h('button', { type: 'button', class: 'ghost', onclick: home }, 'Về phố')),
  ];
}

function reason(choice: string, points: number, max: number, why: string): HTMLElement {
  const tone = max === 0 ? 'none' : points >= max ? 'full' : points > 0 ? 'part' : 'zero';
  return h('div', { class: `reason reason-${tone}` }, h('span', { class: 'reason-pts' }, max === 0 ? 'Không chấm' : pts(points, max)), h('div', {}, h('p', { class: 'reason-choice' }, choice), h('p', {}, why)));
}

function stepBlock(s: StepResult, criterion: string): HTMLElement {
  return h('details', { class: 'review', open: false },
    h('summary', {}, h('span', {}, STEP_TITLE[s.step.id] ?? s.heading), h('b', {}, `${criterion}: ${pts(s.points, s.max)}`)),
    h('p', { class: 'hint' }, s.heading),
    ...s.items.map((i) => reason(i.choice, i.points, i.max, i.reason)),
    s.step.kind === 'rank' && s.step.multiple ? h('p', { class: 'hint' }, s.step.multiple) : '',
    ...s.alternatives.map((a) => h('details', { class: 'alts' }, h('summary', {}, a.heading), ...a.options.filter((o) => !o.chosen).map((o) => reason(o.text, o.points, o.max, o.reason)))));
}
