import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export default async function Layout({ children }: LayoutProps<"/teacher">) {
  const user = await requireRole("TEACHER");
  const org = user.organisationId ? await db.organisation.findUnique({ where: { id: user.organisationId } }) : null;
  const independent = org?.type === "INDEPENDENT" && org.ownerId === user.id;
  const nav = independent
    ? [{ href: "/teacher", label: "Overview", exact: true }, { href: "/teacher/classes", label: "Classes & students" }]
    : [{ href: "/teacher", label: "Overview", exact: true }];
  return <AppShell user={user} nav={nav}>{children}</AppShell>;
}
