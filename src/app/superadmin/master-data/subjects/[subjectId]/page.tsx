import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Breadcrumb } from "../../breadcrumb";
import { ItemCards } from "../../item-cards";
import { ChaptersSwitch } from "./chapters-switch";

const TABS = [
  { key: "chapters", label: "Chapters" },
  { key: "demands", label: "Demands" },
  { key: "types", label: "Question types" },
] as const;

export default async function Page({ params, searchParams }: PageProps<"/superadmin/master-data/subjects/[subjectId]">) {
  const { subjectId } = await params;
  const { tab: rawTab } = await searchParams;

  const subject = await db.subject.findUnique({
    where: { id: subjectId },
    include: {
      grade: true,
      chapters: { orderBy: { sortOrder: "asc" }, include: { _count: { select: { subchapters: true } } } },
      demands: { orderBy: { sortOrder: "asc" } },
      questionTypes: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!subject) notFound();
  // Skill-based subjects (English, Nepali) have no chapters, so their Chapters tab is hidden.
  const tabs = TABS.filter((t) => t.key !== "chapters" || subject.usesChapters);
  const tab = tabs.find((t) => t.key === rawTab)?.key ?? tabs[0].key;

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Master data", href: "/superadmin/master-data" },
          { label: subject.grade.name, href: `/superadmin/master-data/grades/${subject.gradeId}` },
          { label: subject.name },
        ]}
      />
      <h1 className="mb-4 text-2xl font-bold">{subject.name} <span className="text-mut">· {subject.grade.name}</span></h1>
      <ChaptersSwitch subjectId={subject.id} on={subject.usesChapters} />
      <div className="mb-5 flex gap-1 border-b border-line">
        {tabs.map((t) => {
          const count = t.key === "chapters" ? subject.chapters.length : t.key === "demands" ? subject.demands.length : subject.questionTypes.length;
          return (
            <Link
              key={t.key}
              href={`?tab=${t.key}`}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${tab === t.key ? "border-pri text-pri" : "border-transparent text-mut hover:text-ink"}`}
            >
              {t.label} ({count})
            </Link>
          );
        })}
      </div>

      {tab === "chapters" && (
        <ItemCards
          kind="chapter"
          label="chapter"
          parentId={subject.id}
          emptyText="No chapters yet."
          items={subject.chapters.map((c) => ({
            id: c.id,
            name: c.name,
            href: `/superadmin/master-data/chapters/${c.id}`,
            meta: `${c._count.subchapters} subchapters`,
          }))}
        />
      )}
      {tab === "demands" && (
        <ItemCards
          kind="demand"
          label="demand"
          parentId={subject.id}
          emptyText="No demands yet. Demands are the skills a question asks for, such as calculation or explanation."
          items={subject.demands.map((d) => ({ id: d.id, name: d.name }))}
        />
      )}
      {tab === "types" && (
        <ItemCards
          kind="questionType"
          label="question type"
          parentId={subject.id}
          emptyText="No question types yet, such as very short answer or long answer."
          items={subject.questionTypes.map((t) => ({ id: t.id, name: t.name }))}
        />
      )}
    </div>
  );
}
