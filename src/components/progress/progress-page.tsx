import Link from "next/link";
import { db } from "@/lib/db";
import { loadProgress } from "@/lib/progress";
import { ProgressView } from "./progress-view";
import { getT } from "@/lib/i18n/server";
import { AutoSelect } from "./auto-select";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/**
 * Progress over time for teachers and schools. Filters: grade → subject → section → student, plus
 * teacher for schools. Teachers see only the exams they set; schools see every exam.
 */
export async function ProgressPage({ organisationId, teacherId, isSchool, base, sp, keep = {}, embedded }: {
  /** Extra query values to carry along (e.g. the report type tab). */
  keep?: Record<string, string>;
  /** Inside another page: no page heading of its own. */
  embedded?: boolean;
  organisationId: string;
  /** Set for a teacher: only their own exams count. */
  teacherId?: string;
  isSchool: boolean;
  base: string;
  sp: SP;
}) {
  const t = await getT();
  const byTeacher = teacherId ?? (isSchool ? one(sp.teacher) || undefined : undefined);
  // Every exam in scope decides which filters make sense.
  const exams = await db.exam.findMany({
    where: { organisationId, status: { not: "DRAFT" }, ...(byTeacher && { createdById: byTeacher }) },
    select: {
      gradeId: true, grade: { select: { name: true, sortOrder: true } },
      subjectId: true, subject: { select: { name: true, sortOrder: true } },
      sections: { select: { section: { select: { id: true, name: true } } } },
    },
  });
  const grades = [...new Map(exams.map((e) => [e.gradeId, { id: e.gradeId, ...e.grade }])).values()].sort((a, b) => a.sortOrder - b.sortOrder);
  const gradeId = grades.some((g) => g.id === one(sp.grade)) ? one(sp.grade) : grades[0]?.id ?? "";
  const inGrade = exams.filter((e) => e.gradeId === gradeId);
  const subjects = [...new Map(inGrade.map((e) => [e.subjectId, { id: e.subjectId, ...e.subject }])).values()].sort((a, b) => a.sortOrder - b.sortOrder);
  const subjectId = subjects.some((s) => s.id === one(sp.subject)) ? one(sp.subject) : subjects[0]?.id ?? "";
  const sections = [...new Map(inGrade.filter((e) => e.subjectId === subjectId).flatMap((e) => e.sections.map((x) => [x.section.id, x.section] as const))).values()].sort((a, b) => a.name.localeCompare(b.name));
  const sectionId = sections.some((s) => s.id === one(sp.section)) ? one(sp.section) : "";
  const students = sectionId
    ? await db.student.findMany({ where: { sectionId }, select: { id: true, rollNo: true, user: { select: { name: true } } } })
    : [];
  students.sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
  const studentId = students.some((s) => s.id === one(sp.student)) ? one(sp.student) : "";
  const teachers = isSchool ? await db.user.findMany({ where: { organisationId, role: "TEACHER" }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];

  const data = subjectId
    ? await loadProgress({ organisationId, subjectId, createdById: byTeacher, studentIds: studentId ? [studentId] : sectionId ? students.map((s) => s.id) : undefined })
    : null;
  const gradeName = grades.find((g) => g.id === gradeId)?.name ?? "";
  const who = studentId
    ? students.find((s) => s.id === studentId)!.user.name
    : sectionId ? `${gradeName} · ${t("Section")} ${sections.find((s) => s.id === sectionId)!.name}` : `${gradeName} (${t("all sections")})`;
  const link = (extra: Record<string, string>) => {
    const q = new URLSearchParams({ ...keep, grade: gradeId, subject: subjectId, ...(sectionId && { section: sectionId }), ...(isSchool && byTeacher && { teacher: byTeacher }), ...extra });
    return `${base}?${q}`;
  };

  return (
    <div className="space-y-5">
      {!embedded && <div>
        <h1 className="text-2xl font-bold">{t("Progress over time")}</h1>
        <p className="text-sm text-mut">{t("How scores change from exam to exam in one subject: for a whole grade, a section, or one student. Pick a section to see each student, or a student to see their own progress.")}</p>
      </div>}
      <form className="card flex flex-wrap items-end gap-3 bg-bg p-4" method="get">
        {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {/* Subjects and sections belong to a grade, so a new grade reloads the lists at once. */}
        <AutoSelect id="p-grade" name="grade" label={t("Grade")} value={gradeId} options={grades.map((g) => ({ v: g.id, t: g.name }))} reset={["subject", "section", "student"]} />
        <div>
          <label className="label" htmlFor="p-subject">{t("Subject")}</label>
          <select id="p-subject" name="subject" defaultValue={subjectId} className="input w-48">
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="p-section">{t("Section")}</label>
          <select id="p-section" name="section" defaultValue={sectionId} className="input w-40">
            <option value="">{t("All sections (grade)")}</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{t("Section")} {s.name}</option>)}
          </select>
        </div>
        {sectionId && (
          <div>
            <label className="label" htmlFor="p-student">{t("Student")}</label>
            <select id="p-student" name="student" defaultValue={studentId} className="input w-48">
              <option value="">{t("Whole section")}</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.rollNo}. {s.user.name}</option>)}
            </select>
          </div>
        )}
        {isSchool && (
          <div>
            <label className="label" htmlFor="p-teacher">{t("Teacher")}</label>
            <select id="p-teacher" name="teacher" defaultValue={byTeacher ?? ""} className="input w-44">
              <option value="">{t("All teachers")}</option>
              {teachers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
        )}
        <button className="btn-primary">{t("Show")}</button>
        {(sectionId || studentId || (isSchool && byTeacher)) && <Link href={`${base}?${new URLSearchParams({ ...keep, grade: gradeId, subject: subjectId })}`} className="btn-ghost">{t("Clear")}</Link>}
      </form>
      {!grades.length || !data ? (
        <p className="card bg-bg p-6 text-center text-sm text-mut">{t("No exams with marks yet. Progress appears once there are marked exams.")}</p>
      ) : (
        <>
          {studentId && <p className="text-sm"><Link href={link({})} className="font-semibold text-pri hover:underline">{t("← Back to the whole section")}</Link></p>}
          <ProgressView data={data} who={who} studentHref={studentId ? undefined : sectionId ? (id) => link({ student: id }) : undefined} />
          {!sectionId && <p className="text-xs text-mut">{t("Tip: pick a section to see every student's progress, then click a name.")}</p>}
        </>
      )}
    </div>
  );
}
