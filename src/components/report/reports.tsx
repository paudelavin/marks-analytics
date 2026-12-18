import { Fragment } from "react";
import Link from "next/link";
import { BLOOM, fmt } from "@/lib/exam-format";
import { formatDate } from "@/lib/licences";
import type { ReportData } from "@/lib/report";
import { ABSENT_BAND, BAND_BORDER, BAND_SOFT, BAND_TEXT, LEVEL_GRADES, agg, band, groupBy, level, pct, type Level } from "@/lib/report-math";
import { BandPill, BandStrip, BarRow, H3, ReportHead, SubRows } from "./parts";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/shared";

const bloomOf = (k: string) => BLOOM.find((b) => b.key === k)!;
const first = (name: string) => name.split(" ")[0];

/** Subchapter scores within one chapter's questions (questions without a subchapter are skipped). */
function subRows(marks: ReportData["marks"], ids: string[], qs: ReportData["questions"]) {
  const withSub = qs.filter((q) => q.subchapter);
  return groupBy(withSub, (q) => q.subchapter!, []).map(([k, sq]) => { const a = agg(marks, ids, sq); return { k, n: sq.length, p: a.p, b: a.band }; });
}

/** N/A (not attempted) answers among these students and questions: they count as 0 but are reported separately. */
function notAttempted(data: ReportData, ids: string[], qs: { id: string; fullMarks: number }[]) {
  let count = 0, marks = 0;
  for (const sid of ids) {
    const na = data.notAttempted[sid];
    if (!na?.length) continue;
    for (const q of qs) if (na.includes(q.id)) { count++; marks += q.fullMarks; }
  }
  return { count, marks };
}
/** " · 2 not attempted", or nothing. */
const naNote = (n: { count: number }, t: T) => (n.count ? ` · ${t("{n} not attempted", { n: n.count })}` : "");
/** A Bloom level's name, with the Nepali name beside it in the English view. */
const bloomName = (b: (typeof BLOOM)[number], t: T) => <>{t(b.en)} {t(b.en) !== b.np && <span className="font-normal text-mut">{b.np}</span>}</>;

// ───────── One student ─────────

/** The school's logo (if uploaded) and name, on the first line of a report. Independent teachers show it only with a logo or a chosen report name. */
function Issuer({ exam }: { exam: ReportData["exam"] }) {
  if (!exam.school && !exam.logo && exam.issuer === exam.teacher) return null;
  return (
    <span className="mb-1 flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {exam.logo && <img src={exam.logo} alt="" className="h-7 w-7 object-contain" />}
      <b className="text-ink">{exam.issuer}</b>
    </span>
  );
}

export async function StudentReport({ data, studentId, who }: { data: ReportData; studentId: string; who: "teacher" | "readonly" | "student" }) {
  const t = await getT();
  const st = data.students.find((s) => s.id === studentId);
  if (!st) return null;
  const { exam, questions, marks } = data;
  const ids = [st.id];
  const lines = (
    <>
      <Issuer exam={exam} />
      {t("ID")}: {st.code} | {t("Roll")}: {st.rollNo}<br />
      {exam.grade} · {t("Section")} {st.section} · {exam.subject}<br />
      {exam.title}{exam.examDate && ` · ${formatDate(exam.examDate)}`}<br />
      {t("Teacher")}: {exam.teacher}
    </>
  );

  if (data.absent.includes(st.id)) {
    return (
      <section data-pdf-block>
      <ReportHead b={ABSENT_BAND} photo={st.photo} title={st.name} lines={lines} score={t("Absent")} sub="">
        <p className="text-sm">{t("Marked absent (*) for this exam, so there is no report. Absent students are left out of the section averages.")}</p>
      </ReportHead>
      </section>
    );
  }

  const all = agg(marks, ids, questions);
  const na = notAttempted(data, ids, questions);
  const naOf = (qs: { id: string; fullMarks: number }[]) => naNote(notAttempted(data, ids, qs), t);
  const attempted = data.attempted[st.id] ?? 0;
  const bl = groupBy(questions, (q) => q.bloom, data.order.bloom).map(([k, qs]) => ({ b: bloomOf(k), qs, a: agg(marks, ids, qs) }));
  const sorted = [...bl].sort((x, y) => y.a.p - x.a.p);
  const chapters = groupBy(questions, (q) => q.chapter, data.order.chapters).map(([k, qs]) => ({ k, qs, a: agg(marks, ids, qs) }));
  // Sections follow the tags this subject uses (the superadmin switches them per subject).
  const byChapter = exam.usesChapters, byDemand = exam.usesDemands, byType = exam.usesTypes;
  let sec = 1;
  const num = () => ++sec;
  const weak = chapters.filter((c) => c.a.p < 35).map((c) => c.k);
  const demands = groupBy(questions, (q) => q.demands, data.order.demands).map(([k, qs]) => ({ k, a: agg(marks, ids, qs), na: naOf(qs) }));
  const types = groupBy(questions, (q) => q.type, data.order.types).map(([k, qs]) => {
    const c: Record<Level, number> = { well: 0, partial: 0, missed: 0 };
    for (const q of qs) c[level(agg(marks, ids, [q]).p)]++;
    return { k, qs, c, a: agg(marks, ids, qs) };
  });
  const pub = data.publications[st.id];
  const incomplete = !data.complete.includes(st.id);

  return (
    <div>
      <section data-pdf-block>
      <ReportHead b={all.band} p={all.p} photo={st.photo} title={st.name} lines={lines} score={pct(all.p)} sub={`${fmt(all.o)} / ${fmt(all.f)} ${t("marks")}`}>
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[[t("Obtained marks"), fmt(all.o)], [t("Full marks"), fmt(all.f)], [t("Questions attempted"), t("{a} of {b}", { a: attempted, b: questions.length })], [t("Attempt rate"), pct((attempted / (questions.length || 1)) * 100)]].map(([l, v]) => (
            <div key={l} className="rounded-lg bg-bg p-3"><small className="block text-mut">{l}</small><b className="text-xl">{v}</b></div>
          ))}
        </div>
        {na.count > 0 && (
          <p className="mt-3 text-sm">
            <b>{t("Not attempted (N/A)")}:</b> {t("{n} questions ({m} marks). These count as 0 in the score.", { n: na.count, m: fmt(na.marks) })}
          </p>
        )}
        <p className="mt-3 text-sm">
          {sorted.length > 1 && <>{t("Strongest in")} <b>{t(sorted[0].b.en)}</b> ({pct(sorted[0].a.p)}), {t("weakest in")} <b>{t(sorted.at(-1)!.b.en)}</b> ({pct(sorted.at(-1)!.a.p)}). </>}
          {byChapter
            ? weak.length ? <>{t("Chapters to revise")}: <b>{weak.join(", ")}</b>.</> : t("No chapter is NG (below the 35% pass mark).")
            : byType ? (() => { const w = types.filter((x) => x.a.p < 35).map((x) => x.k); return w.length ? <>{t("Skills to practise")}: <b>{w.join(", ")}</b>.</> : t("No skill is NG (below the 35% pass mark)."); })() : null}
        </p>
        {incomplete && who !== "student" && <p className="mt-2 text-sm font-semibold text-b2">{t("Some marks for this student are still blank; blanks count as 0.")}</p>}
      </ReportHead>
      </section>

      {pub?.note && (
        <section data-pdf-block>
        <div className="mt-4 rounded-2xl bg-pri/5 p-4">
          <h3 className="font-bold">{who === "teacher" ? t("Your note to {name}", { name: first(st.name) }) : who === "student" ? t("Note from your teacher") : t("Teacher note to {name}", { name: first(st.name) })}</h3>
          <p className="mt-1 whitespace-pre-wrap">{pub.note}</p>
        </div>
        </section>
      )}

      <section data-pdf-block>
      <H3>{t("Question by question")}</H3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-2">
        {questions.map((q) => {
          const v = marks[st.id]?.[q.id];
          if (v == null) {
            const isNa = data.notAttempted[st.id]?.includes(q.id);
            return (
              <div key={q.id} title={isNa ? t("Not attempted (counts as 0)") : t("No mark entered yet (counts as 0)")} className="rounded-lg border-2 border-dashed border-mut/50 bg-bg px-2 py-1.5 text-center leading-tight">
                <b className="block text-lg">{q.label}</b>
                <span className="text-sm font-bold text-mut">{isNa ? "N/A" : "–"} / {fmt(q.fullMarks)}</span>
              </div>
            );
          }
          // An attempted answer that scored 0 shows as Weak (red), so it stands apart from N/A.
          const p = q.fullMarks ? (v / q.fullMarks) * 100 : 0;
          const b = band(p);
          return (
            <div key={q.id} title={`${b.g} ${t(b.en)}${v === 0 ? ` (${t("attempted, scored 0")})` : ""}`} className={`rounded-lg border-2 px-2 py-1.5 text-center leading-tight ${BAND_BORDER[b.k]} ${BAND_SOFT[b.k]}`}>
              <b className="block text-lg">{q.label}</b>
              <span className={`text-sm font-bold ${BAND_TEXT[b.k]}`}>{fmt(v)} / {fmt(q.fullMarks)}</span>
              <small className={`block text-[11px] font-bold ${BAND_TEXT[b.k]}`}>{b.g}</small>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-mut">{t("A dashed grey box is N/A (not attempted). A box with 0 means the question was attempted but scored 0 (NG). Both count as 0. The letter under each mark is its CDC grade.")}</p>

      </section>
      <section data-pdf-block>
      <H3 np="संज्ञानात्मक क्षेत्र">1. {t("Cognitive performance (Bloom level)")}</H3>
      {bl.map(({ b, qs, a }) => <BarRow key={b.key} label={bloomName(b, t)} sub={`${t(b.hint)} · ${qs.length} ${t("Q")} · ${fmt(a.o)}/${fmt(a.f)}${naOf(qs)}`} p={a.p} b={a.band} />)}

      </section>
      {byChapter && <section data-pdf-block>
      <H3 np="पाठगत">{num()}. {t("Chapter-wise performance")}</H3>
      {chapters.map(({ k, qs, a }) => {
        return <Fragment key={k}><BarRow label={k} sub={`${qs.length} ${t("Q")} · ${fmt(a.o)}/${fmt(a.f)}${naOf(qs)}`} p={a.p} b={a.band} /><SubRows rows={subRows(marks, ids, qs)} /></Fragment>;
      })}
      </section>}
      {byDemand && <section data-pdf-block>
      <H3 np="प्रश्नको माग">{num()}. {t("Question demand performance")}</H3>
      <div className="grid gap-3 sm:grid-cols-3">
        {([["well", "Answered well", "राम्रो", 4], ["partial", "Partially answered", "आंशिक", 2], ["missed", "Missed most", "छुटेको", 1]] as const).map(([lv, title, np, k]) => {
          const list = demands.filter((d) => level(d.a.p) === lv);
          return (
            <div key={lv} className={`rounded-xl p-4 ${BAND_SOFT[k]}`}>
              <h4 className={`font-bold ${BAND_TEXT[k]}`}>{t(title)} {t(title) === title && <small>{np}</small>} <small className="font-semibold opacity-80">({t(LEVEL_GRADES[lv])})</small></h4>
              {list.length ? <ul className="mt-1 list-disc pl-5 text-sm">{list.map((d) => <li key={d.k}>{d.k} <small className="text-mut">{pct(d.a.p)} · {d.a.band.g}{d.na}</small></li>)}</ul> : <small className="text-mut">{t("None")}</small>}
            </div>
          );
        })}
      </div>

      </section>}
      {byType && <section data-pdf-block>
      <H3 np="प्रश्नको प्रकार">{num()}. {t("Question type performance")}</H3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-mut"><tr><th className="py-2">{t("Question type")}</th><th className="text-right">{t("Questions")}</th><th className="text-right">{t("Well")} <small className="font-normal">(A+–B)</small></th><th className="text-right">{t("Partial")} <small className="font-normal">(C+–D)</small></th><th className="text-right">{t("Missed")} <small className="font-normal">(NG)</small></th><th className="text-right">{t("Score")}</th><th className="pl-4">{t("Letter grade")}</th></tr></thead>
          <tbody>
            {types.map(({ k, qs, c, a }) => (
              <tr key={k} className="border-t border-line">
                <td className="py-2 font-bold">{k}{naOf(qs) && <small className="block font-normal text-mut">{naOf(qs).slice(3)}</small>}</td><td className="text-right">{qs.length}</td><td className="text-right">{c.well}</td><td className="text-right">{c.partial}</td><td className="text-right">{c.missed}</td><td className="text-right">{pct(a.p)}</td><td className="pl-4"><BandPill b={a.band} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </section>}
    </div>
  );
}

// ───────── A section, or the whole class ─────────

export async function GroupReport({ data, sectionIds, label, studentHref, teacher = false }: {
  data: ReportData;
  /** Shows the question quality check (web only, for the teacher who set the exam). */
  teacher?: boolean;
  sectionIds: string[];
  label: string;
  studentHref: (id: string) => string;
}) {
  const t = await getT();
  const { exam, questions, marks } = data;
  const inGroup = data.students.filter((s) => sectionIds.includes(s.sectionId));
  const absent = inGroup.filter((s) => data.absent.includes(s.id));
  const present = inGroup.filter((s) => !data.absent.includes(s.id));
  if (!present.length) return <p className="card mt-4 p-5 text-sm">{t("Every student here is marked absent, or no marks are entered yet.")}</p>;
  const ids = present.map((s) => s.id);
  const avg = agg(marks, ids, questions);
  const rows = present.map((s) => ({ s, a: agg(marks, [s.id], questions) })).sort((x, y) => y.a.p - x.a.p);

  return (
    <div>
      <section data-pdf-block>
      <ReportHead
        b={avg.band}
        p={avg.p}
        title={`${exam.grade} · ${label}`}
        lines={<><Issuer exam={exam} />{exam.subject} · {exam.title} · {t("Teacher")}: {exam.teacher}<br />{t("{n} students", { n: present.length })}{absent.length > 0 && ` · ${t("{n} absent", { n: absent.length })} (${absent.map((s) => s.name).join(", ")})`}</>}
        score={pct(avg.p)}
        sub={`${t("avg")} ${fmt(avg.o)} / ${fmt(avg.f)}`}
      >
        <small className="text-mut">{t("Students in each CDC grade, A+ to NG")}</small>
        <BandStrip bands={rows.map((r) => r.a.band)} />
      </ReportHead>
      </section>

      <section data-pdf-block>
      <H3>{t("Students")}</H3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="text-left text-mut"><tr><th className="py-2">{t("Rank")}</th><th>{t("Student")}</th><th>{t("Section")}</th><th className="text-right">{t("Score")}</th><th className="text-right">%</th><th className="text-right">GPA</th><th className="text-right">N/A</th><th className="pl-4">{t("Letter grade")}</th><th>{t("Report")}</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.s.id} className="border-t border-line">
                <td className="py-2">{i + 1}</td>
                <td><Link href={studentHref(r.s.id)} className={`font-semibold hover:underline ${data.publications[r.s.id] ? "text-b4" : "text-acc"}`}>{r.s.name}</Link></td>
                <td>{r.s.section}</td>
                <td className="text-right">{fmt(r.a.o)} / {fmt(r.a.f)}</td>
                <td className="text-right">{pct(r.a.p)}</td>
                <td className="text-right">{r.a.band.gpa?.toFixed(1) ?? "–"}</td>
                <td className="text-right text-mut">{data.notAttempted[r.s.id]?.length || "–"}</td>
                <td className="pl-4"><BandPill b={r.a.band} short /></td>
                <td>{data.publications[r.s.id] ? <small className="font-bold text-b4">{t("Published")}</small> : <small className="font-bold text-acc">{t("Not published")}</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      </section>
      <section data-pdf-block>
      <H3>{t("Each question: how many students got each grade")}</H3>
      <p className="-mt-1 mb-2 text-xs text-mut">{t("“N/A” under a question number is how many students did not attempt it (they count as 0).")}</p>
      <div className="space-y-1.5">
        {questions.map((q) => {
          const a = agg(marks, ids, [q]);
          const skipped = notAttempted(data, ids, [q]).count;
          return (
            <div key={q.id} className="grid grid-cols-[3.5em_1fr_3.5em] items-center gap-3">
              <b title={skipped ? t("{n} not attempted", { n: skipped }) : undefined}>{q.label}{skipped > 0 && <small className="block text-[11px] font-normal leading-none text-mut">{skipped} N/A</small>}</b>
              <BandStrip bands={present.map((s) => band(q.fullMarks ? ((marks[s.id]?.[q.id] ?? 0) / q.fullMarks) * 100 : 0))} />
              <b className={`text-right ${BAND_TEXT[a.band.k]}`}>{pct(a.p)}</b>
            </div>
          );
        })}
      </div>

      </section>
      {teacher && <QualityCheck data={data} ids={ids} />}
      <section data-pdf-block className="grid gap-x-8 lg:grid-cols-2">
        <div>
          <H3>{t("Bloom level, average")}</H3>
          {groupBy(questions, (q) => q.bloom, data.order.bloom).map(([k, qs]) => {
            const b = bloomOf(k), a = agg(marks, ids, qs);
            return <BarRow key={k} label={bloomName(b, t)} sub={`${qs.length} ${t("Q")}${naNote(notAttempted(data, ids, qs), t)}`} p={a.p} b={a.band} />;
          })}
        </div>
        {exam.usesChapters && <div>
          <H3>{t("Chapters, average")}</H3>
          {groupBy(questions, (q) => q.chapter, data.order.chapters).map(([k, qs]) => {
            const a = agg(marks, ids, qs);
            return <Fragment key={k}><BarRow label={k} sub={`${qs.length} ${t("Q")}${naNote(notAttempted(data, ids, qs), t)}`} p={a.p} b={a.band} /><SubRows rows={subRows(marks, ids, qs)} /></Fragment>;
          })}
        </div>}
      </section>
      {(exam.usesDemands || exam.usesTypes) && <section data-pdf-block className="grid gap-x-8 lg:grid-cols-2">
        {exam.usesDemands && <div>
          <H3>{t("Question demands, average")}</H3>
          {groupBy(questions, (q) => q.demands, data.order.demands).map(([k, qs]) => {
            const a = agg(marks, ids, qs);
            return <BarRow key={k} label={k} sub={`${qs.length} ${t("Q")} · ${t(level(a.p))} (${t(LEVEL_GRADES[level(a.p)])})${naNote(notAttempted(data, ids, qs), t)}`} p={a.p} b={a.band} />;
          })}
        </div>}
        {exam.usesTypes && <div>
          <H3>{t("Question types, average")}</H3>
          {groupBy(questions, (q) => q.type, data.order.types).map(([k, qs]) => {
            const a = agg(marks, ids, qs);
            return <BarRow key={k} label={k} sub={`${qs.length} ${t("Q")}${naNote(notAttempted(data, ids, qs), t)}`} p={a.p} b={a.band} />;
          })}
        </div>}
      </section>}
    </div>
  );
}

/** Sections side by side, for the whole-class report. */
export async function CompareSections({ data }: { data: ReportData }) {
  const t = await getT();
  const { questions, marks } = data;
  const by = data.exam.sections
    .map((sec) => ({ sec, ids: data.students.filter((s) => s.sectionId === sec.id && !data.absent.includes(s.id)).map((s) => s.id) }))
    .filter((x) => x.ids.length);
  if (by.length < 2) return null;
  const cell = (ids: string[], qs: typeof questions) => {
    const a = agg(marks, ids, qs);
    return <td className="py-1.5 text-right"><span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${BAND_SOFT[a.band.k]} ${BAND_TEXT[a.band.k]}`}>{pct(a.p)} · {a.band.g}</span></td>;
  };
  return (
    <section data-pdf-block>
      <H3 np="शाखागत तुलना">{t("Sections side by side")}</H3>
      {by.map(({ sec, ids }) => { const a = agg(marks, ids, questions); return <BarRow key={sec.id} label={`${t("Section")} ${sec.name}`} sub={t("{n} students present", { n: ids.length })} p={a.p} b={a.band} />; })}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-mut"><tr><th className="py-2">{t("Area")}</th>{by.map(({ sec }) => <th key={sec.id} className="text-right">{t("Section")} {sec.name}</th>)}</tr></thead>
          <tbody>
            {groupBy(questions, (q) => q.bloom, data.order.bloom).map(([k, qs]) => (
              <tr key={k} className="border-t border-line"><td className="py-1.5"><b>{bloomName(bloomOf(k), t)}</b></td>{by.map(({ sec, ids }) => <Fragment key={sec.id}>{cell(ids, qs)}</Fragment>)}</tr>
            ))}
            {(data.exam.usesChapters ? groupBy(questions, (q) => q.chapter, data.order.chapters) : data.exam.usesTypes ? groupBy(questions, (q) => q.type, data.order.types) : []).map(([k, qs]) => (
              <tr key={k} className="border-t border-line"><td className="py-1.5">{k}</td>{by.map(({ sec, ids }) => <Fragment key={sec.id}>{cell(ids, qs)}</Fragment>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}


/**
 * Question quality check, for the teacher only (never in the PDF). Flags questions that were
 * very hard, very easy, often skipped, or that didn't separate stronger from weaker students.
 */
async function QualityCheck({ data, ids }: { data: ReportData; ids: string[] }) {
  const t = await getT();
  const { questions, marks } = data;
  // Top and bottom 27% of students by total score, for the "separates students" check.
  const ranked = ids.map((id) => ({ id, p: agg(marks, [id], questions).p })).sort((a, b) => b.p - a.p);
  const g = Math.round(ranked.length * 0.27);
  const top = ranked.slice(0, g).map((x) => x.id), bottom = ranked.slice(-g).map((x) => x.id);
  const rows = questions.map((q) => {
    const p = agg(marks, ids, [q]).p;
    const skipped = notAttempted(data, ids, [q]).count;
    const flags: string[] = [];
    if (p < 20) flags.push(t("Very hard: the class averaged under 20%. Check the question, or re-teach the topic."));
    if (p > 90 && ids.length > 1) flags.push(t("Very easy: the class averaged over 90%. It tells you little about who understood."));
    if (skipped / ids.length >= 0.3) flags.push(t("Often skipped: {a} of {b} students didn't attempt it. Check the time allowed or the wording.", { a: skipped, b: ids.length }));
    if (ranked.length >= 6 && g > 0) {
      const d = agg(marks, top, [q]).p - agg(marks, bottom, [q]).p;
      if (d < 10) flags.push(d < 0 ? t("Doesn't separate students: the top group scored lower than the bottom group. The question may be unclear or mis-marked.") : t("Doesn't separate students: the top group scored about the same as the bottom group. The question may be unclear or mis-marked."));
    }
    return { q, p, flags };
  }).filter((r) => r.flags.length);
  return (
    <section className="mt-6 rounded-xl border border-dashed border-pri/40 bg-pri/5 p-4">
      <h3 className="text-lg font-bold">{t("Question quality check")} <small className="text-sm font-normal text-mut">{t("only you see this; not in the PDF")}</small></h3>
      {rows.length ? (
        <ul className="mt-2 space-y-2 text-sm">
          {rows.map(({ q, p, flags }) => (
            <li key={q.id} className="rounded-lg bg-white p-3">
              <b>Q{q.label}</b> <small className="text-mut">· {fmt(q.fullMarks)} {t("marks")} · {t("class")} {pct(p)}</small>
              <ul className="mt-1 list-disc pl-5">{flags.map((f) => <li key={f}>{f}</li>)}</ul>
            </li>
          ))}
        </ul>
      ) : <p className="mt-1 text-sm">{t("No problems found: every question worked as expected.")}</p>}
      {ids.length < 6 && <p className="mt-2 text-xs text-mut">{t("With fewer than 6 students present, the “separates students” check is skipped.")}</p>}
    </section>
  );
}
