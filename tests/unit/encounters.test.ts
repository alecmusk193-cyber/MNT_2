import * as THREE from 'three';
import { beforeAll, expect, it } from 'vitest';
import { buildExamRoom } from '../../src/world/examRoom.js';
import { buildStreet } from '../../src/world/street';
import { buildConsulting } from '../../src/world/siteConsulting';
import { buildMt } from '../../src/world/siteMt';
import { CALM } from '../../src/world/view';
import type { Crowd } from '../../src/world/people';

beforeAll(() => {
  const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) } });
});
const mat = () => new THREE.MeshLambertMaterial({vertexColors:true});
const run = (tick: (time:number, dt:number)=>void, n: number) => {
  for (let i=0;i<n;i++) tick(i/30,1/30);
};

it('chạm hai lần chỉ tăng độ cao của một lượt tung', () => {
  const st = buildStreet(mat());
  const pair = st.people.filter(a => a.onHello);
  expect(pair.length).toBe(2);
  const ball = st.group.children.find(o => o.position.z > 12 && o instanceof THREE.Mesh && o.position.y > 0)!;
  pair.forEach(p=>p.hail(0));
  run(st.tick,50);
  expect(ball.position.y).toBeGreaterThan(3);
  run(st.tick,36);
  expect(ball.position.x).toBeGreaterThan(4);
  run(st.tick,59);
  expect(ball.position.y).toBeLessThan(3);
});

it('người được điều đi không tiếp tục thu ngân, hàng vẫn trả về đúng số', () => {
  const mt = buildMt(mat());
  mt.apply({...CALM,queue:4});
  run(mt.tick,97);
  const buyer = mt.people[6];
  const p = buyer.here;
  mt.apply({...CALM,queue:4,speakers:['tu']});
  run(mt.tick,120);
  expect(buyer.here).toEqual(p);
  expect(mt.people[0].act).toBe('talk');
  mt.apply({...CALM,queue:4});
  run(mt.tick,87);
  expect(buyer.walking).toBe(true);
  mt.rest();
  expect(mt.people.slice(6,13).filter(a=>a.visible)).toHaveLength(4);
});

it('trao hồ sơ không đè buổi trình bày và ghế của Nam',()=>{
  const office=buildConsulting(mat());
  office.apply({...CALM,speakers:['diep','quan']});
  run(office.tick,108);
  const file=office.group.children.find(o=>o.position.y===0.954)!;
  expect(file.position.x).toBeLessThan(-5);
  office.apply({...CALM,prop:'pitch',onStage:'quan'});
  office.rest();
  expect(file.position.x).toBe(-4.2);
  expect(office.people[1].visible).toBe(false);
  expect(office.people[2].here.z).toBeLessThan(-2);
});

it('đổi dãy liên tiếp chỉ một người ngồi giơ tay, về tĩnh thì không còn ai giơ',()=>{
  const room=buildExamRoom(mat()).userData;
  const students=(room.crowd as Crowd).actors.filter(a=>a.seated);
  const raised=()=>students.filter(a=>a.obj.userData.rig.armR.rotation.z>2);
  room.welcome(-1,false);room.welcome(1,false);run(room.tick,30);
  expect(raised()).toHaveLength(1);
  expect(raised()[0].here.x).toBeGreaterThan(0);
  room.welcome(1,true);room.crowd.rest();
  expect(raised()).toHaveLength(0);
});

it('nhiều khách vào ca có chỗ đứng riêng ngay từ khung đầu',()=>{
  const shop = buildMt(mat());
  for (const queue of [2,4,7]) shop.apply({...CALM,queue});
  run(shop.tick,5);
  const line = shop.people.slice(6,13).map(p=>p.here);
  for (let i=0;i<line.length;i++) for (let j=0;j<i;j++)
    expect(Math.hypot(line[i].x-line[j].x,line[i].z-line[j].z)).toBeGreaterThan(0.62);
});
