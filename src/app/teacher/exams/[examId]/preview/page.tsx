import Link from "next/link";
import { db } from "@/lib/db";
import { questionsComplete, requireOwnExam } from "@/lib/exams";
import { BLOOM, fmt } from "@/lib/exam-format";
import { PaperDropdown } from "@/components/paper-view";
import { ExamHeader } from "../exam-header";
import { ConfirmButton } from "./confirm-button";
import { getT } from "@/lib/i18n/server";

const Missing = async () => <span className="font-semibold text-acc">{(await getT())("Missing")}</span>;

export default async function Page({ params }: PageProps<"/teacher/exams/[examId]/preview">) {
  const { examId } = await params;
  const { exam, active } = await requireOwnExam(examId);
  const t = await getT();
  const rows = await db.question.findMany({
    where: { examId },
    include: { chapter: true, subchapter: true, questionType: true, demands: { include: { demand: true } } },
    orderBy: { sortOrder: "asc" },
  });
  const total = rows.reduce((a, q) => a + Number(q.fullMarks ?? 0), 0);
  const ready = questionsComplete(exam);
  // Only the tags this subject uses (the superadmin switches them per subject).
  const { usesChapters: ch, usesDemands: dm, usesTypes: ty } = exam.subject;
  const heads = ["Q.No", "Full mark", ...(ch ? ["Chapter", "Subchapter"] : []), ...(dm ? ["Demands"] : []), ...(ty ? ["Type"] : []), "Bloom level", ""].map((h) => (h ? t(h) : h));

  return (
    <div className="space-y-5">
      <ExamHeader exam={exam} active={active} step="preview" />
      <div>
        <h2 className="text-xl font-bold">{t("Check the question map")}</h2>
        <p className="text-sm text-mut">{t("This is what will be saved and used for every report. Use Edit to fix a row.")}</p>
      </div>
      <PaperDropdown examId={examId} mime={exam.paperMimeType} name={exam.paperFileName} />
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-card text-left">
            <tr>{heads.map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((q, i) => {
              const b = BLOOM.find((x) => x.key === q.bloom);
              return (
                <tr key={q.id} className="border-t border-line align-top">
                  <td className="px-3 py-2 font-bold">{q.label}</td>
                  <td className="px-3 py-2">{q.fullMarks != null ? fmt(Number(q.fullMarks)) : <Missing />}</td>
                  {ch && <td className="px-3 py-2">{q.chapter?.name ?? <Missing />}</td>}
                  {ch && <td className="px-3 py-2">{q.subchapter?.name}</td>}
                  {dm && <td className="px-3 py-2">{q.demands.length ? q.demands.map((d) => d.demand.name).join(", ") : <Missing />}</td>}
                  {ty && <td className="px-3 py-2">{q.questionType?.name ?? <Missing />}</td>}
                  <td className="px-3 py-2">{b ? <>{t(b.en)} {t(b.en) === b.en && <small className="text-mut">{b.np}</small>}</> : <Missing />}</td>
                  <td className="px-3 py-2"><Link href={`/teacher/exams/${examId}/questions?q=${i}`} className="font-semibold text-pri">{t("Edit")}</Link></td>
                </tr>
              );
            })}
            <tr className="border-t-2 border-line bg-card font-bold"><td className="px-3 py-2">{t("Total")}</td><td className="px-3 py-2">{fmt(total)}</td><td colSpan={heads.length - 2} /></tr>
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-mut">
          {ready
            ? exam.status === "DRAFT" ? t("Everything is set. Confirming shows the exam and its paper to the students, then opens marks entry.") : t("The exam is confirmed. Students can see it with the paper.")
            : t("Some details are missing. Fill them in before you can enter marks.")}
        </p>
        <ConfirmButton examId={examId} disabled={!ready || !active} label={exam.status === "DRAFT" ? t("Confirm and enter marks") : t("Go to marks entry")} />
      </div>
    </div>
  );
}
