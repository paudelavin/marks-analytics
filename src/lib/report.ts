import "server-only";
import { db } from "@/lib/db";
import { BLOOM } from "@/lib/exam-format";
import type { MarkTable, RQuestion, RStudent } from "@/lib/report-math";
import { orgLogoUrl, userPhotoUrl } from "@/lib/photos";

/** Everything a report screen needs for one exam, loaded in one go. */
export async function loadReport(examId: string) {
  const exam = await db.exam.findUnique({
    where: { id: examId },
    include: {
      grade: true,
      subject: true,
      createdBy: { select: { name: true } },
      organisation: { select: { name: true, type: true, reportName: true, logo: { select: { updatedAt: true } } } },
      sections: { include: { section: true } },
      questions: {
        include: { chapter: true, subchapter: true, questionType: true, demands: { include: { demand: true } } },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!exam) return null;
  const subjectId = exam.subjectId;
  const [students, marks, pubs, chapters, demands, types] = await Promise.all([
    db.examStudent.findMany({
      where: { examId },
      include: { student: { include: { user: { select: { name: true, id: true, photo: { select: { updatedAt: true } } } }, section: { select: { id: true, name: true } } } } },
    }),
    db.mark.findMany({ where: { examId } }),
    db.reportPublication.findMany({ where: { examId } }),
    db.chapter.findMany({ where: { subjectId }, orderBy: { sortOrder: "asc" }, select: { name: true } }),
    db.demand.findMany({ where: { subjectId }, orderBy: { sortOrder: "asc" }, select: { name: true } }),
    db.questionType.findMany({ where: { subjectId }, orderBy: { sortOrder: "asc" }, select: { name: true } }),
  ]);

  const questions: RQuestion[] = exam.questions.map((q) => ({
    id: q.id,
    label: q.label,
    fullMarks: Number(q.fullMarks ?? 0),
    chapter: q.chapter?.name ?? "Not set",
    subchapter: q.subchapter?.name ?? null,
    type: q.questionType?.name ?? "Not set",
    bloom: q.bloom ?? "KNOWLEDGE",
    demands: q.demands.map((d) => d.demand.name),
  }));
  const roster: RStudent[] = students
    .map((r) => ({
      id: r.student.id,
      name: r.student.user.name,
      rollNo: r.student.rollNo,
      code: r.student.studentCode,
      sectionId: r.student.section.id,
      section: r.student.section.name,
      photo: r.student.user.photo ? userPhotoUrl(r.student.user.id, r.student.user.photo.updatedAt) : null,
    }))
    .sort((a, b) => a.section.localeCompare(b.section) || a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));

  const table: MarkTable = {};
  const absent = new Set<string>();
  const filled: Record<string, number> = {};
  const notAttempted: Record<string, string[]> = {};
  for (const m of marks) {
    if (m.status === "NOT_ATTEMPTED") (notAttempted[m.studentId] ??= []).push(m.questionId);
    (table[m.studentId] ??= {})[m.questionId] = m.status === "SCORED" ? Number(m.value) : null;
    if (m.status === "ABSENT") absent.add(m.studentId);
    filled[m.studentId] = (filled[m.studentId] ?? 0) + 1;
  }
  const attempted = (sid: string) => marks.filter((m) => m.studentId === sid && m.status === "SCORED").length;

  return {
    exam: {
      id: exam.id,
      title: exam.title,
      examDate: exam.examDate,
      status: exam.status,
      grade: exam.grade.name,
      gradeId: exam.gradeId,
      subject: exam.subject.name,
      /** Which tags the subject uses; reports leave the switched-off ones out. */
      usesChapters: exam.subject.usesChapters,
      usesDemands: exam.subject.usesDemands,
      usesTypes: exam.subject.usesTypes,
      teacher: exam.createdBy.name,
      createdById: exam.createdById,
      organisationId: exam.organisationId,
      /** The school's name, for exams of a school (null for an independent teacher). */
      school: exam.organisation.type === "SCHOOL" ? exam.organisation.reportName || exam.organisation.name : null,
      /** The name at the top of reports: the account's chosen report name, else the school or teacher. */
      issuer: exam.organisation.reportName || (exam.organisation.type === "SCHOOL" ? exam.organisation.name : exam.createdBy.name),
      /** The account's logo, if it uploaded one. */
      logo: exam.organisation.logo ? orgLogoUrl(exam.organisationId, exam.organisation.logo.updatedAt) : null,
      paperMimeType: exam.paperMimeType,
      paperFileName: exam.paperFileName,
      sections: exam.sections.map((s) => ({ id: s.section.id, name: s.section.name })).sort((a, b) => a.name.localeCompare(b.name)),
    },
    questions,
    students: roster,
    marks: table,
    absent: [...absent],
    /** Question ids each student left unattempted (N/A). They score 0 but are shown separately. */
    notAttempted,
    /** Students whose every question has a mark (or who are absent). */
    complete: roster.filter((s) => (filled[s.id] ?? 0) >= questions.length).map((s) => s.id),
    attempted: Object.fromEntries(roster.map((s) => [s.id, attempted(s.id)])),
    publications: Object.fromEntries(pubs.map((p) => [p.studentId, { publishedAt: p.publishedAt, note: p.note, noteUpdatedAt: p.noteUpdatedAt }])),
    order: {
      bloom: BLOOM.map((b) => b.key as string),
      chapters: chapters.map((c) => c.name),
      demands: demands.map((d) => d.name),
      types: types.map((t) => t.name),
    },
  };
}
export type ReportData = NonNullable<Awaited<ReturnType<typeof loadReport>>>;
