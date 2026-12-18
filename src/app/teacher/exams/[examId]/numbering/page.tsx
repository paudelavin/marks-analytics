import { requireOwnExam } from "@/lib/exams";
import { PaperView } from "@/components/paper-view";
import { ExamHeader } from "../exam-header";
import { NumberingForm } from "./numbering-form";
import { getT } from "@/lib/i18n/server";

export default async function Page({ params }: PageProps<"/teacher/exams/[examId]/numbering">) {
  const { examId } = await params;
  const { exam, active } = await requireOwnExam(examId);
  const t = await getT();
  return (
    <div className="space-y-5">
      <ExamHeader exam={exam} active={active} step="numbering" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-bold">{t("How are the questions numbered?")}</h2>
          <p className="mb-4 text-sm text-mut">{t("Enter how many questions the paper has, then pick the numbering it uses. Choose manual to type your own, for example 1a, 1b, 2.")}</p>
          <NumberingForm
            examId={examId}
            disabled={!active}
            countLocked={exam._count.marks > 0}
            initial={{ count: exam.questions.length || 10, style: exam.numberingStyle, labels: exam.questions.map((q) => q.label) }}
          />
        </div>
        <div className="lg:sticky lg:top-4 lg:self-start">
          <p className="mb-2 text-sm"><b>{t("Question paper")}</b> <span className="text-mut">{t("Check the numbering against the paper")}</span></p>
          <PaperView examId={examId} mime={exam.paperMimeType} name={exam.paperFileName} />
        </div>
      </div>
    </div>
  );
}
