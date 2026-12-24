import type { DrillBank } from '../engine/drill';
import { drillExams, practiceExam, type Exam } from '../engine/exam';
import type { Mission } from '../engine/types';
import { EXAM_RULES, EXHIBIT_SHORT, EXTRAS, FIGURES_PER_ROW } from './extras';
import dongCua from './consulting-dong-cua.json' with { type: 'json' };
import khachSan from './consulting-khach-san.json' with { type: 'json' };
import mayTrang from './consulting-may-trang.json' with { type: 'json' };
import drills from './luyen-nhanh.json' with { type: 'json' };
import donSai from './mt-don-sai.json' with { type: 'json' };
import hatNang from './mt-hat-nang.json' with { type: 'json' };
import khuyenMai from './mt-khuyen-mai.json' with { type: 'json' };
import bainTestGorilla from './thi/bain-testgorilla.json' with { type: 'json' };
import bainTestGorillaKho from './thi/bain-testgorilla-kho.json' with { type: 'json' };
import caseyKhoLanh from './thi/casey-kho-lanh.json' with { type: 'json' };
import caseyKhoLanhKho from './thi/casey-kho-lanh-kho.json' with { type: 'json' };
import solveDamLay from './thi/solve-dam-lay.json' with { type: 'json' };
import solveDamLayKho from './thi/solve-dam-lay-kho.json' with { type: 'json' };
import solveDao from './thi/solve-dao.json' with { type: 'json' };
import solveDaoKho from './thi/solve-dao-kho.json' with { type: 'json' };
import solveLab from './thi/solve-lab.json' with { type: 'json' };
import mtTongHop from './thi/mt-tong-hop.json' with { type: 'json' };
import mtTongHopKho from './thi/mt-tong-hop-kho.json' with { type: 'json' };
import mtHaiNhomKho from './thi/mt-hai-nhom-kho.json' with { type: 'json' };
import mtSuyLuanKho from './thi/mt-suy-luan-kho.json' with { type: 'json' };
import mtQuyLuatKho from './thi/mt-quy-luat-kho.json' with { type: 'json' };
import mtTimLoiKho from './thi/mt-tim-loi-kho.json' with { type: 'json' };
import mtTinhToanKho from './thi/mt-tinh-toan-kho.json' with { type: 'json' };
import lamQuen from './thi/lam-quen.json' with { type: 'json' };

/** Ghép nội dung case với phần dành cho cảnh. */
function prepare(raw: unknown): Mission {
  const m = raw as Mission;
  const x = EXTRAS[m.id] ?? {};
  return {
    ...m,
    world: [...(m.world ?? []), ...(x.world ?? [])],
    steps: m.steps.map((s) => ({ ...s, onStage: s.onStage ?? x.onStage?.[s.id], prop: x.props?.[s.id] })),
  };
}

export const MISSIONS: Mission[] = [hatNang, donSai, khuyenMai, mayTrang, khachSan, dongCua].map(prepare);
/** Đề trong phòng thi, theo thứ tự hiện ra. */
export const EXAMS = [lamQuen, mtTongHop, mtTongHopKho, mtHaiNhomKho, mtSuyLuanKho, mtQuyLuatKho, mtTimLoiKho, mtTinhToanKho, solveDamLay, solveDamLayKho, solveDao, solveDaoKho, solveLab, caseyKhoLanh, caseyKhoLanhKho, bainTestGorilla, bainTestGorillaKho].map((raw) => {
  const e = raw as unknown as Exam;
  // Mức cực khó theo cùng luật với đề gốc.
  return { ...e, ...EXAM_RULES[e.base ?? e.id], exhibits: e.exhibits.map((x) => ({ ...x, short: x.short ?? EXHIBIT_SHORT[`${e.id}.${x.id}`], perRow: FIGURES_PER_ROW[`${e.id}.${x.id}`] })) };
});
export const EXAM_PRACTICE = EXAMS.map(practiceExam);
export const EXAM_DRILLS = drillExams(EXAMS);
/** Mọi thứ mở được trong phòng thi. */
export const SITTABLE = [...EXAMS, ...EXAM_PRACTICE, ...EXAM_DRILLS];
export const DRILLS = drills as unknown as DrillBank;
