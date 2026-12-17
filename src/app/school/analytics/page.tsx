import { requireRole } from "@/lib/auth/guards";
import { OrgAnalytics } from "@/components/analytics/org-analytics";

export default async function Page({ searchParams }: PageProps<"/school/analytics">) {
  const user = await requireRole("SCHOOL");
  return <OrgAnalytics organisationId={user.organisationId!} isSchool base="/school/analytics" sp={await searchParams} />;
}
