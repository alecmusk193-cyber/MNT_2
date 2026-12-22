import { MISSIONS } from '../content';
import { gradeCalc, isComplete, linesOf, openedSources, picksOf, scoreMission, shuffled, usableCards } from '../engine/engine';
import { moodAt } from '../engine/mood';
import { loadSave, newRun, writeSave, type Run, type Save } from '../engine/save';
import type { Answer, AnswerOf, Line, Mission, Option, Source, Step, StepOf } from '../engine/types';
import { PLACES, type SiteId } from '../world/layout';
import { CALM, type Pin, type WorldView } from '../world/view';
import { World2D } from '../world/world2d';
import { PLACE_STATUS, STEP_TITLE } from '../content/titles';
import { avatar } from './avatar';
import { h } from './dom';
import { parseNumber } from './number';
import { resultView } from './result';

/** Việc nào trong bước xếp ưu tiên nằm ở đâu trong cửa hàng. */
const RANK_PLACE: Record<string, string> = { chiller: 'chiller', mai: 'service', queue: 'checkout', dock: 'dock', online: 'online', promo: 'kpi' };
const TRACK_NAME: Record<SiteId, string> = { mt: 'Management Trainee', consulting: 'Management Consulting' };

export class App {
  private save: Save = loadSave(MISSIONS);
  private world: WorldView | null = null;
  private stage = h('div', { class: 'stage' });
  private panel = h('main', { class: 'panel', tabindex: '-1' });
  private viewBtn = h('button', { type: 'button', class: 'ghost', id: 'view-toggle', onclick: () => this.toggleView() });
  private homeBtn = h('button', { type: 'button', class: 'brand', onclick: () => this.goHome() }, 'MNT 2');
  private crumb = h('span', { class: 'crumb' });
  private wideBtn = h('button', { type: 'button', class: 'wide', hidden: true, onclick: () => { this.looking = null; this.syncWorld(); } }, 'Nhìn toàn cảnh');
  private notice = h('div', { class: 'notice', role: 'status' });
  private no3d = false;
  private storageOk = true;
  /** Chỗ máy quay đang nhìn trong bước quan sát. */
  private looking: string | null = null;
  private calcText = '';
  private confirmRestart: SiteId | null = null;

  constructor(private root: HTMLElement) {}

  start() {
    this.root.replaceChildren(
      h('header', { class: 'bar' }, this.homeBtn, this.crumb, this.viewBtn),
      h('div', { class: 'body' }, h('section', { class: 'stage-wrap', 'aria-label': 'Quang cảnh' }, this.stage, this.wideBtn, this.notice), this.panel),
    );
    this.storageOk = writeSave(this.save);
    this.render();
    const asked = new URLSearchParams(location.search).get('view');
    if (asked === '2d' || asked === '3d') this.save.view = asked;
    void this.openWorld(this.save.view ?? '3d');
    setInterval(() => this.tickClock(), 1000);
    addEventListener('pagehide', () => this.persist());
  }

  // ---- Thế giới 3D hoặc 2D ----

  private async openWorld(kind: '3d' | '2d') {
    // Chữ trên biển hiệu vẽ bằng canvas nên phải có font trước.
    await Promise.all(['700', '800'].map((w) => document.fonts.load(`${w} 24px Phudu`, 'Hạt Nắng Mây Trắng').catch(() => [])));
    this.world?.dispose();
    this.world = null;
    if (kind === '3d') {
      try {
        const { World3D } = await import('../world/world3d');
        this.world = new World3D(this.stage, (why) => this.fallTo2d(why));
      } catch (e) {
        console.warn('Không dựng được 3D, chuyển sang bản 2D.', e);
        this.stage.replaceChildren();
        this.no3d = true;
        this.say('Trình duyệt này không chạy được 3D nên bạn đang chơi bản 2D. Nội dung và cách chấm điểm giống hệt.');
      }
    }
    this.world ??= new World2D(this.stage);
    this.stage.dataset.view = this.world.kind;
    this.viewBtn.textContent = this.world.kind === '3d' ? 'Xem bản 2D' : 'Xem bản 3D';
    this.viewBtn.hidden = this.no3d;
    this.syncWorld();
  }

  private toggleView() {
    const next = this.world?.kind === '3d' ? '2d' : '3d';
    this.save.view = next;
    this.persist();
    this.say('');
    void this.openWorld(next);
  }

  private fallTo2d(why: 'lost' | 'slow') {
    // Người chơi đã tự chọn 3D thì không đổi thay họ chỉ vì chậm.
    if (why === 'slow' && this.save.view === '3d') return;
    this.say(why === 'slow' ? 'Bản 3D chạy chậm trên máy này nên game đã chuyển sang 2D. Bạn có thể đổi lại ở góc trên.' : 'Trình duyệt vừa ngắt phần 3D nên game đã chuyển sang 2D. Bài làm của bạn vẫn còn.');
    void this.openWorld('2d');
  }

  private say(text: string) {
    this.notice.replaceChildren(...(text ? [h('p', {}, text), h('button', { type: 'button', class: 'ghost', onclick: () => this.say('') }, 'Đã hiểu')] : []));
  }

  // ---- Trạng thái ----

  private get mission(): Mission | null { return MISSIONS.find((m) => m.site === this.save.active) ?? null; }
  private get run(): Run | null { return this.save.active ? this.save.runs[this.save.active] ?? null : null; }

  private persist() { this.storageOk = writeSave(this.save); }

  private tickClock() {
    const r = this.run;
    if (!r || r.done || document.hidden) return;
    r.seconds++;
    if (r.seconds % 10 === 0) this.persist();
  }

  private open(site: SiteId, fresh: boolean) {
    if (fresh || !this.save.runs[site]) this.save.runs[site] = newRun();
    this.save.active = site;
    this.confirmRestart = null;
    this.enterStep();
  }

  private goHome() {
    this.save.active = undefined;
    this.confirmRestart = null;
    this.looking = null;
    this.persist();
    this.render(true);
  }

  private enterStep() {
    this.looking = null;
    this.calcText = '';
    this.persist();
    this.render(true);
  }

  private setAnswer(a: Answer) {
    const m = this.mission!, r = this.run!;
    r.answers[m.steps[r.index].id] = a;
    this.persist();
    this.render();
  }

  private commit() {
    const m = this.mission!, r = this.run!, step = m.steps[r.index];
    if (step.kind === 'calc') {
      const value = parseNumber(this.calcText);
      if (value === null) return;
      r.answers[step.id] = { kind: 'calc', value };
    }
    if (step.kind === 'talk' && !r.answers[step.id]) r.answers[step.id] = { kind: 'talk' };
    if (!isComplete(m, step, r.answers[step.id], r.answers)) return;
    if (this.hasAftermath(step)) {
      r.committed = true;
      this.persist();
      this.render();
      this.panel.querySelector<HTMLElement>('.after')?.scrollIntoView({ block: 'nearest', behavior: SCROLL });
    } else this.next();
  }

  /** Bước có lời đáp, diễn biến hoặc đáp án cần xem trước khi đi tiếp. */
  private hasAftermath(step: Step): boolean {
    if (step.kind === 'calc') return true;
    const o = this.chosenOption(step);
    return !!(o?.reply || o?.outcome);
  }

  private chosenOption(step: Step): Option | undefined {
    const list = step.kind === 'talk' ? step.choice?.options : step.kind === 'decide' ? step.options : undefined;
    return list?.find((o) => o.id === picksOf(this.run!.answers[step.id])[0]);
  }

  private next() {
    const m = this.mission!, r = this.run!;
    r.committed = false;
    if (r.index + 1 < m.steps.length) r.index++;
    else {
      r.done = true;
      const { total } = scoreMission(m, r.answers);
      this.save.best[m.site] = Math.max(total, this.save.best[m.site] ?? 0);
    }
    this.enterStep();
  }

  // ---- Đồng bộ cảnh ----

  private syncWorld() {
    this.wideBtn.hidden = !this.looking;
    const w = this.world;
    if (!w) return;
    const m = this.mission, r = this.run;
    if (!m || !r) {
      w.setMood({ ...CALM, queue: 4, truck: true });
      w.show('hub');
      w.setPins(MISSIONS.map((x): Pin => ({ id: x.site, place: x.site, label: x.track === 'MT' ? 'Ca trực MT' : 'Ca tư vấn', state: 'open', onPick: () => this.open(x.site, !!this.save.runs[x.site]?.done) })));
      return;
    }
    const step = m.steps[r.index];
    w.setMood(moodAt(m, r.done ? m.steps.length : r.index + (r.committed ? 1 : 0), r.answers));
    const place = (id: string) => m.places.find((p) => p.id === id)?.label ?? id;
    if (r.done) { w.show(m.site); w.setPins([]); return; }

    if (step.kind === 'inspect') {
      const opened = picksOf(r.answers[step.id]);
      w.show(m.site, this.looking ?? (m.site === 'consulting' ? 'dataroom' : undefined));
      w.setPins(step.items.map((s): Pin => {
        const seen = opened.includes(s.id);
        const full = !seen && opened.length >= step.maxOpen;
        return { id: s.id, place: s.place, label: (seen && m.site === 'mt' && PLACE_STATUS[s.place]) || (PLACES[m.site][s.place].short ?? place(s.place)), state: seen ? 'done' : full ? 'muted' : 'open', badge: seen ? '✓' : full ? undefined : '?', onPick: full ? undefined : () => this.openSource(s.id) };
      }));
    } else if (step.kind === 'rank') {
      const order = picksOf(r.answers[step.id]);
      w.show(m.site);
      w.setPins(step.items.map((i): Pin => {
        const n = order.indexOf(i.id) + 1;
        return { id: i.id, place: RANK_PLACE[i.id], label: PLACE_STATUS[RANK_PLACE[i.id]], state: n ? 'done' : 'open', badge: n ? String(n) : undefined, onPick: () => this.toggleRank(i.id) };
      }));
    } else {
      w.show(m.site, step.place);
      w.setPins([{ id: step.id, place: step.place, label: place(step.place), state: 'current' }]);
    }
  }

  // ---- Vẽ khung bên phải ----

  private render(toTop = false) {
    const m = this.mission, r = this.run;
    const focusKey = (document.activeElement as HTMLElement | null)?.dataset?.key;
    const caret = document.activeElement instanceof HTMLInputElement ? document.activeElement.selectionStart : null;
    this.root.dataset.site = m?.site ?? 'home';
    this.root.dataset.screen = !m || !r ? 'home' : r.done ? 'result' : 'step';
    this.root.dataset.kind = m && r && !r.done ? m.steps[r.index].kind : '';
    this.homeBtn.title = m ? 'Về phố' : '';
    this.homeBtn.textContent = m ? '‹ Về phố' : 'MNT 2';
    this.crumb.textContent = m ? m.title : '';
    this.panel.replaceChildren(...(!m || !r ? this.homeView() : r.done ? this.doneView(m, r) : this.stepView(m, r)));
    if (!this.storageOk) this.panel.prepend(h('p', { class: 'warn' }, 'Trình duyệt đang chặn lưu dữ liệu. Bạn vẫn chơi được, nhưng tải lại trang sẽ mất bài.'));
    this.syncWorld();
    if (toTop) {
      this.panel.scrollTop = 0;
      this.panel.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    } else if (focusKey) {
      const el = this.panel.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`);
      el?.focus({ preventScroll: true });
      if (el instanceof HTMLInputElement && caret !== null && el.type === 'text') el.setSelectionRange(caret, caret);
    }
  }

  private homeView(): Node[] {
    return [
      h('h1', { tabindex: '-1' }, 'Hôm nay bạn cầm ca hay cầm case?'),
      h('p', { class: 'lead' }, 'Hai nhiệm vụ, mỗi nhiệm vụ 5 đến 8 phút. Bạn ra quyết định, thế giới phản ứng, cuối màn có lý do cho từng điểm.'),
      ...MISSIONS.map((m) => {
        const run = this.save.runs[m.site];
        const best = this.save.best[m.site];
        const going = run && !run.done && (run.index > 0 || Object.keys(run.answers).length > 0);
        return h('article', { class: `ticket ticket-${m.site}` },
          h('p', { class: 'ticket-track' }, TRACK_NAME[m.site]),
          h('h2', {}, m.title),
          h('p', {}, m.tagline),
          best !== undefined && h('p', { class: 'ticket-best' }, `Điểm cao nhất: ${best}/100`),
          h('div', { class: 'row' },
            h('button', { type: 'button', class: 'primary', 'data-key': `open-${m.site}`, onclick: () => this.open(m.site, !going) }, going ? `Tiếp tục ở bước ${run.index + 1}/${m.steps.length}` : run?.done ? 'Chơi lại' : 'Bắt đầu'),
            going && h('button', { type: 'button', class: 'ghost', 'data-key': `again-${m.site}`, onclick: () => { if (this.confirmRestart === m.site) this.open(m.site, true); else { this.confirmRestart = m.site; this.render(); } } },
              this.confirmRestart === m.site ? 'Bấm lần nữa để xoá bài đang làm' : 'Làm lại từ đầu'),
            run?.done && h('button', { type: 'button', class: 'ghost', onclick: () => this.open(m.site, false) }, 'Xem lại phản hồi'),
          ));
      }),
      h('p', { class: 'fine' }, 'Cửa hàng, nhân vật và số liệu đều là hư cấu. Bài làm chỉ lưu trong trình duyệt này.'),
    ];
  }

  private doneView(m: Mission, r: Run): Node[] {
    return resultView(m, scoreMission(m, r.answers), r.seconds, () => this.open(m.site, true), () => this.goHome());
  }

  private stepView(m: Mission, r: Run): Node[] {
    const step = m.steps[r.index];
    const a = r.answers[step.id];
    const prompt = step.kind === 'talk' ? step.choice?.prompt : step.prompt;
    const placeName = step.id === 'dataroom' ? 'Phòng dữ liệu' : m.places.find((p) => p.id === step.place)?.label ?? '';
    const heading = STEP_TITLE[step.id] ?? 'Bước tiếp theo';
    const body = r.committed ? this.committedView(step) : this.workView(m, r, step, a);
    return [
      h('div', { class: 'progress' },
        h('span', {}, `Bước ${r.index + 1}/${m.steps.length}`), h('span', {}, step.clock ? `${step.clock}, ${placeName.toLowerCase()}` : placeName),
        h('progress', { max: m.steps.length, value: r.index + (r.committed ? 1 : 0), 'aria-label': 'Tiến độ' })),
      h('div', {}, step.twist && h('p', { class: 'twist' }, 'Tình tiết mới'), h('h1', { tabindex: '-1' }, heading)),
      ...this.linesView(m, linesOf(step, r.answers)),
      prompt ? h('p', { class: 'prompt', id: 'prompt' }, prompt) : '',
      ...body,
      this.notebook(m, r, step),
      this.cta(m, r, step, a),
    ].filter((x): x is HTMLElement => x !== '');
  }

  private linesView(m: Mission, lines: Line[]): HTMLElement[] {
    return lines.map((l) => {
      const c = m.characters.find((x) => x.id === l.who);
      return h('div', { class: 'line' }, avatar(l.who), h('div', {}, h('p', { class: 'line-who' }, c?.name ?? l.who, h('span', {}, c ? ` ${c.role}` : '')), h('p', { class: 'line-text' }, l.text)));
    });
  }

  private committedView(step: Step): HTMLElement[] {
    const m = this.mission!, r = this.run!;
    if (step.kind === 'calc') {
      const g = gradeCalc(step, (r.answers[step.id] as AnswerOf<'calc'>).value);
      return [
        ...(step.table ? [dataTable(null, step.table)] : []),
        h('div', { class: `after calc-${g.correct ? 'ok' : g.points > 0 ? 'near' : 'off'}` },
          h('p', { class: 'after-title' }, g.correct ? `Đúng, ${withUnit(step.answer, step.unit)}.` : `${g.points > 0 ? 'Gần đúng. ' : ''}Bạn trả lời ${fmt((r.answers[step.id] as AnswerOf<'calc'>).value)}, đáp án là ${withUnit(step.answer, step.unit)}.`),
          h('p', {}, g.reason)),
      ];
    }
    const o = this.chosenOption(step)!;
    return [
      h('div', { class: 'chosen' }, h('p', { class: 'chosen-label' }, 'Bạn đã chọn'), h('p', {}, o.text)),
      h('div', { class: 'after', 'aria-live': 'polite' }, ...(o.reply ? this.linesView(m, [o.reply]) : []), o.outcome && h('p', { class: 'outcome' }, o.outcome)),
    ];
  }

  private workView(m: Mission, r: Run, step: Step, a: Answer | undefined): HTMLElement[] {
    switch (step.kind) {
      case 'talk':
        return step.choice ? [this.options(step.id, step.choice.options, picksOf(a)[0], (id) => this.setAnswer({ kind: 'talk', option: id }))] : [];
      case 'decide':
        return [this.options(step.id, step.options, picksOf(a)[0], (id) => this.setAnswer({ kind: 'decide', option: id }))];
      case 'inspect': return this.inspectView(m, step, picksOf(a));
      case 'calc': return this.calcView(step);
      case 'rank': return this.rankView(step, picksOf(a));
      case 'classify': return this.classifyView(step, a?.kind === 'classify' ? a.put : {});
      case 'recommend': return this.recommendView(m, r, step, a?.kind === 'recommend' ? a : { kind: 'recommend', conclusion: '', evidence: [], next: '' });
    }
  }

  private options(name: string, list: { id: string; text: string }[], chosen: string | undefined, pick: (id: string) => void): HTMLElement {
    return h('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': 'prompt' }, shuffled(list, this.run!.seed).map((o) =>
      h('label', { class: 'option' }, h('input', { type: 'radio', name, value: o.id, checked: o.id === chosen, 'data-key': `${name}-${o.id}`, onchange: () => pick(o.id) }), h('span', {}, o.text))));
  }

  private openSource(id: string) {
    const step = this.mission!.steps[this.run!.index] as StepOf<'inspect'>;
    const opened = picksOf(this.run!.answers[step.id]);
    this.looking = step.items.find((s) => s.id === id)!.place;
    if (!opened.includes(id)) {
      if (opened.length >= step.maxOpen) return;
      this.setAnswer({ kind: 'inspect', opened: [...opened, id] });
    } else this.render();
    this.panel.querySelector<HTMLElement>(`[data-source="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: SCROLL });
  }

  private inspectView(m: Mission, step: StepOf<'inspect'>, opened: string[]): HTMLElement[] {
    const limited = step.maxOpen < step.items.length;
    const count = limited ? `Đã mở ${opened.length}/${step.maxOpen} nguồn.` : `Đã xem ${opened.length}/${step.items.length} chỗ.`;
    return [
      h('p', { class: 'hint' }, `${count} Bấm vào ghim trong cảnh, hoặc chọn ở đây.`),
      h('div', { class: 'sources' }, shuffled(step.items, this.run!.seed).map((s) => opened.includes(s.id)
        ? this.sourceCard(s, this.looking === s.place)
        : h('button', { type: 'button', class: 'source-closed', 'data-key': `src-${s.id}`, disabled: opened.length >= step.maxOpen, onclick: () => this.openSource(s.id) },
          h('span', {}, limited ? m.places.find((p) => p.id === s.place)?.label ?? s.title : s.title), h('span', { class: 'source-act' }, 'Mở')))),
    ];
  }

  private sourceCard(s: Source, active = false): HTMLElement {
    return h('article', { class: `source ${active ? 'is-active' : ''}`, 'data-source': s.id }, h('h3', {}, s.title), h('ul', {}, s.info.map((i) => h('li', {}, i))));
  }

  private toggleRank(id: string) {
    const step = this.mission!.steps[this.run!.index];
    const order = picksOf(this.run!.answers[step.id]);
    this.setAnswer({ kind: 'rank', order: order.includes(id) ? order.filter((x) => x !== id) : [...order, id] });
  }

  private rankView(step: StepOf<'rank'>, order: string[]): HTMLElement[] {
    const text = (id: string) => step.items.find((i) => i.id === id)!.text;
    const move = (i: number, d: number) => { const o = [...order]; [o[i], o[i + d]] = [o[i + d], o[i]]; this.setAnswer({ kind: 'rank', order: o }); };
    const rest = shuffled(step.items, this.run!.seed).filter((i) => !order.includes(i.id));
    return [
      h('p', { class: 'hint' }, 'Bấm lần lượt từ việc cần làm trước nhất, ở đây hoặc trên ghim trong cảnh. Bấm lại để bỏ ra.'),
      h('ol', { class: 'ranked' }, order.map((id, i) => h('li', {},
        h('button', { type: 'button', class: 'rank-item', 'data-key': `rank-${id}`, onclick: () => this.toggleRank(id) }, h('b', {}, i + 1), h('span', {}, text(id))),
        h('button', { type: 'button', class: 'nudge', 'data-key': `up-${id}`, disabled: i === 0, 'aria-label': `Đưa “${text(id)}” lên`, onclick: () => move(i, -1) }, '▲'),
        h('button', { type: 'button', class: 'nudge', 'data-key': `down-${id}`, disabled: i === order.length - 1, 'aria-label': `Đưa “${text(id)}” xuống`, onclick: () => move(i, 1) }, '▼')))),
      h('div', { class: 'unranked' }, rest.map((i) => h('button', { type: 'button', class: 'rank-item', 'data-key': `rank-${i.id}`, onclick: () => this.toggleRank(i.id) }, h('b', {}, '+'), h('span', {}, i.text)))),
    ];
  }

  private calcView(step: StepOf<'calc'>): HTMLElement[] {
    const input = h('input', {
      type: 'text', inputmode: 'decimal', autocomplete: 'off', id: 'calc-input', 'data-key': 'calc', value: this.calcText, 'aria-labelledby': 'prompt',
      oninput: (e: Event) => { this.calcText = (e.target as HTMLInputElement).value; this.syncCta(); },
      onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') this.commit(); },
    });
    return [
      ...(step.table ? [dataTable(null, step.table)] : []),
      h('div', { class: 'calc' }, input, h('span', {}, step.unit),
        // Bàn phím số trên điện thoại thường không có dấu trừ.
        step.allowNegative && h('button', { type: 'button', class: 'ghost', onclick: () => { this.calcText = /^\s*[-−]/.test(this.calcText) ? this.calcText.replace(/^\s*[-−]/, '') : `-${this.calcText}`; input.value = this.calcText; this.syncCta(); input.focus(); } }, 'Đổi dấu ±')),
    ];
  }

  private classifyView(step: StepOf<'classify'>, put: Record<string, string>): HTMLElement[] {
    return shuffled(step.items, this.run!.seed).map((s) => h('fieldset', { class: 'statement' }, h('legend', {}, s.text),
      h('div', { class: 'bins' }, step.bins.map((b, i) => h('label', { class: `bin bin-${i}` },
        h('input', { type: 'radio', name: s.id, checked: put[s.id] === b.id, 'data-key': `${s.id}-${b.id}`, onchange: () => this.setAnswer({ kind: 'classify', put: { ...put, [s.id]: b.id } }) }), h('span', {}, b.label))))));
  }

  private recommendView(m: Mission, r: Run, step: StepOf<'recommend'>, a: AnswerOf<'recommend'>): HTMLElement[] {
    const cards = shuffled(usableCards(m, step, r.answers), r.seed);
    const locked = step.evidence.cards.length - cards.length;
    const set = (p: Partial<AnswerOf<'recommend'>>) => this.setAnswer({ ...a, ...p });
    return [
      ...(step.scenarioTable ? [dataTable(step.scenarioTable.columns, step.scenarioTable.rows), h('p', { class: 'hint' }, `${step.scenarioTable.baseline}.`)] : []),
      h('h2', {}, 'Kết luận'),
      this.options(`${step.id}-con`, step.conclusions.options, a.conclusion, (id) => set({ conclusion: id })),
      h('h2', {}, `Bằng chứng (${a.evidence.length}/${step.evidence.pick})`),
      h('div', { class: 'options' }, cards.map((c) => {
        const on = a.evidence.includes(c.id);
        return h('label', { class: 'option' }, h('input', { type: 'checkbox', checked: on, disabled: !on && a.evidence.length >= step.evidence.pick, 'data-key': `ev-${c.id}`, onchange: () => set({ evidence: on ? a.evidence.filter((x) => x !== c.id) : [...a.evidence, c.id] }) }), h('span', {}, c.text));
      })),
      locked > 0 ? h('p', { class: 'hint' }, `Còn ${locked} bằng chứng bạn không dùng được vì chưa mở nguồn của chúng.`) : h('span', { hidden: true }),
      ...(step.assumption ? [h('h2', {}, 'Giả định'), h('p', { class: 'prompt' }, step.assumption.prompt), this.options(`${step.id}-asm`, step.assumption.options, a.assumption, (id) => set({ assumption: id }))] : []),
      h('h2', {}, 'Bước tiếp theo'),
      this.options(`${step.id}-next`, step.next.options, a.next, (id) => set({ next: id })),
    ];
  }

  private notebook(m: Mission, r: Run, step: Step): HTMLElement | '' {
    if (step.kind === 'inspect') return '';
    const seen = openedSources(m, r.answers);
    const facts = m.steps.slice(0, r.index).filter((s): s is StepOf<'calc'> => s.kind === 'calc');
    if (!seen.length && !facts.length) return '';
    return h('details', { class: 'notebook' }, h('summary', {}, 'Sổ tay: những gì bạn đã biết'),
      ...facts.map((s) => h('article', { class: 'source' }, h('h3', {}, s.prompt), h('p', {}, `Đáp án: ${withUnit(s.answer, s.unit)}. ${s.correct}`))),
      ...seen.map((s) => this.sourceCard(s)));
  }

  private cta(m: Mission, r: Run, step: Step, a: Answer | undefined): HTMLElement {
    const last = r.index === m.steps.length - 1;
    if (r.committed) return h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'go', 'data-key': 'go', onclick: () => this.next() }, last ? 'Xem phản hồi' : 'Tiếp tục'));
    const ready = step.kind === 'calc' ? parseNumber(this.calcText) !== null : isComplete(m, step, a, r.answers);
    const label = step.kind === 'talk' && !step.choice ? 'Tiếp tục' : step.kind === 'inspect' ? 'Xem đủ rồi, đi tiếp' : last && !this.hasAftermath(step) ? 'Gửi và xem phản hồi' : 'Chốt';
    return h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', id: 'go', 'data-key': 'go', disabled: !ready, onclick: () => this.commit() }, label),
      h('span', { class: 'cta-need' }, ready ? '' : NEED[step.kind]));
  }

  private syncCta() {
    const ok = parseNumber(this.calcText) !== null;
    this.panel.querySelector<HTMLButtonElement>('#go')!.disabled = !ok;
    this.panel.querySelector('.cta-need')!.textContent = ok ? '' : NEED.calc;
  }
}

const NEED: Record<Step['kind'], string> = {
  talk: 'Chọn một câu để đi tiếp.', decide: 'Chọn một cách để đi tiếp.', inspect: 'Mở thêm vài chỗ nữa.', calc: 'Nhập một con số.',
  rank: 'Xếp đủ sáu việc.', classify: 'Xếp đủ các câu.', recommend: 'Còn mục chưa chọn.',
};

const SCROLL: ScrollBehavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
const withUnit = (n: number, unit: string) => `${fmt(n)}${unit === '%' ? '' : ' '}${unit}`;
const fmt = (n: number) => n.toLocaleString('vi-VN');

function dataTable(head: string[] | null, rows: string[][]): HTMLElement {
  return h('div', { class: 'table-wrap' }, h('table', {}, head && h('thead', {}, h('tr', {}, head.map((c) => h('th', { scope: 'col' }, c)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, c)))))));
}
