import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import Link from "next/link";
import { formatDate } from "@/lib/licences";
import { BAND_SOFT, BAND_TEXT, band, pct } from "@/lib/report-math";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const user = await requireRole("STUDENT");
  const t = await getT();
  const student = await db.student.findUnique({
    where: { userId: user.id },
    include: { section: { include: { grade: true, organisation: true } } },
  });
  if (!student) return <p className="card p-6">{t("Your student profile isn't set up yet. Contact your school.")}</p>;
  const { section } = student;
  const [subjects, exams] = await Promise.all([
    db.subject.findMany({ where: { gradeId: section.gradeId }, orderBy: { sortOrder: "asc" } }),
    // Exams appear once the teacher has finished setting them up.
    db.exam.findMany({
      where: { students: { some: { studentId: student.id } }, status: { not: "DRAFT" } },
      include: {
        subject: true,
        createdBy: { select: { name: true } },
        publications: { where: { studentId: student.id }, select: { publishedAt: true } },
        questions: { select: { fullMarks: true } },
        marks: { where: { studentId: student.id }, select: { status: true, value: true } },
      },
      orderBy: [{ examDate: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    }),
  ]);

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-gradient-to-r from-hd to-pri p-6 text-white">
        <p className="text-sm text-white/70">
          {section.organisation.type === "SCHOOL" ? section.organisation.name : `${t("Teacher")}: ${section.organisation.name}`}
        </p>
        <h1 className="text-2xl font-bold">{t("Namaste, {name}", { name: user.name.split(" ")[0] })}</h1>
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <span><b>{section.grade.name}</b></span>
          <span><span className="text-white/70">{t("Section")}</span> <b>{section.name}</b></span>
          <span><span className="text-white/70">{t("Roll no")}</span> <b>{student.rollNo}</b></span>
          <span><span className="text-white/70">{t("Student ID")}</span> <b>{student.studentCode}</b></span>
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">{t("My exams")}</h2>
        {exams.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="font-semibold">{t("No exams yet")}</p>
            <p className="mt-1 text-sm text-mut">{t("When your teacher sets an exam for your class, it appears here. Your report shows once your teacher publishes it.")}</p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {exams.map((e) => {
              // The score is shown only once the teacher publishes the report.
              const full = e.questions.reduce((a, q) => a + Number(q.fullMarks ?? 0), 0);
              const got = e.marks.reduce((a, m) => a + (m.status === "SCORED" ? Number(m.value) : 0), 0);
              const absent = e.marks.some((m) => m.status === "ABSENT");
              const p = full ? (got / full) * 100 : 0;
              const b = band(p);
              return (
                <li key={e.id}>
                  <Link href={`/student/exams/${e.id}`} className="card flex h-full flex-col gap-2 p-4 hover:border-pri">
                    <span className="flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-full bg-pri/10 px-2 py-0.5 font-semibold text-pri">{e.subject.name}</span>
                      {e.publications.length && absent ? <span className="text-mut">{t("Marked absent")}</span>
                        : e.publications.length ? <span className={`rounded-full px-2 py-0.5 font-bold ${BAND_SOFT[b.k]} ${BAND_TEXT[b.k]}`}>{pct(p)} · {b.g} {t(b.en)}</span>
                        : <span className="text-mut">{t("Report not published yet")}</span>}
                    </span>
                    <b>{e.title}</b>
                    <small className="text-mut">{t("Assigned by {name}", { name: e.createdBy.name })}</small>
                    <small className="text-mut">{e.examDate ? formatDate(e.examDate) : t("No date set")}</small>
                    <span className="mt-auto text-sm font-semibold text-pri">{e.publications.length ? t("View report →") : t("Open question paper →")}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">{t("My subjects")}</h2>
        <div className="flex flex-wrap gap-2">
          {subjects.map((s) => <span key={s.id} className="rounded-full border border-line px-3 py-1 text-sm">{s.name}</span>)}
        </div>
      </section>
    </div>
  );
}
