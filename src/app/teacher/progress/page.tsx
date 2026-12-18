import { requireRole } from "@/lib/auth/guards";
import { ComparePage } from "@/components/progress/compare-page";

export default async function Page({ searchParams }: PageProps<"/teacher/progress">) {
  const user = await requireRole("TEACHER");
  return <ComparePage organisationId={user.organisationId!} teacherId={user.id} isSchool={false} base="/teacher/progress" sp={await searchParams} />;
}
