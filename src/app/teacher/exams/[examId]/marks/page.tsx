import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { examStudents, requireOwnExam } from "@/lib/exams";
import { fmt } from "@/lib/exam-format";
import { ExamHeader } from "../exam-header";
import { MarksEditor } from "./marks-editor";
import { getT } from "@/lib/i18n/server";

export default async function Page({ params }: PageProps<"/teacher/exams/[examId]/marks">) {
  const { examId } = await params;
  const { exam, active } = await requireOwnExam(examId);
  if (exam.status === "DRAFT") redirect(`/teacher/exams/${examId}/preview`);
  const [students, marks] = await Promise.all([examStudents(examId), db.mark.findMany({ where: { examId } })]);
  const t = await getT();
  const initial: Record<string, string> = {};
  for (const m of marks) initial[`${m.studentId}:${m.questionId}`] = m.status === "ABSENT" ? "*" : m.status === "NOT_ATTEMPTED" ? "N/A" : fmt(Number(m.value));

  return (
    <div className="space-y-5">
      <ExamHeader exam={exam} active={active} step="marks" />
      <div>
        <h2 className="text-xl font-bold">{t("Enter obtained marks")}</h2>
        <p className="text-sm text-mut">{t("Enter the marks each student got in each question. A mark can never be more than the question's full mark.")}</p>
      </div>
      <MarksEditor
        examId={examId}
        disabled={!active}
        students={students}
        questions={exam.questions.map((q) => ({ id: q.id, label: q.label, fullMarks: Number(q.fullMarks) }))}
        initial={initial}
      />
    </div>
  );
}
