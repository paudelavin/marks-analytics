import { requireOrgOwner } from "@/lib/org";
import { ClassesView } from "@/app/account/classes-view";

export default async function Page({ searchParams }: PageProps<"/school/classes">) {
  const { org } = await requireOrgOwner();
  const { grade, section } = await searchParams;
  return <ClassesView organisationId={org.id} isSchool gradeParam={grade as string | undefined} sectionParam={section as string | undefined} />;
}
