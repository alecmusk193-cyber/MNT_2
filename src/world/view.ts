import type { SceneId } from './layout';

export type PinState = 'open' | 'current' | 'done' | 'muted';

export interface Pin {
  id: string;
  /** Ở cảnh hub: mã trong HUB_PINS. Trong nhiệm vụ: mã vị trí trong layout. */
  place: string;
  label: string;
  state: PinState;
  /** Chữ ngắn trên ghim, ví dụ thứ tự ưu tiên. */
  badge?: string;
  /** Biểu tượng thay cho chữ trên màn hình hẹp. */
  icon?: string;
  onPick?: () => void;
}

export interface BoardCard {
  id: string;
  /** Cột trên bảng trắng, tính từ 0. */
  column: number;
}

/** Trạng thái nhìn thấy được của thế giới, suy ra từ tiến trình nhiệm vụ. */
export interface WorldMood {
  chillerAlarm: boolean;
  /** Tủ mát đã được rào lại, ngừng bán. */
  chillerClosed: boolean;
  queue: number;
  truck: boolean;
  customerUpset: boolean;
  onlineBacklog: boolean;
  openSources: string[];
  board: BoardCard[];
  /** Màn hình trình bày: tên hướng đã chọn và số bằng chứng đã ghim. */
  slide: { title: string; evidence: number; ready: boolean } | null;
  /** Hai cột thu và chi của một đơn giao nhận hiện trên bàn tính. */
  costBars: boolean;
  /** Người đang tham gia ở bước này, để cảnh đặt họ đúng chỗ. */
  onStage: string | null;
  /** Những người có lời thoại ở bước này. */
  speakers: string[];
  /** Nhân vật được giao tới vị trí khác trong cửa hàng. */
  cast: Record<string, string>;
  /** Nét mặt, chỉ đổi khi kết quả đã rõ. */
  faces: Record<string, Face>;
  /** Đồ vật trên bàn tính: một túi giặt cho phép tính theo đơn, dãy cửa hàng cho phép tính cả chuỗi. 'pitch': khách hàng ngồi trước màn hình. */
  prop: DeskProp | null;
  /** Giờ trong truyện, dạng 16:30; ánh nắng đi theo giờ này. */
  clock: string;
  /** Dòng tình trạng trên bảng chỉ tiêu, có sau khi người chơi đã xem bảng. */
  kpiNote: string;
}

export type DeskProp = 'bag' | 'chain' | 'pitch';
export type Face = 'normal' | 'worried' | 'angry' | 'relieved';

export const CALM: WorldMood = {
  chillerAlarm: false, chillerClosed: false, queue: 2, truck: false, customerUpset: false,
  onlineBacklog: false, openSources: [], board: [], slide: null, costBars: false, onStage: null, speakers: [], cast: {}, faces: {}, prop: null, clock: '', kpiNote: '',
};

/** Cảnh 3D và sơ đồ 2D cùng làm theo hợp đồng này, nên phần nhiệm vụ không cần biết đang dùng bản nào. */
export interface WorldView {
  readonly kind: '3d' | '2d';
  show(scene: SceneId, focus?: string): void;
  setPins(pins: Pin[]): void;
  setMood(mood: WorldMood): void;
  /** Tắt chuyển động: trạng thái mới hiện ngay ở tư thế cuối. */
  setCalm(calm: boolean): void;
  dispose(): void;
}
