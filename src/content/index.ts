import type { DrillBank } from '../engine/drill';
import type { Mission } from '../engine/types';
import { EXTRAS } from './extras';
import khachSan from './consulting-khach-san.json' with { type: 'json' };
import mayTrang from './consulting-may-trang.json' with { type: 'json' };
import drills from './luyen-nhanh.json' with { type: 'json' };
import donSai from './mt-don-sai.json' with { type: 'json' };
import hatNang from './mt-hat-nang.json' with { type: 'json' };

/** Ghép nội dung case với phần dành cho cảnh. */
function prepare(raw: unknown): Mission {
  const m = raw as Mission;
  const x = EXTRAS[m.id] ?? {};
  return {
    ...m,
    world: [...(m.world ?? []), ...(x.world ?? [])],
    steps: m.steps.map((s) => ({ ...s, onStage: s.onStage ?? x.onStage?.[s.id], prop: x.props?.[s.id] })),
  };
}

export const MISSIONS: Mission[] = [hatNang, donSai, mayTrang, khachSan].map(prepare);
export const DRILLS = drills as unknown as DrillBank;
