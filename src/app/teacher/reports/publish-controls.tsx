"use client";

import { useState, useTransition } from "react";
import { Modal } from "@/components/dialogs";
import { publishAll, publishReports, unpublishAll, unpublishReports, updateNote } from "./actions";

function NoteDialog({ title, intro, initial, askChoice, onClose, onSave }: {
  title: string;
  intro: string;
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
export function StudentPublishBar({ examId, studentId, firstName, published, note, ready }: {
  examId: string; studentId: string; firstName: string; published: string | null; note: string | null; ready: boolean;
}) {
  const [dialog, setDialog] = useState<"publish" | "note" | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm ${published ? "border-b4/40 bg-b4/10" : "border-line bg-card"}`}>
      <span className="min-w-0 flex-1">
        {published
          ? <><b>Published</b> to {firstName} on {published}. {note ? "Your note is included." : "No note added."} {firstName} sees exactly this report.</>
          : ready ? <><b>Not published.</b> {firstName} can see the exam and question paper, but not this report.</>
          : <><b>Not ready.</b> Fill every question&apos;s mark for {firstName} before publishing.</>}
      </span>
      {published ? (
        <>
          <button className="btn-ghost" onClick={() => setDialog("note")}>{note ? "Edit note" : "Add a note"}</button>
          <button className="btn-ghost" disabled={pending} onClick={() => start(async () => { await unpublishReports(examId, [studentId]); })}>Unpublish</button>
        </>
      ) : ready ? <button className="btn-primary" onClick={() => setDialog("publish")}>Publish to student</button> : null}
      {dialog === "publish" && (
        <NoteDialog title={`Publish ${firstName}'s report?`} intro={`${firstName} will see this report in their profile. Would you like to add a personal note?`} initial="" askChoice
          onClose={() => setDialog(null)} onSave={(n) => publishReports(examId, [studentId], n)} />
      )}
      {dialog === "note" && (
        <NoteDialog title={note ? "Edit your note" : "Add a note"} intro={`The note shows on ${firstName}'s report for both of you.`} initial={note ?? ""} askChoice={false}
          onClose={() => setDialog(null)} onSave={(n) => updateNote(examId, studentId, n ?? "")} />
      )}
    </div>
  );
}

/** "N of M published" with bulk publish and unpublish for a section or the whole class. */
export function BulkPublishBar({ examId, readyIds, publishedIds, total }: { examId: string; readyIds: string[]; publishedIds: string[]; total: number }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const all = publishedIds.length === total;
  return (
    <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm ${all ? "border-b4/40 bg-b4/10" : "border-line bg-card"}`}>
      <span className="min-w-0 flex-1"><b>{publishedIds.length} of {total}</b> reports published. Each student sees only their own report.</span>
      {readyIds.length > 0 && <button className="btn-primary" onClick={() => setOpen(true)}>Publish {readyIds.length} remaining report{readyIds.length === 1 ? "" : "s"}</button>}
      {publishedIds.length > 0 && <button className="btn-ghost" disabled={pending} onClick={() => start(async () => { await unpublishReports(examId, publishedIds); })}>Unpublish all</button>}
      {open && (
        <NoteDialog title={`Publish ${readyIds.length} report${readyIds.length === 1 ? "" : "s"}?`} intro="Each student will see their own report. You can add one note for all of them, or publish the reports only; you can still write a personal note for anyone afterwards." initial="" askChoice
          onClose={() => setOpen(false)} onSave={(n) => publishReports(examId, readyIds, n)} />
      )}
    </div>
  );
}

/** Publish all / Unpublish all for one exam, from the Reports list. */
export function ExamPublishButtons({ examId, canPublish, canUnpublish }: { examId: string; canPublish: boolean; canUnpublish: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!canPublish && !canUnpublish) return null;
  const run = (fn: () => Promise<{ ok: boolean; error?: string; count?: number }>, verb: string) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? `${verb} ${r.count ?? 0} report${r.count === 1 ? "" : "s"}.` : r.error ?? "Something went wrong.");
    });
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5">
      {canPublish && <button className="btn-primary px-3 py-1.5" disabled={pending} onClick={() => run(() => publishAll(examId), "Published")}>Publish all</button>}
      {canUnpublish && <button className="btn-ghost px-3 py-1.5" disabled={pending} onClick={() => run(() => unpublishAll(examId), "Unpublished")}>Unpublish all</button>}
      {msg && <small role="status" className="text-mut">{msg}</small>}
    </div>
  );
}
