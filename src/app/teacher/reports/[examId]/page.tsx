import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwnExam } from "@/lib/exams";
import { loadReport } from "@/lib/report";
import { formatDate } from "@/lib/licences";
import { ExamReport } from "@/components/report/exam-report";
import { PaperDropdown } from "@/components/paper-view";
import { getT } from "@/lib/i18n/server";

export default async function Page({ params, searchParams }: PageProps<"/teacher/reports/[examId]">) {
  const { examId } = await params;
  const { tab, s, pub } = await searchParams;
  await requireOwnExam(examId);
  const data = await loadReport(examId);
  if (!data) notFound();
  const { exam } = data;
  const t = await getT();
  return (
    <div className="space-y-5">
      <div>
        <Link href="/teacher/reports" className="text-sm text-pri">{t("← All reports")}</Link>
        <h1 className="text-2xl font-bold">{exam.title}</h1>
        <p className="text-sm text-mut">{exam.school && `${exam.school} · `}{exam.grade} · {exam.subject} · {t("Section")} {exam.sections.map((x) => x.name).join(", ")}{exam.examDate && ` · ${formatDate(exam.examDate)}`}</p>
      </div>
      <PaperDropdown examId={examId} mime={exam.paperMimeType} name={exam.paperFileName} />
      <ExamReport data={data} tab={typeof tab === "string" ? tab : undefined} studentId={typeof s === "string" ? s : undefined} base={`/teacher/reports/${examId}`} who="teacher" pub={typeof pub === "string" ? pub : ""} />
    </div>
  );
}
