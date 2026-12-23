// Tự đồng bộ: gộp bản trên máy với bản trên đám mây. Chỗ lưu thật nằm sau Cloud, nên phần này thử được mà không cần mạng.

import type { Exam } from './exam';
import type { Save } from './save';
import { isBlank, mergeSaves, packCode, progress as content, unpack } from './transfer';
import type { Mission } from './types';

export interface Cloud {
  /** Gọi lại mỗi khi đăng nhập hoặc đăng xuất. */
  watch(on: (name: string | null, id?: string) => void): void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /** Đọc rồi ghi trong một giao dịch, để hai máy ghi cùng lúc không đè nhau. Trả về null thì không ghi. */
  update(change: (code: string | null) => Promise<string | null>): Promise<void>;
}
export type SyncState = { user: string | null; /** ask: tài khoản khác với lần trước, chờ người chơi đồng ý gộp bài trên máy này. */ phase: 'off' | 'ask' | 'busy' | 'ok' | 'offline' | 'error'; at: number; why?: string };

/** Lượt luyện từ giữa màn và chỗ đang mở chỉ thuộc về từng máy, nên không gửi đi. */
const shared = (s: Save): Save => ({ ...structuredClone(s), practice: undefined, practising: undefined, active: undefined, sitting: undefined, wipedHere: 0, wipedBy: '' });

export class Sync {
  state: SyncState = { user: null, phase: 'off', at: 0 };
  private sent = '';
  private running: Promise<void> | null = null;
  private again = false;
  /** Mã của tài khoản đang đăng nhập. */
  private id = '';
  /** Đã thấy bài mới của máy khác nhưng chưa nhận được vì đang làm dở. */
  private owed = false;

  constructor(private cloud: Cloud, private o: { save: () => Save; missions: Mission[]; exams: Exam[]; /** Nhận bản đã gộp thêm từ máy khác. Trả về false khi đang làm dở, lần sau sẽ thử lại. */ receive(from: Save): boolean; changed(): void; now(): number; /** Số của bản game này, bản sau lớn hơn. */ build: number }) {
    cloud.watch((user, id = '') => {
      const s = this.o.save();
      this.sent = ''; this.owed = false; this.id = id;
      const ask = !!user && !!s.wipedBy && s.wipedBy !== id && !isBlank(s);
      this.set({ user, phase: !user ? 'off' : ask ? 'ask' : 'busy', at: 0 });
      if (user && !ask) void this.join();
    });
  }

  /** Dùng tài khoản vừa đăng nhập cho máy này, và gộp bài đang có vào đó. */
  join(): Promise<void> {
    const s = this.o.save();
    // Lệnh xoá hết chỉ có nghĩa với tài khoản đã xoá.
    if (s.wipedBy !== this.id) { s.wiped = 0; s.wipedBy = this.id; }
    if (this.state.phase === 'ask') this.set({ ...this.state, phase: 'busy' });
    return this.run();
  }

  private set(s: SyncState) { this.state = s; this.o.changed(); }

  /** Đã đăng nhập và máy này đang dùng chung bài với tài khoản đó. */
  get linked() { return !!this.state.user && this.state.phase !== 'ask'; }

  /** Có gì mới trên máy này mà chưa gửi. */
  get waiting() { return this.linked && (this.owed || content(this.o.save()) !== this.sent); }

  async signIn() { try { await this.cloud.signIn(); } catch (e) { this.set({ ...this.state, phase: 'error', why: reason(e) }); } }
  signOut() { return this.cloud.signOut(); }

  /** Lấy bản trên đám mây, gộp hai chiều. Đang chạy mà gọi thêm thì chạy lại một lần sau đó. */
  run(): Promise<void> {
    if (!this.linked) return Promise.resolve();
    if (this.running) { this.again = true; return this.running; }
    this.running = (async () => { do { this.again = false; await this.once(); } while (this.again && this.linked); })().finally(() => { this.running = null; });
    return this.running;
  }

  private async once() {
    const user = this.state.user, pack = (s: Save) => packCode(s, this.o.now(), this.o.build);
    this.set({ ...this.state, phase: 'busy' });
    try {
      let got: Save | null = null, mine = shared(this.o.save());
      await this.cloud.update(async (code) => {
        // Giao dịch có thể chạy lại, nên lần nào cũng tính từ đầu.
        got = null;
        mine = shared(this.o.save());
        if (code === null) return pack(mine);
        const r = await unpack(code, this.o.missions, this.o.exams);
        if (!r.ok) { if (r.blank && !(r.skipped && (r.build ?? 0) > this.o.build)) return pack(mine); throw new Error('unreadable'); }
        // Bản game mới hơn đã ghi thứ mà bản này không hiểu: để nguyên, tránh đè mất dữ liệu mới.
        // Ngược lại là nội dung cũ đã bị bỏ khỏi game, nên bỏ qua những mục đó và gộp phần còn lại.
        if (r.skipped && r.build > this.o.build) throw new Error('unreadable');
        got = r.save;
        const all = mergeSaves(r.save, mine).save;
        return content(all) === content(r.save) && !r.skipped ? null : pack(all);
      });
      if (this.state.user !== user) return;
      this.sent = content(mine);
      this.owed = false;
      if (got && mergeSaves(this.o.save(), got).changed) {
        // Bài đổi trong lúc chờ mạng thì chưa được gửi, nên không ghi nhận là đã gửi.
        const same = content(this.o.save()) === this.sent;
        if (!this.o.receive(got)) this.owed = true; else if (same) this.sent = content(this.o.save());
      }
      this.set({ user, phase: 'ok', at: this.o.now() });
    } catch (e) { if (this.state.user === user) this.set({ ...this.state, phase: isOffline(e) ? 'offline' : 'error', why: reason(e) }); }
  }

  /** Người chơi xoá hết bài làm: xoá cả bản trên đám mây, nếu không lần sau nó lại quay về. */
  async erase(): Promise<boolean> {
    // Chưa đồng ý gộp thì không được đụng vào bản của tài khoản mới; máy đã trống nên giờ chỉ còn nhận về.
    if (this.state.phase === 'ask') { await this.join(); return true; }
    if (!this.state.user) return true;
    const { id } = this;
    await this.running;
    // Đổi tài khoản trong lúc chờ thì lệnh xoá không được rơi vào tài khoản mới.
    if (this.id !== id || !this.linked) return false;
    this.owed = false;
    try { await this.cloud.update(() => packCode(shared(this.o.save()), this.o.now(), this.o.build)); this.sent = content(this.o.save()); return true; } catch (e) { this.set({ ...this.state, phase: 'error', why: reason(e) }); return false; }
  }
}

const codeOf = (e: unknown) => (typeof e === 'object' && e !== null && 'code' in e ? String(e.code) : e instanceof Error ? e.message : '');
const isOffline = (e: unknown) => globalThis.navigator?.onLine === false || /unavailable|network|offline|Failed to fetch/i.test(codeOf(e));
function reason(e: unknown): string {
  const c = codeOf(e);
  if (/popup-closed|cancelled-popup/.test(c)) return 'Bạn đã đóng cửa sổ đăng nhập.';
  if (/popup-blocked/.test(c)) return 'Trình duyệt chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi thử lại.';
  if (/unauthorized-domain/.test(c)) return 'Địa chỉ trang này chưa có trong danh sách Authorized domains của Firebase.';
  if (/operation-not-allowed|configuration-not-found/.test(c)) return 'Dự án Firebase chưa bật đăng nhập Google.';
  if (/permission-denied/.test(c)) return 'Quy tắc bảo mật của Firestore đang chặn. Hãy kiểm tra lại bước dán quy tắc.';
  if (/resource-exhausted/.test(c)) return 'Đã hết hạn mức miễn phí hôm nay. Bài làm vẫn lưu trên máy này.';
  if (c === 'unreadable') return 'Bản trên đám mây đến từ bản game khác. Hãy tải lại trang để có bản game mới nhất.';
  if (isOffline(e)) return 'Đang mất mạng. Bài làm vẫn lưu trên máy này và sẽ gộp khi có mạng.';
  return `Chưa đồng bộ được${c ? ` (${c})` : ''}. Bài làm vẫn lưu trên máy này.`;
}
