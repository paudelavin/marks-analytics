"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { audit, logged } from "@/lib/audit";
import { generateTempPassword, hashPassword } from "@/lib/auth/password";
import { deleteAllSessions } from "@/lib/auth/session";
import { LICENCE_ENDED_MESSAGE, nextStudentCodes, orgGrades, ownedSection, requireOrgOwner } from "@/lib/org";

type Result = { ok: true } | { ok: false; error: string };
const done = (): Result => { revalidatePath("/", "layout"); return { ok: true }; };

const SectionName = z.string().trim().min(1, "Enter a section name.").max(40, "Keep it under 40 characters.");

async function createSection__run(gradeId: string, name: string): Promise<Result> {
  const { user, org } = await requireOrgOwner();
  const parsed = SectionName.safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const grade = (await orgGrades(org.id)).find((g) => g.id === gradeId);
  if (!grade) return { ok: false, error: "This grade isn't licensed." };
  if (!grade.active) return { ok: false, error: LICENCE_ENDED_MESSAGE };
  try {
    const s = await db.section.create({ data: { organisationId: org.id, gradeId, name: parsed.data } });
    await audit(user.id, "SECTION_CREATE", "Section", s.id, { name: parsed.data });
  } catch {
    return { ok: false, error: `Section ${parsed.data} already exists in ${grade.name}.` };
  }
  return done();
}

async function renameSection__run(sectionId: string, name: string): Promise<Result> {
  const { org } = await requireOrgOwner();
  const parsed = SectionName.safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const owned = await ownedSection(org.id, sectionId);
  if (!owned) return { ok: false, error: "Section not found." };
  if (!owned.active) return { ok: false, error: LICENCE_ENDED_MESSAGE };
  try {
    await db.section.update({ where: { id: sectionId }, data: { name: parsed.data } });
  } catch {
    return { ok: false, error: `Section ${parsed.data} already exists in this grade.` };
  }
  return done();
}

async function deleteSection__run(sectionId: string): Promise<Result> {
  const { user, org } = await requireOrgOwner();
  const owned = await ownedSection(org.id, sectionId);
  if (!owned) return { ok: false, error: "Section not found." };
  if (!owned.active) return { ok: false, error: LICENCE_ENDED_MESSAGE };
  const [students, exams] = await Promise.all([
    db.student.count({ where: { sectionId } }),
    db.examSection.count({ where: { sectionId } }),
  ]);
  if (students || exams) return { ok: false, error: "Only an empty section can be deleted. Remove its students first; sections with exams are kept." };
  await db.section.delete({ where: { id: sectionId } });
  await audit(user.id, "SECTION_DELETE", "Section", sectionId);
  return done();
}

// ───────── Students ─────────

const StudentRow = z.object({
  name: z.string().trim().min(1, "Name is missing").max(120),
  rollNo: z.string().trim().min(1, "Roll no is missing").max(20),
  email: z.string().trim().toLowerCase().email("Email is not valid"),
  password: z.string().min(8, "Password needs 8+ characters").max(200),
});
export type StudentInput = z.input<typeof StudentRow>;
export type CheckedRow = StudentInput & { row: number; error?: string };

/** Checks rows against each other and the database: roll numbers unique in the section, emails unique everywhere. */
async function checkRows(sectionId: string, rows: StudentInput[]): Promise<CheckedRow[]> {
  const [existingRolls, existingEmails] = await Promise.all([
    db.student.findMany({ where: { sectionId }, select: { rollNo: true } }),
    db.user.findMany({ where: { email: { in: rows.map((r) => String(r.email ?? "").trim().toLowerCase()) } }, select: { email: true } }),
  ]);
  const rolls = new Set(existingRolls.map((r) => r.rollNo));
  const emails = new Set(existingEmails.map((e) => e.email));
  return rows.map((r, i) => {
    const p = StudentRow.safeParse(r);
    const out: CheckedRow = { ...r, row: i + 1 };
    if (!p.success) return { ...out, error: p.error.issues[0].message };
    if (rolls.has(p.data.rollNo)) return { ...out, error: "Roll no already used in this section" };
    if (emails.has(p.data.email)) return { ...out, error: "Email already has an account" };
    rolls.add(p.data.rollNo);
    emails.add(p.data.email);
    return { ...out, ...p.data };
  });
}

async function createStudents(orgId: string, sectionId: string, rows: z.output<typeof StudentRow>[]) {
  const codes = await nextStudentCodes(orgId, rows.length);
  const hashes = await Promise.all(rows.map((r) => hashPassword(r.password)));
  await db.$transaction(
    rows.map((r, i) =>
      db.user.create({
        data: {
          email: r.email,
          name: r.name,
          role: "STUDENT",
          organisationId: orgId,
          passwordHash: hashes[i],
          student: { create: { sectionId, rollNo: r.rollNo, studentCode: codes[i] } },
        },
      }),
    ),
  );
}

async function addStudent__run(sectionId: string, input: StudentInput): Promise<Result> {
  const { user, org } = await requireOrgOwner();
  const owned = await ownedSection(org.id, sectionId);
  if (!owned) return { ok: false, error: "Section not found." };
  if (!owned.active) return { ok: false, error: LICENCE_ENDED_MESSAGE };
  const [row] = await checkRows(sectionId, [input]);
  if (row.error) return { ok: false, error: row.error + "." };
  await createStudents(org.id, sectionId, [StudentRow.parse(row)]);
  await audit(user.id, "STUDENT_ADD", "Section", sectionId, { email: row.email });
  return done();
}

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (typeof v === "object") {
    if ("text" in v && typeof v.text === "string") return v.text; // hyperlink (emails)
    if ("result" in v) return String(v.result ?? ""); // formula
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
  }
  return String(v);
}

/** Reads an uploaded .xlsx or .csv (Name, Roll no, Email, Password) and returns every row with its problems, without saving. */
async function previewStudentFile__run(sectionId: string, formData: FormData): Promise<{ ok: true; rows: CheckedRow[] } | { ok: false; error: string }> {
  const { org } = await requireOrgOwner();
  const owned = await ownedSection(org.id, sectionId);
  if (!owned) return { ok: false, error: "Section not found." };
  if (!owned.active) return { ok: false, error: LICENCE_ENDED_MESSAGE };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a file." };
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "The file is over 2 MB. Split it into smaller files." };

  let table: string[][] = [];
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".csv")) {
      table = (await file.text()).split(/\r?\n/).map((l) => l.split(/[,\t]/).map((c) => c.replace(/^"|"$/g, "")));
    } else if (name.endsWith(".xlsx")) {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      ws?.eachRow({ includeEmpty: false }, (row) => {
        table.push([1, 2, 3, 4].map((c) => cellText(row.getCell(c).value)));
      });
    } else {
      return { ok: false, error: "Use an .xlsx or .csv file. In Excel, an old .xls file can be saved as .xlsx with File › Save As." };
    }
  } catch {
    return { ok: false, error: "Couldn't read that file. Check that it's a normal Excel or CSV file." };
  }
  table = table.filter((r) => r.some((c) => String(c).trim()));
  if (table.length && /name/i.test(String(table[0][0]))) table.shift(); // header row
  if (table.length === 0) return { ok: false, error: "The file has no student rows." };
  if (table.length > 500) return { ok: false, error: "Up to 500 students per file, please." };

  const rows = await checkRows(
    sectionId,
    table.map((c) => ({ name: String(c[0] ?? "").trim(), rollNo: String(c[1] ?? "").trim(), email: String(c[2] ?? "").trim(), password: String(c[3] ?? "").trim() })),
  );
  return { ok: true, rows };
}

/** Saves the rows that passed the checks (they are checked again here). */
async function importStudents__run(sectionId: string, rows: StudentInput[]): Promise<{ ok: true; added: number } | { ok: false; error: string }> {
  const { user, org } = await requireOrgOwner();
  const owned = await ownedSection(org.id, sectionId);
  if (!owned) return { ok: false, error: "Section not found." };
  if (!owned.active) return { ok: false, error: LICENCE_ENDED_MESSAGE };
  const checked = await checkRows(sectionId, rows);
  const good = checked.filter((r) => !r.error).map((r) => StudentRow.parse(r));
  if (good.length === 0) return { ok: false, error: "No rows are ready to import." };
  await createStudents(org.id, sectionId, good);
  await audit(user.id, "STUDENT_IMPORT", "Section", sectionId, { count: good.length });
  revalidatePath("/", "layout");
  return { ok: true, added: good.length };
}

async function removeStudent__run(studentId: string): Promise<Result> {
  const { user, org } = await requireOrgOwner();
  const student = await db.student.findFirst({ where: { id: studentId, section: { organisationId: org.id } }, include: { _count: { select: { marks: true, examTargets: true } } } });
  if (!student) return { ok: false, error: "Student not found." };
  if (student._count.marks || student._count.examTargets) {
    return { ok: false, error: "This student already has exams, so they're kept for their reports. You can reset their password instead." };
  }
  await db.$transaction([
    db.student.delete({ where: { id: studentId } }),
    db.session.deleteMany({ where: { userId: student.userId } }),
    db.user.delete({ where: { id: student.userId } }),
  ]);
  await audit(user.id, "STUDENT_REMOVE", "Student", studentId);
  return done();
}

/**
 * Sets a new password for a student or teacher of this organisation and returns it once.
 * Nobody can read an existing password; they can only set a new one.
 */
async function resetMemberPassword__run(userId: string): Promise<{ ok: true; password: string } | { ok: false; error: string }> {
  const { user, org } = await requireOrgOwner();
  const member = await db.user.findFirst({ where: { id: userId, organisationId: org.id, role: { in: ["STUDENT", "TEACHER"] }, NOT: { id: org.ownerId } } });
  if (!member) return { ok: false, error: "Account not found." };
  const password = generateTempPassword();
  await db.user.update({ where: { id: member.id }, data: { passwordHash: await hashPassword(password), passwordChangedAt: new Date(), mustChangePassword: true } });
  await deleteAllSessions(member.id);
  await audit(user.id, "PASSWORD_RESET", "User", member.id, { by: org.type === "SCHOOL" ? "school" : "independent teacher" });
  return { ok: true, password };
}

const StudentEdit = z.object({
  name: StudentRow.shape.name,
  rollNo: StudentRow.shape.rollNo,
  email: StudentRow.shape.email,
  sectionId: z.string().min(1),
});
export type StudentEditInput = z.input<typeof StudentEdit>;

/**
 * Edits a student's name, roll no and email, and can move them to another section of the same grade.
 * Past exams and reports stay with the student.
 */
async function updateStudent__run(studentId: string, input: StudentEditInput): Promise<Result> {
  const { user, org } = await requireOrgOwner();
  const parsed = StudentEdit.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message + "." };
  const d = parsed.data;
  const student = await db.student.findFirst({ where: { id: studentId, section: { organisationId: org.id } }, include: { user: true, section: true } });
  if (!student) return { ok: false, error: "Student not found." };

  const moving = d.sectionId !== student.sectionId;
  if (moving) {
    const target = await ownedSection(org.id, d.sectionId);
    if (!target || target.section.gradeId !== student.section.gradeId) return { ok: false, error: "Pick a section of the same grade." };
    if (!target.active) return { ok: false, error: LICENCE_ENDED_MESSAGE };
  }
  const [rollTaken, emailTaken] = await Promise.all([
    db.student.findFirst({ where: { sectionId: d.sectionId, rollNo: d.rollNo, NOT: { id: studentId } } }),
    db.user.findFirst({ where: { email: d.email, NOT: { id: student.userId } } }),
  ]);
  if (rollTaken) return { ok: false, error: `Roll no ${d.rollNo} is already used in that section.` };
  if (emailTaken) return { ok: false, error: "That email already has an account." };

  await db.$transaction([
    db.user.update({ where: { id: student.userId }, data: { name: d.name, email: d.email } }),
    db.student.update({ where: { id: studentId }, data: { rollNo: d.rollNo, sectionId: d.sectionId } }),
  ]);
  await audit(user.id, "STUDENT_EDIT", "Student", studentId, {
    ...(student.user.name !== d.name && { name: [student.user.name, d.name] }),
    ...(student.user.email !== d.email && { email: [student.user.email, d.email] }),
    ...(student.rollNo !== d.rollNo && { rollNo: [student.rollNo, d.rollNo] }),
    ...(moving && { section: [student.sectionId, d.sectionId] }),
  });
  return done();
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function createSection(...args: Parameters<typeof createSection__run>) {
  return logged("createSection", args, () => createSection__run(...args));
}
export async function renameSection(...args: Parameters<typeof renameSection__run>) {
  return logged("renameSection", args, () => renameSection__run(...args));
}
export async function deleteSection(...args: Parameters<typeof deleteSection__run>) {
  return logged("deleteSection", args, () => deleteSection__run(...args));
}
export async function addStudent(...args: Parameters<typeof addStudent__run>) {
  return logged("addStudent", args, () => addStudent__run(...args));
}
export async function previewStudentFile(...args: Parameters<typeof previewStudentFile__run>) {
  return logged("previewStudentFile", args, () => previewStudentFile__run(...args));
}
export async function importStudents(...args: Parameters<typeof importStudents__run>) {
  return logged("importStudents", args, () => importStudents__run(...args));
}
export async function removeStudent(...args: Parameters<typeof removeStudent__run>) {
  return logged("removeStudent", args, () => removeStudent__run(...args));
}
export async function resetMemberPassword(...args: Parameters<typeof resetMemberPassword__run>) {
  return logged("resetMemberPassword", args, () => resetMemberPassword__run(...args));
}
export async function updateStudent(...args: Parameters<typeof updateStudent__run>) {
  return logged("updateStudent", args, () => updateStudent__run(...args));
}
