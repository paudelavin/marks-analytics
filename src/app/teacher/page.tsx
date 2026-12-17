import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { LicenceOverview } from "@/app/account/licence-overview";
import { ComingSoon } from "@/components/coming-soon";

export default async function Page({ searchParams }: PageProps<"/teacher">) {
  const user = await requireRole("TEACHER");
  const org = user.organisationId ? await db.organisation.findUnique({ where: { id: user.organisationId } }) : null;
  const { welcome } = await searchParams;
  // An independent teacher owns their organisation and manages its licences.
  if (org && org.type === "INDEPENDENT" && org.ownerId === user.id) {
    return <LicenceOverview organisationId={org.id} orgName={user.name} welcome={welcome === "1"} />;
  }
  return <ComingSoon title="Teacher dashboard" phase={3} />;
}
