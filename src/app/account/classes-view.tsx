import Link from "next/link";
import { db } from "@/lib/db";
import { LICENCE_ENDED_MESSAGE, orgGrades } from "@/lib/org";
import { AddSectionButton, AddStudentForm, BulkUpload, EditStudentButton, MemberActions, SectionMenu } from "./classes-client";
import { getT } from "@/lib/i18n/server";

/** Classes & students: grade tabs > section pills > the section's students. Shared by schools and independent teachers. */
export async function ClassesView({ organisationId, isSchool, gradeParam, sectionParam }: {
  organisationId: string; isSchool: boolean; gradeParam?: string; sectionParam?: string;
}) {
  const grades = await orgGrades(organisationId);
  const t = await getT();
  if (grades.length === 0) {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-xl font-bold">{t("Classes & students")}</h1>
        <p className="mt-2 text-mut">{t("Once a grade is licensed you can create sections and onboard students. Request a licence from the Overview tab.")}</p>
      </div>
    );
  }
  const grade = grades.find((g) => g.id === gradeParam) ?? grades.find((g) => g.active) ?? grades[0];
  const sections = await db.section.findMany({
    where: { organisationId, gradeId: grade.id },
    orderBy: { name: "asc" },
    include: { _count: { select: { students: true } } },
  });
  const section = sections.find((s) => s.id === sectionParam) ?? sections[0];
  const students = section
    ? await db.student.findMany({ where: { sectionId: section.id }, include: { user: true }, orderBy: { createdAt: "desc" } })
    : [];
  students.sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
  const ro = !grade.active;

  return (
    <div>
      <h1 className="text-2xl font-bold">{t("Classes & students")}</h1>
      <nav className="mb-4 mt-4 flex flex-wrap gap-1 border-b border-line">
        {grades.map((g) => (
          <Link key={g.id} href={`?grade=${g.id}`} className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${g.id === grade.id ? "border-pri text-pri" : "border-transparent text-mut hover:text-ink"}`}>
            {g.name}{!g.active && ` (${t("licence ended")})`}
          </Link>
        ))}
      </nav>
      {ro && <p className="mb-4 rounded-lg bg-b2/10 px-4 py-3 text-sm text-b2">{t(LICENCE_ENDED_MESSAGE)} {t("Everything stays viewable.")}</p>}

      {sections.length === 0 ? (
        <div className="card p-8 text-center">
          <h2 className="text-lg font-bold">{t("Create the first section of {grade}", { grade: grade.name })}</h2>
          <p className="mb-4 mt-1 text-sm text-mut">{isSchool ? t("You need at least one section before you can onboard students or assign teachers.") : t("You need at least one section before you can onboard students.")}</p>
          {!ro && <AddSectionButton gradeId={grade.id} gradeName={grade.name} primary />}
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-mut">{t("Sections")}</span>
            {sections.map((s) => (
              <Link key={s.id} href={`?grade=${grade.id}&section=${s.id}`} className={`rounded-full border px-3 py-1 text-sm font-semibold ${s.id === section!.id ? "border-pri bg-pri text-white" : "border-line hover:border-pri"}`}>
                {t("Section")} {s.name} <span className="opacity-70">{s._count.students}</span>
              </Link>
            ))}
            {!ro && <AddSectionButton gradeId={grade.id} gradeName={grade.name} />}
          </div>

          <section className="card space-y-4 bg-bg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">{grade.name} · {t("Section")} {section!.name}</h2>
                <p className="text-sm text-mut">{t("{n} students", { n: students.length })}</p>
              </div>
              {!ro && <SectionMenu sectionId={section!.id} name={section!.name} />}
            </div>
            {!ro && (
              <>
                <AddStudentForm sectionId={section!.id} />
                <BulkUpload sectionId={section!.id} />
              </>
            )}
            {students.length === 0 ? (
              <p className="text-sm text-mut">{t("No students in this section yet.")}</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-card text-left text-mut">
                    <tr><th className="p-3">{t("Roll no")}</th><th className="p-3">{t("Name")}</th><th className="p-3">{t("Email")}</th><th className="p-3">{t("Student ID")}</th><th className="p-3"></th></tr>
                  </thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id} className="border-t border-line">
                        <td className="p-3">{s.rollNo}</td>
                        <td className="p-3 font-semibold">{s.user.name}</td>
                        <td className="p-3">{s.user.email}</td>
                        <td className="p-3 text-mut">{s.studentCode}</td>
                        <td className="p-3">
                          <div className="flex justify-end gap-2">
                            <EditStudentButton
                              student={{ id: s.id, name: s.user.name, rollNo: s.rollNo, email: s.user.email, sectionId: s.sectionId }}
                              sections={sections.map((x) => ({ id: x.id, name: x.name }))}
                              readOnly={ro}
                            />
                            <MemberActions userId={s.userId} studentId={s.id} name={s.user.name} readOnly={ro} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
