import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";

export const SESSION_COOKIE = "mba_session";
const SESSION_DAYS = 30;

export async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Buffer.from(digest).toString("hex");
}

/** Starts a session: random token in an httpOnly cookie, only its hash in the database. */
export async function createSession(userId: string) {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { id: await sha256(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: await sha256(token) } });
  store.delete(SESSION_COOKIE);
}

/** Ends every session of a user, e.g. after a password reset. */
export async function deleteAllSessions(userId: string) {
  await db.session.deleteMany({ where: { userId } });
}

/** Ends every session of a user except the one making this request (after they change their own password). */
export async function deleteOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const keep = token ? await sha256(token) : "";
  await db.session.deleteMany({ where: { userId, NOT: { id: keep } } });
}

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: "SUPERADMIN" | "SCHOOL" | "TEACHER" | "STUDENT";
  organisationId: string | null;
  /** The school this user belongs to (null for the superadmin and for independent teachers and their students). */
  schoolName: string | null;
  mustChangePassword: boolean;
};

/** The logged-in user for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: await sha256(token) },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          organisationId: true,
          isActive: true,
          mustChangePassword: true,
          organisation: { select: { name: true, type: true } },
        },
      },
    },
  });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  const { id, name, email, role, organisationId, mustChangePassword, organisation } = session.user;
  const schoolName = organisation?.type === "SCHOOL" ? organisation.name : null;
  return { id, name, email, role, organisationId, schoolName, mustChangePassword };
});
