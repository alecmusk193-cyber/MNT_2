import * as THREE from 'three';
import { Batch } from './build';
import type { Actor } from './people';
import type { Pose } from './poses';

export function ease(v: number) {
  const x = Math.min(1, Math.max(0, v));
  return x * x * (3 - 2 * x);
}

/** Sân cỏ. Hai tay đón bóng, chùng xuống rồi đẩy. Chỉ rời tay trong khoảng bay. */
export function playCatch(group: THREE.Group, mat: THREE.Material, big: Actor, small: Actor) {
  const ball = new Batch().ball(0.26, 0, 0, 0, '#ff5926', 1, 2)
    .cyl(0.264, 0.264, 0.13, 0, -0.065, 0, '#fff9de', 14)
    .cyl(0.27, 0.27, 0.055, 0, -0.027, 0, '#ffbc18', 14).mesh(mat);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.245, 12).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({ color: '#295340', transparent: true, opacity: 0.5, depthWrite: false }));
  shadow.position.y = -0.337;
  ball.castShadow = false;
  group.add(ball, shadow);
  const l = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const hands = (p: Actor, out: THREE.Vector3) => p.palm(out).lerp(p.palm(l, false), 0.5);
  const players = [big, small];
  let age = 0.5, from = 0, pass = 0, high = false, request = false;
  let flight = 1.03;
  for (const p of players) {
    p.nav = null; // Bãi cỏ nằm ngoài lưới vỉa hè, giữa hai cây.
    p.ground = () => -0.35;
    p.greeting = 'hold';
    p.onHello = () => { request = true; };
    p.lines = ['Tung cao nhé!', 'Xem cú này nè!'];
  }
  const brace = (push: number, gaze: number): Partial<Pose> => ({
    armLX: -0.56 - push * 1.12, armRX: -0.56 - push * 1.12,
    foreL: -0.94 + push * 0.42, foreR: -0.94 + push * 0.42,
    armLZ: 0.10, armRZ: -0.10, bodyX: 0.13 - push * 0.22, headX: -0.42 * gaze,
    lift: -0.04 + push * 0.072, legL: 0.16 * (1 - push), legR: -0.16 * (1 - push),
  });
  function reset() {
    age = 0.5; request = high = false;
    ball.visible = shadow.visible = true;
    const p = players[from];
    p.act = 'hold';
    p.rest();
    hands(p, ball.position);
    shadow.position.set(ball.position.x, -0.337, ball.position.z);
  }
  reset();
  return {
    reset,
    before(dt: number) {
      age += dt;
      if (age >= 1.4 + flight) {
        age -= 1.4 + flight;
        from = 1 - from;
        pass++;
        // Người vừa chuyền thay đổi chỗ đứng trước lượt đón tiếp theo.
        const x = from ? (pass % 4 === 1 ? -0.35 : 1.42) : (pass % 4 === 2 ? 6.85 : 5.02);
        players[1-from].go({ x, z: 13.52, ry: from ? Math.PI/2 : -Math.PI/2 }, 1.5);
      }
      if (age < 1.4) {
        if (request) { high = true; request = false; }
        else if (age < 0.25) high = false;
        flight = high ? 1.52 : 1.03;
      }
      const u = Math.max(0, (age - 1.4) / flight);
      const aim = Math.sin(u * Math.PI);
      players[from].cue = brace(0.76 * (1-ease(age/0.48)) + ease((age-0.91)/0.45)*(1-ease(u*2)), aim);
      players[1-from].cue = brace(0.18 + 0.58 * ease((u-0.32)/0.55), aim);
    },
    after() {
      const u = Math.max(0, (age - 1.4) / flight);
      const v = ball.position;
      if (u === 0) hands(players[from], a);
      hands(players[1-from], b);
      v.lerpVectors(a, b, u);
      v.y += 4.905 * flight * flight * u * (1-u);
      ball.rotation.z = (from ? 1 : -1) * u * 2 * Math.PI;
      shadow.position.set(v.x, -0.337, v.z);
      shadow.scale.setScalar(1 - 0.52 * Math.sin(Math.PI*u));
    },
  };
}
