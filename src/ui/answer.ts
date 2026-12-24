import { calculate } from '../engine/calculator';
import { bestBlend, PLOTS, shownOptions, tagsOf, wordsIn, type Blank, type BlendItem, type ChartQ, type Choice, type Exam, type ExamAnswer, type ExamQuestion, type Exhibit, type Figure, type FillQ, type PartQ, type PartsQ, type Plot, type SiteQ, type Sitting } from '../engine/exam';
import { sitePool } from '../engine/site';
import { parseLocal } from '../engine/number';
import { chart, figure, plot } from './chart';
import { h } from './dom';
import { scale } from './gauge';
import { icon } from './icons';

export const spell = (sec: number) => (sec < 60 ? `${sec} giây` : `${Math.floor(sec / 60)} phút${sec % 60 ? ` ${sec % 60} giây` : ''}`);
export const numbers = (e: Exam) => (n: number) => n.toLocaleString(e.lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 6 });
/** Số kèm đơn vị; phần trăm viết liền. */
export const withUnit = (value: string, unit?: string) => (unit ? `${value}${unit.startsWith('%') ? '' : ' '}${unit}` : value);

const letter = (i: number) => String.fromCharCode(97 + i);

/** Chỗ dùng chung của các ô trả lời trên một màn. */
export interface AnswerContext {
  e: Exam; s: Sitting;
  /** Chữ đang gõ trong từng ô số, giữ nguyên cách viết của người chơi. */
  texts: Record<string, string>;
  /** Màn chỉ có một câu. */
  solo: boolean;
}

function numberInput(c: AnswerContext, key: string, value: number | undefined, unit: string, label: string, on: (v: number | null) => void, negative?: boolean): HTMLElement {
  const main = c.solo && label === 'prompt', named = label.startsWith('prompt');
  const text = (c.texts[key] ??= value === undefined ? '' : numbers(c.e)(value));
  const input = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', id: main ? 'calc-input' : undefined, 'data-key': main ? 'calc' : key, value: text, 'aria-labelledby': named ? label : undefined, 'aria-label': named ? undefined : label, 'aria-describedby': main ? 'need' : undefined, placeholder: 'Số',
    oninput: () => { c.texts[key] = input.value; const v = parseLocal(input.value, c.e.lang); input.toggleAttribute('aria-invalid', v === null && !!input.value.trim()); on(v); },
    onkeydown: (ev: KeyboardEvent) => { if (main && ev.key === 'Enter') { ev.preventDefault(); document.querySelector<HTMLButtonElement>('#go')?.click(); } } });
  return h('span', { class: main ? 'calc' : 'calc calc-small' }, negative && h('button', { type: 'button', class: 'ghost', 'aria-label': 'Đổi dấu âm dương', onclick: () => { input.value = /^\s*[-−]/.test(input.value) ? input.value.replace(/^\s*[-−]/, '') : `-${input.value}`; input.dispatchEvent(new Event('input')); input.focus(); } }, '±'), input, unit && h('span', {}, unit));
}

/** Các ô chọn nhiều; có giới hạn thì khoá những ô còn lại khi đã đủ. */
export function pickBoxes(items: { id: string; body: (Node | string)[] }[], key: string, limit: number | undefined, now: string[], label: string, on: (picks: string[]) => void): HTMLElement {
  const picks = new Set(now);
  const boxes = items.map((i) => h('input', { type: 'checkbox', checked: picks.has(i.id), 'data-key': `${key}-${i.id}`, onchange: (ev: Event) => { if ((ev.target as HTMLInputElement).checked) picks.add(i.id); else picks.delete(i.id); lock(); on([...picks]); } }));
  const lock = () => boxes.forEach((b) => (b.disabled = !!limit && !b.checked && picks.size >= limit));
  lock();
  return h('div', { class: 'options', role: 'group', 'aria-labelledby': label }, items.map((i, k) => h('label', { class: 'option' }, boxes[k], h('span', {}, i.body))));
}

export const goalList = (q: { goals: { stat: string; lo: number; hi: number }[]; needTag?: string; avoidTag?: string }, nf: (n: number) => string) =>
  h('ul', {}, q.goals.map((g) => h('li', {}, `${g.stat} ${nf(g.lo)} đến ${nf(g.hi)}`)), q.needTag && h('li', {}, `Có ${q.needTag}`), q.avoidTag && h('li', {}, `Không ${q.avoidTag}`));

/** Yêu cầu của địa điểm dưới dạng thang 1 đến 10, dải đậm là khoảng cần đạt. */
export const goalScales = (q: { goals: { stat: string; lo: number; hi: number }[]; needTag?: string; avoidTag?: string }, nf: (n: number) => string) =>
  h('div', { class: 'goal-scales' }, h('div', { class: 'scales' }, q.goals.map((g) => scale(g.stat, `${nf(g.lo)}–${nf(g.hi)}`, { band: g }))),
    (q.needTag || q.avoidTag) && h('div', { class: 'goal-tags' }, q.needTag && h('span', { class: 'tag-need' }, icon('tick'), `Có ${q.needTag}`), q.avoidTag && h('span', { class: 'tag-avoid' }, icon('cross'), `Không ${q.avoidTag}`)));

/** Lớp tô nổi cho một đặc điểm của thẻ; value là chỉ số của thẻ, bỏ trống khi là đặc tính. */
export type Highlight = (name: string, value?: number) => string | false;

/** Bảng thẻ, có ô chọn khi truyền "on". */
export function pickTable(items: BlendItem[], stats: string[], limit: number, now: string[], key: string, nf: (n: number) => string, on?: (picks: string[]) => void, lit: Highlight = () => false): HTMLElement {
  const picks = new Set(now), tagged = items.some((i) => tagsOf(i).length);
  const boxes = items.map((i) => h('input', { type: 'checkbox', checked: picks.has(i.id), 'data-key': `${key}-${i.id}`, onchange: (ev: Event) => { if ((ev.target as HTMLInputElement).checked) picks.add(i.id); else picks.delete(i.id); lock(); on?.([...picks]); } }));
  const lock = () => boxes.forEach((b) => (b.disabled = !b.checked && picks.size >= limit));
  lock();
  const name = (i: BlendItem) => h('span', {}, i.name, tagged && h('small', {}, tagsOf(i).length ? tagsOf(i).flatMap((t, k) => [k ? ', ' : '', h('span', { class: lit(t) }, t)]) : 'Không đặc điểm'));
  return h('div', { class: 'table-wrap', tabindex: '0', role: 'group', 'aria-label': 'Các lựa chọn' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Tên'), stats.map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', {}, items.map((i, k) => h('tr', {}, h('th', { scope: 'row' }, on ? h('label', { class: 'blend-pick' }, boxes[k], name(i)) : h('div', { class: 'blend-pick' }, name(i))), stats.map((t) => h('td', { class: lit(t, i.stats[t] ?? 0) }, nf(i.stats[t] ?? 0))))))));
}

export function answerInputs(c: AnswerContext, q: ExamQuestion | PartQ, a: ExamAnswer | undefined, set: (a: ExamAnswer | undefined) => void, key = q.id): HTMLElement {
  const { e, s, solo } = c, prompt = solo && key === q.id ? 'prompt' : `prompt-${key}`;
  const option = (type: string, id: string, checked: boolean, body: (Node | string)[], on: (el: HTMLInputElement) => void) => h('label', { class: 'option' },
    h('input', { type, name: key, checked, 'data-key': `${key}-${id}`, onchange: (ev: Event) => on(ev.target as HTMLInputElement) }), h('span', {}, body));
  const body = (o: Choice) => (o.figure ? [figure(o.figure, nameOf(s, q, o)), nameOf(s, q, o)] : [o.text]);
  const group = (cls: string, role: string, ...kids: Node[]) => h('div', { class: cls, role, 'aria-labelledby': prompt }, kids);
  switch (q.kind) {
    case 'single':
      return group(`options${q.options.some((o) => o.figure) ? ' options-fig' : ''}`, 'radiogroup', ...shownOptions(s, q).map((o) => option('radio', o.id, a?.kind === 'single' && a.pick === o.id, body(o), () => set({ kind: 'single', pick: o.id }))));
    case 'multi': {
      return pickBoxes(shownOptions(s, q).map((o) => ({ id: o.id, body: body(o) })), key, q.pick, a?.kind === 'multi' ? a.picks : [], prompt, (picks) => set(picks.length ? { kind: 'multi', picks } : undefined));
    }
    case 'number': {
      return numberInput(c, key, a?.kind === 'number' ? a.value : undefined, q.unit, prompt, (value) => set(value === null ? undefined : { kind: 'number', value }), q.allowNegative);
    }
    case 'judge': {
      const cur: { most?: string; least?: string } = a?.kind === 'judge' ? { most: a.most, least: a.least } : {};
      const side = (id: string, k: 'most' | 'least', name: string) => h('label', { class: `bin judge-${k}` }, h('input', { type: 'radio', name: `${key}-${k}`, checked: cur[k] === id, 'data-key': `${k}-${id}`, onchange: () => {
        const other = k === 'most' ? 'least' : 'most';
        cur[k] = id;
        // Một cách không thể vừa tốt nhất vừa kém nhất.
        if (cur[other] === id) { cur[other] = undefined; document.querySelector<HTMLInputElement>(`[data-key="${other}-${id}"]`)!.checked = false; }
        set({ kind: 'judge', ...cur });
      } }), name);
      return group('judge', 'group', ...shownOptions(s, q).map((o) => h('fieldset', { class: 'statement' }, h('legend', {}, o.text), h('div', { class: 'bins bins-2' }, side(o.id, 'most', 'Hiệu quả nhất'), side(o.id, 'least', 'Kém nhất')))));
    }
    case 'rank': {
      let picks = a?.kind === 'rank' ? [...a.picks] : [];
      const shown = shownOptions(s, q), list = shown.map((o) => h('button', { type: 'button', class: 'rank-item', 'data-key': `rank-${o.id}`, onclick: () => { picks = picks.includes(o.id) ? picks.filter((x) => x !== o.id) : picks.length < q.answer.length ? [...picks, o.id] : picks; draw(); set(picks.length ? { kind: 'rank', picks } : undefined); } }, h('b', {}), h('span', {}, o.text)));
      const draw = () => shown.forEach((o, i) => { const n = picks.indexOf(o.id) + 1; list[i].querySelector('b')!.textContent = n ? String(n) : ''; list[i].classList.toggle('is-in', n > 0); list[i].setAttribute('aria-label', `${o.text}, ${n ? `hạng ${n}` : 'chưa xếp'}`); });
      draw();
      return group('options', 'group', ...list);
    }
    case 'blend': {
      const nf = numbers(e);
      return h('div', { class: 'blend' },
        h('div', { class: 'goals' }, h('p', {}, `Trung bình của ${q.pick} thứ đã chọn:`), goalList(q, nf)),
        pickTable(q.items, q.goals.map((g) => g.stat), q.pick, a?.kind === 'blend' ? a.picks : [], key, nf, (picks) => set(picks.length ? { kind: 'blend', picks } : undefined)));
    }
    case 'write': case 'short': {
      const short = q.kind === 'short', count = h('b', { class: 'words' });
      const tell = () => { const n = wordsIn(box.value); count.textContent = `${n}/${q.maxWords} từ`; count.classList.toggle('is-over', n > q.maxWords!); };
      const box: HTMLTextAreaElement = h('textarea', { id: solo ? 'write' : undefined, rows: short ? 3 : 7, 'data-key': `${key}-write`, 'aria-labelledby': prompt, placeholder: short ? 'Viết thật ngắn' : 'Viết như đang nói với người ra quyết định', oninput: () => { if (q.maxWords) tell(); set(box.value.trim() ? { kind: q.kind, text: box.value, ticks: [] } : undefined); } });
      box.value = a?.kind === q.kind ? a.text : '';
      if (q.maxWords) tell();
      return h('div', { class: 'write' }, box, q.maxWords ? count : null, !short && talkTimer(q.seconds ?? 60), h('p', { class: 'fine' }, `${!short && q.seconds ? `Nên gói trong ${spell(q.seconds)}. ` : ''}Phần này bạn tự chấm sau khi nộp, không tính vào điểm.`));
    }
    case 'parts': {
      const parts = { ...(a?.kind === 'parts' ? a.parts : {}) };
      return h('div', { class: 'parts' }, q.parts.map((p, i) => h('section', { class: 'part-q', 'data-part': p.id }, h('h2', { id: `prompt-${key}.${p.id}` }, `${letter(i)}) ${p.text}`),
        answerInputs(c, p, parts[p.id], (x) => { if (x) parts[p.id] = x; else delete parts[p.id]; set(Object.keys(parts).length ? { kind: 'parts', parts: { ...parts } } : undefined); }, `${key}.${p.id}`))));
    }
    case 'fill': {
      const blanks = { ...(a?.kind === 'fill' ? a.blanks : {}) };
      const put = (id: string, v: number | null) => { if (v === null) delete blanks[id]; else blanks[id] = v; set(Object.keys(blanks).length ? { kind: 'fill', blanks: { ...blanks } } : undefined); };
      return h('div', { class: 'fill', role: 'group', 'aria-label': 'Đoạn văn cần điền' }, q.text.split(/\{\{(.+?)\}\}/).map((t, i) => {
        if (i % 2 === 0) return h('span', {}, t);
        const b = q.blanks[t], name = `Chỗ trống ${(i + 1) / 2}`;
        if (b.kind === 'number') return numberInput(c, `${key}.${t}`, blanks[t], '', name, (v) => put(t, v));
        const pick = h('select', { 'data-key': `${key}.${t}`, 'aria-label': name, onchange: () => put(t, pick.value === '' ? null : Number(pick.value)) }, h('option', { value: '' }, 'Chọn'), b.options.map((o, k) => h('option', { value: String(k) }, o)));
        pick.value = blanks[t] === undefined ? '' : String(blanks[t]);
        return pick;
      }));
    }
    case 'chart': {
      const cur: { plot?: Plot; values: (number | null)[] } = a?.kind === 'chart' ? { plot: a.plot, values: [...a.values] } : { values: q.points.map(() => null) };
      const preview = h('div', { class: 'preview' });
      const draw = () => preview.replaceChildren(cur.plot && cur.values.some((v) => v !== null) ? plot(cur.plot, q.points.map((p) => p.label), cur.values.map((v) => v ?? 0), q.unit, 'Biểu đồ của bạn', numbers(e)) : h('p', { class: 'fine' }, 'Biểu đồ hiện ở đây khi đã chọn kiểu và nhập số.'));
      const push = () => { draw(); set({ kind: 'chart', plot: cur.plot, values: [...cur.values] }); };
      draw();
      return h('div', { class: 'plotter' },
        h('div', { class: `bins bins-${q.types.length}`, role: 'radiogroup', 'aria-label': 'Kiểu biểu đồ' }, q.types.map((t) => h('label', { class: 'bin' }, h('input', { type: 'radio', name: `${key}-plot`, checked: cur.plot === t, 'data-key': `${key}-${t}`, onchange: () => { cur.plot = t; push(); } }), PLOTS[t]))),
        h('div', { class: 'plot-values' }, q.points.map((p, i) => h('div', { class: 'plot-value' }, h('span', { id: `prompt-${key}.${i}` }, p.label), numberInput(c, `${key}.${i}`, cur.values[i] ?? undefined, q.unit, `prompt-${key}.${i}`, (v) => { cur.values[i] = v; push(); })))),
        preview);
    }
    case 'site': throw new Error('Địa điểm có màn riêng');
  }
}

/** Lựa chọn bằng hình thường không có chữ, nên gọi theo thứ tự: Hình A, Hình B. */
export const nameOf = (s: Sitting, q: ExamQuestion | PartQ, o: { id: string; text: string }) => o.text || `Hình ${String.fromCharCode(65 + shownOptions(s, q).findIndex((x) => x.id === o.id))}`;

export function answerText(e: Exam, s: Sitting, q: ExamQuestion | PartQ, a: ExamAnswer | undefined): string {
  if (!a) return 'Bỏ trống';
  const name = (id?: string) => ('options' in q ? q.options : q.kind === 'blend' ? q.items.map((i) => ({ id: i.id, text: i.name })) : []).filter((o) => o.id === id).map((o) => nameOf(s, q, o))[0] ?? 'bỏ trống';
  switch (a.kind) {
    case 'single': return name(a.pick);
    case 'multi': case 'blend': return a.picks.map(name).join('; ');
    case 'rank': return a.picks.map((p, i) => `${i + 1}. ${name(p)}`).join('  ');
    case 'number': return `${numbers(e)(a.value)} ${(q as { unit: string }).unit}`;
    case 'judge': return `Hiệu quả nhất: ${name(a.most)}. Kém nhất: ${name(a.least)}`;
    case 'write': case 'short': return a.text;
    case 'parts': return (q as PartsQ).parts.map((p, i) => `${letter(i)}) ${answerText(e, s, p, a.parts[p.id])}`).join('  ');
    case 'fill': return Object.entries((q as FillQ).blanks).map(([id, b], i) => `(${i + 1}) ${blankText(e, b, a.blanks[id])}`).join('  ');
    case 'chart': return `${a.plot ? PLOTS[a.plot] : 'Chưa chọn kiểu'}: ${(q as ChartQ).points.map((p, i) => `${p.label} ${a.values[i] === null || a.values[i] === undefined ? 'bỏ trống' : numbers(e)(a.values[i])}`).join('; ')}`;
    case 'site': return a.picks.length ? sitePool(q as SiteQ, a.pool).filter((i) => a.picks.includes(i.id)).map((i) => i.name).join('; ') : 'Chưa chọn nhóm nào';
  }
}

const blankText = (e: Exam, b: Blank, v: number | undefined) => (v === undefined ? 'bỏ trống' : b.kind === 'number' ? withUnit(numbers(e)(v), b.unit) : b.options[v]);

export function keyText(e: Exam, s: Sitting, q: ExamQuestion | PartQ): string {
  switch (q.kind) {
    case 'single': return answerText(e, s, q, { kind: 'single', pick: q.answer });
    case 'multi': return answerText(e, s, q, { kind: 'multi', picks: q.answer });
    case 'rank': return answerText(e, s, q, { kind: 'rank', picks: q.answer });
    case 'number': return answerText(e, s, q, { kind: 'number', value: q.answer });
    case 'blend': return `${answerText(e, s, q, { kind: 'blend', picks: bestBlend(q).picks })} (có thể có tổ hợp khác cũng đạt)`;
    case 'judge': { const by = [...q.options].sort((a, b) => b.value - a.value); return answerText(e, s, q, { kind: 'judge', most: by[0].id, least: by.at(-1)!.id }); }
    case 'write': case 'short': return q.sample;
    case 'parts': return q.parts.map((p, i) => `${letter(i)}) ${keyText(e, s, p)}`).join('  ');
    case 'fill': return Object.values(q.blanks).map((b, i) => `(${i + 1}) ${blankText(e, b, b.answer)}`).join('  ');
    case 'chart': return answerText(e, s, q, { kind: 'chart', plot: q.answer, values: q.points.map((p) => p.answer) });
    case 'site': return answerText(e, s, q, { kind: 'site', step: 0, focus: [], ranges: {}, sort: {}, pool: q.bestPath.rounds, picks: q.bestPath.picks });
  }
}

/** Câu hỏi có chuỗi cần soát đứng sau một dòng trống: giữ từng dòng, chữ đều nét. */
export function strings(text: string): (Node | string)[] {
  const at = text.indexOf('\n\n');
  if (at < 0) return [text];
  const line = (t: string) => { const m = /^(Original|Copy): (.*)$/.exec(t); return h('span', { class: 'string', translate: 'no' }, m ? [h('small', {}, `${m[1]}: `), m[2]] : t); };
  return [text.slice(0, at), '\n', h('span', { class: 'strings' }, text.slice(at + 2).split('\n').flatMap((t) => [line(t), '\n']))];
}

/** Hai nhóm hình và hình mới, luôn hiện cùng lúc để so được. */
export function figureSets(x: NonNullable<ExamQuestion['sets']>): HTMLElement {
  const row = (name: string, cls: string, list: Figure[]) => h('div', { class: `set ${cls}`, role: 'group', 'aria-label': name }, h('h3', {}, name), h('div', { class: 'set-row' }, list.map((f, i) => figure(f, list.length > 1 ? `${name}, hình ${i + 1}` : name))));
  return h('div', { class: 'sets' }, row('Set A', 'set-a', x.a), row('Set B', 'set-b', x.b), row('New box', 'set-new', [x.item]));
}

/** "swap" cho phép thay nội dung một ô của bảng, dùng cho dữ kiện ghi được vào sổ. */
export function exhibit(e: Exam, x: Exhibit, swap?: (row: number, column: number, text: string) => Node | null): HTMLElement {
  const nf = numbers(e), cell = (c: string | number) => (typeof c === 'number' ? nf(c) : c);
  return h('article', { class: 'exhibit', 'data-exhibit': x.id }, h('h3', {}, x.title), (x.text ?? []).map((t) => h('p', {}, t)),
    x.table && h('div', { class: 'table-wrap', tabindex: '0', role: 'group', 'aria-label': x.title }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, x.table.columns.map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', {}, x.table.rows.map((r, n) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, swap?.(n, i, cell(c)) ?? cell(c)))))))),
    x.chart && chart(x.chart, x.title, nf, e.lang === 'en' ? 'Unit' : 'Đơn vị'),
    x.figures && h('div', { class: `figs${x.figures.length === 1 ? ' figs-one' : ''}${x.perRow ? ' figs-rows' : ''}`, style: `--n:${x.perRow ?? x.figures.length}` }, x.figures.map((f, i) => figure(f, `Hình ${i + 1}`))),
    x.note && h('p', { class: 'fine' }, x.note));
}

/** "save" thêm nút ghi kết quả vào sổ. */
export function calculatorBox(e: Exam, save?: (value: number, text: string) => void): { el: HTMLElement; insert(text: string): void } {
  const out = h('output', {}, '');
  const show = () => { const v = calculate(input.value, e.lang); out.textContent = v === null ? '' : `= ${numbers(e)(v)}`; };
  const input = h('input', { type: 'text', inputmode: 'text', autocomplete: 'off', 'aria-label': 'Phép tính', placeholder: 'Ví dụ 1200*0,15', oninput: show });
  const add = (t: string) => { const at = input.selectionStart ?? input.value.length; input.value = input.value.slice(0, at) + t + input.value.slice(input.selectionEnd ?? at); input.setSelectionRange(at + t.length, at + t.length); input.focus(); show(); };
  const el = h('details', { class: 'notebook calculator' }, h('summary', {}, 'Máy tính'), h('div', { class: 'calculator-row' }, input, out),
    h('div', { class: 'calculator-keys' }, ['+', '−', '×', '÷', '(', ')'].map((k) => h('button', { type: 'button', class: 'ghost', 'aria-label': k, onclick: () => add(k) }, k)), save && h('button', { type: 'button', class: 'ghost', 'data-key': 'calc-save', onclick: () => { const v = calculate(input.value, e.lang); if (v !== null) save(v, input.value); } }, 'Ghi vào sổ'), h('button', { type: 'button', class: 'ghost', onclick: () => { input.value = ''; show(); input.focus(); } }, 'Xoá')));
  return { el, insert: (t) => { el.open = true; add(t); } };
}

/** Đồng hồ nhỏ để tập nói, không ảnh hưởng tới giờ của phần thi. */
function talkTimer(seconds: number): HTMLElement {
  const name = `Tập nói ${seconds} giây, không ghi âm`;
  let id = 0;
  const btn = h('button', { type: 'button', class: 'ghost', 'data-key': 'talk', onclick: () => {
    if (id) { clearInterval(id); id = 0; btn.textContent = name; return; }
    const end = Date.now() + seconds * 1000;
    const show = () => {
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0 || !btn.isConnected) { clearInterval(id); id = 0; btn.textContent = `Hết ${seconds} giây, bấm để nói lại`; } else btn.textContent = `Đang nói, còn ${left} giây`;
    };
    id = window.setInterval(show, 250);
    show();
  } }, name);
  return btn;
}
