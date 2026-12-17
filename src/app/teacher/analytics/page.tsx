import { forbidden } from "next/navigation";
import { requireOrgOwner } from "@/lib/org";
import { OrgAnalytics } from "@/components/analytics/org-analytics";

// Independent teachers only: they own their organisation. School teachers use Reports.
export default async function Page({ searchParams }: PageProps<"/teacher/analytics">) {
  const { org } = await requireOrgOwner();
  if (org.type !== "INDEPENDENT") forbidden();
  return <OrgAnalytics organisationId={org.id} isSchool={false} base="/teacher/analytics" sp={await searchParams} />;
}
