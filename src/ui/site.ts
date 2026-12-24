import { tagsOf, type Bin, type BlendItem, type Exam, type ExamAnswer, type SiteAnswer, type SiteQ } from '../engine/exam';
import { bestFrom, bestPool, focusIssues, newSite, siteGoals, siteScore, siteStage, SITE_PICK, sitePool } from '../engine/site';
import { icon } from './icons';
import { type Highlight, goalScales, numbers, pickBoxes, pickTable } from './answer';
import { h } from './dom';
import { scale } from './gauge';

const BINS: Record<Bin, string> = { here: 'Nơi này', next: 'Nơi kế tiếp', reject: 'Loại' };
const TITLES = ['Chọn đặc điểm cần theo dõi', 'Phân loại thẻ', 'Lấy thêm thẻ', 'Chọn nhóm cuối cùng'];
const names = (items: BlendItem[], ids: string[]) => items.filter((i) => ids.includes(i.id)).map((i) => i.name).join(', ');
const total = (score: number) => `${Math.round(score * 100)}/100`;

const siteTitle = (q: SiteQ, a: SiteAnswer) => TITLES[siteStage(q, a.step) - 1];
export const siteNeed = (q: SiteQ, a: SiteAnswer) => (a.step === 0 ? (Object.values(a.ranges).some(([lo, hi]) => lo > hi) ? 'Đầu khoảng đang lớn hơn cuối khoảng.' : `Đã chọn ${a.focus.length}/${q.profile.pick}.`)
  : a.step === 1 ? `Đã xếp ${q.sort.items.filter((i) => a.sort[i.id]).length}/${q.sort.items.length}.`
    : siteStage(q, a.step) === 3 ? (a.pool[a.step - 2] ? '' : 'Chọn một thẻ.') : `Đã chọn ${a.picks.length}/${SITE_PICK}.`);

/** Một thẻ: tên, các chỉ số và đặc tính. Thứ đang theo dõi được tô nổi. */
function card(q: SiteQ, i: BlendItem, lit: Highlight, nf: (n: number) => string): HTMLElement {
  return h('span', { class: 'site-card' }, h('strong', {}, i.name),
    h('span', { class: 'scales' }, q.attrs.map((t) => scale(t, nf(i.stats[t] ?? 0), { value: i.stats[t] ?? 0, cls: lit(t, i.stats[t] ?? 0) }))),
    h('span', { class: 'chips' }, tagsOf(i).map((t) => h('span', { class: `trait ${lit(t) || ''}` }, t))));
}

/** Quy tắc phân loại. Màn hình hẹp: cuộn qua lần đầu thì tự thu gọn, còn một dòng bấm được đứng cùng điều kiện ở trên cùng. */
function sortRules(q: SiteQ, open: boolean): HTMLElement {
  const box = h('details', { class: 'sort-rules', open: open || innerWidth > 820 }, h('summary', {}, 'Xem lại quy tắc phân loại'), h('p', {}, q.sort.text)) as HTMLDetailsElement;
  if (!open || innerWidth > 820) return box;
  box.classList.add('is-first');
  const seen = new IntersectionObserver(([x]) => {
    const cards = document.querySelector('.site-cards'), panel = box.closest('.panel');
    if (!cards || !panel || x.isIntersecting || x.boundingClientRect.top > (x.rootBounds?.top ?? 0)) return;
    seen.disconnect();
    const before = cards.getBoundingClientRect().top;
    box.classList.remove('is-first');
    box.open = false;
    panel.scrollTop += cards.getBoundingClientRect().top - before;
  }, { rootMargin: '-100px 0px 0px 0px' });
  seen.observe(box);
  return box;
}

/** Màn của bước hiện tại. Yêu cầu của địa điểm luôn nằm trên cùng. */
export function siteStep(e: Exam, q: SiteQ, now: ExamAnswer | undefined, set: (a: SiteAnswer) => void): Node[] {
  const a = now?.kind === 'site' ? now : newSite(), nf = numbers(e), stage = siteStage(q, a.step), put = (x: Partial<SiteAnswer>) => { Object.assign(a, x); set(a); };
  // Đặc tính thì tô khi thẻ có; chỉ số thì tô khi nằm trong khoảng người chơi đặt.
  const lit: Highlight = (name, value) => a.focus.includes(name) && (value === undefined || (value >= a.ranges[name]?.[0] && value <= a.ranges[name][1])) && 'is-focus';
  const bin = (i: BlendItem, b: Bin) => h('label', { class: 'bin' }, h('input', { type: 'radio', name: `${q.id}-${i.id}`, checked: a.sort[i.id] === b, 'data-key': `${i.id}-${b}`, onchange: () => put({ sort: { ...a.sort, [i.id]: b } }) }), BINS[b]);
  const bins: Bin[] = q.sort.next ? ['here', 'next', 'reject'] : ['here', 'reject'], round = q.pool.rounds[a.step - 2], pool = sitePool(q, a.pool.slice(0, stage === 3 ? a.step - 2 : undefined));
  const ask = h('div', { class: 'site-ranges' });
  const ranges = () => ask.replaceChildren(...Object.keys(a.ranges).map((stat) => {
    const end = (k: 0 | 1, label: string) => { const el = h('select', { 'aria-label': `${stat} ${label}`, 'data-key': `${q.id}-${stat}-${k}`, onchange: () => { const r: [number, number] = [...a.ranges[stat]]; r[k] = Number(el.value); put({ ranges: { ...a.ranges, [stat]: r } }); } }, Array.from({ length: 10 }, (_, i) => h('option', { value: String(i + 1) }, i + 1))); el.value = String(a.ranges[stat][k]); return el; };
    return h('p', {}, h('strong', {}, stat), ' từ ', end(0, 'từ'), ' đến ', end(1, 'đến'));
  }));
  ranges();
  const averages = h('p', { role: 'status' });
  const average = () => { averages.textContent = a.picks.length === SITE_PICK ? siteGoals(q, pool, a.picks).filter((g) => g.value !== undefined).map((g) => `${g.label} ${nf(Math.round(g.value! * 100) / 100)}`).join(', ') : `Chọn đủ ${SITE_PICK} thẻ để xem.`; };
  average();
  return [
    h('div', { class: `goals site-goals${stage === 2 ? ' is-sorting' : ''}` }, h('p', {}, `${q.name} cần trung bình ba thẻ:`), goalScales(q, nf),
      stage === 2 && q.sort.next && h('div', { class: 'next-goals' }, h('p', {}, `${q.sort.next.name} (kế tiếp), phần đã biết:`), goalScales(q.sort.next, nf)),
      stage === 2 && sortRules(q, Object.keys(a.sort).length === 0)),
    h('h1', { class: 'exam-q', id: 'prompt', tabindex: '-1' }, siteTitle(q, a)),
    ...(stage === 1 ? [
      h('p', {}, q.text), h('p', { class: 'fine' }, `Chọn ${q.profile.pick} đặc điểm. Chọn chỉ số thì đặt thêm khoảng cần tìm. Ở các bước sau, thẻ nào khớp sẽ được tô nổi.`),
      pickBoxes([...q.attrs, ...q.traits].map((t) => ({ id: t, body: [t] })), q.id, q.profile.pick, a.focus, 'prompt', (focus) => { put({ focus, ranges: Object.fromEntries(focus.filter((f) => q.attrs.includes(f)).map((f) => [f, a.ranges[f] ?? [1, 10]])) }); ranges(); }),
      ask,
    ] : stage === 2 ? [
      h('div', { class: 'site-cards' }, q.sort.items.map((i) => h('fieldset', { class: 'statement' }, h('legend', {}, card(q, i, lit, nf)), h('div', { class: `bins bins-${bins.length}` }, bins.map((b) => bin(i, b)))))),
    ] : stage === 3 ? [
      h('p', {}, `Lượt ${a.step - 1}/${q.pool.rounds.length}: chọn một thẻ để thêm vào kho. Hai thẻ còn lại sẽ mất.`),
      h('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': 'prompt' }, round.map((i) => h('label', { class: 'option' }, h('input', { type: 'radio', name: `${q.id}-round`, checked: a.pool[a.step - 2] === i.id, 'data-key': `${q.id}-${i.id}`, onchange: () => { const next = [...a.pool]; next[a.step - 2] = i.id; put({ pool: next }); } }), card(q, i, lit, nf)))),
      h('h2', {}, `Kho hiện có ${pool.length} thẻ`), h('div', { class: 'blend' }, pickTable(pool, q.attrs, 0, [], q.id, nf, undefined, lit)),
    ] : [
      h('p', {}, `Chọn ${SITE_PICK} trong ${pool.length} thẻ để đáp ứng nhiều điều kiện nhất. Mỗi điều kiện 20 điểm.`),
      h('div', { class: 'blend' }, pickTable(pool, q.attrs, SITE_PICK, a.picks, q.id, nf, (picks) => { put({ picks }); average(); }, lit)),
      // Bài thi không hiện trung bình; bản luyện cho bật lên để kiểm tra cách tính nhẩm.
      ...(e.practice ? [h('details', { class: 'notebook', 'data-key': 'averages' }, h('summary', {}, 'Hiện trung bình'), averages)] : []),
    ]),
  ];
}

/** Phần xem lại: bước cuối tính điểm, ba bước đầu chỉ để học. */
export function siteSolution(e: Exam, q: SiteQ, a: SiteAnswer | null): Node[] {
  const nf = numbers(e), best = bestPool(q), all = sitePool(q, q.pool.rounds.flat().map((i) => i.id));
  const goals = (picks: string[]) => h('ul', { class: 'goal-results' }, siteGoals(q, all, picks).map((g) => {
    const band = q.goals.find((x) => x.stat === g.label);
    return h('li', { class: g.met ? 'is-met' : 'is-miss' }, icon(g.met ? 'tick' : 'cross'), g.value === undefined || !band ? h('span', {}, g.label) : scale(g.label, `trung bình ${nf(Math.round(g.value * 100) / 100)}, cần ${nf(band.lo)}–${nf(band.hi)}`, { band, value: g.value }), h('b', {}, g.met ? 'đạt' : 'chưa đạt'));
  }));
  const out: Node[] = [];
  if (a?.picks.length === SITE_PICK) out.push(h('p', {}, h('strong', {}, `Nhóm bạn chọn được ${total(siteScore(q, all, a.picks))}: `), `${names(all, a.picks)}.`), goals(a.picks));
  else out.push(h('p', {}, 'Bạn chưa gửi nhóm cuối cùng nên địa điểm này không có điểm.'));
  if (a && a.pool.length === q.pool.rounds.length) {
    const own = bestFrom(q, sitePool(q, a.pool));
    out.push(h('p', {}, h('strong', {}, `Tốt nhất từ kho của bạn là ${total(own.score)}: `), `${names(all, own.picks)}.`));
  }
  out.push(h('p', {}, h('strong', {}, `Tốt nhất có thể là ${total(best.score)}: `), `một cách là lấy ${q.pool.rounds.map((_, i) => names(all, [q.bestPath.rounds[i]])).join(', ')}, rồi chọn ${names(all, q.bestPath.picks)}.${best.score < 1 ? ' Ở địa điểm này không có cách nào đạt cả năm điều kiện.' : ''}`), h('p', {}, q.explain));
  const wrong = a ? q.sort.items.filter((i) => a.sort[i.id] && a.sort[i.id] !== q.sort.answer[i.id]) : [], done = a ? Object.keys(a.sort).length : 0;
  const issues = a && focusIssues(q, a);
  if (a && issues && a.focus.length) out.push(h('h3', {}, 'Các bước trước, không tính điểm'), h('p', {}, h('strong', {}, 'Theo dõi: '), [`bạn chọn ${a.focus.join(' và ')}.`,
    issues.off.length ? `${issues.off.join(' và ')} không nằm trong điều kiện nào của nơi này.` : issues.ranges.length ? '' : 'Lựa chọn này hợp lý.',
    ...issues.ranges.map((g) => `Khoảng ${g.stat} cần là ${nf(g.lo)} đến ${nf(g.hi)}, bạn đặt ${a.ranges[g.stat].map(nf).join(' đến ')}.`), q.profile.explain].filter(Boolean).join(' ')));
  if (done) out.push(h('p', {}, h('strong', {}, `Phân loại đúng ${done - wrong.length}/${q.sort.items.length}. `), q.sort.explain),
    ...(wrong.length ? [h('ul', {}, wrong.map((i) => h('li', {}, `${i.name}: bạn xếp “${BINS[a!.sort[i.id]].toLowerCase()}”, đúng là “${BINS[q.sort.answer[i.id]].toLowerCase()}”.`)))] : []));
  return out;
}
