import { forbidden, notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { loadReport } from "@/lib/report";
import { ReadonlyExam } from "@/components/report/readonly-exam";

export default async function Page({ params, searchParams }: PageProps<"/school/exams/[examId]">) {
  const user = await requireRole("SCHOOL");
  const { examId } = await params;
  const { tab, s, pub } = await searchParams;
  const data = await loadReport(examId);
  if (!data) notFound();
  if (data.exam.organisationId !== user.organisationId) forbidden();
  return <ReadonlyExam data={data} back="/school/exams" backLabel="All exams" base={`/school/exams/${examId}`} tab={typeof tab === "string" ? tab : undefined} s={typeof s === "string" ? s : undefined}
      pub={typeof pub === "string" ? pub : ""} />;
}
