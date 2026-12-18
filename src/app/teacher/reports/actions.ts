"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, logged } from "@/lib/audit";
import { requireRole } from "@/lib/auth/guards";
import { loadReport } from "@/lib/report";
import { after } from "next/server";
import { notifyUsers } from "@/lib/notify";
import { appUrl, sendEmails } from "@/lib/email";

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
async function publishReports__run(examId: string, studentIds: string[], note: string | null): Promise<Result> {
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

  // Tell each student: a bell notification in the app, and an email when email is set up.
  const people = await db.student.findMany({ where: { id: { in: ready } }, select: { id: true, user: { select: { id: true, name: true, email: true } } } });
  const title = `Your ${data.exam.subject} report for "${data.exam.title}" is ready.`;
  await notifyUsers(people.map((p) => p.user.id), title, `/student/exams/${examId}`, `Published by ${data.exam.teacher}`);
  const base = await appUrl();
  const org = await db.organisation.findUnique({ where: { id: data.exam.organisationId }, select: { emailStudents: true } });
  if (org?.emailStudents !== false) after(() =>
    sendEmails(
      people.map((p) => ({
        to: p.user.email,
        subject: `Your ${data.exam.subject} report is ready`,
        lines: [`Hello ${p.user.name},`, `${data.exam.teacher} published your report for "${data.exam.title}" (${data.exam.subject}, ${data.exam.grade}).`, ...(text ? ["Your teacher also left you a note on the report."] : [])],
        action: { label: "Open my report", url: `${base}/student/exams/${examId}` },
      })),
    ),
  );
  revalidatePath("/", "layout");
  return { ok: true, count: ready.length };
}

async function updateNote__run(examId: string, studentId: string, note: string): Promise<Result> {
  const own = await ownReport(examId);
  if (!own) return { ok: false, error: "Exam not found." };
  const parsed = Note.safeParse(note);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const res = await db.reportPublication.updateMany({ where: { examId, studentId }, data: { note: parsed.data || null, noteUpdatedAt: new Date() } });
  if (!res.count) return { ok: false, error: "Publish the report first." };
  revalidatePath("/", "layout");
  return { ok: true };
}

async function unpublishReports__run(examId: string, studentIds: string[]): Promise<Result> {
  const own = await ownReport(examId);
  if (!own) return { ok: false, error: "Exam not found." };
  const res = await db.reportPublication.deleteMany({ where: { examId, studentId: { in: studentIds } } });
  await audit(own.user.id, "REPORT_UNPUBLISH", "Exam", examId, { students: res.count });
  revalidatePath("/", "layout");
  return { ok: true, count: res.count };
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function publishReports(...args: Parameters<typeof publishReports__run>) {
  return logged("publishReports", args, () => publishReports__run(...args));
}
export async function updateNote(...args: Parameters<typeof updateNote__run>) {
  return logged("updateNote", args, () => updateNote__run(...args));
}
export async function unpublishReports(...args: Parameters<typeof unpublishReports__run>) {
  return logged("unpublishReports", args, () => unpublishReports__run(...args));
}
