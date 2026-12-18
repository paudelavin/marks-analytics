import "server-only";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/session";
import type { NavItem } from "@/components/nav-links";

/** The top navigation for each role. */
export async function navFor(user: CurrentUser): Promise<NavItem[]> {
  switch (user.role) {
    case "SUPERADMIN":
      return [
        { href: "/superadmin", label: "Dashboard", exact: true },
        { href: "/superadmin/licences", label: "Licence requests" },
        { href: "/superadmin/schools", label: "Schools" },
        { href: "/superadmin/teachers", label: "Independent teachers" },
        { href: "/superadmin/exams", label: "Exams & reports" },
        { href: "/superadmin/progress", label: "Progress & analytics" },
        { href: "/superadmin/master-data", label: "Master data" },
        { href: "/superadmin/messages", label: "Messages" },
        { href: "/superadmin/activity", label: "Activity log" },
      ];
    case "SCHOOL":
      return [
        { href: "/school", label: "Overview", exact: true },
        { href: "/school/exams", label: "★ Exams & reports" },
        { href: "/school/progress", label: "Progress" },
        { href: "/school/analytics", label: "Analytics" },
        { href: "/school/classes", label: "Classes & students" },
        { href: "/school/teachers", label: "Teachers" },
      ];
    case "TEACHER": {
      const org = user.organisationId ? await db.organisation.findUnique({ where: { id: user.organisationId } }) : null;
      const independent = org?.type === "INDEPENDENT" && org.ownerId === user.id;
      // Exams and reports are what the product is for, so they sit right after Overview.
      return [
        { href: "/teacher", label: "Overview", exact: true },
        { href: "/teacher/exams", label: "★ Create exam" },
        { href: "/teacher/reports", label: "Reports" },
        { href: "/teacher/progress", label: "Progress" },
        ...(independent
          ? [
              { href: "/teacher/analytics", label: "Analytics" },
              { href: "/teacher/classes", label: "Classes & students" },
            ]
          : []),
      ];
    }
    case "STUDENT":
      return [
        { href: "/student", label: "Overview", exact: true },
        { href: "/student/progress", label: "My progress" },
      ];
  }
}

/** After a reset, the user must pick their own password before using the app. */
export function requirePasswordChosen(user: CurrentUser) {
  if (user.mustChangePassword) redirect("/account?first=1");
}
