import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate, licenceState } from "@/lib/licences";

/** Schools or independent teachers, with search, licence summary and a View button. */
export async function AccountsList({ type, q }: { type: "SCHOOL" | "INDEPENDENT"; q: string }) {
  const orgs = await db.organisation.findMany({
    where: {
      type,
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { place: { contains: q, mode: "insensitive" } }, { owner: { email: { contains: q, mode: "insensitive" } } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      owner: true,
      licences: { include: { grade: true } },
      _count: { select: { sections: true, members: true } },
    },
  });
  const counts = await db.student.groupBy({ by: ["sectionId"], _count: true, where: { section: { organisationId: { in: orgs.map((o) => o.id) } } } });
  const sectionOrg = new Map((await db.section.findMany({ where: { organisationId: { in: orgs.map((o) => o.id) } }, select: { id: true, organisationId: true } })).map((s) => [s.id, s.organisationId]));
  const studentsByOrg = new Map<string, number>();
  for (const c of counts) { const o = sectionOrg.get(c.sectionId)!; studentsByOrg.set(o, (studentsByOrg.get(o) ?? 0) + c._count); }
  const teachersByOrg = new Map((await db.user.groupBy({ by: ["organisationId"], _count: true, where: { role: "TEACHER", organisationId: { in: orgs.map((o) => o.id) } } })).map((g) => [g.organisationId, g._count]));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold">{type === "SCHOOL" ? "Schools" : "Independent teachers"} <span className="text-base font-normal text-mut">{orgs.length}</span></h1>
        <form className="flex gap-2">
          <input name="q" defaultValue={q} className="input w-64" placeholder="Name, email or place" />
          <button className="btn-ghost">Search</button>
        </form>
      </div>
      {orgs.length === 0 ? (
        <p className="card p-8 text-center text-mut">No accounts{q ? ` for "${q}"` : ""} yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="bg-card text-left text-mut">
              <tr>
                <th className="p-3">{type === "SCHOOL" ? "School" : "Teacher"}</th><th className="p-3">Contact</th><th className="p-3">Active licences</th>
                <th className="p-3">Students</th>{type === "SCHOOL" && <th className="p-3">Teachers</th>}<th className="p-3">Joined</th><th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((o) => {
                const active = o.licences.filter((l) => { const s = licenceState(l); return s === "ACTIVE" || s === "EXPIRING"; });
                return (
                  <tr key={o.id} className="border-t border-line">
                    <td className="p-3"><b>{o.name}</b>{o.place && <span className="block text-mut">{o.place}</span>}</td>
                    <td className="p-3">{o.owner.email}{o.phone && <span className="block text-mut">{o.phone}</span>}{o.contactPerson && <span className="block text-mut">{o.contactPerson}</span>}</td>
                    <td className="p-3">{active.length ? active.map((l) => l.grade.name).join(", ") : <span className="text-mut">None</span>}</td>
                    <td className="p-3">{studentsByOrg.get(o.id) ?? 0}</td>
                    {type === "SCHOOL" && <td className="p-3">{teachersByOrg.get(o.id) ?? 0}</td>}
                    <td className="p-3">{formatDate(o.createdAt)}</td>
                    <td className="p-3"><Link href={`/superadmin/accounts/${o.id}`} className="btn-primary px-3 py-1.5">View</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
