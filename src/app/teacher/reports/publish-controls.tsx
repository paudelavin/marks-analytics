"use client";

import { useState, useTransition } from "react";
import { Modal } from "@/components/dialogs";
import { publishReports, unpublishReports, updateNote } from "./actions";

function NoteDialog({ title, intro, warning, initial, askChoice, onClose, onSave }: {
  title: string;
  intro: string;
  warning?: string;
  initial: string;
  askChoice: boolean;
  onClose: () => void;
  onSave: (note: string | null) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [withNote, setWithNote] = useState(!askChoice || !!initial);
  const [note, setNote] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Modal title={title} onClose={onClose}>
      {warning && <p role="alert" className="mb-3 rounded-lg border border-b2/40 bg-b2/10 px-3 py-2 text-sm font-semibold text-b2">⚠ {warning}</p>}
      <p className="text-sm text-mut">{intro}</p>
      {askChoice && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[[false, "Publish report only"], [true, "Add a personal note"]].map(([v, l]) => (
            <label key={String(v)} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${withNote === v ? "border-pri bg-pri/5" : "border-line"}`}>
              <input type="radio" name="withNote" checked={withNote === v} onChange={() => setWithNote(v as boolean)} /> {l as string}
            </label>
          ))}
        </div>
      )}
      {withNote && (
        <div className="mt-3">
          <label className="label" htmlFor="note">Note to the student</label>
          <textarea id="note" className="input min-h-28" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Well done in Force. Practise numerical problems on Pressure before the next test." autoFocus />
          <small className="text-mut">Shown on the report, to the student and to you. You can edit it later.</small>
        </div>
      )}
      {error && <p role="alert" className="mt-3 rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={pending} onClick={() => start(async () => {
          const r = await onSave(withNote ? note : null);
          if (r.ok) onClose(); else setError(r.error ?? "Something went wrong.");
        })}>{pending ? "Saving…" : askChoice ? "Publish" : "Save note"}</button>
      </div>
    </Modal>
  );
}

/** Publish / edit note / unpublish for one student's report. */
export function StudentPublishBar({ examId, studentId, firstName, published, note, blanks }: {
  examId: string; studentId: string; firstName: string; published: string | null; note: string | null; blanks: number;
}) {
  const blankText = `${blanks} mark${blanks === 1 ? " is" : "s are"} still blank. If you publish now, ${blanks === 1 ? "it counts" : "they count"} as 0 and ${firstName} will see the report without ${blanks === 1 ? "that mark" : "those marks"}.`;
  const [dialog, setDialog] = useState<"publish" | "note" | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm ${published ? "border-b4/40 bg-b4/10" : "border-line bg-card"}`}>
      <span className="min-w-0 flex-1">
        {published
          ? <><b>Published</b> to {firstName} on {published}. {note ? "Your note is included." : "No note added."} {firstName} sees exactly this report.</>
          : <><b>Not published.</b> {firstName} can see the exam and question paper, but not this report.{blanks > 0 && <span className="font-semibold text-b2"> {blankText}</span>}</>}
      </span>
      {published ? (
        <>
          <button className="btn-ghost" onClick={() => setDialog("note")}>{note ? "Edit note" : "Add a note"}</button>
          <button className="btn-ghost" disabled={pending} onClick={() => start(async () => { await unpublishReports(examId, [studentId]); })}>Unpublish</button>
        </>
      ) : <button className="btn-primary" onClick={() => setDialog("publish")}>{blanks > 0 ? "Publish with blank marks" : "Publish to student"}</button>}
      {dialog === "publish" && (
        <NoteDialog title={`Publish ${firstName}'s report?`} warning={blanks > 0 ? blankText : undefined} intro={`${firstName} will see this report in their profile. Would you like to add a personal note?`} initial="" askChoice
          onClose={() => setDialog(null)} onSave={(n) => publishReports(examId, [studentId], n)} />
      )}
      {dialog === "note" && (
        <NoteDialog title={note ? "Edit your note" : "Add a note"} intro={`The note shows on ${firstName}'s report for both of you.`} initial={note ?? ""} askChoice={false}
          onClose={() => setDialog(null)} onSave={(n) => updateNote(examId, studentId, n ?? "")} />
      )}
    </div>
  );
}

/** "Publish all" inside the Not published tab, or "Unpublish all" inside the Published tab. */
export function StatusTabAction({ examId, mode, studentIds, withBlanks = 0 }: { examId: string; mode: "publish" | "unpublish"; studentIds: string[]; withBlanks?: number }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const n = studentIds.length;
  const ready = n;
  const blankText = `${withBlanks} of these report${withBlanks === 1 ? " has" : "s have"} blank marks. They will be published anyway, with the blanks counted as 0.`;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-card px-4 py-2.5 text-sm">
      <span className="min-w-0 flex-1">
        {mode === "publish"
          ? <>{n} report{n === 1 ? "" : "s"} not published yet.{withBlanks > 0 && <span className="font-semibold text-b2"> {withBlanks} {withBlanks === 1 ? "has" : "have"} blank marks (counted as 0).</span>}</>
          : <>{n} report{n === 1 ? " is" : "s are"} published.</>}
      </span>
      {mode === "publish" ? (
        <button className="btn-primary" disabled={!ready} onClick={() => setOpen(true)}>Publish all ({ready})</button>
      ) : (
        <button className="btn-ghost text-acc" onClick={() => setConfirm(true)}>Unpublish all ({n})</button>
      )}
      {open && (
        <NoteDialog title={`Publish ${ready} report${ready === 1 ? "" : "s"}?`} warning={withBlanks > 0 ? blankText : undefined} intro="Each student will see their own report. You can add one note for all of them, or publish the reports only; you can still write a personal note for anyone afterwards." initial="" askChoice
          onClose={() => setOpen(false)} onSave={(note) => publishReports(examId, studentIds, note)} />
      )}
      {confirm && (
        <Modal title={`Unpublish ${n} report${n === 1 ? "" : "s"}?`} onClose={() => setConfirm(false)}>
          <p className="text-sm">These students will no longer see their report. Marks and notes are kept, and you can publish again any time.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setConfirm(false)}>Cancel</button>
            <button className="btn-danger" disabled={pending} onClick={() => start(async () => { await unpublishReports(examId, studentIds); setConfirm(false); })}>{pending ? "Working…" : "Unpublish all"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
