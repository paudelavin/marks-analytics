import Link from "next/link";
import { formatDate } from "@/lib/licences";
import type { ReportData } from "@/lib/report";
import { StudentPublishBar, StatusTabAction } from "@/app/teacher/reports/publish-controls";
import { BandGuide, LetterHead, PaperFooter } from "./parts";
import { BulkReportPdf, ReportPaper } from "./report-paper";
import { formatDateTime } from "@/lib/licences";
import { GroupGuide, StudentGuide } from "./guide";
import { CompareSections, GroupReport, StudentReport } from "./reports";
import { getLang, getT } from "@/lib/i18n/server";

/**
 * The full report area of one exam: a Student tab, one tab per section and, when the exam
 * covers two or more sections, a Whole class tab. Teachers get publishing controls;
 * school admins and the superadmin see the same reports read-only.
 */
export async function ExamReport({ data, tab, studentId, base, who, pub = "" }: {
  data: ReportData;
  tab?: string;
  studentId?: string;
  /** Report-status filter: "", "published" or "unpublished". */
  pub?: string;
  base: string;
  who: "teacher" | "readonly";
}) {
  const t = await getT();
  const lang = await getLang();
  const { exam } = data;
  if (exam.status === "DRAFT") return <p className="card p-5 text-sm">{t("This exam is still being set up, so there is no report yet.")}</p>;
  if (!Object.keys(data.marks).length) return <p className="card p-5 text-sm">{t("No marks are entered yet. Reports appear once marks are saved.")}</p>;

  const tabs = [
    { key: "student", label: t("Student") },
    ...exam.sections.map((s) => ({ key: `sec-${s.id}`, label: `${t("Section")} ${s.name}` })),
    ...(exam.sections.length > 1 ? [{ key: "all", label: t("Whole class") }] : []),
  ];
  const cur = tabs.some((x) => x.key === tab) ? tab! : exam.sections.length ? `sec-${exam.sections[0].id}` : "student";
  const href = (tb: string, s?: string, p = pub) => `${base}?tab=${tb}${s ? `&s=${s}` : ""}${p ? `&pub=${p}` : ""}`;
  const studentHref = (id: string) => href("student", id);
  const title = cur === "student" ? [t("Student report"), "विद्यार्थी प्रतिवेदन"] : cur === "all" ? [t("Whole class report"), "समग्र कक्षा प्रतिवेदन"] : [t("{name} report", { name: tabs.find((x) => x.key === cur)!.label }), "शाखागत प्रतिवेदन"];

  const issuer = exam.issuer;
  const examLine = `${exam.title} · ${exam.subject} · ${exam.grade}`;
  const examDate = exam.examDate ? formatDate(exam.examDate) : "";
  const paper = (name: string, kind: string, np: string, inner: React.ReactNode, guide: React.ReactNode = <GroupGuide />) => (
    <ReportPaper
      fileName={`${name} - ${exam.title} - ${exam.subject}`}
      head={<LetterHead issuer={issuer} logo={exam.logo} kind={kind} np={np} exam={examLine} date={examDate} />}
      foot={<PaperFooter generated={formatDateTime(new Date())} />}
    >
      {inner}
      <BandGuide />
      {guide}
    </ReportPaper>
  );
  let body: React.ReactNode;
  if (cur === "student") {
    const isPub = (id: string) => !!data.publications[id];
    const isAbsent = (id: string) => data.absent.includes(id);
    const shown = data.students.filter((s) => !pub || (pub === "published" ? isPub(s.id) : !isPub(s.id) && !isAbsent(s.id)));
    // A report shows only for a student picked from the list currently shown.
    const st = shown.find((s) => s.id === studentId);
    // Reports that can go into the combined PDF: the students in the current list who sat the exam.
    const printable = shown.filter((s) => !isAbsent(s.id));
    const rec = st ? data.publications[st.id] : undefined;
    const counts = {
      "": data.students.length,
      published: data.students.filter((s) => isPub(s.id)).length,
      unpublished: data.students.filter((s) => !isPub(s.id) && !isAbsent(s.id)).length,
    };
    body = (
      <>
        <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-card p-1 text-sm sm:w-fit" role="tablist" aria-label={t("Filter by report status")}>
          {([["", "All students"], ["published", "Published"], ["unpublished", "Not published"]] as const).map(([v, label]) => (
            <Link key={v} href={href("student", undefined, v)} scroll={false} role="tab" aria-selected={pub === v}
              className={`rounded-md px-3 py-1.5 font-semibold ${pub === v ? "bg-bg text-pri shadow-sm" : "text-mut hover:text-ink"}`}>{t(label)} ({counts[v]})</Link>
          ))}
        </div>
        {printable.length > 0 && (
          <span className="ml-auto">
            <BulkReportPdf
              fileName={`All reports${pub === "published" ? " (published)" : pub === "unpublished" ? " (not published)" : ""} - ${exam.title} - ${exam.subject}`}
              count={printable.length}
              sheets={printable.map((s) => (
                <>
                  <LetterHead issuer={issuer} logo={exam.logo} kind={t("Student report card")} np="विद्यार्थी प्रतिवेदन" exam={examLine} date={examDate} />
                  <StudentReport data={data} studentId={s.id} who={who} />
                  <BandGuide />
                  <PaperFooter generated={formatDateTime(new Date())} />
                </>
              ))}
            />
          </span>
        )}
        </div>
        {who === "teacher" && pub === "published" && shown.length > 0 && (
          <StatusTabAction examId={exam.id} mode="unpublish" studentIds={shown.map((x) => x.id)} />
        )}
        {who === "teacher" && pub === "unpublished" && shown.length > 0 && (
          <StatusTabAction examId={exam.id} mode="publish" studentIds={shown.map((x) => x.id)} notReady={shown.filter((x) => !data.complete.includes(x.id)).length} />
        )}
        {shown.length === 0 ? (
          <p className="card mt-4 p-6 text-center text-sm text-mut">{t("No data to show.")} {pub === "published" ? t("No report has been published yet.") : pub === "unpublished" ? t("Every report here is published.") : t("No students sit this exam.")}</p>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line" aria-label={t("Students")}>
              {shown.map((s) => {
                const on = st?.id === s.id;
                const [label, tone] = isAbsent(s.id) ? ["Absent", "bg-b0/15 text-b0"] : isPub(s.id) ? ["Published", "bg-b4/15 text-b4"] : ["Not published", "bg-acc/15 text-acc"];
                return (
                  <li key={s.id}>
                    <Link href={studentHref(s.id)} scroll={false} aria-current={on ? "true" : undefined}
                      className={`flex items-center gap-3 px-4 py-2.5 text-sm ${on ? "bg-pri/10" : "hover:bg-card"}`}>
                      <b className={on ? "text-pri" : ""}>{s.name}</b>
                      <small className="text-mut">{t("Section")} {s.section} · {t("Roll")} {s.rollNo}</small>
                      <span className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{t(label)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {!st ? (
              <p className="card mt-4 p-6 text-center text-sm text-mut">{t("Click a student in the list to see their report.")}</p>
            ) : (
              <>
                {!isAbsent(st.id) && (who === "teacher" ? (
                  <StudentPublishBar
                    examId={exam.id}
                    studentId={st.id}
                    firstName={st.name.split(" ")[0]}
                    published={rec ? formatDate(rec.publishedAt) : null}
                    note={rec?.note ?? null}
                    ready={data.complete.includes(st.id)}
                  />
                ) : (
                  <p className={`mt-4 rounded-xl border px-4 py-3 text-sm ${rec ? "border-b4/40 bg-b4/10" : "border-acc/40 bg-acc/10"}`}>
                    {rec ? <><b>{t("Published")}</b> {t("to the student on {date}", { date: formatDate(rec.publishedAt) })}{rec.note ? `, ${t("with a teacher note")}` : ""}.</> : <><b>{t("Not published yet.")}</b> {t("Only the teacher and school admin can see this report.")}</>}
                  </p>
                ))}
                {paper(st.name, t("Student report card"), "विद्यार्थी प्रतिवेदन", <StudentReport data={data} studentId={st.id} who={who} />, <StudentGuide />)}
              </>
            )}
          </>
        )}
      </>
    );
  } else if (cur === "all") {
    const ids = exam.sections.map((s) => s.id);
    body = (
      <>
        {paper(t("Whole class"), t("Whole class report"), "समग्र कक्षा प्रतिवेदन", <>
          <GroupReport data={data} sectionIds={ids} label={`${t("All sections")} (${exam.sections.map((s) => s.name).join(" + ")})`} studentHref={studentHref} teacher={who === "teacher"} />
          <CompareSections data={data} />
        </>)}
      </>
    );
  } else {
    const sec = exam.sections.find((s) => `sec-${s.id}` === cur)!;
    body = paper(`${t("Section")} ${sec.name}`, t("{name} report", { name: `${t("Section")} ${sec.name}` }), "शाखागत प्रतिवेदन", <GroupReport data={data} sectionIds={[sec.id]} label={`${t("Section")} ${sec.name}`} studentHref={studentHref} teacher={who === "teacher"} />);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title[0]} {lang === "en" && <span className="text-base font-normal text-mut">{title[1]}</span>}</h2>
        <nav className="flex gap-1 rounded-lg border border-line bg-card p-1 text-sm" aria-label={t("Report views")}>
          {tabs.map((x) => (
            <Link key={x.key} href={href(x.key)} aria-current={x.key === cur ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 font-semibold ${x.key === cur ? "bg-bg text-pri shadow-sm" : "text-mut hover:text-ink"}`}>{x.label}</Link>
          ))}
        </nav>
      </div>
      {body}
    </div>
  );
}
