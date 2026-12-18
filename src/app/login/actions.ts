"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, deleteSession, getCurrentUser } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { audit, logged } from "@/lib/audit";

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
  next: z.string().optional(),
});

export type LoginState = { error?: string; email?: string };

async function login__run(_prev: LoginState, formData: FormData): Promise<LoginState> {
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
  await audit(user.id, "LOGIN", "User", user.id, { email: user.email }, { organisationId: user.organisationId });
  if (user.mustChangePassword) redirect("/account?first=1");
  const next = parsed.data.next;
  const home = homeFor(user.role);
  redirect(next && next.startsWith(home) ? next : home);
}

async function logout__run() {
  const me = await getCurrentUser();
  if (me) await audit(me.id, "LOGOUT", "User", me.id);
  await deleteSession();
  redirect("/login");
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function login(...args: Parameters<typeof login__run>) {
  return logged("login", args, () => login__run(...args));
}
export async function logout(...args: Parameters<typeof logout__run>) {
  return logged("logout", args, () => logout__run(...args));
}
