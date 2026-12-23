/** Các góc xoay của một tư thế, tính bằng radian. Góc x âm ở tay và chân là đưa ra trước. */
export interface Pose {
  bodyX: number; bodyY: number; bodyZ: number; headX: number; headY: number; headZ: number;
  armLX: number; armLZ: number; foreL: number; armRX: number; armRZ: number; foreR: number;
  legL: number; legR: number; lift: number;
}
export const JOINTS = ['bodyX', 'bodyY', 'bodyZ', 'headX', 'headY', 'headZ', 'armLX', 'armLZ', 'foreL', 'armRX', 'armRZ', 'foreR', 'legL', 'legR', 'lift'] as const;
export const zero = (): Pose => Object.fromEntries(JOINTS.map((j) => [j, 0])) as unknown as Pose;

export type Act = 'nod' | 'idle' | 'talk' | 'listen' | 'type' | 'write' | 'scan' | 'stock' | 'count' | 'phone' | 'think' | 'pack' | 'wave' | 'cheer' | 'worry' | 'cross' | 'point' | 'stretch' | 'sip' | 'hold';

const { sin, abs, max, PI } = Math;
/** Lắc nhẹ không đều, để hai người cạnh nhau không cử động cùng nhịp. */
const drift = (t: number, s: number) => sin(t * 0.7 + s * 2.1) * 0.6 + sin(t * 0.31 + s * 4.7) * 0.4;
/** 0 phần lớn thời gian, lên 1 rồi về 0 ở cuối mỗi chu kỳ. */
const now = (t: number, s: number, every: number, last: number) => { const k = (t + s * 3.7) % every; return k > every - last ? sin(((k - every + last) / last) * PI) : 0; };

/** Tư thế của một việc tại thời điểm t; s là số riêng của từng người. */
export const ACTS: Record<Act, (t: number, s: number) => Partial<Pose>> = {
  nod: (t) => ({ headX: 0.08 + 0.17 * sin(t * 7), headZ: -0.07, armRX: -0.68, foreR: -0.7, armLX: -0.6, foreL: -0.76 }),
  idle: (t, s) => ({ bodyZ: drift(t * 1.3, s) * 0.035, bodyX: sin(t * 1.9 + s) * 0.015, headY: drift(t, s) * 0.55, headX: drift(t * 0.8, s + 2) * 0.08, armLX: sin(t * 0.9 + s) * 0.06, armRX: -now(t, s, 12, 2.4) * 0.22, foreR: -now(t, s, 12, 2.4) * 0.35, foreL: -0.12 }),
  talk: (t, s) => { const l = max(0, sin(t * 0.8 + s)), r = max(0.15, -sin(t * 0.8 + s)); return { headX: sin(t * 4.6 + s) * 0.07, headY: drift(t, s) * 0.2, bodyY: sin(t * 0.8 + s) * 0.1, armRX: -(0.45 + sin(t * 3.1) * 0.2) * r, armRZ: 0.25 * r, foreR: -(1.2 + sin(t * 4.3 + s) * 0.35) * r, armLX: -(0.45 + sin(t * 2.7) * 0.2) * l, armLZ: -0.25 * l, foreL: -(1.2 + sin(t * 3.9) * 0.35) * l }; },
  listen: (t, s) => ({ headX: now(t, s, 3.4, 0.9) * sin(t * 9) * 0.16 + 0.04, headZ: drift(t, s) * 0.1, bodyZ: drift(t, s) * 0.03, armLX: -0.35, foreL: -1.25, armRX: -0.35, foreR: -1.25 }),
  type: (t, s) => ({ bodyX: 0.08, headX: 0.12 - now(t, s, 8, 2) * 0.25, headY: now(t, s, 11, 2.2) * 0.6, armLX: -0.72 + sin(t * 9 + s) * 0.05, foreL: -0.75 + sin(t * 13 + s) * 0.1, armRX: -0.72 + sin(t * 8 + s * 2) * 0.05, foreR: -0.75 + sin(t * 12 + s * 3) * 0.1 }),
  write: (t, s) => ({ bodyX: 0.13, headX: 0.26 - now(t, s, 7, 2) * 0.35, armLX: -0.6, foreL: -0.8, armRX: -0.75 + sin(t * 6 + s) * 0.05, armRZ: -0.12 + sin(t * 2.2 + s) * 0.12, foreR: -0.75 + sin(t * 8 + s) * 0.07 }),
  scan: (t, s) => ({ bodyY: sin(t * 1.7 + s) * 0.3, headX: 0.18, headY: sin(t * 1.7 + s) * 0.3, armRX: -0.95, armRZ: sin(t * 1.7 + s) * 0.35, foreR: -0.55, armLX: -0.85, armLZ: -sin(t * 1.7 + s) * 0.2, foreL: -0.65 }),
  stock: (t, s) => { const k = (sin(t * 1.5 + s) + 1) / 2; return { bodyX: 0.22 * (1 - k), headX: 0.2 - k * 0.4, armLX: -0.7 - k * 1.5, foreL: -0.5 + k * 0.3, armRX: -0.7 - k * 1.5, foreR: -0.5 + k * 0.3 }; },
  count: (t, s) => { const up = now(t, s, 5, 2.2); return { headX: 0.3 - up * 0.45, headY: up * 0.4, armLX: -0.5, armLZ: 0.2, foreL: -1.15, armRX: -0.6 - up * 0.7 + sin(t * 7) * 0.04 * (1 - up), armRZ: -0.2, foreR: -1.1 + up * 0.6 }; },
  phone: (t, s) => ({ headZ: 0.12, headX: sin(t * 3.4 + s) * 0.06, headY: drift(t, s) * 0.3, bodyZ: drift(t, s) * 0.04, armRX: -0.95, armRZ: 0.3, foreR: -2.15, armLX: -(0.3 + sin(t * 2.6) * 0.2), foreL: -(0.9 + sin(t * 3.3) * 0.3) }),
  think: (t, s) => ({ headX: 0.06, headZ: 0.1 + drift(t, s) * 0.05, headY: drift(t * 0.8, s) * 0.35, armRX: -0.85, armRZ: -0.15, foreR: -1.95, armLX: -0.45, armLZ: 0.3, foreL: -1.35 }),
  pack: (t, s) => ({ bodyX: 0.18, headX: 0.25, armLX: -0.85 + sin(t * 3.2 + s) * 0.18, armLZ: 0.1 + sin(t * 3.2) * 0.12, foreL: -0.55, armRX: -0.85 - sin(t * 3.2 + s) * 0.18, armRZ: -0.1 - sin(t * 3.2) * 0.12, foreR: -0.55 }),
  wave: (t) => ({ headZ: -0.1, headX: -0.08, bodyZ: 0.05, armRX: 0, armRZ: 2.45 + sin(t * 10) * 0.28, foreR: 0, armLZ: -0.1 }),
  cheer: (t) => ({ headX: -0.2, armLZ: -2.55 + sin(t * 11) * 0.15, armRZ: 2.55 - sin(t * 11) * 0.15, lift: abs(sin(t * 6.5)) * 0.13 }),
  worry: (t, s) => ({ bodyX: 0.1, headX: 0.16, headY: sin(t * 2.4 + s) * 0.22, armRX: -2.2, armRZ: 0.15, foreR: -1.35, armLX: -0.3, foreL: -0.9 }),
  cross: (t, s) => ({ bodyX: -0.05, headY: drift(t * 1.4, s) * 0.3, headX: 0.06, armLX: -0.75, armLZ: 0.42, foreL: -1.45, armRX: -0.85, armRZ: -0.42, foreR: -1.45, legR: -max(0, sin(t * 7)) * 0.09 }),
  point: (t, s) => ({ armRX: -1.75 + sin(t * 2 + s) * 0.15, armRZ: 0.25, foreR: -0.1, headY: sin(t * 1.1 + s) * 0.35, headX: -0.1, armLX: -0.2, foreL: -0.8 }),
  stretch: () => ({ headX: -0.25, bodyX: -0.1, armLZ: -2.7, armRZ: 2.7 }),
  sip: (t, s) => { const k = max(0, sin(t * 0.9 + s)); return { armRX: -0.45 - k * 0.75, foreR: -1.2 - k * 0.7, headX: -k * 0.18, headY: drift(t, s) * 0.4, armLX: 0.05, foreL: -0.15 }; },
  hold: (t, s) => ({ bodyX: -0.06, armLX: -0.75, foreL: -0.8, armRX: -0.75, foreR: -0.8, headY: drift(t, s) * 0.3 }),
};

/** Dáng đi theo quãng đường đã đi, để bàn chân không trượt trên sàn. */
export function stride(walked: number, carrying: boolean): Partial<Pose> {
  const a = walked * 4.6, swing = sin(a);
  return { legL: swing * 0.62, legR: -swing * 0.62, lift: abs(Math.cos(a)) * 0.035, bodyX: 0.05, bodyY: swing * 0.07, headY: -swing * 0.07, ...(carrying ? { armLX: -0.75, foreL: -0.8, armRX: -0.75, foreR: -0.8 } : { armLX: -swing * 0.55, armRX: swing * 0.55, foreL: -0.35, foreR: -0.35 }) };
}
