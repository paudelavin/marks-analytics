import Link from "next/link";
import { formatDate } from "@/lib/licences";
import type { ReportData } from "@/lib/report";
import { StudentPublishBar, BulkPublishBar } from "@/app/teacher/reports/publish-controls";
import { BandGuide } from "./parts";
import { CompareSections, GroupReport, StudentReport } from "./reports";
import { StudentPicker } from "./student-picker";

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
    const shown = data.students.filter((s) => !pub || (pub === "published" ? !!data.publications[s.id] : !data.publications[s.id] && !data.absent.includes(s.id)));
    const st = data.students.find((s) => s.id === studentId) ?? shown[0] ?? data.students[0];
    const rec = data.publications[st.id];
    body = (
      <>
        <div className="mt-4 flex flex-wrap gap-1 text-sm">
          {[["", "All students"], ["published", "Published"], ["unpublished", "Not published"]].map(([v, l]) => (
            <Link key={v} href={href("student", undefined, v)} scroll={false} className={`rounded-full border px-3 py-1 font-semibold ${pub === v ? "border-pri bg-pri text-white" : "border-line text-mut hover:text-ink"}`}>{l}</Link>
          ))}
        </div>
        <StudentPicker
          value={st.id}
          options={(shown.some((s) => s.id === st.id) ? shown : [st, ...shown]).map((s) => ({
            id: s.id,
            label: `${s.name} · Section ${s.section}${data.absent.includes(s.id) ? " · absent" : data.publications[s.id] ? " · published" : ""}`,
            href: studentHref(s.id),
          }))}
        />
        {!data.absent.includes(st.id) && (who === "teacher" ? (
          <StudentPublishBar
            examId={exam.id}
            studentId={st.id}
            firstName={st.name.split(" ")[0]}
            published={rec ? formatDate(rec.publishedAt) : null}
            note={rec?.note ?? null}
            ready={data.complete.includes(st.id)}
          />
        ) : (
          <p className={`mt-4 rounded-xl border px-4 py-3 text-sm ${rec ? "border-b4/40 bg-b4/10" : "border-line bg-card"}`}>
            {rec ? <><b>Published</b> to the student on {formatDate(rec.publishedAt)}{rec.note ? ", with a teacher note" : ""}.</> : <><b>Not published yet.</b> Only the teacher and school admin can see this report.</>}
          </p>
        ))}
        <StudentReport data={data} studentId={st.id} who={who} />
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
