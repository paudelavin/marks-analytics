"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/guards";
import { loadReport } from "@/lib/report";

type Result = { ok: true; count?: number } | { ok: false; error: string };
const Note = z.string().trim().max(2000, "Keep the note under 2,000 characters.");

/** Loads the exam if this teacher set it. */
async function ownReport(examId: string) {
  const user = await requireRole("TEACHER");
  const data = await loadReport(examId);
  if (!data || data.exam.createdById !== user.id) return null;
  return { user, data };
}

/**
 * Publishes reports to students, with an optional personal note (the same note for
 * everyone when publishing in bulk). Absent students and students with blank marks are skipped.
 */
export async function publishReports(examId: string, studentIds: string[], note: string | null): Promise<Result> {
  const own = await ownReport(examId);
  if (!own) return { ok: false, error: "Exam not found." };
  const parsed = Note.safeParse(note ?? "");
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { user, data } = own;
  if (data.exam.status === "DRAFT") return { ok: false, error: "Finish setting up the exam first." };
  const ready = studentIds.filter((id) => data.students.some((s) => s.id === id) && !data.absent.includes(id) && data.complete.includes(id) && !data.publications[id]);
  if (!ready.length) return { ok: false, error: "There is no report ready to publish. Every question needs a mark first." };
  const text = parsed.data || null;
  await db.reportPublication.createMany({
    data: ready.map((studentId) => ({ examId, studentId, publishedById: user.id, note: text, noteUpdatedAt: text ? new Date() : null })),
    skipDuplicates: true,
  });
  await audit(user.id, "REPORT_PUBLISH", "Exam", examId, { students: ready.length, withNote: !!text });
  revalidatePath("/", "layout");
  return { ok: true, count: ready.length };
}

/** Publishes every report that is ready (all marks in, not absent) for this exam. */
export async function publishAll(examId: string): Promise<Result> {
  const own = await ownReport(examId);
  if (!own) return { ok: false, error: "Exam not found." };
  return publishReports(examId, own.data.students.map((s) => s.id), null);
}

export async function unpublishAll(examId: string): Promise<Result> {
  const own = await ownReport(examId);
  if (!own) return { ok: false, error: "Exam not found." };
  return unpublishReports(examId, own.data.students.map((s) => s.id));
}

export async function updateNote(examId: string, studentId: string, note: string): Promise<Result> {
  const own = await ownReport(examId);
  if (!own) return { ok: false, error: "Exam not found." };
  const parsed = Note.safeParse(note);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const res = await db.reportPublication.updateMany({ where: { examId, studentId }, data: { note: parsed.data || null, noteUpdatedAt: new Date() } });
  if (!res.count) return { ok: false, error: "Publish the report first." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function unpublishReports(examId: string, studentIds: string[]): Promise<Result> {
  const own = await ownReport(examId);
  if (!own) return { ok: false, error: "Exam not found." };
  const res = await db.reportPublication.deleteMany({ where: { examId, studentId: { in: studentIds } } });
  await audit(own.user.id, "REPORT_UNPUBLISH", "Exam", examId, { students: res.count });
  revalidatePath("/", "layout");
  return { ok: true, count: res.count };
}
