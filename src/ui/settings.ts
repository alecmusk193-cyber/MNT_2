import type { Save } from '../engine/save';
import { h } from './dom';

export interface SettingsActions { change(): void; toggleView: (() => void) | null; viewLabel: string; transfer(): void; erase(): void; synced: boolean }

/** Hộp cài đặt. Mọi thay đổi có tác dụng ngay, không cần nút lưu. */
export function openSettings(save: Save, o: SettingsActions) {
  const s = save.settings;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const check = (label: string, note: string, on: boolean, set: (v: boolean) => void, id: string) => h('label', { class: 'switch' },
    h('input', { type: 'checkbox', checked: on, id, onchange: (e: Event) => { set((e.target as HTMLInputElement).checked); o.change(); } }), h('span', {}, label, h('small', {}, note)));
  let sure = false;
  const warn = o.synced ? 'Bấm lần nữa để xoá cả trên máy này lẫn trong tài khoản. Máy khác còn bản của nó và sẽ gửi lên lại' : 'Bấm lần nữa để xoá hết, không lấy lại được';
  const erase = h('button', { type: 'button', class: 'ghost danger', id: 'erase', onclick: () => { if (sure) { box.close(); o.erase(); } else { sure = true; erase.textContent = warn; } } }, 'Xoá toàn bộ bài làm');
  const box = h('dialog', { class: 'dialog', 'aria-labelledby': 'settings-title' },
    h('h2', { id: 'settings-title' }, 'Cài đặt'),
    h('fieldset', { class: 'sizes' }, h('legend', {}, 'Cỡ chữ'), (['Vừa', 'Lớn', 'Rất lớn'] as const).map((t, i) => h('label', { class: 'bin' },
      h('input', { type: 'radio', name: 'text-size', id: `text-${i}`, checked: s.text === i, onchange: () => { s.text = i as 0 | 1 | 2; o.change(); } }), h('span', {}, t)))),
    check('Âm thanh', 'Tiếng báo ngắn khi chốt và khi có tin mới.', s.sound, (v) => (s.sound = v), 'set-sound'),
    check('Giảm chuyển động', 'Máy quay và nhân vật đứng yên, chỉ đổi trạng thái.', s.calm ?? still, (v) => (s.calm = v), 'set-calm'),
    check('Hiện mẹo', 'Mỗi kiểu bước có một mẹo ngắn ở lần đầu.', !s.tipsOff, (v) => { s.tipsOff = !v; if (v) s.tips = []; }, 'set-tips'),
    h('p', { class: 'fine keys' }, 'Phím tắt trên máy tính: 1 đến 9 để chọn, Enter để chốt.'),
    o.toggleView && h('button', { type: 'button', class: 'ghost', onclick: () => { box.close(); o.toggleView!(); } }, o.viewLabel),
    h('button', { type: 'button', class: 'ghost', id: 'transfer', onclick: () => { box.close(); o.transfer(); } }, 'Chuyển tiến trình sang máy khác'),
    erase,
    h('button', { type: 'button', class: 'primary', id: 'settings-close', onclick: () => box.close() }, 'Xong'));
  box.addEventListener('close', () => box.remove());
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
  document.body.append(box);
  box.showModal();
}
