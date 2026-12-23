import { EXAM_DRILLS, EXAMS, SITTABLE } from '../content';
import { EXAM_ICON } from '../content/extras';
import {
  explainsNow, advance, blendGoals, CAUSES, causesOf, countOf, currentId, skipQuestion, examAttempt, forwardOnly, goNext, gradeExam, goTo, isAnswered, newSitting, pointRight, questionOf, remaining, reportOf, selfRated, slipOf, solvedIds, submitSection, weakTypes, wordsIn,
  type Exam, type ExamAnswer, type ExamQuestion, type ExamRow, type ExamSection, type Exhibit, type Mark, type Sitting, type WriteQ,
} from '../engine/exam';
import { parseLocal } from '../engine/number';
import { HISTORY_MAX, isGoing, stampChanges, type Save } from '../engine/save';
import { newSite, siteReady, siteStage, siteSteps } from '../engine/site';
import { blankIn, isStudy, stateOf, STAGES, toStage, type Stage, type StudySection } from '../engine/study';
import { answerInputs, answerText, calculatorBox, exhibit, figureSets, keyText, nameOf, numbers, spell, strings } from './answer';
import { figure, plot } from './chart';
import { h } from './dom';
import { fact, MARK_ICON, rhythm, ring, strip, trend } from './gauge';
import { icon } from './icons';
import { siteNeed, siteSolution, siteStep } from './site';
import type { Cue } from './sound';
import { studyPage, studyReview } from './study';

const clock = (ms: number) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const points = (n: number) => (Math.round(n * 100) / 100).toLocaleString('vi-VN');
const MARKS: Record<Mark, string> = { right: 'Đúng', part: 'Đúng một phần', wrong: 'Sai', blank: 'Bỏ qua', self: 'Tự chấm' };

const minutesOf = (s: ExamSection) => s.minutes ?? ((s.secondsPerQuestion ?? 0) * countOf(s)) / 60;
const STAGE_NAMES: Record<Stage, string> = { investigate: 'Dữ kiện', analysis: 'Phân tích', report: 'Báo cáo', cases: 'Câu rời' };
const hasSites = (s: ExamSection) => s.questions.some((q) => q.kind === 'site');
/** Số câu của một phần, gọi đúng tên thứ người chơi sẽ gặp. */
const amount = (s: ExamSection) => `${countOf(s)} ${hasSites(s) ? 'địa điểm' : 'câu'}`;
/** Tên câu trong danh sách xem lại. */
const titleOf = (q: ExamQuestion) => (q.kind === 'site' ? q.name : q.text.split('\n\n')[0].replace(/\{\{.+?\}\}/g, '…'));

/** Thời gian viết gọn cho ô bảng. */
const short = (sec: number) => (sec < 120 ? `${Math.round(sec)}s` : clock(sec * 1000));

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
  /** Câu vừa bấm trong biểu đồ nhịp làm bài. */
  private beat?: string;
  private texts: Record<string, string> = {};
  private timer = h('b', { class: 'timer', role: 'timer' });
  private alert = h('p', { class: 'sr', role: 'status' });
  private told = '';
  /** Mức người chơi vừa chọn trên thẻ của mỗi đề; true là cực khó. */
  private hard: Record<string, boolean> = {};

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
    this.beat = undefined;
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
      this.texts = {};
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
    const list = ask.querySelectorAll('.option, .rank-item, .statement'), target = ask.querySelector('#calc-input, #write, .part-q:first-child :is(.calc, .option)') ?? list[Math.min(1, list.length - 1)];
    if (!target) return;
    const need = target.getBoundingClientRect().bottom - ask.getBoundingClientRect().top;
    panel.style.setProperty('--data-max', `${Math.max(160, panel.clientHeight - head.offsetHeight - panel.querySelector<HTMLElement>('.cta')!.offsetHeight - need - 34)}px`);
  }

  /** Trả về true khi hết giờ và đề vừa tự sang câu hoặc phần khác. */
  private tick(): boolean {
    const t = Date.now(), ms = Math.max(0, t - this.last);
    this.last = t;
    if (!this.running) return false;
    const e = this.exam!, s = this.now, section = s.section;
    if (advance(e, s, ms)) {
      this.o.cue('twist');
      this.finishIfDone();
      // Đồng hồ tự chuyển phần không phải là người chơi vừa sửa bài, nên không đóng dấu giờ mới.
      stampChanges(this.save, null);
      this.moved();
      this.alert.textContent = s.section !== section || this.now.phase === 'done' ? 'Hết giờ phần này. Bài đã được nộp.' : 'Hết giờ câu vừa rồi.';
      return true;
    }
    if ((this.sinceSave += ms) > 4000) { this.sinceSave = 0; this.o.persist(); }
    this.showTime();
    return false;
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
    const one = examAttempt(this.exam!, this.now, Date.now());
    this.save.examHistory = [...this.save.examHistory.filter((x) => x.exam !== one.exam || x.seed !== one.seed), one].slice(-HISTORY_MAX);
    this.o.cue('finish');
  }

  private act(f: (e: Exam, s: Sitting) => void) {
    // Vừa hết giờ đúng lúc bấm thì đã sang câu khác, nên lần bấm đó không còn tính.
    if (this.tick() || !this.running) return;
    f(this.exam!, this.now);
    this.finishIfDone();
    this.moved();
  }

  // ---- Danh sách đề ----

  hall(): Node[] {
    const weak = weakTypes(this.save.examHistory);
    return [
      h('h1', { tabindex: '-1' }, 'Phòng thi'),
      h('p', { class: 'lead' }, 'Đề tự soạn, mô phỏng dạng bài test tuyển dụng. Không báo đúng sai cho tới khi nộp.'),
      weak.length > 0 && h('div', { class: 'lesson' }, h('h2', {}, 'Dạng câu nên luyện thêm'), h('ul', { class: 'bars' }, weak.slice(0, 4).map((w) => this.bar(w.type, w.percent, `${w.percent}%`))), h('p', { class: 'fine' }, 'Tính từ lượt gần nhất của mỗi đề.'), this.drillButton(weak[0].type, 'ghost')),
      ...(['MT', 'Consulting'] as const).map((track) => {
        const list = EXAMS.filter((e) => e.track === track && !e.base);
        return list.length > 0 && h('section', { class: 'exams' }, h('h2', {}, track === 'MT' ? 'Management Trainee' : 'Management Consulting'), list.map((e) => this.card(e)));
      }),
      h('p', { class: 'fine' }, 'Đây không phải đề chính thức của công ty nào. Thư mời của nhà tuyển dụng luôn đúng hơn phần mô phỏng này.'),
    ].filter((x) => x instanceof Node);
  }

  /** Một dòng tên, thanh ngang và số. */
  private bar(name: string, percent: number, text: string, more?: string): HTMLElement {
    return h('li', {}, h('span', {}, name), h('b', {}, text), h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: `width:${percent}%` })), more && h('small', {}, more));
  }

  private drillButton(type: string, cls: string): HTMLElement | null {
    const d = drillFor(type);
    if (!d) return null;
    const going = this.going(d.id);
    return h('button', { type: 'button', class: cls, 'data-key': 'next-drill', onclick: () => this.open(d.id, !going) }, going ? `Làm tiếp 5 câu ${type} đang dở` : `Luyện 5 câu ${type} trong ${d.sections[0].minutes} phút`);
  }

  private going(id: string) { return isGoing(this.save.sittings[id]); }

  /** Mức đang chọn: theo người chơi, nếu chưa chọn thì theo bài đang dở hoặc lượt gần nhất. */
  private pickLevel(base: Exam, hard: Exam | undefined): Exam {
    if (!hard) return base;
    const last = this.save.examHistory.filter((x) => x.exam === base.id || x.exam === hard.id).at(-1);
    return this.hard[base.id] ?? (this.going(hard.id) || (!this.going(base.id) && last?.exam === hard.id)) ? hard : base;
  }

  private card(base: Exam): HTMLElement {
    const hard = EXAMS.find((e) => e.base === base.id), e = this.pickLevel(base, hard);
    const s = this.save.sittings[e.id], tries = this.save.examHistory.filter((x) => x.exam === e.id), last = tries.at(-1), percent = (t: { got: number; max: number }) => (t.max ? (t.got / t.max) * 100 : 0);
    const n = e.sections.reduce((a, x) => a + countOf(x), 0), unit = e.sections.every(hasSites) ? 'địa điểm' : 'câu', going = this.going(e.id);
    const parts = e.sections.map((x) => ({ name: x.title, minutes: minutesOf(x) })), min = parts.reduce((a, x) => a + x.minutes, 0), timed = parts.every((x) => x.minutes);
    const level = (x: Exam, name: string) => h('label', { class: 'bin' }, h('input', { type: 'radio', name: `muc-${base.id}`, checked: x === e, 'data-key': `muc-${x.id}`, onchange: () => { this.hard[base.id] = x === hard; this.o.redraw(); } }), name);
    return h('article', { class: `band exam-card${e.level ? ' is-hard' : ''}`, 'data-exam': base.id },
      h('div', { class: 'exam-id' }, h('span', { class: 'exam-icon' }, icon(EXAM_ICON[base.id] ?? 'list')), h('div', {}, h('p', { class: 'exam-family' }, e.family), h('h3', {}, e.base ? e.title.replace(', mức cực khó', '') : e.title), e.level && !e.base && h('p', { class: 'hard-tag' }, 'Cực khó')), last && ring(percent(last), `Lần gần nhất đạt ${points(last.got)}/${last.max}`)),
      hard && h('div', { class: 'bins bins-2 levels-pick', role: 'radiogroup', 'aria-label': `Mức của ${base.title}` }, level(base, 'Chuẩn'), level(hard, 'Cực khó')),
      h('ul', { class: 'exam-facts' }, h('li', {}, icon('clock'), timed ? spell(Math.round(min * 60)) : 'Không giới hạn giờ'), h('li', {}, icon('list'), `${n} ${unit}`), e.lang === 'en' && h('li', {}, icon('service'), 'Tiếng Anh')),
      timed && parts.length > 1 && strip(parts),
      h('p', {}, e.about),
      last && h('div', { class: 'exam-past' }, tries.length > 1 && trend(tries.slice(-8).map(percent)), h('p', { class: 'fine' }, `Lần gần nhất ${points(last.got)}/${last.max}${tries.length > 1 ? `, cao nhất ${points(Math.max(...tries.map((t) => t.got)))}/${last.max}` : ''}.`)),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'primary', 'data-key': `exam-${e.id}`, onclick: () => this.open(e.id, !going) }, going ? 'Làm tiếp' : last ? 'Làm lại' : 'Vào thi'),
        s?.phase === 'done' && h('button', { type: 'button', class: 'ghost', 'data-key': `report-${e.id}`, onclick: () => this.open(e.id, false) }, 'Xem lại bài'), this.practiceButton(e)),
      h('details', { class: 'basis' }, h('summary', {}, 'Mô phỏng dạng thi nào?'), h('p', {}, e.basis)));
  }

  /** Bản không tính giờ, để làm chậm và quay lại câu trước. */
  private practiceButton(e: Exam): HTMLElement {
    const id = `tap:${e.id}`, going = this.going(id);
    return h('button', { type: 'button', class: 'ghost', 'data-key': `practice-${e.id}`, onclick: () => this.open(id, !going) }, going ? 'Tiếp tục bản luyện' : 'Luyện không tính giờ');
  }

  // ---- Làm bài ----

  view(): Node[] {
    const e = this.exam!, s = this.now;
    if (s.phase === 'done') return this.report(e, s);
    if (s.phase === 'intro') return this.intro(e, s);
    if (this.paused) {
      return [h('h1', { tabindex: '-1' }, 'Bài đang tạm dừng'), h('p', { class: 'lead' }, `${e.sections[s.section].title}. ${this.place(e, s)}. Đồng hồ đang đứng và sẽ chạy lại khi bạn làm tiếp.`),
        h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'go', onclick: () => { this.paused = false; this.moved(); } }, 'Làm tiếp'))];
    }
    this.showTime();
    if (s.phase === 'check') return this.check(e, s);
    const sec = e.sections[s.section];
    return isStudy(sec) && stateOf(s, sec).stage !== 'cases' ? this.study(e, s, sec) : this.question(e, s);
  }

  /** Đang ở đâu trong phần này. */
  private place(e: Exam, s: Sitting): string {
    const sec = e.sections[s.section], ids = s.order[s.section], q = questionOf(e, ids[s.at]), a = s.answers[q.id];
    if (q.kind === 'site') return `Địa điểm ${s.at + 1}/${ids.length}, bước ${siteStage(q, a?.kind === 'site' ? a.step : 0)}/4`;
    if (!isStudy(sec)) return `Câu ${s.at + 1}/${ids.length}`;
    const { stage } = stateOf(s, sec), { cases } = sec.phases;
    return stage === 'cases' ? `Câu rời ${cases.indexOf(q.id) + 1}/${cases.length}` : `Bước ${STAGES.indexOf(stage) + 1}/4`;
  }

  private intro(e: Exam, s: Sitting): Node[] {
    const sec = e.sections[s.section], n = s.order[s.section].length, sites = hasSites(sec), study = isStudy(sec);
    const per = sec.minutes && n > 1 ? (sites ? `Khoảng ${Math.round(sec.minutes / n)} phút mỗi nơi` : study ? 'Một đồng hồ cho cả bốn bước' : `Trung bình ${Math.round((sec.minutes * 60) / n)} giây mỗi câu`) : undefined;
    const facts = [
      fact('clock', sec.minutes ? spell(Math.round(sec.minutes * 60)) : sec.secondsPerQuestion ? `${sec.secondsPerQuestion} giây mỗi câu` : 'Không giới hạn giờ', per),
      fact('list', amount(sec), sites ? 'Mỗi nơi bốn bước, bước cuối tính điểm' : undefined),
      sites ? fact('oneway', 'Không quay lại', 'Chốt bước nào là xong bước đó') : study ? fact('oneway', 'Mở báo cáo là khoá', 'Trước đó vẫn đọc lại tài liệu được') : forwardOnly(sec) ? fact('oneway', 'Không quay lại', 'Gửi câu nào là xong câu đó') : fact('loop', 'Được quay lại', 'Bỏ qua, đánh dấu rồi làm sau'),
      sec.calculator !== undefined && (sec.calculator ? fact('calc', 'Được dùng máy tính', study ? 'Có sẵn trong sổ ghi' : 'Có sẵn dưới câu hỏi') : fact('pen', 'Không dùng máy tính', 'Được dùng giấy nháp')),
      e.wrongPenalty ? fact('minus', `Sai trừ ${points(e.wrongPenalty)} điểm`, 'Bỏ trống không bị trừ') : fact('shield', 'Sai không bị trừ', 'Đừng bỏ trống câu nào'),
    ].filter((x) => x instanceof Node);
    const rules = [
      sec.minutes && (e.loseUnsent ? 'Hết giờ thì phần này tự nộp. Câu đang làm mà chưa bấm gửi sẽ không được tính.' : 'Hết giờ thì phần này tự nộp với những câu đã trả lời.'),
      sec.secondsPerQuestion && 'Hết giờ thì tự sang câu kế, câu đó giữ đúng những gì bạn đã chọn.',
      e.tip,
      ...(s.section === 0 ? e.rules ?? [] : []),
      (sec.minutes || sec.secondsPerQuestion) && 'Đồng hồ vẫn chạy khi bạn chuyển sang ứng dụng khác. Về phố hoặc tải lại trang thì đồng hồ dừng.',
    ].filter((x): x is string => !!x);
    const parts = study && sec.pace ? STAGES.map((x, i) => ({ name: STAGE_NAMES[x], minutes: sec.pace![i] })) : e.sections.map((x) => ({ name: x.title, minutes: minutesOf(x) }));
    return [
      h('p', { class: 'fine' }, `${e.sections.length > 1 ? `Phần ${s.section + 1}/${e.sections.length}. ` : ''}Đề mô phỏng do MNT 2 tự biên soạn.`),
      h('h1', { tabindex: '-1' }, sec.title), sec.intro && h('p', { class: 'lead' }, sec.intro),
      parts.length > 1 && parts.every((p) => p.minutes) && !e.practice && h('div', {}, study && h('p', { class: 'fine' }, 'Nên chia giờ như sau:'), strip(parts, study ? -1 : s.section)),
      h('div', { class: 'rules' }, h('ul', { class: 'rule-facts' }, facts), rules.length > 0 && h('ul', { class: 'rule-notes' }, rules.map((r) => h('li', {}, r)))),
      s.section === 0 && e.example && h('div', { class: 'context' }, h('h2', {}, e.example.title), e.example.text.map((t) => h('p', {}, t))),
      h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'go', 'data-key': 'go', onclick: () => { s.phase = 'questions'; this.paused = false; this.moved(); } }, sec.minutes || sec.secondsPerQuestion ? 'Bắt đầu tính giờ' : 'Bắt đầu')),
      this.alert,
    ].filter((x) => x instanceof Node);
  }

  private head(e: Exam, s: Sitting): HTMLElement {
    const sec = e.sections[s.section], ids = s.order[s.section], free = !forwardOnly(sec), where = this.place(e, s), alone = ids.length === 1 && !hasSites(sec);
    const head = h('div', { class: 'exam-head' },
      h('div', { class: 'exam-top' }, h('span', {}, alone ? sec.title : e.sections.length > 1 ? `${sec.title}. ${where}` : where), h('span', { class: 'exam-clock' }, sec.questions[0].kind === 'write' && h('small', {}, 'Thời gian phần này'), this.timer)),
      free ? h('nav', { class: 'exam-nav', 'aria-label': 'Danh sách câu' }, ids.map((id, i) => {
        const done = isAnswered(questionOf(e, id), s.answers[id]), flag = s.flags.includes(id), here = s.phase === 'questions' && i === s.at;
        return h('button', { type: 'button', class: `dot${done ? ' is-done' : s.spent[id] && !here ? ' is-seen' : ''}${flag ? ' is-flag' : ''}`, 'data-nav': i, 'aria-current': here && 'step', 'aria-label': this.dotName(e, s, i), onclick: () => this.act((_, x) => goTo(e, x, i)) }, i + 1);
      })) : isStudy(sec) ? this.stages(s, sec) : hasSites(sec) ? this.siteTrack(e, s) : h('div', { class: 'one-way' }, h('progress', { ...this.progress(e, s), 'aria-label': 'Tiến độ' }), h('span', {}, 'Không quay lại câu trước')),
      this.alert);
    // Khung dữ liệu dính ngay dưới dòng này, mà chiều cao của nó đổi theo đề và cỡ chữ.
    new ResizeObserver(() => { head.parentElement?.style.setProperty('--head', `${head.offsetHeight}px`); this.fit(); }).observe(head);
    return head;
  }

  private dotName(e: Exam, s: Sitting, i: number): string {
    const id = s.order[s.section][i];
    return `Câu ${i + 1}, ${isAnswered(questionOf(e, id), s.answers[id]) ? 'đã trả lời' : s.spent[id] ? 'đã xem, chưa trả lời' : 'chưa xem'}${s.flags.includes(id) ? ', đã đánh dấu' : ''}`;
  }

  /** Case dạng chat: câu dài chiếm phần dài hơn trên thanh tiến độ. */
  private progress(e: Exam, s: Sitting): { max: number; value: number } {
    const ids = s.order[s.section], weights = ids.map((id) => (e.sections[s.section].layout === 'chat' && questionOf(e, id).seconds) || 60), sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    return { max: sum(weights), value: sum(weights.slice(0, s.at)) };
  }

  /** Mỗi địa điểm một cụm bốn đoạn. */
  private siteTrack(e: Exam, s: Sitting): HTMLElement {
    return h('ol', { class: 'site-track', 'aria-hidden': 'true' }, s.order[s.section].map((id, i) => {
      const q = questionOf(e, id), a = s.answers[id], stage = i < s.at ? 5 : i > s.at ? 0 : q.kind === 'site' ? siteStage(q, a?.kind === 'site' ? a.step : 0) : 1;
      return h('li', {}, [1, 2, 3, 4].map((k) => h('i', { class: k < stage ? 'is-done' : k === stage && 'is-now' })));
    }));
  }

  /** Bốn bước của phần nghiên cứu, kèm mốc giờ nên sang bước kế. */
  private stages(s: Sitting, sec: StudySection): HTMLElement {
    const { stage } = stateOf(s, sec), now = STAGES.indexOf(stage), { pace } = sec;
    const until = pace && sec.minutes ? sec.minutes - pace.slice(0, now + 1).reduce((a, b) => a + b, 0) : null;
    return h('div', { class: 'stages' }, h('ol', {}, STAGES.map((x, i) => h('li', { class: i < now && 'is-done', 'aria-current': i === now && 'step' }, now < 2 && i < 2 && i !== now
      ? h('button', { type: 'button', 'data-stage': x, onclick: () => this.act((_, y) => { toStage(y, sec, x); }) }, STAGE_NAMES[x]) : STAGE_NAMES[x]))),
      until !== null && until > 0 && h('span', { class: 'fine' }, `Nên sang bước kế khi đồng hồ còn ${until}:00`));
  }

  /** Ba bước đầu của phần nghiên cứu. */
  private study(e: Exam, s: Sitting, sec: StudySection): Node[] {
    const { stage } = stateOf(s, sec);
    const press = () => {
      // Hai lần sang bước sau không sửa lại được bước trước, nên hỏi lại một lần.
      if (stage !== 'investigate' && !this.asking) {
        const blank = stage === 'analysis' || stage === 'report' ? blankIn(e, s, sec.phases[stage]) : 0;
        this.asking = true;
        document.querySelector('#need')!.replaceChildren(blank ? h('b', {}, `Còn ${blank} câu chưa xong. `) : '', `${stage === 'analysis' ? 'Mở báo cáo rồi thì không sửa phân tích và không xem lại tài liệu được.' : 'Gửi báo cáo rồi thì không sửa được.'} Bấm lần nữa để tiếp tục.`);
        return;
      }
      this.act(goNext);
    };
    return [this.head(e, s), studyPage({ e, s, texts: this.texts }, sec, { save: () => this.o.persist(), set: (q, a) => this.set(q, a) }),
      h('div', { class: 'cta' },
        stage === 'analysis' && h('button', { type: 'button', class: 'ghost', 'data-key': 'prev', onclick: () => this.act((_, y) => { toStage(y, sec, 'investigate'); }) }, 'Đọc lại tài liệu'),
        h('button', { type: 'button', class: 'primary', id: 'go', 'data-key': 'go', onclick: press }, { investigate: 'Sang phân tích', analysis: 'Mở báo cáo', report: 'Gửi báo cáo', cases: '' }[stage]),
        h('span', { class: 'cta-need', id: 'need', role: 'status' }, this.studyNeed(e, s, sec)))];
  }

  private studyNeed(e: Exam, s: Sitting, sec: StudySection): string {
    const { stage } = stateOf(s, sec);
    if (stage === 'investigate' || stage === 'cases') return '';
    const ids = sec.phases[stage];
    return `Đã xong ${ids.length - blankIn(e, s, ids)}/${ids.length} câu.`;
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
    const e = this.exam!, s = this.now, sec = e.sections[s.section];
    if (isStudy(sec) && stateOf(s, sec).stage !== 'cases') { document.querySelector('#need')!.textContent = this.studyNeed(e, s, sec); return; }
    const q = questionOf(e, currentId(s)), a = s.answers[q.id], done = this.ready(q, a);
    const dot = document.querySelector(`[data-nav="${s.at}"]`);
    dot?.classList.toggle('is-done', done);
    dot?.classList.toggle('is-flag', s.flags.includes(q.id));
    dot?.setAttribute('aria-label', this.dotName(e, s, s.at));
    const need = document.querySelector('#need');
    if (need) need.textContent = this.need(q, a);
    const go = document.querySelector<HTMLButtonElement>('#go');
    if (go) { go.textContent = this.goLabel(e, s); go.disabled = forwardOnly(e.sections[s.section]) && !done; }
  }

  /** Đủ để bấm nút chính. */
  private ready(q: ExamQuestion, a: ExamAnswer | undefined): boolean {
    if (q.kind === 'site') return siteReady(q, a?.kind === 'site' ? a : newSite());
    if (q.kind === 'short' && q.maxWords && a?.kind === 'short' && wordsIn(a.text) > q.maxWords) return false;
    return isAnswered(q, a);
  }

  /** Cách trả lời, đặt ngay dưới câu hỏi ở những dạng không chỉ chọn một đáp án. */
  private how(q: ExamQuestion): string {
    if (q.kind === 'rank') return q.pick ? `Chọn ${q.pick} ý, bấm lần lượt từ ý đầu tiên.` : 'Bấm lần lượt từ hạng 1. Bấm lại để bỏ ra.';
    if (q.kind === 'multi') return q.pick ? `Chọn ${q.pick} đáp án.` : 'Có thể chọn nhiều đáp án.';
    return '';
  }

  private need(q: ExamQuestion, a: ExamAnswer | undefined): string {
    if (q.kind === 'judge') return a?.kind === 'judge' && a.most && a.least ? '' : 'Chọn một cách hiệu quả nhất và một cách kém nhất.';
    if (q.kind === 'blend') return `Đã chọn ${a?.kind === 'blend' ? a.picks.length : 0}/${q.pick}.`;
    if (q.kind === 'rank') return a?.kind === 'rank' && a.picks.length === q.answer.length ? '' : q.pick ? `Chọn ${q.pick} ý, bấm lần lượt từ ý đầu tiên.` : 'Bấm lần lượt từ hạng 1.';
    if (q.kind === 'site') return siteNeed(q, a?.kind === 'site' ? a : newSite());
    if (q.kind === 'parts') return `Đã trả lời ${q.parts.filter((p) => isAnswered(p, a?.kind === 'parts' ? a.parts[p.id] : undefined)).length}/${q.parts.length} ý.`;
    if (q.kind === 'fill') return `Đã điền ${a?.kind === 'fill' ? Object.keys(a.blanks).length : 0}/${Object.keys(q.blanks).length} chỗ.`;
    if (q.kind === 'chart') return isAnswered(q, a) ? '' : 'Chọn kiểu biểu đồ và nhập đủ số.';
    if (q.kind === 'short' && q.maxWords && a?.kind === 'short' && wordsIn(a.text) > q.maxWords) return `Rút còn ${q.maxWords} từ để gửi.`;
    if (q.kind === 'multi') return q.pick ? `Đã chọn ${a?.kind === 'multi' ? a.picks.length : 0}/${q.pick}.` : 'Có thể chọn nhiều đáp án.';
    if (q.kind === 'number' && this.texts[q.id]?.trim()) { const v = parseLocal(this.texts[q.id], this.exam!.lang); return v === null ? 'Chỉ nhập số.' : `Ghi nhận: ${numbers(this.exam!)(v)} ${q.unit}`; }
    return '';
  }
  private goLabel(e: Exam, s: Sitting): string {
    const sec = e.sections[s.section], last = s.at + 1 === s.order[s.section].length;
    if (this.toOpen(e, s, questionOf(e, currentId(s)))) return 'Giải thích';
    if (!forwardOnly(sec)) return last ? 'Xem lại và nộp' : 'Câu tiếp';
    const q = questionOf(e, currentId(s)), a = s.answers[q.id], step = a?.kind === 'site' ? a.step : 0;
    if (q.kind === 'site' && step + 1 < siteSteps(q)) return siteStage(q, step) !== 3 ? 'Chốt bước này' : 'Lấy thẻ này';
    if (!last) return q.kind === 'site' ? 'Gửi nhóm này' : 'Gửi câu trả lời';
    const next = e.sections[s.section + 1];
    return !next ? 'Gửi và nộp bài' : next.questions[0].kind === 'write' ? 'Gửi và sang phần khuyến nghị' : 'Gửi và nộp phần này';
  }

  /** Nút chuyển bảng giữ một thứ tự ở mọi câu; bảng câu này cần vẫn mở sẵn. */
  private tabs(list: Exhibit[], first: Exhibit): HTMLElement {
    return h('nav', { class: 'data-tabs', 'aria-label': 'Chuyển dữ liệu' }, list.map((x) => h('button', { type: 'button', class: 'ghost', 'data-tab': x.id, 'data-key': `tab-${x.id}`, 'aria-current': x === first && 'true', onclick: () => {
      const pane = document.querySelector<HTMLElement>('.exam-data')!, el = pane.querySelector<HTMLElement>(`[data-exhibit="${CSS.escape(x.id)}"]`)!;
      pane.scrollTop += el.getBoundingClientRect().top - pane.getBoundingClientRect().top - pane.querySelector<HTMLElement>('.data-tabs')!.offsetHeight - 8;
      // Bảng cuối có thể không cuộn lên tới đỉnh được, nên đánh dấu theo nút vừa bấm.
      this.tabHeld = performance.now() + 300;
      this.markTab(x.id);
    } }, x.short ?? x.title)));
  }
  private tabHeld = 0;
  /** Tô nút của bảng đang nằm trên cùng khung dữ liệu. */
  private markTab(id?: string) {
    const pane = document.querySelector<HTMLElement>('.exam-data'), nav = pane?.querySelector<HTMLElement>('.data-tabs');
    if (!pane || !nav || (!id && performance.now() < this.tabHeld)) return;
    const edge = nav.getBoundingClientRect().bottom + 40, open = id ?? [...pane.querySelectorAll<HTMLElement>('.exhibit')].find((x) => x.getBoundingClientRect().bottom > edge)?.dataset.exhibit;
    nav.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => { if (b.dataset.tab === open) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }

  private question(e: Exam, s: Sitting): Node[] {
    const sec = e.sections[s.section], ids = s.order[s.section], q = questionOf(e, ids[s.at]), chat = sec.layout === 'chat';
    // Phần khuyến nghị nối tiếp case nên vẫn xem lại được mọi thứ đã nhận.
    const past = chat ? [...e.sections.flatMap((x, i) => (i < s.section && x.layout === 'chat' ? s.order[i] : [])), ...ids.slice(0, s.at)] : [];
    const seen = past.flatMap((id) => questionOf(e, id).exhibits ?? []);
    // Trong case, dữ liệu đã nhận luôn nằm cạnh câu hỏi; bảng câu này nêu đầu tiên thì mở sẵn.
    const shown = [...(q.exhibits ?? []).flatMap((id) => e.exhibits.filter((x) => x.id === id)), ...e.exhibits.filter((x) => seen.includes(x.id) && !q.exhibits?.includes(x.id))];
    const data = q.sets ? h('section', { class: 'exam-data', 'data-key': q.id, 'aria-label': 'Các nhóm hình' }, figureSets(q.sets)) : shown.length > 0 && h('section', { class: 'exam-data', 'data-key': shown.map((x) => x.id).join(), 'aria-label': 'Dữ liệu', onscroll: () => this.markTab() },
      shown.length > 1 && this.tabs(e.exhibits.filter((x) => shown.includes(x)), shown[0]),
      shown.map((x) => exhibit(e, x)));
    const free = !forwardOnly(sec), opened = !!s.opened?.includes(q.id), given = s.answers[q.id];
    return [
      this.head(e, s),
      h('div', { class: `exam-grid${data ? '' : ' is-single'}${e.mono ? ' mono' : ''}` },
        past.length > 0 && h('details', { class: 'notebook transcript' }, h('summary', {}, `Xem lại các câu trước (${past.length})`), past.map((id) => { const p = questionOf(e, id); return h('div', { class: 'turn' }, (p.say ?? []).map((t) => h('p', { class: 'bubble' }, t)), h('p', { class: 'bubble' }, p.text), h('p', { class: 'bubble mine' }, answerText(e, s, p, s.answers[id]))); })),
        data,
        h('section', { class: 'ask', 'aria-label': 'Câu hỏi' },
          (q.say ?? []).map((t) => h('p', { class: 'bubble' }, t)),
          q.kind === 'site' ? siteStep(e, q, s.answers[q.id], (a) => this.set(q, a)) : [
            h('h1', { class: 'exam-q', id: 'prompt', tabindex: '-1' }, q.kind === 'fill' ? 'Điền vào chỗ trống' : e.mono ? strings(q.text) : q.text),
            this.how(q) && h('p', { class: 'hint how' }, this.how(q)),
            h('fieldset', { class: 'plain', disabled: opened }, answerInputs({ e, s, texts: this.texts, solo: true }, q, given, (a) => this.set(q, a))),
            opened && this.explained(e, s, q, given)],
          sec.calculator && calculatorBox(e).el)),
      h('div', { class: 'cta' },
        free && h('button', { type: 'button', class: 'ghost', 'data-key': 'prev', disabled: s.at === 0, onclick: () => this.act((x, y) => goTo(x, y, y.at - 1)) }, 'Câu trước'),
        !free && h('button', { type: 'button', class: 'ghost', id: 'skip', 'data-key': 'skip', onclick: () => this.skip(q) }, q.kind === 'site' ? 'Bỏ địa điểm này' : 'Bỏ qua'),
        h('button', { type: 'button', class: 'primary', id: 'go', 'data-key': 'go', disabled: !free && !this.ready(q, s.answers[q.id]), onclick: () => this.press(e, s, q) }, this.goLabel(e, s)),
        free && h('button', { type: 'button', class: 'ghost', 'data-key': 'flag', 'aria-pressed': String(s.flags.includes(q.id)), onclick: (ev: Event) => {
          s.flags = s.flags.includes(q.id) ? s.flags.filter((x) => x !== q.id) : [...s.flags, q.id];
          (ev.currentTarget as HTMLElement).setAttribute('aria-pressed', String(s.flags.includes(q.id)));
          this.o.persist();
          this.refresh();
        } }, 'Đánh dấu'),
        h('span', { class: 'cta-need', id: 'need', role: 'status' }, this.need(q, s.answers[q.id]))),
    ];
  }

  /** Bản luyện có kiểu quy luật: lần bấm đầu mở lời giải, lần sau mới sang câu kế. */
  private press(e: Exam, s: Sitting, q: ExamQuestion) {
    if (!this.toOpen(e, s, q)) { this.act(goNext); return; }
    s.opened = [...(s.opened ?? []), q.id];
    this.o.persist();
    this.o.redraw();
    const box = document.querySelector<HTMLElement>('.explained');
    box?.focus({ preventScroll: true });
    box?.scrollIntoView({ block: 'nearest' });
    document.querySelector('.dot[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  private toOpen(e: Exam, s: Sitting, q: ExamQuestion) { return explainsNow(e, q) && isAnswered(q, s.answers[q.id]) && !s.opened?.includes(q.id); }

  private explained(e: Exam, s: Sitting, q: ExamQuestion, a: ExamAnswer | undefined): HTMLElement {
    const right = gradeExam(q, a).mark === 'right', reason = q.kind === 'single' && a?.kind === 'single' ? q.options.find((o) => o.id === a.pick)?.reason : slipOf(q, a)?.reason;
    return h('div', { class: `explained after calc-${right ? 'ok' : 'off'}`, tabindex: '-1' },
      h('p', { class: 'after-title' }, right ? 'Đúng rồi.' : ['Chưa đúng. Đáp án: ', keyText(e, s, q), '.']),
      h('p', { class: 'fine' }, `Dạng: ${q.group}`), !right && reason && h('p', {}, reason), h('p', {}, q.explain));
  }

  /** Bài không cho quay lại nên phải bấm hai lần mới bỏ qua. Câu bỏ qua thì không giữ câu trả lời dở. */
  private skip(q: ExamQuestion) {
    if (!this.asking) {
      this.asking = true;
      document.querySelector('#need')!.textContent = q.kind === 'site' ? 'Bỏ địa điểm này thì mất hết điểm của nó. Bấm lần nữa để bỏ.' : 'Bỏ qua thì không quay lại câu này được. Bấm lần nữa để bỏ qua.';
      return;
    }
    this.act(skipQuestion);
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
      h('div', { class: 'score' }, h('div', { class: 'score-ring' }, ring(r.percent, `Đạt ${points(r.percent)}%`), h('p', { class: 'score-num' }, h('b', {}, points(r.got)), h('span', {}, `/${r.max}`))),
        h('div', {}, h('h1', { tabindex: '-1' }, `Đạt ${points(r.percent)}% số điểm`), h('ul', { class: 'tally' }, ([['right', 'đúng'], ['part', 'đúng một phần'], ['wrong', 'sai'], ['blank', 'bỏ trống']] as const).filter(([m]) => m !== 'part' || part).map(([m, name]) => h('li', {}, icon(MARK_ICON[m]), h('b', {}, count(m)), ` ${name}`))), h('p', {}, `${e.title}, dùng ${spell(r.seconds)}.${before ? ` Lần trước ${points(before.got)}/${before.max}.` : ''}`),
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
      ...e.sections.filter(isStudy).map((x) => studyReview(e, s, x)),
      h('h2', {}, 'Nhịp làm bài'),
      h('p', { class: 'fine' }, r.rows.some((x) => x.seconds) ? 'Cột là thời gian đã dùng, vạch ngang là thời gian nên dùng. Ba câu lâu nhất có ghi giờ. Bấm một câu để xem lời giải.' : 'Bấm một câu để xem lời giải.'),
      rhythm(r.rows.map((x) => ({ id: x.q.id, mark: x.mark, seconds: x.seconds, target: x.seconds ? x.q.seconds : undefined, label: `${MARKS[x.mark]}${x.seconds ? `, ${spell(x.seconds)}${x.q.seconds ? `, nên dùng ${spell(x.q.seconds)}` : ''}` : ''}`, time: x.seconds ? short(x.seconds) : undefined })), this.beat, (id) => {
        this.filter = 'all';
        this.beat = id;
        this.o.redraw();
        const row = document.querySelector<HTMLDetailsElement>(`[data-row="${CSS.escape(id)}"]`);
        if (row) { row.open = true; row.scrollIntoView({ block: 'start' }); row.querySelector('summary')?.focus({ preventScroll: true }); }
      }),
      h('h2', {}, 'Theo dạng câu'),
      h('ul', { class: 'bars types' }, r.types.map((t) => this.bar(t.type, (t.got / t.max) * 100, `${points(t.got)}/${t.max}`, t.seconds ? `${short(t.seconds / t.count)} mỗi câu${t.target ? `, nên dùng ${short(t.target / t.count)}` : ''}` : undefined))),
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
    return h('details', { class: `review mark-${x.mark}`, 'data-row': q.id }, h('summary', {}, h('span', {}, `${n}. ${titleOf(q)}`), h('b', {}, x.mark === 'blank' ? `Bỏ qua${q.seconds ? ` (chuẩn ${spell(q.seconds)})` : ''}` : `${MARKS[x.mark]}${x.seconds ? `, ${spell(x.seconds)}` : ''}${x.slow ? ' (chậm)' : ''}`)),
      h('div', { class: `solution${e.mono ? ' mono' : ''}` },
        q.sets && figureSets(q.sets),
        e.mono && h('p', {}, strings(q.text).slice(1)),
        e.exhibits.filter((d) => q.exhibits?.includes(d.id)).map((d) => exhibit(e, d)),
        q.kind !== 'site' && !selfRated(q) && h('dl', {}, h('dt', {}, 'Bạn trả lời'), h('dd', {}, answerText(e, s, q, a)), h('dt', {}, 'Đáp án'), h('dd', {}, keyText(e, s, q), q.kind === 'single' && q.options.filter((o) => o.id === q.answer && o.figure).map((o) => figure(o.figure!, nameOf(s, q, o))))),
        goals.length > 0 && a && h('ul', {}, goals.map((g) => h('li', {}, `${g.label}${g.value === undefined ? '' : `: trung bình ${nf(Math.round(g.value * 100) / 100)}`}, ${g.met ? 'đạt' : 'chưa đạt'}`))),
        slip && h('p', {}, slip.reason), causes.length > 0 && h('p', {}, h('strong', {}, 'Kiểu lỗi: '), `${causes.map((c) => CAUSES[c]).join(', ')}.`),
        q.kind === 'site' ? siteSolution(e, q, a?.kind === 'site' ? a : null) : h('p', {}, q.explain),
        q.kind === 'parts' && h('ol', { type: 'a' }, q.parts.map((p) => { const mine = a?.kind === 'parts' ? a.parts[p.id] : undefined; return h('li', {}, h('strong', {}, p.text), ` ${MARKS[gradeExam(p, mine).mark]}.`, p.explain && ` ${p.explain}`, ' ', slipOf(p, mine)?.reason, p.kind !== 'number' && h('ul', {}, p.options.filter((o) => o.reason).map((o) => h('li', {}, h('strong', {}, `${nameOf(s, p, o)}: `), o.reason ?? '')))); })),
        q.kind === 'chart' && a && h('p', {}, `Số nhập đúng: ${q.points.filter((_, i) => pointRight(q, a, i)).length}/${q.points.length}.`),
        q.kind === 'chart' && plot(q.answer, q.points.map((p) => p.label), q.points.map((p) => p.answer), q.unit, 'Biểu đồ đúng', nf),
        reasons.length > 0 && h('ul', {}, reasons.map((o) => h('li', {}, h('strong', {}, `${nameOf(s, q, o)}: `), o.reason ?? ''))),
        selfRated(q) && this.selfCheck(q, s)));
  }

  private rubric(rows: { name: string; levels: string[]; mistake: string }[], w: { ticks: number[] }): HTMLElement {
    const total = h('b', {}), sum = () => { const done = rows.filter((_, i) => (w.ticks[i] ?? -1) >= 0).length; total.textContent = done < rows.length ? `Đã chấm ${done}/${rows.length} dòng` : `Bạn tự chấm ${w.ticks.reduce((a, b) => a + b, 0)}/${rows.length * 2}`; };
    sum();
    return h('div', { class: 'judge' }, h('p', {}, h('strong', {}, 'Bạn tự chấm. '), 'Điểm này đứng riêng, không cộng vào điểm bài thi. Giọng nói và cách phát âm không tính.'),
      rows.map((r, i) => h('fieldset', { class: 'statement' }, h('legend', {}, r.name),
        h('div', { class: 'levels' }, r.levels.map((t, k) => h('label', { class: 'option' }, h('input', { type: 'radio', name: `rubric-${i}`, checked: w.ticks[i] === k, 'data-key': `rubric-${i}-${k}`, onchange: () => { w.ticks = rows.map((_, j) => (j === i ? k : w.ticks[j] ?? -1)); this.o.persist(); sum(); } }), h('span', {}, h('b', {}, `${k}. `), t)))),
        h('p', { class: 'fine' }, `Lỗi hay gặp: ${r.mistake}`))), h('p', { class: 'practice' }, total));
  }

  private selfCheck(q: WriteQ, s: Sitting): HTMLElement {
    const a = s.answers[q.id], w = a?.kind === 'write' || a?.kind === 'short' ? a : null;
    return h('div', { class: 'solution' }, h('p', { class: 'context' }, w?.text ?? 'Bạn chưa viết gì.'),
      w && q.rubric && this.rubric(q.rubric, w),
      w && !q.rubric && h('div', { class: 'options' }, q.checklist?.map((t, i) => h('label', { class: 'option' }, h('input', { type: 'checkbox', checked: w.ticks.includes(i), 'data-key': `tick-${i}`, onchange: (ev: Event) => { w.ticks = (ev.target as HTMLInputElement).checked ? [...w.ticks, i] : w.ticks.filter((k) => k !== i); this.o.persist(); } }), h('span', {}, t)))),
      h('p', {}, h('strong', {}, 'Bài mẫu: '), q.sample));
  }
}
