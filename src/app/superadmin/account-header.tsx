import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";

/** The account name and the tab strip shared by an account's Analytics and Progress pages. */
export async function AccountTabs({ orgId, active }: { orgId: string; active: "analytics" | "progress" }) {
  const org = await db.organisation.findUnique({ where: { id: orgId }, include: { owner: { select: { email: true } } } });
  if (!org) notFound();
  const isSchool = org.type === "SCHOOL";
  const base = `/superadmin/accounts/${org.id}`;
  const tabs: [string, string, boolean][] = [
    [`${base}?tab=students`, "Students", false],
    ...(isSchool ? [[`${base}?tab=teachers`, "Teachers", false] as [string, string, boolean]] : []),
    [`${base}?tab=exams`, "Exams & reports", false],
    [`${base}/analytics`, "Analytics", active === "analytics"],
    [`${base}/progress`, "Progress", active === "progress"],
    [`/superadmin/activity?org=${org.id}`, "Activity", false],
  ];
  return {
    org, isSchool,
    header: (
      <div className="space-y-3">
        <Link href={isSchool ? "/superadmin/schools" : "/superadmin/teachers"} className="text-sm font-semibold text-pri hover:underline">‹ {isSchool ? "Schools" : "Independent teachers"}</Link>
        <div>
          <p className="text-lg font-bold">{org.name}</p>
          <p className="text-sm text-mut">{isSchool ? "School" : "Independent teacher"} · {org.owner.email}</p>
        </div>
        <nav className="flex w-fit flex-wrap gap-1 rounded-lg bg-card p-1 text-sm font-semibold">
          {tabs.map(([href, label, on]) => (
            <Link key={label} href={href} aria-current={on ? "page" : undefined} className={`rounded-md px-3 py-1.5 ${on ? "bg-bg shadow-sm" : "text-mut"}`}>{label}</Link>
          ))}
        </nav>
      </div>
    ),
  };
}
