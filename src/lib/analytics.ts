import "server-only";
import { db } from "@/lib/db";
import type { DateRange } from "@/lib/date-range";
import { inRange } from "@/lib/date-range";

// Organisation-wide analytics. Same rules as the reports (lib/report-math.ts):
// a score is total obtained ÷ total full marks; N/A and blank count as 0;
// absent students are left out. Only exams past the draft stage count.

export type AFilter = { gradeId?: string; subjectId?: string; teacherId?: string; range: DateRange };

export type AExam = {
  id: string; title: string; date: Date; gradeId: string; grade: string; subjectId: string; subject: string;
  teacherId: string; teacher: string; full: number; status: string;
};
/** One student's result in one exam. */
export type AResult = { examId: string; studentId: string; obtained: number; full: number; absent: boolean; published: boolean };

async function examsOf(organisationId: string, f: AFilter, studentId?: string) {
  const rows = await db.exam.findMany({
    where: {
      organisationId,
      status: { not: "DRAFT" },
      ...(f.gradeId && { gradeId: f.gradeId }),
      ...(f.subjectId && { subjectId: f.subjectId }),
      ...(f.teacherId && { createdById: f.teacherId }),
      ...(studentId && { students: { some: { studentId } } }),
    },
    include: { grade: true, subject: true, createdBy: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  });
  const ids = rows.map((e) => e.id);
  const fulls = ids.length ? await db.question.groupBy({ by: ["examId"], where: { examId: { in: ids } }, _sum: { fullMarks: true } }) : [];
  const fullOf = new Map(fulls.map((q) => [q.examId, Number(q._sum.fullMarks ?? 0)]));
  return rows
    .map<AExam>((e) => ({
      id: e.id, title: e.title, date: e.examDate ?? e.createdAt, gradeId: e.gradeId, grade: e.grade.name, subjectId: e.subjectId,
      subject: e.subject.name, teacherId: e.createdBy.id, teacher: e.createdBy.name, full: fullOf.get(e.id) ?? 0, status: e.status,
    }))
    .filter((e) => e.full > 0 && inRange(e.date, f.range));
}

async function resultsOf(exams: AExam[], studentId?: string): Promise<AResult[]> {
  if (exams.length === 0) return [];
  const ids = exams.map((e) => e.id);
  const [rows, pubs] = await Promise.all([
    db.$queryRaw<{ examId: string; studentId: string; obtained: number; absent: boolean }[]>`
      SELECT m."examId", m."studentId",
             COALESCE(SUM(CASE WHEN m.status = 'SCORED' THEN m.value ELSE 0 END), 0)::float8 AS obtained,
             BOOL_OR(m.status = 'ABSENT') AS absent
      FROM "Mark" m
      WHERE m."examId" = ANY(${ids}::text[])
      GROUP BY m."examId", m."studentId"`,
    db.reportPublication.findMany({ where: { examId: { in: ids }, ...(studentId && { studentId }) }, select: { examId: true, studentId: true } }),
  ]);
  const full = new Map(exams.map((e) => [e.id, e.full]));
  const pub = new Set(pubs.map((p) => `${p.examId}:${p.studentId}`));
  return rows
    .filter((r) => !studentId || r.studentId === studentId)
    .map((r) => ({ ...r, full: full.get(r.examId)!, published: pub.has(`${r.examId}:${r.studentId}`) }));
}

export const scoreOf = (rs: { obtained: number; full: number }[]) => {
  const full = rs.reduce((a, r) => a + r.full, 0);
  return full ? (rs.reduce((a, r) => a + r.obtained, 0) * 100) / full : 0;
};

/** Everything the analytics page needs for one organisation. */
export async function orgAnalytics(organisationId: string, f: AFilter) {
  const exams = await examsOf(organisationId, f);
  const results = await resultsOf(exams);
  const counted = results.filter((r) => !r.absent);
  const students = await db.student.findMany({
    where: { section: { organisationId, ...(f.gradeId && { gradeId: f.gradeId }) } },
    select: { id: true, rollNo: true, studentCode: true, user: { select: { name: true } }, section: { select: { id: true, name: true, gradeId: true, grade: { select: { name: true, sortOrder: true } } } } },
  });
  const studentOf = new Map(students.map((s) => [s.id, s]));
  const examOf = new Map(exams.map((e) => [e.id, e]));

  const group = <K extends string>(key: (r: AResult) => K | null) => {
    const m = new Map<K, AResult[]>();
    for (const r of counted) {
      const k = key(r);
      if (k == null) continue;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(r);
    }
    return m;
  };

  const bySection = [...group((r) => studentOf.get(r.studentId)?.section.id ?? null)].map(([id, rs]) => {
    const sec = students.find((s) => s.section.id === id)!.section;
    return { id, label: `${sec.grade.name} · Section ${sec.name}`, order: sec.grade.sortOrder, name: sec.name, score: scoreOf(rs), results: rs.length };
  }).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

  const bySubject = [...group((r) => examOf.get(r.examId)!.subjectId)].map(([id, rs]) => {
    const e = exams.find((x) => x.subjectId === id)!;
    return { id, label: e.subject, grade: e.grade, score: scoreOf(rs), exams: new Set(rs.map((r) => r.examId)).size, results: rs.length };
  }).sort((a, b) => a.grade.localeCompare(b.grade, undefined, { numeric: true }) || a.label.localeCompare(b.label));

  const teacherIds = [...new Set(exams.map((e) => e.teacherId))];
  const byTeacher = teacherIds.map((id) => {
    const mine = exams.filter((e) => e.teacherId === id);
    const ids = new Set(mine.map((e) => e.id));
    const rs = counted.filter((r) => ids.has(r.examId));
    return { id, name: mine[0].teacher, exams: mine.length, results: rs.length, published: rs.filter((r) => r.published).length, score: rs.length ? scoreOf(rs) : null };
  }).sort((a, b) => b.exams - a.exams);

  // Chapter scores across all counted marks (absent rows left out).
  const ids = exams.map((e) => e.id);
  const chapterRows = ids.length
    ? await db.$queryRaw<{ chapterId: string; obtained: number; full: number }[]>`
        SELECT q."chapterId",
               COALESCE(SUM(CASE WHEN m.status = 'SCORED' THEN m.value ELSE 0 END), 0)::float8 AS obtained,
               COALESCE(SUM(q."fullMarks"), 0)::float8 AS full
        FROM "Mark" m JOIN "Question" q ON q.id = m."questionId"
        JOIN "Exam" e ON e.id = m."examId" JOIN "Subject" sj ON sj.id = e."subjectId"
        WHERE m."examId" = ANY(${ids}::text[]) AND m.status <> 'ABSENT' AND q."chapterId" IS NOT NULL
          AND sj."usesChapters" -- English and Nepali are skill-based: no chapters
        GROUP BY q."chapterId"`
    : [];
  const chapters = chapterRows.length
    ? await db.chapter.findMany({ where: { id: { in: chapterRows.map((c) => c.chapterId) } }, include: { subject: { include: { grade: true } } } })
    : [];
  const byChapter = chapterRows
    .filter((c) => c.full > 0)
    .map((c) => {
      const ch = chapters.find((x) => x.id === c.chapterId)!;
      return { id: c.chapterId, label: ch.name, sub: `${ch.subject.grade.name} · ${ch.subject.name}`, score: (c.obtained * 100) / c.full };
    })
    .sort((a, b) => a.score - b.score);

  const perStudent = [...group((r) => r.studentId)].map(([id, rs]) => ({ id, score: scoreOf(rs), exams: rs.length }));
  const scoreByStudent = new Map(perStudent.map((p) => [p.id, p]));
  const studentRows = students.map((s) => ({
    id: s.id, name: s.user.name, rollNo: s.rollNo, code: s.studentCode, gradeId: s.section.gradeId, cls: `${s.section.grade.name} · ${s.section.name}`,
    order: s.section.grade.sortOrder, score: scoreByStudent.get(s.id)?.score ?? null, exams: scoreByStudent.get(s.id)?.exams ?? 0,
  }));

  return {
    exams,
    totals: {
      students: students.length,
      exams: exams.length,
      complete: exams.filter((e) => e.status === "COMPLETE").length,
      results: counted.length,
      absent: results.length - counted.length,
      published: counted.filter((r) => r.published).length,
      score: counted.length ? scoreOf(counted) : null,
    },
    resultScores: counted.map((r) => (r.obtained * 100) / r.full),
    bySection, bySubject, byTeacher, byChapter, students: studentRows,
  };
}

/** One student's results across every exam and subject. */
export async function studentResults(organisationId: string, studentId: string) {
  const student = await db.student.findFirst({
    where: { id: studentId, section: { organisationId } },
    include: { user: { select: { name: true, email: true } }, section: { include: { grade: true } } },
  });
  if (!student) return null;
  const exams = await examsOf(organisationId, { range: { from: "", to: "" } }, studentId);
  const results = await resultsOf(exams, studentId);
  const resOf = new Map(results.map((r) => [r.examId, r]));
  const rows = exams.map((e) => ({ exam: e, result: resOf.get(e.id) ?? null }));
  const counted = results.filter((r) => !r.absent);
  const subjects = [...new Set(exams.map((e) => e.subjectId))].map((id) => {
    const mine = new Set(exams.filter((e) => e.subjectId === id).map((e) => e.id));
    const rs = counted.filter((r) => mine.has(r.examId));
    return { id, label: exams.find((e) => e.subjectId === id)!.subject, exams: rs.length, score: rs.length ? scoreOf(rs) : null };
  });
  return { student, rows, subjects, score: counted.length ? scoreOf(counted) : null, taken: counted.length, absent: results.length - counted.length };
}
