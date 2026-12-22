/** Tên từng bước, đặt theo tình huống để người chơi biết mình đang ở đâu trong câu chuyện. */
export const STEP_TITLE: Record<string, string> = {
  brief: 'Nhận việc',
  scan: 'Nhìn trước khi quyết',
  calc_online: 'Vy có soạn kịp không?',
  rank: 'Việc nào trước?',
  plan: 'Chia người, chia việc',
  twist_log: 'Nhật ký tủ mát',
  mai_talk: 'Cô Mai đang chờ',
  calc_promo: 'Khuyến mãi cứu được bao nhiêu?',
  kpi_conflict: 'Trả lời Hạnh',
  recall: '26 hộp đã về nhà khách',
  handover: 'Bàn giao ca',
  dataroom: 'Phòng dữ liệu',
  facts: 'Biết hay đoán?',
  calc_contribution: 'Mỗi đơn lãi hay lỗ?',
  calc_share: 'Lợi nhuận đi đâu?',
  twist_investor: 'Lời hứa 20.000 đơn',
  recommendation: 'Chốt khuyến nghị',
  defend: 'Quân không đồng ý',
};

/** Tình trạng ngắn hiện trên ghim sau khi người chơi đã xem chỗ đó, để cảnh nhắc lại áp lực trong ca. */
export const PLACE_STATUS: Record<string, string> = {
  chiller: 'Tủ mát 9°C', service: 'Cô Mai chờ từ 16:25', checkout: '14 khách chờ', dock: 'Xe đi lúc 16:50', online: '12 đơn, hẹn 17:30', kpi: 'Còn thiếu 42 triệu',
};

/** Tên rút gọn của từng khuyến nghị, hiện trên màn hình trình bày trong cảnh. */
export const SLIDE_TITLE: Record<string, string> = {
  flat_fee: 'Phí giao 10 nghìn', distance_fee: 'Phí cho đơn xa', near_only: 'Chỉ giao trong 3 km', batch: 'Gom chuyến',
  test_both: 'Thử song song', stop: 'Dừng giao nhận', price_war: 'Giảm giá 10%', machines: 'Mua thêm máy',
};
