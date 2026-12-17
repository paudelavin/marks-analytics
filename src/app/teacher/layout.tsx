import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/guards";

export default async function Layout({ children }: LayoutProps<"/teacher">) {
  const user = await requireRole("TEACHER");
  return <AppShell user={user} nav={[{ href: "/teacher", label: "Overview" }]}>{children}</AppShell>;
}
