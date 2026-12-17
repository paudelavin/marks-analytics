import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { LicenceOverview } from "@/app/account/licence-overview";

export default async function Page({ searchParams }: PageProps<"/school">) {
  const user = await requireRole("SCHOOL");
  const org = await db.organisation.findUniqueOrThrow({ where: { id: user.organisationId! } });
  const { welcome } = await searchParams;
  return <LicenceOverview organisationId={org.id} orgName={org.name} welcome={welcome === "1"} />;
}
