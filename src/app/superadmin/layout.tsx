import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/guards";
import { navFor, requirePasswordChosen } from "@/lib/nav";

export default async function Layout({ children }: LayoutProps<"/superadmin">) {
  const user = await requireRole("SUPERADMIN");
  requirePasswordChosen(user);
  return <AppShell user={user} nav={await navFor(user)}>{children}</AppShell>;
}
