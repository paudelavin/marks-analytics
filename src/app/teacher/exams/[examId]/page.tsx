import { redirect } from "next/navigation";
import { requireOwnExam } from "@/lib/exams";

export default async function Page({ params }: PageProps<"/teacher/exams/[examId]">) {
  const { examId } = await params;
  const { exam } = await requireOwnExam(examId);
  redirect(`/teacher/exams/${examId}/${exam.status !== "DRAFT" ? "marks" : exam.questions.length ? "questions" : "numbering"}`);
}
