import Link from "next/link";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { formatDate } from "@/lib/licences";
import { readRange, rangeWhere } from "@/lib/date-range";
import { DateRangeFields } from "@/components/date-range-fields";
import { agg, BAND_SOFT, BAND_TEXT, pct } from "@/lib/report-math";
import { getT } from "@/lib/i18n/server";
import { DependentSelect, type DepOption } from "@/components/dependent-select";

const STATUS = {
  DRAFT: { label: "Setting up", cls: "bg-b0/15 text-b0" },
  MARKING: { label: "Entering marks", cls: "bg-b2/15 text-b2" },
  COMPLETE: { label: "Marks complete", cls: "bg-b4/15 text-b4" },
} as const;

export const PUB_OPTIONS: [string, string][] = [["unpublished", "Has unpublished reports"], ["published", "All reports published"], ["none", "Nothing published yet"]];

/** Published-reports filter: compares published reports with the students who sat (absent students have no report). */
export function pubMatch(e: { _count: { publications: number }; marks: { studentId: string; status: string }[]; status: string }, pub: string) {
  if (!pub) return true;
  const absent = new Set(e.marks.filter((m) => m.status === "ABSENT").map((m) => m.studentId)).size;
  const sat = new Set(e.marks.map((m) => m.studentId)).size - absent;
  const n = e._count.publications;
  if (pub === "published") return sat > 0 && n >= sat;
  if (pub === "unpublished") return e.status !== "DRAFT" && n < Math.max(sat, 1);
  if (pub === "none") return n === 0;
  return true;
}

type SP = Record<string, string | string[] | undefined>;
const str = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * Every exam within `scope`, with filters, search and sort, for read-only viewers
 * (a school admin sees its own school; the superadmin sees every account).
 */
export async function ExamsTable({ scope, sp, hrefFor, showAccount, keep = {} }: {
  scope: Prisma.ExamWhereInput;
  sp: SP;
  hrefFor: (examId: string) => string;
  showAccount?: boolean;
  keep?: Record<string, string>;
}) {
  const t = await getT();
  const f = { q: str(sp.q).trim(), type: str(sp.type), org: str(sp.org), grade: str(sp.grade), subject: str(sp.subject), section: str(sp.section), teacher: str(sp.teacher), pub: str(sp.pub), sort: str(sp.sort) || "new" };
  const range = readRange(sp);
  const all = await db.exam.findMany({
    where: { ...scope, createdAt: rangeWhere(range) },
    include: {
      organisation: { select: { id: true, name: true, type: true } },
      createdBy: { select: { id: true, name: true } },
      grade: true,
      subject: true,
      sections: { include: { section: { select: { id: true, name: true } } } },
      questions: { select: { id: true, fullMarks: true } },
      marks: { select: { studentId: true, questionId: true, status: true, value: true } },
      _count: { select: { students: true, publications: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const opts = (pairs: [string, string][]) => [...new Map(pairs).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const orgs = opts(all.filter((e) => !f.type || e.organisation.type === f.type).map((e) => [e.organisation.id, e.organisation.name]));
  const grades = opts(all.map((e) => [e.gradeId, e.grade.name]));
  // Subject and section lists follow the picked grade (and account) live, before Apply.
  const dep = (rows: { v: string; t: string; grade: string; org: string }[]): DepOption[] => {
    const m = new Map<string, DepOption>();
    for (const r of rows) {
      const o = m.get(r.v) ?? { v: r.v, t: r.t, p: { grade: [], org: [] } };
      if (!o.p.grade.includes(r.grade)) o.p.grade.push(r.grade);
      if (!o.p.org.includes(r.org)) o.p.org.push(r.org);
      m.set(r.v, o);
    }
    return [...m.values()].sort((a, b) => a.t.localeCompare(b.t));
  };
  const subjects = dep(all.map((e) => ({ v: e.subjectId, t: `${e.grade.name} · ${e.subject.name}`, grade: e.gradeId, org: e.organisationId })));
  const sections = dep(all.flatMap((e) => e.sections.map((s) => ({ v: s.section.id, t: `${e.grade.name} · ${s.section.name}${showAccount ? ` (${e.organisation.name})` : ""}`, grade: e.gradeId, org: e.organisationId }))));
  const depOn = showAccount ? ["grade", "org"] : ["grade"];
  const teachers = opts(all.filter((e) => !f.org || e.organisationId === f.org).map((e) => [e.createdBy.id, e.createdBy.name]));

  const q = f.q.toLowerCase();
  const list = all
    .filter((e) =>
      (!f.type || e.organisation.type === f.type) && (!f.org || e.organisationId === f.org) && (!f.grade || e.gradeId === f.grade) &&
      (!f.subject || e.subjectId === f.subject) && (!f.section || e.sections.some((s) => s.section.id === f.section)) && (!f.teacher || e.createdBy.id === f.teacher) &&
      pubMatch(e, f.pub) &&
      (!q || [e.title, e.organisation.name, e.createdBy.name, e.subject.name].some((x) => x.toLowerCase().includes(q))))
    .sort((a, b) =>
      f.sort === "old" ? +a.createdAt - +b.createdAt
      : f.sort === "date" ? (+(b.examDate ?? 0) - +(a.examDate ?? 0)) || +b.createdAt - +a.createdAt
      : +b.createdAt - +a.createdAt);

  const select = (name: string, label: string, options: [string, string][], all = t("All")) => (
    <div className="min-w-40 flex-1">
      <label className="label" htmlFor={`f-${name}`}>{t(label)}</label>
      <select id={`f-${name}`} name={name} defaultValue={f[name as keyof typeof f]} className="input">
        {all && <option value="">{all}</option>}
        {options.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
      </select>
    </div>
  );
  const active = range.from || range.to || f.pub || f.q || f.type || f.org || f.grade || f.subject || f.section || f.teacher;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[[t("Exams"), all.length], [t("Created in the last 7 days"), all.filter((e) => +e.createdAt > Date.now() - 7 * 864e5).length], [t("Marks complete"), all.filter((e) => e.status === "COMPLETE").length], [t("Reports published"), all.reduce((n, e) => n + e._count.publications, 0)]].map(([l, v], i) => (
          <div key={l as string} className={`rounded-xl p-3 text-center ${i === 0 ? "bg-pri text-white" : "card"}`}><small className={`block ${i === 0 ? "text-white/80" : "text-mut"}`}>{l}</small><b className="text-2xl">{v}</b></div>
        ))}
      </div>
      <form className="card flex flex-wrap items-end gap-3 p-4">
        {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <div className="min-w-52 flex-[2]">
          <label className="label" htmlFor="f-q">{t("Search")}</label>
          <input id="f-q" name="q" defaultValue={f.q} className="input" placeholder={showAccount ? "Exam, account or teacher" : t("Exam or teacher")} />
        </div>
        {showAccount && select("type", "Account type", [["SCHOOL", "Schools"], ["INDEPENDENT", "Independent teachers"]])}
        {showAccount && select("org", "Account", orgs)}
        {!showAccount && select("teacher", "Teacher", teachers)}
        {select("grade", "Grade", grades)}
        {([["subject", "Subject", subjects], ["section", "Section", sections]] as const).map(([name, label, options]) => (
          <div key={name} className="min-w-40 flex-1">
            <label className="label" htmlFor={`f-${name}`}>{t(label)}</label>
            <DependentSelect id={`f-${name}`} name={name} on={depOn} value={f[name]} all={t("All")} options={options} />
          </div>
        ))}
        <DateRangeFields from={range.from} to={range.to} label="Created" />
        {select("pub", "Reports", PUB_OPTIONS.map(([v, l]) => [v, t(l)]))}
        {select("sort", "Sort", [["new", t("Newest created")], ["old", t("Oldest created")], ["date", t("Exam date")]], "")}
        <button className="btn-primary">{t("Apply")}</button>
        {active && <Link href={`?${new URLSearchParams(keep)}`} className="btn-ghost">{t("Clear")}</Link>}
      </form>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-card text-left text-mut">
            <tr><th className="p-3">{t("Exam")}</th>{showAccount && <th className="p-3">Account</th>}<th className="p-3">{t("Teacher")}</th><th className="p-3">{t("Grade · Subject · Section")}</th><th className="p-3">{t("Status")}</th><th className="p-3 text-right">{t("Average")}</th><th className="p-3 text-right">{t("Published")}</th></tr>
          </thead>
          <tbody>
            {list.map((e) => {
              const table: Record<string, Record<string, number | null>> = {};
              const absent = new Set<string>();
              for (const m of e.marks) { (table[m.studentId] ??= {})[m.questionId] = m.status === "SCORED" ? Number(m.value) : null; if (m.status === "ABSENT") absent.add(m.studentId); }
              const ids = Object.keys(table).filter((id) => !absent.has(id));
              const a = ids.length ? agg(table, ids, e.questions.map((x) => ({ id: x.id, fullMarks: Number(x.fullMarks ?? 0), label: "", chapter: "", subchapter: null, type: "", bloom: "", demands: [] }))) : null;
              const s = STATUS[e.status];
              return (
                <tr key={e.id} className="border-t border-line">
                  <td className="p-3"><Link href={hrefFor(e.id)} className="font-semibold text-pri hover:underline">{e.title}</Link><small className="block text-mut">{t("Created")} {formatDate(e.createdAt)}{e.examDate && ` · ${t("exam")} ${formatDate(e.examDate)}`}</small></td>
                  {showAccount && <td className="p-3">{e.organisation.name}<small className="block text-mut">{e.organisation.type === "SCHOOL" ? "School" : "Independent teacher"}</small></td>}
                  <td className="p-3">{e.createdBy.name}</td>
                  <td className="p-3">{e.grade.name} · {e.subject.name} · {e.sections.map((x) => x.section.name).join(", ")}</td>
                  <td className="p-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>{t(s.label)}</span></td>
                  <td className="p-3 text-right">{a ? <span className={`rounded-full px-2 py-0.5 font-bold ${BAND_SOFT[a.band.k]} ${BAND_TEXT[a.band.k]}`}>{pct(a.p)} · {a.band.g}</span> : <span className="text-mut">—</span>}</td>
                  <td className="p-3 text-right">{e._count.publications} / {e._count.students}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={7} className="p-6 text-center text-mut">{all.length || active ? t("No exams match these filters.") : t("No exams yet.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
