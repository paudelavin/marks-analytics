import { StudentResults } from "@/components/analytics/student-results";

export default async function Page({ params }: PageProps<"/superadmin/accounts/[orgId]/analytics/students/[studentId]">) {
  const { orgId, studentId } = await params;
  return <StudentResults organisationId={orgId} studentId={studentId} back={`/superadmin/accounts/${orgId}/analytics`}
    examHref={(id) => `/superadmin/exams/${id}?tab=student&s=${studentId}&from=account`} />;
}
