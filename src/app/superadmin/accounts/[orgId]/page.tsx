import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/licences";
import { orgGrades } from "@/lib/org";
import { MemberActions } from "@/app/account/classes-client";
import { ExamsTable } from "@/components/exams-table";
import { DateRangeFields } from "@/components/date-range-fields";
import { readRange, rangeWhere } from "@/lib/date-range";

export default async function Page({ params, searchParams }: PageProps<"/superadmin/accounts/[orgId]">) {
  const { orgId } = await params;
  const sp = await searchParams;
  const org = await db.organisation.findUnique({ where: { id: orgId }, include: { owner: true } });
  if (!org) notFound();
  const isSchool = org.type === "SCHOOL";
  const tab = sp.tab === "exams" ? "exams" : sp.tab === "teachers" && isSchool ? "teachers" : "students";
  const gradeId = typeof sp.grade === "string" ? sp.grade : "";
  const sectionId = typeof sp.section === "string" ? sp.section : "";
  const range = readRange(sp);
  const added = rangeWhere(range);

  const [grades, sections] = await Promise.all([
    orgGrades(org.id),
    db.section.findMany({ where: { organisationId: org.id, ...(gradeId ? { gradeId } : {}) }, include: { grade: true }, orderBy: { name: "asc" } }),
  ]);
  const students = tab === "students"
    ? await db.student.findMany({
        where: { section: { organisationId: org.id, ...(gradeId ? { gradeId } : {}) }, ...(sectionId ? { sectionId } : {}), createdAt: added },
        include: { user: true, section: { include: { grade: true } } },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const teachers = tab === "teachers"
    ? await db.user.findMany({
        where: { organisationId: org.id, role: "TEACHER", createdAt: added },
        orderBy: { createdAt: "desc" },
        include: { teacherSections: { include: { section: { include: { grade: true } } } }, teacherSubjects: { include: { subject: true } } },
      })
    : [];
  const filteredTeachers = teachers.filter((t) =>
    (!gradeId || t.teacherSections.some((s) => s.section.gradeId === gradeId)) && (!sectionId || t.teacherSections.some((s) => s.sectionId === sectionId)),
  );
  const members = await db.user.findMany({ where: { organisationId: org.id }, select: { id: true, name: true } });
  const resets = await db.auditLog.findMany({
    where: { action: "PASSWORD_RESET", entityId: { in: members.map((m) => m.id) } },
    orderBy: { createdAt: "desc" },
    take: 10,
    include: { actor: true },
  });
  const names = new Map(members.map((m) => [m.id, m.name]));
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams(Object.fromEntries(Object.entries({ tab, grade: gradeId, section: sectionId, from: range.from, to: range.to, ...o }).filter(([, v]) => v))).toString();

  return (
    <div className="space-y-5">
      <Link href={isSchool ? "/superadmin/schools" : "/superadmin/teachers"} className="text-sm font-semibold text-pri hover:underline">‹ {isSchool ? "Schools" : "Independent teachers"}</Link>
      <section className="card flex flex-wrap items-start gap-4 p-5">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">{org.name}</h1>
          <p className="text-sm text-mut">{isSchool ? "School" : "Independent teacher"} · {org.owner.email}{org.place ? ` · ${org.place}` : ""}{org.phone ? ` · ${org.phone}` : ""} · joined {formatDate(org.createdAt)}</p>
          <p className="mt-2 text-sm">Licensed grades: {grades.length ? grades.map((g) => `${g.name}${g.active ? "" : " (ended)"}`).join(", ") : "none"}</p>
        </div>
        <div className="text-sm"><p className="mb-1 font-semibold">Account login</p><MemberActions userId={org.ownerId} name={org.name} asSuperadmin /></div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <nav className="flex gap-1 rounded-lg bg-card p-1 text-sm font-semibold">
          <Link href={qs({ tab: "students" })} className={`rounded-md px-3 py-1.5 ${tab === "students" ? "bg-bg shadow-sm" : "text-mut"}`}>Students</Link>
          {isSchool && <Link href={qs({ tab: "teachers" })} className={`rounded-md px-3 py-1.5 ${tab === "teachers" ? "bg-bg shadow-sm" : "text-mut"}`}>Teachers</Link>}
          <Link href={`?tab=exams`} className={`rounded-md px-3 py-1.5 ${tab === "exams" ? "bg-bg shadow-sm" : "text-mut"}`}>Exams & reports</Link>
          <Link href={`/superadmin/accounts/${org.id}/analytics`} className="rounded-md px-3 py-1.5 text-mut">Analytics</Link>
          <Link href={`/superadmin/accounts/${org.id}/progress`} className="rounded-md px-3 py-1.5 text-mut">Progress</Link>
          <Link href={`/superadmin/activity?org=${org.id}`} className="rounded-md px-3 py-1.5 text-mut">Activity</Link>
        </nav>
        {tab !== "exams" && <form className="ml-auto flex flex-wrap gap-2">
          <input type="hidden" name="tab" value={tab} />
          <select name="grade" defaultValue={gradeId} className="input w-40">
            <option value="">All grades</option>
            {grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <select name="section" defaultValue={sectionId} className="input w-48">
            <option value="">All sections</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.grade.name} · {s.name}</option>)}
          </select>
          <DateRangeFields from={range.from} to={range.to} label="Added" />
          <button className="btn-primary">Filter</button>
        </form>}
      </div>

      {tab === "exams" ? (
        <ExamsTable scope={{ organisationId: org.id }} sp={sp} keep={{ tab: "exams" }} hrefFor={(id) => `/superadmin/exams/${id}?from=account`} />
      ) : (
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead className="bg-card text-left text-mut">
            {tab === "students" ? (
              <tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Grade · Section</th><th className="p-3">Roll no</th><th className="p-3">Student ID</th><th className="p-3">Added</th><th className="p-3"></th></tr>
            ) : (
              <tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Sections</th><th className="p-3">Subjects</th><th className="p-3">Added</th><th className="p-3"></th></tr>
            )}
          </thead>
          <tbody>
            {tab === "students" && students.map((s) => (
              <tr key={s.id} className="border-t border-line">
                <td className="p-3 font-semibold">{s.user.name}</td><td className="p-3">{s.user.email}</td>
                <td className="p-3">{s.section.grade.name} · {s.section.name}</td><td className="p-3">{s.rollNo}</td><td className="p-3 text-mut">{s.studentCode}</td><td className="p-3 text-mut">{formatDate(s.createdAt)}</td>
                <td className="p-3"><MemberActions userId={s.userId} name={s.user.name} asSuperadmin /></td>
              </tr>
            ))}
            {tab === "teachers" && filteredTeachers.map((t) => (
              <tr key={t.id} className="border-t border-line">
                <td className="p-3 font-semibold">{t.name}{t.id === org.ownerId && " (owner)"}</td><td className="p-3">{t.email}</td>
                <td className="p-3">{t.teacherSections.map((s) => `${s.section.grade.name} ${s.section.name}`).join(", ") || "—"}</td>
                <td className="p-3">{t.teacherSubjects.map((s) => s.subject.name).join(", ") || "—"}</td>
                <td className="p-3 text-mut">{formatDate(t.createdAt)}</td>
                <td className="p-3"><MemberActions userId={t.id} name={t.name} asSuperadmin /></td>
              </tr>
            ))}
            {((tab === "students" && students.length === 0) || (tab === "teachers" && filteredTeachers.length === 0)) && (
              <tr><td colSpan={7} className="p-6 text-center text-mut">Nobody here yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      )}

      {resets.length > 0 && (
        <section>
          <h2 className="mb-2 font-bold">Recent password changes</h2>
          <ul className="space-y-1 text-sm">
            {resets.map((r) => (
              <li key={r.id} className="text-mut">{names.get(r.entityId) ?? "An account"}: reset by {r.actor?.role === "SUPERADMIN" ? "superadmin" : r.actor?.name ?? "unknown"} on {formatDate(r.createdAt)}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
