import { db } from "@/lib/db";
import { requireOwnExam, teachingScope } from "@/lib/exams";
import { DetailsForm } from "../../details-form";
import { ExamHeader } from "../exam-header";
import { getT } from "@/lib/i18n/server";

export default async function Page({ params }: PageProps<"/teacher/exams/[examId]/details">) {
  const { examId } = await params;
  const { user, exam, active } = await requireOwnExam(examId);
  const [scope, students] = await Promise.all([
    teachingScope(user),
    db.examStudent.findMany({ where: { examId }, select: { studentId: true } }),
  ]);
  const t = await getT();
  const sectionIds = exam.sections.map((s) => s.sectionId);
  const inSections = scope.find((g) => g.id === exam.gradeId)?.sections.filter((s) => sectionIds.includes(s.id)).flatMap((s) => s.students) ?? [];
  const whole = inSections.length === students.length;
  return (
    <div className="space-y-5">
      <ExamHeader exam={exam} active={active} step="details" />
      {exam._count.marks > 0 && <p className="card p-3 text-sm text-mut">{t("Marks are already entered, so the grade and subject are fixed. You can still rename the exam, change the date, add students or replace the paper.")}</p>}
      <DetailsForm
        scope={scope}
        initial={{
          examId,
          title: exam.title,
          examDate: exam.examDate ? exam.examDate.toISOString().slice(0, 10) : "",
          gradeId: exam.gradeId,
          subjectId: exam.subjectId,
          sectionIds,
          mode: whole ? "section" : "students",
          studentIds: students.map((s) => s.studentId),
          paperName: exam.paperFileName,
        }}
      />
    </div>
  );
}
