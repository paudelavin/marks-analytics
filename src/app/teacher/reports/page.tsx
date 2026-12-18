import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/licences";
import { readRange, inRange } from "@/lib/date-range";
import { DateRangeFields } from "@/components/date-range-fields";
import { PUB_OPTIONS, pubMatch } from "@/components/exams-table";
import { agg, BAND_SOFT, BAND_TEXT, pct } from "@/lib/report-math";
import { getT } from "@/lib/i18n/server";
import { DependentSelect, type DepOption } from "@/components/dependent-select";

const G = ["g"];

export default async function Page({ searchParams }: PageProps<"/teacher/reports">) {
  const user = await requireRole("TEACHER");
  const sp = await searchParams;
  const t = await getT();
  const range = readRange(sp);
  const f = { g: String(sp.g ?? ""), sec: String(sp.sec ?? ""), sub: String(sp.sub ?? ""), pub: String(sp.pub ?? "") };
  const exams = await db.exam.findMany({
    where: { createdById: user.id, status: { not: "DRAFT" } },
    include: {
      grade: true,
      subject: true,
      sections: { include: { section: true } },
      questions: { select: { id: true, fullMarks: true } },
      marks: { select: { studentId: true, questionId: true, status: true, value: true } },
      _count: { select: { students: true, publications: true } },
      publications: { select: { studentId: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const uniq = <T,>(xs: [string, T][]) => [...new Map(xs).entries()];
  const grades = uniq(exams.map((e) => [e.gradeId, e.grade.name]));
  // Section and subject lists follow the picked grade live, before Apply.
  const dep = (rows: [string, string, string][]): DepOption[] => {
    const m = new Map<string, DepOption>();
    for (const [v, label, g] of rows) {
      const o = m.get(v) ?? { v, t: label, p: { g: [] } };
      if (!o.p.g.includes(g)) o.p.g.push(g);
      m.set(v, o);
    }
    return [...m.values()];
  };
  const subjects = dep(exams.map((e) => [e.subjectId, e.subject.name, e.gradeId]));
  const sections = dep(exams.flatMap((e) => e.sections.map((s) => [s.sectionId, `${e.grade.name} · ${s.section.name}`, e.gradeId] as [string, string, string])));
  const list = exams.filter((e) => (!f.g || e.gradeId === f.g) && (!f.sub || e.subjectId === f.sub) && (!f.sec || e.sections.some((s) => s.sectionId === f.sec)) && inRange(e.examDate ?? e.createdAt, range) && pubMatch(e, f.pub));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("Reports")}</h1>
        <p className="text-sm text-mut">{t("Every exam with marks. Open one to see each student, each section, or the whole class, and to publish reports to students.")}</p>
      </div>
      <form className="card flex flex-wrap items-end gap-3 p-4">
        {[["g", "Grade", grades], ["sec", "Section", sections], ["sub", "Subject", subjects], ["pub", "Reports", PUB_OPTIONS]].map(([k, l, opts]) => (k === "sec" || k === "sub") ? (
          <div key={k as string} className="min-w-44 flex-1">
            <label className="label" htmlFor={`f-${k}`}>{t(l as string)}</label>
            <DependentSelect id={`f-${k}`} name={k as string} on={G} value={f[k as keyof typeof f]} all={t("All")} options={opts as DepOption[]} />
          </div>
        ) : (
          <div key={k as string} className="min-w-44 flex-1">
            <label className="label" htmlFor={`f-${k}`}>{t(l as string)}</label>
            <select id={`f-${k}`} name={k as string} defaultValue={f[k as keyof typeof f]} className="input">
              <option value="">{t("All")}</option>
              {(opts as [string, string][]).map(([id, n]) => <option key={id} value={id}>{k === "pub" ? t(n) : n}</option>)}
            </select>
          </div>
        ))}
        <DateRangeFields from={range.from} to={range.to} label="Exam date" />
        <button className="btn-primary">{t("Apply")}</button>
        {(f.g || f.sec || f.sub || f.pub || range.from || range.to) && <Link href="/teacher/reports" className="btn-ghost">{t("Clear")}</Link>}
      </form>
      {list.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="font-semibold">{exams.length ? t("No exams match these filters") : t("No reports yet")}</p>
          <p className="mt-1 text-sm text-mut">{exams.length ? t("Try clearing a filter.") : t("Reports appear here once you enter marks for an exam.")}</p>
          {!exams.length && <Link href="/teacher/exams/new" className="btn-primary mt-4">{t("+ Create exam")}</Link>}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e) => {
            const table: Record<string, Record<string, number | null>> = {};
            const absent = new Set<string>();
            for (const m of e.marks) { (table[m.studentId] ??= {})[m.questionId] = m.status === "SCORED" ? Number(m.value) : null; if (m.status === "ABSENT") absent.add(m.studentId); }
            const ids = Object.keys(table).filter((id) => !absent.has(id));
            const a = ids.length ? agg(table, ids, e.questions.map((q) => ({ id: q.id, fullMarks: Number(q.fullMarks ?? 0), label: "", chapter: "", subchapter: null, type: "", bloom: "", demands: [] }))) : null;
            return (
              <li key={e.id} className="card flex flex-col hover:border-pri">
                <Link href={`/teacher/reports/${e.id}`} className="flex flex-1 flex-col gap-1.5 p-4">
                  <span className="flex items-center justify-between gap-2 text-xs">
                    <span className="rounded-full bg-pri/10 px-2 py-0.5 font-semibold text-pri">{e.subject.name}</span>
                    {a && <span className={`rounded-full px-2 py-0.5 font-bold ${BAND_SOFT[a.band.k]} ${BAND_TEXT[a.band.k]}`}>{pct(a.p)} {t("avg")} · {a.band.g}</span>}
                  </span>
                  <b>{e.title}</b>
                  <small className="text-mut">{e.grade.name} · {t("Section")} {e.sections.map((s) => s.section.name).join(", ")}{e.examDate && ` · ${formatDate(e.examDate)}`}</small>
                  <small className="mt-auto text-mut">{t("{a} of {b} reports published", { a: e._count.publications, b: e._count.students })}{absent.size > 0 && ` · ${t("{n} absent", { n: absent.size })}`}{e.status === "MARKING" && ` · ${t("marks incomplete")}`}</small>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
