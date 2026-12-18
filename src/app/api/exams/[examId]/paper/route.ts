import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

/**
 * Serves a question paper to the people allowed to see it: the teacher who set the exam,
 * the owner of the school or account it belongs to, the superadmin, and the students
 * sitting it (once the teacher has finished setting it up).
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/exams/[examId]/paper">) {
  const { examId } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return new Response("Please log in.", { status: 401 });
  const exam = await db.exam.findUnique({
    where: { id: examId },
    select: { createdById: true, status: true, paperMimeType: true, paperFileName: true, organisation: { select: { ownerId: true } } },
  });
  if (!exam) return new Response("Not found", { status: 404 });

  let allowed = user.role === "SUPERADMIN" || exam.createdById === user.id || exam.organisation.ownerId === user.id;
  if (!allowed && user.role === "STUDENT" && exam.status !== "DRAFT") {
    allowed = (await db.examStudent.count({ where: { examId, student: { userId: user.id } } })) > 0;
  }
  if (!allowed) return new Response("Forbidden", { status: 403 });

  const file = await db.examFile.findUnique({ where: { examId } });
  if (!file) return new Response("Not found", { status: 404 });
  await audit(user.id, "PAPER_VIEW", "Exam", examId, { file: exam.paperFileName });
  const name = encodeURIComponent(exam.paperFileName ?? "question-paper");
  return new Response(Buffer.from(file.data), {
    headers: {
      "Content-Type": exam.paperMimeType ?? "application/octet-stream",
      "Content-Disposition": `inline; filename*=UTF-8''${name}`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
