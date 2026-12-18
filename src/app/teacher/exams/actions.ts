"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { audit, logged } from "@/lib/audit";
import { requireRole } from "@/lib/auth/guards";
import { LICENCE_ENDED_MESSAGE } from "@/lib/org";
import { examStudents, requireOwnExam, teachingScope } from "@/lib/exams";
import { MAX_PAPER_BYTES, MAX_QUESTIONS, autoLabel, isQuestionComplete, parseCell, type Cell } from "@/lib/exam-format";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });


const PAPER_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

// ───────── Step 1: details, assignment and the question paper ─────────

const Details = z.object({
  title: z.string().trim().min(1, "Enter the exam name.").max(120, "Keep the exam name under 120 characters."),
  examDate: z.union([z.literal(""), z.iso.date("Enter a valid date.")]),
  gradeId: z.string().min(1, "Choose a grade."),
  subjectId: z.string().min(1, "Choose a subject."),
  sectionIds: z.array(z.string()).min(1, "Choose at least one section."),
  mode: z.enum(["section", "students"]),
  studentIds: z.array(z.string()),
});

/** Creates the exam (examId = null) or updates step 1 of an existing one. */
async function saveDetails__run(examId: string | null, form: FormData): Promise<Result> {
  const user = await requireRole("TEACHER");
  const parsed = Details.safeParse({
    title: form.get("title") ?? "",
    examDate: form.get("examDate") ?? "",
    gradeId: form.get("gradeId") ?? "",
    subjectId: form.get("subjectId") ?? "",
    sectionIds: form.getAll("sectionIds"),
    mode: form.get("mode") ?? "section",
    studentIds: form.getAll("studentIds"),
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const d = parsed.data;

  // Only grades, subjects and sections this teacher teaches.
  const scope = await teachingScope(user);
  const grade = scope.find((g) => g.id === d.gradeId);
  if (!grade || !grade.subjects.some((s) => s.id === d.subjectId)) return fail("You don't teach this subject in this grade.");
  if (!grade.active) return fail(LICENCE_ENDED_MESSAGE);
  const sections = grade.sections.filter((s) => d.sectionIds.includes(s.id));
  if (sections.length !== d.sectionIds.length) return fail("You don't teach one of the chosen sections.");
  const inSections = sections.flatMap((s) => s.students.map((st) => st.id));
  const studentIds = d.mode === "section" ? inSections : d.studentIds.filter((id) => inSections.includes(id));
  if (studentIds.length === 0) return fail(d.mode === "section" ? "The chosen sections have no students yet." : "Choose at least one student.");

  // The paper: required for a new exam, optional (replace) later.
  const file = form.get("paper");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile) {
    if (!PAPER_TYPES.includes(file.type)) return fail("Upload the paper as a PDF, JPG, PNG or WebP file.");
    if (file.size > MAX_PAPER_BYTES) return fail("The paper is larger than 4 MB. Please upload a smaller file or a compressed PDF.");
  } else if (!examId) return fail("Upload the question paper.");
  const paper = hasFile
    ? { name: file.name.slice(0, 200), type: file.type, size: file.size, data: new Uint8Array(await file.arrayBuffer()) }
    : null;

  const base = {
    title: d.title,
    examDate: d.examDate ? new Date(`${d.examDate}T00:00:00Z`) : null,
    gradeId: d.gradeId,
    subjectId: d.subjectId,
    ...(paper && { paperFileName: paper.name, paperMimeType: paper.type, paperSize: paper.size }),
  };

  let id = examId;
  if (!examId) {
    const exam = await db.exam.create({
      data: {
        ...base,
        organisationId: user.organisationId!,
        createdById: user.id,
        paper: { create: { data: paper!.data } },
        sections: { create: d.sectionIds.map((sectionId) => ({ sectionId })) },
        students: { create: studentIds.map((studentId) => ({ studentId })) },
      },
    });
    id = exam.id;
    await audit(user.id, "EXAM_CREATE", "Exam", exam.id, { title: d.title });
  } else {
    const { exam, active } = await requireOwnExam(examId);
    if (!active) return fail(LICENCE_ENDED_MESSAGE);
    const changedSubject = exam.subjectId !== d.subjectId || exam.gradeId !== d.gradeId;
    if (changedSubject && exam._count.marks) return fail("Marks are already entered, so the grade and subject can't change.");
    const marked = await db.mark.findMany({ where: { examId, studentId: { notIn: studentIds } }, select: { studentId: true }, distinct: ["studentId"] });
    if (marked.length) return fail("Some students you removed already have marks. Clear their marks first, then remove them.");
    await db.$transaction([
      // Chapters, demands and types belong to the subject, so a new subject starts the questions afresh.
      ...(changedSubject ? [db.question.deleteMany({ where: { examId } }), db.exam.update({ where: { id: examId }, data: { status: "DRAFT" } })] : []),
      db.exam.update({ where: { id: examId }, data: base }),
      ...(paper ? [db.examFile.upsert({ where: { examId }, create: { examId, data: paper.data }, update: { data: paper.data } })] : []),
      db.examSection.deleteMany({ where: { examId } }),
      db.examSection.createMany({ data: d.sectionIds.map((sectionId) => ({ examId, sectionId })) }),
      db.examStudent.deleteMany({ where: { examId } }),
      db.examStudent.createMany({ data: studentIds.map((studentId) => ({ examId, studentId })) }),
    ]);
  }
  revalidatePath("/teacher", "layout");
  redirect(`/teacher/exams/${id}/numbering`);
}

// ───────── Step 2: numbering ─────────

const Numbering = z.object({
  count: z.number().int().min(1, "Enter at least 1 question.").max(MAX_QUESTIONS, `At most ${MAX_QUESTIONS} questions.`),
  style: z.enum(["NUMERIC", "ALPHA", "ROMAN", "NEPALI", "MANUAL"]),
  labels: z.array(z.string().trim().max(12, "Keep each label under 12 characters.")),
});

async function saveNumbering__run(examId: string, input: z.input<typeof Numbering>): Promise<Result> {
  const parsed = Numbering.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { count, style } = parsed.data;
  const { user, exam, active } = await requireOwnExam(examId);
  if (!active) return fail(LICENCE_ENDED_MESSAGE);

  const labels = Array.from({ length: count }, (_, i) => (style === "MANUAL" ? parsed.data.labels[i] ?? "" : autoLabel(style, i)));
  const missing = labels.findIndex((l) => !l);
  if (missing >= 0) return fail(`Type a label for question ${missing + 1}.`);
  const dup = labels.find((l, i) => labels.indexOf(l) !== i);
  if (dup) return fail(`The label "${dup}" is used twice.`);
  if (exam._count.marks && count !== exam.questions.length) return fail("Marks are already entered, so the number of questions can't change. You can still rename the labels.");

  const existing = exam.questions;
  await db.$transaction([
    db.question.deleteMany({ where: { examId, sortOrder: { gte: count } } }),
    // Labels are updated in place, so details already set up are kept.
    ...existing.filter((q) => q.sortOrder < count).map((q) => db.question.update({ where: { id: q.id }, data: { label: labels[q.sortOrder] } })),
    db.question.createMany({
      data: labels.map((label, sortOrder) => ({ examId, label, sortOrder })).filter((q) => !existing.some((e) => e.sortOrder === q.sortOrder)),
    }),
    db.exam.update({
      where: { id: examId },
      // New, empty questions send a finished set-up back to draft.
      data: { numberingStyle: style, ...(count > existing.length && exam.status !== "DRAFT" && { status: "DRAFT" }) },
    }),
  ]);
  await audit(user.id, "EXAM_NUMBERING", "Exam", examId, { count, style });
  revalidatePath(`/teacher/exams/${examId}`, "layout");
  return { ok: true };
}

// ───────── Step 3: set up each question ─────────

const QuestionInput = z.object({
  fullMarks: z.string(),
  chapterId: z.string().nullable(),
  subchapterId: z.string().nullable(),
  demandIds: z.array(z.string()),
  questionTypeId: z.string().nullable(),
  bloom: z.enum(["KNOWLEDGE", "UNDERSTANDING", "APPLICATION", "HIGHER_ABILITY"]).nullable(),
});
export type QuestionDraft = z.infer<typeof QuestionInput>;

/** Saves one question. Gaps are allowed while the exam is a draft. */
async function saveQuestion__run(examId: string, questionId: string, input: QuestionDraft): Promise<Result> {
  const parsed = QuestionInput.safeParse(input);
  if (!parsed.success) return fail("Something in this question isn't valid.");
  const q = parsed.data;
  const { exam, active } = await requireOwnExam(examId);
  if (!active) return fail(LICENCE_ENDED_MESSAGE);
  const question = exam.questions.find((x) => x.id === questionId);
  if (!question) return fail("Question not found.");

  let fullMarks: number | null = null;
  if (q.fullMarks.trim()) {
    fullMarks = Number(q.fullMarks);
    if (!Number.isFinite(fullMarks) || fullMarks <= 0) return fail("Full mark must be more than 0.");
    if (fullMarks > 100) return fail("Full mark can be at most 100.");
    if (Math.round(fullMarks * 2) !== fullMarks * 2) return fail("Use whole or half marks for the full mark, like 2 or 2.5.");
    const top = await db.mark.aggregate({ where: { questionId }, _max: { value: true } });
    if (top._max.value != null && Number(top._max.value) > fullMarks)
      return fail(`A student already has ${Number(top._max.value)} in this question, so the full mark can't be lower than that.`);
  }

  // Every tag must come from this subject's master lists.
  const subjectId = exam.subjectId;
  // Tags the subject doesn't use are cleared.
  const flags = exam.subject;
  if (!flags.usesChapters) { q.chapterId = null; q.subchapterId = null; }
  if (!flags.usesTypes) q.questionTypeId = null;
  if (!flags.usesDemands) q.demandIds = [];
  const [chapter, subchapter, demands, type] = await Promise.all([
    q.chapterId ? db.chapter.findFirst({ where: { id: q.chapterId, subjectId } }) : null,
    q.subchapterId ? db.subchapter.findFirst({ where: { id: q.subchapterId, chapterId: q.chapterId ?? "" } }) : null,
    db.demand.findMany({ where: { id: { in: q.demandIds }, subjectId }, select: { id: true } }),
    q.questionTypeId ? db.questionType.findFirst({ where: { id: q.questionTypeId, subjectId } }) : null,
  ]);
  if (q.chapterId && !chapter) return fail("That chapter isn't in this subject.");
  if (q.subchapterId && !subchapter) return fail("That subchapter isn't in the chosen chapter.");
  if (q.questionTypeId && !type) return fail("That question type isn't in this subject.");

  const data = {
    fullMarks,
    chapterId: chapter?.id ?? null,
    subchapterId: subchapter?.id ?? null,
    questionTypeId: type?.id ?? null,
    bloom: q.bloom,
  };
  if (exam.status !== "DRAFT" && !isQuestionComplete({ ...data, demands }, flags)) {
    return fail("Marks entry has started, so every detail of this question must stay filled in.");
  }
  await db.$transaction([
    db.question.update({ where: { id: questionId }, data }),
    db.questionDemand.deleteMany({ where: { questionId } }),
    db.questionDemand.createMany({ data: demands.map((d) => ({ questionId, demandId: d.id })) }),
  ]);
  revalidatePath(`/teacher/exams/${examId}`, "layout");
  return { ok: true };
}

// ───────── Step 4: preview → confirm ─────────

async function confirmQuestions__run(examId: string): Promise<Result> {
  const { user, exam, active } = await requireOwnExam(examId);
  if (!active) return fail(LICENCE_ENDED_MESSAGE);
  const open = exam.questions.filter((q) => !isQuestionComplete(q, exam.subject));
  if (!exam.questions.length) return fail("Add the questions first.");
  if (open.length) return fail(`Finish setting up question${open.length > 1 ? "s" : ""} ${open.map((q) => q.label).join(", ")} first.`);
  if (exam.status === "DRAFT") {
    await db.exam.update({ where: { id: examId }, data: { status: "MARKING" } });
    await audit(user.id, "EXAM_CONFIRM", "Exam", examId);
  }
  revalidatePath("/teacher", "layout");
  redirect(`/teacher/exams/${examId}/marks`);
}

// ───────── Step 5: marks ─────────

export type MarkCell = { studentId: string; questionId: string; raw: string };
export type MarksResult = { ok: true; filled: number; total: number } | { ok: false; error: string; cells?: string[] };

/**
 * Replaces all marks of the exam with what the grid shows.
 * N/A = not attempted, * = absent (the whole row), a number = obtained mark (≤ full mark), blank = not entered yet.
 */
async function saveMarks__run(examId: string, cells: MarkCell[]): Promise<MarksResult> {
  const { user, exam, active } = await requireOwnExam(examId);
  if (!active) return fail(LICENCE_ENDED_MESSAGE);
  if (exam.status === "DRAFT") return fail("Confirm the question set-up on the Preview step first.");
  const students = new Set((await examStudents(examId)).map((s) => s.id));
  const questions = new Map(exam.questions.map((q) => [q.id, Number(q.fullMarks)]));

  const parsed: (MarkCell & { cell: Cell })[] = [];
  const bad: string[] = [];
  for (const c of cells) {
    const fm = questions.get(c.questionId);
    if (fm == null || !students.has(c.studentId)) continue;
    const cell = parseCell(String(c.raw ?? ""), fm);
    if (cell.kind === "ERROR") bad.push(`${c.studentId}:${c.questionId}`);
    parsed.push({ ...c, cell });
  }
  if (bad.length) return { ok: false, error: "Some cells have a mark that isn't allowed. Fix the red cells and save again.", cells: bad };

  // A * anywhere in a row marks the student absent for every question.
  const absent = new Set(parsed.filter((p) => p.cell.kind === "ABSENT").map((p) => p.studentId));
  const rows = [];
  for (const studentId of students) {
    for (const [questionId] of questions) {
      if (absent.has(studentId)) { rows.push({ examId, questionId, studentId, status: "ABSENT" as const, value: null, updatedById: user.id }); continue; }
      const p = parsed.find((x) => x.studentId === studentId && x.questionId === questionId);
      if (!p || p.cell.kind === "BLANK") continue;
      if (p.cell.kind === "NA") rows.push({ examId, questionId, studentId, status: "NOT_ATTEMPTED" as const, value: null, updatedById: user.id });
      else if (p.cell.kind === "SCORE") rows.push({ examId, questionId, studentId, status: "SCORED" as const, value: p.cell.value, updatedById: user.id });
    }
  }
  const total = students.size * questions.size;
  await db.$transaction([
    db.mark.deleteMany({ where: { examId } }),
    db.mark.createMany({ data: rows }),
    db.exam.update({ where: { id: examId }, data: { status: rows.length === total ? "COMPLETE" : "MARKING" } }),
  ]);
  await audit(user.id, "MARKS_SAVE", "Exam", examId, { filled: rows.length, total });
  revalidatePath("/teacher", "layout");
  return { ok: true, filled: rows.length, total };
}

/**
 * Reads a filled-in marks sheet (the template, as .xlsx or .csv) and returns the cells
 * for the grid. Nothing is saved until the teacher presses Save marks.
 */
async function readMarksFile__run(examId: string, form: FormData): Promise<{ ok: true; cells: MarkCell[]; notes: string[] } | { ok: false; error: string }> {
  const { exam } = await requireOwnExam(examId);
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a file first.");
  if (file.size > 2 * 1024 * 1024) return fail("The file is larger than 2 MB.");
  const name = file.name.toLowerCase();

  let rows: string[][] = [];
  if (name.endsWith(".csv")) {
    rows = parseCsv(await file.text());
  } else if (name.endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(await file.arrayBuffer());
    } catch {
      return fail("This Excel file couldn't be read. Save it as .xlsx and try again.");
    }
    const ws = wb.worksheets[0];
    ws?.eachRow({ includeEmpty: false }, (row) => {
      const out: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, col) => { out[col - 1] = cell.text ?? ""; });
      rows.push(Array.from(out, (v) => v ?? ""));
    });
  } else return fail("Upload the marks sheet as .xlsx or .csv.");

  // Find the header row: it starts with "Student ID".
  const h = rows.findIndex((r) => (r[0] ?? "").trim().toLowerCase() === "student id");
  if (h < 0) return fail('The first column must be "Student ID". Download the template and fill that in.');
  const header = rows[h].map((x) => x.trim());
  const qCols = exam.questions.map((q) => {
    const col = header.findIndex((x) => x === `Q (${q.label})` || x.startsWith(`Q (${q.label})`));
    return { q, col };
  });
  const missingCols = qCols.filter((c) => c.col < 0).map((c) => c.q.label);
  if (missingCols.length) return fail(`These question columns are missing: ${missingCols.join(", ")}. Download a fresh template.`);

  const students = await examStudents(examId);
  const byCode = new Map(students.map((s) => [s.code.toLowerCase(), s]));
  const cells: MarkCell[] = [];
  const notes: string[] = [];
  for (const r of rows.slice(h + 1)) {
    const code = (r[0] ?? "").trim();
    if (!code || code.toLowerCase() === "full marks") continue;
    const s = byCode.get(code.toLowerCase());
    if (!s) { notes.push(`Skipped ${code}: not a student in this exam.`); continue; }
    for (const { q, col } of qCols) cells.push({ studentId: s.id, questionId: q.id, raw: (r[col] ?? "").trim() });
  }
  if (!cells.length) return fail("No student rows were found in the file.");
  return { ok: true, cells, notes };
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); rows.push(row); row = []; cur = "";
    } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.map((r) => r.map((x) => x.replace(/^\uFEFF/, "")));
}

// ───────── Delete ─────────

async function deleteExam__run(examId: string): Promise<Result> {
  const { user, exam } = await requireOwnExam(examId);
  if (exam._count.marks) return fail("This exam has marks, so it is kept. Only exams without marks can be deleted.");
  await db.exam.delete({ where: { id: examId } });
  await audit(user.id, "EXAM_DELETE", "Exam", examId, { title: exam.title });
  revalidatePath("/teacher", "layout");
  return { ok: true };
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function saveDetails(...args: Parameters<typeof saveDetails__run>) {
  return logged("saveDetails", args, () => saveDetails__run(...args));
}
export async function saveNumbering(...args: Parameters<typeof saveNumbering__run>) {
  return logged("saveNumbering", args, () => saveNumbering__run(...args));
}
export async function saveQuestion(...args: Parameters<typeof saveQuestion__run>) {
  return logged("saveQuestion", args, () => saveQuestion__run(...args));
}
export async function confirmQuestions(...args: Parameters<typeof confirmQuestions__run>) {
  return logged("confirmQuestions", args, () => confirmQuestions__run(...args));
}
export async function saveMarks(...args: Parameters<typeof saveMarks__run>) {
  return logged("saveMarks", args, () => saveMarks__run(...args));
}
export async function readMarksFile(...args: Parameters<typeof readMarksFile__run>) {
  return logged("readMarksFile", args, () => readMarksFile__run(...args));
}
export async function deleteExam(...args: Parameters<typeof deleteExam__run>) {
  return logged("deleteExam", args, () => deleteExam__run(...args));
}
