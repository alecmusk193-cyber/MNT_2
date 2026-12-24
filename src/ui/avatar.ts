const LOOK: Record<string, [skin: string, hair: string, top: string, back: string]> = {
  hanh: ['#e2a878', '#2a1c17', '#1d6f73', '#ffe3a1'], tu: ['#e2a878', '#2a1c17', '#e98a3a', '#cfe6e2'], loc: ['#c98a5c', '#1d6f73', '#e98a3a', '#cfe6e2'],
  vy: ['#e2a878', '#3b2219', '#2f8f5b', '#cfe6e2'], mai: ['#e2a878', '#6c6662', '#8b5fa8', '#f3d9d3'], khoa: ['#c98a5c', '#24507c', '#3f7fc1', '#dbe5ef'], duy: ['#cf9566', '#1b1412', '#5f7d3a', '#e6edd5'],
  diep: ['#e2a878', '#241814', '#c9d3e6', '#40528f'], quan: ['#cf9566', '#1b1412', '#2c4aa0', '#dbe5ef'], nam: ['#e2a878', '#2c1e18', '#7f90ad', '#dbe5ef'], linh: ['#e2a878', '#3a2019', '#e8705f', '#fbdcd6'],
};

/** Chân dung cùng màu áo và tóc với nhân vật trong cảnh. */
export function avatar(id: string): SVGElement {
  const [skin, hair, top, back] = LOOK[id] ?? LOOK.tu;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('class', 'avatar');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<rect width="48" height="48" rx="14" fill="${back}"/><path d="M8 48c0-11 7-16 16-16s16 5 16 16z" fill="${top}"/><circle cx="24" cy="20" r="12" fill="${hair}"/><ellipse cx="24" cy="23" rx="9.5" ry="9.5" fill="${skin}"/><circle cx="20.5" cy="23" r="1.4" fill="#22201f"/><circle cx="27.5" cy="23" r="1.4" fill="#22201f"/><path d="M21 27.5q3 2.2 6 0" stroke="#22201f" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
  return svg;
}
