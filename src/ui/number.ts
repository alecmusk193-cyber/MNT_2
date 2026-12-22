/** Nhận cả dấu phẩy lẫn dấu chấm thập phân; trả về null khi không phải số. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace('−', '-').replace(',', '.').replace(/\s|%/g, '');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}
