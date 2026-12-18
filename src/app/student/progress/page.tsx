import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { loadProgress } from "@/lib/progress";
import { ProgressView } from "@/components/progress/progress-view";
import { getT } from "@/lib/i18n/server";

/** A student's own progress, from the reports published to them only. */
export default async function Page({ searchParams }: PageProps<"/student/progress">) {
  const user = await requireRole("STUDENT");
  const t = await getT();
  const student = await db.student.findUnique({ where: { userId: user.id }, include: { section: true } });
  if (!student) return <p className="card p-6">{t("Your student profile isn't set up yet. Contact your school.")}</p>;
  const exams = await db.exam.findMany({
    where: { publications: { some: { studentId: student.id } }, status: { not: "DRAFT" } },
    select: { subjectId: true, subject: { select: { name: true, sortOrder: true } } },
  });
  const subjects = [...new Map(exams.map((e) => [e.subjectId, { id: e.subjectId, ...e.subject }])).values()].sort((a, b) => a.sortOrder - b.sortOrder);
  const { subject } = await searchParams;
  const subjectId = subjects.some((s) => s.id === subject) ? (subject as string) : subjects[0]?.id ?? "";
  const data = subjectId ? await loadProgress({ organisationId: student.section.organisationId, subjectId, publishedFor: student.id }) : null;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("My progress")}</h1>
        <p className="text-sm text-mut">{t("How your scores change from exam to exam, from the reports your teachers have published to you.")}</p>
      </div>
      {subjects.length > 0 && (
        <nav className="flex flex-wrap gap-2" aria-label={t("Subject")}>
          {subjects.map((s) => (
            <Link key={s.id} href={`/student/progress?subject=${s.id}`} aria-current={s.id === subjectId ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${s.id === subjectId ? "border-pri bg-pri text-white" : "border-line hover:bg-card"}`}>{s.name}</Link>
          ))}
        </nav>
      )}
      {data ? <ProgressView data={data} who={subjects.find((s) => s.id === subjectId)!.name} /> : <p className="card bg-bg p-6 text-center text-sm text-mut">{t("No published reports yet. Your progress appears once your teachers publish your reports.")}</p>}
    </div>
  );
}
