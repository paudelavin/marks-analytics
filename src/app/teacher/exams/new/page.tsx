import { requireRole } from "@/lib/auth/guards";
import { teachingScope } from "@/lib/exams";
import { Stepper } from "../stepper";
import { DetailsForm } from "../details-form";

export default async function Page() {
  const user = await requireRole("TEACHER");
  const scope = await teachingScope(user);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Create exam</h1>
      <Stepper current="details" open={["details"]} />
      <div>
        <h2 className="text-xl font-bold">Upload and assign the paper <span className="text-base font-normal text-mut">प्रश्नपत्र अपलोड</span></h2>
        <p className="text-sm text-mut">Add the exam details, choose who sits it, and upload the full question paper as a PDF or a photo.</p>
      </div>
      <DetailsForm scope={scope} />
    </div>
  );
}
