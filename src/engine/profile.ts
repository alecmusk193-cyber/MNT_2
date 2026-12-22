import type { Save } from './save';
import type { Mission } from './types';

export type SkillId = 'frame' | 'prioritise' | 'numbers' | 'evidence' | 'adapt' | 'conclude';

export const SKILLS: { id: SkillId; name: string; about: string; drill?: string; criteria: string[] }[] = [
  { id: 'frame', name: 'Nắm đề và tìm thông tin', about: 'Hỏi đúng câu, xem đúng chỗ trước khi quyết.', criteria: ['situation', 'clarify', 'data'] },
  { id: 'prioritise', name: 'Xếp ưu tiên và chia việc', about: 'Việc nào để trễ thì có người bị hại, ai làm được gì.', drill: 'priority', criteria: ['priority', 'delegate', 'kpi_customer'] },
  { id: 'numbers', name: 'Tính và đọc con số', about: 'Tính đúng rồi nói được con số đó đổi quyết định nào.', drill: 'math', criteria: ['numbers'] },
  { id: 'evidence', name: 'Tách sự thật khỏi phỏng đoán', about: 'Biết điều gì đã được chứng minh, điều gì chưa.', drill: 'fact', criteria: ['fact'] },
  { id: 'adapt', name: 'Phản ứng khi tình hình đổi', about: 'Gắn tin mới vào kế hoạch, không bám cách cũ.', criteria: ['customer', 'adapt', 'defend'] },
  { id: 'conclude', name: 'Kết luận có bằng chứng', about: 'Chốt, nêu bằng chứng, nói rõ chỗ chưa chắc.', criteria: ['report', 'recommend'] },
];

export interface SkillScore { id: SkillId; name: string; about: string; percent: number | null; /** Nhiệm vụ còn nhiều điểm để lấy nhất cho kỹ năng này. */ mission?: Mission; drill?: string }

/** Tính từ lượt gần nhất của mỗi nhiệm vụ, để hồ sơ phản ánh hiện tại chứ không phải lần đầu. */
export function profile(save: Save, missions: Mission[]): SkillScore[] {
  const latest = missions.map((m) => ({ m, a: save.history.filter((h) => h.mission === m.id).at(-1) }));
  return SKILLS.map((k) => {
    let points = 0, max = 0, mission: Mission | undefined, room = -1;
    for (const { m, a } of latest) {
      const cs = m.criteria.filter((c) => k.criteria.includes(c.id));
      const top = cs.reduce((t, c) => t + c.max, 0);
      if (!top) continue;
      const got = a ? cs.reduce((t, c) => t + (a.criteria[c.id] ?? 0), 0) : 0;
      if (a) { points += got; max += top; }
      // Nhiệm vụ chưa chơi được gợi ý sau nhiệm vụ đã chơi mà còn mất điểm, nhưng trước nhiệm vụ đã trọn điểm.
      const gap = !a ? 0.5 : got < top ? 1 + top - got : 0;
      if (gap > room) { room = gap; mission = m; }
    }
    return { id: k.id, name: k.name, about: k.about, drill: k.drill, percent: max ? Math.round((points / max) * 100) : null, mission };
  });
}

/** Từ mức này mới gọi là điểm mạnh. */
export const STRONG = 0.6;
const ENOUGH = 90;

/** Chưa có số thì null. Không khen khi điểm còn thấp, không bịa điểm yếu khi mọi thứ đều tốt. */
export function standouts(scores: SkillScore[]): { best?: SkillScore; weak?: SkillScore } | null {
  const known = scores.filter((s) => s.percent !== null).sort((a, b) => b.percent! - a.percent!);
  if (!known.length) return null;
  const weak = known[known.length - 1];
  return { best: known[0].percent! >= STRONG * 100 ? known[0] : undefined, weak: weak.percent! < ENOUGH ? weak : undefined };
}
