import { requireRole } from "@/lib/auth/guards";
import { ProgressPage } from "@/components/progress/progress-page";

export default async function Page({ searchParams }: PageProps<"/school/progress">) {
  const user = await requireRole("SCHOOL");
  return <ProgressPage organisationId={user.organisationId!} isSchool base="/school/progress" sp={await searchParams} />;
}
