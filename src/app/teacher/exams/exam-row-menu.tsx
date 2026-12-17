"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/dialogs";
import { deleteExam } from "./actions";

export function ExamRowMenu({ examId, title }: { examId: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-ghost px-3 py-1.5 text-acc" onClick={() => setOpen(true)}>Delete</button>
      {open && <ConfirmDialog title="Delete exam?" body={`"${title}" and its question set-up will be removed. This can't be undone.`} onClose={() => setOpen(false)} onConfirm={() => deleteExam(examId)} />}
    </>
  );
}
