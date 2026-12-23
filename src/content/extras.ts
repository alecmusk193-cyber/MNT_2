import type { Exam } from '../engine/exam';
import type { MissionExtras } from '../engine/types';

/**
 * Phần chỉ thuộc về cảnh, không thuộc nội dung case: nét mặt, ai đứng ở đâu, đồ vật trên bàn.
 * Luật ở đây chạy sau các luật "world" trong file nhiệm vụ nên ghi đè được.
 */
export const EXTRAS: Record<string, MissionExtras> = {
  'mt-hat-nang': {
    world: [
      { set: { faces: { mai: 'worried' } } },
      // Tủ vẫn hỏng chừng nào chưa rào, dù chuông đã bị che bằng biển tạm.
      { after: 'plan', if: { step: 'plan', in: ['queue_first'] }, set: { chillerAlarm: true } },
      { after: 'mai_talk', if: { step: 'mai_talk', in: ['honest'] }, set: { faces: { mai: 'relieved' } } },
      { after: 'mai_talk', if: { step: 'mai_talk', in: ['voucher'] }, set: { faces: { mai: 'normal' } } },
      { after: 'mai_talk', if: { step: 'mai_talk', in: ['wait_manager', 'blame'] }, set: { faces: { mai: 'angry' } } },
      { after: 'mai_talk', set: { chillerAlarm: false } },
      { after: 'mai_talk', if: { step: 'plan', in: ['queue_first'] }, set: { chillerClosed: true } },
      { after: 'kpi_conflict', if: { step: 'kpi_conflict', in: ['run_promo', 'sell_cold'] }, set: { chillerAlarm: true, chillerClosed: false } },
      { after: 'recall', set: { chillerAlarm: false, chillerClosed: true } },
      { after: 'recall', if: { step: 'recall', in: ['contact_now'] }, set: { faces: { mai: 'relieved' } } },
    ],
  },
  'mt-don-sai': {
    world: [
      { set: { faces: { vy: 'worried', loc: 'worried', mai: 'worried' } } },
      { after: 'calc_shift', set: { faces: { vy: 'angry', loc: 'angry' } } },
      { after: 'dispute', if: { step: 'dispute', in: ['separate', 'joint'] }, set: { faces: { vy: 'normal', loc: 'normal' } } },
      { after: 'dispute', if: { step: 'dispute', in: ['side'] }, set: { faces: { loc: 'normal' } } },
      { after: 'rank', set: { faces: { mai: 'normal' } } },
      { after: 'answer_hanh', set: { faces: { vy: 'worried' } } },
      { after: 'vy_talk', if: { step: 'vy_talk', in: ['both', 'coach'] }, set: { faces: { vy: 'relieved', loc: 'relieved' } } },
    ],
  },
  'mt-khuyen-mai': {
    world: [
      // Vy có chỗ đứng riêng để không chồng lên Tú khi cả ba cùng ở góc này.
      { after: 'calc_promo', set: { cast: { vy: 'online' } } },
      // Hãng hẹn chiều mới giao, nên trong buổi sáng này chưa có xe.
      { after: 'deal', set: { truck: false, cast: { vy: 'checkout' } } },
      { after: 'plan', set: { cast: { vy: 'online' } } },
    ],
  },
  'consulting-may-trang': {
    onStage: { calc_contribution: 'nam', calc_share: 'nam', defend: 'quan' },
    props: { calc_contribution: 'bag', calc_share: 'chain', recommendation: 'pitch', defend: 'pitch' },
    world: [
      { set: { faces: { diep: 'worried' } } },
      { after: 'calc_contribution', set: { costBars: true } },
      { after: 'twist_investor', if: { step: 'twist_investor', in: ['reframe', 'density'] }, set: { faces: { diep: 'normal' } } },
      { after: 'twist_investor', if: { step: 'twist_investor', in: ['dodge'] }, set: { faces: { diep: 'angry' } } },
      { after: 'recommendation', set: { faces: { quan: 'angry' } } },
      { after: 'defend', if: { step: 'defend', in: ['test_together'] }, set: { faces: { quan: 'relieved', diep: 'relieved' } } },
      { after: 'defend', if: { step: 'defend', in: ['breakdown'] }, set: { faces: { quan: 'normal' } } },
    ],
  },
  'consulting-dong-cua': {
    props: { calc_close: 'chain', calc_keep: 'chain', recommendation: 'pitch', defend: 'pitch' },
  },
  'consulting-khach-san': {
    onStage: { calc_market: 'nam' },
    props: { calc_market: 'chain', calc_breakeven: 'bag', recommendation: 'pitch', defend: 'pitch' },
    world: [
      { after: 'twist_deal', if: { step: 'twist_deal', in: ['refuse'] }, set: { faces: { diep: 'worried' } } },
      { after: 'twist_deal', if: { step: 'twist_deal', in: ['sign'] }, set: { faces: { diep: 'relieved' } } },
      { after: 'recommendation', set: { faces: { quan: 'worried' } } },
      { after: 'defend', if: { step: 'defend', in: ['cap'] }, set: { faces: { quan: 'relieved' } } },
      { after: 'defend', if: { step: 'defend', in: ['range'] }, set: { faces: { quan: 'normal' } } },
      { after: 'defend', if: { step: 'defend', in: ['average'] }, set: { faces: { quan: 'angry' } } },
    ],
  },
};

/** Luật riêng của từng đề, ngoài phần câu hỏi. */
export const EXAM_RULES: Record<string, Partial<Exam>> = {
  'bain-testgorilla': { loseUnsent: true },
  'mt-tim-loi-kho': { mono: true },
  'casey-kho-lanh': { tip: 'Bài thật làm trên laptop có webcam. Làm trên điện thoại ở đây chỉ để luyện.' },
};

/** Biểu tượng trên thẻ của từng đề. Mức cực khó dùng chung với đề gốc. */
export const EXAM_ICON: Record<string, string> = {
  'lam-quen': 'start', 'mt-tong-hop': 'survey', 'mt-hai-nhom-kho': 'list', 'mt-tinh-toan-kho': 'calc', 'mt-tim-loi-kho': 'tick', 'mt-quy-luat-kho': 'loop', 'mt-suy-luan-kho': 'pen', 'solve-dam-lay': 'plant', 'solve-dao': 'drop', 'solve-lab': 'staff', 'casey-kho-lanh': 'service', 'bain-testgorilla': 'kpi',
};

/** Câu ghép hình: hai hình đầu cho ra hình thứ ba, nên mỗi phép ghép nằm trên một hàng. */
export const FIGURES_PER_ROW: Record<string, number> = { 'mt-tong-hop-kho.f3': 3 };

/** Tên ngắn trên nút chuyển, cho những câu dùng nhiều bảng cùng lúc. */
export const EXHIBIT_SHORT: Record<string, string> = {
  'lam-quen.doanh-so': 'Doanh số', 'lam-quen.chi-phi': 'Chi phí',
  'casey-kho-lanh.now': 'Today', 'casey-kho-lanh.season': 'By month', 'casey-kho-lanh.small': 'New service',
};
