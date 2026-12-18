import { ComparePage } from "@/components/progress/compare-page";
import { AccountTabs } from "../../../account-header";

/** The superadmin sees an account's progress reports exactly as the school (or independent teacher) does. */
export default async function Page({ params, searchParams }: PageProps<"/superadmin/accounts/[orgId]/progress">) {
  const { orgId } = await params;
  const { org, isSchool, header } = await AccountTabs({ orgId, active: "progress" });
  return (
    <div className="space-y-5">
      {header}
      <ComparePage organisationId={org.id} isSchool={isSchool} base={`/superadmin/accounts/${org.id}/progress`} sp={await searchParams}
        intro="Built from every exam in this account. Pick what to compare; the lists only offer choices that can be compared." />
    </div>
  );
}
