import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Face } from './view';

/** Gom khối tĩnh cùng chất liệu thành một mesh để giảm số lần vẽ. */
export class Batch {
  private parts: THREE.BufferGeometry[] = [];

  private push(g: THREE.BufferGeometry, color: string, m: THREE.Matrix4) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.deleteAttribute('uv');
    geo.applyMatrix4(m);
    const c = new THREE.Color(color);
    const n = geo.getAttribute('position').count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.parts.push(geo);
  }

  private at(x: number, y: number, z: number, ry = 0) {
    return new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  }

  /** Hộp đặt đáy tại y. */
  box(w: number, ht: number, d: number, x: number, y: number, z: number, color: string, ry = 0) {
    this.push(new THREE.BoxGeometry(w, ht, d), color, this.at(x, y + ht / 2, z, ry));
    return this;
  }

  cyl(r1: number, r2: number, ht: number, x: number, y: number, z: number, color: string, seg = 14) {
    this.push(new THREE.CylinderGeometry(r1, r2, ht, seg), color, this.at(x, y + ht / 2, z));
    return this;
  }

  /** Trụ nằm ngang theo trục x hoặc z. */
  roll(r: number, len: number, x: number, y: number, z: number, color: string, axis: 'x' | 'z') {
    const m = axis === 'x' ? new THREE.Matrix4().makeRotationZ(Math.PI / 2) : new THREE.Matrix4().makeRotationX(Math.PI / 2);
    this.push(new THREE.CylinderGeometry(r, r, len, 16), color, m.setPosition(x, y, z));
    return this;
  }

  ball(r: number, x: number, y: number, z: number, color: string, sy = 1, detail = 1) {
    const m = new THREE.Matrix4().makeScale(1, sy, 1).setPosition(x, y, z);
    this.push(detail > 1 ? new THREE.SphereGeometry(r, 16, 12) : new THREE.IcosahedronGeometry(r, detail), color, m);
    return this;
  }

  mesh(material: THREE.Material): THREE.Mesh {
    const geo = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

export type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** Mặt phẳng có nội dung vẽ bằng canvas: biển hiệu, màn hình, bảng. */
export function sign(w: number, ht: number, draw: Draw, px = 128): THREE.Mesh & { redraw(d: Draw): void } {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * px);
  cv.height = Math.round(ht * px);
  const ctx = cv.getContext('2d')!;
  draw(ctx, cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, ht), new THREE.MeshBasicMaterial({ map: tex }));
  return Object.assign(mesh, {
    redraw(d: Draw) { d(ctx, cv.width, cv.height); tex.needsUpdate = true; },
  });
}

export interface Look { skin?: string; hair: string; top: string; legs?: string; apron?: string; long?: boolean; cap?: string }

/** Người mô hình cao khoảng 1,6 m, mặt nhìn về +z. */
export function person(look: Look, mat: THREE.Material, seated = false): THREE.Group {
  const g = new THREE.Group();
  const b = new Batch();
  const skin = look.skin ?? '#e2a878';
  const legs = look.legs ?? '#2d3f55';
  const y = seated ? 0.45 : 0.62;
  if (seated) b.box(0.36, 0.16, 0.5, 0, 0.42, 0.16, legs).box(0.32, 0.42, 0.14, 0, 0, 0.36, legs);
  else b.box(0.15, 0.62, 0.18, -0.1, 0, 0, legs).box(0.15, 0.62, 0.18, 0.1, 0, 0, legs);
  b.cyl(0.19, 0.24, 0.56, 0, y, 0, look.top);
  b.cyl(0.055, 0.05, 0.46, -0.27, y + 0.06, 0.03, look.top, 8).cyl(0.055, 0.05, 0.46, 0.27, y + 0.06, 0.03, look.top, 8);
  b.ball(0.065, -0.27, y + 0.05, 0.03, skin).ball(0.065, 0.27, y + 0.05, 0.03, skin);
  if (look.apron) b.box(0.32, 0.46, 0.05, 0, y - 0.02, 0.21, look.apron);
  const hy = y + 0.78;
  b.ball(0.22, 0, hy, 0, skin, 1.05, 2);
  b.ball(0.235, 0, hy + 0.05, -0.045, look.hair, 0.98, 2);
  if (look.long) b.box(0.36, 0.34, 0.12, 0, hy - 0.3, -0.16, look.hair);
  if (look.cap) b.cyl(0.2, 0.24, 0.12, 0, hy + 0.13, 0, look.cap).box(0.26, 0.03, 0.2, 0, hy + 0.13, 0.26, look.cap);
  b.ball(0.026, -0.08, hy, 0.215, '#22201f').ball(0.026, 0.08, hy, 0.215, '#22201f');
  g.add(b.mesh(mat));
  return g;
}

/** Vật hiện ra hoặc biến mất bằng một nhịp phóng ngắn thay vì nhảy đột ngột. */
export class Pop {
  private on = false;
  private k = 0;
  constructor(readonly obj: THREE.Object3D) { obj.visible = false; }
  set(on: boolean) { this.on = on; if (on) this.obj.visible = true; }
  tick(dt: number) {
    const goal = this.on ? 1 : 0;
    this.k += (goal - this.k) * Math.min(1, dt * 9);
    if (Math.abs(goal - this.k) < 0.01) this.k = goal;
    this.obj.visible = this.k > 0;
    // Vượt nhẹ quá cỡ thật giữa chừng rồi về lại, tạo cảm giác nảy.
    this.obj.scale.setScalar(Math.max(0.001, this.k * (1 + 0.6 * this.k * (1 - this.k))));
  }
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

/** Người có thể sang chỗ khác, đổi nét mặt và phản ứng ngắn. Mọi chuyển động đều dừng đúng ở tư thế cuối. */
export class Actor {
  private face: Face = 'normal';
  private features: THREE.Mesh;
  private spot: { x: number; z: number; ry: number };
  private next: { x: number; z: number; ry: number } | null = null;
  private move = 1;
  private react = 1;
  private first = true;

  constructor(readonly obj: THREE.Group, private seed: number, seated = false) {
    this.spot = { x: obj.position.x, z: obj.position.z, ry: obj.rotation.y };
    this.features = new THREE.Mesh(faceShape('normal'), new THREE.MeshBasicMaterial({ color: '#22201f' }));
    this.features.position.y = (seated ? 0.45 : 0.62) + 0.78;
    obj.add(this.features);
  }

  set(face: Face, spot: { x: number; z: number; ry: number }) {
    if (face !== this.face) {
      this.face = face;
      this.features.geometry.dispose();
      this.features.geometry = faceShape(face);
      if (!this.first) this.react = 0;
    }
    const at = this.next ?? this.spot;
    if (at.x !== spot.x || at.z !== spot.z || at.ry !== spot.ry) {
      if (this.first) this.jump(spot); else { this.next = spot; this.move = 0; }
    }
    this.first = false;
  }

  private jump(s: { x: number; z: number; ry: number }) { this.spot = s; this.obj.position.x = s.x; this.obj.position.z = s.z; this.obj.rotation.y = s.ry; }

  tick(t: number, dt: number) {
    // Thu nhỏ ở chỗ cũ rồi hiện ra ở chỗ mới, để không đi xuyên qua kệ.
    this.move = Math.min(1, this.move + dt * 2.2);
    if (this.next && this.move >= 0.5) { this.jump(this.next); this.next = null; }
    this.react = Math.min(1, this.react + dt * 1.5);
    const beat = Math.sin(this.react * Math.PI);
    this.obj.rotation.x = this.face === 'relieved' ? beat * 0.22 : this.face === 'angry' ? -beat * 0.12 : 0;
    this.obj.rotation.z = this.face === 'worried' || this.face === 'angry' ? Math.sin(this.react * Math.PI * 4) * 0.06 * (1 - this.react) : 0;
    const s = Math.max(0.001, Math.abs(1 - 2 * this.move));
    this.obj.scale.set(s, s * (1 + Math.sin(t * 2 + this.seed * 1.7) * 0.012), s);
  }
}
