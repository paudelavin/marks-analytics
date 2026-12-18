"use server";

import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { audit, logged } from "@/lib/audit";
import { generateTempPassword, hashPassword } from "@/lib/auth/password";
import { deleteAllSessions } from "@/lib/auth/session";
import { notifyUsers } from "@/lib/notify";

/** Superadmin sets a new password for any school, teacher or student account. Shown once; the account owner is told. */
async function superadminResetPassword__run(userId: string): Promise<{ ok: true; password: string } | { ok: false; error: string }> {
  const admin = await requireRole("SUPERADMIN");
  const target = await db.user.findUnique({ where: { id: userId }, include: { organisation: true } });
  if (!target || target.role === "SUPERADMIN") return { ok: false, error: "Account not found." };
  const password = generateTempPassword();
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password), passwordChangedAt: new Date(), mustChangePassword: true } });
  await deleteAllSessions(userId);
  await audit(admin.id, "PASSWORD_RESET", "User", userId, { by: "superadmin" });
  if (target.organisation) {
    await notifyUsers([target.organisation.ownerId], `The superadmin reset the password of ${target.name}.`);
  }
  return { ok: true, password };
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function superadminResetPassword(...args: Parameters<typeof superadminResetPassword__run>) {
  return logged("superadminResetPassword", args, () => superadminResetPassword__run(...args));
}
