import type { Exam, ExamAnswer, ExamQuestion, Fact, JournalEntry, Sitting } from '../engine/exam';
import { questionOf } from '../engine/exam';
import { dropNote, factsOf, missedFacts, moveNote, noteFact, noteResult, stateOf, strayNotes, type StudySection } from '../engine/study';
import { answerInputs, calculatorBox, exhibit, numbers, withUnit, type AnswerContext } from './answer';
import { h } from './dom';

const valueOf = (e: Exam, x: { value: number | string }) => (typeof x.value === 'number' ? numbers(e)(x.value) : x.value);
const MARK = /\{\{(.+?)\}\}/;

export interface StudyHost { save(): void; set(q: ExamQuestion, a: ExamAnswer | undefined): void }

/** Tài liệu của phần nghiên cứu. Có "tap" thì mỗi dữ kiện là một nút ghi vào sổ, kéo thả cũng được. */
export function documents(e: Exam, sec: StudySection, noted: (id: string) => boolean = () => false, tap?: (f: Fact) => void): Node[] {
  return sec.study.blocks.map((b) => {
    const fact = (f: Fact | undefined, shown?: string): Node | null => {
      if (!f) return null;
      const text = shown ?? withUnit(valueOf(e, f), f.unit);
      return tap ? h('button', { type: 'button', class: 'fact', draggable: 'true', 'data-fact': f.id, 'aria-pressed': String(noted(f.id)), 'aria-label': `${f.label}: ${withUnit(valueOf(e, f), f.unit)}. Ghi vào sổ`, onclick: () => tap(f), ondragstart: (ev: DragEvent) => ev.dataTransfer?.setData('text/plain', f.id) }, text) : document.createTextNode(text);
    };
    const x = e.exhibits.find((d) => d.id === b.exhibit);
    return h('section', { class: 'doc', 'data-block': b.id }, h('h2', {}, b.title),
      (b.text ?? []).map((t) => h('p', {}, t.split(MARK).map((part, i) => (i % 2 ? fact(b.facts.find((f) => f.id === part)) ?? part : part)))),
      x && exhibit(e, x, (row, col, text) => fact(b.facts.find((f) => f.cell?.[0] === row && f.cell[1] === col), text)));
  });
}

/** Sổ ghi và máy tính, dùng chung cho ba bước đầu. */
function journal(e: Exam, s: Sitting, sec: StudySection, o: StudyHost): { el: HTMLElement; toggle(f: Fact): void } {
  const st = stateOf(s, sec), list = h('ol', { class: 'notes' }), summary = h('summary', {}), said = h('p', { class: 'sr', role: 'status' });
  const empty = st.stage === 'investigate' ? 'Chưa có gì. Bấm vào con số trong tài liệu, hoặc kéo nó vào đây.' : st.stage === 'analysis' ? 'Chưa có gì. Muốn ghi con số từ tài liệu thì bấm lại bước Tìm dữ kiện ở trên.' : 'Chưa có gì. Tài liệu đã khoá nên không ghi thêm con số từ đó được.';
  const calc = calculatorBox(e, sec.calculator ? (v, text) => { noteResult(st, text.trim().slice(0, 40), v); changed('Đã ghi kết quả vào sổ.'); } : undefined);
  const changed = (text = '') => { o.save(); draw(); said.textContent = text; document.querySelectorAll<HTMLElement>('[data-fact]').forEach((b) => b.setAttribute('aria-pressed', String(st.journal.some((x) => x.id === b.dataset.fact)))); };
  const act = (key: string, label: string, text: string, x: JournalEntry, on: () => void, off = false) => h('button', { type: 'button', class: 'nudge', 'data-key': `${key}-${x.id}`, 'aria-label': `${label}: ${x.label}`, disabled: off, onclick: () => { on(); const id = `${key}-${x.id}`; changed(); document.querySelector<HTMLElement>(`[data-key="${CSS.escape(id)}"]`)?.focus(); } }, text);
  const draw = () => {
    summary.textContent = `Sổ ghi (${st.journal.length})`;
    list.replaceChildren(...st.journal.map((x, i) => {
      const name = h('input', { type: 'text', value: x.label, 'aria-label': 'Tên mục ghi', 'data-key': `ten-${x.id}`, oninput: () => { x.label = name.value; o.save(); } });
      return h('li', { 'data-note': x.id }, name, h('div', { class: 'note-row' },
        h('button', { type: 'button', class: 'fact', 'aria-label': `Đưa ${valueOf(e, x)} vào máy tính`, disabled: typeof x.value !== 'number' || !sec.calculator, onclick: () => calc.insert(valueOf(e, x)) }, withUnit(valueOf(e, x), x.unit)),
        act('len', 'Đưa lên', '↑', x, () => moveNote(st, x.id, i - 1), i === 0), act('xuong', 'Đưa xuống', '↓', x, () => moveNote(st, x.id, i + 1), i === st.journal.length - 1), act('xoa', 'Xoá', '✕', x, () => dropNote(st, x.id))));
    }), ...(st.journal.length ? [] : [h('li', { class: 'fine' }, empty)]));
  };
  const toggle = (f: Fact) => { const has = st.journal.some((x) => x.id === f.id); if (has) dropNote(st, f.id); else noteFact(st, f); changed(has ? `Đã bỏ ${f.label} khỏi sổ.` : `Đã ghi ${f.label} vào sổ.`); };
  draw();
  const el = h('details', { class: 'journal', open: matchMedia('(min-width: 821px)').matches,
    ondragover: (ev: DragEvent) => ev.preventDefault(),
    ondrop: (ev: DragEvent) => { ev.preventDefault(); const f = factsOf(sec).find((x) => x.id === ev.dataTransfer?.getData('text/plain')); if (f && !st.journal.some((x) => x.id === f.id)) toggle(f); } },
  summary, h('div', { class: 'journal-body' }, sec.calculator ? calc.el : null, list, said));
  return { el, toggle };
}

/** Màn của ba bước đầu: tài liệu, hoặc mọi câu hỏi của bước đó trên một trang, luôn có sổ bên cạnh. */
export function studyPage(c: Omit<AnswerContext, 'solo'>, sec: StudySection, o: StudyHost): HTMLElement {
  const { e, s } = c, { stage, journal: notes } = stateOf(s, sec), book = journal(e, s, sec, o);
  const ids = stage === 'investigate' || stage === 'cases' ? [] : sec.phases[stage];
  const title = { investigate: 'Tìm dữ kiện', analysis: 'Phân tích', report: 'Báo cáo', cases: '' }[stage];
  return h('div', { class: 'exam-grid study' },
    h('div', { class: 'study-main' }, h('h1', { class: 'exam-q', id: 'prompt', tabindex: '-1' }, title), h('p', { class: 'context' }, h('strong', {}, 'Mục tiêu: '), sec.study.objective),
      stage === 'investigate' ? [h('p', { class: 'fine' }, 'Bấm vào một con số để ghi vào sổ, bấm lần nữa để bỏ. Không phải số nào cũng cần.'), ...documents(e, sec, (id) => notes.some((x) => x.id === id), book.toggle)]
        : ids.map((id, i) => { const q = questionOf(e, id); return h('section', { class: 'study-q', 'data-q': id }, h('h2', { id: `prompt-${id}` }, q.kind === 'fill' ? `${i + 1}. Điền vào chỗ trống` : `${i + 1}. ${q.text}`), e.exhibits.filter((x) => q.exhibits?.includes(x.id)).map((x) => exhibit(e, x)), answerInputs({ ...c, solo: false }, q, s.answers[id], (a) => o.set(q, a))); })),
    book.el);
}

/** Phần xem lại sổ ghi sau khi nộp. */
export function studyReview(e: Exam, s: Sitting, sec: StudySection): HTMLElement {
  const need = factsOf(sec).filter((f) => f.needed), missed = missedFacts(s, sec), stray = strayNotes(s, sec);
  return h('div', { class: 'lesson', id: 'journal-review' }, h('h2', {}, `Sổ ghi có ${need.length - missed.length}/${need.length} dữ kiện cần dùng`), h('p', { class: 'fine' }, 'Phần này để học, không tính vào điểm.'),
    missed.length > 0 && h('div', {}, h('p', {}, 'Còn thiếu:'), h('ul', {}, sec.study.blocks.map((b) => ({ b, list: missed.filter((f) => f.block === b.title) })).filter((x) => x.list.length).map(({ b, list }) => h('li', {}, h('strong', {}, `${b.title}: `), `${list.map((f) => `${f.label} (${withUnit(valueOf(e, f), f.unit)})`).join('; ')}.`)))),
    stray.length > 0 && h('p', {}, `Ghi nhưng không cần: ${stray.map((f) => f.label).join(', ')}.`),
    h('details', { class: 'notebook' }, h('summary', {}, 'Xem lại tài liệu'), documents(e, sec)));
}
