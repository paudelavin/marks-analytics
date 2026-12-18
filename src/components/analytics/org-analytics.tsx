import Link from "next/link";
import { db } from "@/lib/db";
import { orgGrades } from "@/lib/org";
import { readRange } from "@/lib/date-range";
import { orgAnalytics } from "@/lib/analytics";
import { band, pct, BAND_TEXT, grade } from "@/lib/report-math";
import { BandPill, BandStrip, BarRow } from "@/components/report/parts";
import { DateRangeFields } from "@/components/date-range-fields";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

function Tile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="card bg-bg p-4">
      <div className="text-sm text-mut">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-mut">{sub}</div>}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-3 text-sm text-mut">{children}</p>;
}

/** School-wide (or independent teacher-wide) analytics. Read-only. */
export async function OrgAnalytics({ organisationId, isSchool, base, sp }: { organisationId: string; isSchool: boolean; base: string; sp: SP }) {
  const gradeId = one(sp.grade), subjectId = one(sp.subject), teacherId = one(sp.teacher), q = one(sp.q).trim().toLowerCase(), sort = one(sp.sort) || "low";
  const range = readRange(sp);
  const grades = await orgGrades(organisationId);
  const [subjects, teachers, a] = await Promise.all([
    db.subject.findMany({ where: { gradeId: { in: gradeId ? [gradeId] : grades.map((g) => g.id) } }, include: { grade: true }, orderBy: [{ grade: { sortOrder: "asc" } }, { sortOrder: "asc" }] }),
    isSchool ? db.user.findMany({ where: { organisationId, role: "TEACHER" }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : Promise.resolve([]),
    orgAnalytics(organisationId, { gradeId: gradeId || undefined, subjectId: subjectId || undefined, teacherId: teacherId || undefined, range }),
  ]);
  const t = a.totals;
  const filtered = !!(gradeId || subjectId || teacherId || range.from || range.to);

  let students = a.students.filter((s) => !q || s.name.toLowerCase().includes(q) || s.rollNo.toLowerCase() === q || s.code.toLowerCase().includes(q));
  students = students.sort((x, y) =>
    sort === "name" ? x.name.localeCompare(y.name)
    : sort === "high" ? (y.score ?? -1) - (x.score ?? -1)
    : (x.score ?? 101) - (y.score ?? 101),
  );
  const shown = students.slice(0, 200);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Analytics <span className="text-base font-normal text-mut">विश्लेषण</span></h1>
        <p className="text-sm text-mut">How every grade, section, subject{isSchool ? ", teacher" : ""} and student is doing, from all exams with marks. Absent students are left out; N/A and blank marks count as 0.</p>
      </div>

      <form className="card flex flex-wrap items-end gap-3 bg-bg p-4" method="get">
        <div>
          <label className="label" htmlFor="f-grade">Grade</label>
          <select id="f-grade" name="grade" defaultValue={gradeId} className="input w-36">
            <option value="">All grades</option>
            {grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-subject">Subject</label>
          <select id="f-subject" name="subject" defaultValue={subjectId} className="input w-48">
            <option value="">All subjects</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{gradeId ? s.name : `${s.grade.name} · ${s.name}`}</option>)}
          </select>
        </div>
        {isSchool && (
          <div>
            <label className="label" htmlFor="f-teacher">Teacher</label>
            <select id="f-teacher" name="teacher" defaultValue={teacherId} className="input w-44">
              <option value="">All teachers</option>
              {teachers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
        )}
        <DateRangeFields from={range.from} to={range.to} label="Exam date" />
        <button className="btn-primary">Apply</button>
        {filtered && <Link href={base} className="btn-ghost">Clear</Link>}
      </form>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Tile label="Students" value={t.students} />
        <Tile label="Exams with marks" value={t.exams} sub={`${t.complete} fully marked`} />
        <Tile label="Results" value={t.results} sub={t.absent ? `${t.absent} absent, left out` : "one per student per exam"} />
        <Tile label="Average score" value={t.score == null ? "–" : <span className={BAND_TEXT[band(t.score).k]}>{pct(t.score)} <small>{grade(t.score).g}</small></span>} sub={t.score == null ? undefined : <BandPill b={band(t.score)} short />} />
        <Tile label="Reports published" value={t.results ? `${t.published} / ${t.results}` : "–"} sub={t.results ? `${pct((t.published * 100) / t.results)} of results` : undefined} />
      </div>

      {t.results === 0 ? (
        <div className="card bg-bg p-8 text-center text-mut">No results yet{filtered ? " for these filters" : ""}. Analytics fill in as teachers enter marks.</div>
      ) : (
        <>
          <section className="card bg-bg p-5">
            <h2 className="mb-1 text-lg font-bold">Results by performance level</h2>
            <p className="mb-3 text-sm text-mut">Every student&apos;s score in every exam, grouped by CDC band.</p>
            <BandStrip bands={a.resultScores.map(band)} />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card bg-bg p-5">
              <h2 className="mb-2 text-lg font-bold">By grade and section</h2>
              {a.bySection.length ? a.bySection.map((s) => <BarRow key={s.id} label={s.label} sub={`${s.results} results`} p={s.score} b={band(s.score)} />) : <Empty>No sections with results.</Empty>}
            </section>
            <section className="card bg-bg p-5">
              <h2 className="mb-2 text-lg font-bold">By subject</h2>
              {a.bySubject.map((s) => <BarRow key={s.id} label={s.label} sub={`${s.grade} · ${s.exams} exam${s.exams === 1 ? "" : "s"}`} p={s.score} b={band(s.score)} />)}
            </section>
          </div>

          {isSchool && (
            <section className="card bg-bg p-5">
              <h2 className="mb-2 text-lg font-bold">By teacher</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-mut"><tr><th className="p-2">Teacher</th><th className="p-2">Exams</th><th className="p-2">Results</th><th className="p-2">Reports published</th><th className="p-2">Average score</th></tr></thead>
                  <tbody>
                    {a.byTeacher.map((x) => (
                      <tr key={x.id} className="border-t border-line">
                        <td className="p-2 font-semibold">{x.name}</td>
                        <td className="p-2">{x.exams}</td>
                        <td className="p-2">{x.results}</td>
                        <td className="p-2">{x.results ? `${x.published} of ${x.results}` : "–"}</td>
                        <td className="p-2">{x.score == null ? "–" : <span className="flex items-center gap-2"><b className={BAND_TEXT[band(x.score).k]}>{pct(x.score)} <small title="CDC letter grade">{grade(x.score).g}</small></b><BandPill b={band(x.score)} short /></span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="card bg-bg p-5">
            <h2 className="mb-1 text-lg font-bold">Chapters needing attention</h2>
            <p className="mb-2 text-sm text-mut">Lowest-scoring chapters first, across all exams in view.</p>
            {a.byChapter.slice(0, 10).map((c) => <BarRow key={c.id} label={c.label} sub={c.sub} p={c.score} b={band(c.score)} />)}
            {a.byChapter.length > 10 && <p className="mt-2 text-xs text-mut">Showing the 10 lowest of {a.byChapter.length} chapters.</p>}
          </section>
        </>
      )}

      <section className="card bg-bg p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Students</h2>
            <p className="text-sm text-mut">Each student&apos;s average across all their exams. Open one to see every result by subject.</p>
          </div>
          <form method="get" className="flex flex-wrap items-end gap-2">
            {Object.entries({ grade: gradeId, subject: subjectId, teacher: teacherId, from: range.from, to: range.to }).map(([k, v]) => v ? <input key={k} type="hidden" name={k} value={v} /> : null)}
            <input name="q" defaultValue={one(sp.q)} placeholder="Search name, roll no or ID" aria-label="Search students" className="input w-56" />
            <select name="sort" defaultValue={sort} aria-label="Sort students" className="input w-44">
              <option value="low">Lowest score first</option>
              <option value="high">Highest score first</option>
              <option value="name">Name A–Z</option>
            </select>
            <button className="btn-ghost">Go</button>
          </form>
        </div>
        {shown.length === 0 ? (
          <Empty>No students match.</Empty>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-sm">
              <thead className="bg-card text-left text-mut"><tr><th className="p-2.5">Student</th><th className="p-2.5">Class</th><th className="p-2.5">Exams</th><th className="p-2.5">Average</th><th className="p-2.5"></th></tr></thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.id} className="border-t border-line">
                    <td className="p-2.5"><b>{s.name}</b> <span className="text-mut">· Roll {s.rollNo} · {s.code}</span></td>
                    <td className="p-2.5">{s.cls}</td>
                    <td className="p-2.5">{s.exams}</td>
                    <td className="p-2.5">{s.score == null ? <span className="text-mut">No results</span> : <span className="flex items-center gap-2"><b className={BAND_TEXT[band(s.score).k]}>{pct(s.score)} <small title="CDC letter grade">{grade(s.score).g}</small></b><BandPill b={band(s.score)} short /></span>}</td>
                    <td className="p-2.5 text-right"><Link href={`${base}/students/${s.id}`} className="font-semibold text-pri hover:underline">Results →</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {students.length > shown.length && <p className="mt-2 text-xs text-mut">Showing 200 of {students.length}. Search or filter by grade to narrow down.</p>}
      </section>
    </div>
  );
}
