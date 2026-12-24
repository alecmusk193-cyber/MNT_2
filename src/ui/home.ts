import { DRILLS, EXAMS, MISSIONS, SITTABLE } from '../content';
import { profile, standouts, type SkillScore } from '../engine/profile';
import { itemsOf, type Save } from '../engine/save';
import type { Mission } from '../engine/types';
import type { SiteId } from '../world/layout';
import { cloudBox, type CloudLink } from './cloud';
import { h } from './dom';

const TRACKS: { site: SiteId; name: string; learn: string; start: string }[] = [{ site: 'mt', name: 'Management Trainee', learn: 'Luyện ưu tiên công việc, giao việc và ra quyết định.', start: 'Nhận ca' }, { site: 'consulting', name: 'Management Consulting', learn: 'Luyện phân tích dữ liệu, kiểm định giả thuyết và thuyết phục.', start: 'Nhận case' }];

export interface HomeActions {
  open(id: string, fresh: boolean): void;
  askRestart(id: string): void;
  drill(set: string): void;
  profile(): void;
  hall(): void;
  transfer(): void;
  /** Chọn giữa hai lượt dở của cùng một bài: lấy lượt từ máy khác, hoặc bỏ nó. */
  shelf(key: string, take: boolean): void;
  /** Có khi bản này đồng bộ được. */
  cloud?: CloudLink;
  home(): void;
}

function missionRow(save: Save, m: Mission, start: string, asking: string | null, o: HomeActions): HTMLElement {
  const run = save.runs[m.id], best = save.best[m.id];
  const going = run && !run.done && (run.index > 0 || Object.keys(run.answers).length > 0);
  return h('div', { class: 'mission', 'data-mission': m.id },
    h('h2', {}, m.title),
    h('p', {}, m.tagline),
    h('p', { class: 'mission-meta' }, `${m.durationMin.join(' đến ')} phút, ${m.steps.length} bước.${['', '', ' Khó hơn nhiệm vụ đầu.', ' Khó hơn hai nhiệm vụ trên.'][m.level ?? 1]}`, best !== undefined && ` Điểm cao nhất: ${best}/100.`),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'primary', 'data-key': `open-${m.id}`, onclick: () => o.open(m.id, !going) }, going ? `Tiếp tục ở bước ${run.index + 1}/${m.steps.length}` : run?.done ? 'Chơi lại' : start),
      going && h('button', { type: 'button', class: 'ghost', 'data-key': `again-${m.id}`, onclick: () => (asking === m.id ? o.open(m.id, true) : o.askRestart(m.id)) }, asking === m.id ? 'Bấm lần nữa để xoá bài đang làm' : 'Làm lại từ đầu'),
      run?.done && h('button', { type: 'button', class: 'ghost', 'data-key': `review-${m.id}`, onclick: () => o.open(m.id, false) }, 'Xem lại phản hồi')));
}

/** Hai lượt dở khác nhau của cùng một bài, gặp nhau khi gộp hai máy. */
function shelved(save: Save, o: HomeActions): HTMLElement[] {
  return Object.entries(save.shelf).map(([shelved, x]) => {
    const key = shelved.split('#')[0], id = key.slice(4), title = MISSIONS.find((m) => m.id === id)?.title ?? SITTABLE.find((e) => e.id === id)?.title ?? '', mine = itemsOf(save)[key], count = (y?: { answers: object }) => `${y ? Object.keys(y.answers).length : 0} câu`;
    return h('section', { class: 'band', 'data-shelf': shelved }, h('h2', {}, 'Bạn có hai lượt làm dở'), h('p', {}, `${title}: lượt đang giữ đã trả lời ${count(mine)}, lượt từ máy khác ${count(x)}. Chọn một lượt để làm tiếp, lượt kia sẽ bị bỏ.`),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', 'data-key': `keep-${shelved}`, onclick: () => o.shelf(shelved, false) }, `Giữ lượt ${count(mine)}`), h('button', { type: 'button', class: 'ghost', 'data-key': `take-${shelved}`, onclick: () => o.shelf(shelved, true) }, `Lấy lượt ${count(x)}`)));
  });
}

export function homeView(save: Save, asking: string | null, o: HomeActions): Node[] {
  const known = standouts(profile(save, MISSIONS));
  return [
    h('h1', { tabindex: '-1' }, 'Hôm nay bạn nhận ca hay nhận case?'),
    h('p', { class: 'lead' }, 'Thử sức với tình huống Management Trainee và Consulting. Tự ra quyết định, xem hậu quả và nhận góp ý về cách bạn suy nghĩ.'),
    ...shelved(save, o),
    h('section', { class: 'band band-hall', id: 'hall' }, h('h2', {}, 'Phòng thi'), h('p', {}, 'Ôn bài test tuyển dụng: đề có tính giờ, chấm điểm và lời giải từng câu.'),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', 'data-key': 'hall', onclick: () => o.hall() }, save.examHistory.length ? 'Vào phòng thi' : `Xem ${EXAMS.filter((e) => !e.base).length} đề`))),
    ...TRACKS.map((t) => h('article', { class: `ticket ticket-${t.site}`, id: `track-${t.site}` }, h('p', { class: 'ticket-track' }, t.name), h('p', { class: 'ticket-learn' }, t.learn),
      MISSIONS.filter((m) => m.site === t.site).map((m) => missionRow(save, m, t.start, asking, o)))),
    h('section', { class: 'band', id: 'drills' }, h('h2', {}, 'Luyện nhanh'), h('p', {}, 'Năm câu, khoảng hai phút. Câu nào sai sẽ được hỏi lại ở vòng sau.'),
      h('div', { class: 'row' }, DRILLS.sets.map((s) => h('button', { type: 'button', class: 'ghost', 'data-key': `drill-${s.id}`, title: s.about, onclick: () => o.drill(s.id) }, s.title)),
        h('button', { type: 'button', class: 'ghost', 'data-key': 'drill-mix', onclick: () => o.drill('mix') }, 'Trộn cả ba'))),
    h('section', { class: 'band' }, h('h2', {}, 'Hồ sơ kỹ năng'),
      h('p', {}, known ? summary(known) : 'Chơi xong một nhiệm vụ để biết mình mạnh và yếu ở đâu.'),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', 'data-key': 'profile', onclick: () => o.profile() }, 'Xem hồ sơ'))),
    h('section', { class: 'band', id: 'carry' }, h('h2', {}, 'Học trên nhiều máy'), o.cloud ? cloudBox(o.cloud) : h('p', {}, 'Tiến trình chỉ lưu trong trình duyệt này. Muốn học tiếp ở máy khác thì chuyển sang bằng tệp hoặc mã.'),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', 'data-key': 'transfer', onclick: () => o.transfer() }, 'Chuyển tiến trình sang máy khác')),
      !matchMedia('(display-mode: standalone)').matches && h('details', { class: 'basis' }, h('summary', {}, 'Thêm game vào màn hình chính điện thoại'),
        h('ul', {}, h('li', {}, h('b', {}, 'iPhone: '), 'mở trang này bằng Safari, bấm nút Chia sẻ, rồi chọn “Thêm vào MH chính”.'), h('li', {}, h('b', {}, 'Android: '), 'mở bằng Chrome, bấm nút ba chấm, rồi chọn “Thêm vào màn hình chính”.')))),
    h('p', { class: 'fine' }, 'Cửa hàng, nhân vật và số liệu đều là hư cấu.'),
  ];
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const summary = ({ best, weak }: { best?: SkillScore; weak?: SkillScore }) => [
  best && `Bạn đang mạnh nhất ở ${lower(best.name)}.`, weak ? `Nên luyện thêm ${lower(weak.name)}.` : 'Mọi kỹ năng đã chơi đều vững.',
].filter(Boolean).join(' ');

export function profileView(save: Save, o: HomeActions): Node[] {
  const scores = profile(save, MISSIONS), known = standouts(scores);
  const fresh = MISSIONS.find((m) => !save.history.some((a) => a.mission === m.id));
  const drillTitle = (id: string) => DRILLS.sets.find((s) => s.id === id)!.title;
  const advice = (s: SkillScore) => h('div', { class: 'row' },
    s.mission && h('button', { type: 'button', class: 'ghost', onclick: () => o.open(s.mission!.id, !!save.runs[s.mission!.id]?.done) }, `Chơi “${s.mission.title}”`),
    s.drill && h('button', { type: 'button', class: 'ghost', onclick: () => o.drill(s.drill!) }, `Luyện “${drillTitle(s.drill)}”`));
  return [
    h('h1', { tabindex: '-1' }, 'Hồ sơ kỹ năng'),
    h('p', { class: 'lead' }, known ? summary(known) : 'Chưa có đủ dữ liệu. Chơi xong một nhiệm vụ là hồ sơ bắt đầu có số.'),
    ...(known?.weak ? [h('section', { class: 'band' }, h('h2', {}, 'Nên làm gì tiếp'), h('p', {}, known.weak.about), advice(known.weak))]
      : known && fresh ? [h('section', { class: 'band' }, h('h2', {}, 'Nên làm gì tiếp'), h('p', {}, 'Thử một nhiệm vụ bạn chưa chơi.'), h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', onclick: () => o.open(fresh.id, false) }, `Chơi “${fresh.title}”`)))] : []),
    h('ul', { class: 'criteria' }, scores.map((s) => h('li', { class: s.percent === null ? 'is-empty' : '' },
      h('div', { class: 'crit-top' }, h('b', {}, s.name), h('span', {}, s.percent === null ? 'Chưa có' : `${s.percent}%`)),
      h('div', { class: 'meter' }, h('i', { style: `width:${s.percent ?? 0}%` })), h('p', {}, s.about)))),
    h('p', { class: 'fine' }, `Dựa trên ${new Set(save.history.map((a) => a.mission)).size}/${MISSIONS.length} nhiệm vụ đã chơi, lấy lượt gần nhất của mỗi nhiệm vụ. Lượt luyện lại từ giữa màn không tính vào đây.`),
    h('h2', {}, 'Luyện nhanh'),
    h('ul', { class: 'plain' }, DRILLS.sets.map((s) => { const d = save.drills[s.id]; return h('li', {}, h('b', {}, s.title), h('span', {}, d ? `Đúng ${d.right}/${d.seen} lượt trả lời${d.missed.length ? `, còn ${d.missed.length} câu cần hỏi lại` : ''}` : 'Chưa thử')); })),
    ...historyView(save, MISSIONS),
    h('div', { class: 'cta' }, h('button', { type: 'button', class: 'primary', onclick: () => o.home() }, 'Về phố')),
  ];
}

/** Các lượt đã chơi xong, mới nhất ở trên. */
export function historyView(save: Save, missions: Mission[]): Node[] {
  const rows = save.history.filter((a) => missions.some((m) => m.id === a.mission)).slice(-8).reverse();
  if (rows.length < (missions.length === 1 ? 2 : 1)) return [];
  const when = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return [
    h('h2', {}, 'Các lượt đã chơi'),
    h('ul', { class: 'history' }, rows.map((a) => h('li', {}, h('span', {}, a.at ? when.format(a.at) : 'Lượt trước đây'), missions.length > 1 && h('span', { class: 'history-name' }, missions.find((m) => m.id === a.mission)!.title),
      h('div', { class: 'meter' }, h('i', { style: `width:${a.total}%` })), h('b', {}, a.total)))),
  ];
}
