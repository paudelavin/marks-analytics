import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Breadcrumb } from "../../breadcrumb";
import { ItemCards } from "../../item-cards";

export default async function Page({ params }: PageProps<"/superadmin/master-data/chapters/[chapterId]">) {
  const { chapterId } = await params;
  const chapter = await db.chapter.findUnique({
    where: { id: chapterId },
    include: { subject: { include: { grade: true } }, subchapters: { orderBy: { sortOrder: "asc" } } },
  });
  if (!chapter) notFound();
  const { subject } = chapter;
  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Master data", href: "/superadmin/master-data" },
          { label: subject.grade.name, href: `/superadmin/master-data/grades/${subject.gradeId}` },
          { label: subject.name, href: `/superadmin/master-data/subjects/${subject.id}` },
          { label: chapter.name },
        ]}
      />
      <h1 className="mb-5 text-2xl font-bold">{chapter.name}: subchapters</h1>
      <ItemCards
        kind="subchapter"
        label="subchapter"
        parentId={chapter.id}
        emptyText="No subchapters yet. They are optional."
        items={chapter.subchapters.map((s) => ({ id: s.id, name: s.name }))}
      />
    </div>
  );
}
