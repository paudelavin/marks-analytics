import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { loadReport } from "@/lib/report";
import { ReadonlyExam } from "@/components/report/readonly-exam";

export default async function Page({ params, searchParams }: PageProps<"/superadmin/exams/[examId]">) {
  await requireRole("SUPERADMIN");
  const { examId } = await params;
  const { tab, s, from, pub } = await searchParams;
  const data = await loadReport(examId);
  if (!data) notFound();
  const org = await db.organisation.findUniqueOrThrow({ where: { id: data.exam.organisationId }, select: { id: true, name: true } });
  const fromAccount = from === "account";
  return (
    <ReadonlyExam
      data={data}
      account={org.name}
      back={fromAccount ? `/superadmin/accounts/${org.id}?tab=exams` : "/superadmin/exams"}
      backLabel={fromAccount ? org.name : "All exams"}
      base={`/superadmin/exams/${examId}`}
      tab={typeof tab === "string" ? tab : undefined}
      s={typeof s === "string" ? s : undefined}
      pub={typeof pub === "string" ? pub : ""}
    />
  );
}
