"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, logged } from "@/lib/audit";
import { requireUser } from "@/lib/auth/guards";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { deleteOtherSessions } from "@/lib/auth/session";
import { requireOrgOwner } from "@/lib/org";

export type FormState = { ok?: boolean; error?: string };

const NewPassword = z.string().min(8, "The new password needs at least 8 characters.").max(200);

async function changeOwnPassword__run(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = NewPassword.safeParse(String(formData.get("password") ?? ""));
  if (!next.success) return { error: next.error.issues[0].message };
  if (next.data !== String(formData.get("confirm") ?? "")) return { error: "The two new passwords don't match." };
  const row = await db.user.findUnique({ where: { id: user.id } });
  if (!row || !(await verifyPassword(current, row.passwordHash))) return { error: "Your current password isn't right." };
  if (await verifyPassword(next.data, row.passwordHash)) return { error: "Pick a password different from the current one." };
  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(next.data), passwordChangedAt: new Date(), mustChangePassword: false },
  });
  await deleteOtherSessions(user.id);
  await audit(user.id, "PASSWORD_CHANGE", "User", user.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

const OrgDetails = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(160),
  place: z.string().trim().max(160),
  phone: z.string().trim().max(30),
  contactPerson: z.string().trim().max(120),
});

/** The school admin or independent teacher edits their organisation's details. */
async function updateOrgDetails__run(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, org } = await requireOrgOwner();
  const parsed = OrgDetails.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  await db.$transaction([
    db.organisation.update({
      where: { id: org.id },
      data: { name: d.name, place: d.place || null, phone: d.phone || null, contactPerson: org.type === "SCHOOL" ? d.contactPerson || null : null },
    }),
    // The owner's display name follows the organisation name (school name, or the teacher's own name).
    db.user.update({ where: { id: user.id }, data: { name: d.name } }),
  ]);
  await audit(user.id, "ORG_UPDATE", "Organisation", org.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function changeOwnPassword(...args: Parameters<typeof changeOwnPassword__run>) {
  return logged("changeOwnPassword", args, () => changeOwnPassword__run(...args));
}
export async function updateOrgDetails(...args: Parameters<typeof updateOrgDetails__run>) {
  return logged("updateOrgDetails", args, () => updateOrgDetails__run(...args));
}
