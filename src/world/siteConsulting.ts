import { ease } from './encounters';
import * as THREE from 'three';
import { Batch, Pop, sign, type Draw } from './build';
import { Nav, type Block } from './nav';
import { Crowd, person, Routine, type Actor, type Stop } from './people';
import type { Act } from './poses';
import type { Site } from './siteMt';
import type { BoardCard, WorldMood } from './view';

const WALL = '#40528f';
const TRIM = '#f7f8fb';
/** Bàn ghế, tủ và vách kính chắn lối. */
export const BLOCKS: Block[] = [
  [0, -5.6, 16.4, 0.2], [-8.1, 0, 0.2, 11.2], [8.1, 0, 0.2, 11.2], [0.2, -3, 0.12, 4.9], [-4.2, 0.4, 3.8, 1.7], [-4.2, -0.95, 2.8, 0.6], [-6, 4, 2.2, 1], [4.72, -5.05, 2.2, 0.7],
  [2.2, -0.6, 1.4, 1.1], [4.7, -0.6, 1.4, 1.1], [7, -0.6, 1.4, 1.1], [4.7, 3.2, 1.7, 0.9], [-7.7, -1.6, 0.45, 2.4], [1.93, 4.4, 2.9, 0.9], [-0.45, -4.95, 0.9, 0.6], [-7.4, -4.8, 0.6, 0.6], [7.4, 4.8, 0.6, 0.6], [-2.8, -2.25, 1.6, 0.7],
];
// Ba màu ngang hàng, không gợi đúng sai.
const COLS = ['#aed7ce', '#f3d599', '#dab9ce'];

/** Trụ sở chuỗi giặt là Mây Trắng: phòng họp mở sang phòng dữ liệu. */
export function buildConsulting(mat: THREE.Material): Site {
  const g = new THREE.Group();
  const b = new Batch();
  b.box(16.4, 0.3, 11.4, 0, -0.3, 0, '#aebfd6');
  for (let i = 0; i < 8; i++) b.box(0.94, 0.02, 11, -7.5 + i, 0, 0, i % 2 ? '#c99f6e' : '#c0945f');
  b.box(7.9, 0.02, 11, 4.05, 0, 0, '#dbe5ef');
  b.box(16.4, 3.6, 0.2, 0, 0, -5.6, WALL).box(16.4, 0.3, 0.24, 0, 3.6, -5.6, TRIM);
  b.box(0.2, 1, 11.2, -8.1, 0, 0, WALL).box(0.24, 0.12, 11.2, -8.1, 1, 0, TRIM).box(0.2, 0.8, 11.2, 8.1, 0, 0, WALL).box(0.24, 0.12, 11.2, 8.1, 0.8, 0, TRIM);
  // Khung vách kính
  for (const z of [-5.4, -3, -0.6]) b.box(0.12, 2.6, 0.12, 0.2, 0, z, TRIM);
  b.box(0.12, 0.12, 4.9, 0.2, 2.6, -3, TRIM);

  // Bàn họp
  b.box(3.8, 0.1, 1.7, -4.2, 0.85, 0.4, '#f7f8fb').box(2.6, 0.85, 0.5, -4.2, 0, 0.4, '#7f90ad');
  const file = new Batch().box(0.57, 0.04, 0.48, 0, 0, 0, '#ffb529')
    .box(0.42, 0.018, 0.38, 0, 0.04, 0, '#fff7de')
    .box(0.08, 0.02, 0.30, -0.12, 0.058, 0, '#4b7397')
    .box(0.16, 0.02, 0.04, 0.05, 0.058, 0.09, '#91b8c3')
    .box(0.16, 0.02, 0.04, 0.05, 0.058, -0.01, '#91b8c3').mesh(mat);
  file.position.set(-4.2, 0.954, -0.18);
  file.castShadow = false;
  g.add(file);
  for (const x of [-5.4, -3]) b.box(0.34, 0.02, 0.44, x, 0.95, 0.3, '#ffffff').cyl(0.07, 0.06, 0.14, x + 0.4, 0.95, 0.2, '#e8705f', 10);
  for (const [x, z] of [[-5.3, -0.95], [-4.2, -0.95], [-3.1, -0.95]]) b.box(0.55, 0.08, 0.5, x, 0.36, z, '#2d3f6e').box(0.55, 0.6, 0.08, x, 0.44, z - 0.27, '#2d3f6e').cyl(0.05, 0.2, 0.36, x, 0, z, '#5d6a80', 8);

  // Bàn tính
  b.box(2.2, 0.08, 1, -6, 0.8, 4, '#c99a62');
  for (const x of [-6.95, -5.05]) b.box(0.08, 0.8, 0.9, x, 0, 4, '#8d6336');
  b.box(0.5, 0.08, 0.66, -5.5, 0.88, 4, '#2b3a55').box(0.38, 0.03, 0.14, -5.5, 0.96, 3.8, '#a9dcb9');
  for (let i = 0; i < 9; i++) b.box(0.09, 0.04, 0.08, -5.63 + (i % 3) * 0.13, 0.95, 4 + Math.floor(i / 3) * 0.12, i === 8 ? '#e8705f' : '#ffffff');
  b.box(0.5, 0.02, 0.64, -6.5, 0.88, 4, '#ffffff');

  // Tủ nhật ký đơn
  for (let i = 0; i < 3; i++) {
    b.box(0.7, 1.9, 0.7, 4 + i * 0.72, 0, -5.05, '#7f90ad');
    for (let j = 0; j < 4; j++) b.box(0.6, 0.4, 0.04, 4 + i * 0.72, 0.08 + j * 0.45, -4.69, '#a5b4cb').box(0.2, 0.05, 0.05, 4 + i * 0.72, 0.27 + j * 0.45, -4.66, '#2d3f6e');
  }
  // Ba bệ dữ liệu giữa phòng
  for (const x of [2.2, 4.7, 7]) b.box(1.3, 0.75, 1, x, 0, -0.6, '#f7f8fb').box(1.4, 0.06, 1.1, x, 0.75, -0.6, '#40528f');
  b.box(0.75, 0.12, 0.55, 2.2, 0.81, -0.6, '#e8705f').box(0.7, 0.05, 0.5, 2.22, 0.93, -0.58, '#ffffff').box(0.3, 0.08, 0.3, 2.45, 0.98, -0.5, '#c99a62');
  for (let i = 0; i < 4; i++) b.box(0.34, 0.02 + i * 0.02, 0.46, 4.3 + i * 0.26, 0.81, -0.6 + (i % 2) * 0.08, i % 2 ? '#ffffff' : '#fff1c9', i * 0.2);
  // Mô hình công suất: máy giặt thu nhỏ
  for (let i = 0; i < 3; i++) b.box(0.32, 0.42, 0.34, 6.6 + i * 0.4, 0.81, -0.7, '#ffffff').roll(0.11, 0.02, 6.6 + i * 0.4, 1.0, -0.52, i < 2 ? '#3f7fc1' : '#c3ccd8', 'z');
  // Bàn ghi chép
  b.box(1.7, 0.08, 0.9, 4.7, 0.75, 3.2, '#c99a62').box(1.4, 0.75, 0.1, 4.7, 0, 3.2, '#8d6336');
  b.box(0.4, 0.05, 0.5, 4.4, 0.83, 3.2, '#2f8f5b', 0.2).box(0.4, 0.05, 0.5, 5, 0.83, 3.2, '#e8705f', -0.15).cyl(0.02, 0.02, 0.3, 4.7, 0.84, 3.1, '#22302f', 6);
  // Thảm, đèn thả và kệ sách cho phòng họp
  b.box(5.2, 0.03, 3.6, -4.2, 0.02, 0.2, '#e8705f').box(4.8, 0.035, 3.2, -4.2, 0.02, 0.2, '#f2a99a');
  b.box(0.45, 2, 2.4, -7.7, 0, -1.6, '#8d6336');
  for (let i = 0; i < 3; i++) {
    b.box(0.5, 0.05, 2.3, -7.65, 0.55 + i * 0.6, -1.6, '#c99a62');
    for (let j = 0; j < 9; j++) b.box(0.3, 0.32 + (j % 3) * 0.06, 0.14, -7.5, 0.6 + i * 0.6, -2.6 + j * 0.24, ['#ffc23c', '#f7f8fb', '#e8705f', '#5cc38a'][(i + j) % 4]);
  }
  // Góc máy giặt mẫu, nhắc đây là chuỗi giặt ủi
  for (let i = 0; i < 3; i++) {
    const x = 0.95 + i * 0.98;
    b.box(0.9, 1.05, 0.85, x, 0, 4.4, '#ffffff').box(0.9, 0.18, 0.02, x, 0.84, 4.84, '#40528f').roll(0.3, 0.04, x, 0.48, 4.84, '#9fb0cc', 'z').roll(0.23, 0.05, x, 0.48, 4.85, '#3f7fc1', 'z').ball(0.04, x + 0.3, 0.93, 4.86, '#ffc23c');
  }
  b.box(0.7, 0.35, 0.5, 1.9, 1.05, 4.4, '#f2a99a').box(0.6, 0.12, 0.45, 1.9, 1.4, 4.4, '#ffffff').box(0.55, 0.1, 0.42, 1.9, 1.52, 4.4, '#9fd0e8');
  // Máy pha cà phê
  b.box(0.9, 0.85, 0.6, -0.45, 0, -4.95, '#f7f8fb').box(0.5, 0.45, 0.4, -0.5, 0.85, -5, '#2b3a55').cyl(0.06, 0.05, 0.12, -0.15, 0.85, -4.8, '#e8705f', 8);

  // Cây xanh
  for (const [x, z] of [[-7.4, -4.8], [7.4, 4.8]]) b.cyl(0.3, 0.22, 0.5, x, 0, z, '#f7f8fb', 10).ball(0.45, x, 0.85, z, '#2f8f5b').ball(0.3, x + 0.2, 1.3, z, '#3aa56b');
  g.add(b.mesh(mat));

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.5, 4.7), new THREE.MeshBasicMaterial({ color: '#dff2ff', transparent: true, opacity: 0.22, depthWrite: false }));
  glass.position.set(0.2, 1.3, -3);
  g.add(glass);

  const name = sign(6, 1.15, (c, w, ht) => {
    c.fillStyle = '#f7f8fb'; c.fillRect(0, 0, w, ht);
    c.fillStyle = '#2c4aa0'; c.font = `800 ${ht * 0.66}px Phudu`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Mây Trắng', w / 2, ht * 0.55);
  });
  name.position.set(-3.6, 4.5, -5.5);
  g.add(name);

  const drawBoard = (cards: BoardCard[]) => (c: CanvasRenderingContext2D, w: number, ht: number) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, ht);
    ['Có bằng chứng', 'Giả thuyết', 'Không ủng hộ'].forEach((t, i) => {
      const x = (w / 3) * i;
      c.fillStyle = COLS[i]; c.fillRect(x + 6, 8, w / 3 - 12, ht * 0.17);
      c.fillStyle = '#1b2440'; c.font = `700 ${ht * 0.078}px Phudu`; c.textAlign = 'center'; c.fillText(t, x + w / 6, ht * 0.135);
      cards.filter((k) => k.column === i).forEach((_, n) => {
        const cx = x + 14 + (n % 2) * (w / 6 - 6), cy = ht * 0.25 + Math.floor(n / 2) * ht * 0.23;
        c.fillStyle = COLS[i]; c.fillRect(cx, cy, w / 6 - 20, ht * 0.19);
        c.fillStyle = 'rgba(27,36,64,.55)'; c.fillRect(cx + 7, cy + ht * 0.05, w / 6 - 40, 4); c.fillRect(cx + 7, cy + ht * 0.1, w / 6 - 52, 4);
      });
    });
  };
  const board = sign(3, 1.8, drawBoard([]));
  board.position.set(-5.9, 2.05, -5.46);
  g.add(board);

  /** Bản trình bày đầy dần theo lựa chọn của người chơi. */
  const drawSlide = (slide: WorldMood['slide']): Draw => (c, w, ht) => {
    c.fillStyle = '#1b2440'; c.fillRect(0, 0, w, ht);
    c.fillStyle = slide?.title ? '#ffc23c' : '#f7f8fb'; c.font = `700 ${ht * 0.14}px Phudu`; c.textAlign = 'left';
    c.fillText(slide?.title || 'Khuyến nghị', w * 0.08, ht * 0.23, w * 0.84);
    for (let i = 0; i < 3; i++) {
      const y = ht * (0.36 + i * 0.16), on = !!slide && i < slide.evidence;
      c.fillStyle = on ? '#5cc38a' : '#34426f';
      c.fillRect(w * 0.08, y, ht * 0.1, ht * 0.1);
      c.fillStyle = on ? '#f7f8fb' : '#34426f';
      c.fillRect(w * 0.18, y + ht * 0.02, w * (0.66 - i * 0.09), ht * 0.06);
    }
    c.fillStyle = slide?.ready ? '#ff9c8c' : '#34426f'; c.fillRect(w * 0.08, ht * 0.86, w * 0.84, ht * 0.06);
  };
  const screen = sign(2.9, 1.8, drawSlide(null));
  screen.position.set(-2, 2.05, -5.46);
  g.add(screen);

  const pnl = sign(2.2, 1.4, (c, w, ht) => {
    c.fillStyle = '#12292b'; c.fillRect(0, 0, w, ht);
    [0.35, 0.5, 0.62, 0.8].forEach((v, i) => { c.fillStyle = '#5cc38a'; c.fillRect(w * (0.1 + i * 0.21), ht * (0.9 - v * 0.8), w * 0.12, ht * v * 0.8); });
    c.strokeStyle = '#ff7a63'; c.lineWidth = 9; c.beginPath(); [0.25, 0.32, 0.5, 0.72].forEach((v, i) => c.lineTo(w * (0.16 + i * 0.21), ht * v)); c.stroke();
  });
  pnl.position.set(2.2, 1.95, -5.46);
  g.add(pnl);

  const prices = sign(1.5, 1.7, (c, w, ht) => {
    c.fillStyle = '#fff1c9'; c.fillRect(0, 0, w, ht); c.fillStyle = '#b5301f'; c.font = `700 ${ht * 0.13}px Phudu`; c.fillText('Bảng giá', w * 0.1, ht * 0.18);
    c.fillStyle = '#7a6a48'; for (let i = 0; i < 5; i++) { c.fillRect(w * 0.1, ht * (0.3 + i * 0.13), w * 0.45, 8); c.fillRect(w * 0.7, ht * (0.3 + i * 0.13), w * 0.2, 8); }
  });
  prices.position.set(7.1, 1.95, -5.46);
  g.add(prices);

  const nav = new Nav(-8, 8, -5.5, 7, BLOCKS);
  const crowd = new Crowd(g, nav, (p) => (p.z < 5.7 ? 0.02 : -0.25));
  const put = (p: THREE.Group, x: number, z: number, ry: number, seated = false) => { p.position.set(x, 0, z); p.rotation.y = ry; return crowd.add(p, seated); };
  const people = [
    put(person({ hair: '#241814', top: '#f7f8fb', legs: '#2c4aa0', long: true }, mat, true), -4.2, -0.85, 0, true),
    put(person({ hair: '#1b1412', top: '#2c4aa0', skin: '#cf9566' }, mat, true), -5.3, -0.85, 0.2, true),
    put(person({ hair: '#2c1e18', top: '#7f90ad' }, mat, true), -3.1, -0.85, -0.2, true),
    put(person({ hair: '#3a2019', top: '#e8705f', legs: '#33302f', long: true, hold: 'clip' }, mat), -1.5, 1, -0.6),
  ];

  // Nam sang bàn tính, Quân đứng cạnh màn hình khi tới lượt họ
  const namAtDesk = put(person({ hair: '#2c1e18', top: '#7f90ad' }, mat), -4.45, 3.9, -0.5);
  const quanUp = put(person({ hair: '#1b1412', top: '#2c4aa0', skin: '#cf9566' }, mat), -0.35, -4, -0.35);

  // Thu 70, chi 72: chồng khối cao đúng tỷ lệ
  const cb = new Batch();
  let y = 0;
  cb.box(0.34, 1.05, 0.34, 0, 0, 0, '#5cc38a');
  for (const [v, col] of [[30, '#3f7fc1'], [28, '#e8705f'], [4, '#ffc23c'], [10, '#8b5fa8']] as const) { cb.box(0.34, v * 0.015, 0.34, 0.46, y, 0, col); y += v * 0.015; }
  const bars = cb.mesh(mat);
  bars.position.set(-6.6, 0.9, 3.85);
  g.add(bars);
  const barsPop = new Pop(bars);

  // Một đơn: túi giặt trên khay và sáu thẻ chi phí bằng nhau
  const ob = new Batch();
  ob.box(0.95, 0.03, 0.6, 0, 0, 0, '#c9d6e6').box(0.5, 0.24, 0.36, -0.14, 0.03, 0, '#a8d7e9').box(0.46, 0.06, 0.32, -0.14, 0.27, 0, '#c6e6f2').box(0.05, 0.31, 0.37, -0.14, 0.03, 0, '#ffffff').box(0.14, 0.02, 0.18, 0.02, 0.33, 0.05, '#ffc23c');
  for (let i = 0; i < 6; i++) ob.box(0.12, 0.02, 0.09, 0.24 + (i % 2) * 0.14, 0.03, -0.18 + Math.floor(i / 2) * 0.15, '#ffffff');
  const bag = ob.mesh(mat);
  // Cả chuỗi hoặc cả thị trường: mười hai căn nhà nhỏ giống nhau
  const sb = new Batch();
  sb.box(1.05, 0.03, 0.8, 0, 0, 0, '#c9d6e6');
  for (let i = 0; i < 12; i++) { const x = -0.38 + (i % 4) * 0.25, z = -0.25 + Math.floor(i / 4) * 0.25; sb.box(0.16, 0.14, 0.14, x, 0.03, z, '#ddebef').box(0.19, 0.04, 0.17, x, 0.17, z, '#7299bd'); }
  const shops = sb.mesh(mat);
  for (const o of [bag, shops]) { o.position.set(-6.45, 0.9, 4.02); g.add(o); }
  const bagPop = new Pop(bag), shopsPop = new Pop(shops);

  // Đèn báo nguồn đã mở
  const lamps: Record<string, THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>> = {};
  for (const [id, x, z] of [['pnl', 2.2, -4.6], ['orders', 4.7, -4], ['competitor', 7.1, -4.6], ['delivery', 2.2, 0.35], ['survey', 4.7, 0.35], ['capacity', 7, 0.35], ['staff', 4.7, 4.1]] as const) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 28), new THREE.MeshBasicMaterial({ color: '#b4c3d8' }));
    ring.position.set(x, 0.03, z);
    lamps[id] = ring;
    g.add(ring);
  }

  const homeOf = (actor: Actor) => ({ actor, home: { x: actor.obj.position.x, z: actor.obj.position.z, ry: actor.obj.rotation.y } });
  const actors = { diep: [homeOf(people[0])], quan: [homeOf(people[1]), homeOf(quanUp)], nam: [homeOf(people[2]), homeOf(namAtDesk)], linh: [homeOf(people[3])] };
  const QUIET: Record<string, Act> = { diep: 'listen', quan: 'type', nam: 'write', linh: 'count' };
  for (const a of people) a.lines = ['Chào bạn!', 'Mình nghe đây.', 'Chào mừng đến Mây Trắng!'];

  // Nhân viên của Mây Trắng làm việc của họ quanh phòng dữ liệu và góc máy giặt.
  const helpers = ([
    [{ hair: '#2b1d17', top: '#5cc38a', hold: 'folder' }, 3.4, -4.1], [{ hair: '#50352a', top: '#ffc23c', legs: '#3a4a6b', long: true, hold: 'cup' }, -0.4, -4.2], [{ hair: '#1a1311', top: '#9fd0e8', apron: '#40528f', skin: '#c98a5c' }, 1.9, 5.2],
  ] as const).map(([l, x, z]) => { const a = put(person(l, mat), x, z, Math.PI); a.act = 'think'; a.lines = ['Chào bạn!', 'Mình đang tìm hồ sơ.', 'Uống cà phê không?']; return a; });
  const rounds: Stop[][] = [
    [{ x: 3.9, z: -4.2, ry: Math.PI, act: 'stock', secs: 6 }, { x: 5.9, z: 0.55, ry: 2.6, act: 'think', secs: 5 }, { x: 5.8, z: -4.2, ry: Math.PI, act: 'stock', secs: 5 }, { x: 3.4, z: 0.6, ry: 2.4, act: 'talk', secs: 5 }],
    [{ x: -0.45, z: -4.2, ry: Math.PI, act: 'sip', secs: 7 }, { x: 0.9, z: 1.2, ry: -0.6, act: 'phone', secs: 8 }, { x: 5.9, z: 2.3, ry: 0.4, act: 'sip', secs: 6 }],
    [{ x: 0.95, z: 5.25, ry: Math.PI, act: 'pack', secs: 6 }, { x: 2.9, z: 5.25, ry: Math.PI, act: 'pack', secs: 6 }, { x: 1.9, z: 3.5, ry: 0, act: 'stock', secs: 5 }],
  ];
  const working = helpers.map((a, i) => new Routine(a, rounds[i], false, crowd.actors));
  // Linh qua lại giữa bàn họp và bảng trắng khi chưa tới lượt nói.
  const linhHome = actors.linh[0].home;
  const linhRound = new Routine(people[3], [{ ...linhHome, act: 'count', secs: 7 }, { x: -5.9, z: -4.5, ry: Math.PI, act: 'write', secs: 6 }]);
  const linhFree = () => !!mood && !mood.speakers.includes('linh') && !mood.faces.linh && mood.prop !== 'pitch';
  let mood: WorldMood | null = null;

  // Buổi trình bày: Diệp và Nam ngồi quay lưng về máy quay, nhìn lên màn hình
  const AUDIENCE: Record<string, { x: number; z: number; ry: number }> = { diep: { x: -3.25, z: -2.35, ry: 2.8 }, nam: { x: -2.35, z: -2.15, ry: 3 } };
  const st = new Batch();
  for (const { x, z } of Object.values(AUDIENCE)) st.box(0.5, 0.07, 0.46, x, 0.36, z, '#e8705f').cyl(0.05, 0.2, 0.36, x, 0, z, '#5d6a80', 8);
  const stools = st.mesh(mat);
  g.add(stools);
  const stoolsPop = new Pop(stools);

  // Một người nói, những người khác hướng về họ. Không nhìn vào nguồn hay phương án.
  const seats = ['diep', 'quan', 'nam'];
  let topic = '', meeting = 0;
  function exchange(dt: number) {
    if (!mood || mood.prop === 'pitch' || mood.onStage) return;
    meeting += dt;
    const participants = mood.speakers.filter(id => seats.includes(id));
    if (!participants.length && mood.speakers.length) return;
    const voices = participants.length ? participants : ['diep', 'quan', 'nam'];
    const time = meeting % (voices.length * 3.1 + 4.8);
    const speaker = seats.indexOf(voices[Math.floor(time / 3.1)]);
    const u = time % 3.1;
    const speaking = speaker >= 0 && u < 2.65;
    const pos = speaker >= 0 ? people[speaker].obj.position.x : -4.2;
    const slide = ease((time-1.82)/1.12) - ease((time-4.76)/1.08);
    const dx = voices.includes('quan') ? -1.08 : voices.includes('nam') ? 1.08 : 0;
    file.position.x = -4.2 + dx*slide;
    file.rotation.y = dx * 0.15 * Math.sin(slide*Math.PI);
    for (let i=0; i<3; i++) {
      const actor = people[i], x = actor.obj.position.x;
      const giving = i === 0 && slide > 0 && time < 3;
      const focus = !speaking ? file.position.x : i !== speaker ? pos : i ? -4.2 : -5.3;
      const turn = Math.atan2(focus-x, 1.12);
      const gest = i === speaker && speaking ? Math.sin(Math.PI*u/2.65) : 0;
      const reach = giving ? Math.sin(slide * Math.PI) : 0;
      actor.cue = {
        headY: turn * 0.55, bodyY: turn * 0.34,
        headX: speaking ? -0.08 + gest*0.07*Math.sin(u*6) : 0.35,
        bodyX: 0.11 + reach * 0.19 - gest*0.14,
        armLX: -1.12 - reach*0.55, foreL: -0.62 - gest*0.44, armLZ: -0.54*reach,
        armRX: -1.08 - gest*0.74, foreR: -0.64 - gest*0.46, armRZ: 0.43*gest,
      };
    }
  }

  let boardKey = '', slideKey = 'null';
  return {
    group: g,
    people: crowd.actors,
    apply(m) {
      const first = !mood;
      const keyTurn = [m.onStage, m.prop, ...m.speakers].join('/');
      if (topic !== keyTurn) {
        topic = keyTurn; meeting = 0;
        file.position.x = -4.2; file.rotation.y = 0;
      }
      mood = m;
      for (const [id, l] of Object.entries(lamps)) l.material.color.set(m.openSources.includes(id) ? '#ffc23c' : '#b4c3d8');
      const key = JSON.stringify(m.board);
      if (key !== boardKey) { boardKey = key; board.redraw(drawBoard(m.board)); }
      const sk = JSON.stringify(m.slide);
      if (sk !== slideKey) { slideKey = sk; screen.redraw(drawSlide(m.slide)); }
      barsPop.set(m.costBars && m.prop !== 'chain');
      bagPop.set(m.prop === 'bag' && !m.costBars);
      shopsPop.set(m.prop === 'chain');
      for (const [id, list] of Object.entries(actors)) for (const { actor, home } of list) {
        if (id === 'linh' && !first && linhFree()) continue;
        actor.act = m.speakers.includes(id) ? 'talk' : m.speakers.length || m.prop === 'pitch' ? 'listen' : QUIET[id];
        actor.set(m.faces[id] ?? 'normal', (m.prop === 'pitch' && AUDIENCE[id]) || home);
      }
      stoolsPop.set(m.prop === 'pitch');
      namAtDesk.appear(m.onStage === 'nam');
      people[2].appear(m.onStage !== 'nam');
      quanUp.appear(m.onStage === 'quan');
      people[1].appear(m.onStage !== 'quan');
    },
    tick(t, dt) {
      for (const p of [barsPop, bagPop, shopsPop, stoolsPop]) p.tick(dt);
      for (const r of working) r.tick(dt);
      if (linhFree()) linhRound.tick(dt);
      exchange(dt);
      crowd.tick(t, dt);
    },
    rest() {
      for (const p of [barsPop, bagPop, shopsPop, stoolsPop]) p.tick(1);
      file.position.x = -4.2; file.rotation.y = 0; meeting = 0;
      crowd.rest();
    },
  };
}
