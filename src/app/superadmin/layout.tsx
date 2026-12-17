import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/guards";

const NAV = [
  { href: "/superadmin/licences", label: "Licence requests" },
  { href: "/superadmin/schools", label: "Schools" },
  { href: "/superadmin/teachers", label: "Independent teachers" },
  { href: "/superadmin/exams", label: "Exams" },
  { href: "/superadmin/master-data", label: "Master data" },
];

export default async function Layout({ children }: LayoutProps<"/superadmin">) {
  const user = await requireRole("SUPERADMIN");
  return <AppShell user={user} nav={NAV}>{children}</AppShell>;
}
