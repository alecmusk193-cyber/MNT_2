/** Bỏ khoảng trắng và một dấu phần trăm ở cuối. */
const plain = (text: string) => text.replace('−', '-').replace(/\s/g, '').replace(/%$/, '');

/** Nhận cả dấu phẩy lẫn dấu chấm thập phân; trả về null khi không phải số. */
export function parseNumber(text: string): number | null {
  const t = plain(text).replace(',', '.'), v = /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  return Number.isFinite(v) ? v : null;
}

/** Như parseNumber, nhưng hiểu cả dấu ngăn hàng nghìn theo ngôn ngữ của đề: 1.200 là một nghìn hai trong đề tiếng Việt. */
export function parseLocal(text: string, lang: 'vi' | 'en'): number | null {
  const t = plain(text), g = lang === 'en' ? ',' : '.', d = lang === 'en' ? '.' : ',';
  const grouped = new RegExp(`^-?[1-9]\\d{0,2}(\\${g}\\d{3})+(\\${d}\\d+)?$`).test(t);
  return parseNumber(grouped ? t.split(g).join('') : t);
}
