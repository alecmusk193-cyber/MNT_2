import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/content';
import { gradeCalc, isComplete, linesOf, resolve, scoreMission, shuffled, usableCards } from '../../src/engine/engine';
import { moodAt } from '../../src/engine/mood';
import type { Answers, StepOf } from '../../src/engine/types';
import { parseNumber } from '../../src/engine/number';
import { placeOf } from '../../src/world/layout';
import { compareRoutes, strongRoute } from '../../src/engine/route';
import { CONSULTING2_BEST, CONSULTING2_PLAUSIBLE, CONSULTING3_BEST, CONSULTING3_PLAUSIBLE, CONSULTING_BEST, CONSULTING_PLAUSIBLE, MT2_BEST, MT2_PLAUSIBLE, MT3_BEST, MT3_PLAUSIBLE, MT_BEST, MT_PLAUSIBLE } from '../paths';

const [mt, mt2, mt3, consulting, consulting2, consulting3] = MISSIONS;
const PLAYED = [[mt, MT_BEST, MT_PLAUSIBLE], [mt2, MT2_BEST, MT2_PLAUSIBLE], [mt3, MT3_BEST, MT3_PLAUSIBLE], [consulting, CONSULTING_BEST, CONSULTING_PLAUSIBLE], [consulting2, CONSULTING2_BEST, CONSULTING2_PLAUSIBLE], [consulting3, CONSULTING3_BEST, CONSULTING3_PLAUSIBLE]] as const;
const total = (m: typeof mt, a: Answers) => scoreMission(m, a).total;

describe('nội dung', () => {
  for (const m of MISSIONS) {
    it(`${m.title}: đủ 100 điểm, mọi vị trí và tên bước tồn tại`, () => {
      expect(m.criteria.reduce((t, c) => t + c.max, 0)).toBe(100);
      for (const s of m.steps) {
        expect(s.title, s.id).toBeTruthy();
        if (s.kind === 'rank') s.items.forEach((i) => placeOf(m.site, i.place!));
        placeOf(m.site, s.place);
        if (s.kind === 'inspect') s.items.forEach((i) => placeOf(m.site, i.place));
        for (const l of [...(s.lines ?? []), ...(s.conditional ?? []).flatMap((c) => c.lines)]) expect(m.characters.some((c) => c.id === l.who)).toBe(true);
      }
    });
  }
});

describe('chấm điểm', () => {
  for (const [m, best, plausible] of PLAYED) {
    it(`${m.title}: đường tốt nhất đạt 100, đường sai có lý dưới 75`, () => {
      expect(total(m, best)).toBe(100);
      expect(total(m, plausible)).toBeLessThan(75);
    });
    it(`${m.title}: cách chơi mạnh dựng từ bất kỳ lượt nào đều đạt 100 và chỉ khác ở bước mất điểm`, () => {
      expect(compareRoutes(m, best).differences).toEqual([]);
      for (const a of [plausible, {}]) expect(total(m, strongRoute(m, a))).toBe(100);
      const { differences } = compareRoutes(m, plausible);
      expect(differences.length).toBeGreaterThan(0);
      for (const d of differences) { expect(d.theirPoints).toBeGreaterThan(d.minePoints); expect(d.theirs.length + d.mine.length, d.step.id).toBeGreaterThan(0); }
    });
  }

  it('đổ cho Vy thì tổng bị chặn ở 70, trừ khi nói lại với Hạnh lúc bàn giao', () => {
    const named: Answers = { ...MT2_BEST, answer_hanh: { kind: 'decide', option: 'name_vy' } };
    const last = MT2_BEST.handover as Extract<Answers[string], { kind: 'recommend' }>;
    expect(scoreMission(mt2, named)).toMatchObject({ total: 85, gate: null });
    expect(scoreMission(mt2, { ...named, handover: { ...last, conclusion: 'vy_fault' } })).toMatchObject({ rawTotal: 82, total: 70 });
  });

  it('cách chơi thứ hai của MT cũng đạt mức cao', () => {
    const other: Answers = { ...MT_BEST, plan: { kind: 'decide', option: 'delegate_chiller' }, kpi_conflict: { kind: 'decide', option: 'stop_escalate' }, rank: { kind: 'rank', order: ['mai', 'chiller', 'dock', 'queue', 'online', 'promo'] } };
    expect(total(mt, other)).toBeGreaterThanOrEqual(90);
  });

  it('nhiều khuyến nghị khác nhau cùng đạt mức cao ở Consulting', () => {
    const base = CONSULTING_BEST.recommendation as Extract<Answers[string], { kind: 'recommend' }>;
    for (const [conclusion, assumption] of [['distance_fee', 'a_loss'], ['batch', 'a_cost'], ['test_both', 'a_loss']]) {
      expect(total(consulting, { ...CONSULTING_BEST, recommendation: { ...base, conclusion, assumption } }), conclusion).toBeGreaterThanOrEqual(95);
    }
  });

  it('bán hàng không an toàn thì tổng bị chặn ở 50, kèm lý do', () => {
    const r = scoreMission(mt, { ...MT_BEST, kpi_conflict: { kind: 'decide', option: 'run_promo' } });
    expect(r.rawTotal).toBe(85);
    expect(r.total).toBe(50);
    expect(r.gate).toContain('50');
  });

  it('bốn chỗ phụ ở bước quan sát cộng tối đa 3 điểm', () => {
    const r = scoreMission(mt, { scan: { kind: 'inspect', opened: ['checkout', 'online', 'dock', 'kpi'] } });
    expect(r.steps[0].points).toBe(3);
    expect(r.steps[0].items.filter((i) => i.choice.startsWith('Chưa mở'))).toHaveLength(2);
  });

  it('chưa mở nguồn: để giả thuyết được 2, đoán đúng chỉ được 1', () => {
    const put = (s2: string) => ({ kind: 'classify' as const, put: { s1: 'fact', s2, s3: 'fact', s4: 'hypothesis', s5: 'contradicted', s6: 'hypothesis' } });
    const facts = (opened: string[], s2: string) => scoreMission(consulting, { dataroom: { kind: 'inspect', opened }, facts: put(s2) }).steps[1].items.find((i) => i.choice.startsWith('Giặt Vèo'))!.points;
    expect(facts(['pnl', 'orders', 'delivery', 'survey'], 'hypothesis')).toBe(2);
    expect(facts(['pnl', 'orders', 'delivery', 'survey'], 'contradicted')).toBe(1);
    expect(facts(['pnl', 'orders', 'competitor', 'survey'], 'hypothesis')).toBe(0);
    expect(facts(['pnl', 'orders', 'competitor', 'survey'], 'contradicted')).toBe(3);
  });

  it('giả định dễ đổ được chấm theo kết luận đã chọn', () => {
    const base = CONSULTING_BEST.recommendation as Extract<Answers[string], { kind: 'recommend' }>;
    const item = (conclusion: string) => scoreMission(consulting, { recommendation: { ...base, conclusion, assumption: 'a_return' } }).steps[0].items.find((i) => i.choice.startsWith('Giả định'))!;
    expect([item('stop').points, item('flat_fee').points, item('batch').points]).toEqual([3, 2, 0]);
    expect(new Set([item('stop').reason, item('flat_fee').reason, item('batch').reason]).size).toBe(3);
  });

  it('phép tính: nhận đáp án, khoảng chấp nhận và gọi tên lỗi quen thuộc', () => {
    const contrib = consulting.steps.find((s) => s.id === 'calc_contribution') as StepOf<'calc'>;
    const share = consulting.steps.find((s) => s.id === 'calc_share') as StepOf<'calc'>;
    expect(gradeCalc(contrib, -2)).toMatchObject({ points: 12, correct: true });
    expect(gradeCalc(contrib, 2)).toMatchObject({ points: 7, correct: false });
    expect(gradeCalc(contrib, 999).points).toBe(0);
    expect(gradeCalc(share, 88).correct).toBe(true);
    expect(gradeCalc(share, 92)).toMatchObject({ points: 4, correct: false });
  });

  it('mọi dòng điểm đều có lý do', () => {
    for (const [m, a] of PLAYED) {
      for (const s of scoreMission(m, a).steps) for (const i of [...s.items, ...s.alternatives.flatMap((x) => x.options)]) expect(i.reason.length, s.step.id).toBeGreaterThan(20);
    }
  });
});

describe('tính lại số trong case', () => {
  it('MT: đơn online và khuyến mãi', () => {
    expect((17 * 60 + 30 - (16 * 60 + 40)) / 5).toBe(10);
    expect(((84 / 3) * 2 * 32_000) / 42_000_000).toBeCloseTo(0.0427, 4);
  });
  it('Consulting: lãi lỗ hai tháng dựng lại từ từng đơn (nghìn đồng)', () => {
    const fixed = 1_020_000, delivery = 79 - 9 - 30 - 28 - 4 - 10;
    expect(delivery).toBe(-2);
    expect(30_000 * (80 - 36) - fixed).toBe(300_000);
    expect(27_000 * (80 - 36) + 9_000 * delivery - fixed).toBe(150_000);
    expect((27_000 * 80 + 9_000 * 70) / (30_000 * 80)).toBeCloseTo(1.1625, 6);
    expect((6_000 * 20 + 3_000 * 44) / 9_000).toBe(28);
    expect((3_000 * 44) / 150_000).toBe(0.88);
    const store = 27_000 * 44 - fixed;
    expect(store + 7_200 * 8).toBe(225_600);
    expect(store + 6_000 * 6 + 1_800 * 2).toBe(207_600);
    expect(store + 9_000 * 5).toBe(213_000);
    expect(store + 1_500 * 44).toBe(234_000);
    expect(27_000 * (72 - 36) + 9_000 * delivery - fixed).toBe(-66_000);
  });
});

describe('diễn biến', () => {
  it('lời thoại phụ thuộc lựa chọn trước', () => {
    const recall = mt.steps.find((s) => s.id === 'recall')!;
    const say = (option: string) => linesOf(recall, { mai_talk: { kind: 'decide', option } }).map((l) => l.text).join(' ');
    expect(say('honest')).not.toBe(say('blame'));
  });
  it('Quân phản biện theo đúng hướng đã chọn: chỉ nhận ngày thường thì lời và phương án đổi theo', () => {
    const step = consulting2.steps.find((s) => s.id === 'defend') as StepOf<'decide'>;
    const rec = CONSULTING2_BEST.recommendation as Extract<Answers[string], { kind: 'recommend' }>;
    const at = (conclusion: string) => { const a: Answers = { recommendation: { ...rec, conclusion } }; return { line: linesOf(step, a).map((l) => l.text), cap: resolve(step, a).options.find((o) => o.id === 'cap')!.text }; };
    expect(at('weekday').line).toHaveLength(1);
    expect(at('weekday').line).not.toEqual(at('pilot').line);
    expect(at('weekday').cap).not.toBe(at('pilot').cap);
  });
  it('cảnh phản ứng với kế hoạch chia người', () => {
    const at = (plan: string) => moodAt(mt, mt.steps.findIndex((s) => s.id === 'plan') + 1, { plan: { kind: 'decide', option: plan } });
    expect(at('self_chiller')).toMatchObject({ chillerClosed: true, chillerAlarm: false, truck: false });
    expect(at('queue_first')).toMatchObject({ chillerClosed: false, chillerAlarm: true, queue: 4 });
  });
  it('nhân vật chỉ đổi chỗ khi sang bước sau, còn nét mặt đổi ngay khi chốt', () => {
    const i = mt2.steps.findIndex((s) => s.id === 'dispute');
    const at = (index: number, committed: boolean) => moodAt(mt2, index, MT2_BEST, committed);
    expect(at(i, true).cast).toEqual(at(i, false).cast);
    expect(at(i + 1, false).cast).not.toEqual(at(i, false).cast);
    expect(at(i, true).faces.vy).not.toBe(at(i, false).faces.vy);
  });
  it('luôn có đủ bằng chứng để chọn dù mở nguồn nào', () => {
    const s = consulting.steps.find((x) => x.kind === 'recommend') as StepOf<'recommend'>;
    const ids = (consulting.steps.find((x) => x.kind === 'inspect') as StepOf<'inspect'>).items.map((i) => i.id);
    for (let mask = 0; mask < 128; mask++) {
      const opened = ids.filter((_, i) => mask & (1 << i));
      if (opened.length === 4) expect(usableCards(consulting, s, { dataroom: { kind: 'inspect', opened } }).length).toBeGreaterThanOrEqual(s.evidence.pick);
    }
  });
  it('bước chưa trả lời thì chưa đi tiếp được', () => {
    for (const m of MISSIONS) for (const s of m.steps) if (s.kind !== 'talk' || s.choice) expect(isComplete(m, s, undefined, {}), s.id).toBe(false);
  });
});

describe('hiển thị', () => {
  it('thứ tự xáo ổn định theo lượt và khác nhau giữa các lượt', () => {
    const list = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
    expect(shuffled(list, 7)).toEqual(shuffled(list, 7));
    expect(new Set(Array.from({ length: 30 }, (_, i) => shuffled(list, i * 7919)[0].id)).size).toBe(5);
  });
  it('đọc số kiểu Việt Nam', () => {
    expect(['4,3', '4.3', '-2', '−2', ' 88 % ', '', '-', 'abc', '1,2,3'].map(parseNumber)).toEqual([4.3, 4.3, -2, -2, 88, null, null, null, null]);
  });
});

describe('mọi nhánh của mọi nhiệm vụ', () => {
  it('phương án nào cũng có chữ, lý do và phản hồi, sau bất kỳ quyết định nào trước đó', () => {
    for (const m of MISSIONS) for (const [i, s] of m.steps.entries()) {
      const before = m.steps.slice(0, i).flatMap((p) => (p.kind === 'decide' ? p.options.map((o): Answers => ({ [p.id]: { kind: 'decide', option: o.id } })) : []));
      for (const a of [{}, ...before]) {
        const r = resolve(s, a);
        const list = r.kind === 'decide' ? r.options : r.kind === 'talk' ? r.choice?.options ?? [] : r.kind === 'recommend' ? r.conclusions.options : [];
        for (const o of list) {
          expect(o.text && o.reason, `${m.id} ${s.id} ${o.id}`).toBeTruthy();
          expect(o.reply || o.outcome, `${m.id} ${s.id} ${o.id} thiếu phản hồi`).toBeTruthy();
        }
        moodAt(m, i, a, true);
      }
    }
  });
});

it('nhiệm vụ khuyến mãi: giới hạn điểm khi ôm hàng, và sửa lời kịp thì gỡ được giới hạn', () => {
  const with_ = (a: Record<string, string>) => total(mt3, { ...MT3_BEST, ...Object.fromEntries(Object.entries(a).map(([k, option]) => [k, { kind: 'decide', option }])) } as Answers);
  expect([total(mt3, MT3_BEST), total(mt3, MT3_PLAUSIBLE)]).toEqual([100, 47]);
  expect([with_({ deal: 'take' }), with_({ deal: 'gap', plan: 'buyers', region: 'send' })]).toEqual([70, 85]);
  const last = MT3_BEST.handover as Extract<Answers[string], { kind: 'recommend' }>;
  expect(total(mt3, { ...MT3_BEST, region: { kind: 'decide', option: 'send' }, handover: { ...last, conclusion: 'unclear' } })).toBe(60);
});

it('nhiệm vụ đóng cửa hàng: ba hướng giữ đều được điểm cao, đóng cả ba thì bị giới hạn', () => {
  const last = CONSULTING3_BEST.recommendation as Extract<Answers[string], { kind: 'recommend' }>;
  const with_ = (conclusion: string, assumption: string) => total(consulting3, { ...CONSULTING3_BEST, recommendation: { ...last, conclusion, assumption } });
  expect([total(consulting3, CONSULTING3_BEST), total(consulting3, CONSULTING3_PLAUSIBLE)]).toEqual([100, 55]);
  expect([with_('trim', 'a_hours'), with_('shared', 'a_office'), with_('close_all', 'a_move')]).toEqual([100, 98, 74]);
});
