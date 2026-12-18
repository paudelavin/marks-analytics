import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/licences";

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Every account, with a way into its analytics, progress reports and exam reports. */
export default async function Page({ searchParams }: PageProps<"/superadmin/progress">) {
  const sp = await searchParams;
  const q = one(sp.q).trim();
  const type = one(sp.type) === "SCHOOL" || one(sp.type) === "INDEPENDENT" ? one(sp.type) : "";
  const orgs = await db.organisation.findMany({
    where: {
      ...(type && { type: type as "SCHOOL" | "INDEPENDENT" }),
      ...(q && { OR: [{ name: { contains: q, mode: "insensitive" } }, { place: { contains: q, mode: "insensitive" } }, { owner: { email: { contains: q, mode: "insensitive" } } }] }),
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, name: true, type: true, place: true, createdAt: true, owner: { select: { email: true } },
      _count: { select: { exams: { where: { status: { not: "DRAFT" }, marks: { some: {} } } } } },
    },
  });
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Progress &amp; analytics</h1>
        <p className="text-sm text-mut">Every school and independent teacher. Open an account to see its analytics, progress reports and exam reports exactly as the account sees them.</p>
      </div>
      <form method="get" className="card flex flex-wrap items-end gap-3 bg-bg p-4">
        <div>
          <label className="label" htmlFor="f-type">Account type</label>
          <select id="f-type" name="type" defaultValue={type} className="input w-48">
            <option value="">All accounts</option>
            <option value="SCHOOL">Schools</option>
            <option value="INDEPENDENT">Independent teachers</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-q">Search</label>
          <input id="f-q" name="q" defaultValue={q} placeholder="Name, email or place" className="input w-64" />
        </div>
        <button className="btn-primary">Apply</button>
        {(q || type) && <Link href="/superadmin/progress" className="btn-ghost">Clear</Link>}
      </form>
      <div className="card overflow-x-auto bg-bg">
        <table className="w-full text-sm">
          <thead className="bg-card text-left text-mut">
            <tr><th className="p-2.5">Account</th><th className="p-2.5">Type</th><th className="p-2.5 text-right">Exams with marks</th><th className="p-2.5">Joined</th><th className="p-2.5" /></tr>
          </thead>
          <tbody>
            {orgs.map((o) => (
              <tr key={o.id} className="border-t border-line">
                <td className="p-2.5"><b>{o.name}</b><div className="text-xs text-mut">{o.owner.email}{o.place ? ` · ${o.place}` : ""}</div></td>
                <td className="p-2.5">{o.type === "SCHOOL" ? "School" : "Independent teacher"}</td>
                <td className="p-2.5 text-right">{o._count.exams}</td>
                <td className="p-2.5 whitespace-nowrap">{formatDate(o.createdAt)}</td>
                <td className="p-2.5">
                  <div className="flex flex-wrap justify-end gap-3 font-semibold text-pri">
                    <Link href={`/superadmin/accounts/${o.id}/progress`} className="hover:underline">Progress</Link>
                    <Link href={`/superadmin/accounts/${o.id}/analytics`} className="hover:underline">Analytics</Link>
                    <Link href={`/superadmin/accounts/${o.id}?tab=exams`} className="hover:underline">Exams &amp; reports</Link>
                  </div>
                </td>
              </tr>
            ))}
            {orgs.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-mut">No data to show</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
