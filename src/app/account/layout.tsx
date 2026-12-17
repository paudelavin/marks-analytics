import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth/guards";
import { navFor } from "@/lib/nav";

export default async function Layout({ children }: LayoutProps<"/account">) {
  const user = await requireUser();
  // While a new password is still required, the menu is hidden so this page is the only way on.
  return <AppShell user={user} nav={user.mustChangePassword ? [] : await navFor(user)}>{children}</AppShell>;
}
