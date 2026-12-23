import { MISSIONS, SITTABLE } from '../content';
import type { Save } from '../engine/save';
import { mergeSaves, packCode, packFile, replaceSave, unpack } from '../engine/transfer';
import { cloudBox, type CloudLink } from './cloud';
import { h } from './dom';

const when = (at: number) => new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(at);

/** Xuất tiến trình ở máy này, hoặc gộp tiến trình của máy khác vào. "done" chạy sau khi đã gộp; trả về false khi trình duyệt không cho lưu. */
export function openTransfer(save: Save, cloud: CloudLink | undefined, done: () => boolean) {
  // Tệp là bản sao lưu, nên không mang theo lệnh xoá hết sang máy khác, và nhập lại được cả sau khi đã xoá.
  const mine = () => ({ ...save, wiped: 0, wipedBy: '', wipedHere: 0 }), merge = (from: Save) => mergeSaves(save, { ...from, wiped: save.wiped });
  const told = h('p', { class: 'fine', role: 'status', id: 'export-note' });
  const code = h('textarea', { id: 'export-code', rows: 3, readonly: true, hidden: true, 'aria-label': 'Mã tiến trình', onfocus: () => code.select() });
  const download = () => {
    const at = Date.now(), url = URL.createObjectURL(new Blob([packFile(mine(), at)], { type: 'application/json' })), d = new Date(at), two = (n: number) => String(n).padStart(2, '0');
    const link = h('a', { href: url, download: `mnt2-tien-trinh-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json` });
    box.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    told.textContent = 'Đã tạo tệp trong mục Tải xuống. Gửi tệp sang máy kia rồi nhập ở bước 2. Nếu không thấy tệp, hãy dùng mã.';
  };
  const copy = async () => {
    code.value = await packCode(mine(), Date.now());
    code.hidden = false;
    try { await navigator.clipboard.writeText(code.value); told.textContent = 'Đã chép mã. Gửi mã sang máy kia rồi dán ở bước 2.'; } catch { code.focus(); code.select(); told.textContent = 'Trình duyệt không cho tự chép. Mã đã được chọn sẵn, bạn hãy bấm chép.'; }
  };

  const paste = h('textarea', { id: 'import-code', rows: 3, 'aria-label': 'Dán mã tiến trình', placeholder: 'Dán mã vào đây', oninput: () => preview.replaceChildren() });
  const preview = h('div', { id: 'import-preview', role: 'status' });
  const say = (text: string, cls = 'fine') => preview.replaceChildren(h('p', { class: cls }, text));
  // Chọn tệp khác trong lúc tệp trước còn đang đọc thì chỉ tính lần sau.
  let turn = 0;
  const read = async (text: string) => {
    const mine = ++turn, r = await unpack(text, MISSIONS, SITTABLE);
    if (mine !== turn) return;
    if (!r.ok) { say(`${r.why} Tiến trình trên máy này vẫn giữ nguyên.`, 'import-bad'); return; }
    const { added: a, clashes, nothing, changed } = merge(r.save), from = r.at ? `Tiến trình xuất lúc ${when(r.at)}. ` : '';
    const skipped = r.skipped > 0 && h('p', { class: 'fine' }, `${r.skipped} mục không đọc được vì đã hỏng hoặc đến từ bản game khác, nên sẽ bỏ qua.`);
    if (!changed) { preview.replaceChildren(...[h('p', {}, `${from}Máy này đã có đủ, không có gì mới để thêm.`), skipped].filter((x) => x instanceof Node)); return; }
    const list = [
      a.attempts && `${a.attempts} lượt chơi nhiệm vụ`, a.exams && `${a.exams} lượt làm đề trong Phòng thi`, a.best && `Điểm cao nhất mới ở ${a.best} nhiệm vụ`, a.going && `${a.going} bài đang làm dở, để làm tiếp ở máy này`,
      a.reviews && `Lời giải của ${a.reviews} bài đã xong`, a.drills && `Kết quả của ${a.drills} bộ luyện nhanh`, a.settings && 'Cài đặt cỡ chữ, âm thanh và mẹo',
    ].filter((x): x is string => !!x);
    preview.replaceChildren(...[
      ...(nothing ? [h('p', {}, `${from}Máy này đã có các bài đó. Gộp vào sẽ bổ sung phần còn thiếu, như câu trả lời của bài làm dở.`)]
        : [h('p', {}, h('b', {}, `${from}Sẽ thêm vào máy này:`)), h('ul', {}, list.map((t) => h('li', {}, t)))]), skipped,
      clashes > 0 && h('p', { class: 'fine' }, `${clashes} bài có hai lượt dở khác nhau: game giữ cả hai, bạn chọn ở trang chủ.`),
      h('p', { class: 'fine' }, 'Kết quả đang có trên máy này không bị xoá.'),
      h('button', { type: 'button', class: 'primary', id: 'import-apply', onclick: () => {
        // Gộp với bản lưu tại lúc bấm, vì đồng hồ có thể vừa ghi thêm.
        replaceSave(save, merge(r.save).save);
        paste.value = '';
        say(done() ? 'Đã gộp xong. Tiến trình của máy kia giờ có ở đây.' : 'Đã gộp nhưng trình duyệt đang chặn lưu, nên tiến trình sẽ mất khi đóng trang.', 'import-ok');
      } }, 'Gộp vào máy này'),
    ].filter((x) => x instanceof Node));
    preview.scrollIntoView({ block: 'nearest' });
  };
  const file = h('input', { type: 'file', id: 'import-file', accept: '.json,.txt,application/json,text/plain', onchange: async () => {
    const f = file.files?.[0];
    if (!f) return;
    paste.value = '';
    try { if (f.size > 8_000_000) say('Tệp này quá lớn, không phải tệp tiến trình của game. Tiến trình trên máy này vẫn giữ nguyên.', 'import-bad'); else await read(await f.text()); } catch { say('Không mở được tệp này. Tiến trình trên máy này vẫn giữ nguyên.', 'import-bad'); }
    file.value = '';
  } });

  const box = h('dialog', { class: 'dialog dialog-wide', 'aria-labelledby': 'transfer-title' },
    h('h2', { id: 'transfer-title' }, 'Chuyển tiến trình sang máy khác'),
    cloud ? cloudBox(cloud) : h('p', {}, 'Tiến trình chỉ lưu trong trình duyệt này. Máy khác hoặc trình duyệt khác không tự thấy, và xoá dữ liệu trình duyệt thì mất.'),
    cloud && h('p', {}, 'Không muốn đăng nhập thì chuyển bằng tệp hoặc mã:'),
    h('p', { class: 'fine' }, 'Trên iPhone, game mở từ màn hình chính có chỗ lưu riêng, tách khỏi Safari. Nếu đã chơi trong Safari thì chép mã ở đó, rồi dán vào game ở màn hình chính.'),
    h('section', { class: 'band' }, h('h3', {}, '1. Ở máy đang có tiến trình'),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', id: 'export-file', onclick: download }, 'Tải tệp'), h('button', { type: 'button', class: 'ghost', id: 'export-copy', onclick: () => void copy() }, 'Chép mã')), code, told),
    h('section', { class: 'band' }, h('h3', {}, '2. Ở máy muốn chuyển sang'), h('label', { class: 'file-pick' }, h('span', {}, 'Chọn tệp đã tải'), file),
      paste, h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', id: 'import-read', onclick: () => void read(paste.value) }, 'Đọc mã')), preview),
    h('button', { type: 'button', class: 'ghost', id: 'transfer-close', onclick: () => box.close() }, 'Đóng'));
  box.addEventListener('close', () => { turn++; box.remove(); });
  document.body.append(box);
  box.showModal();
}
