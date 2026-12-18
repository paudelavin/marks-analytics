"use client";

import { useState, useTransition } from "react";
import { Modal } from "@/components/dialogs";
import { publishReports, unpublishReports, updateNote } from "./actions";
import { useT } from "@/lib/i18n/client";

function NoteDialog({ title, intro, initial, askChoice, onClose, onSave }: {
  title: string;
  intro: string;
  initial: string;
  askChoice: boolean;
  onClose: () => void;
  onSave: (note: string | null) => Promise<{ ok: boolean; error?: string }>;
}) {
  const t = useT();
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
              <input type="radio" name="withNote" checked={withNote === v} onChange={() => setWithNote(v as boolean)} /> {t(l as string)}
            </label>
          ))}
        </div>
      )}
      {withNote && (
        <div className="mt-3">
          <label className="label" htmlFor="note">{t("Note to the student")}</label>
          <textarea id="note" className="input min-h-28" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("e.g. Well done in Force. Practise numerical problems on Pressure before the next test.")} autoFocus />
          <small className="text-mut">{t("Shown on the report, to the student and to you. You can edit it later.")}</small>
        </div>
      )}
      {error && <p role="alert" className="mt-3 rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{t(error)}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>{t("Cancel")}</button>
        <button className="btn-primary" disabled={pending} onClick={() => start(async () => {
          const r = await onSave(withNote ? note : null);
          if (r.ok) onClose(); else setError(t(r.error ?? "Something went wrong."));
        })}>{pending ? t("Saving…") : askChoice ? t("Publish") : t("Save note")}</button>
      </div>
    </Modal>
  );
}

/** Publish / edit note / unpublish for one student's report. */
export function StudentPublishBar({ examId, studentId, firstName, published, note, ready }: {
  examId: string; studentId: string; firstName: string; published: string | null; note: string | null; ready: boolean;
}) {
  const t = useT();
  const [dialog, setDialog] = useState<"publish" | "note" | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm ${published ? "border-b4/40 bg-b4/10" : "border-line bg-card"}`}>
      <span className="min-w-0 flex-1">
        {published
          ? <><b>{t("Published")}</b> {t("to {name} on {date}.", { name: firstName, date: published })} {note ? t("Your note is included.") : t("No note added.")} {t("{name} sees exactly this report.", { name: firstName })}</>
          : ready ? <><b>{t("Not published.")}</b> {t("{name} can see the exam and question paper, but not this report.", { name: firstName })}</>
          : <><b>{t("Not ready.")}</b> {t("Fill every question's mark for {name} before publishing.", { name: firstName })}</>}
      </span>
      {published ? (
        <>
          <button className="btn-ghost" onClick={() => setDialog("note")}>{note ? t("Edit note") : t("Add a note")}</button>
          <button className="btn-ghost" disabled={pending} onClick={() => start(async () => { await unpublishReports(examId, [studentId]); })}>{t("Unpublish")}</button>
        </>
      ) : ready ? <button className="btn-primary" onClick={() => setDialog("publish")}>{t("Publish to student")}</button> : null}
      {dialog === "publish" && (
        <NoteDialog title={t("Publish {name}'s report?", { name: firstName })} intro={t("{name} will see this report in their profile. Would you like to add a personal note?", { name: firstName })} initial="" askChoice
          onClose={() => setDialog(null)} onSave={(n) => publishReports(examId, [studentId], n)} />
      )}
      {dialog === "note" && (
        <NoteDialog title={note ? t("Edit your note") : t("Add a note")} intro={t("The note shows on {name}'s report for both of you.", { name: firstName })} initial={note ?? ""} askChoice={false}
          onClose={() => setDialog(null)} onSave={(n) => updateNote(examId, studentId, n ?? "")} />
      )}
    </div>
  );
}

/** "Publish all" inside the Not published tab, or "Unpublish all" inside the Published tab. */
export function StatusTabAction({ examId, mode, studentIds, notReady = 0 }: { examId: string; mode: "publish" | "unpublish"; studentIds: string[]; notReady?: number }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const n = studentIds.length;
  const ready = n - notReady;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-card px-4 py-2.5 text-sm">
      <span className="min-w-0 flex-1">
        {mode === "publish"
          ? <>{t("{a} of {b} reports ready to publish", { a: ready, b: n })}{notReady > 0 && `; ${t("{n} with blank marks will be skipped", { n: notReady })}`}.</>
          : <>{t("{n} reports published.", { n })}</>}
      </span>
      {mode === "publish" ? (
        <button className="btn-primary" disabled={!ready} onClick={() => setOpen(true)}>{t("Publish all ({n})", { n: ready })}</button>
      ) : (
        <button className="btn-ghost text-acc" onClick={() => setConfirm(true)}>{t("Unpublish all ({n})", { n })}</button>
      )}
      {open && (
        <NoteDialog title={t("Publish {n} reports?", { n: ready })} intro={t("Each student will see their own report. You can add one note for all of them, or publish the reports only; you can still write a personal note for anyone afterwards.")} initial="" askChoice
          onClose={() => setOpen(false)} onSave={(note) => publishReports(examId, studentIds, note)} />
      )}
      {confirm && (
        <Modal title={t("Unpublish {n} reports?", { n })} onClose={() => setConfirm(false)}>
          <p className="text-sm">{t("These students will no longer see their report. Marks and notes are kept, and you can publish again any time.")}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setConfirm(false)}>{t("Cancel")}</button>
            <button className="btn-danger" disabled={pending} onClick={() => start(async () => { await unpublishReports(examId, studentIds); setConfirm(false); })}>{pending ? t("Working…") : t("Unpublish all")}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
