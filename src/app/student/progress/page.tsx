import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/licences";
import { loadReport } from "@/lib/report";
import { loadProgress } from "@/lib/progress";
import { getT } from "@/lib/i18n/server";
import { ProgressView } from "@/components/progress/progress-view";
import { AutoSelect } from "@/components/progress/auto-select";
import { CompareResult } from "@/components/progress/compare";

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** A student's own progress, built only from the reports published to them. */
export default async function Page({ searchParams }: PageProps<"/student/progress">) {
  const user = await requireRole("STUDENT");
  const t = await getT();
  const sp = await searchParams;
  const student = await db.student.findUnique({ where: { userId: user.id }, include: { section: true } });
  if (!student) return <p className="card p-6">{t("Your student profile isn't set up yet. Contact your school.")}</p>;
  const mode = one(sp.mode) === "trend" ? "trend" : "compare";
  const rows = await db.exam.findMany({
    where: { publications: { some: { studentId: student.id } }, status: { not: "DRAFT" } },
    select: { id: true, title: true, examDate: true, createdAt: true, subjectId: true, subject: { select: { name: true, sortOrder: true } } },
  });
  const exams = rows.map((e) => ({ ...e, date: e.examDate ?? e.createdAt })).sort((a, b) => +a.date - +b.date);
  const subjects = [...new Map(exams.map((e) => [e.subjectId, { id: e.subjectId, ...e.subject }])).values()].sort((a, b) => a.sortOrder - b.sortOrder);
  // In "compare", only subjects with two published reports can be compared.
  const two = subjects.filter((s) => exams.filter((e) => e.subjectId === s.id).length >= 2);
  const list = mode === "compare" ? two : subjects;
  const subjectId = list.some((s) => s.id === one(sp.subject)) ? one(sp.subject) : list[0]?.id ?? "";
  const pool = exams.filter((e) => e.subjectId === subjectId);
  const label = (e: (typeof exams)[number]) => `${e.title} (${formatDate(e.date)})`;

  let body: React.ReactNode;
  if (mode === "trend") {
    const data = subjectId ? await loadProgress({ organisationId: student.section.organisationId, subjectId, publishedFor: student.id }) : null;
    body = (
      <>
        {subjects.length > 0 && (
          <nav className="flex flex-wrap gap-2" aria-label={t("Subject")}>
            {subjects.map((s) => (
              <Link key={s.id} href={`/student/progress?mode=trend&subject=${s.id}`} aria-current={s.id === subjectId ? "page" : undefined}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${s.id === subjectId ? "border-pri bg-pri text-white" : "border-line hover:bg-card"}`}>{s.name}</Link>
            ))}
          </nav>
        )}
        {data ? <ProgressView data={data} who={subjects.find((s) => s.id === subjectId)!.name} /> : <p className="card bg-bg p-6 text-center text-sm text-mut">{t("No published reports yet. Your progress appears once your teachers publish your reports.")}</p>}
      </>
    );
  } else {
    const ids = pool.map((e) => e.id);
    const a = ids.includes(one(sp.a)) ? one(sp.a) : ids.at(-2) ?? "";
    const bOk = ids.filter((x) => x !== a);
    const b = bOk.includes(one(sp.b)) ? one(sp.b) : bOk.at(-1) ?? "";
    const [da, db_] = a && b ? await Promise.all([loadReport(a), loadReport(b)]) : [null, null];
    const sat = (d: typeof da) => !!d && !d.absent.includes(student.id) && !!d.marks[student.id];
    body = (
      <>
        <form method="get" className="card grid gap-3 bg-bg p-4 sm:grid-cols-3">
          <AutoSelect id="c-subject" name="subject" label={t("Subject")} value={subjectId} options={two.map((s) => ({ v: s.id, t: s.name }))} reset={["a", "b"]} />
          <AutoSelect id="c-a" name="a" label={t("Compare")} value={a} options={pool.map((e) => ({ v: e.id, t: label(e) }))} reset={["b"]} />
          <AutoSelect id="c-b" name="b" label={t("with")} value={b} options={pool.filter((e) => e.id !== a).map((e) => ({ v: e.id, t: label(e) }))} />
        </form>
        <section className="card bg-bg p-5">
          {!two.length ? (
            <p className="rounded-lg bg-card p-4 text-sm text-mut">{t("To compare, you need two published reports in the same subject. Until then, see All exams trend.")}</p>
          ) : da && db_ && sat(da) && sat(db_) ? (
            <>
              <h2 className="text-lg font-bold">{t("My progress")}</h2>
              <p className="text-sm text-mut">{da.exam.subject} · {da.exam.grade}</p>
              <CompareResult student A={{ data: da, ids: [student.id], label: label(pool.find((e) => e.id === a)!) }} B={{ data: db_, ids: [student.id], label: label(pool.find((e) => e.id === b)!) }} />
            </>
          ) : (
            <p className="rounded-lg bg-card p-4 text-sm text-mut">{t("You were absent in one of these exams. Pick another pair.")}</p>
          )}
        </section>
      </>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("My progress")}</h1>
        <p className="text-sm text-mut">{t("How your scores change from exam to exam, from the reports your teachers have published to you.")}</p>
      </div>
      <nav className="flex gap-1 rounded-lg border border-line bg-card p-1 text-sm sm:w-fit" aria-label={t("Report type")}>
        {([["compare", "Compare two exams"], ["trend", "All exams trend"]] as const).map(([m, l]) => (
          <Link key={m} href={`/student/progress?mode=${m}`} aria-current={m === mode ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 font-semibold ${m === mode ? "bg-bg text-pri shadow-sm" : "text-mut hover:text-ink"}`}>{t(l)}</Link>
        ))}
      </nav>
      {body}
    </div>
  );
}
