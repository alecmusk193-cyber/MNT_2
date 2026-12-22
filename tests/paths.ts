import type { Answers } from '../src/engine/types';

export const MT_BEST: Answers = {
  brief: { kind: 'talk', option: 'authority' },
  scan: { kind: 'inspect', opened: ['chiller', 'service', 'checkout', 'online', 'dock', 'kpi'] },
  calc_online: { kind: 'calc', value: 10 },
  rank: { kind: 'rank', order: ['chiller', 'mai', 'dock', 'queue', 'online', 'promo'] },
  plan: { kind: 'decide', option: 'self_chiller' },
  twist_log: { kind: 'talk' },
  mai_talk: { kind: 'decide', option: 'honest' },
  calc_promo: { kind: 'calc', value: 4.3 },
  kpi_conflict: { kind: 'decide', option: 'stop_alt' },
  recall: { kind: 'decide', option: 'contact_now' },
  handover: { kind: 'recommend', conclusion: 'balanced', evidence: ['log', 'sold', 'gap'], next: 'root' },
};

/** Sai nhưng có lý: lo hàng chờ trước, đo từng hộp để bán giảm giá, tính cả hộp tặng. */
export const MT_PLAUSIBLE: Answers = {
  ...MT_BEST,
  brief: { kind: 'talk', option: 'target' },
  scan: { kind: 'inspect', opened: ['checkout', 'kpi', 'dock'] },
  rank: { kind: 'rank', order: ['queue', 'promo', 'dock', 'mai', 'online', 'chiller'] },
  plan: { kind: 'decide', option: 'queue_first' },
  mai_talk: { kind: 'decide', option: 'voucher' },
  calc_promo: { kind: 'calc', value: 6.4 },
  kpi_conflict: { kind: 'decide', option: 'sell_cold' },
};

export const CONSULTING_BEST: Answers = {
  brief: { kind: 'talk', option: 'goal' },
  dataroom: { kind: 'inspect', opened: ['orders', 'delivery', 'pnl', 'competitor'] },
  facts: { kind: 'classify', put: { s1: 'fact', s2: 'contradicted', s3: 'fact', s4: 'hypothesis', s5: 'hypothesis', s6: 'hypothesis' } },
  calc_contribution: { kind: 'calc', value: -2 },
  calc_share: { kind: 'calc', value: 88 },
  twist_investor: { kind: 'decide', option: 'reframe' },
  recommendation: { kind: 'recommend', conclusion: 'flat_fee', evidence: ['e_contrib', 'e_shift', 'e_distance'], assumption: 'a_loss', next: 'pilot' },
  defend: { kind: 'decide', option: 'test_together' },
};

/** Sai nhưng có lý: tin rằng thêm đơn sẽ chia nhỏ chi phí, dùng giá niêm yết, dừng hẳn giao nhận. */
export const CONSULTING_PLAUSIBLE: Answers = {
  ...CONSULTING_BEST,
  dataroom: { kind: 'inspect', opened: ['pnl', 'survey', 'capacity', 'staff'] },
  calc_contribution: { kind: 'calc', value: 7 },
  twist_investor: { kind: 'decide', option: 'scale_myth' },
  recommendation: { kind: 'recommend', conclusion: 'stop', evidence: ['e_shift', 'e_survey', 'e_quote'], assumption: 'a_return', next: 'rollout' },
  defend: { kind: 'decide', option: 'survey_claim' },
};
