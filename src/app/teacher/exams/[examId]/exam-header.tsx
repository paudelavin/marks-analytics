import Link from "next/link";
import { LICENCE_ENDED_MESSAGE } from "@/lib/org";
import { stepsOpen, type OwnExam } from "@/lib/exams";
import type { ExamStep } from "@/lib/exam-format";
import { Stepper } from "../stepper";
import { getT } from "@/lib/i18n/server";

export async function ExamHeader({ exam, active, step }: { exam: OwnExam; active: boolean; step: ExamStep }) {
  const t = await getT();
  return (
    <div className="space-y-4">
      <div>
        <Link href="/teacher/exams" className="text-sm text-pri">{t("← All exams")}</Link>
        <h1 className="text-2xl font-bold">{exam.title}</h1>
        <p className="text-sm text-mut">{exam.organisation.type === "SCHOOL" && `${exam.organisation.name} · `}{exam.grade.name} · {exam.subject.name} · {t("Section")} {exam.sections.map((s) => s.section.name).join(", ")} · {t("{n} students", { n: exam._count.students })}</p>
      </div>
      {!active && <p role="alert" className="rounded-lg border border-b2/40 bg-b2/10 px-4 py-3 text-sm font-medium">{t(LICENCE_ENDED_MESSAGE)} {t("You can still view this exam.")}</p>}
      <Stepper examId={exam.id} current={step} open={stepsOpen(exam)} />
    </div>
  );
}
