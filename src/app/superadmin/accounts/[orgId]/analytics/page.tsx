import { OrgAnalytics } from "@/components/analytics/org-analytics";
import { AccountTabs } from "../../../account-header";

/** The superadmin sees an account's analytics exactly as the school (or independent teacher) does. */
export default async function Page({ params, searchParams }: PageProps<"/superadmin/accounts/[orgId]/analytics">) {
  const { orgId } = await params;
  const { org, isSchool, header } = await AccountTabs({ orgId, active: "analytics" });
  return (
    <div className="space-y-5">
      {header}
      <OrgAnalytics organisationId={org.id} isSchool={isSchool} base={`/superadmin/accounts/${org.id}/analytics`} sp={await searchParams} />
    </div>
  );
}
