import Link from "next/link";
import { db } from "@/lib/db";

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
  const n = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  return (
    <section className="rounded-xl bg-gradient-to-r from-acc to-[#8f0b21] p-6 text-white">
      <p className="text-sm font-semibold text-white/80">★ Exams and reports</p>
      <h2 className="mt-1 text-2xl font-bold">{latest ? `Latest: ${latest.title}` : "Set your first exam"}</h2>
      <p className="mt-1 text-sm text-white/85">
        {latest
          ? `${latest.grade.name} · ${latest.subject.name} · ${latest._count.students} students. ${n("DRAFT")} being set up, ${n("MARKING")} entering marks, ${n("COMPLETE")} with all marks in.`
          : "Upload a question paper, tag each question once, enter marks, and get a diagnostic report for every student and section."}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/teacher/exams/new" className="btn bg-white text-acc hover:opacity-90">+ Create exam</Link>
        <Link href="/teacher/reports" className="btn border border-white/60 text-white hover:bg-white/10">View reports</Link>
      </div>
    </section>
  );
}
