import "server-only";
import { forbidden, redirect } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "./session";

export type Role = CurrentUser["role"];

/** Home page for each role after login. */
export function homeFor(role: Role) {
  switch (role) {
    case "SUPERADMIN":
      return "/superadmin";
    case "SCHOOL":
      return "/school";
    case "TEACHER":
      return "/teacher";
    case "STUDENT":
      return "/student";
  }
}

/** Use in pages and layouts: sends visitors without a session to the login page. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Use in pages, layouts and server actions: the user must hold one of these roles. */
export async function requireRole(...roles: Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) forbidden();
  return user;
}
