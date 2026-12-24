import type { Mark } from '../engine/exam';
import { h } from './dom';
import { icon } from './icons';

// Những hình nhỏ thay cho câu chữ: thang đo, vòng điểm, dải thời gian. Số liệu luôn được ghi kèm bằng chữ.

/** Vòng tròn cho biết đạt bao nhiêu phần trăm. */
export function ring(percent: number, label: string): HTMLElement {
  return h('div', { class: 'ring', style: `--p:${percent}`, role: 'img', 'aria-label': label }, h('b', {}, `${Math.round(percent)}%`));
}

/** Cột nhỏ cho vài lượt gần nhất, từ cũ tới mới. */
export const trend = (percents: number[]) => h('div', { class: 'trend', role: 'img', 'aria-label': `Các lượt đã làm, từ cũ tới mới: ${percents.map((p) => `${Math.round(p)}%`).join(', ')}` }, percents.map((p) => h('i', { style: `--h:${Math.max(6, p)}%` })));

/** Dải thời gian: mỗi đoạn dài theo số phút của nó. */
export const strip = (parts: { name: string; minutes: number }[], now = -1) => h('ol', { class: 'strip', 'aria-label': 'Thời gian từng phần' }, parts.map((p, i) => h('li', { style: `--w:${p.minutes}`, class: i < now ? 'is-done' : i === now && 'is-now' }, h('i', {}), h('b', {}, `${Math.round(p.minutes * 10) / 10}′`), h('span', {}, p.name))));

/** Một điều cần biết trước khi thi: biểu tượng, điều chính và phần giải thích ngắn. */
export const fact = (sign: string, main: string, more?: string) => h('li', {}, icon(sign), h('div', {}, h('b', {}, main), more && h('span', {}, more)));

const at = (v: number, max: number) => `${((Math.min(max, Math.max(1, v)) - 1) / (max - 1)) * 100}%`;
/** Thang từ 1 đến max: dải cần đạt, và dấu của giá trị đang có. */
export function scale(name: string, text: string, o: { band?: { lo: number; hi: number }; value?: number; max?: number; cls?: string | false }): HTMLElement {
  const max = o.max ?? 10;
  return h('span', { class: `scale ${o.cls || ''}` }, h('span', { class: 'scale-name' }, `${name} `, h('b', {}, text)),
    h('span', { class: 'scale-line', 'aria-hidden': 'true' }, o.band && h('i', { class: 'scale-band', style: `left:${at(o.band.lo, max)};right:calc(100% - ${at(o.band.hi, max)})` }), o.value !== undefined && h('i', { class: 'scale-dot', style: `left:${at(o.value, max)}` })));
}

export const MARK_ICON: Record<Mark, string> = { right: 'tick', part: 'half', wrong: 'cross', blank: 'dash', self: 'pen' };

/** Mỗi câu một cột: cao theo thời gian đã dùng, vạch ngang là thời gian nên dùng, dấu dưới chân là kết quả. */
export function rhythm(rows: { id: string; mark: Mark; seconds: number; target?: number; label: string; time?: string }[], picked: string | undefined, open: (id: string) => void): HTMLElement {
  const top = Math.max(1, ...rows.map((r) => Math.max(r.seconds, r.target ?? 0)));
  // Ghi số trên mọi cột thì quá dày, nên chỉ ghi ba câu lâu nhất và câu vừa bấm.
  const slowest = [...rows].sort((a, b) => b.seconds - a.seconds).slice(0, 3);
  return h('div', { class: 'rhythm', role: 'group', 'aria-label': 'Từng câu' }, rows.map((r, i) => h('button', { type: 'button', class: `beat mark-${r.mark}${r.id === picked ? ' is-picked' : ''}`, 'data-beat': r.id, 'aria-label': `Câu ${i + 1}: ${r.label}`, title: r.label, onclick: () => open(r.id) },
    h('em', { 'aria-hidden': 'true' }, (slowest.includes(r) || r.id === picked) && r.time),
    h('span', { class: 'beat-col', 'aria-hidden': 'true' }, h('i', { style: `height:${(r.seconds / top) * 100}%` }), r.target !== undefined && h('u', { style: `bottom:${(r.target / top) * 100}%` })), icon(MARK_ICON[r.mark]), h('small', {}, i + 1))));
}
