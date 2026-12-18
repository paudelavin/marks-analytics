"use client";

import { useState, useTransition } from "react";
import { confirmQuestions } from "../../actions";
import { useT } from "@/lib/i18n/client";

export function ConfirmButton({ examId, disabled, label }: { examId: string; disabled: boolean; label: string }) {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="text-right">
      <button className="btn-primary" disabled={disabled || pending} onClick={() => start(async () => {
        const r = await confirmQuestions(examId);
        if (r && !r.ok) setError(t(r.error));
      })}>{pending ? t("Working…") : label}</button>
      {error && <p role="alert" className="mt-2 text-sm text-acc">{error}</p>}
    </div>
  );
}
