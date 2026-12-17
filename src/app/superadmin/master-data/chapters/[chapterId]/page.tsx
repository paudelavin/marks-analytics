import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";

// Subchapters are managed beside their chapter on the subject page.
export default async function Page({ params }: PageProps<"/superadmin/master-data/chapters/[chapterId]">) {
  const { chapterId } = await params;
  const chapter = await db.chapter.findUnique({ where: { id: chapterId }, select: { subjectId: true } });
  if (!chapter) notFound();
  redirect(`/superadmin/master-data/subjects/${chapter.subjectId}?tab=chapters&ch=${chapterId}`);
}
