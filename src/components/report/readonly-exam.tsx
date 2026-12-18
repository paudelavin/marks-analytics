import Link from "next/link";
import { formatDate } from "@/lib/licences";
import type { ReportData } from "@/lib/report";
import { PaperDropdown } from "@/components/paper-view";
import { ExamReport } from "./exam-report";
import { getT } from "@/lib/i18n/server";

/** An exam as a school admin or the superadmin sees it: details, paper and reports, read-only. */
export async function ReadonlyExam({ data, back, backLabel, base, tab, s, account, pub }: {
  data: ReportData; back: string; backLabel: string; base: string; tab?: string; s?: string; account?: string; pub?: string;
}) {
  const t = await getT();
  const { exam } = data;
  return (
    <div className="space-y-5">
      <div>
        <Link href={back} className="text-sm text-pri">← {t(backLabel)}</Link>
        <h1 className="text-2xl font-bold">{exam.title}</h1>
        <p className="text-sm text-mut">
          {account && `${account} · `}{exam.grade} · {exam.subject} · {t("Section")} {exam.sections.map((x) => x.name).join(", ")} · {t("set by {name}", { name: exam.teacher })}{exam.examDate && ` · ${formatDate(exam.examDate)}`}
        </p>
        <p className="mt-2 rounded-lg bg-card px-3 py-2 text-sm text-mut">{t("View only. Only the teacher who set this exam can change marks or publish reports.")}</p>
      </div>
      <PaperDropdown examId={exam.id} mime={exam.paperMimeType} name={exam.paperFileName} />
      <ExamReport data={data} tab={tab} studentId={s} base={base} who="readonly" pub={pub} />
    </div>
  );
}
