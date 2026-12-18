import { db } from "@/lib/db";
import { requireOwnExam } from "@/lib/exams";
import { PaperDropdown } from "@/components/paper-view";
import { ExamHeader } from "../exam-header";
import { QuestionsEditor } from "./questions-editor";
import { getT } from "@/lib/i18n/server";

export default async function Page({ params, searchParams }: PageProps<"/teacher/exams/[examId]/questions">) {
  const { examId } = await params;
  const { q } = await searchParams;
  const { exam, active } = await requireOwnExam(examId);
  const t = await getT();
  const where = { subjectId: exam.subjectId };
  const [chapters, demands, types] = await Promise.all([
    db.chapter.findMany({ where, include: { subchapters: { orderBy: { sortOrder: "asc" } } }, orderBy: { sortOrder: "asc" } }),
    db.demand.findMany({ where, orderBy: { sortOrder: "asc" } }),
    db.questionType.findMany({ where, orderBy: { sortOrder: "asc" } }),
  ]);
  return (
    <div className="space-y-5">
      <ExamHeader exam={exam} active={active} step="questions" />
      <div>
        <h2 className="text-xl font-bold">{t("Set up each question")}</h2>
        <p className="text-sm text-mut">{t("Work through the questions one at a time. Pick a question on the left, fill in its details, then move to the next. Each question saves when you move on.")}</p>
      </div>
      <PaperDropdown examId={examId} mime={exam.paperMimeType} name={exam.paperFileName} />
      {exam.questions.length === 0 ? (
        <p className="card p-5 text-sm">{t("Set the number of questions on the Numbering step first.")}</p>
      ) : (
        <QuestionsEditor
          key={exam.updatedAt.toISOString()}
          examId={examId}
          disabled={!active}
          flags={{ usesChapters: exam.subject.usesChapters, usesDemands: exam.subject.usesDemands, usesTypes: exam.subject.usesTypes }}
          start={Math.max(0, Math.min(exam.questions.length - 1, Number(q) || 0))}
          questions={exam.questions.map((x) => ({
            id: x.id,
            label: x.label,
            fullMarks: x.fullMarks == null ? "" : String(Number(x.fullMarks)),
            chapterId: x.chapterId,
            subchapterId: x.subchapterId,
            demandIds: x.demands.map((d) => d.demandId),
            questionTypeId: x.questionTypeId,
            bloom: x.bloom,
          }))}
          chapters={chapters.map((c) => ({ id: c.id, name: c.name, subchapters: c.subchapters.map((s) => ({ id: s.id, name: s.name })) }))}
          demands={demands.map((d) => ({ id: d.id, name: d.name }))}
          types={types.map((x) => ({ id: x.id, name: x.name }))}
        />
      )}
    </div>
  );
}
