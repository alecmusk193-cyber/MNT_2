// Một bảng vị trí dùng chung cho cảnh 3D và sơ đồ 2D.
// Toạ độ tính theo mét trong hệ của từng toà nhà: x sang phải, z về phía người xem.

export type SiteId = 'mt' | 'consulting';
export type SceneId = 'hub' | SiteId;

export interface Place {
  name: string;
  /** Điểm gắn nhãn. */
  at: [x: number, y: number, z: number];
  /** Khoảng cách máy quay khi nhìn vào chỗ này. */
  zoom: number;
  /** Điểm máy quay nhìn vào, khi khác chỗ gắn nhãn. */
  look?: [x: number, y: number, z: number];
  /** Góc quay ngang và độ nghiêng của máy quay, khi góc mặc định bị che. */
  yaw?: number;
  pitch?: number;
  /** Tên ngắn trên ghim khi cả cụm vị trí hiện cùng lúc. */
  short?: string;
}

export const SITE_X: Record<SiteId, number> = { mt: -12, consulting: 12 };
/** Ghim ngoài phố; toạ độ theo cảnh chung. */
export const HUB_PINS: Record<string, { at: [x: number, y: number, z: number]; plan: [x: number, z: number] }> = {
  mt: { at: [-10.5, 7.4, -5], plan: [-9.6, -2.6] },
  consulting: { at: [13.5, 7.4, -5], plan: [9.6, -2.4] },
  hall: { at: [0, 6.9, -6.2], plan: [0, -6.6] },
  square: { at: [0, 1.6, 2.6], plan: [0, 7.6] },
};
export const ROOM = { halfW: 8, halfD: 5.5 };

export const PLACES: Record<SiteId, Record<string, Place>> = {
  mt: {
    desk: { name: 'Bàn trưởng ca', at: [0.2, 1.9, 3.9], look: [0, 0.4, 0.4], zoom: 16.5 },
    kpi: { name: 'Bảng chỉ tiêu', at: [3.2, 3.2, -5.1], zoom: 6 },
    chiller: { name: 'Tủ mát sữa', at: [-3.2, 2.9, -4.7], zoom: 7.5 },
    checkout: { name: 'Quầy thu ngân', at: [5.2, 2.2, 2.2], zoom: 8.5 },
    service: { name: 'Quầy dịch vụ', at: [-5, 2.3, 3.2], zoom: 7 },
    dock: { name: 'Cửa nhận hàng', at: [-8, 3, -2.2], look: [-6.4, 1, -2.4], zoom: 8.5, yaw: 0.42, pitch: 0.5 },
    online: { name: 'Kệ đơn online', at: [6.9, 2.7, -3], look: [6.2, 1.15, -3.6], zoom: 7, yaw: -0.62, pitch: 0.42 },
  },
  consulting: {
    table: { name: 'Bàn họp', at: [-4.2, 1.9, 0.4], zoom: 8.5 },
    dataroom: { name: 'Phòng dữ liệu', at: [4.6, 3.2, -1], zoom: 12.5 },
    board: { name: 'Bảng trắng', at: [-5.9, 3.3, -5.1], zoom: 6.6 },
    calc: { name: 'Bàn tính', at: [-6, 2.1, 4], look: [-6, 1, 3.9], zoom: 5, pitch: 0.6 },
    screen: { name: 'Màn hình trình bày', at: [-2, 3.3, -5.1], look: [-2, 1.95, -5.1], zoom: 5.4, yaw: 0.14, pitch: 0.1 },
    pnl: { name: 'Màn hình lãi lỗ', short: 'Lãi lỗ', at: [2.2, 3, -5.1], zoom: 6 },
    orders: { name: 'Tủ nhật ký đơn', short: 'Nhật ký đơn', at: [4.7, 2.5, -4.7], zoom: 6 },
    competitor: { name: 'Bảng giá đối thủ', short: 'Giá đối thủ', at: [7, 3, -5.1], zoom: 6 },
    delivery: { name: 'Hồ sơ chi phí giao', short: 'Chi phí giao', at: [2.2, 1.5, -0.6], zoom: 6 },
    survey: { name: 'Khảo sát khách', short: 'Khảo sát', at: [4.7, 1.5, -0.6], zoom: 6 },
    capacity: { name: 'Mô hình công suất', short: 'Công suất', at: [7, 1.9, -0.6], zoom: 6 },
    staff: { name: 'Ghi chép phỏng vấn', short: 'Phỏng vấn', at: [4.7, 1.6, 3.2], zoom: 6 },
  },
};

export function placeOf(site: SiteId, id: string): Place {
  const p = PLACES[site][id];
  if (!p) throw new Error(`Không có vị trí "${id}" trong cảnh ${site}`);
  return p;
}

interface Spot { x: number; z: number; ry: number }
/** Chỗ đứng ở từng nơi trong siêu thị, đủ cho những người có thể tới cùng lúc mà không chồng lên nhau. */
const SPOTS: Record<string, [x: number, z: number, ry: number][]> = {
  chiller: [[-4.2, -3.3, 0.5], [-2.2, -3.3, -0.5], [-3.2, -3.35, 0]], online: [[5.7, -3.5, 0.5], [6.3, -2.2, 0], [5.3, -2.5, 0.8]],
  service: [[-3.5, 3.9, -1.2], [-6.9, 3.6, 1.2], [-6.7, 2.2, 0.6]], checkout: [[5.7, 0.7, 0.2], [3.5, 1, 0.6], [7.3, 1.4, -0.4], [7.4, 2.8, -0.9]],
  dock: [[-6.6, -1.5, -1], [-6.6, -2.8, -0.6], [-5.9, -0.7, -0.8]], kpi: [[2.2, -4.2, 0.3], [4.3, -4.2, -0.3], [3.2, -4, 0]], desk: [[-1.35, 3.8, 0.5], [1.75, 3.9, -0.7], [0.2, 2.9, 0]],
};

/** Vị trí của những người được giao đi nơi khác; ai không có trong danh sách thì đứng ở chỗ quen. */
export function castSpots(cast: Record<string, string>): Record<string, Spot> {
  const used: Record<string, number> = {};
  const out: Record<string, Spot> = {};
  for (const [id, place] of Object.entries(cast)) {
    const spot = SPOTS[place]?.[(used[place] = (used[place] ?? -1) + 1)];
    if (spot) out[id] = { x: spot[0], z: spot[1], ry: spot[2] };
  }
  return out;
}
