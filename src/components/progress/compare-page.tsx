import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/licences";
import { loadReport, type ReportData } from "@/lib/report";
import { getT } from "@/lib/i18n/server";
import { AutoSelect } from "./auto-select";
import { CompareResult, type Side } from "./compare";
import { ProgressPage } from "./progress-page";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const pick = (want: string, ok: string[], fallback = ok[0] ?? "") => (ok.includes(want) ? want : fallback);

export type Mode = "time" | "sections" | "student" | "trend";

/** The students of one section who sat this exam and were not absent. */
const present = (d: ReportData, sectionId?: string) =>
  d.students.filter((s) => (!sectionId || s.sectionId === sectionId) && !d.absent.includes(s.id) && d.marks[s.id]).map((s) => s.id);

/**
 * Progress reports for teachers and school admins, in a comparison layout:
 * the same section in two exams, two sections in one exam, or one student in two exams,
 * plus the trend across every exam. Teachers see only the exams they set; schools see all.
 */
export async function ComparePage({ organisationId, teacherId, isSchool, base, sp, intro }: {
  organisationId: string; teacherId?: string; isSchool: boolean; base: string; sp: SP;
  /** Overrides the line under the heading (the superadmin's view of an account). */
  intro?: string;
}) {
  const t = await getT();
  const mode: Mode = (["time", "sections", "student", "trend"] as const).find((m) => m === one(sp.mode)) ?? "time";
  const tabs: [Mode, string, string][] = [
    ["time", "Same section, over time", "Compare a section's results in two exams."],
    ["sections", "Section vs section", "Compare two sections that sat the same exam."],
    ["student", "Student progress", "Compare one student's results in two exams."],
    ["trend", "All exams trend", "Every exam of a subject on one chart."],
  ];

  const header = (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t("Progress reports")}</h1>
        <p className="text-sm text-mut">{intro ? t(intro) : teacherId ? t("Built from the exams you set. Pick what to compare; the lists only offer choices that can be compared.") : t("Built from every exam in your school. Pick what to compare; the lists only offer choices that can be compared.")}</p>
      </div>
      <nav className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label={t("Report type")}>
        {tabs.map(([m, l, d]) => (
          <Link key={m} href={`${base}?mode=${m}`} aria-current={m === mode ? "page" : undefined}
            className={`rounded-xl border-2 bg-bg p-3 ${m === mode ? "border-pri" : "border-transparent shadow-sm hover:border-line"}`}>
            <b className="block text-sm">{t(l)}</b><small className="text-mut">{t(d)}</small>
          </Link>
        ))}
      </nav>
    </div>
  );

  if (mode === "trend") {
    return (
      <div className="space-y-5">
        {header}
        <ProgressPage organisationId={organisationId} teacherId={teacherId} isSchool={isSchool} base={base} sp={sp} keep={{ mode: "trend" }} embedded />
      </div>
    );
  }

  const byTeacher = teacherId ?? (isSchool ? one(sp.teacher) || undefined : undefined);
  const all = await db.exam.findMany({
    where: { organisationId, status: { not: "DRAFT" }, marks: { some: {} }, ...(byTeacher && { createdById: byTeacher }) },
    select: {
      id: true, title: true, examDate: true, createdAt: true,
      gradeId: true, grade: { select: { name: true, sortOrder: true } },
      subjectId: true, subject: { select: { name: true, sortOrder: true } },
      sections: { select: { section: { select: { id: true, name: true } } } },
      students: { select: { studentId: true } },
    },
  });
  const exams = all.map((e) => ({ ...e, date: e.examDate ?? e.createdAt, secs: e.sections.map((s) => s.section) })).sort((a, b) => +a.date - +b.date);
  const label = (e: (typeof exams)[number]) => `${e.title} (${formatDate(e.date)})`;
  const uniq = <V,>(xs: [string, V][]) => [...new Map(xs).entries()];

  const grades = uniq(exams.map((e) => [e.gradeId, e.grade] as [string, { name: string; sortOrder: number }])).sort((a, b) => a[1].sortOrder - b[1].sortOrder);
  const grade = pick(one(sp.grade), grades.map((g) => g[0]));
  const inGrade = exams.filter((e) => e.gradeId === grade);
  const subjects = uniq(inGrade.map((e) => [e.subjectId, e.subject] as [string, { name: string; sortOrder: number }])).sort((a, b) => a[1].sortOrder - b[1].sortOrder);
  const subject = pick(one(sp.subject), subjects.map((s) => s[0]));
  const inSub = inGrade.filter((e) => e.subjectId === subject);
  const secName = (id: string) => inSub.flatMap((e) => e.secs).find((s) => s.id === id)?.name ?? "";
  const teachers = isSchool ? await db.user.findMany({ where: { organisationId, role: "TEACHER" }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];

  const fields: React.ReactNode[] = [];
  const after = (k: string) => ["grade", "subject", "section", "exam", "student", "a", "b"].slice(["grade", "subject", "section", "exam", "student", "a", "b"].indexOf(k) + 1);
  if (isSchool) fields.push(<AutoSelect key="teacher" id="c-teacher" name="teacher" label={t("Teacher")} value={byTeacher ?? ""} placeholder={t("All teachers")} options={teachers.map((x) => ({ v: x.id, t: x.name }))} reset={after("grade").concat("grade")} />);
  fields.push(<AutoSelect key="grade" id="c-grade" name="grade" label={t("Grade")} value={grade} options={grades.map(([id, g]) => ({ v: id, t: g.name }))} reset={after("grade")} />);
  fields.push(<AutoSelect key="subject" id="c-subject" name="subject" label={t("Subject")} value={subject} options={subjects.map(([id, s]) => ({ v: id, t: s.name }))} reset={after("subject")} />);

  let A: Side | null = null, B: Side | null = null, why = "", title = "", sub = "", student = false;
  const ex = (id: string) => exams.find((e) => e.id === id)!;

  if (mode === "time" || mode === "student") {
    // Sections that sat at least two exams of this subject.
    const count = new Map<string, number>();
    for (const e of inSub) for (const s of e.secs) count.set(s.id, (count.get(s.id) ?? 0) + 1);
    const secs = [...count.keys()].filter((id) => mode === "student" || count.get(id)! >= 2).sort((a, b) => secName(a).localeCompare(secName(b)));
    const section = pick(one(sp.section), secs);
    fields.push(<AutoSelect key="section" id="c-section" name="section" label={t("Section")} value={section} options={secs.map((id) => ({ v: id, t: `${t("Section")} ${secName(id)}` }))} reset={after("section")} />);
    let pool = inSub.filter((e) => e.secs.some((s) => s.id === section));
    let who = "", stId = "";
    if (mode === "student") {
      student = true;
      const roster = section ? await db.student.findMany({ where: { sectionId: section }, select: { id: true, rollNo: true, user: { select: { name: true } } } }) : [];
      const sat = (id: string) => pool.filter((e) => e.students.some((x) => x.studentId === id)).length;
      const list = roster.filter((s) => sat(s.id) >= 2).sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
      const st = pick(one(sp.student), list.map((s) => s.id));
      fields.push(<AutoSelect key="student" id="c-student" name="student" label={t("Student")} value={st} options={list.map((s) => ({ v: s.id, t: `${s.user.name} (${t("Roll")} ${s.rollNo})` }))} reset={after("student")} />);
      pool = pool.filter((e) => e.students.some((x) => x.studentId === st));
      stId = st;
      const me = list.find((s) => s.id === st);
      who = me ? `${me.user.name} · ${t("Roll")} ${me.rollNo}` : "";
      if (!list.length) why = t("No student in this section has sat two exams of this subject yet.");
    } else if (!secs.length) why = t("No section has sat two exams of this subject yet.");
    const ids = pool.map((e) => e.id);
    const a = pick(one(sp.a), ids, ids.at(-2) ?? "");
    const bOk = ids.filter((x) => x !== a);
    const b = pick(one(sp.b), bOk, bOk.at(-1) ?? "");
    fields.push(<AutoSelect key="a" id="c-a" name="a" label={t("Compare")} value={a} options={pool.map((e) => ({ v: e.id, t: label(e) }))} reset={["b"]} />);
    fields.push(<AutoSelect key="b" id="c-b" name="b" label={t("with")} value={b} options={pool.filter((e) => e.id !== a).map((e) => ({ v: e.id, t: label(e) }))} />);
    if (a && b) {
      const [da, db_] = await Promise.all([loadReport(a), loadReport(b)]);
      if (da && db_) {
        if (mode === "student") {
          const st = stId;
          const absentIn = [da, db_].filter((d) => d.absent.includes(st) || !d.marks[st]).map((d) => d.exam.title);
          if (absentIn.length) why = t("This student was absent or has no marks in: {list}.", { list: absentIn.join(", ") });
          else { A = { data: da, ids: [st], label: label(ex(a)) }; B = { data: db_, ids: [st], label: label(ex(b)) }; }
          title = t("Student progress"); sub = `${who} · ${da.exam.grade} · ${t("Section")} ${secName(section)} · ${da.exam.subject}`;
        } else {
          A = { data: da, ids: present(da, section), label: label(ex(a)) };
          B = { data: db_, ids: present(db_, section), label: label(ex(b)) };
          title = t("Same section, over time"); sub = `${da.exam.grade} · ${t("Section")} ${secName(section)} · ${da.exam.subject}`;
        }
      }
    } else if (!why) why = t("Pick two exams to compare.");
  } else {
    const pool = inSub.filter((e) => e.secs.length >= 2);
    const exam = pick(one(sp.exam), pool.map((e) => e.id), pool.at(-1)?.id ?? "");
    fields.push(<AutoSelect key="exam" id="c-exam" name="exam" label={t("Exam")} value={exam} options={pool.map((e) => ({ v: e.id, t: label(e) }))} reset={after("exam")} />);
    const secs = exam ? ex(exam).secs.sort((x, y) => x.name.localeCompare(y.name)) : [];
    const a = pick(one(sp.a), secs.map((s) => s.id));
    const bOk = secs.filter((s) => s.id !== a).map((s) => s.id);
    const b = pick(one(sp.b), bOk);
    fields.push(<AutoSelect key="a" id="c-a" name="a" label={t("Compare")} value={a} options={secs.map((s) => ({ v: s.id, t: `${t("Section")} ${s.name}` }))} reset={["b"]} />);
    fields.push(<AutoSelect key="b" id="c-b" name="b" label={t("with")} value={b} options={secs.filter((s) => s.id !== a).map((s) => ({ v: s.id, t: `${t("Section")} ${s.name}` }))} />);
    if (!pool.length) why = t("No exam of this subject was set for two or more sections.");
    else if (a && b) {
      const d = await loadReport(exam);
      if (d) {
        A = { data: d, ids: present(d, a), label: `${t("Section")} ${secName(a)}` };
        B = { data: d, ids: present(d, b), label: `${t("Section")} ${secName(b)}` };
        title = t("Section vs section"); sub = `${d.exam.grade} · ${d.exam.subject} · ${label(ex(exam))}`;
      }
    }
  }
  if (A && B && (!A.ids.length || !B.ids.length)) { why = t("One side has no students with marks (everyone absent or not marked yet)."); A = B = null; }

  return (
    <div className="space-y-5">
      {header}
      <form method="get" className="card grid gap-3 bg-bg p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="mode" value={mode} />
        {fields}
      </form>
      <section className="card bg-bg p-5" aria-live="polite">
        {!grades.length ? (
          <p className="rounded-lg bg-card p-4 text-sm text-mut">{t("No exams with marks yet. Progress appears once there are marked exams.")}</p>
        ) : A && B ? (
          <>
            <h2 className="text-lg font-bold">{title}</h2>
            <p className="text-sm text-mut">{sub}</p>
            <CompareResult A={A} B={B} student={student} />
            <p className="mt-6 text-xs text-mut">{t("Each % uses the same rules as the reports: marks obtained ÷ full marks; N/A counts as 0; absent students are left out. Change is in percentage points.")}</p>
          </>
        ) : (
          <p className="rounded-lg bg-card p-4 text-sm text-mut">{why || t("Pick two exams to compare.")}</p>
        )}
      </section>
    </div>
  );
}
