import type { ChartData, Figure, Plot } from '../engine/exam';
import { h } from './dom';

// Bốn màu đã kiểm tra phân biệt được với người mù màu; luôn đi kèm chú thích và số ghi trên hình.
const COLORS = ['#3f63cf', '#d4691a', '#7a2f8f', '#0d8f7a'];
const NS = 'http://www.w3.org/2000/svg';
const s = (tag: string, attrs: Record<string, string | number>, ...kids: (Node | string)[]) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...kids);
  return el;
};

/** Mốc tròn cho trục đứng, khoảng bốn vạch. */
function ticks(max: number, min: number): number[] {
  const raw = (max - min) / 4 || 1, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw)! * mag;
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; ; v += step) { out.push(+v.toFixed(10)); if (v >= max - 1e-9) return out; }
}

export function chart(c: ChartData, title: string, fmt: (n: number) => string, unitWord = 'Đơn vị'): HTMLElement {
  const W = 560, H = 300, B = 34, T = 22, n = c.x.length;
  const totals = c.x.map((_, i) => c.series.reduce((a, r) => a + r.values[i], 0));
  const all = c.kind === 'stacked' ? totals : c.series.flatMap((r) => r.values);
  const ys = ticks(Math.max(...all, 0), Math.min(...all, 0)), lo = ys[0], hi = ys.at(-1)!;
  const L = 14 + Math.max(...ys.map((t) => fmt(t).length)) * 9.5;
  const y = (v: number) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const slot = (W - L - 8) / n, cx = (i: number) => L + slot * (i + 0.5);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${title}. ${c.series.map((r) => `${r.name}: ${r.values.map((v, i) => `${c.x[i]} ${fmt(v)}`).join('; ')}`).join('. ')}. ${unitWord} ${c.unit}.` });
  for (const t of ys) svg.append(s('line', { x1: L, x2: W - 8, y1: y(t), y2: y(t), class: t === 0 ? 'axis' : 'grid' }), s('text', { x: L - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'tick' }, fmt(t)));
  c.x.forEach((t, i) => svg.append(s('text', { x: cx(i), y: H - 10, 'text-anchor': 'middle', class: 'cat' }, t)));

  // Đường nhiều điểm: số xếp thành lưới phía trên, vì ghi trên hình sẽ chồng lên nhau.
  const tight = c.series.length === 1 && n > 8;
  const label = (x: number, at: number, v: number, cls = 'val') => svg.append(s('text', { x, y: at, 'text-anchor': 'middle', class: cls }, fmt(v)));
  if (c.kind === 'bar') {
    const w = Math.min(46, (slot * 0.76) / c.series.length);
    c.series.forEach((r, k) => r.values.forEach((v, i) => {
      const x = cx(i) + (k - c.series.length / 2) * w, top = Math.min(y(v), y(0));
      svg.append(s('rect', { x: x + 1, y: top, width: w - 2, height: Math.max(1, Math.abs(y(v) - y(0))), rx: 3, fill: COLORS[k % 4] }));
      label(x + w / 2, v < 0 ? y(v) + 15 : top - 5, v);
    }));
  } else if (c.kind === 'stacked') {
    const w = Math.min(64, slot * 0.66);
    c.x.forEach((_, i) => {
      let base = 0;
      c.series.forEach((r, k) => {
        const v = r.values[i], y1 = y(base + v), ht = y(base) - y1;
        svg.append(s('rect', { x: cx(i) - w / 2, y: y1 + 1, width: w, height: Math.max(0, ht - 2), fill: COLORS[k % 4] }));
        if (ht >= 15) label(cx(i), y1 + ht / 2 + 5, v, 'val on');
        base += v;
      });
      label(cx(i), y(base) - 5, base);
    });
  } else {
    c.series.forEach((r, k) => {
      svg.append(s('polyline', { points: r.values.map((v, i) => `${cx(i)},${y(v)}`).join(' '), fill: 'none', stroke: COLORS[k % 4], 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
      r.values.forEach((v, i) => {
        svg.append(s('circle', { cx: cx(i), cy: y(v), r: 4.5, fill: COLORS[k % 4], stroke: '#fff', 'stroke-width': 2 }));
        // Số nằm về phía không có đường nào khác ở gần.
        const crowdedAbove = c.series.some((o, j) => j !== k && y(o.values[i]) < y(v) && y(v) - y(o.values[i]) < 34);
        if (!tight) label(cx(i), y(v) + (crowdedAbove ? 21 : -10), v);
      });
    });
  }
  return h('figure', { class: 'chart-box' },
    c.series.length > 1 && h('ul', { class: 'legend' }, c.series.map((r, k) => h('li', {}, h('i', { style: `background:${COLORS[k % 4]}` }), r.name))),
    h('figcaption', { class: 'fine' }, c.series.length === 1 ? `${c.series[0].name}, ${unitWord.toLowerCase()}: ${c.unit}` : `${unitWord}: ${c.unit}`),
    tight && h('dl', { class: 'chart-values' }, c.series[0].values.map((v, i) => h('div', {}, h('dt', {}, c.x[i]), h('dd', {}, fmt(v))))),
    svg as unknown as Node);
}

/** Vẽ một dãy số theo kiểu người chơi chọn. */
export function plot(kind: Plot, labels: string[], values: number[], unit: string, title: string, fmt: (n: number) => string): HTMLElement {
  if (kind !== 'pie') return chart({ kind, x: labels, series: [{ name: title, values }], unit }, title, fmt);
  const sum = values.reduce((a, v) => a + Math.max(0, v), 0) || 1, at = (t: number) => `${100 + 92 * Math.sin(t * 2 * Math.PI)} ${100 - 92 * Math.cos(t * 2 * Math.PI)}`;
  // Miếng cuối nằm cạnh miếng đầu nên không được trùng màu.
  const color = (i: number) => COLORS[i === values.length - 1 && i % 4 === 0 && i ? 1 : i % 4];
  const svg = s('svg', { viewBox: '0 0 200 200', class: 'chart pie', role: 'img', 'aria-label': `${title}. ${labels.map((l, i) => `${l} ${fmt(values[i])}`).join('; ')}. Đơn vị ${unit}.` });
  let from = 0;
  values.forEach((v, i) => {
    const part = Math.max(0, v) / sum;
    if (part >= 1 - 1e-9) svg.append(s('circle', { cx: 100, cy: 100, r: 92, fill: color(i) }));
    else if (part > 0) svg.append(s('path', { d: `M100 100L${at(from)}A92 92 0 ${part > 0.5 ? 1 : 0} 1 ${at(from + part)}Z`, fill: color(i), stroke: '#fff', 'stroke-width': 2 }));
    from += part;
  });
  return h('figure', { class: 'chart-box' }, h('figcaption', { class: 'fine' }, `${title}, đơn vị: ${unit}`), svg as unknown as Node,
    h('ul', { class: 'legend' }, labels.map((l, i) => h('li', {}, h('i', { style: `background:${color(i)}` }), `${l}: ${fmt(values[i])}`))));
}

const FILL: Record<string, string> = { solid: '#12292b', empty: '#fff', half: 'url(#half)' };
const NAMES = { circle: 'tròn', square: 'vuông', triangle: 'tam giác', diamond: 'thoi', arrow: 'mũi tên' };
const TONE = { solid: 'đặc', empty: 'rỗng', half: 'nửa' };

/** Một ô hình trong câu quy luật; null là ô dấu hỏi. */
export function figure(f: Figure | null, name: string): HTMLElement {
  if (!f) return h('span', { class: 'fig fig-ask', role: 'img', 'aria-label': `${name}: ô cần tìm` }, '?');
  const rows = f.cells.length, cols = Math.max(...f.cells.map((r) => r.length)), size = 100 / Math.max(rows, cols);
  const words = f.cells.flat().map((c) => (c ? `${NAMES[c.shape]} ${TONE[c.fill]}${c.turn ? ` xoay ${c.turn} độ` : ''}${c.size === 1 ? ' nhỏ' : ''}` : 'trống')).join(', ');
  const svg = s('svg', { viewBox: '-4 -4 108 108', role: 'img', 'aria-label': `${name}: ${words}` },
    s('defs', {}, s('linearGradient', { id: 'half' }, s('stop', { offset: '50%', 'stop-color': '#12292b' }), s('stop', { offset: '50%', 'stop-color': '#fff' }))));
  f.cells.forEach((row, r) => row.forEach((c, k) => {
    if (!c) return;
    const x = (k + 0.5) * size + (100 - cols * size) / 2, y = (r + 0.5) * size + (100 - rows * size) / 2, q = size * (c.size === 1 ? 0.22 : 0.36);
    const paint = { fill: FILL[c.fill], stroke: '#12292b', 'stroke-width': 3, 'stroke-linejoin': 'round', transform: `translate(${x} ${y}) rotate(${c.turn ?? 0})` };
    const poly = (p: number[][]) => s('polygon', { ...paint, points: p.map(([a, b]) => `${a * q},${b * q}`).join(' ') });
    svg.append(c.shape === 'circle' ? s('circle', { ...paint, r: q }) : c.shape === 'square' ? s('rect', { ...paint, x: -q, y: -q, width: q * 2, height: q * 2 })
      : c.shape === 'triangle' ? poly([[0, -1], [1, 0.85], [-1, 0.85]]) : c.shape === 'diamond' ? poly([[0, -1.15], [1.15, 0], [0, 1.15], [-1.15, 0]])
        : poly([[0, -1.1], [0.95, 0], [0.35, 0], [0.35, 1.1], [-0.35, 1.1], [-0.35, 0], [-0.95, 0]]));
  }));
  return h('span', { class: 'fig' }, svg as unknown as Node);
}
