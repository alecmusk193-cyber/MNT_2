/** Tính một biểu thức gồm số, + - × ÷ và ngoặc. Trả về null khi biểu thức chưa trọn. */
export function calculate(text: string): number | null {
  const src = text.replace(/[×x]/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.').replace(/\s/g, '');
  let i = 0;
  const number = (): number => {
    if (src[i] === '-') { i++; return -number(); }
    if (src[i] === '(') { i++; const v = sum(); if (src[i++] !== ')') throw 0; return v; }
    const m = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (!m) throw 0;
    i += m[0].length;
    return Number(m[0]);
  };
  const product = (): number => {
    let v = number();
    while (src[i] === '*' || src[i] === '/') v = src[i++] === '*' ? v * number() : v / number();
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (src[i] === '+' || src[i] === '-') v = src[i++] === '+' ? v + product() : v - product();
    return v;
  };
  try { const v = sum(); return i === src.length && Number.isFinite(v) ? +v.toPrecision(12) : null; } catch { return null; }
}
