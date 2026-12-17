import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/guards";

const NAV = [
  { href: "/school", label: "Overview", exact: true },
  { href: "/school/exams", label: "★ Exams & reports" },
  { href: "/school/classes", label: "Classes & students" },
  { href: "/school/teachers", label: "Teachers" },
];

export default async function Layout({ children }: LayoutProps<"/school">) {
  const user = await requireRole("SCHOOL");
  return <AppShell user={user} nav={NAV}>{children}</AppShell>;
}
