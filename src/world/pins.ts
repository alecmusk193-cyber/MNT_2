import { h } from '../ui/dom';
import { icon } from '../ui/icons';
import type { Pin } from './view';

/** Ghim là nút HTML thật nên bấm được bằng chuột, cảm ứng và bàn phím ở cả hai bản. */
export class PinLayer {
  list: Pin[] = [];
  private root = h('div', { class: 'pins' });
  private els = new Map<string, HTMLButtonElement>();

  constructor(private host: HTMLElement) { host.append(this.root); }

  set(pins: Pin[]) {
    this.list = pins;
    const keep = new Set(pins.map((p) => p.id));
    for (const [id, el] of this.els) if (!keep.has(id)) { el.remove(); this.els.delete(id); }
    for (const p of pins) {
      let el = this.els.get(p.id);
      if (!el) {
        el = h('button', { type: 'button', 'data-pin': p.id, onclick: () => this.list.find((q) => q.id === p.id)?.onPick?.() });
        this.els.set(p.id, el);
        this.root.append(el);
      }
      el.className = `pin pin-${p.state} ${p.icon ? 'has-icon' : ''}`;
      el.disabled = !p.onPick;
      el.replaceChildren(...(p.badge ? [h('span', { class: 'pin-badge' }, p.badge)] : []), ...(p.icon ? [icon(p.icon)] : []), h('span', { class: 'pin-label' }, p.label));
    }
  }

  /** Nhận hàm trả về toạ độ 0..1 trong khung, hoặc null khi khuất. */
  place(where: (pin: Pin) => { x: number; y: number } | null) {
    const { clientWidth: w, clientHeight: ht } = this.host;
    const taken: { x: number; y: number; half: number; tall: number }[] = [];
    // Xếp từ trên xuống, để ghim phía dưới nhường chỗ cho ghim phía trên.
    const spots = this.list.map((p) => ({ p, at: where(p) })).sort((a, b) => (a.at?.y ?? 0) - (b.at?.y ?? 0));
    for (const { p, at } of spots) {
      const el = this.els.get(p.id)!;
      const off = !at || at.x < -0.02 || at.x > 1.02 || at.y < -0.02 || at.y > 1.05;
      el.style.visibility = off ? 'hidden' : '';
      if (off || !at) continue;
      const half = el.offsetWidth / 2 + 6;
      const x = Math.min(w - half, Math.max(half, at.x * w));
      const tall = el.offsetHeight;
      const fit = (v: number) => Math.min(ht - 8, Math.max(tall + 8, v));
      // Ghim đè nhau thì dời lên hoặc xuống từng nấc cho tới khi trống chỗ.
      const clash = (v: number) => taken.some((t) => Math.abs(t.x - x) < t.half + half - 8 && v - tall < t.y && t.y - t.tall < v);
      let y = fit(at.y * ht);
      for (const step of [-1, 1, -2, 2, -3, 3, 4, 5, 6]) { if (!clash(y)) break; const v = fit(at.y * ht + step * (tall + 2) * 0.55); if (!clash(v)) y = v; }
      taken.push({ x, y, half, tall });
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  dispose() { this.root.remove(); }
}
