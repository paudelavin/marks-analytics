import { requireRole } from "@/lib/auth/guards";
import { ExamsTable } from "@/components/exams-table";
import { getT } from "@/lib/i18n/server";

export default async function Page({ searchParams }: PageProps<"/school/exams">) {
  const user = await requireRole("SCHOOL");
  const sp = await searchParams;
  const t = await getT();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("Exams & reports")}</h1>
        <p className="text-sm text-mut">{t("Every exam and report from your teachers, published or not. Only teachers change marks or publish reports.")}</p>
      </div>
      <ExamsTable scope={{ organisationId: user.organisationId! }} sp={sp} hrefFor={(id) => `/school/exams/${id}`} />
    </div>
  );
}
