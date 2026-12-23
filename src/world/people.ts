import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch } from './build';
import type { Nav, Pt } from './nav';
import { ACTS, JOINTS, stride, zero, type Act, type Pose } from './poses';
import type { Face } from './view';

export interface Look { skin?: string; hair: string; top: string; legs?: string; apron?: string; long?: boolean; cap?: string; hold?: 'basket' | 'clip' | 'cup' | 'phone' | 'bag' | 'folder' }
export interface Spot extends Pt { ry: number }

interface Rig { hips: THREE.Bone; chest: THREE.Bone; head: THREE.Bone; armL: THREE.Bone; foreL: THREE.Bone; armR: THREE.Bone; foreR: THREE.Bone; legL: THREE.Bone; legR: THREE.Bone; grip: THREE.Bone; hipY: number }
const BONES = ['hips', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'legR', 'grip'] as const;

/** Da và quần áo của người dùng chất liệu riêng, vì lưới có xương cần một chương trình vẽ khác khối tĩnh. */
const skins = new WeakMap<THREE.Material, THREE.Material>();
function skinOf(mat: THREE.Material): THREE.Material {
  let own = skins.get(mat);
  if (!own) skins.set(mat, (own = mat.clone()));
  return own;
}

/** Người mô hình cao khoảng 1,6 m, mặt nhìn về +z. Cả người là một lưới có xương, nên vẫn chỉ tốn một lần vẽ. */
export function person(look: Look, mat: THREE.Material, seated = false): THREE.Group {
  const g = new THREE.Group();
  const skin = look.skin ?? '#e2a878', legs = look.legs ?? '#2d3f55', y = seated ? 0.45 : 0.62, hy = y + 0.78;
  const part = Object.fromEntries(BONES.map((b) => [b, new Batch()])) as Record<(typeof BONES)[number], Batch>;
  if (seated) part.hips.box(0.36, 0.16, 0.5, 0, 0.42, 0.16, legs).box(0.32, 0.42, 0.14, 0, 0, 0.36, legs);
  else {
    part.legL.box(0.15, 0.62, 0.18, -0.1, 0, 0, legs);
    part.legR.box(0.15, 0.62, 0.18, 0.1, 0, 0, legs);
    part.hips.box(0.34, 0.12, 0.2, 0, y - 0.06, 0, legs);
  }
  part.chest.cyl(0.19, 0.24, 0.56, 0, y, 0, look.top);
  if (look.apron) part.chest.box(0.32, 0.46, 0.05, 0, y - 0.02, 0.21, look.apron);
  for (const [arm, fore, x] of [['armL', 'foreL', -0.27], ['armR', 'foreR', 0.27]] as const) {
    part[arm].cyl(0.055, 0.053, 0.25, x, y + 0.27, 0.03, look.top, 8);
    part[fore].cyl(0.053, 0.05, 0.24, x, y + 0.06, 0.03, look.top, 8).ball(0.065, x, y + 0.05, 0.03, skin);
  }
  if (look.hold === 'basket') part.grip.box(0.3, 0.2, 0.36, 0.3, y - 0.3, 0.03, '#d8432e').box(0.02, 0.16, 0.02, 0.3, y - 0.11, 0.03, '#22302f').box(0.2, 0.1, 0.2, 0.3, y - 0.16, 0.03, '#ffc23c');
  if (look.hold === 'bag') part.grip.box(0.2, 0.28, 0.12, 0.28, y - 0.28, 0.03, '#f4f1e8').box(0.02, 0.1, 0.02, 0.28, y - 0.03, 0.03, '#8d6336');
  if (look.hold === 'phone') part.foreR.box(0.07, 0.14, 0.03, 0.27, y - 0.04, 0.09, '#12292b');
  if (look.hold === 'cup') part.foreR.cyl(0.05, 0.04, 0.12, 0.27, y - 0.02, 0.1, '#ffffff', 8);
  if (look.hold === 'clip') part.foreL.box(0.26, 0.34, 0.02, -0.2, y - 0.16, 0.1, '#8d6336').box(0.22, 0.28, 0.02, -0.2, y - 0.14, 0.115, '#ffffff');
  if (look.hold === 'folder') part.foreL.box(0.05, 0.34, 0.26, -0.33, y - 0.1, 0.03, '#ffc23c');
  part.head.ball(0.22, 0, hy, 0, skin, 1.05, 2).ball(0.235, 0, hy + 0.05, -0.045, look.hair, 0.98, 2);
  if (look.long) part.head.box(0.36, 0.34, 0.12, 0, hy - 0.3, -0.16, look.hair);
  if (look.cap) part.head.cyl(0.2, 0.24, 0.12, 0, hy + 0.13, 0, look.cap).box(0.26, 0.03, 0.2, 0, hy + 0.13, 0.26, look.cap);
  part.head.ball(0.026, -0.08, hy, 0.215, '#22201f').ball(0.026, 0.08, hy, 0.215, '#22201f');

  const at = (x: number, by: number, z: number) => { const b = new THREE.Bone(); b.position.set(x, by, z); return b; };
  const rig: Rig = { hipY: y, hips: at(0, y, 0), chest: at(0, 0, 0), head: at(0, 0.6, 0), armL: at(-0.27, 0.5, 0.03), foreL: at(0, -0.22, 0), armR: at(0.27, 0.5, 0.03), foreR: at(0, -0.22, 0), legL: at(-0.1, 0, 0), legR: at(0.1, 0, 0), grip: at(0, -0.23, 0) };
  rig.hips.add(rig.chest, rig.legL, rig.legR);
  rig.chest.add(rig.head, rig.armL, rig.armR);
  rig.armL.add(rig.foreL);
  rig.armR.add(rig.foreR);
  rig.foreR.add(rig.grip);
  const used = BONES.filter((b) => !(seated && b.startsWith('leg')) && !(b === 'grip' && look.hold !== 'basket' && look.hold !== 'bag')), shapes = used.map((b) => {
    const geo = part[b].geometry(), n = geo.getAttribute('position').count, bone = new Uint8Array(n * 4), pull = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { bone[i * 4] = BONES.indexOf(b); pull[i * 4] = 1; }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(pull, 4));
    return geo;
  });
  const mesh = new THREE.SkinnedMesh(mergeGeometries(shapes), skinOf(mat));
  shapes.forEach((s) => s.dispose());
  mesh.add(rig.hips);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(BONES.map((b) => rig[b])));
  // Tay giơ lên vẫn nằm trong khối này, khỏi phải tính lại theo xương.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.4);
  mesh.receiveShadow = true;
  g.add(mesh);
  g.userData.rig = rig;
  return g;
}

/** Lông mày và miệng cho từng nét mặt, vẽ bằng vài thanh nhỏ đặt trước mặt. */
function faceShape(face: Face): THREE.BufferGeometry {
  const bar = (w: number, x: number, y: number, tilt: number) => new THREE.BoxGeometry(w, 0.022, 0.02).rotateZ(tilt).translate(x, y, 0.222);
  const brow = { normal: 0, worried: 0.45, angry: -0.45, relieved: 0.12 }[face];
  const bend = { normal: 0, worried: -0.35, angry: -0.55, relieved: 0.6 }[face];
  const parts = [bar(0.08, -0.08, 0.075, brow), bar(0.08, 0.08, 0.075, -brow), bar(0.055, -0.024, -0.09, -bend), bar(0.055, 0.024, -0.09, bend)];
  const geo = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return geo;
}
const ink = new WeakMap<THREE.Material, THREE.Material>();

/** Việc tự làm khi nét mặt đổi, và khi đứng yên với nét mặt đó. */
const REACT: Record<Face, Act> = { normal: 'idle', relieved: 'cheer', worried: 'worry', angry: 'cross' };
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const GREETINGS = ['Chào bạn!', 'Hôm nay ổn không?', 'Cố lên nhé!'];

/** Một người trong cảnh: biết đi vòng qua đồ đạc, làm việc của mình và phản ứng với người chơi. */
export class Actor {
  act: Act = 'idle';
  nav: Nav | null = null;
  /** Cao độ mặt sàn tại một điểm. */
  ground: ((p: Pt) => number) | null = null;
  lines = GREETINGS;
  /** Đồ bê trên tay, hiện khi cần. */
  load: THREE.Mesh | null = null;
  // Lớp cử chỉ chỉ sống một khung. Đi theo nhiệm vụ và phản ứng đã chốt luôn ưu tiên.
  cue: Partial<Pose> | null = null;
  onHello?: () => void;
  greeting: Act = 'wave';
  private rig: Rig;
  private face: Face = 'normal';
  private features: THREE.Mesh;
  private spot: Spot;
  private road: Pt[] = [];
  /** Bước chân thường ngày, mét mỗi giây. */
  speed: number;
  private pace = 0;
  private hurry = false;
  private walked = 0;
  private pose = zero();
  private size: number | null = null;
  private shown = 1;
  private present = true;
  private side = 0;
  private mood: { act: Act; left: number } | null = null;
  private facing: number | null = null;
  private said = 0;
  private first = true;
  private done: (() => void) | null = null;

  constructor(readonly obj: THREE.Group, readonly seed: number, readonly seated = false) {
    this.speed = 1.15 + (seed % 5) * 0.07;
    this.rig = obj.userData.rig as Rig;
    if (seated) this.greeting = 'nod';
    this.spot = { x: obj.position.x, z: obj.position.z, ry: obj.rotation.y };
    const body = obj.children[0] as THREE.Mesh, skin = body.material as THREE.Material;
    if (!ink.has(skin)) ink.set(skin, new THREE.MeshBasicMaterial({ color: '#22201f' }));
    this.features = new THREE.Mesh(faceShape('normal'), ink.get(skin));
    this.features.position.y = 0.18;
    this.rig.head.add(this.features);
  }

  // Cổ tay theo xương thật, trong hệ toạ độ của cảnh chứa người.
  palm(out: THREE.Vector3, right = true) {
    const b = right ? this.rig.foreR : this.rig.foreL;
    out.set(0, -0.23, 0);
    for (let o: THREE.Object3D | null = b; o && o !== this.obj.parent; o = o.parent) {
      out.multiply(o.scale).applyQuaternion(o.quaternion).add(o.position);
    }
    return out;
  }
  get greetingNow() { return this.facing !== null; }
  get walking() { return this.road.length > 0; }
  get here(): Pt { return { x: this.obj.position.x, z: this.obj.position.z }; }
  get there(): Pt { return this.spot; }
  get visible() { return this.obj.visible && this.shown > 0.5; }
  get calmFace() { return this.face === 'normal'; }

  /** Nét mặt và chỗ đứng theo tình hình nhiệm vụ. */
  set(face: Face, spot: Spot) {
    if (face !== this.face) {
      this.facing = null;
      this.face = face;
      this.features.geometry.dispose();
      this.features.geometry = faceShape(face);
      if (!this.first) this.mood = { act: REACT[face], left: 2.6 };
    }
    if (this.first) this.jump(spot);
    else if (this.spot.x !== spot.x || this.spot.z !== spot.z || this.spot.ry !== spot.ry) this.go(spot, 2.6);
    this.first = false;
  }

  /** Đi bộ tới một chỗ; có within thì đi nhanh hơn để kịp trong chừng đó giây. */
  go(spot: Spot, within = 0, done: (() => void) | null = null) {
    if (within && this.facing !== null) this.mood = this.facing = null;
    this.spot = spot;
    this.done = done;
    const road = this.seated ? null : this.nav ? this.nav.path(this.here, spot) : [spot];
    if (!road) { this.jump(spot); this.shown = 0; done?.(); return; }
    let far = 0, at = this.here;
    for (const p of road) { far += Math.hypot(p.x - at.x, p.z - at.z); at = p; }
    this.road = road;
    this.hurry = within > 0;
    this.pace = Math.min(5, Math.max(this.speed, within ? far / within : 0));
  }

  /** Đặt thẳng vào chỗ, dùng lúc dựng cảnh hoặc khi người chơi tắt chuyển động. */
  jump(spot: Spot) {
    this.spot = spot;
    this.road = [];
    this.hurry = false;
    this.side = 0;
    this.obj.position.set(spot.x, this.ground ? this.ground(spot) : this.obj.position.y, spot.z);
    this.obj.rotation.y = spot.ry;
  }

  appear(on: boolean) { this.present = on; if (on) this.obj.visible = true; }

  /** Quay về phía người chơi, vẫy tay và nói một câu. */
  hail(yaw: number): string {
    this.onHello?.();
    // Người chở hàng, người đang nhận việc và người đã bộc lộ cảm xúc chỉ đáp bằng lời.
    if (!this.calmFace || this.load?.visible || this.hurry || this.greeting === 'hold')
      return this.lines[this.said++ % this.lines.length];
    this.facing = yaw;
    this.mood = { act: this.greeting, left: this.seated ? 0.9 : 1.35 };
    return this.lines[this.said++ % this.lines.length];
  }

  /** Về tư thế cuối ngay, không chuyển động. */
  rest() {
    if (this.road.length) { this.jump(this.spot); const f = this.done; this.done = null; f?.(); }
    this.mood = this.facing = null;
    this.cue = null;
    this.obj.rotation.y = this.spot.ry;
    this.shown = this.present ? 1 : 0;
    this.pose = zero();
    this.drive(this.doing(), 0, 1);
    this.scale();
  }

  tick(t: number, dt: number, near: Actor[] = []) {
    const cue = this.cue;
    this.cue = null;
    this.shown += ((this.present ? 1 : 0) - this.shown) * Math.min(1, dt * 9);
    if (this.mood && (this.mood.left -= dt) <= 0) { this.mood = null; this.facing = null; }
    // Đang chào thì đứng lại; việc nhiệm vụ giao thì vừa đi vừa thôi chào.
    const stop = this.facing !== null && !this.hurry;
    if (this.road.length && !stop) this.step(dt, near);
    else {
      const to = this.seated ? this.spot.ry + (this.facing === null ? 0 : THREE.MathUtils.clamp(turn(this.spot.ry, this.facing), -0.5, 0.5)) : this.facing ?? this.spot.ry;
      this.obj.rotation.y += turn(this.obj.rotation.y, to) * Math.min(1, dt * 6);
      if (cue && !this.mood && this.calmFace && !this.load?.visible)
        this.blend(cue, 1 - Math.exp(-dt * 12));
      else this.drive(this.mood?.act ?? this.doing(), t, Math.min(1, dt * 8));
    }
    this.scale();
  }

  /** Đang nói thì vẫn khoa tay dù mặt lo hay giận; mừng xong thì trở lại bình thường. */
  private doing(): Act { return this.face === 'normal' || this.act === 'talk' ? this.act : this.face === 'relieved' ? 'idle' : REACT[this.face]; }

  private step(dt: number, near: Actor[]) {
    const o = this.obj, sx = Math.cos(o.rotation.y), sz = -Math.sin(o.rotation.y);
    // Trừ phần lách sang bên của khung trước để quay về đúng lối đi.
    let x = o.position.x + sx * this.side, z = o.position.z + sz * this.side;
    const to = this.road[0], dx = to.x - x, dz = to.z - z, far = Math.hypot(dx, dz), want = far > 0.02 ? Math.atan2(dx, dz) : o.rotation.y, off = turn(o.rotation.y, want);
    o.rotation.y += off * Math.min(1, dt * 9);
    const go = Math.min(far, this.pace * dt * Math.max(0.15, Math.cos(off)));
    if (far > 0.02) { x += (dx / far) * go; z += (dz / far) * go; }
    this.walked += go;
    const last = this.road.length === 1;
    const blocked = !last || far > 0.8 ? near.some((p) => p !== this && p.obj.parent === o.parent && p.visible && ahead(o, p.obj, 1.05)) : false;
    this.side += ((blocked ? 0.34 : 0) - this.side) * Math.min(1, dt * 5);
    const nx = Math.cos(o.rotation.y), nz = -Math.sin(o.rotation.y);
    o.position.set(x - nx * this.side, o.position.y, z - nz * this.side);
    if (this.ground) o.position.y += (this.ground(o.position) - o.position.y) * Math.min(1, dt * 12);
    this.blend(stride(this.walked, !!this.load?.visible), Math.min(1, dt * 12));
    if (far - go < (last ? 0.03 : 0.12)) {
      this.road.shift();
      if (!this.road.length) {
        o.position.x = to.x; o.position.z = to.z;
        this.side = 0;
      }
      if (!this.road.length) { this.hurry = false; const f = this.done; this.done = null; f?.(); }
    }
  }

  private drive(act: Act, t: number, k: number) { this.blend(ACTS[this.load?.visible && act === 'idle' ? 'hold' : act](t, this.seed), k); }

  private blend(to: Partial<Pose>, k: number) {
    const p = this.pose, r = this.rig;
    for (const j of JOINTS) p[j] += ((to[j] ?? 0) - p[j]) * k;
    r.hips.position.y = r.hipY + (this.seated ? 0 : p.lift);
    r.chest.rotation.set(p.bodyX, p.bodyY, p.bodyZ);
    r.head.rotation.set(p.headX, p.headY, p.headZ);
    r.armL.rotation.set(p.armLX, 0, p.armLZ);
    r.armR.rotation.set(p.armRX, 0, p.armRZ);
    r.foreL.rotation.x = p.foreL;
    r.foreR.rotation.x = p.foreR;
    // Giỏ và túi luôn thõng xuống dù tay đang đưa đi đâu.
    r.grip.rotation.x = -(p.armRX + p.foreR + p.bodyX);
    r.legL.rotation.x = p.legL;
    r.legR.rotation.x = p.legR;
  }

  private scale() {
    // Cỡ người được đặt sau khi tạo, nên đọc ở lần vẽ đầu.
    this.size ??= this.obj.scale.y;
    if (this.shown < 0.02 && !this.present) this.obj.visible = false;
    this.obj.scale.setScalar(Math.max(0.001, this.shown * this.size));
  }

  /** Thêm thùng hàng ôm trước ngực, ban đầu chưa hiện. */
  giveLoad(mat: THREE.Material, color = '#c99a62') {
    this.load = new Batch().box(0.42, 0.32, 0.34, 0, 0.08, 0.42, color).box(0.43, 0.04, 0.12, 0, 0.38, 0.42, '#f4e3c0').mesh(mat);
    this.load.castShadow = false;
    this.load.visible = false;
    this.rig.chest.add(this.load);
  }
}

/** p có đang ở ngay phía trước o không. */
function ahead(o: THREE.Object3D, p: THREE.Object3D, reach: number): boolean {
  const dx = p.position.x - o.position.x, dz = p.position.z - o.position.z, front = dx * Math.sin(o.rotation.y) + dz * Math.cos(o.rotation.y), wide = Math.abs(dx * Math.cos(o.rotation.y) - dz * Math.sin(o.rotation.y));
  return front > -0.1 && front < reach && wide < 0.5;
}

export interface Stop extends Spot { act: Act; secs: number; when?: () => boolean; hide?: boolean; reach?: (a: Actor) => void }

/** Vòng việc của một người: tới từng chỗ, làm một lúc rồi sang chỗ kế. */
export class Routine {
  private left: number;
  private at = 0;
  private busy = false;
  constructor(readonly actor: Actor, private stops: Stop[], private shuffle = false, private others: Actor[] = []) { this.left = 1 + (actor.seed % 7) * 0.9; }

  tick(dt: number) {
    if (this.actor.walking || this.actor.greetingNow) return;
    // Bị gọi đi chỗ khác giữa đường: nghỉ một nhịp rồi quay lại vòng việc.
    if (this.busy) { this.drop(); return; }
    // Chỗ đang đứng vừa có chuyện thì đi ngay.
    const here = this.stops[this.at];
    if ((this.left -= dt) > 0 && (!here.when || here.when())) return;
    const list = this.stops.filter((s, i) => i !== this.at && (!s.when || s.when()) && !this.others.some((a) => a !== this.actor && a.visible && Math.hypot(a.there.x - s.x, a.there.z - s.z) < 0.5));
    if (!list.length) { this.left = 2; return; }
    const after = list.find((s) => this.stops.indexOf(s) > this.at), next = this.shuffle ? list[Math.floor(Math.random() * list.length)] : after ?? list[0];
    if (this.stops[this.at].hide) this.actor.appear(true);
    this.at = this.stops.indexOf(next);
    this.actor.act = 'idle';
    this.busy = true;
    this.actor.go(next, 0, () => { this.busy = false; this.actor.act = next.act; this.left = next.secs * (0.8 + Math.random() * 0.5); if (next.hide) this.actor.appear(false); next.reach?.(this.actor); });
  }
  private drop() { this.busy = false; this.left = 1.5; }
}

/** Nhóm người của một cảnh, kèm bóng tròn dưới chân đi theo họ. */
export class Crowd {
  readonly actors: Actor[] = [];
  private readonly matrix = new THREE.Matrix4();
  private blobs: THREE.InstancedMesh | null = null;
  constructor(private group: THREE.Object3D, private nav: Nav | null = null, private ground: ((p: Pt) => number) | null = null) {}

  add(obj: THREE.Group, seated = false): Actor {
    const a = new Actor(obj, this.actors.length + 1, seated);
    a.nav = this.nav;
    a.ground = seated ? null : this.ground;
    this.group.add(obj);
    this.actors.push(a);
    return a;
  }

  tick(t: number, dt: number) {
    for (const a of this.actors) a.tick(t, dt, this.actors);
    this.shade();
  }
  rest() { for (const a of this.actors) a.rest(); this.shade(); }

  private shade() {
    if (!this.blobs) {
      const disc = new THREE.CircleGeometry(0.34, 18).rotateX(-Math.PI / 2);
      this.blobs = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ color: '#12292b', transparent: true, opacity: 0.26, depthWrite: false }), this.actors.length);
      this.blobs.frustumCulled = false;
      this.group.add(this.blobs);
    }
    const m = this.matrix;
    this.actors.forEach((a, i) => {
      const o = a.obj, s = a.seated || !o.visible ? 0 : o.scale.x;
      this.blobs!.setMatrixAt(i, m.makeScale(s, s, s).setPosition(o.position.x, o.position.y + 0.065, o.position.z));
    });
    this.blobs.instanceMatrix.needsUpdate = true;
  }
}
