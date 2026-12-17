import { requireOrgOwner } from "@/lib/org";
import { ClassesView } from "@/app/account/classes-view";

export default async function Page({ searchParams }: PageProps<"/teacher/classes">) {
  const { org } = await requireOrgOwner(); // independent teachers only
  const { grade, section } = await searchParams;
  return <ClassesView organisationId={org.id} isSchool={false} gradeParam={grade as string | undefined} sectionParam={section as string | undefined} />;
}
