import type { Item, Result, StepResult } from '../engine/engine';
import { STRONG } from '../engine/profile';
import type { compareRoutes } from '../engine/route';
import type { Practice, Save } from '../engine/save';
import type { Mission, Step } from '../engine/types';
import { h } from './dom';
import { historyView } from './home';

const pts = (n: number, max: number) => `${n}/${max}`;

export interface ResultActions { again(): void; /** Nhiệm vụ chưa chơi nên thử kế tiếp. */ upNext: { title: string; open(): void } | null; home(): void; retry(from: number): void; leavePractice(): void }

export function resultView(m: Mission, r: Result, seconds: number, save: Save, strong: ReturnType<typeof compareRoutes>, practice: Practice | null, o: ResultActions): Node[] {
  const label = new Map(m.criteria.map((c) => [c.id, c.label]));
  const all = r.steps.flatMap((s) => s.items.map((i) => ({ ...i, step: s })));
  // Bước đã đủ điểm tối đa thì không còn gì để mất, dù có ý nhỏ chưa trọn.
  const losses = all.filter((i) => i.step.points < i.step.max && i.max - i.points > 0).sort((a, b) => b.max - b.points - (a.max - a.points)).slice(0, 3);
  const wins = all.filter((i) => i.max > 0 && i.points === i.max).sort((a, b) => b.points - a.points).slice(0, 2);
  const minutes = Math.max(1, Math.round(seconds / 60));
  const at = (s: StepResult) => m.steps.findIndex((x) => x.id === s.step.id);
  const retry = (from: number, text = 'Thử cách khác') => h('button', { type: 'button', class: 'ghost retry', 'data-retry': m.steps[from].id, onclick: () => o.retry(from) }, text);

  const strongest = r.criteria.filter((c) => c.points / c.max >= STRONG).sort((a, b) => b.points / b.max - a.points / a.max || b.max - a.max)[0];
  const weakest = losses.length ? r.criteria.filter((c) => c.points < c.max).sort((a, b) => a.points / a.max - b.points / b.max)[0] : undefined;
  return [
    h('div', { class: 'score' }, h('p', { class: 'score-num' }, h('b', {}, r.total), h('span', {}, `/${r.max}`)),
      h('div', {}, h('h1', { tabindex: '-1' }, r.band.title), h('p', {}, r.band.text), h('p', { class: 'fine' }, practice ? `${m.title}, lượt luyện từ bước ${practice.from + 1}.` : `${m.title}, khoảng ${minutes} phút.`))),
    ...(practice ? [h('p', { class: 'practice' }, gainText(r.total - practice.before, practice.before), ' Lượt này để luyện, không thay điểm và lịch sử của bạn.')] : []),
    ...(r.gate ? [h('p', { class: 'gate' }, r.gate, r.rawTotal > r.total ? ` Nếu không bị giới hạn, bạn có ${r.rawTotal} điểm.` : ' Lần này điểm của bạn vốn đã dưới mức đó.')] : []),
    h('section', { class: 'lesson' }, h('h2', {}, 'Rút ra từ lượt này'),
      h('dl', {}, strongest && [h('dt', {}, 'Điểm mạnh'), h('dd', {}, `${strongest.label} (${pts(strongest.points, strongest.max)}).`)],
        weakest && [h('dt', {}, 'Cần luyện'), h('dd', {}, `${weakest.label} (${pts(weakest.points, weakest.max)}). ${weakest.about}`)],
        h('dt', {}, 'Làm tiếp'), h('dd', {}, losses[0] ? `Thử lại bước “${losses[0].step.step.title}”, chỗ mất nhiều điểm nhất.` : 'Chơi lại với một cách khác, xem điểm còn giữ được không.')),
      !practice && h('div', { class: 'row' }, losses[0] && retry(at(losses[0].step), 'Thử cách khác ở bước này'),
        o.upNext && h('button', { type: 'button', class: 'ghost', id: 'up-next', onclick: () => o.upNext!.open() }, `Sang “${o.upNext.title}”`))),
    h('h2', {}, 'Điểm theo kỹ năng'),
    h('ul', { class: 'criteria' }, r.criteria.map((c) => h('li', {}, h('div', { class: 'crit-top' }, h('b', {}, c.label), h('span', {}, pts(c.points, c.max))), h('div', { class: 'meter' }, h('i', { style: `width:${(c.points / c.max) * 100}%` })), h('p', {}, c.about)))),
    ...(wins.length ? [h('h2', {}, 'Bạn làm tốt nhất ở'), ...wins.map((i) => reason(i))] : []),
    ...(losses.length ? [h('h2', {}, 'Mất nhiều điểm nhất ở'), ...losses.map((i) => reason(i, retry(at(i.step))))] : []),
    ...compareBlock(m, strong),
    h('h2', {}, 'Xem lại từng quyết định'),
    ...r.steps.map((s) => stepBlock(s, label.get(s.criterion) ?? '', retry(at(s)))),
    ...(practice ? [] : historyView(save, [m])),
    h('div', { class: 'cta' }, ...(practice
      ? [h('button', { type: 'button', class: 'primary', id: 'again', onclick: () => o.retry(practice.from) }, `Luyện lại từ bước ${practice.from + 1}`), h('button', { type: 'button', class: 'ghost', id: 'leave-practice', onclick: o.leavePractice }, 'Về phản hồi của lượt chính')]
      : [h('button', { type: 'button', class: 'primary', id: 'again', onclick: o.again }, 'Chơi lại với cách khác'), h('button', { type: 'button', class: 'ghost', onclick: o.home }, 'Về phố')])),
  ];
}

/** Sau khi thử lại một bước: đặt hai cách cạnh nhau, rồi chọn đi tiếp hay quay về. */
export function pauseView(step: Step, before: StepResult, after: StepResult, o: { retry(): void; leavePractice(): void; goOn(): void }): Node[] {
  const d = after.points - before.points;
  return [
    h('h1', { tabindex: '-1' }, d > 0 ? `Hơn cách cũ ${d} điểm` : d < 0 ? `Kém cách cũ ${-d} điểm` : 'Bằng điểm cách cũ'),
    h('p', { class: 'lead' }, `Bước “${step.title}”: ${pts(before.points, before.max)} ở lượt chính, ${pts(after.points, after.max)} ở lần thử này. Điểm lượt chính giữ nguyên.`),
    h('h2', {}, 'Lần thử này'), ...after.items.map((i) => reason(i)),
    h('h2', {}, 'Lượt chính'), ...before.items.map((i) => reason(i)),
    h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'go-on', onclick: o.goOn }, 'Chơi tiếp từ đây'),
      h('button', { type: 'button', class: 'ghost', id: 'retry-again', onclick: o.retry }, 'Thử cách khác'), h('button', { type: 'button', class: 'ghost', id: 'leave-practice', onclick: o.leavePractice }, 'Quay lại kết quả')),
  ];
}

const gainText = (d: number, before: number) => (d > 0 ? `Cao hơn lượt chính ${d} điểm (lượt chính ${before}).` : d < 0 ? `Thấp hơn lượt chính ${-d} điểm (lượt chính ${before}).` : `Bằng điểm lượt chính (${before}).`);

/** Chỉ nêu các bước khác nhau, vì những bước giống nhau không dạy thêm gì. */
function compareBlock(m: Mission, c: ReturnType<typeof compareRoutes>): Node[] {
  if (!c.differences.length) return [];
  return [h('details', { class: 'review compare' }, h('summary', {}, h('span', {}, `So với một cách chơi được ${c.total} điểm`), h('b', {}, `khác ${c.differences.length} bước`)),
    h('p', { class: 'hint' }, 'Đây là cách mạnh gần với cách bạn chơi nhất, không phải cách duy nhất đúng.'),
    ...c.differences.map((d) => h('section', { class: 'diff' }, h('h3', {}, `Bước ${d.index + 1}. ${m.steps[d.index].title}`),
      h('div', { class: 'diff-cols' }, side('Bạn', d.mine, pts(d.minePoints, d.max), 'Những gì bạn chọn đều nằm trong cách mạnh, chỉ còn thiếu.'), side('Cách mạnh', d.theirs, pts(d.theirPoints, d.max), 'Bỏ bớt phần bạn chọn thêm.'))))) ];
}
const side = (name: string, texts: string[], points: string, none: string) => h('div', {}, h('p', { class: 'diff-who' }, h('b', {}, name), ` ${points}`), texts.length > 1 ? h('ul', {}, texts.map((t) => h('li', {}, t))) : h('p', {}, texts[0] ?? none));

function reason({ choice, points, max, reason: why }: Item, extra?: HTMLElement): HTMLElement {
  const tone = max === 0 ? 'none' : points >= max ? 'full' : points > 0 ? 'part' : 'zero';
  return h('div', { class: `reason reason-${tone}` }, h('span', { class: 'reason-pts' }, max === 0 ? 'Không chấm' : pts(points, max)), h('div', {}, h('p', { class: 'reason-choice' }, choice), h('p', {}, why), extra));
}

function stepBlock(s: StepResult, criterion: string, retry: HTMLElement): HTMLElement {
  return h('details', { class: 'review' },
    h('summary', {}, h('span', {}, s.step.title), h('b', {}, `${criterion}: ${pts(s.points, s.max)}`)),
    h('p', { class: 'hint' }, s.heading),
    ...s.items.map((i) => reason(i)),
    s.step.kind === 'rank' && s.step.multiple ? h('p', { class: 'hint' }, s.step.multiple) : '',
    ...s.alternatives.map((a) => h('details', { class: 'alts' }, h('summary', {}, a.heading), ...a.options.filter((x) => !x.chosen).map((x) => reason({ choice: x.text, points: x.points, max: x.max, reason: x.reason })))),
    s.points < s.max && retry);
}
