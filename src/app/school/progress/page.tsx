import { requireRole } from "@/lib/auth/guards";
import { ComparePage } from "@/components/progress/compare-page";

export default async function Page({ searchParams }: PageProps<"/school/progress">) {
  const user = await requireRole("SCHOOL");
  return <ComparePage organisationId={user.organisationId!} isSchool base="/school/progress" sp={await searchParams} />;
}
