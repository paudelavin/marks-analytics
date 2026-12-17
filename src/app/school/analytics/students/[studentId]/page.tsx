import { requireRole } from "@/lib/auth/guards";
import { StudentResults } from "@/components/analytics/student-results";

export default async function Page({ params }: PageProps<"/school/analytics/students/[studentId]">) {
  const user = await requireRole("SCHOOL");
  const { studentId } = await params;
  return <StudentResults organisationId={user.organisationId!} studentId={studentId} back="/school/analytics" examHref={(id) => `/school/exams/${id}?tab=student&s=${studentId}`} />;
}
