"use client";

import { useT } from "@/lib/i18n/client";
/** Shows an exam's question paper (PDF or image) from the protected paper route. */
export function PaperView({ examId, mime, name, tall }: { examId: string; mime: string | null; name: string | null; tall?: boolean }) {
  const t = useT();
  const src = `/api/exams/${examId}/paper`;
  if (!mime) return <p className="card p-5 text-sm text-mut">{t("No question paper uploaded.")}</p>;
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-bg">
      {mime.startsWith("image/") ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`${t("Question paper")}: ${name ?? ""}`} className="w-full" />
      ) : (
        <iframe src={src} title={`${t("Question paper")}: ${name ?? ""}`} className={`w-full ${tall ? "h-[80vh]" : "h-[60vh]"}`} />
      )}
      <p className="flex items-center justify-between gap-2 border-t border-line px-3 py-2 text-xs text-mut">
        <span className="truncate">{name}</span>
        <a href={src} target="_blank" rel="noopener" className="shrink-0 font-semibold text-pri">{t("Open in new tab")}</a>
      </p>
    </div>
  );
}

/** Compact "View full question file" drop-down, collapsed by default. */
export function PaperDropdown(props: { examId: string; mime: string | null; name: string | null }) {
  const t = useT();
  return (
    <details className="card group">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
        {t("View full question file")}
        <small className="ml-auto truncate font-normal text-mut">{props.name}</small>
        <span className="text-mut transition group-open:rotate-180" aria-hidden="true">▾</span>
      </summary>
      <div className="p-3 pt-0"><PaperView {...props} /></div>
    </details>
  );
}
