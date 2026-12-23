import type { App } from '../ui/app';
import { examScene, pickRoomDesk } from './examRoom.js';
import * as THREE from 'three';
import { Batch } from './build';
import { buildConsulting } from './siteConsulting';
import { buildMt } from './siteMt';
import { HUB_PINS, PLACES, SITE_X, placeOf, type SceneId, type SiteId } from './layout';
import { CALM, type Pin, type WorldMood, type WorldView } from './view';
import { PinLayer } from './pins';

interface Shot { target: THREE.Vector3; dist: number; yaw: number; pitch: number }

function surroundings(mat: THREE.Material): THREE.Mesh {
  const b = new Batch();
  b.cyl(29, 28, 1, 0, -1.35, 0, '#7fb685', 56).box(46, 0.06, 4.6, 0, -0.36, 9.4, '#55686b').box(3.6, 0.06, 13, 0, -0.35, 0.8, '#d9cdb4');
  b.box(46, 0.1, 1.2, 0, -0.35, 6.5, '#d9cdb4');
  for (let i = 0; i < 11; i++) b.box(1.6, 0.02, 0.16, -20 + i * 4, -0.29, 9.4, '#f7f3e6');
  b.box(12, 0.06, 4.2, -26, -0.36, -2.1, '#55686b').box(5, 0.06, 4.2, -22.6, -0.355, -2.1, '#55686b');
  const trees: [number, number, number][] = [[-22, -8, 1.3], [-16, -9.5, 1], [-4, -9, 1.2], [4.4, -10, 1.4], [9, -9, 1], [17, -9.5, 1.3], [23, -6, 1], [24, 3, 1.2], [-24, 4, 1.1], [-10, 14, 1], [9, 14.5, 1.2], [-2, 15.5, 0.9]];
  for (const [x, z, s] of trees) b.cyl(0.16 * s, 0.22 * s, 1.5 * s, x, -0.35, z, '#7a5a3a', 7).ball(1.15 * s, x, 1.9 * s, z, '#2f8f5b').ball(0.8 * s, x + 0.5 * s, 2.7 * s, z + 0.2, '#3aa56b');
  // Xe máy dựng bên đường
  for (const x of [-15, -13.9, 6.5]) b.box(0.3, 0.35, 1, x, 0, 6.6, '#d8432e').box(0.26, 0.12, 0.5, x, 0.4, 6.4, '#22302f').roll(0.24, 0.12, x, -0.02, 7.15, '#22302f', 'x').roll(0.24, 0.12, x, -0.02, 6.1, '#22302f', 'x').box(0.5, 0.05, 0.05, x, 0.6, 7, '#22302f').box(0.46, 0.4, 0.46, x, 0.52, 6.2, '#f7f8f4').box(0.5, 0.06, 0.5, x, 0.92, 6.2, '#dfe6e2').ball(0.15, x + 0.24, 0.68, 6.95, '#3f7fc1', 0.8);
  // Đèn đường, mây và nhà xa để đường chân trời bớt trống
  for (const x of [-20, -3.2, 3.2, 20]) b.cyl(0.06, 0.09, 3.4, x, -0.3, 7.1, '#22302f', 7).box(0.8, 0.08, 0.18, x + 0.3, 3.05, 7.1, '#22302f').box(0.4, 0.08, 0.2, x + 0.5, 2.97, 7.1, '#ffe9a8');
  for (const [x, z, w, ht, col] of [[-23, -14, 5, 5, '#f3c9b5'], [-15.5, -15.5, 4, 7, '#f7e3b0'], [-8.5, -16, 5, 4.6, '#c9dfe8'], [1, -17, 4.2, 6.4, '#f3c9b5'], [9, -16, 5, 5, '#f7e3b0'], [16.5, -15, 4.4, 7.4, '#c9dfe8'], [23, -12.5, 4, 4.4, '#f3c9b5']] as const) {
    b.box(w, ht, 3, x, -0.4, z, col).box(w + 0.3, 0.3, 3.3, x, ht - 0.4, z, '#c4614a');
    for (let i = 0; i < Math.floor(ht / 1.7); i++) for (let j = 0; j < 3; j++) b.box(0.7, 0.8, 0.06, x - w / 3 + (j * w) / 3, 0.5 + i * 1.6, z + 1.51, '#7fa7b8');
  }
  // Ghế đá giữa hai toà nhà
  b.box(1.8, 0.12, 0.5, 0, 0.1, -1.6, '#f4f1e8').box(0.2, 0.45, 0.4, -0.6, -0.35, -1.6, '#cfc7b3').box(0.2, 0.45, 0.4, 0.6, -0.35, -1.6, '#cfc7b3');
  // Phòng thi: toà nhà nhỏ có tháp đồng hồ ở cuối quảng trường
  b.box(4.6, 2.8, 3, 0, -0.35, -7.4, '#f7f3e6').box(5, 0.3, 3.4, 0, 2.45, -7.4, '#12292b').box(1.6, 1.9, 1.6, 0, 2.75, -7.2, '#f7f3e6').box(1.9, 0.25, 1.9, 0, 4.65, -7.2, '#c23520');
  b.roll(0.58, 0.08, 0, 3.7, -6.38, '#12292b', 'z').roll(0.5, 0.1, 0, 3.7, -6.36, '#ffffff', 'z').box(0.07, 0.36, 0.04, 0, 3.7, -6.3, '#12292b').box(0.28, 0.07, 0.04, 0.12, 3.67, -6.3, '#12292b');
  b.box(1.1, 1.7, 0.08, 0, -0.35, -5.88, '#12494b').box(2.2, 0.16, 0.7, 0, -0.35, -5.6, '#cfc7b3');
  for (const x of [-1.6, 1.6]) b.box(0.8, 1, 0.08, x, 0.7, -5.88, '#7fa7b8');
  const m = b.mesh(mat);
  m.castShadow = true;
  return m;
}

/** Ném lỗi khi trình duyệt không dựng được WebGL; nơi gọi sẽ chuyển sang bản 2D. */
export class World3D implements WorldView {
  readonly kind = '3d' as const;
  private inExamRoom = false;
  setExamRoom(app: App) { examScene(app, this); }
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.5, 160);
  private sites: Record<SiteId, ReturnType<typeof buildMt>>;
  private hits: THREE.Mesh[] = [];
  private sceneId: SceneId = 'hub';
  private now: Shot;
  private goal: Shot;
  private drag = { yaw: 0, pitch: 0 };
  private raf = 0;
  private last = 0;
  private slowFrames = 0;
  private frames = 0;
  private pins: PinLayer;
  private ro: ResizeObserver;
  private calm = false;
  private moved = 0;
  private settled = false;
  private skip = false;
  private owed = 0;
  /** Bóng đổ chỉ tính lại trong lúc cảnh đang đổi. */
  private shadowFor = 0;
  private sun: THREE.DirectionalLight;
  private sky = new THREE.HemisphereLight('#ffffff', '#9db59a', 1.9);
  private sunHeight = 22;
  private sunX = 0;

  constructor(private host: HTMLElement, private onLost: (why: 'lost' | 'slow') => void) {
    const canvas = document.createElement('canvas');
    canvas.className = 'world-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 820 ? 1.5 : 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new THREE.Color('#bfe3e6');
    this.scene.fog = new THREE.Fog('#bfe3e6', 60, 130);
    this.scene.add(this.sky);
    this.sun = new THREE.DirectionalLight('#fff0d0', 2.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);

    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.scene.add(surroundings(mat));
    this.sites = { mt: buildMt(mat), consulting: buildConsulting(mat) };
    for (const id of ['mt', 'consulting'] as const) {
      this.sites[id].group.position.x = SITE_X[id];
      this.sites[id].apply(CALM);
      this.scene.add(this.sites[id].group);
    }

    this.now = this.shotFor('hub');
    this.goal = this.now;
    host.append(canvas);
    this.pins = new PinLayer(host);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.listen(canvas);
    this.show('hub');
    this.now = { ...this.goal, target: this.goal.target.clone() };
    this.raf = requestAnimationFrame(this.loop);
  }

  private shotFor(scene: SceneId, focus?: string): Shot {
    if (scene === 'hub') return { target: new THREE.Vector3(0, 0.6, -1.6), dist: 44, yaw: 0, pitch: 0.62 };
    if (!focus) return { target: new THREE.Vector3(SITE_X[scene], 1, -0.4), dist: 21, yaw: 0, pitch: 0.72 };
    const p = placeOf(scene, focus);
    const [x, y, z] = p.at;
    if (p.look) return { target: new THREE.Vector3(SITE_X[scene] + p.look[0], p.look[1], p.look[2]), dist: p.zoom, yaw: p.yaw ?? 0, pitch: p.pitch ?? 0.62 };
    // Vật treo tường: nhìn thẳng hơn để khỏi lẫn biển hiệu và sàn.
    if (z < -5) return { target: new THREE.Vector3(SITE_X[scene] + x, 1.8, z), dist: p.zoom, yaw: 0, pitch: 0.24 };
    return { target: new THREE.Vector3(SITE_X[scene] + x, Math.max(0.9, y * 0.62), z), dist: p.zoom, yaw: -x * 0.022, pitch: 0.5 };
  }

  show(scene: SceneId, focus?: string) {
    const changed = scene !== this.sceneId;
    this.sceneId = scene;
    this.goal = this.shotFor(scene, focus);
    this.drag = { yaw: 0, pitch: 0 };
    const cx = scene === 'hub' ? 0 : SITE_X[scene];
    const r = scene === 'hub' ? 27 : 13;
    this.sun.position.set(cx - 9, this.sunHeight, 13);
    this.sunX = cx;
    this.sun.target.position.set(cx, 0, 0);
    Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 60 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
    if (changed) { this.pins.set([]); this.buildHits(); }
    if (this.calm) this.now = { ...this.goal, target: this.goal.target.clone() };
  }

  private buildHits() {
    this.hits.forEach((m) => { this.scene.remove(m); m.geometry.dispose(); });
    this.hits = [];
    const add = (id: string, w: number, ht: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, ht, d));
      m.position.set(x, y, z);
      m.visible = false;
      m.userData.place = id;
      this.scene.add(m);
      m.updateMatrixWorld();
      this.hits.push(m);
    };
    if (this.sceneId === 'hub') for (const id of ['mt', 'consulting'] as const) add(id, 16.4, 5, 11.4, SITE_X[id], 2, 0);
    if (this.sceneId === 'hub') add('hall', 5, 5, 3.4, 0, 2, -7.4);
    else for (const [id, p] of Object.entries(PLACES[this.sceneId])) if (id !== 'dataroom') add(id, 2, p.at[1], 1.8, SITE_X[this.sceneId] + p.at[0], p.at[1] / 2, p.at[2]);
  }

  setPins(pins: Pin[]) { this.pins.set(pins); }
  setCalm(calm: boolean) { this.calm = calm; }

  setMood(mood: WorldMood) {
    this.sites.mt.apply(mood);
    this.sites.consulting.apply(mood);
    this.daylight(mood.clock);
    this.shadowFor = 1.6;
    // Khi người chơi tắt chuyển động, vẫn cần một nhịp để trạng thái mới hiện ra.
    if (this.calm) for (const site of Object.values(this.sites)) site.tick(0, 1);
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Nắng ngả dần từ 16:30 tới 17:20, để thấy ca trực đang trôi. */
  private daylight(clock: string) {
    const [hour, min] = clock.split(':').map(Number);
    const k = clock ? THREE.MathUtils.clamp((hour * 60 + min - 990) / 50, 0, 1) : 0;
    const mix = (a: string, b: string) => new THREE.Color(a).lerp(new THREE.Color(b), k);
    const air = mix('#bfe3e6', '#f6cfa0');
    (this.scene.background as THREE.Color).copy(air);
    this.scene.fog!.color.copy(air);
    this.sun.color.copy(mix('#fff0d0', '#ffc58f'));
    this.sky.color.copy(mix('#ffffff', '#ece6ec'));
    this.sunHeight = 22 - 8 * k;
    this.sun.position.set(this.sunX - 9, this.sunHeight, 13);
  }

  private pickAt(e: PointerEvent): Pick<Pin, 'onPick'> | undefined {
    const r = this.host.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    if (this.inExamRoom) return pickRoomDesk(ray.ray);
    for (const hit of ray.intersectObjects(this.hits)) {
      const pin = this.pins.list.find((p) => p.place === hit.object.userData.place && p.onPick);
      if (pin) return pin;
    }
    return undefined;
  }

  private listen(canvas: HTMLCanvasElement) {
    let down: { x: number; y: number } | null = null;
    canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; this.moved = 0; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!down) { if (e.pointerType === 'mouse') canvas.style.cursor = this.pickAt(e) ? 'pointer' : 'grab'; return; }
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      down = { x: e.clientX, y: e.clientY };
      this.moved += Math.abs(dx) + Math.abs(dy);
      this.drag.yaw = THREE.MathUtils.clamp(this.drag.yaw - dx * 0.005, -0.7, 0.7);
      this.drag.pitch = THREE.MathUtils.clamp(this.drag.pitch + dy * 0.004, -0.3, 0.45);
    });
    canvas.addEventListener('pointerup', (e) => { if (down && this.moved < 8) this.pickAt(e)?.onPick?.(); down = null; });
    canvas.addEventListener('pointercancel', () => (down = null));
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onLost('lost'); });
  }

  private resize() {
    const { clientWidth: w, clientHeight: ht } = this.host;
    if (!w || !ht) return;
    this.renderer.setSize(w, ht, false);
    this.camera.aspect = w / ht;
    this.camera.updateProjectionMatrix();
  }

  private loop = (ms: number) => {
    this.raf = requestAnimationFrame(this.loop);
    // Trong lúc làm bài thi cảnh bị ẩn, không cần vẽ.
    if (document.hidden || !this.host.clientWidth) { this.last = 0; return; }
    const gap = this.last ? (ms - this.last) / 1000 : 0.016;
    this.last = ms;
    this.watchSpeed(gap);
    // Khi máy quay đã đứng yên, vẽ một nửa số khung để đỡ tốn pin.
    this.owed += gap;
    if (this.settled && (this.skip = !this.skip)) return;
    this.frame(ms / 1000, Math.min(this.owed, 0.1));
    this.owed = 0;
  };

  /** Máy yếu: giảm độ nét trước, vẫn chậm thì báo để đổi sang 2D. */
  private watchSpeed(gap: number) {
    if (++this.frames < 40) return;
    this.slowFrames = gap > 0.07 && gap < 1 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
    if (this.slowFrames < 45) return;
    this.slowFrames = 0;
    if (this.renderer.getPixelRatio() > 1) { this.renderer.setPixelRatio(1); this.resize(); } else this.onLost('slow');
  }

  private frame(t: number, dt: number) {
    const k = this.calm ? 1 : 1 - Math.exp(-dt * 6);
    this.now.target.lerp(this.goal.target, k);
    this.now.dist += (this.goal.dist - this.now.dist) * k;
    this.now.yaw += (this.goal.yaw + this.drag.yaw - this.now.yaw) * Math.min(1, k * 2);
    this.now.pitch += (this.goal.pitch + this.drag.pitch - this.now.pitch) * Math.min(1, k * 2);
    this.settled = this.now.target.distanceTo(this.goal.target) < 0.01 && Math.abs(this.goal.yaw + this.drag.yaw - this.now.yaw) < 0.002 && Math.abs(this.goal.pitch + this.drag.pitch - this.now.pitch) < 0.002;
    const { target, yaw, pitch } = this.now;
    const d = this.now.dist * Math.max(1, (this.inExamRoom ? 1.64 : this.sceneId === 'hub' ? 1.62 : 1.3) / this.camera.aspect);
    this.camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * d, target.y + Math.sin(pitch) * d, target.z + Math.cos(yaw) * Math.cos(pitch) * d);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    if (!this.calm && !this.inExamRoom) for (const id of ['mt', 'consulting'] as const) if (this.sceneId === 'hub' || this.sceneId === id) this.sites[id].tick(t, dt);
    if (this.shadowFor > 0) {
      this.shadowFor -= dt;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
    this.pins.place((pin) => {
      const v = this.sceneId === 'hub'
        ? new THREE.Vector3(...HUB_PINS[pin.place].at)
        : new THREE.Vector3(...placeOf(this.sceneId, pin.place).at).add(new THREE.Vector3(SITE_X[this.sceneId], 0, 0));
      v.project(this.camera);
      return v.z > 1 ? null : { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
    });
  }

  /** Số lần vẽ của khung gần nhất, dùng khi đo hiệu năng. */
  stats() { return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles }; }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.pins.dispose();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const m = o.material as THREE.MeshBasicMaterial;
        m.map?.dispose();
        m.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
