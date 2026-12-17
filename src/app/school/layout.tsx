import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/guards";

export default async function Layout({ children }: LayoutProps<"/school">) {
  const user = await requireRole("SCHOOL");
  return <AppShell user={user} nav={[{ href: "/school", label: "Overview" }]}>{children}</AppShell>;
}
