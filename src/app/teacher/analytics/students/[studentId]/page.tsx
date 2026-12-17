import { forbidden } from "next/navigation";
import { requireOrgOwner } from "@/lib/org";
import { StudentResults } from "@/components/analytics/student-results";

export default async function Page({ params }: PageProps<"/teacher/analytics/students/[studentId]">) {
  const { org } = await requireOrgOwner();
  if (org.type !== "INDEPENDENT") forbidden();
  const { studentId } = await params;
  return <StudentResults organisationId={org.id} studentId={studentId} back="/teacher/analytics" examHref={(id) => `/teacher/reports/${id}?tab=student&s=${studentId}`} />;
}
