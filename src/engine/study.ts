// Phần nghiên cứu: tìm dữ kiện và ghi sổ, phân tích, báo cáo, rồi các câu rời.

import { questionOf, isAnswered, type Exam, type ExamSection, type Fact, type JournalEntry, type Sitting, type Study, type StudyState } from './exam';

export const STAGES = ['investigate', 'analysis', 'report', 'cases'] as const;
export type Stage = (typeof STAGES)[number];
export type StudySection = ExamSection & { study: Study; phases: { analysis: string[]; report: string[]; cases: string[] } };

export const isStudy = (s: ExamSection): s is StudySection => s.layout === 'study';
export const stateOf = (s: Sitting, sec: ExamSection): StudyState => ((s.study ??= {})[sec.id] ??= { stage: 'investigate', journal: [] });
export const factsOf = (sec: StudySection): (Fact & { block: string })[] => sec.study.blocks.flatMap((b) => b.facts.map((f) => ({ ...f, block: b.title })));
/** Khoá để cộng thời gian: ba bước đầu tính chung cả màn, câu rời tính từng câu. */
export const timeKey = (s: Sitting, sec: ExamSection) => { const id = s.order[s.section][s.at]; if (!isStudy(sec)) return id; const { stage } = stateOf(s, sec); return stage === 'cases' ? id : `${sec.id}:${stage}`; };

/** Đi qua lại được giữa tìm dữ kiện và phân tích. Mở báo cáo hoặc câu rời thì không quay lại. */
export function toStage(s: Sitting, sec: StudySection, to: Stage): boolean {
  const st = stateOf(s, sec), from = STAGES.indexOf(st.stage), at = STAGES.indexOf(to);
  if (s.phase !== 'questions' || at === from || (from >= 2 && at < from) || at > Math.max(from, 1) + 1) return false;
  st.stage = to;
  s.at = to === 'cases' ? s.order[s.section].indexOf(sec.phases.cases[0]) : 0;
  return true;
}
export const blankIn = (e: Exam, s: Sitting, ids: string[]) => ids.filter((id) => !isAnswered(questionOf(e, id), s.answers[id])).length;

// ---- Sổ ghi ----

export function noteFact(st: StudyState, f: Fact, at = st.journal.length) {
  if (st.journal.some((x) => x.id === f.id)) return;
  st.journal.splice(at, 0, { id: f.id, label: f.label, value: f.value, unit: f.unit });
}
export function noteResult(st: StudyState, label: string, value: number) {
  const n = 1 + Math.max(0, ...st.journal.map((x) => (x.id.startsWith('tinh-') ? Number(x.id.slice(5)) || 0 : 0)));
  st.journal.push({ id: `tinh-${n}`, label: label || `Kết quả ${n}`, value });
}
export const dropNote = (st: StudyState, id: string) => { st.journal = st.journal.filter((x) => x.id !== id); };
export function moveNote(st: StudyState, id: string, to: number) {
  const from = st.journal.findIndex((x) => x.id === id);
  if (from < 0 || to < 0 || to >= st.journal.length) return;
  const [x] = st.journal.splice(from, 1);
  st.journal.splice(to, 0, x);
}
/** Dữ kiện cần cho bài mà sổ chưa có. Chỉ để học, không tính điểm. */
export const missedFacts = (s: Sitting, sec: StudySection) => factsOf(sec).filter((f) => f.needed && !s.study?.[sec.id]?.journal.some((x) => x.id === f.id));
export const strayNotes = (s: Sitting, sec: StudySection) => factsOf(sec).filter((f) => !f.needed && s.study?.[sec.id]?.journal.some((x) => x.id === f.id));

const isEntry = (x: unknown): x is JournalEntry => typeof x === 'object' && x !== null && typeof (x as JournalEntry).id === 'string' && typeof (x as JournalEntry).label === 'string' && ['string', 'number'].includes(typeof (x as JournalEntry).value) && ['string', 'undefined'].includes(typeof (x as JournalEntry).unit);
/** Sổ đọc từ bản lưu; hỏng thì trả về null. */
export function readStudy(e: Exam, raw: unknown): Record<string, StudyState> | null {
  const out: Record<string, StudyState> = {};
  if (raw === undefined) return out;
  if (typeof raw !== 'object' || raw === null) return null;
  for (const sec of e.sections.filter(isStudy)) {
    const st = (raw as Record<string, Partial<StudyState> | undefined>)[sec.id];
    if (!st) continue;
    if (!STAGES.includes(st.stage as Stage) || !Array.isArray(st.journal) || !st.journal.every(isEntry)) return null;
    out[sec.id] = { stage: st.stage as Stage, journal: st.journal };
  }
  return out;
}
