import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { LicenceOverview } from "@/app/account/licence-overview";
import { LICENCE_ENDED_MESSAGE, orgGrades } from "@/lib/org";
import { ExamsBanner } from "./exams-banner";
import { getT } from "@/lib/i18n/server";

export default async function Page({ searchParams }: PageProps<"/teacher">) {
  const user = await requireRole("TEACHER");
  const t = await getT();
  const org = user.organisationId ? await db.organisation.findUnique({ where: { id: user.organisationId } }) : null;
  const { welcome } = await searchParams;
  // An independent teacher owns their organisation and manages its licences.
  if (org && org.type === "INDEPENDENT" && org.ownerId === user.id) {
    return (
      <div className="space-y-6">
        <ExamsBanner userId={user.id} />
        <LicenceOverview organisationId={org.id} orgName={user.name} welcome={welcome === "1"} />
      </div>
    );
  }
  if (!org) return null;

  const [teacher, grades] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: user.id },
      include: {
        teacherSections: { include: { section: { include: { grade: true, _count: { select: { students: true } } } } } },
        teacherSubjects: { include: { subject: true } },
      },
    }),
    orgGrades(org.id),
  ]);
  const classes = teacher.teacherSections.flatMap((ts) =>
    teacher.teacherSubjects
      .filter((s) => s.subject.gradeId === ts.section.gradeId)
      .map((s) => ({ ts, subject: s.subject, active: grades.some((g) => g.id === ts.section.gradeId && g.active) })),
  );

  return (
    <div className="space-y-6">
      <section className="card p-6">
        <h1 className="text-2xl font-bold">{t("Namaste, {name}", { name: user.name.split(" ")[0] })}</h1>
        <p className="mt-1 text-mut">{org.name}</p>
      </section>
      <ExamsBanner userId={user.id} />
      <section>
        <h2 className="mb-3 text-lg font-bold">{t("My classes")}</h2>
        {classes.length === 0 ? (
          <p className="card p-5 text-sm text-mut">{t("Your school hasn't assigned you any sections and subjects yet.")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map(({ ts, subject, active }) => (
              <li key={`${ts.sectionId}-${subject.id}`} className="card bg-bg p-4">
                <p className="font-semibold">{subject.name}</p>
                <p className="text-sm text-mut">{ts.section.grade.name} · {t("Section")} {ts.section.name} · {t("{n} students", { n: ts.section._count.students })}</p>
                {!active && <p className="mt-2 text-sm text-b2">{t(LICENCE_ENDED_MESSAGE)}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
