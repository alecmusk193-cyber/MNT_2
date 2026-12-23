import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildExamRoom } from '../../src/world/examRoom.js';
import { Nav, type Block } from '../../src/world/nav';
import type { Actor, Crowd } from '../../src/world/people';
import { BLOCKS as CONSULTING, buildConsulting } from '../../src/world/siteConsulting';
import { BLOCKS as MT, buildMt } from '../../src/world/siteMt';
import { BLOCKS as STREET, buildStreet } from '../../src/world/street';
import { CALM } from '../../src/world/view';

// Biển hiệu cần canvas; ở đây chỉ kiểm tra người đi lại nên vẽ vào hư không.
beforeAll(() => {
  const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) } });
});
const mat = () => new THREE.MeshLambertMaterial({ vertexColors: true });

/** Chạy mười phút trong game, báo ai đi xuyên đồ đạc và ai không hề rời chỗ. */
function live(people: Actor[], blocks: Block[], tick: (t: number, dt: number) => void) {
  const through = new Set<string>(), far = new Map(people.map((a) => [a, 0])), from = new Map(people.map((a) => [a, a.here]));
  for (let i = 0; i < 9000; i++) {
    tick(i / 15, 1 / 15);
    for (const a of people) {
      const p = a.here;
      far.set(a, Math.max(far.get(a)!, Math.hypot(p.x - from.get(a)!.x, p.z - from.get(a)!.z)));
      if (!Number.isFinite(p.x + p.z)) through.add(`${a.seed}: toạ độ hỏng`);
      if (a.walking && a.visible && blocks.some(([x, z, w, d]) => Math.abs(p.x - x) < w / 2 - 0.12 && Math.abs(p.z - z) < d / 2 - 0.12)) through.add(`${a.seed} tại ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
  }
  return { through: [...through], roaming: people.filter((a) => far.get(a)! > 1.5).length };
}

describe('tìm đường', () => {
  const nav = new Nav(-5, 5, -5, 5, [[0, 0, 6, 1]]);
  it('đi vòng qua vật cản', () => {
    const road = nav.path({ x: 0, z: -2 }, { x: 0, z: 2 })!;
    expect(road.at(-1)).toEqual({ x: 0, z: 2 });
    expect(Math.max(...road.map((p) => Math.abs(p.x)))).toBeGreaterThan(3);
  });
  it('bị vây kín thì báo không có đường', () => {
    const shut = new Nav(-5, 5, -5, 5, [[0, 0, 10.5, 1]]);
    expect(shut.path({ x: 0, z: -2 }, { x: 0, z: 2 })).toBeNull();
  });
});

describe('người trong cảnh', () => {
  it('siêu thị: đi lại không xuyên kệ, hàng chờ giữ đúng số người', () => {
    const s = buildMt(mat());
    s.apply({ ...CALM, queue: 4, truck: true });
    const r = live(s.people, MT, s.tick);
    expect(r.through).toEqual([]);
    expect(r.roaming).toBeGreaterThanOrEqual(10);
    for (const queue of [6, 2, 7, 0]) {
      s.apply({ ...CALM, queue });
      s.rest();
      expect(s.people.slice(6, 13).filter((a) => a.visible).length).toBe(queue);
    }
  });
  it('nhiệm vụ gọi ai thì người đó tới đúng chỗ và ở lại', () => {
    const s = buildMt(mat()), loc = s.people[1];
    s.apply({ ...CALM });
    for (let i = 0; i < 300; i++) s.tick(i / 15, 1 / 15);
    s.apply({ ...CALM, cast: { loc: 'chiller' } });
    for (let i = 0; i < 900; i++) { s.tick(i / 15, 1 / 15); if (i > 60) expect(Math.hypot(loc.here.x + 4.2, loc.here.z + 3.3)).toBeLessThan(0.1); }
  });
  it('văn phòng, phố và phòng thi: đi lại không xuyên đồ đạc', () => {
    const c = buildConsulting(mat());
    c.apply({ ...CALM });
    const office = live(c.people, CONSULTING, c.tick);
    expect(office.through).toEqual([]);
    expect(office.roaming).toBeGreaterThanOrEqual(4);
    const st = buildStreet(mat()), street = live(st.people.filter((a) => !a.seated), STREET, st.tick);
    expect(street.through).toEqual([]);
    expect(street.roaming).toBeGreaterThanOrEqual(6);
    const room = buildExamRoom(mat()), exam = live((room.userData.crowd as Crowd).actors.filter((a) => !a.seated), room.userData.blocks as Block[], room.userData.tick as (t: number, dt: number) => void);
    expect(exam.through).toEqual([]);
    expect(exam.roaming).toBe(3);
  });
});
