import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";

export default async function Page() {
  const user = await requireRole("STUDENT");
  const student = await db.student.findUnique({
    where: { userId: user.id },
    include: { section: { include: { grade: true, organisation: true } } },
  });
  if (!student) return <p className="card p-6">Your student profile isn&apos;t set up yet. Contact your school.</p>;
  const { section } = student;
  const subjects = await db.subject.findMany({ where: { gradeId: section.gradeId }, orderBy: { sortOrder: "asc" } });

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-gradient-to-r from-hd to-pri p-6 text-white">
        <p className="text-sm text-white/70">{section.organisation.name}</p>
        <h1 className="text-2xl font-bold">Namaste, {user.name.split(" ")[0]}</h1>
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <span><b>{section.grade.name}</b></span>
          <span><span className="text-white/70">Section</span> <b>{section.name}</b></span>
          <span><span className="text-white/70">Roll no</span> <b>{student.rollNo}</b></span>
          <span><span className="text-white/70">Student ID</span> <b>{student.studentCode}</b></span>
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">My exams</h2>
        <div className="card p-8 text-center">
          <p className="font-semibold">No exams yet</p>
          <p className="mt-1 text-sm text-mut">When your teacher sets an exam for your class, it appears here. Your report shows once your teacher publishes it.</p>
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">My subjects</h2>
        <div className="flex flex-wrap gap-2">
          {subjects.map((s) => <span key={s.id} className="rounded-full border border-line px-3 py-1 text-sm">{s.name}</span>)}
        </div>
      </section>
    </div>
  );
}
