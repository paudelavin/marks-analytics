import "server-only";
import { forbidden, notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { orgGrades } from "@/lib/org";
import { BLOOM, isQuestionComplete, type ExamStep } from "@/lib/exam-format";

export { BLOOM };

/**
 * What this teacher may set exams for, grouped by grade:
 * - a school teacher: the sections and subjects their school assigned them;
 * - an independent teacher: every subject and section of grades they were ever licensed for.
 * Grades whose licence has ended are listed with active = false (read-only).
 */
export async function teachingScope(user: { id: string; organisationId: string | null }) {
  if (!user.organisationId) return [];
  const org = await db.organisation.findUnique({ where: { id: user.organisationId } });
  if (!org) return [];
  const grades = await orgGrades(org.id);
  const independent = org.type === "INDEPENDENT" && org.ownerId === user.id;
  const gradeIds = grades.map((g) => g.id);

  const [subjects, sections, mySections, mySubjects] = await Promise.all([
    db.subject.findMany({ where: { gradeId: { in: gradeIds } }, orderBy: { sortOrder: "asc" } }),
    db.section.findMany({
      where: { organisationId: org.id, gradeId: { in: gradeIds } },
      include: { students: { include: { user: { select: { name: true } } }, orderBy: { rollNo: "asc" } } },
      orderBy: { name: "asc" },
    }),
    independent ? null : db.teacherSection.findMany({ where: { teacherId: user.id }, select: { sectionId: true } }),
    independent ? null : db.teacherSubject.findMany({ where: { teacherId: user.id }, select: { subjectId: true } }),
  ]);
  const secOk = (id: string) => !mySections || mySections.some((s) => s.sectionId === id);
  const subOk = (id: string) => !mySubjects || mySubjects.some((s) => s.subjectId === id);

  return grades
    .map((g) => ({
      id: g.id,
      name: g.name,
      active: g.active,
      subjects: subjects.filter((s) => s.gradeId === g.id && subOk(s.id)).map((s) => ({ id: s.id, name: s.name })),
      sections: sections
        .filter((s) => s.gradeId === g.id && secOk(s.id))
        .map((s) => ({
          id: s.id,
          name: s.name,
          students: s.students.map((st) => ({ id: st.id, name: st.user.name, rollNo: st.rollNo, code: st.studentCode })),
        })),
    }))
    .filter((g) => g.subjects.length && g.sections.length);
}
export type TeachingScope = Awaited<ReturnType<typeof teachingScope>>;

/** Loads one of this teacher's own exams (with everything the wizard needs) or 404s. */
export async function requireOwnExam(examId: string) {
  const user = await requireRole("TEACHER");
  const exam = await db.exam.findUnique({
    where: { id: examId },
    include: {
      grade: true,
      subject: true,
      organisation: { select: { name: true, type: true } },
      sections: { include: { section: true } },
      questions: { include: { demands: true }, orderBy: { sortOrder: "asc" } },
      _count: { select: { students: true, marks: true } },
    },
  });
  if (!exam) notFound();
  if (exam.createdById !== user.id) forbidden();
  const grades = await orgGrades(exam.organisationId);
  const active = grades.some((g) => g.id === exam.gradeId && g.active);
  return { user, exam, active };
}
export type OwnExam = Awaited<ReturnType<typeof requireOwnExam>>["exam"];

/** The furthest step this exam can be opened at. */
export function stepsOpen(exam: OwnExam): ExamStep[] {
  const steps: ExamStep[] = ["details", "numbering"];
  if (exam.questions.length) steps.push("questions", "preview");
  if (exam.status !== "DRAFT") steps.push("marks");
  if (exam._count.marks) steps.push("report");
  return steps;
}

export function questionsComplete(exam: OwnExam) {
  return exam.questions.length > 0 && exam.questions.every((q) => isQuestionComplete(q, exam.subject.usesChapters));
}

/** Students sitting the exam, in section then roll order. */
export async function examStudents(examId: string) {
  const rows = await db.examStudent.findMany({
    where: { examId },
    include: { student: { include: { user: { select: { name: true } }, section: { select: { name: true } } } } },
  });
  return rows
    .map((r) => ({
      id: r.student.id,
      name: r.student.user.name,
      rollNo: r.student.rollNo,
      code: r.student.studentCode,
      section: r.student.section.name,
    }))
    .sort((a, b) => a.section.localeCompare(b.section) || a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
}
