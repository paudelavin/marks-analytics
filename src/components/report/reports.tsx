import { Fragment } from "react";
import Link from "next/link";
import { BLOOM, fmt } from "@/lib/exam-format";
import { formatDate } from "@/lib/licences";
import type { ReportData } from "@/lib/report";
import { BAND_BORDER, BAND_SOFT, BAND_TEXT, BANDS, agg, band, groupBy, level, pct, type Level } from "@/lib/report-math";
import { BandPill, BandStrip, BarRow, H3, ReportHead } from "./parts";

const bloomOf = (k: string) => BLOOM.find((b) => b.key === k)!;
const first = (name: string) => name.split(" ")[0];

// ───────── One student ─────────

export function StudentReport({ data, studentId, who }: { data: ReportData; studentId: string; who: "teacher" | "readonly" | "student" }) {
  const st = data.students.find((s) => s.id === studentId);
  if (!st) return null;
  const { exam, questions, marks } = data;
  const ids = [st.id];
  const lines = (
    <>
      {exam.school && <><b className="text-ink">{exam.school}</b><br /></>}
      ID: {st.code} | Roll: {st.rollNo}<br />
      {exam.grade} · Section {st.section} · {exam.subject}<br />
      {exam.title}{exam.examDate && ` · ${formatDate(exam.examDate)}`}<br />
      Teacher: {exam.teacher}
    </>
  );

  if (data.absent.includes(st.id)) {
    return (
      <ReportHead b={BANDS[4]} title={st.name} lines={lines} score="Absent" sub="">
        <p className="text-sm">Marked absent (*) for this exam, so there is no report. Absent students are left out of the section averages.</p>
      </ReportHead>
    );
  }

  const all = agg(marks, ids, questions);
  const attempted = data.attempted[st.id] ?? 0;
  const bl = groupBy(questions, (q) => q.bloom, data.order.bloom).map(([k, qs]) => ({ b: bloomOf(k), qs, a: agg(marks, ids, qs) }));
  const sorted = [...bl].sort((x, y) => y.a.p - x.a.p);
  const chapters = groupBy(questions, (q) => q.chapter, data.order.chapters).map(([k, qs]) => ({ k, qs, a: agg(marks, ids, qs) }));
  const weak = chapters.filter((c) => c.a.p < 35).map((c) => c.k);
  const demands = groupBy(questions, (q) => q.demands, data.order.demands).map(([k, qs]) => ({ k, a: agg(marks, ids, qs) }));
  const types = groupBy(questions, (q) => q.type, data.order.types).map(([k, qs]) => {
    const c: Record<Level, number> = { well: 0, partial: 0, missed: 0 };
    for (const q of qs) c[level(agg(marks, ids, [q]).p)]++;
    return { k, qs, c, a: agg(marks, ids, qs) };
  });
  const pub = data.publications[st.id];
  const incomplete = !data.complete.includes(st.id);

  return (
    <div>
      <ReportHead b={all.band} title={st.name} lines={lines} score={pct(all.p)} sub={`${fmt(all.o)} / ${fmt(all.f)} marks`}>
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[["Obtained marks", fmt(all.o)], ["Full marks", fmt(all.f)], ["Questions attempted", `${attempted} of ${questions.length}`], ["Attempt rate", pct((attempted / (questions.length || 1)) * 100)]].map(([l, v]) => (
            <div key={l} className="rounded-lg bg-bg p-3"><small className="block text-mut">{l}</small><b className="text-xl">{v}</b></div>
          ))}
        </div>
        <p className="mt-3 text-sm">
          {sorted.length > 1 && <>Strongest in <b>{sorted[0].b.en}</b> ({pct(sorted[0].a.p)}), weakest in <b>{sorted.at(-1)!.b.en}</b> ({pct(sorted.at(-1)!.a.p)}). </>}
          {weak.length ? <>Chapters to revise: <b>{weak.join(", ")}</b>.</> : "No chapter is below the 35% pass mark."}
        </p>
        {incomplete && who !== "student" && <p className="mt-2 text-sm font-semibold text-b2">Some marks for this student are still blank; blanks count as 0.</p>}
      </ReportHead>

      {pub?.note && (
        <div className="mt-4 rounded-2xl bg-pri/5 p-4">
          <h3 className="font-bold">{who === "teacher" ? `Your note to ${first(st.name)}` : who === "student" ? "Note from your teacher" : `Teacher note to ${first(st.name)}`} <span className="text-sm font-normal text-mut">शिक्षकको सुझाव</span></h3>
          <p className="mt-1 whitespace-pre-wrap">{pub.note}</p>
          <small className="text-mut">{exam.subject} teacher · {formatDate(pub.noteUpdatedAt ?? pub.publishedAt)}</small>
        </div>
      )}

      <H3>Question by question</H3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-2">
        {questions.map((q) => {
          const v = marks[st.id]?.[q.id];
          const b = band(q.fullMarks ? ((v ?? 0) / q.fullMarks) * 100 : 0);
          return (
            <div key={q.id} title={b.en} className={`rounded-lg border-2 px-2 py-1.5 text-center leading-tight ${BAND_BORDER[b.k]} ${BAND_SOFT[b.k]}`}>
              <b className="block text-lg">{q.label}</b>
              <span className={`text-sm font-bold ${BAND_TEXT[b.k]}`}>{v == null ? "N/A" : fmt(v)} / {fmt(q.fullMarks)}</span>
            </div>
          );
        })}
      </div>

      <H3 np="संज्ञानात्मक क्षेत्र">1. Cognitive performance (Bloom level)</H3>
      {bl.map(({ b, qs, a }) => <BarRow key={b.key} label={<>{b.en} <span className="font-normal text-mut">{b.np}</span></>} sub={`${b.hint} · ${qs.length} Q · ${fmt(a.o)}/${fmt(a.f)}`} p={a.p} b={a.band} />)}

      <H3 np="पाठगत">2. Chapter-wise performance</H3>
      {chapters.map(({ k, qs, a }) => {
        const subs = [...new Set(qs.map((q) => q.subchapter).filter(Boolean))];
        return <BarRow key={k} label={k} sub={`${qs.length} Q${subs.length ? ` · ${subs.join(", ")}` : ""} · ${fmt(a.o)}/${fmt(a.f)}`} p={a.p} b={a.band} />;
      })}

      <H3 np="प्रश्नको माग">3. Question demand performance</H3>
      <div className="grid gap-3 sm:grid-cols-3">
        {([["well", "Answered well", "राम्रो", 4], ["partial", "Partially answered", "आंशिक", 2], ["missed", "Missed most", "छुटेको", 1]] as const).map(([lv, t, np, k]) => {
          const list = demands.filter((d) => level(d.a.p) === lv);
          return (
            <div key={lv} className={`rounded-xl p-4 ${BAND_SOFT[k]}`}>
              <h4 className={`font-bold ${BAND_TEXT[k]}`}>{t} <small>{np}</small></h4>
              {list.length ? <ul className="mt-1 list-disc pl-5 text-sm">{list.map((d) => <li key={d.k}>{d.k} <small className="text-mut">{pct(d.a.p)}</small></li>)}</ul> : <small className="text-mut">None</small>}
            </div>
          );
        })}
      </div>

      <H3 np="प्रश्नको प्रकार">4. Question type performance</H3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-mut"><tr><th className="py-2">Question type</th><th className="text-right">Questions</th><th className="text-right">Well</th><th className="text-right">Partial</th><th className="text-right">Missed</th><th className="text-right">Score</th><th className="pl-4">Performance</th></tr></thead>
          <tbody>
            {types.map(({ k, qs, c, a }) => (
              <tr key={k} className="border-t border-line">
                <td className="py-2 font-bold">{k}</td><td className="text-right">{qs.length}</td><td className="text-right">{c.well}</td><td className="text-right">{c.partial}</td><td className="text-right">{c.missed}</td><td className="text-right">{pct(a.p)}</td><td className="pl-4"><BandPill b={a.band} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ───────── A section, or the whole class ─────────

export function GroupReport({ data, sectionIds, label, studentHref, publish, pub = "", pubHref }: {
  data: ReportData;
  sectionIds: string[];
  label: string;
  studentHref: (id: string) => string;
  publish?: React.ReactNode;
  /** "", "published" or "unpublished": filters the students table. */
  pub?: string;
  pubHref?: (v: string) => string;
}) {
  const { exam, questions, marks } = data;
  const inGroup = data.students.filter((s) => sectionIds.includes(s.sectionId));
  const absent = inGroup.filter((s) => data.absent.includes(s.id));
  const sat = inGroup.filter((s) => !data.absent.includes(s.id));
  // The report-status filter narrows the whole report, not just the table.
  const present = sat.filter((s) => !pub || (pub === "published") === !!data.publications[s.id]);
  const pubNav = pubHref && (
    <nav className="mt-4 flex w-fit gap-1 rounded-lg border border-line bg-card p-1 text-sm" aria-label="Filter by report status">
      {[["", `All students (${sat.length})`], ["published", `Published (${sat.filter((s) => data.publications[s.id]).length})`], ["unpublished", `Not published (${sat.filter((s) => !data.publications[s.id]).length})`]].map(([v, l]) => (
        <Link key={v} href={pubHref(v)} scroll={false} aria-current={pub === v ? "page" : undefined}
          className={`rounded-md px-3 py-1.5 font-semibold ${pub === v ? "bg-bg text-pri shadow-sm" : "text-mut hover:text-ink"}`}>{l}</Link>
      ))}
    </nav>
  );
  if (!sat.length) return <p className="card mt-4 p-5 text-sm">Every student here is marked absent, or no marks are entered yet.</p>;
  if (!present.length) return <>{pubNav}{publish}<p className="card mt-4 p-6 text-center text-sm text-mut">No data to show. {pub === "published" ? "No report here has been published yet." : "Every report here is published."}</p></>;
  const ids = present.map((s) => s.id);
  const avg = agg(marks, ids, questions);
  const rows = present.map((s) => ({ s, a: agg(marks, [s.id], questions) })).sort((x, y) => y.a.p - x.a.p);

  return (
    <div>
      {pubNav}
      <ReportHead
        b={avg.band}
        title={`${exam.grade} · ${label}${pub ? (pub === "published" ? " · published reports" : " · not published") : ""}`}
        lines={<>{exam.school && <><b className="text-ink">{exam.school}</b><br /></>}{exam.subject} · {exam.title} · Teacher: {exam.teacher}<br />{present.length} students{absent.length > 0 && ` · ${absent.length} absent (${absent.map((s) => s.name).join(", ")})`}</>}
        score={pct(avg.p)}
        sub={`avg ${fmt(avg.o)} / ${fmt(avg.f)}`}
      >
        <small className="text-mut">Students in each band, Advanced to Unattempted</small>
        <BandStrip bands={rows.map((r) => r.a.band).sort((a, b) => b.k - a.k)} />
      </ReportHead>
      {publish}

      <H3>Students</H3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="text-left text-mut"><tr><th className="py-2">Rank</th><th>Student</th><th>Section</th><th className="text-right">Score</th><th className="text-right">%</th><th className="pl-4">Band</th><th>Report</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.s.id} className="border-t border-line">
                <td className="py-2">{i + 1}</td>
                <td><Link href={studentHref(r.s.id)} className={`font-semibold hover:underline ${data.publications[r.s.id] ? "text-b4" : "text-acc"}`}>{r.s.name}</Link></td>
                <td>{r.s.section}</td>
                <td className="text-right">{fmt(r.a.o)} / {fmt(r.a.f)}</td>
                <td className="text-right">{pct(r.a.p)}</td>
                <td className="pl-4"><BandPill b={r.a.band} short /></td>
                <td>{data.publications[r.s.id] ? <small className="font-bold text-b4">Published</small> : <small className="font-bold text-acc">Not published</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <H3>Each question: how many students reached each band</H3>
      <div className="space-y-1.5">
        {questions.map((q) => {
          const a = agg(marks, ids, [q]);
          return (
            <div key={q.id} className="grid grid-cols-[3.5em_1fr_3.5em] items-center gap-3">
              <b>{q.label}</b>
              <BandStrip bands={present.map((s) => band(q.fullMarks ? ((marks[s.id]?.[q.id] ?? 0) / q.fullMarks) * 100 : 0)).sort((a, b) => b.k - a.k)} />
              <b className={`text-right ${BAND_TEXT[a.band.k]}`}>{pct(a.p)}</b>
            </div>
          );
        })}
      </div>

      <div className="grid gap-x-8 lg:grid-cols-2">
        <div>
          <H3>Bloom level, average</H3>
          {groupBy(questions, (q) => q.bloom, data.order.bloom).map(([k, qs]) => {
            const b = bloomOf(k), a = agg(marks, ids, qs);
            return <BarRow key={k} label={<>{b.en} <span className="font-normal text-mut">{b.np}</span></>} sub={`${qs.length} Q`} p={a.p} b={a.band} />;
          })}
        </div>
        <div>
          <H3>Chapters, average</H3>
          {groupBy(questions, (q) => q.chapter, data.order.chapters).map(([k, qs]) => {
            const a = agg(marks, ids, qs);
            return <BarRow key={k} label={k} sub={`${qs.length} Q`} p={a.p} b={a.band} />;
          })}
        </div>
      </div>
      <div className="grid gap-x-8 lg:grid-cols-2">
        <div>
          <H3>Question demands, average</H3>
          {groupBy(questions, (q) => q.demands, data.order.demands).map(([k, qs]) => {
            const a = agg(marks, ids, qs);
            return <BarRow key={k} label={k} sub={`${qs.length} Q · ${level(a.p)}`} p={a.p} b={a.band} />;
          })}
        </div>
        <div>
          <H3>Question types, average</H3>
          {groupBy(questions, (q) => q.type, data.order.types).map(([k, qs]) => {
            const a = agg(marks, ids, qs);
            return <BarRow key={k} label={k} sub={`${qs.length} Q`} p={a.p} b={a.band} />;
          })}
        </div>
      </div>
    </div>
  );
}

/** Sections side by side, for the whole-class report. */
export function CompareSections({ data }: { data: ReportData }) {
  const { questions, marks } = data;
  const by = data.exam.sections
    .map((sec) => ({ sec, ids: data.students.filter((s) => s.sectionId === sec.id && !data.absent.includes(s.id)).map((s) => s.id) }))
    .filter((x) => x.ids.length);
  if (by.length < 2) return null;
  const cell = (ids: string[], qs: typeof questions) => {
    const a = agg(marks, ids, qs);
    return <td className="py-1.5 text-right"><span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${BAND_SOFT[a.band.k]} ${BAND_TEXT[a.band.k]}`}>{pct(a.p)}</span></td>;
  };
  return (
    <div>
      <H3 np="शाखागत तुलना">Sections side by side</H3>
      {by.map(({ sec, ids }) => { const a = agg(marks, ids, questions); return <BarRow key={sec.id} label={`Section ${sec.name}`} sub={`${ids.length} students present`} p={a.p} b={a.band} />; })}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-mut"><tr><th className="py-2">Area</th>{by.map(({ sec }) => <th key={sec.id} className="text-right">Section {sec.name}</th>)}</tr></thead>
          <tbody>
            {groupBy(questions, (q) => q.bloom, data.order.bloom).map(([k, qs]) => (
              <tr key={k} className="border-t border-line"><td className="py-1.5"><b>{bloomOf(k).en}</b> <small className="text-mut">{bloomOf(k).np}</small></td>{by.map(({ sec, ids }) => <Fragment key={sec.id}>{cell(ids, qs)}</Fragment>)}</tr>
            ))}
            {groupBy(questions, (q) => q.chapter, data.order.chapters).map(([k, qs]) => (
              <tr key={k} className="border-t border-line"><td className="py-1.5">{k}</td>{by.map(({ sec, ids }) => <Fragment key={sec.id}>{cell(ids, qs)}</Fragment>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
