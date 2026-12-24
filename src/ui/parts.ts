import type { Line, Mission } from '../engine/types';
import { avatar } from './avatar';
import { h } from './dom';

export const fmt = (n: number) => n.toLocaleString('vi-VN');
export const withUnit = (n: number, unit: string) => `${fmt(n)}${unit === '%' ? '' : ' '}${unit}`;

export function dataTable(head: string[] | null, rows: string[][]): HTMLElement {
  return h('div', { class: 'table-wrap', tabindex: '0', role: 'group', 'aria-label': 'Bảng số liệu' }, h('table', {}, head && h('thead', {}, h('tr', {}, head.map((c) => h('th', { scope: 'col' }, c)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, c)))))));
}

/** Một người nói nhiều câu liền nhau thì chỉ hiện tên và chân dung một lần. */
export function dialogue(m: Mission, lines: Line[]): HTMLElement[] {
  const turns: { who: string; texts: string[] }[] = [];
  for (const l of lines) {
    const last = turns.at(-1);
    if (last?.who === l.who) last.texts.push(l.text); else turns.push({ who: l.who, texts: [l.text] });
  }
  return turns.map((t) => {
    const c = m.characters.find((x) => x.id === t.who);
    return h('div', { class: 'line' }, avatar(t.who), h('div', {}, h('p', { class: 'line-who' }, c?.name ?? t.who, h('span', {}, c ? ` ${c.role}` : '')), t.texts.map((x) => h('p', { class: 'line-text' }, x))));
  });
}

/** Ô nhập số dùng chung cho nhiệm vụ và phần luyện nhanh. */
export function numberBox(o: { value: string; unit: string; allowNegative?: boolean; onInput: (v: string) => void; onEnter: () => void }): HTMLElement {
  const input = h('input', {
    type: 'text', inputmode: 'decimal', autocomplete: 'off', id: 'calc-input', 'data-key': 'calc', value: o.value, 'aria-labelledby': 'prompt', placeholder: 'Số',
    oninput: () => o.onInput(input.value),
    onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') o.onEnter(); },
  });
  return h('div', { class: 'calc' },
    // Bàn phím số trên điện thoại thường không có dấu trừ.
    o.allowNegative && h('button', { type: 'button', class: 'ghost', 'aria-label': 'Đổi dấu âm dương', onclick: () => { input.value = /^\s*[-−]/.test(input.value) ? input.value.replace(/^\s*[-−]/, '') : `-${input.value}`; o.onInput(input.value); input.focus(); } }, '±'),
    input, h('span', {}, o.unit));
}
