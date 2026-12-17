import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/guards";

export default async function Layout({ children }: LayoutProps<"/student">) {
  const user = await requireRole("STUDENT");
  return <AppShell user={user} nav={[{ href: "/student", label: "Overview" }]}>{children}</AppShell>;
}
