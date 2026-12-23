import { castSpots, HUB_PINS, PLACES, placeOf, type SceneId, type SiteId } from './layout';
import { PinLayer } from './pins';
import { CALM, type Pin, type WorldMood, type WorldView } from './view';

const NS = 'http://www.w3.org/2000/svg';
type Attrs = Record<string, string | number>;

function s(tag: string, attrs: Attrs, ...kids: (SVGElement | string)[]): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...kids);
  return el;
}
const box = (x: number, z: number, w: number, d: number, fill: string, r = 0.12) => s('rect', { x: x - w / 2, y: z - d / 2, width: w, height: d, rx: r, fill });
const who = (x: number, z: number, top: string, hair = '#2a1c17') => s('g', {}, s('ellipse', { cx: x, cy: z, rx: 0.42, ry: 0.3, fill: top }), s('circle', { cx: x, cy: z, r: 0.22, fill: hair }));
const word = (x: number, z: number, text: string, size: number, fill: string) => s('text', { x, y: z, 'font-size': size, fill, 'text-anchor': 'middle', 'font-family': 'Phudu', 'font-weight': 700 }, text);

function planMt(m: WorldMood): SVGElement {
  const g = s('g', {}, box(0, 0, 16.4, 11.4, '#1d6f73', 0.3), box(0, 0, 15.9, 10.9, '#f6edd9', 0.1), box(-8, -2.1, 0.6, 3.4, '#ffc23c', 0));
  g.append(box(-3.2, -4.9, 4.2, 0.9, m.chillerAlarm ? '#f2a79b' : '#b9d9de'));
  for (let i = 0; i < 10; i++) g.append(s('circle', { cx: -5 + i * 0.4, cy: -4.9, r: 0.13, fill: '#fff' }));
  if (m.chillerAlarm) g.append(s('circle', { class: 'blink', cx: -0.8, cy: -4.9, r: 0.25, fill: '#d8432e' }));
  if (m.chillerClosed && !m.chillerAlarm) g.append(s('circle', { cx: -0.8, cy: -4.9, r: 0.25, fill: '#ffb020' }));
  if (m.chillerClosed) for (let i = 0; i < 11; i++) g.append(box(-5.2 + i * 0.4, -4.15, 0.4, 0.18, i % 2 ? '#fff' : '#d8432e', 0));
  for (const z of [-2.3, -0.2]) {
    g.append(box(-1.4, z, 6, 0.9, '#7b8f8d'));
    for (let i = 0; i < 14; i++) g.append(box(-4.15 + i * 0.42, z + 0.15, 0.3, 0.35, ['#d8432e', '#ffc23c', '#2f8f5b', '#3f7fc1'][i % 4], 0.04));
  }
  for (const x of [4.2, 6.4]) g.append(box(x, 2, 0.8, 2.4, '#fff'), box(x, 2.3, 0.5, 1.5, '#2b3a3a'));
  g.append(box(-5.2, 3.1, 2.6, 0.8, '#d8432e'), box(0.2, 3.9, 2, 1, '#b98a55'), box(0.2, 3.9, 0.6, 0.4, '#12292b'), box(3.2, -5.2, 2.6, 0.3, '#12292b'), box(7.4, -3, 0.7, 2.6, '#7b8f8d'));
  for (let i = 0; i < (m.onlineBacklog ? 8 : 4); i++) g.append(box((i < 4 ? 7.35 : 6.7), -3.95 + (i % 4) * 0.62, 0.42, 0.42, '#c99a62', 0.04));
  const spots = castSpots(m.cast);
  const staff: [id: string, x: number, z: number, top: string, hair?: string][] = [['tu', 5.1, 1.4, '#e98a3a'], ['loc', -6.6, -1.5, '#e98a3a', '#1d6f73'], ['vy', 6, -2.2, '#2f8f5b'], ['staff', -5.4, 2.2, '#e98a3a'], ['mai', -4.7, 4.35, '#8b5fa8', '#6c6662'], ['you', -1.35, 3.8, '#ffc23c']];
  for (const [id, x, z, top, hair] of staff) g.append(who(spots[id]?.x ?? x, spots[id]?.z ?? z, top, hair));
  if (m.customerUpset) g.append(s('circle', { class: 'blink', cx: -4.1, cy: 4, r: 0.28, fill: '#d8432e' }), word(-4.1, 4.16, '!', 0.45, '#fff'));
  const line = [[3.35, 2.1], [3.35, 3.05], [3.45, 4], [4.35, 4.5], [5.25, 4.6], [6.15, 4.5], [7.05, 4.6]];
  line.slice(0, m.queue).forEach(([x, z], i) => g.append(who(x, z, ['#3f7fc1', '#5cc38a', '#d06a9a'][i % 3])));
  if (m.truck) g.append(box(-10.4, -2.1, 3.2, 2, '#fff'), box(-12.4, -2.1, 0.9, 1.9, '#3f7fc1'), who(-8.9, -0.4, '#3f7fc1'));
  return g;
}

function planConsulting(m: WorldMood): SVGElement {
  const g = s('g', {}, box(0, 0, 16.4, 11.4, '#40528f', 0.3), box(-3.9, 0, 8.1, 10.9, '#d9b88e', 0), box(4.05, 0, 7.8, 10.9, '#dbe5ef', 0), box(0.2, -3, 0.12, 4.9, '#7fa3cf', 0));
  g.append(box(-4.2, 0.4, 3.8, 1.7, '#fff', 0.5), who(-5.3, -0.95, '#2c4aa0'), who(-4.2, -0.95, '#f7f8fb'), who(-3.1, -0.95, '#7f90ad'), who(-1.5, 1, '#e8705f'));
  g.append(box(-5.9, -5.2, 3, 0.3, '#fff'), box(-2, -5.2, 2.9, 0.3, '#1b2440'), box(-6, 4, 2.2, 1, '#8d6336'), box(-5.5, 4, 0.5, 0.6, '#2b3a55'));
  m.board.forEach((k, i) => g.append(box(-6.9 + k.column + (i % 3) * 0.22, -4.75, 0.18, 0.3, ['#5fa99a', '#e0ae45', '#b57ba0'][k.column], 0.03)));
  for (const [id, x, z, w, d] of [['pnl', 2.2, -5.1, 2.2, 0.4], ['orders', 4.7, -4.9, 2.1, 0.8], ['competitor', 7, -5.1, 1.5, 0.4], ['delivery', 2.2, -0.6, 1.3, 1], ['survey', 4.7, -0.6, 1.3, 1], ['capacity', 7, -0.6, 1.3, 1], ['staff', 4.7, 3.2, 1.7, 0.9]] as const) {
    g.append(box(x, z, w, d, m.openSources.includes(id) ? '#ffc23c' : '#7f90ad'));
  }
  return g;
}

/** Sơ đồ mặt bằng dùng khi không có WebGL hoặc khi người chơi chọn. */
export class World2D implements WorldView {
  readonly kind = '2d' as const;
  private svg = s('svg', { class: 'world-plan', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }) as SVGSVGElement;
  private pins: PinLayer;
  private sceneId: SceneId = 'hub';
  private focus?: string;
  private mood = CALM;
  private ro: ResizeObserver;
  private view = { x: 0, y: 0, w: 1, h: 1 };

  constructor(private host: HTMLElement) {
    host.append(this.svg);
    this.pins = new PinLayer(host);
    this.ro = new ResizeObserver(() => this.placePins());
    this.ro.observe(host);
    this.draw();
  }

  show(scene: SceneId, focus?: string) {
    if (scene !== this.sceneId) this.pins.set([]);
    this.sceneId = scene;
    this.focus = focus;
    this.draw();
  }
  setMood(mood: WorldMood) { this.mood = mood; this.draw(); }
  setCalm() { /* Sơ đồ chỉ có đèn nhấp nháy, CSS đã lo. */ }
  setPins(pins: Pin[]) { this.pins.set(pins); this.placePins(); }

  private draw() {
    const hub = this.sceneId === 'hub';
    this.view = hub ? { x: -19, y: -9, w: 38, h: 18 } : this.sceneId === 'mt' ? { x: -12.6, y: -7.2, w: 21.4, h: 13.6 } : PLACES.consulting[this.focus ?? '']?.short || this.focus === 'dataroom' ? { x: -0.4, y: -7.4, w: 9, h: 13 } : { x: -8.8, y: -7.2, w: 17.6, h: 13.6 };
    const { x, y, w, h } = this.view;
    this.svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    const layer: SVGElement[] = [];
    if (hub) {
      layer.push(box(0, -6.6, 4.4, 3, '#f7f3e6', 0.2), box(0, -5.3, 4.4, 0.3, '#12292b', 0));
      layer.push(s('rect', { x: -60, y: 6.6, width: 120, height: 3, fill: '#55686b' }));
      for (const [id, cx, fill, roof, name] of [['mt', -9.6, '#1d6f73', '#ffc23c', 'Hạt Nắng'], ['consulting', 9.6, '#40528f', '#f7f8fb', 'Mây Trắng']] as const) {
        const plan = id === 'mt' ? planMt(this.mood) : planConsulting(this.mood);
        plan.setAttribute('transform', `translate(${cx} 0) scale(.95)`);
        layer.push(plan, s('rect', { x: cx - 4, y: 4.4, width: 8, height: 1.8, rx: 0.3, fill: roof }), word(cx, 5.72, name, 1.3, id === 'mt' ? '#b5301f' : fill));
      }
    } else {
      layer.push(this.sceneId === 'mt' ? planMt(this.mood) : planConsulting(this.mood));
      if (this.focus) {
        const [fx, , fz] = placeOf(this.sceneId as SiteId, this.focus).at;
        layer.push(s('circle', { cx: fx, cy: fz, r: this.focus === 'dataroom' ? 0 : 1.5, fill: 'none', stroke: '#d8432e', 'stroke-width': 0.14, 'stroke-dasharray': '0.4 0.25' }));
      }
    }
    this.svg.replaceChildren(...layer);
    this.placePins();
  }

  private placePins() {
    const { clientWidth: W, clientHeight: H } = this.host;
    if (!W || !H) return;
    const { x, y, w, h } = this.view;
    const k = Math.min(W / w, H / h);
    const ox = (W - w * k) / 2, oy = (H - h * k) / 2;
    this.pins.place((pin) => {
      const [px, pz] = this.sceneId === 'hub'
        ? HUB_PINS[pin.place].plan
        : (() => { const a = PLACES[this.sceneId as SiteId][pin.place].at; return [a[0], a[2] - (pin.place === this.focus && pin.state === 'current' ? 1.35 : 0.4)]; })();
      return { x: (ox + (px - x) * k) / W, y: (oy + (pz - y) * k) / H };
    });
  }

  dispose() { this.ro.disconnect(); this.pins.dispose(); this.svg.remove(); }
}
