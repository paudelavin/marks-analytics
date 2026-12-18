import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { examStudents } from "@/lib/exams";
import { audit } from "@/lib/audit";

/** An Excel marks sheet for one exam: one row per student, one column per question. */
export async function GET(_req: Request, ctx: RouteContext<"/api/exams/[examId]/marks-template">) {
  const { examId } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return new Response("Please log in.", { status: 401 });
  const exam = await db.exam.findUnique({ where: { id: examId }, include: { questions: { orderBy: { sortOrder: "asc" } } } });
  if (!exam) return new Response("Not found", { status: 404 });
  if (exam.createdById !== user.id) return new Response("Forbidden", { status: 403 });

  await audit(user.id, "MARKS_TEMPLATE_DOWNLOAD", "Exam", examId, { title: exam.title });
  const [students, marks] = await Promise.all([examStudents(examId), db.mark.findMany({ where: { examId } })]);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Marks");
  ws.addRow([`${exam.title}: type a mark, N/A (not attempted), * (absent, every question) or 0 (attempted, zero). Do not change the first column.`]);
  ws.addRow(["Student ID", "Roll no", "Name", "Section", ...exam.questions.map((q) => `Q (${q.label})`)]);
  ws.addRow(["Full marks", "", "", "", ...exam.questions.map((q) => Number(q.fullMarks ?? 0))]);
  for (const s of students) {
    ws.addRow([s.code, s.rollNo, s.name, s.section, ...exam.questions.map((q) => {
      const m = marks.find((x) => x.questionId === q.id && x.studentId === s.id);
      if (!m) return "";
      return m.status === "ABSENT" ? "*" : m.status === "NOT_ATTEMPTED" ? "N/A" : Number(m.value);
    })]);
  }
  ws.getRow(2).font = { bold: true };
  ws.getRow(3).font = { italic: true };
  ws.columns.forEach((c, i) => { c.width = i === 2 ? 26 : i < 4 ? 12 : 8; });
  ws.views = [{ state: "frozen", xSplit: 4, ySplit: 3 }];

  const buf = await wb.xlsx.writeBuffer();
  const name = `${exam.title.replace(/[^\w\- ]+/g, "").trim() || "exam"} marks.xlsx`;
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  });
}
