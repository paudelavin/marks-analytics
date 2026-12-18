"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MAX_QUESTIONS, STYLES, autoLabel, type Style } from "@/lib/exam-format";
import { saveNumbering } from "../../actions";
import { useT } from "@/lib/i18n/client";

export function NumberingForm({ examId, initial, disabled, countLocked }: {
  examId: string;
  initial: { count: number; style: Style; labels: string[] };
  disabled: boolean;
  countLocked: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [countText, setCountText] = useState(String(initial.count));
  const [style, setStyle] = useState<Style>(initial.style);
  const [manual, setManual] = useState<string[]>(initial.style === "MANUAL" ? initial.labels : []);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const count = Math.max(0, Math.min(MAX_QUESTIONS, Math.floor(Number(countText) || 0)));
  const labels = Array.from({ length: count }, (_, i) => (style === "MANUAL" ? manual[i] ?? "" : autoLabel(style, i)));
  const dupes = [...new Set(labels.filter((l, i) => l && labels.indexOf(l) !== i))];

  return (
    <div className="space-y-4">
      <div className="max-w-56">
        <label className="label" htmlFor="count">{t("Number of questions")} *</label>
        <input id="count" className="input" type="number" min={1} max={MAX_QUESTIONS} inputMode="numeric" value={countText} disabled={countLocked || disabled} onChange={(e) => setCountText(e.target.value)} />
        {countLocked && <p className="mt-1 text-xs text-mut">{t("Fixed, because marks are already entered.")}</p>}
      </div>
      <fieldset>
        <legend className="label">{t("Numbering style")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {STYLES.map((s) => (
            <label key={s.key} className={`flex cursor-pointer flex-col rounded-lg border px-3 py-2 ${style === s.key ? "border-pri bg-pri/5" : "border-line bg-bg"}`}>
              <span className="flex items-center gap-2 font-semibold">
                <input type="radio" name="style" value={s.key} checked={style === s.key} disabled={disabled} onChange={() => setStyle(s.key)} />
                {t(s.label)}
              </span>
              <small className="text-mut">{s.key === "MANUAL" ? t("Type each one") : `${autoLabel(s.key, 0)}, ${autoLabel(s.key, 1)}${count > 2 ? ` … ${autoLabel(s.key, count - 1)}` : ""}`}</small>
            </label>
          ))}
        </div>
      </fieldset>
      {style === "MANUAL" && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {labels.map((l, i) => (
            <label key={i} className="flex items-center gap-1 text-sm text-mut">
              {i + 1}.
              <input className="input px-2 py-1" value={l} maxLength={12} aria-label={t("Label for question {n}", { n: i + 1 })} disabled={disabled}
                onChange={(e) => { const next = [...manual]; next[i] = e.target.value; setManual(next); }} />
            </label>
          ))}
        </div>
      )}
      <div>
        <p className="text-sm text-mut">{t("Your questions will be labelled")}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {labels.map((l, i) => <span key={i} className="rounded-md border border-line bg-bg px-2 py-0.5 text-sm font-semibold">{l || "?"}</span>)}
        </div>
        {dupes.length > 0 && <p className="mt-2 text-sm text-b2">{t("Repeated labels")}: {dupes.join(", ")}</p>}
      </div>
      {error && <p role="alert" className="rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{error}</p>}
      <div className="flex justify-end">
        <button
          className="btn-primary"
          disabled={pending || disabled}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await saveNumbering(examId, { count: Number(countText), style, labels });
              if (r.ok) router.push(`/teacher/exams/${examId}/questions`);
              else setError(t(r.error));
            })
          }
        >
          {pending ? t("Saving…") : t("Save and set up questions")}
        </button>
      </div>
    </div>
  );
}
