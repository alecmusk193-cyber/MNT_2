import type { SiteId } from '../world/layout';

// Hình dạng của file nhiệm vụ trong src/content. Điểm luôn đi kèm lý do.

export interface Line { who: string; text: string }

/** Đúng khi một trong các lựa chọn (in) hoặc nguồn đã mở (opened) có mặt ở bước kia. */
export interface Cond { step: string; in?: string[]; opened?: string[] }
export interface Conditional { if: Cond; lines: Line[] }

export interface Option {
  id: string;
  text: string;
  points: number;
  reason: string;
  /** Nhân vật đáp lại ngay sau khi chốt, không tiết lộ điểm. */
  reply?: Line;
  outcome?: string;
}

interface Base {
  id: string;
  place: string;
  clock?: string;
  twist?: boolean;
  lines?: Line[];
  conditional?: Conditional[];
}
interface Scored extends Base { criterion: string; max: number; prompt: string }

export interface Choice { criterion: string; max: number; prompt: string; options: Option[] }
export interface TalkStep extends Base { kind: 'talk'; choice?: Choice }
export interface DecideStep extends Scored { kind: 'decide'; options: Option[] }

export interface Source { id: string; place: string; title: string; info: string[]; points: number; reason: string }
export interface InspectStep extends Scored {
  kind: 'inspect'; minOpen: number; maxOpen: number; items: Source[];
  scoring?: { cap: { items: string[]; max: number } };
  missed: Record<string, string>;
}

export interface CalcMistake { value: number; tolerance?: number; points: number; reason: string }
export interface CalcStep extends Scored {
  kind: 'calc'; unit: string; answer: number; tolerance?: number; accept?: number[];
  allowNegative?: boolean; table?: string[][];
  correct: string; wrong: CalcMistake[]; otherwise: { points: number; reason: string };
}

export interface RankRule { item: string; byPosition: number[]; reasonHigh: string; reasonLow: string }
export interface RankStep extends Scored {
  kind: 'rank'; items: { id: string; text: string }[]; rules: RankRule[]; neutral?: { item: string; reason: string };
  /** Ghi chú về các thứ tự khác cũng đạt điểm cao. */
  multiple?: string;
}

export interface Statement { id: string; text: string; source: string | null; answer: string; reason: string }
export interface ClassifyStep extends Scored {
  kind: 'classify'; bins: { id: string; label: string }[]; items: Statement[];
  scoring: {
    sourceSeen: { correct: number; incorrect: number };
    sourceNotSeen: { hypothesis: number; correctButUnseen: number; incorrect: number };
    unseenHypothesisReason: string; unseenGuessReason: string;
  };
}

export interface Card { id: string; text: string; points: number; reason: string; requires?: string | null }
/** Điểm phụ thuộc kết luận đã chọn: tra pointsBy, không có thì 0. */
export interface Assumption { id: string; text: string; pointsBy: Record<string, number>; reasonHigh: string; reasonMid?: string; reasonLow: string }
export interface RecommendStep extends Scored {
  kind: 'recommend';
  scenarioTable?: { columns: string[]; baseline: string; rows: string[][] };
  conclusions: { max: number; options: Option[] };
  evidence: { pick: number; max: number; cards: Card[] };
  assumption?: { max: number; prompt: string; options: Assumption[] };
  next: { max: number; options: Option[] };
}

export type Step = TalkStep | DecideStep | InspectStep | CalcStep | RankStep | ClassifyStep | RecommendStep;
export type StepOf<K extends Step['kind']> = Extract<Step, { kind: K }>;

export interface Criterion { id: string; label: string; max: number; about: string }

export interface Mission {
  id: string;
  site: SiteId;
  track: string;
  title: string;
  tagline: string;
  disclaimer: string;
  durationMin: number[];
  characters: { id: string; name: string; role: string }[];
  places: { id: string; label: string }[];
  criteria: Criterion[];
  steps: Step[];
  /** Lằn ranh: chạm vào thì tổng điểm bị chặn trên. */
  gates: { if: Cond; capTotal: number; reason: string }[];
  bands: { min: number; title: string; text: string }[];
}

export type Answer =
  | { kind: 'talk'; option?: string }
  | { kind: 'decide'; option: string }
  | { kind: 'inspect'; opened: string[] }
  | { kind: 'calc'; value: number }
  | { kind: 'rank'; order: string[] }
  | { kind: 'classify'; put: Record<string, string> }
  | { kind: 'recommend'; conclusion: string; evidence: string[]; assumption?: string; next: string };
export type AnswerOf<K extends Answer['kind']> = Extract<Answer, { kind: K }>;
export type Answers = Record<string, Answer>;
