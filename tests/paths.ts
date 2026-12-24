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

export const MT2_BEST: Answers = {
  brief: { kind: 'talk', option: 'since' },
  scan: { kind: 'inspect', opened: ['online', 'chiller', 'kpi', 'dock'] },
  calc_shift: { kind: 'calc', value: 1.6 },
  dispute: { kind: 'decide', option: 'joint' },
  twist_cause: { kind: 'talk' },
  rank: { kind: 'rank', order: ['check', 'mai', 'split', 'ideas', 'numbers', 'warn'] },
  assign: { kind: 'decide', option: 'pair' },
  calc_fix: { kind: 'calc', value: 2.75 },
  answer_hanh: { kind: 'decide', option: 'system' },
  vy_talk: { kind: 'decide', option: 'coach' },
  handover: { kind: 'recommend', conclusion: 'cause', evidence: ['types', 'timing', 'shifts'], next: 'measure' },
};

/** Sai nhưng có lý: quản lý đòi một cái tên thì đưa một cái tên. */
export const MT2_PLAUSIBLE: Answers = {
  ...MT2_BEST,
  brief: { kind: 'talk', option: 'suspect' },
  calc_shift: { kind: 'calc', value: -4 },
  dispute: { kind: 'decide', option: 'firm' },
  assign: { kind: 'decide', option: 'swap' },
  answer_hanh: { kind: 'decide', option: 'name_vy' },
  vy_talk: { kind: 'decide', option: 'record' },
  handover: { kind: 'recommend', conclusion: 'vy_fault', evidence: ['types', 'timing', 'shifts'], next: 'remind' },
};

export const CONSULTING2_BEST: Answers = {
  brief: { kind: 'talk', option: 'when' },
  dataroom: { kind: 'inspect', opened: ['orders', 'pnl', 'capacity', 'survey'] },
  calc_market: { kind: 'calc', value: 5040 },
  calc_breakeven: { kind: 'calc', value: 400 },
  facts: { kind: 'classify', put: { s1: 'fact', s2: 'contradicted', s3: 'fact', s4: 'contradicted', s5: 'hypothesis', s6: 'hypothesis' } },
  twist_deal: { kind: 'decide', option: 'anchor' },
  recommendation: { kind: 'recommend', conclusion: 'pilot', evidence: ['e_breakeven', 'e_weekend', 'e_ontime'], assumption: 'a_switch', next: 'trial' },
  defend: { kind: 'decide', option: 'cap' },
};

/** Sai nhưng có lý: thị trường lớn, một khách đã cho ba phần tư, vậy ký ngay. */
export const CONSULTING2_PLAUSIBLE: Answers = {
  ...CONSULTING2_BEST,
  calc_market: { kind: 'calc', value: 7200 },
  twist_deal: { kind: 'decide', option: 'sign' },
  recommendation: { kind: 'recommend', conclusion: 'anchor_deal', evidence: ['e_big', 'e_deal', 'e_consider'], assumption: 'a_switch', next: 'prepare' },
  defend: { kind: 'decide', option: 'average' },
};

export const MT3_BEST: Answers = {
  brief: { kind: 'talk', option: 'goal' },
  scan: { kind: 'inspect', opened: ['kpi', 'dock', 'chiller', 'checkout'] },
  calc_promo: { kind: 'calc', value: -300 },
  vy_talk: { kind: 'decide', option: 'fix' },
  calc_even: { kind: 'calc', value: 329 },
  deal: { kind: 'decide', option: 'gap' },
  plan: { kind: 'decide', option: 'split' },
  region: { kind: 'decide', option: 'stop' },
  handover: { kind: 'recommend', conclusion: 'less', evidence: ['week', 'dip', 'even'], next: 'stopline' },
};

/** Sai nhưng có lý: chỉ đếm chai bán được, quên phần mất ở tuần sau, giữ hoà khí. */
export const MT3_PLAUSIBLE: Answers = {
  brief: { kind: 'talk', option: 'after' },
  scan: { kind: 'inspect', opened: ['kpi', 'dock', 'chiller', 'online'] },
  calc_promo: { kind: 'calc', value: 1500 },
  vy_talk: { kind: 'decide', option: 'soft' },
  calc_even: { kind: 'calc', value: 200 },
  deal: { kind: 'decide', option: 'decline' },
  plan: { kind: 'decide', option: 'self' },
  region: { kind: 'decide', option: 'seven' },
  handover: { kind: 'recommend', conclusion: 'unclear', evidence: ['week', 'dip', 'praise'], next: 'gift' },
};

export const CONSULTING3_BEST: Answers = {
  brief: { kind: 'talk', option: 'goal' },
  structure: { kind: 'decide', option: 'change' },
  dataroom: { kind: 'inspect', opened: ['orders', 'pnl', 'delivery', 'capacity'] },
  calc_close: { kind: 'calc', value: -15 },
  interview: { kind: 'decide', option: 'safe' },
  twist_road: { kind: 'talk' },
  calc_keep: { kind: 'calc', value: 104.2 },
  rumour: { kind: 'decide', option: 'honest' },
  recommendation: { kind: 'recommend', conclusion: 'hold', evidence: ['e_shared', 'e_own', 'e_road'], assumption: 'a_back', next: 'review' },
  defend: { kind: 'decide', option: 'shift' },
};

/** Sai nhưng có lý: tin báo cáo lãi lỗ từng cửa hàng, quên rằng phần chi phí chung không mất đi. */
export const CONSULTING3_PLAUSIBLE: Answers = {
  brief: { kind: 'talk', option: 'shared' },
  structure: { kind: 'decide', option: 'buckets' },
  dataroom: { kind: 'inspect', opened: ['pnl', 'orders', 'survey', 'staff'] },
  calc_close: { kind: 'calc', value: 52 },
  interview: { kind: 'decide', option: 'why' },
  twist_road: { kind: 'talk' },
  calc_keep: { kind: 'calc', value: 83.3 },
  rumour: { kind: 'decide', option: 'silent' },
  recommendation: { kind: 'recommend', conclusion: 'close_one', evidence: ['e_paper', 'e_line', 'e_rating'], assumption: 'a_back', next: 'report' },
  defend: { kind: 'decide', option: 'contribution' },
};
