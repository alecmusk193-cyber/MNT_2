import type { Sync } from '../engine/sync';
import { h } from './dom';

export interface CloudLink { sync: Sync; /** Các chỗ cần vẽ lại khi trạng thái đồng bộ đổi. */ views: Set<() => void> }

const clock = (at: number) => new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(at);

export function statusText(sync: Sync): string {
  const { user, phase, at, why } = sync.state;
  if (phase === 'error' || phase === 'offline') return why!;
  if (!user) return 'Chưa đăng nhập.';
  if (phase === 'ask') return 'Chưa đồng bộ, đang chờ bạn chọn.';
  if (phase === 'busy') return 'Đang đồng bộ…';
  return sync.waiting ? 'Có bài mới, sẽ gửi trong nửa phút.' : `Đã đồng bộ lúc ${clock(at)}.`;
}

/** Khung đăng nhập và đồng bộ. Tự vẽ lại cho tới khi rời khỏi trang. */
export function cloudBox({ sync, views }: CloudLink): HTMLElement {
  const box = h('section', { class: 'band', id: 'cloud' });
  const draw = () => {
    // Các khung cũ bị thay khi màn hình vẽ lại thì thôi theo dõi.
    if (box.childElementCount && !box.isConnected) { views.delete(draw); return; }
    const { user, phase } = sync.state, busy = phase === 'busy', key = document.activeElement instanceof HTMLElement && box.contains(document.activeElement) ? document.activeElement.id : '';
    box.replaceChildren(
      h('h3', {}, 'Tự đồng bộ bằng tài khoản Google'),
      h('p', {}, phase === 'ask' ? `Bạn vừa đăng nhập ${user}, khác với tài khoản lần trước trên máy này. Bài đang có trên máy sẽ được gộp vào tài khoản mới và không tách ra lại được. Nếu đó là bài của người khác, hãy đăng xuất.` : user ? `Đang dùng ${user}.` : 'Đăng nhập một lần trên mỗi máy, tiến trình sẽ tự theo bạn. Bài trên máy này được gộp vào tài khoản. Hai máy có hai lượt dở khác nhau của một bài thì game giữ cả hai cho bạn chọn.'),
      h('p', { class: 'fine', role: 'status', id: 'cloud-state' }, statusText(sync)),
      h('div', { class: 'row' }, ...(phase === 'ask'
        ? [h('button', { type: 'button', class: 'primary', id: 'cloud-join', onclick: () => void sync.join() }, 'Gộp vào tài khoản này'), h('button', { type: 'button', class: 'ghost', id: 'cloud-out', onclick: () => void sync.signOut() }, 'Đăng xuất')]
        : user
        ? [h('button', { type: 'button', class: 'ghost', id: 'cloud-now', disabled: busy, onclick: () => void sync.run() }, 'Đồng bộ ngay'), h('button', { type: 'button', class: 'ghost', id: 'cloud-out', onclick: () => void sync.signOut() }, 'Đăng xuất')]
        : [h('button', { type: 'button', class: 'primary', id: 'cloud-in', onclick: () => void sync.signIn() }, 'Đăng nhập bằng Google')])));
    if (key) box.querySelector<HTMLElement>(`#${key}`)?.focus();
  };
  draw();
  views.add(draw);
  return box;
}
