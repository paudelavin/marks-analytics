import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/licences";
import { ExamRowMenu } from "./exam-row-menu";
import { getT } from "@/lib/i18n/server";

const STATUS = {
  DRAFT: { label: "Setting up", cls: "bg-b0/15 text-b0" },
  MARKING: { label: "Entering marks", cls: "bg-b2/15 text-b2" },
  COMPLETE: { label: "Marks complete", cls: "bg-b4/15 text-b4" },
} as const;

export default async function Page() {
  const user = await requireRole("TEACHER");
  const t = await getT();
  const exams = await db.exam.findMany({
    where: { createdById: user.id },
    include: {
      grade: true,
      subject: true,
      sections: { include: { section: { select: { name: true } } } },
      _count: { select: { students: true, questions: true, marks: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("Create exam")}</h1>
          <p className="text-sm text-mut">{t("Upload a question paper, map each question, then enter marks. Unfinished exams stay here until you complete them.")}</p>
        </div>
        <Link href="/teacher/exams/new" className="btn-primary">{t("+ Create exam")}</Link>
      </div>
      {exams.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="font-semibold">{t("No exams yet")}</p>
          <p className="mt-1 text-sm text-mut">{t("Create your first exam to start entering marks.")}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {exams.map((e) => {
            const s = STATUS[e.status];
            const step = e.status === "DRAFT" ? (e._count.questions ? "questions" : "numbering") : "marks";
            return (
              <li key={e.id} className="card flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <Link href={`/teacher/exams/${e.id}/${step}`} className="font-semibold hover:underline">{e.title}</Link>
                  <p className="text-sm text-mut">
                    {e.grade.name} · {e.subject.name} · {t("Section")} {e.sections.map((x) => x.section.name).join(", ")} · {t("{n} students", { n: e._count.students })} · {t("{n} questions", { n: e._count.questions })}
                    {e.examDate && ` · ${formatDate(e.examDate)}`}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>{t(s.label)}</span>
                <Link href={`/teacher/exams/${e.id}/${step}`} className="btn-ghost px-3 py-1.5">{e.status === "DRAFT" ? t("Continue") : t("Open")}</Link>
                {e._count.marks === 0 && <ExamRowMenu examId={e.id} title={e.title} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
