import Link from "next/link";
import { formatDate } from "@/lib/licences";
import type { ReportData } from "@/lib/report";
import { StudentPublishBar, BulkPublishBar } from "@/app/teacher/reports/publish-controls";
import { BandGuide } from "./parts";
import { CompareSections, GroupReport, StudentReport } from "./reports";

/**
 * The full report area of one exam: a Student tab, one tab per section and, when the exam
 * covers two or more sections, a Whole class tab. Teachers get publishing controls;
 * school admins and the superadmin see the same reports read-only.
 */
export function ExamReport({ data, tab, studentId, base, who, pub = "" }: {
  data: ReportData;
  tab?: string;
  studentId?: string;
  /** Report-status filter: "", "published" or "unpublished". */
  pub?: string;
  base: string;
  who: "teacher" | "readonly";
}) {
  const { exam } = data;
  if (exam.status === "DRAFT") return <p className="card p-5 text-sm">This exam is still being set up, so there is no report yet.</p>;
  if (!Object.keys(data.marks).length) return <p className="card p-5 text-sm">No marks are entered yet. Reports appear once marks are saved.</p>;

  const tabs = [
    { key: "student", label: "Student" },
    ...exam.sections.map((s) => ({ key: `sec-${s.id}`, label: `Section ${s.name}` })),
    ...(exam.sections.length > 1 ? [{ key: "all", label: "Whole class" }] : []),
  ];
  const cur = tabs.some((t) => t.key === tab) ? tab! : exam.sections.length ? `sec-${exam.sections[0].id}` : "student";
  const href = (t: string, s?: string, p = pub) => `${base}?tab=${t}${s ? `&s=${s}` : ""}${p ? `&pub=${p}` : ""}`;
  const studentHref = (id: string) => href("student", id);
  const title = cur === "student" ? ["Student report", "विद्यार्थी प्रतिवेदन"] : cur === "all" ? ["Whole class report", "समग्र कक्षा प्रतिवेदन"] : [`${tabs.find((t) => t.key === cur)!.label} report`, "शाखागत प्रतिवेदन"];

  const bulk = (sectionIds: string[]) => {
    if (who !== "teacher") return null;
    const group = data.students.filter((s) => sectionIds.includes(s.sectionId) && !data.absent.includes(s.id));
    return (
      <BulkPublishBar
        examId={exam.id}
        total={group.length}
        publishedIds={group.filter((s) => data.publications[s.id]).map((s) => s.id)}
        readyIds={group.filter((s) => !data.publications[s.id] && data.complete.includes(s.id)).map((s) => s.id)}
      />
    );
  };

  let body: React.ReactNode;
  if (cur === "student") {
    const isPub = (id: string) => !!data.publications[id];
    const isAbsent = (id: string) => data.absent.includes(id);
    const shown = data.students.filter((s) => !pub || (pub === "published" ? isPub(s.id) : !isPub(s.id) && !isAbsent(s.id)));
    // A report shows only for a student picked from the list currently shown.
    const st = shown.find((s) => s.id === studentId);
    const rec = st ? data.publications[st.id] : undefined;
    const counts = {
      "": data.students.length,
      published: data.students.filter((s) => isPub(s.id)).length,
      unpublished: data.students.filter((s) => !isPub(s.id) && !isAbsent(s.id)).length,
    };
    body = (
      <>
        <div className="mt-4 flex flex-wrap gap-1 rounded-lg border border-line bg-card p-1 text-sm sm:w-fit" role="tablist" aria-label="Filter by report status">
          {([["", "All students"], ["published", "Published"], ["unpublished", "Not published"]] as const).map(([v, l]) => (
            <Link key={v} href={href("student", undefined, v)} scroll={false} role="tab" aria-selected={pub === v}
              className={`rounded-md px-3 py-1.5 font-semibold ${pub === v ? "bg-bg text-pri shadow-sm" : "text-mut hover:text-ink"}`}>{l} ({counts[v]})</Link>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="card mt-4 p-6 text-center text-sm text-mut">No data to show. {pub === "published" ? "No report has been published yet." : pub === "unpublished" ? "Every report here is published." : "No students sit this exam."}</p>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Students">
              {shown.map((s) => {
                const tone = isAbsent(s.id) ? "border-b0/50 bg-b0/10 text-b0" : isPub(s.id) ? "border-b4/50 bg-b4/10 text-b4" : "border-acc/50 bg-acc/10 text-acc";
                const on = st?.id === s.id;
                return (
                  <Link key={s.id} href={studentHref(s.id)} scroll={false} aria-current={on ? "true" : undefined}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${tone} ${on ? "ring-2 ring-pri ring-offset-1" : "hover:opacity-80"}`}>
                    <b>{s.name}</b> <small>· Sec {s.section} · {isAbsent(s.id) ? "Absent" : isPub(s.id) ? "Published" : "Not published"}</small>
                  </Link>
                );
              })}
            </div>
            <p className="mt-2 flex flex-wrap gap-4 text-xs text-mut">
              <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-b4" />Published</span>
              <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-acc" />Not published</span>
              <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-b0" />Absent</span>
            </p>
            {!st ? (
              <p className="card mt-4 p-6 text-center text-sm text-mut">Select a student above to see their report.</p>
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
                    {rec ? <><b>Published</b> to the student on {formatDate(rec.publishedAt)}{rec.note ? ", with a teacher note" : ""}.</> : <><b>Not published yet.</b> Only the teacher and school admin can see this report.</>}
                  </p>
                ))}
                <StudentReport data={data} studentId={st.id} who={who} />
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
        <GroupReport data={data} sectionIds={ids} label={`All sections (${exam.sections.map((s) => s.name).join(" + ")})`} studentHref={studentHref} publish={bulk(ids)} pub={pub} pubHref={(v) => href("all", undefined, v)} />
        <CompareSections data={data} />
      </>
    );
  } else {
    const sec = exam.sections.find((s) => `sec-${s.id}` === cur)!;
    body = <GroupReport data={data} sectionIds={[sec.id]} label={`Section ${sec.name}`} studentHref={studentHref} publish={bulk([sec.id])} pub={pub} pubHref={(v) => href(cur, undefined, v)} />;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title[0]} <span className="text-base font-normal text-mut">{title[1]}</span></h2>
        <nav className="flex gap-1 rounded-lg border border-line bg-card p-1 text-sm" aria-label="Report views">
          {tabs.map((t) => (
            <Link key={t.key} href={href(t.key)} aria-current={t.key === cur ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 font-semibold ${t.key === cur ? "bg-bg text-pri shadow-sm" : "text-mut hover:text-ink"}`}>{t.label}</Link>
          ))}
        </nav>
      </div>
      {body}
      <BandGuide />
    </div>
  );
}
