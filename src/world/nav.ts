/** Vật cản: tâm x, z và bề rộng theo x, z. */
export type Block = [x: number, z: number, w: number, d: number];
export interface Pt { x: number; z: number }

const CELL = 0.25;
/** Nửa bề ngang của một người, cộng chút khoảng hở. */
const BODY = 0.27;

/** Lưới đi lại trên mặt sàn: tìm đường vòng qua kệ, bàn và tường. */
export class Nav {
  private cols: number;
  private rows: number;
  private shut: Uint8Array;

  constructor(private x0: number, x1: number, private z0: number, z1: number, blocks: Block[]) {
    this.cols = Math.round((x1 - x0) / CELL) + 1;
    this.rows = Math.round((z1 - z0) / CELL) + 1;
    this.shut = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const x = x0 + c * CELL, z = z0 + r * CELL;
      if (blocks.some(([bx, bz, w, d]) => Math.abs(x - bx) < w / 2 + BODY && Math.abs(z - bz) < d / 2 + BODY)) this.shut[r * this.cols + c] = 1;
    }
  }

  private cell(p: Pt): [number, number] {
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, Math.round(v)));
    return [clamp((p.x - this.x0) / CELL, this.cols - 1), clamp((p.z - this.z0) / CELL, this.rows - 1)];
  }

  free(p: Pt): boolean { const [c, r] = this.cell(p); return !this.shut[r * this.cols + c]; }

  /** Ô trống gần nhất, vì chỗ đứng làm việc thường sát kệ hoặc quầy. */
  private near(p: Pt): number {
    const [c, r] = this.cell(p);
    let best = -1, far = Infinity;
    for (let k = 0; k < 8 && best < 0; k++) for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) {
      const x = c + i, y = r + j;
      if (Math.max(Math.abs(i), Math.abs(j)) !== k || x < 0 || y < 0 || x >= this.cols || y >= this.rows || this.shut[y * this.cols + x]) continue;
      const d = i * i + j * j;
      if (d < far) { far = d; best = y * this.cols + x; }
    }
    return best;
  }

  private clear(a: Pt, b: Pt): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL / 2));
    for (let i = 0; i <= n; i++) if (!this.free({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })) return false;
    return true;
  }

  /** Các điểm phải đi qua để tới b, gồm cả b; null khi không có đường. */
  path(a: Pt, b: Pt): Pt[] | null {
    const from = this.near(a), to = this.near(b);
    if (from < 0 || to < 0) return null;
    const { cols, rows } = this, cost = new Float32Array(cols * rows).fill(Infinity), back = new Int32Array(cols * rows).fill(-1), done = new Uint8Array(cols * rows);
    const tx = to % cols, tz = Math.floor(to / cols), guess = (i: number) => Math.hypot((i % cols) - tx, Math.floor(i / cols) - tz);
    const open: [number, number][] = [[guess(from), from]];
    cost[from] = 0;
    while (open.length) {
      const [, at] = pop(open);
      if (at === to) break;
      if (done[at]) continue;
      done[at] = 1;
      const c = at % cols, r = Math.floor(at / cols);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const x = c + i, y = r + j, next = y * cols + x;
        if ((!i && !j) || x < 0 || y < 0 || x >= cols || y >= rows || this.shut[next]) continue;
        // Không cắt chéo qua góc kệ.
        if (i && j && (this.shut[r * cols + x] || this.shut[y * cols + c])) continue;
        const g = cost[at] + (i && j ? Math.SQRT2 : 1);
        if (g < cost[next]) { cost[next] = g; back[next] = at; push(open, [g + guess(next), next]); }
      }
    }
    if (to !== from && back[to] < 0) return null;
    const cells: Pt[] = [];
    for (let i = to; i >= 0; i = back[i]) cells.unshift({ x: this.x0 + (i % cols) * CELL, z: this.z0 + Math.floor(i / cols) * CELL });
    // Bỏ các điểm thừa để người đi thẳng thay vì đi theo từng ô.
    const out: Pt[] = [];
    for (let i = 0; i < cells.length - 1;) {
      let j = cells.length - 1;
      while (j > i + 1 && !this.clear(cells[i], cells[j])) j--;
      out.push(cells[j]);
      i = j;
    }
    out.push({ x: b.x, z: b.z });
    return out;
  }
}

function push(h: [number, number][], v: [number, number]) {
  let i = h.push(v) - 1;
  while (i && h[(i - 1) >> 1][0] > h[i][0]) { const p = (i - 1) >> 1; [h[p], h[i]] = [h[i], h[p]]; i = p; }
}
function pop(h: [number, number][]): [number, number] {
  const top = h[0], last = h.pop()!;
  if (!h.length) return top;
  h[0] = last;
  for (let i = 0; ;) {
    const l = 2 * i + 1, r = l + 1;
    let m = i;
    if (l < h.length && h[l][0] < h[m][0]) m = l;
    if (r < h.length && h[r][0] < h[m][0]) m = r;
    if (m === i) return top;
    [h[m], h[i]] = [h[i], h[m]];
    i = m;
  }
}
