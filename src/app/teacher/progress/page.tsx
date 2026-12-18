import { requireRole } from "@/lib/auth/guards";
import { ProgressPage } from "@/components/progress/progress-page";

export default async function Page({ searchParams }: PageProps<"/teacher/progress">) {
  const user = await requireRole("TEACHER");
  return <ProgressPage organisationId={user.organisationId!} teacherId={user.id} isSchool={false} base="/teacher/progress" sp={await searchParams} />;
}
