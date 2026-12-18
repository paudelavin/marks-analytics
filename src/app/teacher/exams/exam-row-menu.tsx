"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/dialogs";
import { deleteExam } from "./actions";
import { useT } from "@/lib/i18n/client";

export function ExamRowMenu({ examId, title }: { examId: string; title: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-ghost px-3 py-1.5 text-acc" onClick={() => setOpen(true)}>{t("Delete")}</button>
      {open && <ConfirmDialog title={t("Delete exam?")} body={t("\"{title}\" and its question set-up will be removed. This can't be undone.", { title })} confirmLabel={t("Delete")} onClose={() => setOpen(false)} onConfirm={() => deleteExam(examId)} />}
    </>
  );
}
