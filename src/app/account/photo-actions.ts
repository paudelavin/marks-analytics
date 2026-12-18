"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { audit, logged } from "@/lib/audit";
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from "@/lib/photos";

export type PhotoResult = { ok: boolean; error?: string };

async function readImage(formData: FormData): Promise<{ data: Uint8Array<ArrayBuffer>; mimeType: string } | string> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return "Choose an image first.";
  if (!PHOTO_TYPES.includes(file.type)) return "Use a JPG, PNG or WebP image.";
  if (file.size > PHOTO_MAX_BYTES) return "That image is too large. Try a smaller one.";
  return { data: new Uint8Array(await file.arrayBuffer()), mimeType: file.type };
}

/** The account (school or independent teacher) this user owns, if any. */
async function ownedOrg(userId: string) {
  return db.organisation.findUnique({ where: { ownerId: userId }, select: { id: true } });
}

async function uploadMyPhoto__run(formData: FormData): Promise<PhotoResult> {
  const user = await requireUser();
  const img = await readImage(formData);
  if (typeof img === "string") return { ok: false, error: img };
  await db.userPhoto.upsert({ where: { userId: user.id }, create: { userId: user.id, ...img }, update: img });
  await audit(user.id, "PHOTO_UPLOAD", "User", user.id, { bytes: img.data.length });
  revalidatePath("/", "layout");
  return { ok: true };
}

async function removeMyPhoto__run(): Promise<PhotoResult> {
  const user = await requireUser();
  await db.userPhoto.deleteMany({ where: { userId: user.id } });
  await audit(user.id, "PHOTO_REMOVE", "User", user.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

async function uploadOrgLogo__run(formData: FormData): Promise<PhotoResult> {
  const user = await requireUser();
  const org = await ownedOrg(user.id);
  if (!org) return { ok: false, error: "Only the account owner can change the logo." };
  const img = await readImage(formData);
  if (typeof img === "string") return { ok: false, error: img };
  await db.orgLogo.upsert({ where: { organisationId: org.id }, create: { organisationId: org.id, ...img }, update: img });
  await audit(user.id, "LOGO_UPLOAD", "Organisation", org.id, { bytes: img.data.length });
  revalidatePath("/", "layout");
  return { ok: true };
}

async function removeOrgLogo__run(): Promise<PhotoResult> {
  const user = await requireUser();
  const org = await ownedOrg(user.id);
  if (!org) return { ok: false, error: "Only the account owner can change the logo." };
  await db.orgLogo.deleteMany({ where: { organisationId: org.id } });
  await audit(user.id, "LOGO_REMOVE", "Organisation", org.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

async function saveReportName__run(_prev: PhotoResult | null, formData: FormData): Promise<PhotoResult> {
  const user = await requireUser();
  const org = await ownedOrg(user.id);
  if (!org) return { ok: false, error: "Only the account owner can change this." };
  const name = String(formData.get("reportName") ?? "").trim().slice(0, 120);
  await db.organisation.update({ where: { id: org.id }, data: { reportName: name || null } });
  await audit(user.id, "REPORT_NAME_SET", "Organisation", org.id, { reportName: name || null });
  revalidatePath("/", "layout");
  return { ok: true };
}

async function setEmailStudents__run(on: boolean): Promise<PhotoResult> {
  const user = await requireUser();
  const org = await ownedOrg(user.id);
  if (!org) return { ok: false, error: "Only the account owner can change this." };
  await db.organisation.update({ where: { id: org.id }, data: { emailStudents: !!on } });
  await audit(user.id, "EMAIL_STUDENTS_SET", "Organisation", org.id, { on: !!on });
  revalidatePath("/account");
  return { ok: true };
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function uploadMyPhoto(...args: Parameters<typeof uploadMyPhoto__run>) {
  return logged("uploadMyPhoto", args, () => uploadMyPhoto__run(...args));
}
export async function removeMyPhoto(...args: Parameters<typeof removeMyPhoto__run>) {
  return logged("removeMyPhoto", args, () => removeMyPhoto__run(...args));
}
export async function uploadOrgLogo(...args: Parameters<typeof uploadOrgLogo__run>) {
  return logged("uploadOrgLogo", args, () => uploadOrgLogo__run(...args));
}
export async function removeOrgLogo(...args: Parameters<typeof removeOrgLogo__run>) {
  return logged("removeOrgLogo", args, () => removeOrgLogo__run(...args));
}
export async function saveReportName(...args: Parameters<typeof saveReportName__run>) {
  return logged("saveReportName", args, () => saveReportName__run(...args));
}
export async function setEmailStudents(...args: Parameters<typeof setEmailStudents__run>) {
  return logged("setEmailStudents", args, () => setEmailStudents__run(...args));
}
