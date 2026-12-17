import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Breadcrumb } from "../../breadcrumb";
import { ItemCards } from "../../item-cards";

export default async function Page({ params }: PageProps<"/superadmin/master-data/grades/[gradeId]">) {
  const { gradeId } = await params;
  const grade = await db.grade.findUnique({
    where: { id: gradeId },
    include: {
      subjects: {
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { chapters: true, demands: true, questionTypes: true } } },
      },
    },
  });
  if (!grade) notFound();
  return (
    <div>
      <Breadcrumb items={[{ label: "Master data", href: "/superadmin/master-data" }, { label: grade.name }]} />
      <h1 className="mb-5 text-2xl font-bold">{grade.name}: subjects</h1>
      <ItemCards
        kind="subject"
        label="subject"
        parentId={grade.id}
        emptyText="No subjects in this grade yet."
        items={grade.subjects.map((s) => ({
          id: s.id,
          name: s.name,
          href: `/superadmin/master-data/subjects/${s.id}`,
          meta: `${s._count.chapters} chapters · ${s._count.demands} demands · ${s._count.questionTypes} types`,
        }))}
      />
    </div>
  );
}
