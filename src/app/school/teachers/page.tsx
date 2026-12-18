import { db } from "@/lib/db";
import { orgGrades, requireOrgOwner } from "@/lib/org";
import { MemberActions } from "@/app/account/classes-client";
import { AddTeacherForm, AssignDropdown, EditTeacherButton, RemoveTeacher } from "./teachers-client";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const { org } = await requireOrgOwner();
  const grades = await orgGrades(org.id);
  const tr = await getT();
  if (grades.length === 0) {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-xl font-bold">{tr("Teachers")}</h1>
        <p className="mt-2 text-mut">{tr("Once a grade is licensed you can onboard teachers and assign them sections and subjects.")}</p>
      </div>
    );
  }
  const active = grades.filter((g) => g.active);
  const [teachers, sections, subjects] = await Promise.all([
    db.user.findMany({
      where: { organisationId: org.id, role: "TEACHER", NOT: { id: org.ownerId } },
      orderBy: { createdAt: "desc" },
      include: {
        teacherSections: { include: { section: { include: { grade: true } } } },
        teacherSubjects: { include: { subject: { include: { grade: true } } } },
      },
    }),
    db.section.findMany({ where: { organisationId: org.id, gradeId: { in: active.map((g) => g.id) } }, orderBy: { name: "asc" } }),
    db.subject.findMany({ where: { gradeId: { in: active.map((g) => g.id) } }, orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{tr("Teachers")}</h1>
        <p className="text-sm text-mut">{tr("Onboard each teacher, then assign their sections and subjects. A teacher can only set exams for the sections and subjects assigned here.")}</p>
      </div>
      <AddTeacherForm />
      {teachers.length === 0 ? (
        <p className="card p-6 text-sm text-mut">{tr("No teachers yet.")}</p>
      ) : (
        <ul className="space-y-3">
          {teachers.map((t) => {
            const secIds = new Set(t.teacherSections.map((x) => x.sectionId));
            const subIds = new Set(t.teacherSubjects.map((x) => x.subjectId));
            // What the teacher actually teaches: chosen subjects × chosen sections, per grade.
            const combos = t.teacherSections.flatMap((ts) =>
              t.teacherSubjects
                .filter((s) => s.subject.gradeId === ts.section.gradeId)
                .map((s) => ({ key: `${ts.sectionId}-${s.subjectId}`, label: `${ts.section.grade.name.replace("Grade ", "G")} ${ts.section.name} · ${s.subject.name}`, active: grades.some((g) => g.id === ts.section.gradeId && g.active) })),
            );
            const missing = [...new Set(t.teacherSections.map((x) => x.section.grade))]
              .filter((g) => !t.teacherSubjects.some((s) => s.subject.gradeId === g.id))
              .map((g) => g.name);
            return (
              <li key={t.id} className="card flex flex-wrap items-start gap-4 bg-bg p-4">
                <div className="flex min-w-52 items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-pri/10 font-bold text-pri">{t.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
                  <span><b className="block">{t.name}</b><span className="text-sm text-mut">{t.email}</span></span>
                </div>
                <AssignDropdown
                  teacherId={t.id}
                  kind="section"
                  count={secIds.size}
                  groups={active.map((g) => ({ grade: g.name, items: sections.filter((s) => s.gradeId === g.id).map((s) => ({ id: s.id, label: `${tr("Section")} ${s.name}`, on: secIds.has(s.id) })) }))}
                />
                <AssignDropdown
                  teacherId={t.id}
                  kind="subject"
                  count={subIds.size}
                  groups={active.map((g) => ({ grade: g.name, items: subjects.filter((s) => s.gradeId === g.id).map((s) => ({ id: s.id, label: s.name, on: subIds.has(s.id) })) }))}
                />
                <div className="min-w-60 flex-1">
                  <div className="flex flex-wrap gap-1">
                    {combos.length ? combos.map((c) => (
                      <span key={c.key} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${c.active ? "bg-pri/10 text-pri" : "bg-b0/15 text-b0 line-through"}`} title={c.active ? "" : tr("Licence ended")}>{c.label}</span>
                    )) : <span className="text-sm text-mut">{tr("Not teaching anything yet.")}</span>}
                  </div>
                  {missing.length > 0 && <p className="mt-1 text-sm text-b2">{tr("Pick a subject for {list}.", { list: missing.join(", ") })}</p>}
                </div>
                <div className="flex gap-2">
                  <EditTeacherButton teacherId={t.id} name={t.name} email={t.email} />
                  <MemberActions userId={t.id} name={t.name} />
                  <RemoveTeacher teacherId={t.id} name={t.name} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
