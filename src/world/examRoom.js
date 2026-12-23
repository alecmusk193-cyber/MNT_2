import { Group, MeshLambertMaterial, Vector3 } from 'three';
import { Batch, sign as makeSign } from './build';
import { Nav } from './nav';
import { Crowd, person as makePerson, Routine } from './people';
import { CALM } from './view';

// Nội thất riêng của tháp đồng hồ. Dùng lại khối, người, chữ, đèn và renderer của phố.
export function buildExamRoom(material) {
  const room = new Group(),
    batch = new Batch(),
    B = (...args) => batch.box(...args),
    C = (...args) => batch.cyl(...args);
  const teal = '#14585a',
    dark = '#163738',
    cream = '#fff6df',
    wood = '#ca8957',
    gold = '#ffb634',
    blue = '#3868aa',
    white = '#fffdf2';
  // Lối đi vòng qua bàn coi thi, bốn dãy máy, ghế và tủ sách.
  const blocks = [
    [0, -2.37, 3.95, 0.97],
    [0, -4.45, 17, 0.4],
  ];
  for (const d of [-1, 1]) {
    blocks.push([d * 8.36, 0, 0.4, 9.6], [d * 5.9, -3.74, 2.56, 0.8], [d * 7.75, -3.46, 0.9, 0.9], [d * 7.77, 3.78, 0.7, 0.7]);
    for (const z of [-1.18, 1.76]) blocks.push([d * 4.21, z, 5.45, 1.18], [d * 4.21, z + 1, 4.4, 0.8]);
  }
  const crowd = new Crowd(room, new Nav(-8, 8, -4, 4.4, blocks), () => 0.02);
  const paint = (w, h, x, y, z, draw) => {
    const plane = makeSign(w, h, draw, 160);
    plane.position.set(x, y, z);
    room.add(plane);
    return plane;
  };
  function sign(w, h, x, y, z, label, bg, fg) {
    return paint(w, h, x, y, z, (ctx, W, H) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = fg;
      ctx.font = '800 ' + Math.round(H * 0.69) + 'px Phudu';
      ctx.fillText(label, W / 2, H * 0.52, W * 0.93);
    });
  }
  function actor(x, z, rot, top, hair, long = false, sit = false, skin = '#efb382', hold = undefined) {
    const person = makePerson({ top, hair, long, skin, hold }, material, sit);
    person.position.set(x, 0.02, z);
    person.rotation.y = rot;
    return crowd.add(person, sit);
  }
  function plant(x, z, s = 1) {
    C(0.31 * s, 0.23 * s, 0.48 * s, x, 0, z, '#c36141', 9);
    C(0.32 * s, 0.32 * s, 0.09 * s, x, 0.4 * s, z, '#f69462', 9);
    for (let i = -1; i <= 1; i++)
      batch.ball(
        0.25 * s,
        x + i * s * 0.2,
        (i === 0 ? 1.02 : 0.83) * s,
        z + i * 0.09,
        '#' + ['278458', '5ca74e', '248058'][i + 1],
        2.1,
      );
  }
  // Sàn và viền
  B(17, 0.45, 9.6, 0, -0.5, 0, dark);
  B(17, 0.1, 9.6, 0, -0.1, 0, cream);
  for (let i = -8; i <= 8; i++)
    for (let k = -4; k <= 4; k++) if ((i + k) % 2 === 0) B(0.997, 0.012, 0.997, i, 0, k, '#efdcb6');
  B(17, 4.55, 0.35, 0, 0, -4.45, teal);
  B(17.1, 0.16, 0.44, 0, 4.55, -4.45, gold);
  B(17, 0.22, 0.1, 0, 0, -4.24, dark);
  B(5.8, 1.28, 0.15, 0, 2.92, -4.2, dark);
  sign(5.66, 1.13, 0, 3.01 + 0.55, -4.11, 'PHÒNG THI', dark, '#fff3ce');
  // Đồng hồ giống mặt tiền
  batch.roll(0.59, 0.14, 0, 2.1, -4.1, dark, 'z').roll(0.51, 0.16, 0, 2.1, -4.04, white, 'z');
  B(0.055, 0.34, 0.04, 0, 2.1, -3.94, dark);
  B(0.29, 0.055, 0.04, 0.12, 2.07, -3.94, dark);
  for (let d of [-1, 1]) {
    const x = d * 5.6;
    B(4.25, 2.46, 0.1, x, 1.45, -4.2, cream);
    for (let i = -1; i <= 1; i++) {
      B(1.26, 2.2, 0.08, x + i * 1.36, 1.58, -4.1, '#9dd6e3');
      B(1.26, 0.55, 0.05, x + i * 1.36, 1.58, -4.04, '#66a682');
      for (let n = 0; n < 3; n++)
        B(0.22, 0.045, 0.04, x + i * 1.36 - 0.44 + n * 0.21, 3.54 - n * 0.15, -4.03, '#cfefed');
    }
    B(4.4, 0.1, 0.42, x, 1.4, -4, wood);
    B(4.23, 0.08, 0.07, x, 3.1, -4, cream);
    B(0.26, 1.35, 9.45, d * 8.36, 0, 0.03, teal);
    B(0.35, 0.1, 9.52, d * 8.36, 1.35, 0.03, gold);
    plant(d * 7.72, -3.46, 1.25);
    plant(d * 7.77, 3.78);
    B(2.56, 1.08, 0.75, d * 5.9, 0, -3.74, wood);
    for (let k = 0; k < 5; k++) {
      B(0.46, 0.9, 0.06, d * 5.9 - 1 + k * 0.5, 0.08, -3.35, '#f3c185');
      B(0.21, 0.06, 0.07, d * 5.9 - 1 + k * 0.5, 0.76, -3.31, dark);
    }
    for (let k = 0; k < 6; k++)
      B(
        0.15,
        0.35 + 0.09 * (k % 3),
        0.37,
        d * 5.9 - 0.5 + k * 0.16,
        1.08,
        -3.65,
        [gold, cream, teal, '#db5d42'][k % 4],
      );
    for (let i = 0; i < 3; i++) {
      B(0.34, 0.48, 0.035, d * (1.28 + i * 0.51), 1.94 + 0.18 * (i % 2), -4.237, [cream, gold, '#b1d8d2'][i]);
      B(0.05, 0.07, 0.045, d * (1.28 + i * 0.51), 2.37 + 0.18 * (i % 2), -4.216, '#ee7957');
    }
  }
  // Bàn coi thi
  B(3.8, 1, 0.86, 0, 0, -2.37, wood);
  B(3.95, 0.13, 0.97, 0, 1, -2.37, '#f9cb91');
  B(3.44, 0.72, 0.04, 0, 0.15, -1.925, teal);
  sign(2.32, 0.62, 0, 0.51, -1.89, 'MNT 2', teal, white);
  B(0.86, 0.56, 0.08, -0.98, 1.22, -2.38, dark);
  B(0.13, 0.17, 0.12, -0.98, 1.13, -2.37, dark);
  for (let i = 0; i < 4; i++)
    B(0.54, 0.045, 0.42, 1.25, 1.13 + i * 0.046, -2.4, i % 2 ? white : blue, 0.12 * i);
  C(0.11, 0.095, 0.24, 0.8, 1.13, -2.5, gold);
  const keeper = actor(-0.18, -3.1, 0.1, '#fff9ee', '#482922', true, false, '#efb382', 'clip');
  keeper.obj.scale.setScalar(1.13);
  keeper.lines = ['Chào em, chọn đề đi nào!', 'Cứ bình tĩnh đọc kỹ đề.', 'Cố lên nhé!'];
  // Hai dãy máy có màu phân biệt, màn hình quay về người làm bài
  const lamps = [];
  const students = [];
  for (const d of [-1, 1]) {
    const col = d < 0 ? gold : blue;
    B(6, 0.025, 6.12, d * 4.22, 0.015, 0.93, d < 0 ? '#eaa040' : '#4e7fb9');
    B(5.85, 0.02, 5.97, d * 4.22, 0.04, 0.93, d < 0 ? '#f6c872' : '#94bbdd');
    for (let row = 0; row < 2; row++) {
      const z = -1.18 + row * 2.94,
        mid = d * 4.21;
      B(5.45, 0.15, 1.18, mid, 0.85, z, '#f4ca93');
      B(5.42, 0.08, 1.18, mid, 0.79, z, wood);
      for (const x of [mid - 2.52, mid + 2.52, mid]) B(0.16, 0.75, 0.94, x, 0.06, z, dark);
      for (let i = 0; i < 3; i++) {
        let x = mid + (i - 1) * 1.78;
        B(0.5, 0.05, 0.29, x, 1, z - 0.18, dark);
        B(0.13, 0.22, 0.1, x, 1.04, z - 0.2, dark);
        B(1.12, 0.73, 0.09, x, 1.17, z - 0.2, dark);
        B(1.01, 0.62, 0.03, x, 1.22, z - 0.145, '#c6e5e7');
        B(0.99, 0.13, 0.035, x, 1.71, z - 0.125, col);
        for (let j = 0; j < 3; j++)
          B(0.15, 0.11 + j * 0.07, 0.02, x - 0.31 + j * 0.24, 1.28, z - 0.116, [teal, blue, '#de8052'][j]);
        B(0.68, 0.045, 0.23, x, 1, z + 0.28, '#41545a');
        B(0.14, 0.06, 0.21, x + 0.55, 1, z + 0.27, dark);
        const cz = z + 1;
        C(0.27, 0.31, 0.08, x, 0.07, cz, dark);
        C(0.07, 0.07, 0.4, x, 0.12, cz, dark);
        B(0.74, 0.14, 0.66, x, 0.46, cz, teal);
        B(0.74, 0.54, 0.12, x, 0.58, cz + 0.3, teal);
        if ((row === 0 && i !== (d < 0 ? 2 : 0)) || (row === 1 && i === (d < 0 ? 2 : 1))) {
          const a = actor(
            x,
            cz - 0.07,
            3.14,
            [white, '#ce5541', '#f8b742', '#487bbd'][(i + row + d + 1) % 4],
            i === 1 ? '#683d2a' : '#322522',
            i === 0,
            true,
          );
          a.obj.position.y = 0.18;
          a.lines = ['Mình đang làm bài.', 'Chào bạn nhé!', 'Hẹn gặp sau giờ thi!'];
          students.push({ a, side: d });
        }
      }
    }
    const lamp = new Batch().box(5.55, 0.04, 0.12, d * 4.21, 0.08, 3.89, white).mesh(material);
    room.add(lamp);
    lamps.push(lamp);
  }
  B(1.4, 0.016, 5.78, 0, 0.016, 1.7, '#32827c');
  for (let d of [-1, 1]) B(0.04, 0.018, 5.76, d * 0.62, 0.032, 1.7, '#ffe197');
  const guest = actor(0.13, 1.9, -2.85, '#da593e', '#302424', true, false, '#efb382', 'folder');
  guest.obj.scale.setScalar(1.12);
  guest.lines = ['Chào bạn!', 'Mình đang tìm chỗ ngồi.', 'Thi chung không?'];
  const late = actor(-0.35, 4.3, Math.PI, '#5cc38a', '#1d1512', false, false, '#c98a5c', 'cup');
  late.obj.scale.setScalar(1.12);
  late.lines = ['Chào bạn!', 'Uống miếng nước đã.'];
  room.add(batch.mesh(material));
  room.userData.lamps = lamps;

  // Giám thị đi một vòng giữa các dãy máy; thí sinh vào tìm chỗ rồi ra.
  const stop = (x, z, ry, act, secs, hide) => ({ x, z, ry, act, secs, hide });
  const rounds = [
    new Routine(keeper, [stop(-0.18, -3.1, 0.1, 'write', 7), stop(-3.2, 0.72, -0.4, 'count', 4), stop(-7.4, 0.72, 1.2, 'think', 3), stop(0, 0.7, 0, 'count', 3), stop(4.6, 0.72, 0.3, 'count', 4), stop(7.4, 0.8, -1.2, 'think', 3)]),

    new Routine(late, [stop(-0.35, 4.3, Math.PI, 'idle', 3, true), stop(-3.4, -3.3, Math.PI, 'sip', 6), stop(-5.2, 3.9, Math.PI, 'sip', 5)]),
  ];
  const habits = ['type', 'write', 'type', 'think', 'type', 'write', 'type'];
  students.forEach((s, i) => (s.a.act = habits[i % habits.length]));
  // Gặp giám thị trước khi tỏa về một trong hai dãy. Chọn lại liên tục chỉ giữ yêu cầu cuối.
  let next = 5, age = 0, route = 0, wing = -1, signal = 0, chosen = 0;
  keeper.act = 'write';
  guest.act = 'hold';
  const checkIn = (dt) => {
    if (guest.walking || guest.greetingNow) return;
    age += dt;
    if (route === 0 && age > 0.45) {
      route = 1; age = 0;
      guest.go({ x: 0.24, z: -1.49, ry: Math.PI }, 2.6);
    } else if (route === 1) {
      guest.cue = { bodyX: 0.13, headX: age < 1 ? 0.27 : 0, armLX: -1.43, foreL: -0.4, armRX: -0.65, foreR: -0.8 };
      if (age > 2.35) {
        route = 2; age = 0; wing = chosen || -wing;
        guest.go({ x: wing * 2.94, z: 0.73, ry: Math.PI });
      }
    } else if (route === 2 && age > 2.6) {
      route = 3; age = 0;
      guest.go({ x: 0.45, z: 4.32, ry: 0 }, 0, () => guest.appear(false));
    } else if (route === 3 && age > 4) {
      guest.appear(true); route = 0; age = 0;
    }
  };
  const guide = (side, amount) => ({
    headY: side * 0.65, bodyY: side * 0.28,
    armLX: side < 0 ? -1.68 * amount : -0.7, armLZ: side < 0 ? -1.28 * amount : 0,
    armRX: side > 0 ? -1.68 * amount : -0.7, armRZ: side > 0 ? 1.28 * amount : 0,
    foreL: -0.5, foreR: -0.48,
  });
  room.userData.crowd = crowd;
  room.userData.blocks = blocks;
  room.userData.tick = (t, dt) => {
    checkIn(dt);
    const atDesk = keeper.here.z < -2.9 && Math.abs(keeper.here.x) < 0.6;
    const greeting = route === 1 && !guest.walking;
    if (signal > 0) {
      signal = Math.max(0, signal-dt);
      const host = students.find(s => s.side === chosen && s.a.here.z > 2);
      if (host && signal < 1.36) host.a.cue = {
        headY: chosen*0.98, bodyY: chosen*0.5, armLX: -0.7, foreL: -0.6,
        armRZ: 2.48 + 0.22*Math.sin(signal*10), foreR: -0.4,
      };
    }
    if (atDesk && (signal > 0 || (greeting && age > 1.05))) keeper.cue = guide(chosen || -wing, 1);
    if (atDesk && (route === 0 || route === 1)) keeper.act = greeting ? 'write' : 'listen';
    else rounds[0].tick(dt);
    rounds[1].tick(dt);
    // Thỉnh thoảng một bạn đổi việc: vươn vai, suy nghĩ rồi gõ tiếp.
    if ((next -= dt) < 0) {
      next = 2.5 + Math.random() * 3;
      const s = (students.find((x) => x.a.act === 'stretch') ?? students[Math.floor(Math.random() * students.length)]).a;
      s.act = s.act === 'stretch' || s.act === 'think' ? 'type' : ['stretch', 'think', 'write'][Math.floor(Math.random() * 3)];
    }
    crowd.tick(t, dt);
  };
  room.userData.welcome = (side, calm) => {
    chosen = side;
    signal = side && !calm ? 1.86 : 0;
  };
  return room;
}
export function examScene(app, world) {
  const hall = app.root.dataset.screen === 'hall';
  if (world.kind !== '3d') return;
  if (!hall && !world.inExamRoom) return;
  if (!world.room && hall) {
    world.streetParts = world.scene.children.filter((x) => (x.isMesh && x.visible) || x.isGroup);
    world.room = buildExamRoom(
      world.sites.mt.group.children.find((x) => x.isMesh && x.material?.vertexColors)?.material ||
        new MeshLambertMaterial({ vertexColors: true }),
    );
    world.scene.add(world.room);
  }
  if (hall !== !!world.inExamRoom) {
    world.inExamRoom = hall;
    world.room.visible = hall;
    world.streetParts.forEach((x) => (x.visible = !hall));
    if (!hall) {
      world.show('hub');
      world.now = { ...world.goal, target: world.goal.target.clone() };
      world.setMood({ ...CALM, queue: 4, truck: true });
      world.resize();
      return;
    }
    world.show('hub');
    world.setPins([]);
    world.setMood({ ...CALM, queue: 4, truck: true });
    world.now = { target: new Vector3(0, 1.4, 0), dist: 20.5, yaw: 0, pitch: 0.64 };
    world.shadowFor = 0.14;
    world.resize();
  }
  if (hall) {
    const side = app.catalog.track === 'MT' ? -1 : app.catalog.track === 'Consulting' ? 1 : 0;
    world.room.userData.lamps.forEach((l, i) => (l.visible = side === 2 * i - 1));
    if (side !== world.room.userData.side || world.calm) world.room.userData.welcome(side, world.calm);
    world.room.userData.side = side;
    if (world.calm) world.room.userData.crowd.rest();
    world.goal = {
      target: new Vector3(0.38 * side, 1.38, 0),
      dist: side ? 16.1 : 16.8,
      yaw: -side * 0.08,
      pitch: 0.53,
    };
    world.drag = { yaw: 0, pitch: 0 };
    if (world.calm) world.now = { ...world.goal, target: world.goal.target.clone() };
    world.renderer.shadowMap.needsUpdate = true;
  }
}
// Chiếu tia xuống mặt bàn. Chỉ gọi sau khi world.listen xác định đây là chạm, không phải kéo.
export function pickRoomDesk(ray) {
  const { origin, direction } = ray;
  if (direction.y >= -0.0001) return;
  const distance = (0.98 - origin.y) / direction.y;
  const x = origin.x + direction.x * distance,
    z0 = origin.z + direction.z * distance;
  if (distance <= 0 || Math.abs(x) < 1.24 || Math.abs(x) > 7.25 || z0 < -2.35 || z0 > 3.85) return;
  return { onPick: () => document.querySelectorAll('.room-pin')[x < 0 ? 0 : 1]?.click() };
}
