"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, logged } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { deleteAllSessions, sha256 } from "@/lib/auth/session";
import { appUrl, emailEnabled, sendEmail } from "@/lib/email";

export type ForgotState = { sent?: boolean; error?: string };

const LINK_MINUTES = 60;

/** Emails a one-time reset link. The answer is the same whether or not the email has an account. */
async function requestReset__run(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter a valid email." };
  if (!emailEnabled()) return { error: "Email isn't set up yet. Ask your school admin or teacher to reset your password." };

  const user = await db.user.findUnique({ where: { email: email.data } });
  if (user?.isActive) {
    // At most 3 links an hour for one account.
    const recent = await db.passwordResetToken.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
    if (recent < 3) {
      const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
      await db.passwordResetToken.create({
        data: { id: await sha256(token), userId: user.id, expiresAt: new Date(Date.now() + LINK_MINUTES * 60_000) },
      });
      const url = `${await appUrl()}/reset-password?token=${token}`;
      after(() =>
        sendEmail({
          to: user.email,
          subject: "Reset your Ankada password",
          lines: [
            `Hello ${user.name},`,
            `Someone asked to reset the password of your Ankada account. The link works once, for ${LINK_MINUTES} minutes.`,
            "If it wasn't you, ignore this email and your password stays the same.",
          ],
          action: { label: "Choose a new password", url },
        }),
      );
    }
  }
  return { sent: true };
}

export type ResetState = { error?: string };

async function resetWithToken__run(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8 || password.length > 200) return { error: "The new password needs at least 8 characters." };
  if (password !== String(formData.get("confirm") ?? "")) return { error: "The two passwords don't match." };
  const row = token ? await db.passwordResetToken.findUnique({ where: { id: await sha256(token) } }) : null;
  if (!row || row.usedAt || row.expiresAt < new Date()) return { error: "This link has expired or was already used. Ask for a new one." };

  await db.$transaction([
    db.user.update({ where: { id: row.userId }, data: { passwordHash: await hashPassword(password), passwordChangedAt: new Date(), mustChangePassword: false } }),
    db.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    db.passwordResetToken.deleteMany({ where: { userId: row.userId, usedAt: null } }),
  ]);
  await deleteAllSessions(row.userId);
  await audit(row.userId, "PASSWORD_RESET_LINK", "User", row.userId);
  redirect("/login?reset=1");
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function requestReset(...args: Parameters<typeof requestReset__run>) {
  return logged("requestReset", args, () => requestReset__run(...args));
}
export async function resetWithToken(...args: Parameters<typeof resetWithToken__run>) {
  return logged("resetWithToken", args, () => resetWithToken__run(...args));
}
