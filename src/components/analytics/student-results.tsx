import Link from "next/link";
import { notFound } from "next/navigation";
import { studentResults } from "@/lib/analytics";
import { formatDate } from "@/lib/licences";
import { band, pct, BAND_TEXT, grade } from "@/lib/report-math";
import { BandPill, BarRow } from "@/components/report/parts";
import { fmt } from "@/lib/exam-format";

/** One student's results across all subjects and exams, for the school admin or independent teacher. */
export async function StudentResults({ organisationId, studentId, back, examHref }: {
  organisationId: string; studentId: string; back: string; examHref: (examId: string) => string;
}) {
  const r = await studentResults(organisationId, studentId);
  if (!r) notFound();
  const { student } = r;
  return (
    <div className="space-y-6">
      <div>
        <Link href={back} className="text-sm text-pri">← Analytics</Link>
        <h1 className="text-2xl font-bold">{student.user.name}</h1>
        <p className="text-sm text-mut">{student.section.grade.name} · Section {student.section.name} · Roll {student.rollNo} · ID {student.studentCode} · {student.user.email}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card bg-bg p-4"><div className="text-sm text-mut">Exams taken</div><div className="mt-1 text-2xl font-bold">{r.taken}</div></div>
        <div className="card bg-bg p-4"><div className="text-sm text-mut">Absent</div><div className="mt-1 text-2xl font-bold">{r.absent}</div></div>
        <div className="card bg-bg p-4">
          <div className="text-sm text-mut">Overall score</div>
          <div className="mt-1 text-2xl font-bold">{r.score == null ? "–" : <span className={BAND_TEXT[band(r.score).k]}>{pct(r.score)} <small>{grade(r.score).g}</small></span>}</div>
        </div>
        <div className="card bg-bg p-4"><div className="text-sm text-mut">Level</div><div className="mt-2">{r.score == null ? "–" : <BandPill b={band(r.score)} />}</div></div>
      </div>

      <section className="card bg-bg p-5">
        <h2 className="mb-2 text-lg font-bold">By subject</h2>
        {r.subjects.length === 0 ? <p className="text-sm text-mut">No exams yet.</p> : r.subjects.map((s) =>
          s.score == null
            ? <p key={s.id} className="border-b border-line py-2.5 text-sm"><b>{s.label}</b> <span className="text-mut">· no results yet</span></p>
            : <BarRow key={s.id} label={s.label} sub={`${s.exams} exam${s.exams === 1 ? "" : "s"}`} p={s.score} b={band(s.score)} />,
        )}
      </section>

      <section className="card bg-bg p-5">
        <h2 className="mb-2 text-lg font-bold">Every exam</h2>
        {r.rows.length === 0 ? <p className="text-sm text-mut">No exams yet.</p> : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-sm">
              <thead className="bg-card text-left text-mut"><tr><th className="p-2.5">Date</th><th className="p-2.5">Subject</th><th className="p-2.5">Exam</th><th className="p-2.5">Teacher</th><th className="p-2.5">Marks</th><th className="p-2.5">Score</th><th className="p-2.5">Report</th><th className="p-2.5"></th></tr></thead>
              <tbody>
                {r.rows.map(({ exam, result }) => {
                  const p = result && !result.absent ? (result.obtained * 100) / result.full : null;
                  return (
                    <tr key={exam.id} className="border-t border-line">
                      <td className="whitespace-nowrap p-2.5">{formatDate(exam.date)}</td>
                      <td className="p-2.5">{exam.subject}</td>
                      <td className="p-2.5 font-semibold">{exam.title}</td>
                      <td className="p-2.5">{exam.teacher}</td>
                      <td className="whitespace-nowrap p-2.5">{!result ? <span className="text-mut">Not entered</span> : result.absent ? <span className="text-mut">Absent</span> : `${fmt(result.obtained)} / ${fmt(result.full)}`}</td>
                      <td className="p-2.5">{p == null ? "–" : <span className="flex items-center gap-2"><b className={BAND_TEXT[band(p).k]}>{pct(p)} <small title="CDC letter grade">{grade(p).g}</small></b><BandPill b={band(p)} short /></span>}</td>
                      <td className="p-2.5">{result?.published ? <span className="font-semibold text-b4">Published</span> : <span className="text-acc">Not published</span>}</td>
                      <td className="p-2.5 text-right"><Link href={examHref(exam.id)} className="font-semibold text-pri hover:underline">Open report →</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
