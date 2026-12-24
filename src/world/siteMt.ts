import { ease } from './encounters';
import * as THREE from 'three';
import { Batch, Pop, sign, type Draw } from './build';
import { castSpots } from './layout';
import { Nav, type Block } from './nav';
import { Crowd, person, Routine, type Actor, type Spot, type Stop } from './people';
import type { Act } from './poses';
import type { WorldMood } from './view';

export interface Site {
  group: THREE.Group;
  apply(mood: WorldMood): void;
  tick(t: number, dt: number): void;
  /** Mọi thứ về trạng thái cuối ngay, khi người chơi tắt chuyển động. */
  rest(): void;
  /** Người chơi đang xem chỗ nào, để nhân vật của họ đi tới đó. */
  visit?(place: string | undefined): void;
  people: Actor[];
}

const WALL = '#1d6f73';
const TRIM = '#ffc23c';
/** Đồ đạc chắn lối trong siêu thị. */
export const BLOCKS: Block[] = [
  [0, -5.6, 16.4, 0.2], [-8.1, -4.7, 0.2, 1.6], [-8.1, 2.6, 0.2, 5.8], [8.1, 0, 0.2, 11.2], [-3.2, -5, 4.2, 1], [-1.4, -2.3, 6, 0.9], [-1.4, -0.2, 6, 0.9],
  [4.2, 2, 0.8, 2.4], [6.4, 2, 0.8, 2.4], [-5.2, 3.1, 2.8, 1], [0.2, 3.9, 2, 1], [7.4, -3, 0.7, 2.6], [3.2, -2.4, 1.6, 1.2], [3.2, -0.6, 1.6, 1.2], [6.05, -0.6, 1.3, 1],
  [2.3, 4.7, 0.6, 0.5], [4.9, -4.9, 1.3, 0.75], [-6.2, -4.4, 1.1, 1], [6.2, -4.45, 1.1, 0.5], [-7.1, 4.55, 1, 0.9], [-7.5, 1.2, 0.4, 0.4], [-7.2, 5, 0.6, 0.6], [7.4, 5, 0.6, 0.6], [-11.2, -2.1, 3.4, 2],
];
/** Khách bước ra khỏi cửa rồi khuất. */
const DOOR = { x: -1, z: 6.3, ry: 0 };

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
    if (x > 5) b.box(0.2, 0.18, 0.2, x, 0.9, 2.2, GOODS[0]).cyl(0.08, 0.08, 0.25, x + 0.1, 0.9, 2.7, GOODS[2], 8);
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

  const drawKpi = (note: string, shift = 'chiều'): Draw => (c, w, ht) => {
    c.fillStyle = '#12292b'; c.fillRect(0, 0, w, ht);
    c.fillStyle = '#ffc23c'; c.font = `700 ${ht * 0.16}px Phudu`; c.fillText(`KPI ca ${shift}`, w * 0.07, ht * 0.21);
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
  const nav = new Nav(-10, 9, -5.5, 7, BLOCKS);
  const crowd = new Crowd(g, nav, (p) => (Math.abs(p.x) < 8.2 && p.z < 5.7 ? 0 : -0.25));
  const put = (p: THREE.Group, x: number, z: number, ry: number, y = 0) => { p.position.set(x, y, z); p.rotation.y = ry; return crowd.add(p); };
  const tu = put(person({ hair: '#2a1c17', top: uniform, apron: WALL }, mat), 4.94, 1.68, -1.13);
  const loc = put(person({ hair: '#1d1512', top: uniform, legs: '#4a4036', skin: '#c98a5c', cap: '#1d6f73', hold: 'clip' }, mat), -6.6, -1.5, -1);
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
  const inLine = spots.map(([x, z], i): Spot => ({ x, z, ry: i === 0 ? 1.4 : i < 3 ? Math.PI : -Math.PI / 2 }));
  const queue = looks.map((l, i) => {
    const a = put(person(l, mat), DOOR.x, DOOR.z, 0);
    a.set('normal', DOOR);
    a.act = (['idle', 'think', 'cross', 'idle', 'listen', 'idle', 'idle'] as const)[i];
    a.greeting = 'nod';
    a.lines = ['Sắp tới lượt mình rồi!', 'Chào bạn!', 'Mình mua ít đồ thôi.'];
    a.appear(false);
    a.rest();
    return a;
  });
  // Khách xem hàng ở các kệ; tránh tủ mát khi tủ đang có chuyện.
  const chillerOk = () => !!mood && !mood.chillerAlarm && !mood.chillerClosed;
  const look = (x: number, z: number, ry: number, act: Act, secs: number, when?: () => boolean): Stop => ({ x, z, ry, act, secs, when });
  const aisles = [
    look(-3.6, -1.25, 0, 'stock', 5), look(-1, -1.25, Math.PI, 'think', 5), look(1, -1.3, 0, 'stock', 4), look(-2.4, 0.75, Math.PI, 'stock', 5), look(0.4, 0.75, Math.PI, 'think', 6),
    look(3.2, -1.5, Math.PI, 'pack', 5), look(3.2, 0.35, Math.PI, 'pack', 4), look(-3.8, -4.1, Math.PI, 'stock', 4, chillerOk), look(-2.2, -4.1, Math.PI, 'think', 5, chillerOk), look(1, -3.4, Math.PI, 'phone', 7),
  ];
  const shoppers = ([
    [{ hair: '#1f1613', top: '#5cc38a', long: true, hold: 'basket' }, -3.6, -1.25], [{ hair: '#77706b', top: '#d8432e', hold: 'basket' }, 0.4, 0.75], [{ hair: '#39251c', top: '#f3d599', legs: '#5d4a6b', skin: '#c98a5c' }, 3.2, 0.35],
  ] as const).map(([l, x, z]) => { const a = put(person(l, mat), x, z, Math.PI); a.act = 'think'; a.lines = ['Chào bạn!', 'Loại nào ngon hơn ta?', 'Hôm nay nhiều hàng ghê.']; return a; });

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
  const cast: Record<string, Actor> = { you, tu, loc, vy, mai, khoa, staff };
  const homes = Object.fromEntries(Object.entries(cast).map(([id, a]) => [id, { x: a.obj.position.x, z: a.obj.position.z, ry: a.obj.rotation.y }]));
  Object.entries({ tu: 'scan', loc: 'count', vy: 'pack', mai: 'idle', khoa: 'idle', staff: 'type', you: 'idle' } satisfies Record<string, Act>).forEach(([id, act]) => (cast[id].act = act));
  tu.lines = ['Xin chào quý khách!', 'Tới lượt kế tiếp ạ!', 'Đông vui ghê.'];
  loc.lines = ['Chào bạn!', 'Đang đếm hàng nè.', 'Cẩn thận xe đẩy nha.'];
  vy.lines = ['Chào bạn!', 'Mình đang soạn đơn.', 'Xong đơn này là nghỉ tay.'];
  mai.lines = ['Chào em!'];
  khoa.lines = ['Chào bạn!', 'Hàng tới rồi đây!'];
  you.lines = ['Là bạn đó!', 'Sẵn sàng vào ca!'];
  khoa.giveLoad(mat);
  const free = (id: string) => () => !!mood && !mood.cast[id] && !mood.speakers.includes(id) && cast[id].calmFace;
  // Việc thường ngày của nhân viên, chỉ quanh khu của mình để nhiệm vụ vẫn tìm thấy họ ở chỗ quen.
  const chores: { id: string; free: () => boolean; round: Routine }[] = Object.entries({
    loc: [{ ...homes.loc, act: 'count', secs: 6 }, { x: -6.3, z: -3.5, ry: Math.PI, act: 'count', secs: 6 }, { x: -5.4, z: -1.2, ry: 1.4, act: 'point', secs: 3 }],
    vy: [{ ...homes.vy, act: 'idle', secs: 3 }, { x: 6.75, z: -3.2, ry: Math.PI / 2, act: 'stock', secs: 6 }, { x: 4.9, z: -4.2, ry: Math.PI, act: 'pack', secs: 7 }],
    staff: [{ ...homes.staff, act: 'type', secs: 9 }, { x: -6.3, z: 2.2, ry: 0.2, act: 'phone', secs: 6 }],
    khoa: [{ ...homes.khoa, act: 'phone', secs: 5 }, { x: -9.1, z: -2.3, ry: -Math.PI / 2, act: 'pack', secs: 2, reach: (a: Actor) => { a.load!.visible = true; } }, { x: -6.3, z: -3.55, ry: Math.PI, act: 'pack', secs: 2.5, reach: (a: Actor) => { a.load!.visible = false; } }],
  } satisfies Record<string, Stop[]>).map(([id, stops]) => ({ id, free: free(id), round: new Routine(cast[id], stops) }));
  const browsing = shoppers.map((a) => new Routine(a, aisles, true, crowd.actors));

  // Hàng chờ: mã khách theo thứ tự, người đứng đầu tính tiền xong thì đi ra, người khác vào cuối hàng.
  // Mỗi khách ra về vẫn cầm đúng túi đã nhận. Túi rỗng ẩn khỏi lượt vẽ.
  const parcels = queue.map(() => {
    const parcel = new Batch().box(0.38, 0.42, 0.31, 0, 0, 0, '#ffb42a')
      .box(0.39, 0.10, 0.32, 0, 0.28, 0, '#e65436')
      .box(0.19, 0.036, 0.04, 0, 0.56, 0, '#644637')
      .box(0.035, 0.17, 0.04, -0.08, 0.4, 0, '#644637')
      .box(0.035, 0.17, 0.04, 0.08, 0.4, 0, '#644637')
      .ball(0.10, -0.09, 0.43, 0.06, '#248466')
      .box(0.12, 0.17, 0.13, 0.08, 0.35, 0.05, '#fff6dd').mesh(mat);
    parcel.castShadow = parcel.visible = false;
    g.add(parcel);
    return parcel;
  });
  const palm = new THREE.Vector3();
  let line: number[] = [], serve = 4.8;
  const leaving = new Set<number>();
  const shuffleUp = () => line.forEach((id, i) => queue[id].set('normal', inLine[i]));
  const join = (now = false, bulk = false) => {
    const id = queue.findIndex((_, i) => !line.includes(i) && !leaving.has(i));
    if (id < 0) return false;
    parcels[id].visible = false;
    // Khi ca bắt đầu có nhiều khách cùng vào, chừa một bước chân giữa hai người.
    const entry = bulk ? 1.15 + 0.86 * line.length : 1.15;
    queue[id].jump(now ? inLine[line.length] : { ...DOOR, x: entry, ry: Math.PI });
    queue[id].appear(true);
    line.push(id);
    return true;
  };
  const leave = (id: number) => { leaving.add(id); queue[id].go(DOOR, 0, () => { queue[id].appear(false); parcels[id].visible = false; leaving.delete(id); }); };
  const fill = (now: boolean) => {
    const n = mood?.queue ?? 0;
    while (line.length > n) leave(line.pop()!);
    const bulk = n - line.length > 1;
    while (line.length < n && join(now, bulk)) { /* thêm cho đủ */ }
    shuffleUp();
  };

  let packing = -1;
  function checkout(dt: number) {
    if (mood && line.length < mood.queue && join()) shuffleUp();
    const id = line[0], buyer = queue[id];
    if (id !== packing) {
      if (packing >= 0 && !leaving.has(packing)) parcels[packing].visible = false;
      packing = id ?? -1;
    }
    // Không diễn cảnh thu tiền khi Tú đã được điều đi hoặc đang nói.
    if (!buyer || buyer.walking || buyer.greetingNow || tu.walking || !tu.calmFace ||
        tu.greetingNow || tu.act !== 'scan' || mood?.cast.tu || Math.abs(tu.here.x - 4.94) > 0.1) {
      if (buyer && tu.act !== 'scan') parcels[id].visible = false;
      return;
    }
    serve -= dt;
    const give = ease((2.9 - serve)/1.45), reach = ease((2.1 - serve)/0.64);
    tu.cue = { headX: 0.26 - give*0.23, bodyX: 0.1 + 0.22*Math.sin(Math.PI*give),
      bodyY: 0.42 - give*0.7, armLX: -0.94, foreL: -0.58, armRX: -0.84 - 0.53*give, foreR: -0.55 };
    buyer.cue = { headX: 0.23 * Math.sin(Math.PI*reach), bodyX: 0.17 * reach,
      armLX: -1.43*reach, foreL: -0.62*reach, armRX: -0.6 * reach, foreR: -0.7 * reach };
    const bag = parcels[id];
    bag.visible = true;
    bag.position.set(4.40 - 0.44*give, 0.91, 1.94 + 0.42*give);
    buyer.palm(palm, false).y -= 0.57;
    palm.y = Math.max(0.91, palm.y);
    // Nhấc khỏi băng chuyền rồi hạ bên hông.
    bag.position.lerp(palm, ease((1.32 - serve)/0.7));

    if (serve <= 0) {
      serve = 6.4 + Math.random()*2;
      line.shift(); leave(id); join(); shuffleUp();
    }
  }

  let kpiKey = '|chiều', place: string | undefined, started = false;
  /** Người chơi đi tới chỗ đang xem; không ai được giao chỗ đó thì đứng ở điểm đầu tiên còn trống. */
  const stand = (id: string): Spot => {
    const m = mood!, taken = m.cast[id];
    if (taken) return castSpots(m.cast)[id] ?? homes[id];
    if (id !== 'you' || !place || place === 'desk') return homes[id];
    const guest = castSpots({ ...m.cast, you: place }).you;
    return guest && !Object.entries(cast).some(([k, a]) => k !== 'you' && a.visible && Math.hypot(a.there.x - guest.x, a.there.z - guest.z) < 0.6) ? guest : homes.you;
  };
  return {
    group: g,
    people: crowd.actors,
    apply(m) {
      mood = m;
      const oldFront = line[0];
      fill(!started);
      if (oldFront !== line[0] && oldFront !== undefined) {
        parcels[oldFront].visible = false;
        serve = 4.8;
      }
      bubblePop.set(m.customerUpset);
      fencePop.set(m.chillerClosed);
      backlogPop.set(m.onlineBacklog);
      truckX = m.truck ? -11.2 : -34;
      khoa.appear(m.truck);
      const shift = m.clock && Number(m.clock.split(':')[0]) < 12 ? 'sáng' : 'chiều', key = `${m.kpiNote}|${shift}`;
      if (key !== kpiKey) { kpiKey = key; kpi.redraw(drawKpi(m.kpiNote, shift)); }
      for (const [id, a] of Object.entries(cast)) {
        const busy = chores.find((c) => c.id === id);
        // Ai đang rảnh thì cứ làm tiếp việc của mình.
        if (started && busy?.free() && !m.faces[id]) { a.set(m.faces[id] ?? 'normal', a.there as Spot); continue; }
        a.act = m.speakers.includes(id) ? 'talk' : 'idle';
        if (a.load) a.load.visible = false;
        a.set(m.faces[id] ?? 'normal', stand(id));
      }
      if (!m.speakers.includes('tu')) tu.act = m.cast.tu ? 'idle' : 'scan';
      mai.act = m.speakers.includes('mai') ? 'talk' : m.customerUpset ? 'cross' : 'idle';
      staff.act = m.speakers.includes('staff') ? 'talk' : m.customerUpset ? 'listen' : 'type';
      started = true;
    },
    visit(at) { place = at; if (mood) you.set(mood.faces.you ?? 'normal', stand('you')); },
    tick(t, dt) {
      if (!mood) return;
      truck.position.x += (truckX - truck.position.x) * Math.min(1, dt * 2.2);
      for (const p of [fencePop, backlogPop, bubblePop]) p.tick(dt);
      const on = mood.chillerAlarm && Math.sin(t * 7) > -0.2;
      // Đã rào nhưng tủ vẫn hỏng thì đèn vàng, không phải xanh.
      alarmMat.color.set(on ? '#ff3b22' : mood.chillerAlarm ? '#7a1f14' : mood.chillerClosed ? '#ffb020' : '#5cc38a');
      alarm.scale.setScalar(on ? 1.35 : 1);
      for (const c of chores) if (c.free() && cast[c.id].obj.visible) c.round.tick(dt);
      for (const r of browsing) r.tick(dt);
      checkout(dt);
      crowd.tick(t, dt);
      for (const id of leaving) {
        const bag = parcels[id];
        if (!bag.visible) continue;
        queue[id].palm(bag.position, false);
        bag.position.y = Math.max(bag.position.y - 0.57, 0.91*ease((bag.position.x-3.3)/0.32));
      }
      if (mood.customerUpset) bubble.position.y = 2.05 + Math.abs(Math.sin(t * 3)) * 0.12;
    },
    rest() {
      if (!mood) return;
      truck.position.x = truckX;
      for (const bag of parcels) bag.visible = false;
      serve = 4.8;
      for (const p of [fencePop, backlogPop, bubblePop]) p.tick(1);
      alarmMat.color.set(mood.chillerAlarm ? '#ff3b22' : mood.chillerClosed ? '#ffb020' : '#5cc38a');
      crowd.rest();
      fill(true);
      crowd.rest();
    },
  };
}
