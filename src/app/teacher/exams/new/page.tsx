import { requireRole } from "@/lib/auth/guards";
import { teachingScope } from "@/lib/exams";
import { Stepper } from "../stepper";
import { DetailsForm } from "../details-form";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const user = await requireRole("TEACHER");
  const scope = await teachingScope(user);
  const t = await getT();
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t("Create exam")}</h1>
      <Stepper current="details" open={["details"]} />
      <div>
        <h2 className="text-xl font-bold">{t("Upload and assign the paper")}</h2>
        <p className="text-sm text-mut">{t("Add the exam details, choose who sits it, and upload the full question paper as a PDF or a photo.")}</p>
      </div>
      <DetailsForm scope={scope} />
    </div>
  );
}
