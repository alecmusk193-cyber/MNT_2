// Phòng thi: đề mô phỏng các bài test tuyển dụng. Phần này không đụng tới giao diện.

import { shuffled } from './engine';

export type Shape = 'circle' | 'square' | 'triangle' | 'diamond' | 'arrow';
export interface FigureCell { shape: Shape; fill: 'solid' | 'empty' | 'half'; turn?: number; size?: 1 | 2 }
export interface Figure { cells: (FigureCell | null)[][] }
export interface ChartData { kind: 'bar' | 'stacked' | 'line'; x: string[]; series: { name: string; values: number[] }[]; unit: string }
export interface Exhibit { id: string; title: string; /** Tên ngắn trên nút chuyển dữ liệu. */ short?: string; text?: string[]; table?: { columns: string[]; rows: (string | number)[][] }; chart?: ChartData; /** null là ô cần tìm. */ figures?: (Figure | null)[]; note?: string }

interface Base {
  id: string; text: string; explain: string;
  /** Tên dạng câu, dùng để gom trong báo cáo. */
  type: string;
  exhibits?: string[];
  /** Lời dẫn hiện trước câu hỏi, dùng cho case dạng chat. */
  say?: string[];
  /** Thời gian nên dùng. Chỉ để so sánh trong báo cáo. */
  seconds?: number;
  /** Phương án có thứ tự tự nhiên, không xáo. */
  keepOrder?: boolean;
}
/** Kiểu lỗi dẫn tới một phương án sai, để gom trong báo cáo. */
export const CAUSES = {
  base: 'Sai gốc so sánh', step: 'Thiếu hoặc thừa một bước tính', unit: 'Sai đơn vị hoặc kỳ tính', infer: 'Suy quá dữ kiện',
  missed: 'Bỏ sót điều kiện', offpoint: 'Không trả lời đúng câu hỏi', timing: 'Đúng việc, sai lúc', role: 'Vượt hoặc đẩy trách nhiệm',
} as const;
export type Cause = keyof typeof CAUSES;
export interface Choice { id: string; text: string; reason?: string; figure?: Figure; cause?: Cause }
export interface SingleQ extends Base { kind: 'single'; options: Choice[]; answer: string }
export interface MultiQ extends Base { kind: 'multi'; options: Choice[]; answer: string[] }
export interface NumberQ extends Base { kind: 'number'; unit: string; answer: number; accept: [number, number]; allowNegative?: boolean; /** Những kết quả sai hay gặp. */ wrong?: { value: number; cause: Cause; reason: string }[] }
export interface JudgeQ extends Base { kind: 'judge'; options: { id: string; text: string; value: number; reason: string; cause?: Cause }[] }
export interface BlendItem { id: string; name: string; stats: Record<string, number>; tag?: string | string[] }
export interface BlendQ extends Base { kind: 'blend'; pick: number; items: BlendItem[]; goals: { stat: string; lo: number; hi: number }[]; needTag?: string; avoidTag?: string }
/** Xếp thứ tự; answer là thứ tự đúng, đủ mọi mã. */
export interface RankQ extends Base { kind: 'rank'; options: Choice[]; answer: string[] }
export interface WriteQ extends Base { kind: 'write'; checklist: string[]; sample: string; /** Thang tự chấm, mỗi dòng 0 đến 2. */ rubric?: { name: string; levels: string[]; mistake: string }[] }
export type ExamQuestion = SingleQ | MultiQ | NumberQ | JudgeQ | BlendQ | RankQ | WriteQ;

export interface ExamSection {
  id: string; title: string; intro?: string;
  minutes?: number; secondsPerQuestion?: number;
  /** 'forward': đã qua câu nào thì không quay lại được. */
  navigation: 'free' | 'forward';
  calculator?: boolean;
  /** Mỗi lượt rút ngẫu nhiên bấy nhiêu câu. */
  draw?: number;
  layout?: 'list' | 'chat';
  questions: ExamQuestion[];
}
export interface Exam {
  id: string; title: string; family: string; track: 'MT' | 'Consulting'; about: string; basis: string; lang: 'vi' | 'en';
  /** Điểm trừ cho một câu sai. Bỏ trống không bị trừ. */
  wrongPenalty?: number;
  /** Hết giờ thì câu đang làm mà chưa bấm sang câu kế không được tính. */
  loseUnsent?: boolean;
  /** Nhắc thêm trước khi vào thi. */
  tip?: string;
  /** Bản luyện: không tính giờ, được quay lại. */
  practice?: boolean;
  sections: ExamSection[]; exhibits: Exhibit[];
}

export type ExamAnswer =
  | { kind: 'single'; pick: string } | { kind: 'multi'; picks: string[] } | { kind: 'number'; value: number }
  | { kind: 'judge'; most?: string; least?: string } | { kind: 'blend' | 'rank'; picks: string[] } | { kind: 'write'; text: string; ticks: number[] };

/** Một lượt làm bài. Thời gian tính bằng mili giây đã dùng, nên tải lại trang vẫn tiếp tục được. */
export interface Sitting {
  exam: string;
  /** Quyết định thứ tự phương án của lượt này. */
  seed: number;
  /** Câu hỏi của từng phần, đã rút và cố định cho lượt này. */
  order: string[][];
  section: number; at: number;
  phase: 'intro' | 'questions' | 'check' | 'done';
  used: number[];
  spent: Record<string, number>;
  answers: Record<string, ExamAnswer>;
  flags: string[];
}

/** types chỉ tính câu có trả lời, để không coi việc hết giờ là yếu một dạng. */
export interface ExamAttempt { exam: string; at: number; got: number; max: number; seconds: number; types: Record<string, { got: number; max: number }> }

export const forwardOnly = (s: ExamSection) => s.navigation === 'forward' || s.layout === 'chat' || !!s.secondsPerQuestion;
export const questionOf = (e: Exam, id: string): ExamQuestion => e.sections.flatMap((s) => s.questions).find((q) => q.id === id)!;
export const currentId = (s: Sitting) => s.order[s.section][s.at];
export const countOf = (s: ExamSection) => (s.layout === 'chat' ? s.questions.length : Math.min(s.draw ?? Infinity, s.questions.length));

/** "known": những câu đã làm đúng, chỉ rút tới khi hết câu khác. */
export function newSitting(e: Exam, random: () => number = Math.random, known: ReadonlySet<string> = new Set()): Sitting {
  const order = e.sections.map((s) => {
    const n = countOf(s);
    if (n === s.questions.length) return s.questions.map((q) => q.id);
    const kept = new Set(s.questions.map((q) => ({ q, key: random() + (known.has(q.id) ? 1 : 0) })).sort((a, b) => a.key - b.key).slice(0, n).map((x) => x.q));
    // Giữ thứ tự trong đề, để các câu chung một bảng số liệu vẫn đứng cạnh nhau.
    return s.questions.filter((q) => kept.has(q)).map((q) => q.id);
  });
  return { exam: e.id, seed: Math.floor(random() * 2 ** 31), order, section: 0, at: 0, phase: 'intro', used: e.sections.map(() => 0), spent: {}, answers: {}, flags: [] };
}

/** Phương án theo thứ tự hiện trên màn hình ở lượt này. */
export function shownOptions(s: Sitting, q: ExamQuestion): Choice[] {
  if (!('options' in q)) return [];
  return q.keepOrder || q.kind === 'rank' ? q.options : shuffled(q.options, [...q.id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, s.seed));
}

function endSection(e: Exam, s: Sitting) {
  s.at = 0;
  if (s.section + 1 < e.sections.length) { s.section++; s.phase = 'intro'; } else s.phase = 'done';
}

/** Sang câu kế. Hết phần thì tới màn kiểm tra lại, hoặc nộp luôn nếu phần này không cho quay lại. */
export function goNext(e: Exam, s: Sitting) {
  if (s.phase !== 'questions') return;
  if (s.at + 1 < s.order[s.section].length) s.at++;
  else if (forwardOnly(e.sections[s.section])) endSection(e, s);
  else s.phase = 'check';
}
export function goTo(e: Exam, s: Sitting, at: number) {
  if ((s.phase !== 'questions' && s.phase !== 'check') || forwardOnly(e.sections[s.section]) || !s.order[s.section][at]) return;
  s.at = at;
  s.phase = 'questions';
}
export function submitSection(e: Exam, s: Sitting) { if (s.phase === 'questions' || s.phase === 'check') endSection(e, s); }

/** Thời gian còn lại, tính bằng mili giây; null khi không giới hạn. */
export function remaining(e: Exam, s: Sitting): { section: number | null; question: number | null } {
  const sec = e.sections[s.section];
  return {
    section: sec.minutes ? sec.minutes * 60_000 - s.used[s.section] : null,
    question: sec.secondsPerQuestion && s.phase === 'questions' ? sec.secondsPerQuestion * 1000 - (s.spent[currentId(s)] ?? 0) : null,
  };
}

/** Cho đồng hồ chạy thêm ms. Trả về true khi hết giờ làm đổi câu hoặc đổi phần. */
export function advance(e: Exam, s: Sitting, ms: number): boolean {
  let moved = false;
  while (ms > 0 && (s.phase === 'questions' || s.phase === 'check')) {
    const left = remaining(e, s);
    const step = Math.min(ms, left.section ?? Infinity, left.question ?? Infinity);
    s.used[s.section] += step;
    if (s.phase === 'questions') s.spent[currentId(s)] = (s.spent[currentId(s)] ?? 0) + step;
    ms -= step;
    if (left.section !== null && left.section <= step) {
      if (e.loseUnsent && s.phase === 'questions') delete s.answers[currentId(s)];
      endSection(e, s); moved = true;
    } else if (left.question !== null && left.question <= step) { goNext(e, s); moved = true; }
  }
  return moved;
}

// ---- Chấm ----

export function isAnswered(q: ExamQuestion, a: ExamAnswer | undefined): boolean {
  if (!a || a.kind !== q.kind) return false;
  switch (a.kind) {
    case 'multi': return a.picks.length > 0;
    case 'judge': return !!a.most && !!a.least;
    case 'blend': return a.picks.length === (q as BlendQ).pick;
    case 'rank': return a.picks.length === (q as RankQ).options.length;
    case 'write': return a.text.trim().length > 0;
    default: return true;
  }
}

export const tagsOf = (i: BlendItem) => [i.tag ?? []].flat();
export interface Goal { label: string; met: boolean; value?: number }
export function blendGoals(q: BlendQ, picks: string[]): Goal[] {
  const items = q.items.filter((i) => picks.includes(i.id));
  const avg = (stat: string) => items.reduce((n, i) => n + (i.stats[stat] ?? 0), 0) / (items.length || 1);
  return [
    ...q.goals.map((g) => { const value = avg(g.stat); return { label: g.stat, value, met: items.length === q.pick && value >= g.lo - 1e-9 && value <= g.hi + 1e-9 }; }),
    ...(q.needTag ? [{ label: `Có ${q.needTag}`, met: items.some((i) => tagsOf(i).includes(q.needTag!)) }] : []),
    ...(q.avoidTag ? [{ label: `Không có ${q.avoidTag}`, met: items.length === q.pick && !items.some((i) => tagsOf(i).includes(q.avoidTag!)) }] : []),
  ];
}
/** Tổ hợp đạt nhiều điều kiện nhất, để cho xem trong lời giải. */
export function bestBlend(q: BlendQ): { picks: string[]; met: number } {
  let best = { picks: [] as string[], met: -1 };
  const walk = (from: number, picks: string[]) => {
    if (picks.length === q.pick) {
      const met = blendGoals(q, picks).filter((g) => g.met).length;
      if (met > best.met) best = { picks, met };
      return;
    }
    for (let i = from; i < q.items.length; i++) walk(i + 1, [...picks, q.items[i].id]);
  };
  walk(0, []);
  return best;
}

export type Mark = 'right' | 'part' | 'wrong' | 'blank' | 'self';
/** Điểm từ 0 đến 1. Phần viết do người chơi tự chấm nên không tính điểm. */
export function gradeExam(q: ExamQuestion, a: ExamAnswer | undefined): { got: number; mark: Mark } {
  if (q.kind === 'write') return { got: 0, mark: 'self' };
  if (!a || a.kind !== q.kind || (!isAnswered(q, a) && !(a.kind === 'judge' && (a.most || a.least)))) return { got: 0, mark: 'blank' };
  let got = 0;
  switch (q.kind) {
    case 'single': got = Number((a as { pick: string }).pick === q.answer); break;
    case 'multi': { const p = (a as { picks: string[] }).picks; got = Number(p.length === q.answer.length && q.answer.every((x) => p.includes(x))); break; }
    case 'number': { const v = (a as { value: number }).value; got = Number(v >= q.accept[0] - 1e-9 && v <= q.accept[1] + 1e-9); break; }
    case 'judge': {
      const { most, least } = a as { most?: string; least?: string }, all = q.options.map((o) => o.value);
      const value = (id?: string) => q.options.find((o) => o.id === id)?.value;
      got = (value(most) === Math.max(...all) ? 0.5 : 0) + (value(least) === Math.min(...all) ? 0.5 : 0);
      break;
    }
    case 'rank': { const p = (a as { picks: string[] }).picks; got = q.answer.filter((x, i) => p[i] === x).length / q.answer.length; break; }
    case 'blend': { const goals = blendGoals(q, (a as { picks: string[] }).picks); got = goals.filter((g) => g.met).length / goals.length; }
  }
  return { got, mark: got >= 1 ? 'right' : got > 0 ? 'part' : 'wrong' };
}

const nearest = (q: NumberQ, v: number) => q.wrong?.find((w) => Math.abs(w.value - v) <= Math.abs(w.value) * 0.005 + 1e-9);
/** Lời giải thích riêng cho con số sai mà nhiều người hay ra. */
export const slipOf = (q: ExamQuestion, a: ExamAnswer | undefined) => (q.kind === 'number' && a?.kind === 'number' && gradeExam(q, a).got === 0 ? nearest(q, a.value) : undefined);
/** Lỗi đằng sau câu trả lời sai, khi nhận ra được. Câu tình huống chỉ xét cách được chọn là hiệu quả nhất. */
export function causesOf(q: ExamQuestion, a: ExamAnswer | undefined): Cause[] {
  if (!a || gradeExam(q, a).got >= 1) return [];
  const picked = a.kind === 'single' ? [a.pick] : a.kind === 'multi' ? a.picks : a.kind === 'judge' ? [a.most] : [];
  const found = 'options' in q ? (q.options as Choice[]).filter((o) => picked.includes(o.id)).map((o) => o.cause) : [slipOf(q, a)?.cause];
  return [...new Set(found.filter((c): c is Cause => !!c && c in CAUSES))];
}

export interface ExamRow { q: ExamQuestion; section: string; got: number; mark: Mark; seconds: number; slow: boolean; /** Sai khi trả lời nhanh hơn nhiều so với thời gian nên dùng. */ rushed: boolean }
export interface TypeRow { type: string; got: number; max: number; seconds: number; count: number; /** Số câu có trả lời, và số điểm mất ở các câu đó. */ answered: number; lost: number; target: number | null }
export interface ExamReport { got: number; max: number; percent: number; penalty: number; seconds: number; rows: ExamRow[]; types: TypeRow[]; blank: number; causes: { cause: Cause; count: number }[] }

/** Chỉ tính phần câu nhìn thấy được trong lượt này. */
export function reportOf(e: Exam, s: Sitting): ExamReport {
  const rows = e.sections.flatMap((sec, i) => s.order[i].map((id): ExamRow => {
    const q = questionOf(e, id), grade = gradeExam(q, s.answers[id]), seconds = Math.round((s.spent[id] ?? 0) / 1000);
    return { q, section: sec.title, ...grade, seconds, slow: !!q.seconds && seconds > q.seconds * 1.3, rushed: grade.mark === 'wrong' && !!q.seconds && seconds < q.seconds * 0.4 };
  }));
  const scored = rows.filter((r) => r.mark !== 'self');
  const raw = scored.reduce((n, r) => n + r.got, 0), penalty = (e.wrongPenalty ?? 0) * scored.filter((r) => r.mark === 'wrong').length;
  const got = Math.max(0, raw - penalty), types = new Map<string, TypeRow>(), causes = new Map<Cause, number>();
  for (const r of scored) for (const c of causesOf(r.q, s.answers[r.q.id])) causes.set(c, (causes.get(c) ?? 0) + 1);
  for (const r of scored) {
    const t = types.get(r.q.type) ?? { type: r.q.type, got: 0, max: 0, seconds: 0, count: 0, answered: 0, lost: 0, target: 0 };
    t.got += r.got; t.max++; t.count++; t.seconds += r.seconds;
    t.target = t.target === null || !r.q.seconds ? null : t.target + r.q.seconds;
    if (r.mark !== 'blank') { t.answered++; t.lost += 1 - r.got; }
    types.set(r.q.type, t);
  }
  return {
    got, max: scored.length, penalty, percent: scored.length ? Math.round((got / scored.length) * 1000) / 10 : 0, rows, blank: scored.filter((r) => r.mark === 'blank').length,
    seconds: Math.round(s.used.reduce((a, b) => a + b, 0) / 1000), causes: [...causes].map(([cause, count]) => ({ cause, count })).sort((a, b) => b.count - a.count), types: [...types.values()].sort((a, b) => a.got / a.max - b.got / b.max),
  };
}

/** Bản luyện của một đề: cùng câu hỏi nhưng không tính giờ và được quay lại. */
export const practiceExam = (e: Exam): Exam => ({
  ...e, id: `tap:${e.id}`, title: `${e.title} (luyện)`, practice: true, loseUnsent: false,
  sections: e.sections.map((s) => ({ ...s, minutes: undefined, secondsPerQuestion: undefined, navigation: s.layout === 'chat' ? 'forward' : 'free' })),
});

const DRILL_SIZE = 5;
/** Bài luyện theo dạng: gom câu cùng dạng từ mọi đề, mỗi lượt rút năm câu. Câu trong case dạng chat cần mạch truyện nên không lấy. */
export function drillExams(exams: Exam[]): Exam[] {
  const pools = new Map<string, { from: Exam; section: ExamSection; q: ExamQuestion }[]>();
  for (const from of exams) for (const section of from.sections) {
    if (section.layout === 'chat') continue;
    for (const q of section.questions) if (q.kind !== 'write') { const key = `${from.lang}:${q.type}`; pools.set(key, [...(pools.get(key) ?? []), { from, section, q }]); }
  }
  return [...pools].filter(([, list]) => list.length >= DRILL_SIZE).map(([key, list]): Exam => {
    const id = (e: Exam, x: string) => `${e.id}.${x}`, { type } = list[0].q, sources = [...new Set(list.map((x) => x.from))];
    const seconds = (list.reduce((n, x) => n + (x.q.seconds ?? 60), 0) / list.length) * DRILL_SIZE;
    return {
      id: `luyen:${key}`, title: `Luyện dạng ${type}`, family: 'Luyện theo dạng câu', track: list[0].from.track, lang: list[0].from.lang, about: `${DRILL_SIZE} câu rút ngẫu nhiên.`, basis: `Câu lấy từ: ${sources.map((e) => e.title).join(', ')}.`,
      sections: [{ id: 'luyen', title: `Luyện dạng ${type}`, minutes: Math.ceil(seconds / 60), navigation: 'free', calculator: list.some((x) => x.section.calculator), draw: DRILL_SIZE, questions: list.map(({ from, q }) => ({ ...q, id: id(from, q.id), exhibits: q.exhibits?.map((x) => id(from, x)) })) }],
      exhibits: sources.flatMap((e) => e.exhibits.map((x) => ({ ...x, id: id(e, x.id) }))),
    };
  });
}

/** Câu đã làm đúng ở lượt gần nhất của mọi đề, theo mã dùng trong bài luyện. */
export function solvedIds(exams: Exam[], sittings: Record<string, Sitting>): Set<string> {
  const out = new Set<string>();
  for (const e of exams) {
    const s = sittings[e.id], from = e.id.replace(/^tap:/, '');
    if (s?.phase === 'done') for (const r of reportOf(e, s).rows) if (r.mark === 'right') out.add(e.id.startsWith('luyen:') ? r.q.id : `${from}.${r.q.id}`);
  }
  return out;
}

export function examAttempt(e: Exam, s: Sitting, at: number): ExamAttempt {
  const r = reportOf(e, s);
  return { exam: e.id, at, got: r.got, max: r.max, seconds: r.seconds, types: Object.fromEntries(r.types.filter((t) => t.answered).map((t) => [t.type, { got: t.got, max: t.answered }])) };
}

/** Dạng câu còn yếu, gom từ lượt gần nhất của mỗi đề. Cần ít nhất hai câu mới kết luận. */
export function weakTypes(history: ExamAttempt[]): { type: string; percent: number }[] {
  const latest = new Map(history.map((h) => [h.exam, h])), sum: Record<string, { got: number; max: number }> = {};
  for (const h of latest.values()) for (const [t, v] of Object.entries(h.types)) sum[t] = { got: (sum[t]?.got ?? 0) + v.got, max: (sum[t]?.max ?? 0) + v.max };
  return Object.entries(sum).filter(([, v]) => v.max >= 2 && v.got / v.max < 0.7).map(([type, v]) => ({ type, percent: Math.round((v.got / v.max) * 100) })).sort((a, b) => a.percent - b.percent);
}

// ---- Đọc lại bản lưu ----

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const known = (list: { id: string }[], ids: unknown) => Array.isArray(ids) && ids.every((x) => list.some((o) => o.id === x));

function validExamAnswer(q: ExamQuestion | undefined, a: unknown): boolean {
  if (!q || !isObj(a) || a.kind !== q.kind) return false;
  switch (q.kind) {
    case 'single': return known(q.options, [a.pick]);
    case 'multi': case 'rank': return known(q.options, a.picks);
    case 'number': return isNum(a.value);
    case 'judge': return known(q.options, [a.most, a.least].filter((x) => x !== undefined));
    case 'blend': return known(q.items, a.picks);
    case 'write': return typeof a.text === 'string' && Array.isArray(a.ticks) && a.ticks.every(isNum);
  }
}

/** Lượt làm không còn khớp đề hiện tại thì trả về null. */
export function readSitting(e: Exam, raw: unknown): Sitting | null {
  if (!isObj(raw) || !Array.isArray(raw.order) || raw.order.length !== e.sections.length || !isNum(raw.section) || !isNum(raw.at)) return null;
  if (!['intro', 'questions', 'check', 'done'].includes(raw.phase as string)) return null;
  const order = raw.order as unknown[];
  if (!e.sections.every((s, i) => known(s.questions, order[i]) && (order[i] as string[]).length === countOf(s))) return null;
  if (!(order[raw.section] as string[] | undefined)?.[raw.at]) return null;
  if (!Array.isArray(raw.used) || raw.used.length !== order.length || !raw.used.every(isNum) || !isObj(raw.spent) || !Object.values(raw.spent).every(isNum)) return null;
  if (!isObj(raw.answers) || !Object.entries(raw.answers).every(([id, a]) => validExamAnswer(questionOf(e, id), a))) return null;
  return {
    exam: e.id, seed: isNum(raw.seed) ? raw.seed : 1, order: order as string[][], section: raw.section, at: raw.at, phase: raw.phase as Sitting['phase'], used: raw.used, spent: raw.spent as Record<string, number>,
    answers: raw.answers as Record<string, ExamAnswer>, flags: Array.isArray(raw.flags) ? raw.flags.filter((x): x is string => typeof x === 'string') : [],
  };
}

export const readExamHistory = (raw: unknown, exams: Exam[]): ExamAttempt[] => (Array.isArray(raw) ? raw : []).filter((h): h is ExamAttempt => isObj(h) && exams.some((e) => e.id === h.exam)
  && [h.at, h.got, h.max, h.seconds].every(isNum) && isObj(h.types) && Object.values(h.types).every((t) => isObj(t) && isNum(t.got) && isNum(t.max)));
