import { playCatch } from './encounters';
import * as THREE from 'three';
import { Batch } from './build';
import { Nav, type Block } from './nav';
import { Crowd, person, Routine, type Actor, type Stop } from './people';

export const BLOCKS: Block[] = [[-12, 0, 16.6, 11.5], [12, 0, 16.6, 11.5], [0, -1.6, 1.9, 0.6], [0, -7.4, 4.8, 3.2], [-3.2, 7.1, 0.3, 0.3], [3.2, 7.1, 0.3, 0.3], [-20, 7.1, 0.3, 0.3], [20, 7.1, 0.3, 0.3]];
const EDGE = 23;

/** Người đi đường, chó, xe máy và xe hơi ngoài phố. Chỉ hiện ở cảnh nhìn cả khu phố. */
export function buildStreet(mat: THREE.Material) {
  const group = new THREE.Group();
  const nav = new Nav(-EDGE, EDGE, -5.6, 7, BLOCKS);
  const crowd = new Crowd(group, nav, (p) => (p.z > 5.8 ? -0.25 : Math.abs(p.x) < 1.8 ? -0.29 : -0.35));
  const put = (look: Parameters<typeof person>[0], x: number, z: number, ry: number, lines: string[]) => { const p = person(look, mat); p.position.set(x, -0.25, z); p.rotation.y = ry; const a = crowd.add(p); a.lines = lines; return a; };

  // Ra khỏi phố hoặc vào phòng thi thì khuất, một lát sau có người trở ra.
  const away = (x: number, z: number): Stop => ({ x, z, ry: 0, act: 'idle', secs: 2.5, hide: true });
  const stops: Stop[] = [
    away(-EDGE, 6.4), away(EDGE, 6.6), away(-EDGE, 6.7), away(EDGE, 6.3), away(0, -5.5),
    { x: -11, z: 6.25, ry: Math.PI, act: 'think', secs: 4 }, { x: 10, z: 6.25, ry: Math.PI, act: 'point', secs: 4 }, { x: 2.6, z: 1.2, ry: 0.4, act: 'phone', secs: 7 },
    { x: -1.3, z: -3.6, ry: Math.PI, act: 'stretch', secs: 3 }, { x: 1.2, z: -3.4, ry: -2.7, act: 'think', secs: 4 }, { x: -2.6, z: 2.4, ry: 0, act: 'sip', secs: 5 },
  ];
  const walkers = [
    put({ hair: '#2b1d17', top: '#3f7fc1', hold: 'bag' }, -17, 6.5, 1.57, ['Chào bạn!', 'Đi chợ chút nè.', 'Trời đẹp ghê!']),
    put({ hair: '#50352a', top: '#f4f1e8', legs: '#7a3f56', long: true, hold: 'phone' }, 8, 6.6, -1.57, ['Chào bạn!', 'Mình sắp thi nè.', 'Cố lên nhé!']),
    put({ hair: '#1a1311', top: '#e8705f', skin: '#c98a5c' }, 1, -3.4, 0, ['Chào bạn!', 'Mới thi xong, nhẹ cả người!']),
    put({ hair: '#39251c', top: '#5cc38a', long: true, hold: 'folder' }, 18, 6.3, -1.57, ['Chào bạn!', 'Trễ họp rồi!']),
    put({ hair: '#77706b', top: '#f3d599', legs: '#5b6f6e', cap: '#8d6336' }, -7, 6.4, 1.57, ['Chào cháu!', 'Đi bộ cho khoẻ.']),
  ];
  const rounds = walkers.map((a) => new Routine(a, stops, true, crowd.actors));

  // Bạn bè trò chuyện ở quảng trường. Hai người chơi bóng bên kia đường.
  const pals = [put({ hair: '#2a1c17', top: '#ffc23c', long: true }, -0.5, 4.3, 1.4, ['Chào bạn!', 'Tám xíu thôi.']), put({ hair: '#1d1512', top: '#40528f' }, 0.45, 4.35, -1.4, ['Chào bạn!', 'Nay vui ghê!'])];
  const adult = put({ hair: '#342219', top: '#2478b7', cap: '#fff1d5' }, 1.42, 13.52, Math.PI/2, []);
  const kid = put({ hair: '#2b1d17', top: '#f04429', legs: '#314e8c', cap: '#ffc23c' }, 5.02, 13.52, -Math.PI/2, []);
  kid.obj.scale.setScalar(0.79);
  for (const a of [adult, kid]) a.obj.position.y = -0.35;
  const game = playCatch(group, mat, adult, kid);
  // Chú chó theo sau bác đi bộ
  const db = new Batch().box(0.22, 0.22, 0.46, 0, 0.2, 0, '#c98a4b').box(0.2, 0.2, 0.2, 0, 0.38, 0.28, '#c98a4b').box(0.1, 0.09, 0.1, 0, 0.38, 0.42, '#f4e3c0').box(0.05, 0.09, 0.04, -0.08, 0.57, 0.26, '#7a4d24').box(0.05, 0.09, 0.04, 0.08, 0.57, 0.26, '#7a4d24').box(0.05, 0.2, 0.05, 0, 0.36, -0.24, '#c98a4b');
  for (const x of [-0.07, 0.07]) for (const z of [-0.16, 0.16]) db.box(0.06, 0.2, 0.06, x, 0, z, '#7a4d24');
  const dog = db.mesh(mat), master = walkers[4];
  dog.castShadow = false;
  dog.position.set(-7.8, -0.25, 6.4);
  group.add(dog);

  // Xe chạy hai chiều
  const shade = new THREE.MeshBasicMaterial({ color: '#12292b', transparent: true, opacity: 0.22, depthWrite: false });
  const vehicle = (body: THREE.Mesh, w: number, len: number, way: 1 | -1, speed: number, x: number, rider?: Actor) => {
    const g = new THREE.Group(), under = new THREE.Mesh(new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2), shade);
    body.castShadow = false;
    under.position.y = 0.03;
    g.add(body, under);
    if (rider) g.add(rider.obj);
    g.position.set(x, -0.3, way > 0 ? 10.5 : 8.4);
    g.rotation.y = (way * Math.PI) / 2;
    group.add(g);
    return { g, way, speed, rider, wait: 0 };
  };
  const bike = (color: string) => new Batch().box(0.26, 0.32, 0.95, 0, 0.26, 0, color).box(0.24, 0.12, 0.55, 0, 0.56, -0.12, '#22302f').box(0.22, 0.5, 0.1, 0, 0.42, 0.5, color).box(0.52, 0.05, 0.05, 0, 0.92, 0.46, '#22302f').roll(0.24, 0.12, 0, 0.24, 0.62, '#22302f', 'x').roll(0.24, 0.12, 0, 0.24, -0.52, '#22302f', 'x').box(0.42, 0.36, 0.4, 0, 0.66, -0.56, '#f7f8f4').mesh(mat);
  const rider = (top: string, cap: string) => { const p = person({ hair: '#1d1512', top, cap }, mat, true); p.position.set(0, 0.26, -0.05); const a = crowd.add(p, true); a.act = a.greeting = 'hold'; a.lines = ['Chào nha!', 'Giao hàng đây!']; return a; };
  const car = new Batch().box(1.35, 0.5, 2.9, 0, 0.25, 0, '#f7f3e6').box(1.2, 0.45, 1.5, 0, 0.75, -0.15, '#7fa7b8').box(1.24, 0.08, 1.4, 0, 1.18, -0.15, '#f7f3e6').box(1.1, 0.12, 0.06, 0, 0.45, 1.46, '#ffe9a8').box(1.1, 0.12, 0.06, 0, 0.45, -1.46, '#d8432e');
  for (const x of [-0.6, 0.6]) for (const z of [-0.9, 0.9]) car.roll(0.28, 0.2, x, 0.28, z, '#22302f', 'x');
  const traffic = [
    vehicle(bike('#d8432e'), 0.6, 1.5, 1, 4.6, -12, rider('#2f8f5b', '#ffc23c')),
    vehicle(bike('#3f7fc1'), 0.6, 1.5, -1, 4, 15, rider('#e98a3a', '#f7f8f4')),
    vehicle(car.mesh(mat), 1.5, 3.1, -1, 5.2, -20),
  ];

  return {
    group,
    people: crowd.actors,
    tick(t: number, dt: number) {
      for (const r of rounds) r.tick(dt);
      game.before(dt);
      const turn = Math.sin(t * 0.45) > 0;
      pals.forEach((a, i) => (a.act = turn === (i === 0) ? 'talk' : 'listen'));
      for (const v of traffic) {
        if (v.wait > 0) { v.wait -= dt; continue; }
        const p = v.g.position;
        p.x += v.way * v.speed * dt;
        if (p.x * v.way > EDGE) { p.x = -v.way * EDGE; v.wait = 1 + Math.random() * 5; }
        v.g.scale.setScalar(Math.max(0.001, Math.min(1, (EDGE - Math.abs(p.x)) / 1.6)));
      }
      const m = master.obj, back = { x: m.position.x - Math.sin(m.rotation.y) * 0.75 - 0.25, z: m.position.z - Math.cos(m.rotation.y) * 0.75 }, dx = back.x - dog.position.x, dz = back.z - dog.position.z, far = Math.hypot(dx, dz);
      dog.visible = master.visible;
      if (far > 4) dog.position.set(back.x, m.position.y, back.z);
      else if (far > 0.15) {
        const go = Math.min(far, dt * Math.min(3, 0.6 + far * 1.6));
        dog.position.x += (dx / far) * go;
        dog.position.z += (dz / far) * go;
        dog.rotation.y += Math.atan2(Math.sin(Math.atan2(dx, dz) - dog.rotation.y), Math.cos(Math.atan2(dx, dz) - dog.rotation.y)) * Math.min(1, dt * 8);
      }
      dog.position.y = m.position.y + (far > 0.3 ? Math.abs(Math.sin(t * 11)) * 0.06 : 0);
      dog.rotation.z = far > 0.3 ? 0 : Math.sin(t * 9) * 0.05;
      crowd.tick(t, dt);
      game.after();
    },
    rest() { crowd.rest(); game.reset(); },
  };
}
