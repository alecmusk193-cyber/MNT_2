// Nét vẽ trên lưới 24. Cùng một biểu tượng dùng cho ghim trong cảnh và cho danh sách bên cạnh.
const PATHS: Record<string, string> = {
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  desk: 'M3 10h18M5 10v9M19 10v9M9 10V5h6v5',
  kpi: 'M4 4v16h16M8 16v-4M12 16V8M16 16v-6',
  chiller: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
  checkout: 'M3 5h3l2 10h10l2-7H7M9 19.5h.01M17 19.5h.01',
  service: 'M4 5h16v11h-9l-4 4v-4H4zM8 9h8M8 12h5',
  dock: 'M2 6h12v10H2zM14 10h4l4 3v3h-8M6 19a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3M18 19a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3',
  online: 'M4 8l8-4l8 4v9l-8 4l-8-4zM4 8l8 4l8-4M12 12v9',
  pnl: 'M4 4v16h16M7 9l4 4l3-3l5 6',
  orders: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
  competitor: 'M3 12V4h8l10 10l-7 7zM7.5 8.5h.01',
  delivery: 'M5 18a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5M19 18a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5M7.5 15.5H14L11 8H8M14 15.5L17 8h-2',
  survey: 'M5 4h14v16H5zM8 9l1.5 1.5L12 8M8 15l1.5 1.5L12 14M14.5 9.5H16M14.5 15.5H16',
  capacity: 'M5 3h14v18H5zM12 17a4 4 0 1 0 0-8a4 4 0 0 0 0 8M8 6h.01M11 6h.01',
  staff: 'M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7M3 20c0-4 2.5-6 6-6s6 2 6 6M16 11a3 3 0 0 0 0-6M17 14c2.5.5 4 2.5 4 6',
  clock: 'M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18M12 7v5l3.5 2',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  oneway: 'M4 12h15M13 6l6 6l-6 6',
  loop: 'M4 9h11a5 5 0 0 1 0 10H8M8 5L4 9l4 4',
  calc: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  shield: 'M12 3l7 3v5c0 5-3 8-7 10c-4-2-7-5-7-10V6zM9 12l2 2l4-4',
  minus: 'M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18M8 12h8',
  tick: 'M5 12.5l4.5 4.5L19 7.5', cross: 'M6 6l12 12M18 6L6 18', dash: 'M6 12h12', half: 'M5 9c3-3 5 3 7 0s4-3 7 0M5 16c3-3 5 3 7 0s4-3 7 0',
  plant: 'M12 21v-9M12 12C12 7 9 5 4 5c0 5 3 7 8 7M12 15c0-4 3-6 8-6c0 4-3 6-8 6M7 21h10',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5',
  start: 'M6 21V4h11l-2.5 4L17 12H6',
};
export const hasIcon = (id: string) => id in PATHS;

export function icon(id: string): SVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(svg.namespaceURI!, 'path');
  p.setAttribute('d', PATHS[id] ?? '');
  svg.append(p);
  return svg as SVGElement;
}
