import { notFound } from "next/navigation";
import { requireOwnExam } from "@/lib/exams";
import { loadReport } from "@/lib/report";
import { ExamReport } from "@/components/report/exam-report";
import { ExamHeader } from "../exam-header";

export default async function Page({ params, searchParams }: PageProps<"/teacher/exams/[examId]/report">) {
  const { examId } = await params;
  const { tab, s, pub } = await searchParams;
  const { exam, active } = await requireOwnExam(examId);
  const data = await loadReport(examId);
  if (!data) notFound();
  return (
    <div className="space-y-5">
      <ExamHeader exam={exam} active={active} step="report" />
      <ExamReport data={data} tab={typeof tab === "string" ? tab : undefined} studentId={typeof s === "string" ? s : undefined} base={`/teacher/exams/${examId}/report`} who="teacher" pub={typeof pub === "string" ? pub : ""} />
    </div>
  );
}
