import * as THREE from 'three';
import { Actor, Batch, Pop, person, sign, type Draw } from './build';
import type { WorldMood } from './view';

export interface Site {
  group: THREE.Group;
  apply(mood: WorldMood): void;
  /** Chuyển động nhẹ; trả về true nếu còn cần vẽ tiếp. */
  tick(t: number, dt: number): boolean;
}

const WALL = '#1d6f73';
const TRIM = '#ffc23c';
const GOODS = ['#d8432e', '#ffc23c', '#2f8f5b', '#f4f1e8', '#3f7fc1', '#e98a3a'];

/** Siêu thị khu phố Hạt Nắng. */
export function buildMt(mat: THREE.Material): Site {
  const g = new THREE.Group();
  const b = new Batch();

  // Nền gạch bông và tường cắt lớp
  b.box(16.4, 0.3, 11.4, 0, -0.3, 0, '#e9dcc0');
  for (let i = 0; i < 16; i++) for (let j = 0; j < 11; j++) {
    if ((i + j) % 2) b.box(1, 0.02, 1, -7.5 + i, 0, -5 + j, '#f6edd9');
  }
  b.box(16.4, 3.6, 0.2, 0, 0, -5.6, WALL).box(16.4, 0.35, 0.24, 0, 3.6, -5.6, TRIM);
  // Tường trái chừa cửa nhận hàng
  b.box(0.2, 3.6, 1.6, -8.1, 0, -4.7, WALL).box(0.2, 0.7, 3.6, -8.1, 2.9, -2.1, WALL).box(0.2, 1, 5.8, -8.1, 0, 2.6, WALL);
  b.box(0.24, 0.12, 5.8, -8.1, 1, 2.6, TRIM).box(0.24, 0.35, 5.2, -8.1, 3.6, -2.9, TRIM);
  b.box(0.2, 0.8, 11.2, 8.1, 0, 0, WALL).box(0.24, 0.12, 11.2, 8.1, 0.8, 0, TRIM);
  // Vạch sàn và pallet ở cửa nhận hàng
  for (let i = 0; i < 6; i++) b.box(0.3, 0.02, 0.5, -7.2, 0.02, -3.6 + i * 0.6, i % 2 ? '#22302f' : TRIM);
  b.box(1.1, 0.14, 1, -6.2, 0.02, -4.4, '#b98a55').box(0.5, 0.5, 0.45, -6.4, 0.16, -4.5, '#c99a62').box(0.45, 0.4, 0.45, -5.9, 0.16, -4.3, '#d6ab74');

  // Tủ mát sữa
  b.box(4.2, 0.6, 1, -3.2, 0, -5, '#dfe9ea').box(4.2, 0.3, 1, -3.2, 2.2, -5, '#dfe9ea').box(4.2, 1.6, 0.2, -3.2, 0.6, -5.4, '#b9d9de');
  b.box(0.12, 1.6, 1, -5.24, 0.6, -5, '#dfe9ea').box(0.12, 1.6, 1, -1.16, 0.6, -5, '#dfe9ea').box(4, 0.05, 0.8, -3.2, 1.35, -5, '#ffffff');
  for (let i = 0; i < 13; i++) {
    b.cyl(0.1, 0.1, 0.34, -5 + i * 0.3, 0.62, -4.85, i % 3 ? '#ffffff' : '#9fd0e8', 8);
    b.box(0.2, 0.3, 0.18, -5 + i * 0.3, 1.4, -4.85, i % 4 ? '#f7f7f2' : '#f3b6b0');
  }

  // Hai dãy kệ hàng
  for (const z of [-2.3, -0.2]) {
    b.box(6, 0.2, 0.9, -1.4, 0, z, '#5b6f6e').box(6, 1.5, 0.1, -1.4, 0.2, z, '#7b8f8d');
    for (const y of [0.2, 0.75, 1.3]) {
      b.box(6, 0.05, 0.9, -1.4, y, z, '#e7ecea');
      for (let i = 0; i < 14; i++) b.box(0.3, 0.28 + ((i * 7 + y * 10) % 3) * 0.05, 0.28, -4.15 + i * 0.42, y + 0.05, z + 0.26, GOODS[(i * 5 + Math.round(y * 4) + (z > -1 ? 2 : 0)) % GOODS.length]);
    }
  }

  // Quầy thu ngân
  for (const x of [4.2, 6.4]) {
    b.box(0.8, 0.85, 2.4, x, 0, 2, '#f4f1e8').box(0.7, 0.05, 1.6, x, 0.85, 2.3, '#2b3a3a').box(0.84, 0.12, 2.44, x, 0.5, 2, TRIM);
    b.box(0.4, 0.34, 0.08, x, 1.05, 1.1, '#22302f').box(0.06, 0.25, 0.06, x, 0.85, 1.1, '#22302f');
    b.cyl(0.03, 0.03, 1.4, x + 0.3, 0.85, 0.9, '#8aa09e', 6).box(0.36, 0.3, 0.1, x + 0.3, 2.2, 0.9, x < 5 ? '#2f8f5b' : '#93a3a1');
    b.box(0.2, 0.18, 0.2, x, 0.9, 2.2, GOODS[0]).cyl(0.08, 0.08, 0.25, x + 0.1, 0.9, 2.7, GOODS[2], 8);
  }

  // Quầy dịch vụ
  b.box(2.6, 1, 0.8, -5.2, 0, 3.1, '#d8432e').box(2.8, 0.08, 1, -5.2, 1, 3.1, '#f8f2e2').box(0.45, 0.32, 0.06, -5.9, 1.1, 3, '#22302f');
  b.cyl(0.03, 0.03, 0.8, -4.2, 1.08, 2.9, '#8aa09e', 6);

  // Bàn trưởng ca
  b.box(2, 0.08, 1, 0.2, 0.85, 3.9, '#b98a55');
  for (const [x, z] of [[-0.7, 3.5], [1.1, 3.5], [-0.7, 4.3], [1.1, 4.3]]) b.box(0.08, 0.85, 0.08, x, 0, z, '#6d4d2b');
  b.cyl(0.08, 0.07, 0.16, 0.9, 0.93, 3.7, '#ffffff', 10).box(0.4, 0.03, 0.5, -0.4, 0.93, 3.9, '#fff7df');

  // Kệ đơn online
  b.box(0.7, 0.06, 2.6, 7.4, 0.5, -3, '#e7ecea').box(0.7, 0.06, 2.6, 7.4, 1.25, -3, '#e7ecea').box(0.7, 0.06, 2.6, 7.4, 2, -3, '#e7ecea');
  for (const z of [-4.25, -1.75]) b.box(0.7, 2.1, 0.06, 7.4, 0, z, '#5b6f6e');
  for (let i = 0; i < 4; i++) b.box(0.42, 0.45, 0.4, 7.3, 0.56, -3.95 + i * 0.62, '#c99a62');

  // Quầy trái cây ở lối giữa
  for (const [x, z, c1, c2] of [[3.2, -2.4, '#e98a3a', '#d8432e'], [3.2, -0.6, '#8cc152', '#ffc23c']] as const) {
    b.box(1.5, 0.55, 1.1, x, 0, z, '#8d6336').box(1.6, 0.12, 1.2, x, 0.55, z, '#b98a55');
    for (let i = 0; i < 12; i++) b.ball(0.15, x - 0.55 + (i % 4) * 0.36, 0.76 + (i > 7 ? 0.1 : 0), z - 0.34 + Math.floor(i / 4) * 0.33, i % 4 < 2 ? c1 : c2, 1, 1);
  }
  // Dây cờ khuyến mãi trên tường sau
  for (let i = 0; i < 17; i++) b.box(0.3, 0.3, 0.03, -7.4 + i * 0.42, 3.05 + Math.abs(((i + 2) % 6) - 3) * 0.07, -5.42, GOODS[i % 4], 0);
  // Giỏ hàng, thảm cửa và xe đẩy
  for (let i = 0; i < 5; i++) b.box(0.6, 0.1, 0.42, 2.3, 0.02 + i * 0.12, 4.7, i % 2 ? '#d8432e' : '#b5301f');
  b.box(2.6, 0.03, 0.9, -2.2, 0.02, 4.9, '#1d6f73').box(2.2, 0.035, 0.5, -2.2, 0.02, 4.9, '#2f8f8f');
  for (const x of [5.7, 6.4]) b.box(0.55, 0.4, 0.8, x, 0.45, -0.6, '#a9b8b6').box(0.5, 0.05, 0.7, x, 0.2, -0.6, '#5b6f6e').box(0.6, 0.06, 0.06, x, 0.95, -0.1, '#d8432e');
  // Thùng rác, bình chữa cháy
  b.cyl(0.22, 0.18, 0.6, -7.5, 0, 1.2, '#5b6f6e', 10).cyl(0.1, 0.1, 0.42, -7.8, 0.5, 0.2, '#d8432e', 8);

  // Bàn đóng gói, máy in phiếu và khay ở góc đơn online
  b.box(1.3, 0.07, 0.75, 4.9, 0.8, -4.9, '#b98a55').box(0.07, 0.8, 0.6, 4.35, 0, -4.9, '#6d4d2b').box(0.07, 0.8, 0.6, 5.45, 0, -4.9, '#6d4d2b');
  b.box(0.36, 0.24, 0.32, 4.6, 0.87, -4.95, '#22302f').box(0.24, 0.02, 0.2, 4.6, 1.1, -4.75, '#ffffff').box(0.5, 0.3, 0.4, 5.2, 0.87, -4.9, '#c99a62').box(0.42, 0.02, 0.32, 5.2, 1.16, -4.9, '#7a5a3a');
  // Ghế nhựa đỏ và ly cà phê phin
  for (const [x, z] of [[-7.4, 4.3], [-6.8, 4.8]]) b.cyl(0.17, 0.23, 0.42, x, 0, z, '#d8432e', 4).box(0.36, 0.05, 0.36, x, 0.42, z, '#e8604c');
  b.cyl(0.07, 0.06, 0.16, -0.05, 0.93, 4.2, '#5a3a24', 10).cyl(0.09, 0.09, 0.03, -0.05, 1.09, 4.2, '#c9d1d1', 10).cyl(0.05, 0.05, 0.08, -0.05, 1.12, 4.2, '#c9d1d1', 10);

  // Cây trước cửa
  for (const x of [-7.2, 7.4]) b.cyl(0.28, 0.2, 0.45, x, 0, 5, '#d8432e', 10).ball(0.5, x, 0.85, 5, '#2f8f5b');
  g.add(b.mesh(mat));

  const name = sign(5.6, 1.15, (c, w, ht) => {
    c.fillStyle = TRIM; c.fillRect(0, 0, w, ht);
    c.fillStyle = '#b5301f'; c.font = `800 ${ht * 0.66}px Phudu`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Hạt Nắng', w / 2, ht * 0.55);
  });
  name.position.set(-3.2, 4.55, -5.5);
  g.add(name);

  const drawKpi = (note: string): Draw => (c, w, ht) => {
    c.fillStyle = '#12292b'; c.fillRect(0, 0, w, ht);
    c.fillStyle = '#ffc23c'; c.font = `700 ${ht * 0.16}px Phudu`; c.fillText('KPI ca chiều', w * 0.07, ht * 0.21);
    [['#d8432e', 0.82], ['#ffc23c', 0.55], ['#5cc38a', 0.7]].forEach(([col, v], i) => {
      const y = ht * (0.32 + i * 0.17);
      c.fillStyle = '#29484a'; c.fillRect(w * 0.07, y, w * 0.86, ht * 0.1);
      c.fillStyle = col as string; c.fillRect(w * 0.07, y, w * 0.86 * (v as number), ht * 0.1);
    });
    if (note) { c.fillStyle = '#ffffff'; c.font = `700 ${ht * 0.12}px Phudu`; c.fillText(note, w * 0.07, ht * 0.95, w * 0.86); }
  };
  const kpi = sign(2.6, 1.7, drawKpi(''));
  kpi.position.set(3.2, 2.1, -5.46);
  g.add(kpi);

  // Mười hai phiếu đơn, cùng cỡ và cùng màu để không gợi ý đơn nào kịp
  const tickets = sign(1.9, 0.95, (c, w, ht) => {
    c.fillStyle = '#8d6336'; c.fillRect(0, 0, w, ht);
    for (let i = 0; i < 12; i++) {
      const x = w * (0.04 + (i % 6) * 0.158), y = ht * (0.09 + Math.floor(i / 6) * 0.45);
      c.fillStyle = '#fffaf0'; c.fillRect(x, y, w * 0.13, ht * 0.37); c.fillStyle = '#9aa7a5';
      for (let j = 0; j < 3; j++) c.fillRect(x + w * 0.02, y + ht * (0.08 + j * 0.09), w * (0.09 - j * 0.02), ht * 0.03);
    }
  });
  tickets.position.set(6.1, 1.95, -5.46);
  g.add(tickets);

  const alarm = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshBasicMaterial({ color: '#5c7a78' }));
  alarm.position.set(-3.2, 2.62, -4.7);
  g.add(alarm);

  // Màn hình bảng tin trên bàn trưởng ca
  const tablet = sign(0.7, 0.46, (c, w, ht) => {
    c.fillStyle = '#12292b'; c.fillRect(0, 0, w, ht); c.fillStyle = '#5cc38a';
    for (let i = 0; i < 4; i++) c.fillRect(w * 0.1, ht * (0.16 + i * 0.2), w * (0.8 - i * 0.13), ht * 0.1);
  });
  tablet.position.set(0.3, 1.16, 3.85); tablet.rotation.x = -0.6;
  g.add(tablet);

  // Nhân vật
  const uniform = '#e98a3a';
  const put = (p: THREE.Group, x: number, z: number, ry: number, y = 0) => { p.position.set(x, y, z); p.rotation.y = ry; g.add(p); return p; };
  const tu = put(person({ hair: '#2a1c17', top: uniform, apron: WALL }, mat), 5.05, 1.4, 0.3);
  const loc = put(person({ hair: '#1d1512', top: uniform, legs: '#4a4036', skin: '#c98a5c', cap: '#1d6f73' }, mat), -6.6, -1.5, -1);
  const vy = put(person({ hair: '#3b2219', top: uniform, apron: '#2f8f5b', long: true }, mat), 6.3, -2.6, -0.4);
  const mai = put(person({ hair: '#6c6662', top: '#8b5fa8', legs: '#40354d' }, mat), -4.7, 4.35, 0.5);
  const staff = put(person({ hair: '#231a17', top: uniform }, mat), -5.4, 2.2, 0.1);
  // Người chơi: áo trắng, đeo bộ đàm
  const you = put(person({ hair: '#2a1c17', top: '#ffffff', apron: TRIM }, mat), -1.35, 3.8, 0.5);
  const bubble = sign(0.62, 0.56, (c, w, ht) => {
    c.clearRect(0, 0, w, ht); c.fillStyle = '#d8432e'; c.beginPath(); c.arc(w / 2, ht / 2, ht * 0.48, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.font = `800 ${ht * 0.7}px Phudu`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', w / 2, ht * 0.55);
  });
  (bubble.material as THREE.MeshBasicMaterial).transparent = true;
  bubble.position.set(-4.7, 2.05, 4.35);
  g.add(bubble);

  // Hàng chờ ở quầy
  const looks = [
    { hair: '#2b1d17', top: '#3f7fc1' }, { hair: '#50352a', top: '#f4f1e8', long: true }, { hair: '#1a1311', top: '#2f8f5b' },
    { hair: '#39251c', top: '#d06a9a', long: true }, { hair: '#77706b', top: '#7b8f8d' }, { hair: '#1f1613', top: '#c0392b' }, { hair: '#2b1d17', top: '#4d5fa8' },
  ];
  const spots: [number, number][] = [[3.35, 2.1], [3.35, 3.05], [3.45, 4], [4.35, 4.5], [5.25, 4.6], [6.15, 4.5], [7.05, 4.6]];
  const queue = looks.map((l, i) => put(person(l, mat), spots[i][0], spots[i][1], i === 0 ? 1.4 : i < 3 ? Math.PI : -Math.PI / 2));

  const queuePops = queue.map((p) => new Pop(p));
  const bubblePop = new Pop(bubble);

  // Xe giao hàng
  const tb = new Batch();
  tb.box(3.4, 1.9, 2, 0, 0.75, 0, '#f8f2e2').box(1.3, 1.45, 1.9, -2.45, 0.55, 0, '#3f7fc1').box(0.1, 0.6, 1.6, -3.12, 1.25, 0, '#bfe3e6').box(4.8, 0.2, 1.7, -0.7, 0.45, 0, '#22302f');
  tb.box(3.42, 0.3, 2.02, 0, 1.3, 0, TRIM).box(0.05, 1.6, 1.7, 1.7, 0.9, 0, '#c99a62');
  for (const x of [-2.4, 1]) for (const z of [-0.85, 0.85]) tb.roll(0.4, 0.3, x, 0.4, z, '#22302f', 'z');
  const truck = new THREE.Group();
  truck.add(tb.mesh(mat));
  truck.position.set(-11.2, -0.3, -2.1);
  g.add(truck);
  const khoa = put(person({ hair: '#1d1512', top: '#3f7fc1', cap: '#24507c', skin: '#c98a5c' }, mat), -9.2, 0, 0.7, -0.25);

  // Thùng đơn dồn ở kệ online
  const pb = new Batch();
  for (let i = 0; i < 4; i++) pb.box(0.42, 0.45, 0.4, 7.3, 1.31, -3.95 + i * 0.62, '#d6ab74');
  pb.box(0.45, 0.45, 0.45, 6.5, 0, -4.4, '#c99a62').box(0.45, 0.4, 0.45, 6.5, 0.45, -4.4, '#d6ab74').box(0.45, 0.45, 0.45, 5.9, 0, -4.5, '#d6ab74');
  const backlog = pb.mesh(mat);
  g.add(backlog);
  backlog.geometry.translate(-7, 0, 3.4);
  backlog.position.set(7, 0, -3.4);
  const backlogPop = new Pop(backlog);

  // Dây rào khi ngừng bán tủ mát
  const fb = new Batch();
  for (const x of [-5.4, -3.2, -1]) fb.cyl(0.05, 0.05, 1.1, x, 0, -3.9, '#22302f', 8).cyl(0.2, 0.22, 0.06, x, 0, -3.9, '#22302f', 12);
  for (let i = 0; i < 11; i++) for (const y of [0.55, 0.92]) fb.box(0.4, 0.13, 0.04, -5.2 + i * 0.4, y, -3.9, i % 2 ? '#ffffff' : '#d8432e');
  const fence = fb.mesh(mat);
  g.add(fence);
  // Phóng quanh chân dây rào thay vì quanh tâm toà nhà.
  fence.geometry.translate(3.2, 0, 3.9);
  fence.position.set(-3.2, 0, -3.9);
  const fencePop = new Pop(fence);

  let mood: WorldMood | null = null;
  let truckX = -11.2;
  const alarmMat = alarm.material;
  const actors: Record<string, Actor> = Object.fromEntries(Object.entries({ you, tu, loc, vy, mai, khoa, staff }).map(([id, p], i) => [id, new Actor(p, i)]));
  const homes = Object.fromEntries(Object.entries(actors).map(([id, a]) => [id, { x: a.obj.position.x, z: a.obj.position.z, ry: a.obj.rotation.y }]));
  // Chỗ đứng ở từng nơi, đủ cho ba người mà không chồng lên nhau.
  const SPOTS: Record<string, [x: number, z: number, ry: number][]> = {
    chiller: [[-4.2, -3.3, 0.5], [-2.2, -3.3, -0.5], [-3.2, -3.35, 0]], online: [[5.7, -3.5, 0.5], [6.3, -2.2, 0], [5.3, -2.5, 0.8]],
    service: [[-3.5, 3.9, -1.2], [-6.9, 3.6, 1.2], [-6.7, 2.2, 0.6]], checkout: [[5.7, 0.7, 0.2], [3.5, 1, 0.6], [7.3, 1.4, -0.4]],
    dock: [[-6.6, -1.5, -1], [-6.6, -2.8, -0.6], [-5.9, -0.7, -0.8]], kpi: [[2.2, -4.2, 0.3], [4.3, -4.2, -0.3], [3.2, -4, 0]], desk: [[-1.35, 3.8, 0.5], [1.75, 3.9, -0.7], [0.2, 2.9, 0]],
  };
  let kpiNote = '';
  return {
    group: g,
    apply(m) {
      mood = m;
      queuePops.forEach((p, i) => p.set(i < m.queue));
      bubblePop.set(m.customerUpset);
      fencePop.set(m.chillerClosed);
      backlogPop.set(m.onlineBacklog);
      truckX = m.truck ? -11.2 : -34;
      khoa.visible = m.truck;
      if (m.kpiNote !== kpiNote) { kpiNote = m.kpiNote; kpi.redraw(drawKpi(kpiNote)); }
      const used: Record<string, number> = {};
      for (const [id, a] of Object.entries(actors)) {
        const spot = SPOTS[m.cast[id]]?.[(used[m.cast[id]] = (used[m.cast[id]] ?? -1) + 1)];
        a.set(m.faces[id] ?? 'normal', spot ? { x: spot[0], z: spot[1], ry: spot[2] } : homes[id]);
      }
    },
    tick(t, dt) {
      if (!mood) return false;
      truck.position.x += (truckX - truck.position.x) * Math.min(1, dt * 2.2);
      for (const p of [fencePop, backlogPop, bubblePop, ...queuePops]) p.tick(dt);
      const on = mood.chillerAlarm && Math.sin(t * 7) > -0.2;
      // Đã rào nhưng tủ vẫn hỏng thì đèn vàng, không phải xanh.
      alarmMat.color.set(on ? '#ff3b22' : mood.chillerAlarm ? '#7a1f14' : mood.chillerClosed ? '#ffb020' : '#5cc38a');
      alarm.scale.setScalar(on ? 1.35 : 1);
      for (const a of Object.values(actors)) a.tick(t, dt);
      if (mood.customerUpset) bubble.position.y = 2.05 + Math.abs(Math.sin(t * 3)) * 0.12;
      queue.forEach((p, i) => (p.rotation.z = Math.sin(t * 1.4 + i * 2) * 0.03));
      return true;
    },
  };
}
