import { hallList, mountExam } from './examRoom.js';
import type { World3D } from '../world/world3d';
import './examRoom.css';
import { MISSIONS, SITTABLE } from '../content';
import { isComplete, picksOf, resolve, scoreMission, scoreStep } from '../engine/engine';
import { knownFacts, moodAt } from '../engine/mood';
import { Sync } from '../engine/sync';
import { afterWipe, mergeSaves, replaceSave } from '../engine/transfer';
import { compareRoutes } from '../engine/route';
import { addAttempt, attemptOf, emptySave, drop, loadSave, newRun, parseSave, readRaw, SAVE_KEY, settle, stampChanges, writeSave, type Run, type Save } from '../engine/save';
import type { Answer, Mission, Step } from '../engine/types';
import { PLACES, type SiteId } from '../world/layout';
import { CALM, type Pin, type WorldView } from '../world/view';
import { World2D } from '../world/world2d';
import { cloudFor } from '../cloud/firebase';
import { h } from './dom';
import { DrillPanel } from './drill';
import { ExamPanel } from './exam';
import { homeView, profileView, type HomeActions } from './home';
import { icon } from './icons';
import { parseLocal } from '../engine/number';
import { pauseView, resultView } from './result';
import { openSettings } from './settings';
import { openTransfer } from './transfer';
import { play, type Cue } from './sound';
import { hasAftermath, StepPanel } from './step';
import { tipFor } from './tips';

const still = matchMedia('(prefers-reduced-motion: reduce)');

export class App {
  private save: Save = loadSave(MISSIONS, SITTABLE);
  private world: WorldView | null = null;
  private sync?: Sync;
  private syncViews = new Set<() => void>();
  private side: 'home' | 'drill' | 'profile' | 'hall' = 'home';
  private askingRestart: string | null = null;
  private no3d = false;
  private storageOk = true;

  private stage = h('div', { class: 'stage' });
  private panel = h('main', { class: 'panel', tabindex: '-1' });
  private viewBtn = h('button', { type: 'button', class: 'ghost', id: 'view-toggle', onclick: () => this.toggleView() });
  private homeBtn = h('button', { type: 'button', class: 'brand', onclick: () => this.goHome() }, 'MNT 2');
  private crumb = h('span', { class: 'crumb' });
  /** Máy đang tắt chuyển động nên cảnh đứng yên: cho người chơi bật riêng trong game. */
  private stirBtn = h('button', { type: 'button', class: 'stir', hidden: true, onclick: () => { this.save.settings.calm = false; this.persist(); this.applySettings(); } }, 'Cho mọi người cử động');
  private settingsBtn = h('button', { type: 'button', class: 'ghost icon-btn', id: 'settings', 'aria-label': 'Cài đặt', title: 'Cài đặt', onclick: () => this.settings() }, icon('settings'));
  private wideBtn = h('button', { type: 'button', class: 'wide', hidden: true, onclick: () => { this.step.looking = null; this.syncWorld(); } }, 'Nhìn toàn cảnh');
  private notice = h('div', { class: 'notice', role: 'status' });
  private tip = h('div', { class: 'tip' });
  private facts = h('ul', { class: 'facts', 'aria-label': 'Những con số bạn đã biết' });

  private step = new StepPanel({
    answer: (a) => this.answer(a), commit: () => this.commit(), next: () => this.next(), openSource: (id) => this.openSource(id), redraw: () => this.render(),
  });
  private drill = new DrillPanel(this.save, { redraw: (top) => this.render(top), persist: () => this.persist(), home: () => this.goHome(), cue: (c) => this.cue(c) });

  private exams = new ExamPanel(this.save, { redraw: (top) => this.render(top), persist: () => this.persist(), home: () => this.openHall(), cue: (c) => this.cue(c) });

  constructor(private root: HTMLElement) {}

  start() {
    this.root.replaceChildren(
      h('header', { class: 'bar' }, this.homeBtn, this.crumb, this.viewBtn, this.settingsBtn),
      h('div', { class: 'body' }, h('section', { class: 'stage-wrap', 'aria-label': 'Quang cảnh' }, this.stage, this.facts, this.wideBtn, this.stirBtn, h('div', { class: 'overlay' }, this.notice)), this.panel),
    );
    settle(this.save);
    this.write();
    this.applySettings();
    this.startSync();
    this.render();
    const asked = new URLSearchParams(location.search).get('view');
    if (asked === '2d' || asked === '3d') this.save.view = asked;
    void this.openWorld(this.save.view ?? '3d');
    setInterval(() => this.tickClock(), 1000);
    addEventListener('pagehide', () => this.persist());
    // Rời trang thì gửi ngay; quay lại hoặc có mạng thì lấy bản mới.
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.persist(); void this.sync?.run(); });
    // Thẻ khác vừa lưu: đang rảnh thì nhận ngay, đang làm bài thì đợi tới lần lưu kế tiếp.
    addEventListener('storage', (e) => { if (e.key === SAVE_KEY && this.idle && this.absorb()) { this.applySettings(); this.render(); } });
    addEventListener('online', () => void this.sync?.run());
    addEventListener('keydown', (e) => this.shortcut(e));
    this.root.addEventListener('click', (e) => this.dropDouble(e), true);
    this.panel.addEventListener('scroll', () => this.peek(), { passive: true });
    new ResizeObserver(() => this.peek()).observe(this.panel);
    // Bàn phím ảo che mất nút Chốt trên iPhone nếu khung không co theo phần còn nhìn thấy.
    visualViewport?.addEventListener('resize', () => {
      const v = visualViewport!;
      this.root.style.height = v.scale === 1 && v.height < innerHeight - 80 ? `${v.height}px` : '';
      if (this.root.style.height) scrollTo(0, 0);
    });
  }

  /** Bấm đúp: cú đầu đã đổi màn thì cú sau không được rơi vào nút vừa hiện ra ở cùng chỗ. */
  private dropDouble(e: MouseEvent) {
    const last = this.lastClick, touch = (e as PointerEvent).pointerType === 'touch';
    if (last && !last.on.isConnected && e.timeStamp - last.at < 400 && (e.detail > 1 || (touch && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 24))) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    this.lastClick = e.detail ? { on: (e.target as Element).closest('button, a, label') ?? (e.target as Element), at: e.timeStamp, x: e.clientX, y: e.clientY } : null;
  }
  private lastClick: { on: Element; at: number; x: number; y: number } | null = null;

  // ---- Thế giới 3D hoặc 2D ----

  private wanted: '3d' | '2d' = '3d';
  private opening = 0;
  private async openWorld(kind: '3d' | '2d') {
    // Đổi cảnh lần nữa trong lúc còn chờ thì chỉ dựng cảnh sau cùng, không dựng chồng hai cảnh.
    const turn = ++this.opening;
    this.wanted = kind;
    // Chữ trên biển hiệu vẽ bằng canvas nên phải có font trước.
    const fonts = Promise.all(['700', '800'].map((w) => document.fonts.load(`${w} 24px Phudu`, 'Hạt Nắng Mây Trắng').catch(() => [])));
    await Promise.race([fonts, new Promise((done) => setTimeout(done, 3000))]);
    const made = kind === '3d' ? await import('../world/world3d').catch(() => null) : null;
    if (turn !== this.opening) return;
    this.world?.dispose();
    this.world = null;
    if (kind === '3d') {
      try {
        const { World3D } = made!;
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
    const other = this.world.kind === '3d' ? '2D' : '3D';
    this.viewBtn.replaceChildren(h('span', { class: 'long' }, 'Xem bản '), other);
    this.viewBtn.setAttribute('aria-label', `Xem bản ${other}`);
    this.viewBtn.hidden = this.no3d;
    this.applySettings();
    this.showTip();
    this.syncWorld();
  }

  private toggleView() {
    const next = this.wanted === '3d' && !this.no3d ? '2d' : '3d';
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

  // ---- Cài đặt, mẹo, âm thanh ----

  private applySettings() {
    const s = this.save.settings;
    const calm = s.calm ?? still.matches;
    this.root.dataset.text = String(s.text);
    document.documentElement.dataset.calm = String(calm);
    this.world?.setCalm(calm);
    this.stirBtn.hidden = !(s.calm === null && still.matches && this.world?.kind === '3d');
  }

  private settings() {
    openSettings(this.save, {
      change: () => { this.persist(); this.applySettings(); this.showTip(); },
      toggleView: this.no3d ? null : () => this.toggleView(),
      viewLabel: this.world?.kind === '3d' ? 'Chuyển sang bản 2D' : 'Chuyển sang bản 3D',
      transfer: () => this.transfer(),
      erase: () => {
        const now = Date.now(), wiped = this.sync?.linked ? now : this.save.wiped;
        replaceSave(this.save, { ...emptySave(), settings: this.save.settings, view: this.save.view, wiped, wipedBy: this.save.wipedBy, wipedHere: now });
        this.goHome(); void this.sync?.erase();
      },
      synced: !!this.sync?.linked,
    });
  }

  private startSync() {
    // Chỉ chạy ở nơi đăng nhập được: tệp mở ngoại tuyến và trang xem trước không có trong danh sách của Firebase.
    const cloud = cloudFor();
    if (!cloud) return;
    this.sync = new Sync(cloud, {
      save: () => this.save, missions: MISSIONS, exams: SITTABLE, now: () => Date.now(), build: __BUILD__,
      // Đang làm bài thì không thay dữ liệu dưới tay người chơi; về phố hoặc phòng thi sẽ gộp tiếp.
      receive: (from) => {
        if (!this.idle) return false;
        replaceSave(this.save, mergeSaves(this.save, from).save);
        this.absorb();
        this.write();
        this.applySettings();
        this.render();
        return true;
      },
      changed: () => { for (const f of [...this.syncViews]) f(); },
    });
    // Gom các thay đổi lại, mỗi nửa phút gửi nhiều nhất một lần.
    setInterval(() => { if (!document.hidden && this.sync!.state.phase !== 'busy' && this.sync!.waiting) void this.sync!.run(); }, 30_000);
  }
  private get cloudLink() { return this.sync && { sync: this.sync, views: this.syncViews }; }
  private get idle() { return !this.save.active && !this.save.sitting && this.side !== 'drill' && !document.querySelector('dialog[open]:not(.dialog-wide)'); }

  private transfer() { openTransfer(this.save, this.cloudLink, () => { this.applySettings(); this.goHome(); this.persist(); return this.storageOk; }); }

  private cue(c: Cue) { if (this.save.settings.sound) play(c); }

  private showTip() {
    const s = this.save.settings, step = this.now, kind = step?.kind;
    this.tip.remove();
    // Bước chỉ có lời thoại thì không có gì để chọn hay chốt.
    if (!step || !kind || (step.kind === 'talk' && !step.choice) || s.tipsOff || s.tips.includes(kind) || this.run!.committed) return;
    this.tip.replaceChildren(h('p', {}, tipFor(kind, this.world?.kind ?? '2d')),
      h('button', { type: 'button', class: 'ghost', id: 'tip-ok', onclick: () => { s.tips = [...new Set([...s.tips, kind])]; this.persist(); this.tip.remove(); } }, 'Đã hiểu'));
    // Nằm trong khung chữ, dưới dòng tiến độ, để không che ghim trong cảnh.
    this.panel.querySelector('.progress')?.after(this.tip);
  }

  /** Phím 1 đến 9 chọn phương án, Enter để chốt. */
  private shortcut(e: KeyboardEvent) {
    const at = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || at instanceof HTMLTextAreaElement || at instanceof HTMLSelectElement || (at instanceof HTMLInputElement && at.type === 'text')) return;
    // Màn có nhiều câu thì phím số chỉ trả lời câu đang có con trỏ.
    const many = '.study-q, .part-q, .levels', scope = this.panel.querySelectorAll(many).length > 1 ? at.closest(many) : this.panel;
    if (/^[1-9]$/.test(e.key)) scope?.querySelectorAll<HTMLInputElement>('.option input')[Number(e.key) - 1]?.click();
    else if (e.key === 'Enter' && !at.closest('button, summary, a')) { e.preventDefault(); this.panel.querySelector<HTMLButtonElement>('#go')?.click(); }
  }

  // ---- Trạng thái ----

  private get mission(): Mission | null { return MISSIONS.find((m) => m.id === this.save.active) ?? null; }
  private get run(): Run | null {
    const { active, practising, practice, runs } = this.save;
    if (!active) return null;
    return (practising && practice?.mission === active ? practice.run : runs[active]) ?? null;
  }
  /** Bước đang làm, đã áp dụng các biến thể theo lựa chọn trước đó. */
  private get now(): Step | null {
    const m = this.mission, r = this.run;
    return m && r && !r.done && !(this.save.practising && this.save.practice?.pause) ? resolve(m.steps[r.index], r.answers) : null;
  }

  private persist() {
    stampChanges(this.save, Date.now());
    this.absorb();
    this.write();
  }
  private write() { this.storageOk = writeSave(this.save); this.written = readRaw(); this.warnStorage(); }
  /** Hiện hoặc gỡ cảnh báo ngay khi trình duyệt từ chối lưu, không đợi màn hình vẽ lại. */
  private warnStorage() {
    const shown = this.panel.querySelector('#no-storage');
    if (this.storageOk) shown?.remove();
    else if (!shown) this.panel.prepend(h('p', { class: 'warn', id: 'no-storage', role: 'alert' }, 'Trình duyệt đang chặn lưu dữ liệu. Bạn vẫn chơi được, nhưng tải lại trang sẽ mất bài.'));
  }
  /** Bản mà thẻ này đọc hoặc ghi lần cuối. Khác với bản trong trình duyệt nghĩa là một thẻ khác vừa ghi. */
  private written: string | null = null;
  /** Gộp bài mà thẻ khác vừa lưu, để hai thẻ không xoá bài của nhau. */
  private absorb(): boolean {
    const raw = readRaw();
    if (raw === null || raw === this.written) return false;
    this.written = raw;
    const from = parseSave(raw, MISSIONS, SITTABLE);
    if (from.wipedBy !== this.save.wipedBy) from.wiped = 0;
    const mine = this.save, wiped = from.wipedHere > mine.wipedHere;
    // Thẻ kia vừa xoá hết thì thẻ này cũng bỏ bài cũ; ngược lại thì không nhận lại bài đã xoá.
    const base = wiped ? { ...afterWipe(mine, from.wipedHere), wipedHere: from.wipedHere } : mine, held = mine.sitting ? `sit:${mine.sitting}` : mine.active ? `run:${mine.active}` : undefined;
    const { save, changed } = mergeSaves(base, mine.wipedHere > from.wipedHere ? afterWipe(from, mine.wipedHere) : from, held);
    if (!changed && !wiped) return false;
    const open = (s: Save) => JSON.stringify([s.active, s.sitting, s.active && s.runs[s.active], s.sitting && s.sittings[s.sitting]]), before = open(mine);
    replaceSave(this.save, save);
    if (open(this.save) !== before) queueMicrotask(() => { this.render(true); });
    return true;
  }

  private tickClock() {
    const r = this.run;
    if (!r || r.done || document.hidden) return;
    r.seconds++;
    if (r.seconds % 10 === 0) this.persist();
  }

  private readonly actions: HomeActions = {
    open: (id, fresh) => {
      if (fresh || !this.save.runs[id]) this.save.runs[id] = newRun();
      Object.assign(this.save, { active: id, practising: undefined });
      this.side = 'home';
      this.enter();
    },
    askRestart: (id) => { this.askingRestart = id; this.render(); },
    drill: (set) => { this.leaveMission(); this.side = 'drill'; this.drill.start(set); this.enter(); },
    profile: () => { this.side = 'profile'; this.enter(); },
    hall: () => this.openHall(),
    shelf: (shelved, take) => {
      const x = this.save.shelf[shelved], key = shelved.split('#')[0], id = key.slice(4);
      delete this.save.shelf[shelved];
      // Lượt bị thay được ghi là đã bỏ khi lưu, vì mã lượt đổi.
      if (!take) drop(this.save, key, x.seed); else if ('phase' in x) this.save.sittings[id] = x; else this.save.runs[id] = x;
      this.persist();
      this.render();
    },
    transfer: () => this.transfer(),
    home: () => this.goHome(),
  };

  private leaveMission() { Object.assign(this.save, { active: undefined, practising: undefined }); }
  private openHall() { this.leaveMission(); this.exams.leave(); this.side = 'hall'; this.enter(); }
  private goHome() { this.leaveMission(); this.exams.leave(); this.side = 'home'; this.enter(); }

  private enter() {
    this.askingRestart = null;
    this.step.reset();
    this.persist();
    this.render(true);
    if (this.now?.twist && !this.run!.committed) this.cue('twist');
  }

  private answer(a: Answer) {
    const m = this.mission!, r = this.run!;
    r.answers[m.steps[r.index].id] = a;
    this.persist();
    this.cue('pick');
    this.render();
  }

  private commit() {
    const m = this.mission!, r = this.run!, step = this.now!;
    if (step.kind === 'calc') {
      const value = parseLocal(this.step.calcText, 'vi');
      if (value === null) return;
      r.answers[step.id] = { kind: 'calc', value };
    }
    if (step.kind === 'talk' && !r.answers[step.id]) r.answers[step.id] = { kind: 'talk' };
    if (!isComplete(m, step, r.answers[step.id], r.answers)) return;
    this.cue('commit');
    if (!hasAftermath(step, r.answers[step.id])) { this.next(); return; }
    r.committed = true;
    this.persist();
    this.render(true);
    // Đưa trình đọc màn hình và bàn phím tới lời đáp, vì đó là phần vừa xuất hiện.
    this.panel.querySelector<HTMLElement>('.after')?.focus({ preventScroll: true });
  }

  private next() {
    const m = this.mission!, r = this.run!, p = this.save.practising ? this.save.practice! : null;
    r.committed = false;
    if (p && r.index === p.from && r.index + 1 < m.steps.length) p.pause = true;
    if (r.index + 1 < m.steps.length) r.index++;
    else {
      r.done = true;
      if (!this.save.practising) addAttempt(this.save, attemptOf(m, r, Date.now()));
      this.cue('finish');
    }
    this.enter();
  }

  /** Luyện từ giữa màn: giữ các bước trước, xoá từ bước này trở đi, không đụng vào lượt chính. */
  private retry(from: number) {
    const m = this.mission!, main = this.save.runs[m.id];
    const base = this.save.practising ? this.save.practice!.run : main;
    const answers = Object.fromEntries(m.steps.slice(0, from).filter((s) => base.answers[s.id]).map((s) => [s.id, base.answers[s.id]]));
    this.save.practice = { mission: m.id, from, before: scoreMission(m, main.answers).total, run: { ...newRun(), index: from, answers } };
    this.save.practising = true;
    this.enter();
  }
  private leavePractice() { this.save.practising = undefined; this.enter(); }

  private openSource(id: string) {
    const step = this.now;
    if (step?.kind !== 'inspect') return;
    const opened = picksOf(this.run!.answers[step.id]);
    if (!opened.includes(id) && opened.length >= step.maxOpen) return;
    this.step.looking = step.items.find((s) => s.id === id)!.place;
    if (opened.includes(id)) this.render(); else this.answer({ kind: 'inspect', opened: [...opened, id] });
    this.panel.querySelector(`[data-source="${id}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  // ---- Đồng bộ cảnh ----

  private syncWorld() {
    const w = this.world, m = this.mission, r = this.run, step = this.now;
    this.wideBtn.hidden = !this.step.looking;
    this.facts.replaceChildren();
    if (!w) return;
    if (w.kind === '3d') (w as World3D).setExamRoom(this);
    if (this.root.dataset.screen === 'hall') { w.setPins([]); return; }
    if (!m || !r) {
      w.setMood({ ...CALM, queue: 4, truck: true });
      w.show('hub');
      if (this.side !== 'home' || this.exams.exam) { w.setPins([]); return; }
      const enter = (site: SiteId) => {
        const list = MISSIONS.filter((x) => x.site === site);
        if (list.length === 1) this.actions.open(list[0].id, !!this.save.runs[list[0].id]?.done);
        else this.pointTo(`track-${site}`);
      };
      w.setPins([
        { id: 'mt', place: 'mt', label: 'Ca trực MT', state: 'open', onPick: () => enter('mt') },
        { id: 'consulting', place: 'consulting', label: 'Ca tư vấn', state: 'open', onPick: () => enter('consulting') },
        { id: 'drill', place: 'square', label: 'Luyện nhanh', state: 'open', onPick: () => this.actions.drill('mix') },
        { id: 'hall', place: 'hall', label: 'Phòng thi', state: 'open', onPick: () => this.actions.hall() },
      ]);
      return;
    }
    const mood = moodAt(m, r.done ? m.steps.length : r.index, r.answers, r.committed);
    w.setMood(mood);
    if (!step || this.save.practice?.pause) { w.show(m.site); w.setPins([]); return; }

    const label = (id: string) => m.places.find((p) => p.id === id)?.label ?? PLACES[m.site][id].name;
    // Tên ngắn chỉ đúng khi nhiệm vụ giữ tên gốc của chỗ đó.
    const brief = (id: string) => (label(id) === PLACES[m.site][id].name && PLACES[m.site][id].short) || label(id);
    if (step.kind === 'inspect') {
      const opened = picksOf(r.answers[step.id]);
      w.show(m.site, this.step.looking ?? (m.site === 'consulting' ? 'dataroom' : undefined));
      w.setPins(step.items.map((s): Pin => {
        const seen = opened.includes(s.id);
        const full = !seen && opened.length >= step.maxOpen;
        return { id: s.id, place: s.place, icon: s.place, label: (seen && m.placeStatus[s.place]) || brief(s.place), state: seen ? 'done' : full ? 'muted' : 'open', badge: seen ? '✓' : full ? undefined : '?', onPick: full ? undefined : () => this.openSource(s.id) };
      }));
      return;
    }
    if (step.kind === 'rank') {
      const order = picksOf(r.answers[step.id]);
      w.show(m.site);
      w.setPins(step.items.filter((i) => i.place).map((i): Pin => {
        const n = order.indexOf(i.id) + 1;
        return { id: i.id, place: i.place!, icon: i.place, label: m.placeStatus[i.place!] ?? label(i.place!), state: n ? 'done' : 'open', badge: n ? String(n) : undefined, onPick: r.committed ? undefined : () => this.step.toggleRank(i.id) };
      }));
      return;
    }
    w.show(m.site, step.place);
    w.setPins([{ id: step.id, place: step.place, label: label(step.place), state: 'current' }]);
    this.facts.replaceChildren(...knownFacts(m, mood, r.answers).map((f) => h('li', {}, icon(f.place), f.text)));
  }

  private pointTo(id: string) {
    const el = this.panel.querySelector<HTMLElement>(`#${id}`);
    el?.scrollIntoView({ block: 'start' });
    el?.querySelector<HTMLElement>('.primary')?.focus({ preventScroll: true });
  }

  // ---- Vẽ khung bên phải ----

  private render(toTop = false) {
    const m = this.mission, r = this.run, step = this.now;
    const pause = this.save.practising && this.save.practice?.pause;
    const active = document.activeElement as HTMLElement | null;
    const focusKey = active?.dataset?.key;
    const caret = active instanceof HTMLInputElement && active.type === 'text' ? active.selectionStart : null;
    const exam = this.exams.exam;
    const screen = exam ? 'exam' : !m || !r ? this.side : r.done ? 'result' : 'step';
    Object.assign(this.root.dataset, { site: exam ? 'exam' : m?.site ?? 'home', screen, kind: step?.kind ?? '', stage: step && r!.committed ? 'reply' : '' });
    this.homeBtn.textContent = screen === 'home' ? 'MNT 2' : '‹ Về phố';
    this.crumb.textContent = exam ? exam.title : screen === 'hall' ? 'Phòng thi' : m ? `${m.title}${this.save.practising ? ' (đang luyện)' : ''}` : screen === 'drill' ? 'Luyện nhanh' : screen === 'profile' ? 'Hồ sơ kỹ năng' : '';
    this.panel.replaceChildren(...(exam ? this.exams.view() : screen === 'hall' ? hallList(this) : m && r ? (pause ? this.paused(m, r) : step ? this.step.view(m, r, step) : this.done(m, r))
      : screen === 'drill' ? this.drill.view() : screen === 'profile' ? profileView(this.save, this.actions) : homeView(this.save, this.askingRestart, { ...this.actions, cloud: this.cloudLink })));
    mountExam(this);
    this.warnStorage();
    this.showTip();
    this.syncWorld();
    this.peek();
    if (toTop) {
      this.panel.scrollTop = 0;
      this.panel.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    } else if (focusKey) {
      const el = this.panel.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`);
      el?.focus({ preventScroll: true });
      if (el instanceof HTMLInputElement && caret !== null) el.setSelectionRange(caret, caret);
    }
  }

  /** Còn phương án nằm khuất dưới thanh nút thì nói rõ là còn mấy cái; bấm vào thì cuộn tới. */
  private peek() {
    const cta = this.panel.querySelector<HTMLElement>('.cta');
    this.panel.querySelector('.peek')?.remove();
    if (!cta || this.root.dataset.screen !== 'step') return;
    const edge = cta.getBoundingClientRect().top, below = [...this.panel.querySelectorAll('.option, .rank-item')].map((x) => x.getBoundingClientRect()).filter((r) => r.height && r.top + r.height / 2 > edge);
    if (!below.length) return;
    cta.append(h('button', { type: 'button', class: 'peek', tabindex: '-1', 'aria-hidden': 'true', onclick: () => this.panel.scrollBy({ top: below.at(-1)!.bottom - edge + 36, behavior: document.documentElement.dataset.calm === 'true' ? 'auto' : 'smooth' }) }, h('span', {}, `Còn ${below.length} lựa chọn bên dưới ↓`)));
  }

  private paused(m: Mission, r: Run): Node[] {
    const p = this.save.practice!, step = m.steps[p.from];
    return pauseView(step, scoreStep(m, step, this.save.runs[m.id].answers)!, scoreStep(m, step, r.answers)!, {
      retry: () => this.retry(p.from), leavePractice: () => this.leavePractice(), goOn: () => { p.pause = undefined; this.enter(); },
    });
  }

  private done(m: Mission, r: Run): Node[] {
    // Cùng hướng trước, rồi mới tới hướng kia.
    const fresh = MISSIONS.filter((x) => !this.save.runs[x.id]?.done).sort((a, b) => Number(b.site === m.site) - Number(a.site === m.site))[0];
    return resultView(m, scoreMission(m, r.answers), r.seconds, this.save, compareRoutes(m, r.answers), this.save.practising ? this.save.practice! : null, {
      upNext: fresh ? { title: fresh.title, open: () => this.actions.open(fresh.id, false) } : null,
      again: () => this.actions.open(m.id, true), home: () => this.goHome(), retry: (i) => this.retry(i), leavePractice: () => this.leavePractice(),
    });
  }
}
