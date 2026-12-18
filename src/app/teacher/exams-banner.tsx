import Link from "next/link";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

/** The big red "Exams and reports" banner at the top of every teacher's overview. */
export async function ExamsBanner({ userId }: { userId: string }) {
  const [latest, counts] = await Promise.all([
    db.exam.findFirst({
      where: { createdById: userId },
      orderBy: { createdAt: "desc" },
      include: { grade: true, subject: true, _count: { select: { students: true } } },
    }),
    db.exam.groupBy({ by: ["status"], where: { createdById: userId }, _count: true }),
  ]);
  const t = await getT();
  const n = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  return (
    <section className="rounded-xl bg-gradient-to-r from-acc to-[#8f0b21] p-6 text-white">
      <p className="text-sm font-semibold text-white/80">{t("★ Exams and reports")}</p>
      <h2 className="mt-1 text-2xl font-bold">{latest ? t("Latest: {title}", { title: latest.title }) : t("Set your first exam")}</h2>
      <p className="mt-1 text-sm text-white/85">
        {latest
          ? `${latest.grade.name} · ${latest.subject.name} · ${t("{n} students", { n: latest._count.students })}. ${t("{a} being set up, {b} entering marks, {c} with all marks in.", { a: n("DRAFT"), b: n("MARKING"), c: n("COMPLETE") })}`
          : t("Upload a question paper, tag each question once, enter marks, and get a diagnostic report for every student and section.")}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/teacher/exams/new" className="btn bg-white text-acc hover:opacity-90">{t("+ Create exam")}</Link>
        <Link href="/teacher/reports" className="btn border border-white/60 text-white hover:bg-white/10">{t("View reports")}</Link>
      </div>
    </section>
  );
}
