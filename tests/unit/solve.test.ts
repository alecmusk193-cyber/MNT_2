import { describe, expect, it } from 'vitest';
import { EXAMS, SITTABLE } from '../../src/content';
import { advance, currentId, goNext, gradeExam, isAnswered, newSitting, questionOf, readSitting, reportOf, skipQuestion, type ChartQ, type ExamAnswer, type FillQ, type PartsQ, type SiteAnswer, type SiteQ } from '../../src/engine/exam';
import { bestFrom, bestPool, focusIssues, sitePool, siteReady, siteScore, siteSteps } from '../../src/engine/site';
import { dropNote, factsOf, isStudy, missedFacts, moveNote, noteFact, noteResult, stateOf, strayNotes, toStage } from '../../src/engine/study';
import { perfect } from '../perfect';

const DL = EXAMS.find((e) => e.id === 'solve-dam-lay')!, DAO = EXAMS.find((e) => e.id === 'solve-dao')!;
const sites = EXAMS.flatMap((e) => e.sections.flatMap((s) => s.questions)).filter((q): q is SiteQ => q.kind === 'site');
const studies = EXAMS.flatMap((e) => e.sections.filter(isStudy).map((sec) => ({ e, sec })));
const start = (e: typeof DL) => { const s = newSitting(e, () => 0.3); s.phase = 'questions'; return s; };

describe('chọn thẻ cho địa điểm', () => {
  it.each(sites.map((q) => [q.name, q] as const))('%s: đáp án khớp với kết quả thử mọi cách', (_, q) => {
    const best = bestPool(q), pool = sitePool(q, q.bestPath.rounds);
    expect(Math.round(best.score * 100)).toBe(q.bestScore);
    expect(Math.round(siteScore(q, pool, q.bestPath.picks) * 100)).toBe(q.bestScore);
    expect(pool).toHaveLength(10);
    expect(Object.keys(q.sort.answer).sort()).toEqual(q.sort.items.map((i) => i.id).sort());
    expect(q.sort.items).toHaveLength(10);
    expect(Object.values(q.sort.answer).includes('next')).toBe(!!q.sort.next);
    expect(q.profile.best.every((b) => [...q.attrs, ...q.traits].includes(b))).toBe(true);
    expect([...q.profile.accept].sort()).toEqual([...q.goals.map((g) => g.stat), q.needTag, q.avoidTag].sort());
    expect(focusIssues(q, perfect(q) as SiteAnswer)).toEqual({ off: [], ranges: [] });
    expect(focusIssues(q, { ...(perfect(q) as SiteAnswer), focus: [q.goals[0].stat, 'x'], ranges: { [q.goals[0].stat]: [1, 10] } })).toEqual({ off: ['x'], ranges: [q.goals[0]] });
    const ids = [...q.sort.items, ...q.pool.given, ...q.pool.rounds.flat()].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(bestFrom(q, pool).score).toBeGreaterThanOrEqual(best.score);
  });

  it('phải xong từng bước mới sang bước sau, và chỉ bước cuối có điểm', () => {
    const s = start(DL), q = questionOf(DL, currentId(s)) as SiteQ, full = perfect(q) as SiteAnswer;
    goNext(DL, s);
    expect((s.answers[q.id] as SiteAnswer).step).toBe(0);
    for (let step = 0; step < siteSteps(q); step++) {
      s.answers[q.id] = { ...full, step };
      expect(siteReady(q, s.answers[q.id] as SiteAnswer)).toBe(true);
      expect(isAnswered(q, s.answers[q.id])).toBe(step === siteSteps(q) - 1);
      if (step < siteSteps(q) - 1) { expect(gradeExam(q, s.answers[q.id]).got).toBe(0); goNext(DL, s); expect((s.answers[q.id] as SiteAnswer).step).toBe(step + 1); }
    }
    goNext(DL, s);
    expect(s.at).toBe(1);
  });

  it('bỏ một địa điểm thì sang nơi kế tiếp, mất điểm nhưng còn các bước đã làm', () => {
    const s = start(DL), q = questionOf(DL, currentId(s)) as SiteQ;
    s.answers[q.id] = { ...(perfect(q) as SiteAnswer), step: 6 };
    skipQuestion(DL, s);
    expect(s.at).toBe(1);
    expect(gradeExam(q, s.answers[q.id])).toEqual({ got: 0, mark: 'blank' });
    expect((s.answers[q.id] as SiteAnswer).focus).toHaveLength(2);
    expect(readSitting(DL, JSON.parse(JSON.stringify(s)))).toEqual(s);
    (s.answers[q.id] as SiteAnswer).pool[0] = 'khong-co';
    expect(readSitting(DL, JSON.parse(JSON.stringify(s)))).toBeNull();
  });

  it('bản luyện vẫn đi từng bước, và không lẫn vào bài luyện theo dạng', () => {
    expect(SITTABLE.find((e) => e.id === 'tap:solve-dam-lay')!.sections[0].navigation).toBe('forward');
    expect(SITTABLE.filter((e) => e.id.startsWith('luyen:')).flatMap((e) => e.sections[0].questions).some((q) => q.kind === 'site')).toBe(false);
  });
});

describe('phần nghiên cứu', () => {
  it.each(studies.map((x) => [x.e.id, x] as const))('%s: mỗi dữ kiện có đúng một chỗ để bấm, giá trị khớp với bảng', (_, { e, sec }) => {
    for (const b of sec.study.blocks) {
      const marks = (b.text ?? []).flatMap((t) => [...t.matchAll(/\{\{(.+?)\}\}/g)].map((m) => m[1])), table = e.exhibits.find((x) => x.id === b.exhibit)?.table;
      for (const m of marks) expect(b.facts.map((f) => f.id)).toContain(m);
      for (const f of b.facts) {
        expect(marks.filter((m) => m === f.id).length + Number(!!f.cell), f.id).toBe(1);
        if (f.cell) { const shown = table?.rows[f.cell[0]][f.cell[1]]; expect(typeof shown === 'number' ? shown : Number(String(shown).replace(/[^\d.-]/g, '')), f.id).toBe(f.value); }
      }
    }
    const { analysis, report, cases } = sec.phases, ids = sec.questions.map((q) => q.id);
    expect([...analysis, ...report, ...cases]).toEqual(ids);
    expect(new Set(factsOf(sec).map((f) => f.id)).size).toBe(factsOf(sec).length);
    if (sec.pace) expect(sec.pace.reduce((a, b) => a + b, 0)).toBe(sec.minutes);
  });

  it('đi lại được giữa tài liệu và phân tích, mở báo cáo rồi thì không', () => {
    const s = start(DAO), sec = DAO.sections[0];
    if (!isStudy(sec)) throw new Error();
    const at = () => stateOf(s, sec).stage;
    expect(toStage(s, sec, 'cases')).toBe(false);
    goNext(DAO, s); expect(at()).toBe('analysis');
    expect(toStage(s, sec, 'investigate')).toBe(true);
    goNext(DAO, s); goNext(DAO, s); expect(at()).toBe('report');
    expect(toStage(s, sec, 'analysis')).toBe(false);
    goNext(DAO, s); expect(at()).toBe('cases');
    expect(currentId(s)).toBe(sec.phases.cases[0]);
    for (const id of sec.phases.cases) { expect(currentId(s)).toBe(id); goNext(DAO, s); }
    expect(s.phase).toBe('done');
  });

  it('thời gian ba bước đầu không gán cho câu nào, hết giờ thì giữ phần đã làm', () => {
    const e = { ...DAO, loseUnsent: true }, s = start(e), sec = e.sections[0];
    if (!isStudy(sec)) throw new Error();
    const [first] = sec.phases.analysis;
    advance(e, s, 60_000);
    expect(reportOf(e, s).rows.every((r) => r.seconds === 0)).toBe(true);
    goNext(e, s);
    s.answers[first] = perfect(questionOf(e, first));
    advance(e, s, 40 * 60_000);
    expect(s.phase).toBe('done');
    expect(reportOf(e, s).got).toBe(1);
  });

  it('sổ ghi: thêm một lần, xếp lại, xoá, và chỉ ra dữ kiện thiếu', () => {
    const s = start(DAO), sec = DAO.sections[0];
    if (!isStudy(sec)) throw new Error();
    const st = stateOf(s, sec), need = factsOf(sec).filter((f) => f.needed), extra = factsOf(sec).find((f) => !f.needed)!;
    noteFact(st, need[0]); noteFact(st, need[0]); noteFact(st, extra); noteResult(st, '', 480); noteResult(st, 'Tổng', 5);
    expect(st.journal.map((x) => x.label)).toEqual([need[0].label, extra.label, 'Kết quả 1', 'Tổng']);
    moveNote(st, 'tinh-2', 0); moveNote(st, 'tinh-2', -1);
    expect(st.journal[0].id).toBe('tinh-2');
    dropNote(st, 'tinh-1');
    expect(missedFacts(s, sec)).toHaveLength(need.length - 1);
    expect(strayNotes(s, sec).map((f) => f.id)).toEqual([extra.id]);
    expect(readSitting(DAO, JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(readSitting(DAO, { ...s, study: { [sec.id]: { stage: 'x', journal: [] } } })).toBeNull();
  });
});

describe('dạng câu nhiều ý', () => {
  const base = { id: 'q', type: 't', text: '{{a}} và {{b}}', explain: '' };
  it('câu nhiều ý tính trung bình, làm dở vẫn có điểm phần đã làm', () => {
    const q = DAO.sections[0].questions.find((x): x is PartsQ => x.kind === 'parts')!, a = perfect(q) as { kind: 'parts'; parts: Record<string, ExamAnswer> }, [p] = q.parts;
    expect(gradeExam(q, a).got).toBe(1);
    expect(gradeExam(q, { kind: 'parts', parts: { [p.id]: a.parts[p.id] } })).toEqual({ got: 1 / q.parts.length, mark: 'part' });
    expect(isAnswered(q, { kind: 'parts', parts: { [p.id]: a.parts[p.id] } })).toBe(false);
  });
  it('điền chỗ trống tính theo số chỗ đúng', () => {
    const q: FillQ = { ...base, kind: 'fill', blanks: { a: { kind: 'number', answer: 5, accept: [4.9, 5.1], unit: '%' }, b: { kind: 'choice', options: ['x', 'y'], answer: 0 } } };
    expect(gradeExam(q, { kind: 'fill', blanks: { a: 5, b: 1 } }).got).toBe(0.5);
    expect(gradeExam(q, { kind: 'fill', blanks: { b: 0 } }).got).toBe(0.5);
    expect(gradeExam(q, { kind: 'fill', blanks: {} }).mark).toBe('blank');
  });
  it('biểu đồ: nửa điểm cho kiểu, nửa điểm cho số', () => {
    const q: ChartQ = { ...base, kind: 'chart', types: ['bar', 'line', 'pie'], answer: 'bar', unit: '', points: [1, 2].map((n) => ({ label: `${n}`, answer: n, accept: [n, n] })) };
    expect(gradeExam(q, { kind: 'chart', plot: 'bar', values: [null, null] }).got).toBe(0.5);
    expect(gradeExam(q, { kind: 'chart', plot: 'pie', values: [1, 3] }).got).toBe(0.25);
    expect(gradeExam(q, { kind: 'chart', values: [null, null] }).mark).toBe('blank');
  });
  it('câu nói rõ chọn mấy ý thì phải chọn đủ', () => {
    const q = { ...base, kind: 'multi' as const, pick: 2, options: ['a', 'b', 'c'].map((id) => ({ id, text: id })), answer: ['a', 'b'] };
    expect(isAnswered(q, { kind: 'multi', picks: ['a'] })).toBe(false);
    expect(gradeExam(q, { kind: 'multi', picks: ['b', 'a'] }).got).toBe(1);
  });
});
