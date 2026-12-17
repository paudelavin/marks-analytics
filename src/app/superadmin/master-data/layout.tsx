import Link from "next/link";
import { db } from "@/lib/db";

/** Master data: a tree of grades and their subjects on the left, the current level on the right. */
export default async function Layout({ children }: LayoutProps<"/superadmin/master-data">) {
  const grades = await db.grade.findMany({
    orderBy: { sortOrder: "asc" },
    include: { subjects: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true } } },
  });
  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="card h-fit p-3 text-sm">
        <Link href="/superadmin/master-data" className="mb-2 block px-2 font-bold">All grades</Link>
        <ul className="space-y-1">
          {grades.map((g) => (
            <li key={g.id}>
              <Link href={`/superadmin/master-data/grades/${g.id}`} className="block rounded px-2 py-1 font-semibold hover:bg-bg">
                {g.name}
              </Link>
              {g.subjects.length > 0 && (
                <ul className="ml-3 border-l border-line pl-2">
                  {g.subjects.map((s) => (
                    <li key={s.id}>
                      <Link href={`/superadmin/master-data/subjects/${s.id}`} className="block rounded px-2 py-0.5 text-mut hover:bg-bg hover:text-ink">
                        {s.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </aside>
      <section>{children}</section>
    </div>
  );
}
