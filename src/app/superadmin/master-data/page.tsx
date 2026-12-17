import { db } from "@/lib/db";
import { Breadcrumb } from "./breadcrumb";
import { ItemCards } from "./item-cards";

export default async function Page() {
  const grades = await db.grade.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { subjects: true } } },
  });
  return (
    <div>
      <Breadcrumb items={[{ label: "Master data" }]} />
      <h1 className="mb-1 text-2xl font-bold">Grades</h1>
      <p className="mb-5 text-sm text-mut">Grades, their subjects, chapters, subchapters, demands and question types. Teachers pick from these lists when they set up an exam.</p>
      <ItemCards
        kind="grade"
        label="grade"
        emptyText="No grades yet. Add the first one."
        items={grades.map((g) => ({
          id: g.id,
          name: g.name,
          href: `/superadmin/master-data/grades/${g.id}`,
          meta: `${g._count.subjects} subjects`,
        }))}
      />
    </div>
  );
}
