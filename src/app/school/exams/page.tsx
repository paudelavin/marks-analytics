import { requireRole } from "@/lib/auth/guards";
import { ExamsTable } from "@/components/exams-table";

export default async function Page({ searchParams }: PageProps<"/school/exams">) {
  const user = await requireRole("SCHOOL");
  const sp = await searchParams;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Exams &amp; reports <span className="text-base font-normal text-mut">परीक्षा र प्रतिवेदन</span></h1>
        <p className="text-sm text-mut">Every exam and report from your teachers, published or not. Only teachers change marks or publish reports.</p>
      </div>
      <ExamsTable scope={{ organisationId: user.organisationId! }} sp={sp} hrefFor={(id) => `/school/exams/${id}`} />
    </div>
  );
}
