import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export default async function Layout({ children }: LayoutProps<"/teacher">) {
  const user = await requireRole("TEACHER");
  const org = user.organisationId ? await db.organisation.findUnique({ where: { id: user.organisationId } }) : null;
  const independent = org?.type === "INDEPENDENT" && org.ownerId === user.id;
  // Exams and reports are what the product is for, so they sit right after Overview.
  const nav = [
    { href: "/teacher", label: "Overview", exact: true },
    { href: "/teacher/exams", label: "★ Create exam" },
    { href: "/teacher/reports", label: "Reports" },
    ...(independent ? [{ href: "/teacher/classes", label: "Classes & students" }] : []),
  ];
  return <AppShell user={user} nav={nav}>{children}</AppShell>;
}
