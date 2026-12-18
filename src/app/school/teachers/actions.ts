"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, logged } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { forbidden } from "next/navigation";
import { orgGrades, requireOrgOwner } from "@/lib/org";

type Result = { ok: true } | { ok: false; error: string };

async function requireSchool() {
  const ctx = await requireOrgOwner();
  if (ctx.org.type !== "SCHOOL") forbidden();
  return ctx;
}

const TeacherSchema = z.object({
  name: z.string().trim().min(2, "Enter the teacher's name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Password needs 8+ characters.").max(200),
});

async function addTeacher__run(input: z.input<typeof TeacherSchema>): Promise<Result> {
  const { user, org } = await requireSchool();
  const p = TeacherSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  if (await db.user.findUnique({ where: { email: p.data.email } })) return { ok: false, error: "That email already has an account." };
  const t = await db.user.create({
    data: { name: p.data.name, email: p.data.email, role: "TEACHER", organisationId: org.id, passwordHash: await hashPassword(p.data.password) },
  });
  await audit(user.id, "TEACHER_ADD", "User", t.id);
  revalidatePath("/school/teachers");
  return { ok: true };
}

async function ownedTeacher(orgId: string, teacherId: string) {
  return db.user.findFirst({ where: { id: teacherId, organisationId: orgId, role: "TEACHER" } });
}

/** Turns one section on or off for a teacher. Only sections in licensed grades. */
async function toggleTeacherSection__run(teacherId: string, sectionId: string, on: boolean): Promise<Result> {
  const { org } = await requireSchool();
  const [teacher, section, grades] = await Promise.all([
    ownedTeacher(org.id, teacherId),
    db.section.findFirst({ where: { id: sectionId, organisationId: org.id } }),
    orgGrades(org.id),
  ]);
  if (!teacher || !section) return { ok: false, error: "Not found." };
  if (!grades.some((g) => g.id === section.gradeId && g.active)) return { ok: false, error: "That grade's licence has ended." };
  if (on) await db.teacherSection.upsert({ where: { teacherId_sectionId: { teacherId, sectionId } }, update: {}, create: { teacherId, sectionId } });
  else await db.teacherSection.deleteMany({ where: { teacherId, sectionId } });
  revalidatePath("/school/teachers");
  return { ok: true };
}

/** Turns one subject on or off for a teacher. Only subjects of licensed grades. */
async function toggleTeacherSubject__run(teacherId: string, subjectId: string, on: boolean): Promise<Result> {
  const { org } = await requireSchool();
  const [teacher, subject, grades] = await Promise.all([ownedTeacher(org.id, teacherId), db.subject.findUnique({ where: { id: subjectId } }), orgGrades(org.id)]);
  if (!teacher || !subject) return { ok: false, error: "Not found." };
  if (!grades.some((g) => g.id === subject.gradeId && g.active)) return { ok: false, error: "That grade's licence has ended." };
  if (on) await db.teacherSubject.upsert({ where: { teacherId_subjectId: { teacherId, subjectId } }, update: {}, create: { teacherId, subjectId } });
  else await db.teacherSubject.deleteMany({ where: { teacherId, subjectId } });
  revalidatePath("/school/teachers");
  return { ok: true };
}

/** Removes a teacher who has never created an exam. Teachers with exams are kept for their reports. */
async function removeTeacher__run(teacherId: string): Promise<Result> {
  const { user, org } = await requireSchool();
  const teacher = await ownedTeacher(org.id, teacherId);
  if (!teacher) return { ok: false, error: "Not found." };
  const exams = await db.exam.count({ where: { createdById: teacherId } });
  if (exams) return { ok: false, error: "This teacher has exams, so the account is kept for those reports. Remove their sections and subjects instead." };
  await db.$transaction([
    db.session.deleteMany({ where: { userId: teacherId } }),
    db.auditLog.updateMany({ where: { actorId: teacherId }, data: { actorId: null } }),
    db.user.delete({ where: { id: teacherId } }),
  ]);
  await audit(user.id, "TEACHER_REMOVE", "User", teacherId, { email: teacher.email });
  revalidatePath("/school/teachers");
  return { ok: true };
}

const TeacherEdit = TeacherSchema.pick({ name: true, email: true });

/** Edits a teacher's name and email. Their exams and reports keep pointing to them. */
async function updateTeacher__run(teacherId: string, input: z.input<typeof TeacherEdit>): Promise<Result> {
  const { user, org } = await requireSchool();
  const p = TeacherEdit.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const t = await ownedTeacher(org.id, teacherId);
  if (!t) return { ok: false, error: "Teacher not found." };
  if (await db.user.findFirst({ where: { email: p.data.email, NOT: { id: t.id } } })) return { ok: false, error: "That email already has an account." };
  await db.user.update({ where: { id: t.id }, data: p.data });
  await audit(user.id, "TEACHER_EDIT", "User", t.id, {
    ...(t.name !== p.data.name && { name: [t.name, p.data.name] }),
    ...(t.email !== p.data.email && { email: [t.email, p.data.email] }),
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function addTeacher(...args: Parameters<typeof addTeacher__run>) {
  return logged("addTeacher", args, () => addTeacher__run(...args));
}
export async function toggleTeacherSection(...args: Parameters<typeof toggleTeacherSection__run>) {
  return logged("toggleTeacherSection", args, () => toggleTeacherSection__run(...args));
}
export async function toggleTeacherSubject(...args: Parameters<typeof toggleTeacherSubject__run>) {
  return logged("toggleTeacherSubject", args, () => toggleTeacherSubject__run(...args));
}
export async function removeTeacher(...args: Parameters<typeof removeTeacher__run>) {
  return logged("removeTeacher", args, () => removeTeacher__run(...args));
}
export async function updateTeacher(...args: Parameters<typeof updateTeacher__run>) {
  return logged("updateTeacher", args, () => updateTeacher__run(...args));
}
