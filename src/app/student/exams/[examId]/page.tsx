import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { formatDate, formatDateTime } from "@/lib/licences";
import { loadReport } from "@/lib/report";
import { StudentReport } from "@/components/report/reports";
import { StudentGuide } from "@/components/report/guide";
import { BandGuide, LetterHead, PaperFooter } from "@/components/report/parts";
import { ReportPaper } from "@/components/report/report-paper";
import { PaperDropdown } from "@/components/paper-view";
import { getT } from "@/lib/i18n/server";

export default async function Page({ params }: PageProps<"/student/exams/[examId]">) {
  const { examId } = await params;
  const user = await requireRole("STUDENT");
  const t = await getT();
  const student = await db.student.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!student) notFound();
  const sits = await db.examStudent.findUnique({ where: { examId_studentId: { examId, studentId: student.id } } });
  const data = sits ? await loadReport(examId) : null;
  if (!data || data.exam.status === "DRAFT") notFound();
  const { exam } = data;
  const pub = data.publications[student.id];
  const absent = data.absent.includes(student.id);

  return (
    <div className="space-y-5">
      <div>
        <Link href="/student" className="text-sm text-pri">{t("← My exams")}</Link>
        <h1 className="text-2xl font-bold">{exam.subject} · {exam.title}</h1>
        <p className="text-sm text-mut">{exam.school && `${exam.school} · `}{exam.grade}{exam.examDate && ` · ${formatDate(exam.examDate)}`} · {t("Assigned by {name}", { name: exam.teacher })}</p>
      </div>
      <PaperDropdown examId={examId} mime={exam.paperMimeType} name={exam.paperFileName} />
      {pub ? (
        <>
          <p className="rounded-xl border border-b4/40 bg-b4/10 px-4 py-3 text-sm"><b>{t("Report published")}</b> {t("on {date}", { date: formatDate(pub.publishedAt) })}.</p>
          <ReportPaper
            fileName={`${user.name} - ${exam.title} - ${exam.subject}`}
            head={<LetterHead issuer={exam.issuer} logo={exam.logo} kind={t("Student report card")} np="विद्यार्थी प्रतिवेदन" exam={`${exam.title} · ${exam.subject} · ${exam.grade}`} date={exam.examDate ? formatDate(exam.examDate) : ""} />}
            foot={<PaperFooter generated={formatDateTime(new Date())} />}
          >
            <StudentReport data={data} studentId={student.id} who="student" />
            <BandGuide />
            <StudentGuide />
          </ReportPaper>
        </>
      ) : absent ? (
        <p className="card p-5 text-sm">{t("You were marked absent for this exam, so there is no report.")}</p>
      ) : (
        <div className="card p-6">
          <p className="font-semibold">{t("Your report isn't ready yet.")}</p>
          <p className="mt-1 text-sm text-mut">{t("Your teacher will publish it after checking everyone's marks. Until then you can open the question paper above.")}</p>
        </div>
      )}
    </div>
  );
}
