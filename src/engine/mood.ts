import { CALM, type WorldMood } from '../world/view';
import { holds, openedSources, resolve } from './engine';
import type { Answers, Mission } from './types';

/** Thế giới trông ra sao ở bước "index", suy ra từ các lựa chọn đã chốt. "committed": câu trả lời của chính bước này đã chốt. */
export function moodAt(m: Mission, index: number, answers: Answers, committed = false): WorldMood {
  const mood: WorldMood = { ...CALM };
  const passed = index + (committed ? 1 : 0);
  // Chỉ xét câu trả lời đã chốt, để cảnh không lộ hậu quả khi người chơi mới đang cân nhắc.
  const settled: Answers = Object.fromEntries(m.steps.slice(0, passed).filter((s) => answers[s.id]).map((s) => [s.id, answers[s.id]]));
  for (const rule of m.world) {
    const reached = !rule.after || m.steps.findIndex((s) => s.id === rule.after) < passed;
    if (!reached || (rule.if && !holds(rule.if, settled))) continue;
    // Lúc đang xem lời đáp, mọi người còn đứng nguyên chỗ; sang bước sau mới đi.
    const cast = committed && rule.after === m.steps[index].id ? mood.cast : { ...mood.cast, ...rule.set.cast };
    Object.assign(mood, rule.set, { cast, faces: { ...mood.faces, ...rule.set.faces } });
  }
  const here = m.steps[Math.min(index, m.steps.length - 1)];
  const seen = openedSources(m, answers).map((s) => s.place);
  mood.clock = here.clock ?? '';
  mood.kpiNote = seen.includes('kpi') ? m.placeStatus.kpi ?? '' : '';
  mood.onStage = m.steps[index]?.onStage ?? null;
  mood.speakers = [...new Set(m.steps[index]?.lines?.map((l) => l.who) ?? [])];
  mood.prop = m.steps[index]?.prop ?? null;
  mood.openSources = m.site === 'consulting' ? seen : [];
  for (const raw of m.steps) {
    const a = answers[raw.id], s = resolve(raw, answers);
    if (s.kind === 'classify' && a?.kind === 'classify') {
      mood.board = Object.entries(a.put).map(([id, bin]) => ({ id, column: s.bins.findIndex((b) => b.id === bin) }));
    }
    if (s.kind === 'recommend' && a?.kind === 'recommend' && m.site === 'consulting') {
      mood.slide = { title: s.conclusions.options.find((o) => o.id === a.conclusion)?.short ?? '', evidence: a.evidence.length, ready: !!a.next };
    }
  }
  return mood;
}

/** Những con số người chơi đã biết và tình hình chưa đổi kể từ đầu ca. Chỉ nêu dữ kiện, không xếp việc nào gấp hơn. */
export function knownFacts(m: Mission, mood: WorldMood, answers: Answers): { place: string; text: string }[] {
  if (m.site !== 'mt') return [];
  const start = moodAt(m, 0, {});
  const watch: Record<string, keyof WorldMood> = { chiller: 'chillerAlarm', dock: 'truck', checkout: 'queue', online: 'onlineBacklog', service: 'customerUpset' };
  return openedSources(m, answers).filter((s) => m.placeStatus[s.place] && (!watch[s.place] || mood[watch[s.place]] === start[watch[s.place]])).map((s) => ({ place: s.place, text: m.placeStatus[s.place] }));
}
