import type { Mission } from '../engine/types';
import consulting from './consulting-may-trang.json' with { type: 'json' };
import mt from './mt-hat-nang.json' with { type: 'json' };

export const MISSIONS: Mission[] = [
  { ...(mt as unknown as Omit<Mission, 'site'>), site: 'mt' },
  { ...(consulting as unknown as Omit<Mission, 'site'>), site: 'consulting' },
];
