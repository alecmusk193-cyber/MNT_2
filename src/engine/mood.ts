import { CALM, type WorldMood } from '../world/view';
import { SLIDE_TITLE } from '../content/titles';
import { openedSources, picksOf } from './engine';
import type { Answers, Mission } from './types';

/** Thế giới trông ra sao ở bước hiện tại, suy ra từ các lựa chọn đã chốt trước bước đó. */
export function moodAt(m: Mission, index: number, answers: Answers): WorldMood {
  const past = (id: string) => (m.steps.findIndex((s) => s.id === id) < index ? picksOf(answers[id])[0] : undefined);
  const mood: WorldMood = { ...CALM };
  if (m.site === 'consulting') {
    mood.openSources = openedSources(m, answers).map((s) => s.place);
    for (const s of m.steps) {
      const a = answers[s.id];
      if (s.kind === 'classify' && a?.kind === 'classify') {
        mood.board = Object.entries(a.put).map(([id, bin]) => ({ id, column: s.bins.findIndex((b) => b.id === bin) }));
      }
    }
    const now = m.steps[index];
    const rec = m.steps.find((s) => s.kind === 'recommend');
    const a = rec && answers[rec.id];
    if (a?.kind === 'recommend') mood.slide = { title: SLIDE_TITLE[a.conclusion] ?? '', evidence: a.evidence.length, ready: !!a.next };
    mood.costBars = past('calc_contribution') !== undefined || m.steps.findIndex((s) => s.id === 'calc_contribution') < index;
    mood.onStage = now?.place === 'calc' ? 'nam' : now?.id === 'defend' ? 'quan' : null;
    return mood;
  }
  const plan = past('plan');
  const fenced = plan === 'self_chiller' || plan === 'delegate_chiller';
  const stopped = ['stop_alt', 'stop_escalate'].includes(past('kpi_conflict') ?? '');
  mood.truck = !plan;
  mood.queue = { delegate_chiller: 4, queue_first: 3 }[plan ?? ''] ?? 7;
  // Lộc phát hiện nhật ký tủ ở bước twist_log; từ đó tủ được rào, trừ khi người chơi quyết bán tiếp.
  mood.chillerClosed = (fenced || past('mai_talk') !== undefined || stopped) && !['run_promo', 'sell_cold'].includes(past('kpi_conflict') ?? '');
  mood.chillerAlarm = !mood.chillerClosed;
  mood.customerUpset = past('mai_talk') !== 'honest' && past('mai_talk') !== 'voucher';
  mood.onlineBacklog = !(fenced && past('recall') !== undefined);
  return mood;
}
