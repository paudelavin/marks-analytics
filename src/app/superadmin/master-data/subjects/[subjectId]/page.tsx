import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Breadcrumb } from "../../breadcrumb";
import { ItemList } from "../../item-list";
import { TagSwitches } from "./tag-switches";

const TABS = [
  { key: "chapters", label: "Chapters" },
  { key: "demands", label: "Demands" },
  { key: "types", label: "Question types" },
] as const;

export default async function Page({ params, searchParams }: PageProps<"/superadmin/master-data/subjects/[subjectId]">) {
  const { subjectId } = await params;
  const { tab: rawTab, ch } = await searchParams;

  const subject = await db.subject.findUnique({
    where: { id: subjectId },
    include: {
      grade: true,
      chapters: { orderBy: { sortOrder: "asc" }, include: { subchapters: { orderBy: { sortOrder: "asc" } } } },
      demands: { orderBy: { sortOrder: "asc" } },
      questionTypes: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!subject) notFound();
  const chapter = subject.chapters.find((c) => c.id === ch) ?? subject.chapters[0];
  const tab = TABS.find((t) => t.key === rawTab)?.key ?? "chapters";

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
      <TagSwitches subjectId={subject.id} flags={{ usesChapters: subject.usesChapters, usesDemands: subject.usesDemands, usesTypes: subject.usesTypes }} />
      <div className="mb-5 flex gap-1 border-b border-line">
        {TABS.map((t) => {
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
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <ItemList
            kind="chapter"
            label="chapter"
            plural="chapters"
            parentId={subject.id}
            emptyText="No chapters yet."
            items={subject.chapters.map((c) => ({
              id: c.id,
              name: c.name,
              meta: `${c.subchapters.length} subchapter${c.subchapters.length === 1 ? "" : "s"}`,
              href: `?tab=chapters&ch=${c.id}`,
              active: c.id === chapter?.id,
            }))}
          />
          {chapter ? (
            <ItemList
              key={chapter.id}
              kind="subchapter"
              label="subchapter"
              plural="subchapters"
              parentId={chapter.id}
              title={chapter.name}
              subtitle="Subchapters (optional)"
              emptyText="No subchapters in this chapter. They are optional."
              items={chapter.subchapters.map((x) => ({ id: x.id, name: x.name }))}
            />
          ) : (
            <div className="grid place-items-center rounded-xl border border-dashed border-line p-8 text-sm text-mut">Add a chapter, then pick it to manage its subchapters.</div>
          )}
        </div>
      )}
      {tab === "demands" && (
        <div className="max-w-3xl">
          <ItemList
            kind="demand"
            label="demand"
            plural="demands"
            parentId={subject.id}
            emptyText="No demands yet. Demands are the skills a question asks for, such as calculation or explanation."
            items={subject.demands.map((d) => ({ id: d.id, name: d.name }))}
          />
        </div>
      )}
      {tab === "types" && (
        <div className="max-w-3xl">
          <ItemList
            kind="questionType"
            label="question type"
            plural="question types"
            parentId={subject.id}
            emptyText="No question types yet, such as very short answer or long answer."
            items={subject.questionTypes.map((t) => ({ id: t.id, name: t.name }))}
          />
        </div>
      )}
    </div>
  );
}
