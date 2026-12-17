import { requireOwnExam } from "@/lib/exams";
import { PaperView } from "@/components/paper-view";
import { ExamHeader } from "../exam-header";
import { NumberingForm } from "./numbering-form";

export default async function Page({ params }: PageProps<"/teacher/exams/[examId]/numbering">) {
  const { examId } = await params;
  const { exam, active } = await requireOwnExam(examId);
  return (
    <div className="space-y-5">
      <ExamHeader exam={exam} active={active} step="numbering" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-bold">How are the questions numbered? <span className="text-base font-normal text-mut">प्रश्न क्रम</span></h2>
          <p className="mb-4 text-sm text-mut">Enter how many questions the paper has, then pick the numbering it uses. Choose manual to type your own, for example 1a, 1b, 2.</p>
          <NumberingForm
            examId={examId}
            disabled={!active}
            countLocked={exam._count.marks > 0}
            initial={{ count: exam.questions.length || 10, style: exam.numberingStyle, labels: exam.questions.map((q) => q.label) }}
          />
        </div>
        <div className="lg:sticky lg:top-4 lg:self-start">
          <p className="mb-2 text-sm"><b>Question paper</b> <span className="text-mut">Check the numbering against the paper</span></p>
          <PaperView examId={examId} mime={exam.paperMimeType} name={exam.paperFileName} />
        </div>
      </div>
    </div>
  );
}
