"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, deleteSession } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
  next: z.string().optional(),
});

export type LoginState = { error?: string; email?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = LoginSchema.safeParse(Object.fromEntries(formData));
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: "Enter your email and password.", email };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  // Same message for unknown email and wrong password, so accounts can't be probed.
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "That email and password don't match.", email };
  }
  if (!user.isActive) return { error: "This account is switched off. Contact your admin.", email };

  await createSession(user.id);
  if (user.mustChangePassword) redirect("/account?first=1");
  const next = parsed.data.next;
  const home = homeFor(user.role);
  redirect(next && next.startsWith(home) ? next : home);
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
