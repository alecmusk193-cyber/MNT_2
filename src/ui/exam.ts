import { EXAM_DRILLS, EXAMS, SITTABLE } from '../content';
import { calculate } from '../engine/calculator';
import {
  advance, bestBlend, blendGoals, CAUSES, causesOf, countOf, currentId, examAttempt, forwardOnly, goNext, goTo, isAnswered, newSitting, questionOf, remaining, reportOf, shownOptions, slipOf, solvedIds, submitSection, tagsOf, weakTypes,
  type Choice, type Exam, type ExamAnswer, type ExamQuestion, type ExamRow, type Exhibit, type Mark, type Sitting,
} from '../engine/exam';
import type { Save } from '../engine/save';
import { chart, figure } from './chart';
import { h } from './dom';
import { parseLocal } from '../engine/number';
import type { Cue } from './sound';

const HISTORY_MAX = 60;
const clock = (ms: number) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const spell = (sec: number) => (sec < 60 ? `${sec} giây` : `${Math.floor(sec / 60)} phút${sec % 60 ? ` ${sec % 60} giây` : ''}`);
const points = (n: number) => (Math.round(n * 100) / 100).toLocaleString('vi-VN');
const MARKS: Record<Mark, string> = { right: 'Đúng', part: 'Đúng một phần', wrong: 'Sai', blank: 'Bỏ qua', self: 'Tự chấm' };
const numbers = (e: Exam) => (n: number) => n.toLocaleString(e.lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 6 });

const drillFor = (type: string) => EXAM_DRILLS.find((e) => e.sections[0].questions[0].type === type);

export interface ExamHost { redraw(toTop?: boolean): void; persist(): void; home(): void; cue(c: Cue): void }

/** Phòng thi: danh sách đề, lúc làm bài và báo cáo sau khi nộp. */
export class ExamPanel {
  /** Vừa mở lại trang hay vừa rời đi: đồng hồ đứng yên cho tới khi bấm làm tiếp. */
  private paused = true;
  private last = 0;
  private sinceSave = 0;
  private asking = false;
  private filter: 'all' | 'miss' = 'miss';
  private text = '';
  private timer = h('b', { class: 'timer', role: 'timer' });
  private alert = h('p', { class: 'sr', role: 'status' });
  private told = '';

  constructor(private save: Save, private o: ExamHost) {
    setInterval(() => this.tick(), 250);
  }

  get exam(): Exam | null { return SITTABLE.find((e) => e.id === this.save.sitting) ?? null; }
  private get now(): Sitting { return this.save.sittings[this.save.sitting!]; }
  get running() { return !!this.exam && !this.paused && (this.now.phase === 'questions' || this.now.phase === 'check'); }

  leave() { this.tick(); this.paused = true; this.save.sitting = undefined; }

  private open(id: string, fresh: boolean) {
    if (fresh || !this.save.sittings[id]) this.save.sittings[id] = newSitting(SITTABLE.find((e) => e.id === id)!, Math.random, solvedIds(SITTABLE, this.save.sittings));
    this.save.sitting = id;
    this.filter = 'miss';
    this.moved();
  }

  /** Câu, phần hoặc màn vừa đổi. */
  private moved() {
    const s = this.now;
    const pane = document.querySelector<HTMLElement>('.exam-data'), kept = pane && { key: pane.dataset.key, top: pane.scrollTop, left: [...pane.querySelectorAll('.table-wrap')].map((t) => t.scrollLeft) };
    this.asking = false;
    this.told = '';
    this.last = Date.now();
    if (s.phase === 'questions') {
      const a = s.answers[currentId(s)];
      this.text = a?.kind === 'number' ? numbers(this.exam!)(a.value) : '';
    }
    this.o.persist();
    this.o.redraw(true);
    // Câu kế dùng cùng dữ liệu thì giữ nguyên chỗ đang xem.
    const fresh = document.querySelector<HTMLElement>('.exam-data');
    this.fit();
    if (fresh && kept?.key && fresh.dataset.key === kept.key) { fresh.scrollTop = kept.top; fresh.querySelectorAll('.table-wrap').forEach((t, i) => (t.scrollLeft = kept.left[i] ?? 0)); }
    document.querySelector('.dot[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  /** Màn hình hẹp: khung dữ liệu nhường chỗ sao cho luôn thấy ô nhập, hoặc ít nhất hai phương án. */
  private fit() {
    const panel = document.querySelector<HTMLElement>('.panel'), ask = panel?.querySelector('.ask'), head = panel?.querySelector<HTMLElement>('.exam-head');
    if (!panel || !ask || !head) return;
    const list = ask.querySelectorAll('.option, .rank-item, .statement'), target = ask.querySelector('#calc-input, #write') ?? list[Math.min(1, list.length - 1)];
    if (!target) return;
    const need = target.getBoundingClientRect().bottom - ask.getBoundingClientRect().top;
    panel.style.setProperty('--data-max', `${Math.max(160, panel.clientHeight - head.offsetHeight - panel.querySelector<HTMLElement>('.cta')!.offsetHeight - need - 34)}px`);
  }

  private tick() {
    const t = Date.now(), ms = Math.max(0, t - this.last);
    this.last = t;
    if (!this.running) return;
    const e = this.exam!, s = this.now, section = s.section;
    if (advance(e, s, ms)) {
      this.o.cue('twist');
      this.finishIfDone();
      this.moved();
      this.alert.textContent = s.section !== section || this.now.phase === 'done' ? 'Hết giờ phần này. Bài đã được nộp.' : 'Hết giờ câu vừa rồi.';
      return;
    }
    if ((this.sinceSave += ms) > 4000) { this.sinceSave = 0; this.o.persist(); }
    this.showTime();
  }

  private showTime() {
    const { section, question } = remaining(this.exam!, this.now), left = question ?? section;
    this.timer.textContent = left === null ? clock(this.now.used[this.now.section]) : clock(left);
    this.timer.setAttribute('aria-label', left === null ? 'Thời gian đã làm' : 'Thời gian còn lại');
    // Phần dài báo ở 5 phút và 1 phút, phần ngắn ở 2 phút và 30 giây.
    const [early, late] = (this.exam!.sections[this.now.section].minutes ?? 0) >= 20 ? [5, 1] : [2, 0.5];
    this.timer.classList.toggle('is-low', left !== null && left < (question !== null ? 10_000 : late * 60_000));
    // Trình đọc màn hình chỉ cần nghe ở hai mốc, không phải từng giây.
    const mark = question !== null || section === null ? '' : section < late * 60_000 ? `Còn dưới ${late === 1 ? '1 phút' : '30 giây'}.` : section < early * 60_000 ? `Còn dưới ${early} phút.` : '';
    if (mark && mark !== this.told) this.alert.textContent = mark;
    this.told = mark;
  }

  private finishIfDone() {
    if (this.now.phase !== 'done') return;
    this.save.examHistory = [...this.save.examHistory, examAttempt(this.exam!, this.now, Date.now())].slice(-HISTORY_MAX);
    this.o.cue('finish');
  }

  private act(f: (e: Exam, s: Sitting) => void) {
    this.tick();
    if (!this.running) return;
    f(this.exam!, this.now);
    this.finishIfDone();
    this.moved();
  }

  // ---- Danh sách đề ----

  hall(): Node[] {
    const weak = weakTypes(this.save.examHistory);
    return [
      h('h1', { tabindex: '-1' }, 'Phòng thi'),
      h('p', { class: 'lead' }, 'Đề tự soạn, mô phỏng dạng bài test tuyển dụng. Có đồng hồ, không báo đúng sai cho tới khi nộp.'),
      weak.length > 0 && h('div', { class: 'lesson' }, h('h2', {}, 'Dạng câu nên luyện thêm'), h('ul', { class: 'plain' }, weak.slice(0, 4).map((w) => h('li', {}, w.type, h('b', {}, `${w.percent}%`)))), h('p', { class: 'fine' }, 'Tính từ lượt gần nhất của mỗi đề.'), this.drillButton(weak[0].type, 'ghost')),
      ...(['MT', 'Consulting'] as const).map((track) => {
        const list = EXAMS.filter((e) => e.track === track);
        return list.length > 0 && h('section', { class: 'exams' }, h('h2', {}, track === 'MT' ? 'Management Trainee' : 'Management Consulting'), list.map((e) => this.card(e)));
      }),
      h('p', { class: 'fine' }, 'Đây không phải đề chính thức của công ty nào. Thư mời của nhà tuyển dụng luôn đúng hơn phần mô phỏng này.'),
    ].filter((x) => x instanceof Node);
  }

  private drillButton(type: string, cls: string): HTMLElement | null {
    const d = drillFor(type);
    return d ? h('button', { type: 'button', class: cls, 'data-key': 'next-drill', onclick: () => this.open(d.id, true) }, `Luyện 5 câu ${type} trong ${d.sections[0].minutes} phút`) : null;
  }

  private card(e: Exam): HTMLElement {
    const s = this.save.sittings[e.id], tries = this.save.examHistory.filter((x) => x.exam === e.id), last = tries.at(-1);
    const n = e.sections.reduce((a, x) => a + countOf(x), 0);
    const min = e.sections.reduce((a, x) => a + (x.minutes ?? ((x.secondsPerQuestion ?? 0) * countOf(x)) / 60), 0);
    const timed = e.sections.every((x) => x.minutes || x.secondsPerQuestion);
    const going = s && s.phase !== 'done' && (s.section > 0 || s.phase !== 'intro');
    return h('article', { class: 'band', 'data-exam': e.id },
      h('p', { class: 'exam-family' }, e.family), h('h3', {}, e.title), h('p', {}, e.about),
      h('p', { class: 'fine' }, `${n} câu, ${timed ? `${Math.round(min)} phút` : 'không giới hạn giờ'}${e.sections.length > 1 ? `, ${e.sections.length} phần` : ''}${e.lang === 'en' ? ', tiếng Anh' : ''}.`,
        last && ` Lần gần nhất ${points(last.got)}/${last.max}${tries.length > 1 ? `, cao nhất ${points(Math.max(...tries.map((t) => t.got)))}/${last.max}` : ''}.`),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'primary', 'data-key': `exam-${e.id}`, onclick: () => this.open(e.id, !going) }, going ? 'Làm tiếp' : last ? 'Làm lại' : 'Vào thi'),
        s?.phase === 'done' && h('button', { type: 'button', class: 'ghost', 'data-key': `report-${e.id}`, onclick: () => this.open(e.id, false) }, 'Xem lại bài'), this.practiceButton(e)),
      h('details', { class: 'basis' }, h('summary', {}, 'Mô phỏng dạng thi nào?'), h('p', {}, e.basis)));
  }

  /** Bản không tính giờ, để làm chậm và quay lại câu trước. */
  private practiceButton(e: Exam): HTMLElement {
    const id = `tap:${e.id}`, s = this.save.sittings[id], going = s && s.phase !== 'done' && s.phase !== 'intro';
    return h('button', { type: 'button', class: 'ghost', 'data-key': `practice-${e.id}`, onclick: () => this.open(id, !going) }, going ? 'Tiếp tục bản luyện' : 'Luyện không tính giờ');
  }

  // ---- Làm bài ----

  view(): Node[] {
    const e = this.exam!, s = this.now;
    if (s.phase === 'done') return this.report(e, s);
    if (s.phase === 'intro') return this.intro(e, s);
    if (this.paused) {
      return [h('h1', { tabindex: '-1' }, 'Bài đang tạm dừng'), h('p', { class: 'lead' }, `${e.sections[s.section].title}, câu ${s.at + 1}/${s.order[s.section].length}. Đồng hồ đang đứng và sẽ chạy lại khi bạn làm tiếp.`),
        h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'go', onclick: () => { this.paused = false; this.moved(); } }, 'Làm tiếp'))];
    }
    this.showTime();
    return s.phase === 'check' ? this.check(e, s) : this.question(e, s);
  }

  private intro(e: Exam, s: Sitting): Node[] {
    const sec = e.sections[s.section], n = s.order[s.section].length;
    const rules = [
      `${n} câu${sec.minutes ? ` trong ${sec.minutes} phút` : ''}${sec.secondsPerQuestion ? `, mỗi câu ${sec.secondsPerQuestion} giây` : ''}${!sec.minutes && !sec.secondsPerQuestion ? ', không giới hạn giờ' : ''}.`,
      sec.minutes && n > 1 && `Trung bình ${Math.round((sec.minutes * 60) / n)} giây mỗi câu.`,
      sec.minutes && (e.loseUnsent ? 'Hết giờ thì phần này tự nộp. Câu đang làm mà chưa bấm gửi sẽ không được tính.' : 'Hết giờ thì phần này tự nộp với những câu đã trả lời.'),
      sec.secondsPerQuestion && 'Hết giờ thì tự sang câu kế, câu đó giữ đúng những gì bạn đã chọn.',
      forwardOnly(sec) ? 'Đã qua câu nào thì không quay lại được.' : 'Được bỏ qua, đánh dấu và quay lại câu trước.',
      sec.calculator === false ? 'Không dùng máy tính bỏ túi, được dùng giấy nháp.' : sec.calculator && 'Được dùng máy tính. Có sẵn một cái ngay dưới câu hỏi.',
      e.tip,
      e.wrongPenalty ? `Câu sai bị trừ ${points(e.wrongPenalty)} điểm, bỏ trống không bị trừ.` : 'Sai không bị trừ điểm, nên đừng bỏ trống.',
      (sec.minutes || sec.secondsPerQuestion) && 'Đồng hồ vẫn chạy khi bạn chuyển sang ứng dụng khác. Về phố hoặc tải lại trang thì đồng hồ dừng.',
    ].filter((x): x is string => !!x);
    return [
      h('p', { class: 'fine' }, `${e.sections.length > 1 ? `Phần ${s.section + 1}/${e.sections.length}. ` : ''}Đề mô phỏng do MNT 2 tự biên soạn.`),
      h('h1', { tabindex: '-1' }, sec.title), sec.intro && h('p', { class: 'lead' }, sec.intro),
      h('ul', { class: 'rules' }, rules.map((r) => h('li', {}, r))),
      h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'go', 'data-key': 'go', onclick: () => { s.phase = 'questions'; this.paused = false; this.moved(); } }, sec.minutes || sec.secondsPerQuestion ? 'Bắt đầu tính giờ' : 'Bắt đầu')),
      this.alert,
    ].filter((x) => x instanceof Node);
  }

  private head(e: Exam, s: Sitting): HTMLElement {
    const sec = e.sections[s.section], ids = s.order[s.section], free = !forwardOnly(sec);
    const head = h('div', { class: 'exam-head' },
      h('div', { class: 'exam-top' }, h('span', {}, ids.length === 1 ? sec.title : e.sections.length > 1 ? `${sec.title}, câu ${s.at + 1}/${ids.length}` : `Câu ${s.at + 1}/${ids.length}`), h('span', { class: 'exam-clock' }, sec.questions[0].kind === 'write' && h('small', {}, 'Thời gian phần này'), this.timer)),
      free ? h('nav', { class: 'exam-nav', 'aria-label': 'Danh sách câu' }, ids.map((id, i) => {
        const done = isAnswered(questionOf(e, id), s.answers[id]), flag = s.flags.includes(id), here = s.phase === 'questions' && i === s.at;
        return h('button', { type: 'button', class: `dot${done ? ' is-done' : s.spent[id] && !here ? ' is-seen' : ''}${flag ? ' is-flag' : ''}`, 'data-nav': i, 'aria-current': here && 'step', 'aria-label': `Câu ${i + 1}, ${done ? 'đã trả lời' : s.spent[id] ? 'đã xem, chưa trả lời' : 'chưa xem'}${flag ? ', đã đánh dấu' : ''}`, onclick: () => this.act((_, x) => goTo(e, x, i)) }, i + 1);
      })) : h('div', { class: 'one-way' }, h('progress', { max: ids.length, value: s.at, 'aria-label': 'Tiến độ' }), h('span', {}, 'Không quay lại câu trước')),
      this.alert);
    // Khung dữ liệu dính ngay dưới dòng này, mà chiều cao của nó đổi theo đề và cỡ chữ.
    new ResizeObserver(() => { head.parentElement?.style.setProperty('--head', `${head.offsetHeight}px`); this.fit(); }).observe(head);
    return head;
  }

  private set(q: ExamQuestion, a: ExamAnswer | undefined) {
    if (!this.running) return;
    // Vừa đổi câu trả lời thì lần bấm Bỏ qua trước đó không còn tính.
    this.asking = false;
    if (a) this.now.answers[q.id] = a; else delete this.now.answers[q.id];
    this.o.persist();
    this.refresh();
  }

  /** Cập nhật tại chỗ sau mỗi lần chọn, để không mất vị trí cuộn và ô đang gõ. */
  private refresh() {
    const e = this.exam!, s = this.now, q = questionOf(e, currentId(s)), a = s.answers[q.id], done = isAnswered(q, a);
    const dot = document.querySelector(`[data-nav="${s.at}"]`);
    dot?.classList.toggle('is-done', done);
    dot?.classList.toggle('is-flag', s.flags.includes(q.id));
    const need = document.querySelector('#need');
    if (need) need.textContent = this.need(q, a);
    const go = document.querySelector<HTMLButtonElement>('#go');
    if (go) { go.textContent = this.goLabel(e, s); go.disabled = forwardOnly(e.sections[s.section]) && !done; }
  }

  private need(q: ExamQuestion, a: ExamAnswer | undefined): string {
    if (q.kind === 'judge') return a?.kind === 'judge' && a.most && a.least ? '' : 'Chọn một cách hiệu quả nhất và một cách kém nhất.';
    if (q.kind === 'blend') return `Đã chọn ${a?.kind === 'blend' ? a.picks.length : 0}/${q.pick}.`;
    if (q.kind === 'rank') return a?.kind === 'rank' && a.picks.length === q.options.length ? '' : 'Bấm lần lượt từ hạng 1.';
    if (q.kind === 'multi') return 'Có thể chọn nhiều đáp án.';
    if (q.kind === 'number' && this.text.trim()) { const v = parseLocal(this.text, this.exam!.lang); return v === null ? 'Chỉ nhập số.' : `Ghi nhận: ${numbers(this.exam!)(v)} ${q.unit}`; }
    return '';
  }
  private goLabel(e: Exam, s: Sitting): string {
    const sec = e.sections[s.section], last = s.at + 1 === s.order[s.section].length;
    if (!forwardOnly(sec)) return last ? 'Xem lại và nộp' : 'Câu tiếp';
    if (!last) return 'Gửi câu trả lời';
    const next = e.sections[s.section + 1];
    return !next ? 'Gửi và nộp bài' : next.questions[0].kind === 'write' ? 'Gửi và sang phần khuyến nghị' : 'Gửi và nộp phần này';
  }

  private question(e: Exam, s: Sitting): Node[] {
    const sec = e.sections[s.section], ids = s.order[s.section], q = questionOf(e, ids[s.at]), chat = sec.layout === 'chat';
    // Phần khuyến nghị nối tiếp case nên vẫn xem lại được mọi thứ đã nhận.
    const past = chat ? [...e.sections.flatMap((x, i) => (i < s.section && x.layout === 'chat' ? s.order[i] : [])), ...ids.slice(0, s.at)] : [];
    const seen = past.flatMap((id) => questionOf(e, id).exhibits ?? []);
    const older = e.exhibits.filter((x) => seen.includes(x.id) && !q.exhibits?.includes(x.id)), shown = e.exhibits.filter((x) => q.exhibits?.includes(x.id));
    const data = (shown.length > 0 || older.length > 0) && h('section', { class: 'exam-data', 'data-key': shown.map((x) => x.id).join(), 'aria-label': 'Dữ liệu' },
      shown.length > 1 && h('nav', { class: 'data-tabs', 'aria-label': 'Chuyển dữ liệu' }, shown.map((x) => h('button', { type: 'button', class: 'ghost', 'data-tab': x.id, onclick: () => {
        const pane = document.querySelector<HTMLElement>('.exam-data')!, el = pane.querySelector<HTMLElement>(`[data-exhibit="${CSS.escape(x.id)}"]`)!;
        pane.scrollTop += el.getBoundingClientRect().top - pane.getBoundingClientRect().top - pane.querySelector<HTMLElement>('.data-tabs')!.offsetHeight - 8;
      } }, x.short ?? x.title))),
      shown.map((x) => exhibit(e, x)),
      older.length > 0 && h('details', { class: 'notebook' }, h('summary', {}, `Dữ liệu đã nhận (${older.length})`), older.map((x) => exhibit(e, x))));
    const free = !forwardOnly(sec);
    return [
      this.head(e, s),
      h('div', { class: `exam-grid${data ? '' : ' is-single'}` },
        past.length > 0 && h('details', { class: 'notebook transcript' }, h('summary', {}, `Xem lại các câu trước (${past.length})`), past.map((id) => { const p = questionOf(e, id); return h('div', { class: 'turn' }, (p.say ?? []).map((t) => h('p', { class: 'bubble' }, t)), h('p', { class: 'bubble' }, p.text), h('p', { class: 'bubble mine' }, answerText(e, s, p, s.answers[id]))); })),
        data,
        h('section', { class: 'ask', 'aria-label': 'Câu hỏi' },
          (q.say ?? []).map((t) => h('p', { class: 'bubble' }, t)),
          h('h1', { class: 'exam-q', id: 'prompt', tabindex: '-1' }, q.text),
          this.inputs(e, s, q),
          sec.calculator && calculatorBox(e))),
      h('div', { class: 'cta' },
        free && h('button', { type: 'button', class: 'ghost', 'data-key': 'prev', disabled: s.at === 0, onclick: () => this.act((x, y) => goTo(x, y, y.at - 1)) }, 'Câu trước'),
        !free && h('button', { type: 'button', class: 'ghost', id: 'skip', 'data-key': 'skip', onclick: () => this.skip(q) }, 'Bỏ qua'),
        h('button', { type: 'button', class: 'primary', id: 'go', 'data-key': 'go', disabled: !free && !isAnswered(q, s.answers[q.id]), onclick: () => this.act(goNext) }, this.goLabel(e, s)),
        free && h('button', { type: 'button', class: 'ghost', 'data-key': 'flag', 'aria-pressed': String(s.flags.includes(q.id)), onclick: (ev: Event) => {
          s.flags = s.flags.includes(q.id) ? s.flags.filter((x) => x !== q.id) : [...s.flags, q.id];
          (ev.currentTarget as HTMLElement).setAttribute('aria-pressed', String(s.flags.includes(q.id)));
          this.o.persist();
          this.refresh();
        } }, 'Đánh dấu'),
        h('span', { class: 'cta-need', id: 'need', role: 'status' }, this.need(q, s.answers[q.id]))),
    ];
  }

  /** Bài không cho quay lại nên phải bấm hai lần mới bỏ qua. Câu bỏ qua thì không giữ câu trả lời dở. */
  private skip(q: ExamQuestion) {
    if (!this.asking) {
      this.asking = true;
      document.querySelector('#need')!.textContent = 'Bỏ qua thì không quay lại câu này được. Bấm lần nữa để bỏ qua.';
      return;
    }
    this.act((e, s) => { delete s.answers[q.id]; goNext(e, s); });
  }

  private inputs(e: Exam, s: Sitting, q: ExamQuestion): HTMLElement {
    const a = s.answers[q.id];
    const option = (type: string, id: string, checked: boolean, body: (Node | string)[], on: (el: HTMLInputElement) => void) => h('label', { class: 'option' },
      h('input', { type, name: q.id, checked, 'data-key': `${q.id}-${id}`, onchange: (ev: Event) => on(ev.target as HTMLInputElement) }), h('span', {}, body));
    const body = (o: Choice) => (o.figure ? [figure(o.figure, nameOf(s, q, o)), nameOf(s, q, o)] : [o.text]);
    const group = (cls: string, role: string, ...kids: Node[]) => h('div', { class: cls, role, 'aria-labelledby': 'prompt' }, kids);
    switch (q.kind) {
      case 'single':
        return group(`options${q.options.some((o) => o.figure) ? ' options-fig' : ''}`, 'radiogroup', ...shownOptions(s, q).map((o) => option('radio', o.id, a?.kind === 'single' && a.pick === o.id, body(o), () => this.set(q, { kind: 'single', pick: o.id }))));
      case 'multi': {
        const picks = new Set(a?.kind === 'multi' ? a.picks : []);
        return group('options', 'group', ...shownOptions(s, q).map((o) => option('checkbox', o.id, picks.has(o.id), body(o), (el) => { if (el.checked) picks.add(o.id); else picks.delete(o.id); this.set(q, picks.size ? { kind: 'multi', picks: [...picks] } : undefined); })));
      }
      case 'number': {
        const input = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', id: 'calc-input', 'data-key': 'calc', value: this.text, 'aria-labelledby': 'prompt', 'aria-describedby': 'need', placeholder: 'Số',
          oninput: () => { this.text = input.value; const v = parseLocal(input.value, e.lang); this.set(q, v === null ? undefined : { kind: 'number', value: v }); },
          onkeydown: (ev: KeyboardEvent) => { if (ev.key === 'Enter') { ev.preventDefault(); document.querySelector<HTMLButtonElement>('#go')?.click(); } } });
        return h('div', { class: 'calc' }, q.allowNegative && h('button', { type: 'button', class: 'ghost', 'aria-label': 'Đổi dấu âm dương', onclick: () => { input.value = /^\s*[-−]/.test(input.value) ? input.value.replace(/^\s*[-−]/, '') : `-${input.value}`; input.dispatchEvent(new Event('input')); input.focus(); } }, '±'), input, h('span', {}, q.unit));
      }
      case 'judge': {
        const cur: { most?: string; least?: string } = a?.kind === 'judge' ? { most: a.most, least: a.least } : {};
        const side = (id: string, k: 'most' | 'least', name: string) => h('label', { class: `bin judge-${k}` }, h('input', { type: 'radio', name: `${q.id}-${k}`, checked: cur[k] === id, 'data-key': `${k}-${id}`, onchange: () => {
          const other = k === 'most' ? 'least' : 'most';
          cur[k] = id;
          // Một cách không thể vừa tốt nhất vừa kém nhất.
          if (cur[other] === id) { cur[other] = undefined; document.querySelector<HTMLInputElement>(`[data-key="${other}-${id}"]`)!.checked = false; }
          this.set(q, { kind: 'judge', ...cur });
        } }), name);
        return group('judge', 'group', ...shownOptions(s, q).map((o) => h('fieldset', { class: 'statement' }, h('legend', {}, o.text), h('div', { class: 'bins bins-2' }, side(o.id, 'most', 'Hiệu quả nhất'), side(o.id, 'least', 'Kém nhất')))));
      }
      case 'rank': {
        let picks = a?.kind === 'rank' ? [...a.picks] : [];
        const list = q.options.map((o) => h('button', { type: 'button', class: 'rank-item', 'data-key': `rank-${o.id}`, onclick: () => { picks = picks.includes(o.id) ? picks.filter((x) => x !== o.id) : [...picks, o.id]; draw(); this.set(q, picks.length ? { kind: 'rank', picks } : undefined); } }, h('b', {}), h('span', {}, o.text)));
        const draw = () => q.options.forEach((o, i) => { const n = picks.indexOf(o.id) + 1; list[i].querySelector('b')!.textContent = n ? String(n) : ''; list[i].classList.toggle('is-in', n > 0); list[i].setAttribute('aria-label', `${o.text}, ${n ? `hạng ${n}` : 'chưa xếp'}`); });
        draw();
        return group('options', 'group', ...list);
      }
      case 'blend': {
        const picks = new Set(a?.kind === 'blend' ? a.picks : []), stats = q.goals.map((g) => g.stat), tagged = q.items.some((i) => tagsOf(i).length), nf = numbers(e);
        const boxes = q.items.map((i) => h('input', { type: 'checkbox', checked: picks.has(i.id), 'data-key': `${q.id}-${i.id}`, onchange: (ev: Event) => {
          if ((ev.target as HTMLInputElement).checked) picks.add(i.id); else picks.delete(i.id);
          lock();
          this.set(q, picks.size ? { kind: 'blend', picks: [...picks] } : undefined);
        } }));
        const lock = () => boxes.forEach((b) => (b.disabled = !b.checked && picks.size >= q.pick));
        lock();
        return h('div', { class: 'blend' },
          h('div', { class: 'goals' }, h('p', {}, `Trung bình của ${q.pick} thứ đã chọn:`), h('ul', {}, q.goals.map((g) => h('li', {}, `${g.stat} ${nf(g.lo)} đến ${nf(g.hi)}`)), q.needTag && h('li', {}, `Có ${q.needTag}`), q.avoidTag && h('li', {}, `Không ${q.avoidTag}`))),
          h('div', { class: 'table-wrap', tabindex: '0', role: 'group', 'aria-label': 'Các lựa chọn' }, h('table', {}, h('thead', {}, h('tr', {}, ['Tên', ...stats].map((t) => h('th', { scope: 'col' }, t)))),
            h('tbody', {}, q.items.map((i, k) => h('tr', {}, h('th', { scope: 'row' }, h('label', { class: 'blend-pick' }, boxes[k], h('span', {}, i.name, tagged && h('small', {}, tagsOf(i).join(', ') || 'Không đặc điểm')))), stats.map((t) => h('td', {}, nf(i.stats[t] ?? 0)))))))));
      }
      case 'write': {
        const box: HTMLTextAreaElement = h('textarea', { id: 'write', rows: 7, 'data-key': 'write', 'aria-labelledby': 'prompt', placeholder: 'Viết như đang nói với người ra quyết định', oninput: () => this.set(q, box.value.trim() ? { kind: 'write', text: box.value, ticks: [] } : undefined) });
        box.value = a?.kind === 'write' ? a.text : '';
        return h('div', {}, box, talkTimer(q.seconds ?? 60), h('p', { class: 'fine' }, `${q.seconds ? `Nên gói trong ${spell(q.seconds)}. ` : ''}Phần này bạn tự chấm sau khi nộp, không tính vào điểm.`));
      }
    }
  }

  private check(e: Exam, s: Sitting): Node[] {
    const ids = s.order[s.section], sec = e.sections[s.section];
    const list = (title: string, at: number[]) => at.length > 0 && h('div', { class: 'band' }, h('h3', {}, title), h('div', { class: 'row' }, at.map((i) => h('button', { type: 'button', class: 'ghost', onclick: () => this.act((x, y) => goTo(x, y, i)) }, `Câu ${i + 1}`))));
    const blank = ids.flatMap((id, i) => (isAnswered(questionOf(e, id), s.answers[id]) ? [] : [i])), flags = ids.flatMap((id, i) => (s.flags.includes(id) ? [i] : []));
    return [this.head(e, s), h('h1', { tabindex: '-1' }, blank.length ? `Còn ${blank.length} câu chưa trả lời` : 'Đã trả lời hết'),
      h('p', { class: 'lead' }, s.section + 1 < e.sections.length ? `Nộp xong phần “${sec.title}” thì không quay lại được.` : 'Nộp bài xong sẽ có điểm và lời giải.'),
      blank.length + flags.length > 0 && h('p', { class: 'fine' }, 'Bấm để quay lại câu.'),
      list('Chưa trả lời', blank), list('Đã đánh dấu', flags),
      h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'submit', 'data-key': 'submit', onclick: () => this.act(submitSection) }, s.section + 1 < e.sections.length ? 'Nộp phần này' : 'Nộp bài'),
        h('button', { type: 'button', class: 'ghost', onclick: () => this.act((x, y) => goTo(x, y, y.at)) }, 'Quay lại làm'))].filter((x) => x instanceof Node);
  }

  // ---- Báo cáo ----

  private report(e: Exam, s: Sitting): Node[] {
    const r = reportOf(e, s), before = this.save.examHistory.filter((x) => x.exam === e.id).at(-2);
    const worst = r.types.filter((t) => t.lost > 0).sort((a, b) => b.lost - a.lost)[0], lost = r.types.reduce((n, t) => n + t.lost, 0);
    const count = (m: Mark) => r.rows.filter((x) => x.mark === m).length, part = count('part'), rushed = r.rows.filter((x) => x.rushed).length;
    const miss = r.rows.filter((x) => x.mark !== 'right'), slow = r.rows.filter((x) => x.slow).length;
    const rows = this.filter === 'miss' ? miss : r.rows, tab = (id: 'miss' | 'all', name: string) => h('button', { type: 'button', class: 'ghost', 'data-key': `f-${id}`, 'aria-pressed': String(this.filter === id), onclick: () => { this.filter = id; this.o.redraw(); } }, name);
    return [
      h('div', { class: 'score' }, h('p', { class: 'score-num' }, h('b', {}, points(r.got)), h('span', {}, `/${r.max}`)),
        h('div', {}, h('h1', { tabindex: '-1' }, `Đạt ${points(r.percent)}% số điểm`), h('p', {}, `${count('right')} đúng, ${part ? `${part} đúng một phần, ` : ''}${count('wrong')} sai, ${r.blank} bỏ trống.`), h('p', {}, `${e.title}, dùng ${spell(r.seconds)}.${before ? ` Lần trước ${points(before.got)}/${before.max}.` : ''}`),
          h('p', { class: 'fine' }, 'Nhà tuyển dụng không công bố điểm đậu, nên hãy so với chính lần trước của bạn.'))),
      h('div', { class: 'lesson' }, h('h2', {}, 'Rút ra từ bài này'), h('ul', {}, [
        r.blank > lost && `Bạn bỏ trống ${r.blank} câu, hãy cải thiện tốc độ trước.${e.wrongPenalty ? '' : ' Sai không bị trừ, nên hãy đoán trước khi hết giờ.'}`,
        worst ? `Trong các câu đã trả lời, mất nhiều điểm nhất ở ${worst.type}: đạt ${points(worst.got)}/${worst.answered}.` : r.blank < r.max && 'Câu nào trả lời cũng đúng.',
        r.causes[0]?.count > 1 && `Lỗi lặp lại: ${r.causes.filter((c) => c.count > 1).slice(0, 2).map((c) => `${CAUSES[c.cause].toLowerCase()} (${c.count} câu)`).join(', ')}.`,
        rushed > 0 && `${rushed} câu sai khi trả lời quá nhanh so với thời gian nên dùng.`,
        slow > 0 && `${slow} câu mất nhiều hơn thời gian nên dùng.`,
        r.blank > 0 && r.blank <= lost && `${r.blank} câu bỏ trống.${e.wrongPenalty ? '' : ' Sai không bị trừ, nên hãy đoán trước khi hết giờ.'}`,
        r.penalty > 0 && `Bị trừ ${points(r.penalty)} điểm vì câu sai.`,
      ].filter(Boolean).map((t) => h('li', {}, t as string))), worst && this.drillButton(worst.type, 'primary')),
      h('h2', {}, 'Theo dạng câu'),
      h('div', { class: 'table-wrap', tabindex: '0', role: 'group', 'aria-label': 'Kết quả theo dạng câu' }, h('table', { class: 'types' }, h('thead', {}, h('tr', {}, ['Dạng', 'Điểm', 'Mỗi câu'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, r.types.map((t) => h('tr', {}, h('th', { scope: 'row' }, t.type), h('td', {}, `${points(t.got)}/${t.max}`), h('td', {}, `${Math.round(t.seconds / t.count)}s${t.target ? ` (chuẩn ${Math.round(t.target / t.count)}s)` : ''}`)))))),
      h('h2', {}, 'Từng câu và lời giải'),
      h('div', { class: 'row' }, tab('miss', `Câu cần xem lại (${miss.length})`), tab('all', `Tất cả (${r.rows.length})`)),
      ...rows.map((x) => this.solution(e, s, x, r.rows.indexOf(x) + 1)),
      h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'again', onclick: () => this.open(e.id, true) }, 'Làm lại đề này'), h('button', { type: 'button', class: 'ghost', 'data-key': 'to-hall', onclick: () => this.o.home() }, 'Chọn đề khác')),
    ];
  }

  private solution(e: Exam, s: Sitting, x: ExamRow, n: number): HTMLElement {
    const { q } = x, a = s.answers[q.id], nf = numbers(e), slip = slipOf(q, a), causes = causesOf(q, a);
    const reasons = q.kind === 'judge' ? [...q.options].sort((p, r) => r.value - p.value) : q.kind === 'single' || q.kind === 'multi' || q.kind === 'rank' ? q.options.filter((o) => o.reason) : [];
    const goals = q.kind === 'blend' ? blendGoals(q, a?.kind === 'blend' ? a.picks : []) : [];
    return h('details', { class: `review mark-${x.mark}`, 'data-row': q.id }, h('summary', {}, h('span', {}, `${n}. ${q.text}`), h('b', {}, x.mark === 'blank' ? `Bỏ qua${q.seconds ? ` (chuẩn ${q.seconds} giây)` : ''}` : `${MARKS[x.mark]}, ${x.seconds} giây${x.slow ? ' (chậm)' : ''}`)),
      h('div', { class: 'solution' },
        e.exhibits.filter((d) => q.exhibits?.includes(d.id)).map((d) => exhibit(e, d)),
        q.kind !== 'write' && h('dl', {}, h('dt', {}, 'Bạn trả lời'), h('dd', {}, answerText(e, s, q, a)), h('dt', {}, 'Đáp án'), h('dd', {}, keyText(e, s, q), q.kind === 'single' && q.options.filter((o) => o.id === q.answer && o.figure).map((o) => figure(o.figure!, nameOf(s, q, o))))),
        goals.length > 0 && a && h('ul', {}, goals.map((g) => h('li', {}, `${g.label}${g.value === undefined ? '' : `: trung bình ${nf(Math.round(g.value * 100) / 100)}`}, ${g.met ? 'đạt' : 'chưa đạt'}`))),
        slip && h('p', {}, slip.reason), causes.length > 0 && h('p', {}, h('strong', {}, 'Kiểu lỗi: '), `${causes.map((c) => CAUSES[c]).join(', ')}.`),
        h('p', {}, q.explain),
        reasons.length > 0 && h('ul', {}, reasons.map((o) => h('li', {}, h('strong', {}, `${nameOf(s, q, o)}: `), o.reason ?? ''))),
        q.kind === 'write' && this.selfCheck(q, s)));
  }

  private rubric(rows: { name: string; levels: string[]; mistake: string }[], w: { ticks: number[] }): HTMLElement {
    const total = h('b', {}), sum = () => { const done = rows.filter((_, i) => (w.ticks[i] ?? -1) >= 0).length; total.textContent = done < rows.length ? `Đã chấm ${done}/${rows.length} dòng` : `Bạn tự chấm ${w.ticks.reduce((a, b) => a + b, 0)}/${rows.length * 2}`; };
    sum();
    return h('div', { class: 'judge' }, h('p', {}, h('strong', {}, 'Bạn tự chấm. '), 'Điểm này đứng riêng, không cộng vào điểm bài thi. Giọng nói và cách phát âm không tính.'),
      rows.map((r, i) => h('fieldset', { class: 'statement' }, h('legend', {}, r.name),
        h('div', { class: 'levels' }, r.levels.map((t, k) => h('label', { class: 'option' }, h('input', { type: 'radio', name: `rubric-${i}`, checked: w.ticks[i] === k, 'data-key': `rubric-${i}-${k}`, onchange: () => { w.ticks = rows.map((_, j) => (j === i ? k : w.ticks[j] ?? -1)); this.o.persist(); sum(); } }), h('span', {}, h('b', {}, `${k}. `), t)))),
        h('p', { class: 'fine' }, `Lỗi hay gặp: ${r.mistake}`))), h('p', { class: 'practice' }, total));
  }

  private selfCheck(q: ExamQuestion & { kind: 'write' }, s: Sitting): HTMLElement {
    const a = s.answers[q.id], w = a?.kind === 'write' ? a : null;
    return h('div', { class: 'solution' }, h('p', { class: 'context' }, w?.text ?? 'Bạn chưa viết gì.'),
      w && q.rubric && this.rubric(q.rubric, w),
      w && !q.rubric && h('div', { class: 'options' }, q.checklist.map((t, i) => h('label', { class: 'option' }, h('input', { type: 'checkbox', checked: w.ticks.includes(i), 'data-key': `tick-${i}`, onchange: (ev: Event) => { w.ticks = (ev.target as HTMLInputElement).checked ? [...w.ticks, i] : w.ticks.filter((k) => k !== i); this.o.persist(); } }), h('span', {}, t)))),
      h('p', {}, h('strong', {}, 'Bài mẫu: '), q.sample));
  }
}

/** Lựa chọn bằng hình thường không có chữ, nên gọi theo thứ tự: Hình A, Hình B. */
const nameOf = (s: Sitting, q: ExamQuestion, o: { id: string; text: string }) => o.text || `Hình ${String.fromCharCode(65 + shownOptions(s, q).findIndex((x) => x.id === o.id))}`;

function answerText(e: Exam, s: Sitting, q: ExamQuestion, a: ExamAnswer | undefined): string {
  if (!a) return 'Bỏ trống';
  const name = (id?: string) => ('options' in q ? q.options : q.kind === 'blend' ? q.items.map((i) => ({ id: i.id, text: i.name })) : []).filter((o) => o.id === id).map((o) => nameOf(s, q, o))[0] ?? 'bỏ trống';
  switch (a.kind) {
    case 'single': return name(a.pick);
    case 'multi': case 'blend': return a.picks.map(name).join('; ');
    case 'rank': return a.picks.map((p, i) => `${i + 1}. ${name(p)}`).join('  ');
    case 'number': return `${numbers(e)(a.value)} ${(q as { unit: string }).unit}`;
    case 'judge': return `Hiệu quả nhất: ${name(a.most)}. Kém nhất: ${name(a.least)}`;
    case 'write': return a.text;
  }
}

function keyText(e: Exam, s: Sitting, q: ExamQuestion): string {
  switch (q.kind) {
    case 'single': return answerText(e, s, q, { kind: 'single', pick: q.answer });
    case 'multi': return answerText(e, s, q, { kind: 'multi', picks: q.answer });
    case 'rank': return answerText(e, s, q, { kind: 'rank', picks: q.answer });
    case 'number': return answerText(e, s, q, { kind: 'number', value: q.answer });
    case 'blend': return `${answerText(e, s, q, { kind: 'blend', picks: bestBlend(q).picks })} (có thể có tổ hợp khác cũng đạt)`;
    case 'judge': { const by = [...q.options].sort((a, b) => b.value - a.value); return answerText(e, s, q, { kind: 'judge', most: by[0].id, least: by.at(-1)!.id }); }
    case 'write': return q.sample;
  }
}

function exhibit(e: Exam, x: Exhibit): HTMLElement {
  const nf = numbers(e), cell = (c: string | number) => (typeof c === 'number' ? nf(c) : c);
  return h('article', { class: 'exhibit', 'data-exhibit': x.id }, h('h3', {}, x.title), (x.text ?? []).map((t) => h('p', {}, t)),
    x.table && h('div', { class: 'table-wrap', tabindex: '0', role: 'group', 'aria-label': x.title }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, x.table.columns.map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', {}, x.table.rows.map((r) => h('tr', {}, r.map((c, i) => (i ? h('td', {}, cell(c)) : h('th', { scope: 'row' }, cell(c))))))))),
    x.chart && chart(x.chart, x.title, nf),
    x.figures && h('div', { class: `figs${x.figures.length === 1 ? ' figs-one' : ''}`, style: `--n:${x.figures.length}` }, x.figures.map((f, i) => figure(f, `Hình ${i + 1}`))),
    x.note && h('p', { class: 'fine' }, x.note));
}

function calculatorBox(e: Exam): HTMLElement {
  const out = h('output', {}, '');
  const show = () => { const v = calculate(input.value, e.lang); out.textContent = v === null ? '' : `= ${numbers(e)(v)}`; };
  const input = h('input', { type: 'text', inputmode: 'text', autocomplete: 'off', 'aria-label': 'Phép tính', placeholder: 'Ví dụ 1200*0,15', oninput: show });
  const add = (t: string) => { const at = input.selectionStart ?? input.value.length; input.value = input.value.slice(0, at) + t + input.value.slice(input.selectionEnd ?? at); input.setSelectionRange(at + t.length, at + t.length); input.focus(); show(); };
  return h('details', { class: 'notebook calculator' }, h('summary', {}, 'Máy tính'), h('div', { class: 'calculator-row' }, input, out),
    h('div', { class: 'calculator-keys' }, ['+', '−', '×', '÷', '(', ')'].map((k) => h('button', { type: 'button', class: 'ghost', 'aria-label': k, onclick: () => add(k) }, k)), h('button', { type: 'button', class: 'ghost', onclick: () => { input.value = ''; show(); input.focus(); } }, 'Xoá')));
}

/** Đồng hồ nhỏ để tập nói, không ảnh hưởng tới giờ của phần thi. */
function talkTimer(seconds: number): HTMLElement {
  const name = `Bấm giờ nói ${seconds} giây`;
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
