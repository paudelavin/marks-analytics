import Link from "next/link";
import { STEPS, type ExamStep } from "@/lib/exam-format";
import { getT } from "@/lib/i18n/server";

export async function Stepper({ examId, current, open }: { examId?: string; current: ExamStep; open: ExamStep[] }) {
  const t = await getT();
  const idx = STEPS.findIndex((s) => s.key === current);
  return (
    <ol className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-card p-1.5 text-sm" aria-label={t("Steps")}>
      {STEPS.map((s, i) => {
        const can = examId && open.includes(s.key) && s.key !== current;
        const body = (
          <>
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${i === idx ? "bg-pri text-white" : i < idx ? "bg-b4 text-white" : "bg-line text-mut"}`}>{i < idx ? "✓" : i + 1}</span>
            <span className="whitespace-nowrap">{t(s.label)}</span>
          </>
        );
        const cls = `flex flex-1 items-center gap-2 rounded-lg px-3 py-2 ${i === idx ? "bg-bg font-semibold shadow-sm" : "text-mut"}`;
        return (
          <li key={s.key} className="flex flex-1" aria-current={i === idx ? "step" : undefined}>
            {can ? <Link href={`/teacher/exams/${examId}/${s.key}`} className={`${cls} hover:bg-bg`}>{body}</Link> : <span className={cls}>{body}</span>}
          </li>
        );
      })}
    </ol>
  );
}
