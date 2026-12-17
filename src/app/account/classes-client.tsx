"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConfirmDialog, Modal, NameDialog } from "@/components/dialogs";
import {
  addStudent, createSection, deleteSection, importStudents, previewStudentFile, removeStudent,
  renameSection, resetMemberPassword, updateStudent, type CheckedRow,
} from "./classes-actions";
import { superadminResetPassword } from "@/app/superadmin/accounts/actions";

export function AddSectionButton({ gradeId, gradeName, primary }: { gradeId: string; gradeName: string; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={primary ? "btn-primary" : "btn-ghost"} onClick={() => setOpen(true)}>+ {primary ? "Create section" : "Add section"}</button>
      {open && (
        <NameDialog title={`New section in ${gradeName}`} label="Section name (e.g. A, B, Morning batch)" initial="" onClose={() => setOpen(false)} onSave={(name) => createSection(gradeId, name)} />
      )}
    </>
  );
}

export function SectionMenu({ sectionId, name }: { sectionId: string; name: string }) {
  const [mode, setMode] = useState<"rename" | "delete" | null>(null);
  const router = useRouter();
  return (
    <div className="flex gap-2">
      <button className="btn-ghost px-3 py-1.5" onClick={() => setMode("rename")}>Rename</button>
      <button className="btn-ghost px-3 py-1.5 text-acc" onClick={() => setMode("delete")}>Delete</button>
      {mode === "rename" && <NameDialog title="Rename section" initial={name} onClose={() => setMode(null)} onSave={(n) => renameSection(sectionId, n)} />}
      {mode === "delete" && (
        <ConfirmDialog
          title="Delete section?"
          body={`Section ${name} will be removed.`}
          onClose={() => setMode(null)}
          onConfirm={async () => {
            const r = await deleteSection(sectionId);
            if (r.ok) router.replace("?");
            return r;
          }}
        />
      )}
    </div>
  );
}

export function AddStudentForm({ sectionId }: { sectionId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="rounded-xl border border-line p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        start(async () => {
          const r = await addStudent(sectionId, {
            name: String(f.get("name")), rollNo: String(f.get("rollNo")), email: String(f.get("email")), password: String(f.get("password")),
          });
          if (r.ok) { form.reset(); setError(null); (form.elements.namedItem("name") as HTMLInputElement).focus(); }
          else setError(r.error);
        });
      }}
    >
      <b className="mb-2 block">Add a student</b>
      <div className="flex flex-wrap gap-2">
        <input name="name" className="input min-w-44 flex-[2]" placeholder="Student name" aria-label="Student name" required />
        <input name="rollNo" className="input w-24 flex-none" placeholder="Roll no" aria-label="Roll no" required />
        <input name="email" type="email" className="input min-w-48 flex-[2]" placeholder="Email" aria-label="Email" required />
        <input name="password" className="input min-w-36 flex-1" placeholder="Password (8+)" aria-label="Password" required minLength={8} />
        <button className="btn-primary" disabled={pending}>{pending ? "Adding…" : "Add"}</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-acc">{error}</p>}
    </form>
  );
}

export function BulkUpload({ sectionId }: { sectionId: string }) {
  const [rows, setRows] = useState<CheckedRow[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [msg, setMsg] = useState<{ text: string; good: boolean } | null>(null);
  const [pending, start] = useTransition();
  const ready = rows?.filter((r) => !r.error) ?? [];

  return (
    <div className="rounded-xl border border-dashed border-line p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <b className="block">Bulk upload from Excel</b>
          <span className="text-sm text-mut">Columns in order: Name, Roll no, Email, Password. The first row can be a header. .xlsx or .csv</span>
        </div>
        <a href="/api/templates/students" className="btn-ghost">Download template</a>
        <label className="btn-primary cursor-pointer">
          {pending && !rows ? "Reading…" : "Upload Excel"}
          <input
            type="file"
            accept=".xlsx,.csv"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setMsg(null);
              setFileName(file.name);
              const fd = new FormData();
              fd.set("file", file);
              start(async () => {
                const r = await previewStudentFile(sectionId, fd);
                if (r.ok) setRows(r.rows);
                else { setRows(null); setMsg({ text: r.error, good: false }); }
              });
            }}
          />
        </label>
      </div>
      {msg && <p role="status" className={`mt-3 text-sm font-semibold ${msg.good ? "text-b4" : "text-acc"}`}>{msg.text}</p>}
      {rows && (
        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <b>{fileName}</b>
            <span className="text-mut">{rows.length} rows read · {ready.length} ready · {rows.length - ready.length} with problems</span>
            <span className="ml-auto flex gap-2">
              <button className="btn-ghost" onClick={() => setRows(null)}>Cancel</button>
              <button
                className="btn-primary"
                disabled={pending || ready.length === 0}
                onClick={() =>
                  start(async () => {
                    const r = await importStudents(sectionId, ready.map(({ name, rollNo, email, password }) => ({ name, rollNo, email, password })));
                    setRows(null);
                    setMsg(r.ok ? { text: `Imported ${r.added} student${r.added === 1 ? "" : "s"}.`, good: true } : { text: r.error, good: false });
                  })
                }
              >
                Import {ready.length} student{ready.length === 1 ? "" : "s"}
              </button>
            </span>
          </div>
          <div className="max-h-80 overflow-auto rounded-lg border border-line">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card text-left text-mut">
                <tr><th className="p-2">Row</th><th className="p-2">Name</th><th className="p-2">Roll no</th><th className="p-2">Email</th><th className="p-2">Status</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.row} className="border-t border-line">
                    <td className="p-2">{r.row}</td><td className="p-2">{r.name}</td><td className="p-2">{r.rollNo}</td><td className="p-2">{r.email}</td>
                    <td className="p-2">{r.error ? <span className="text-acc">{r.error}</span> : <span className="font-semibold text-b4">Ready</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/** Reset password (shown once) and Remove, for one student or teacher row. */
export function MemberActions({ userId, studentId, name, readOnly, asSuperadmin }: {
  userId: string; studentId?: string; name: string; readOnly?: boolean; asSuperadmin?: boolean;
}) {
  const [shown, setShown] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [removing, setRemoving] = useState(false);
  return (
    <div className="flex justify-end gap-2">
      <button className="btn-ghost px-2.5 py-1" onClick={() => setConfirmReset(true)}>Reset password</button>
      {studentId && !readOnly && !asSuperadmin && <button className="btn-ghost px-2.5 py-1 text-acc" onClick={() => setRemoving(true)}>Remove</button>}
      {confirmReset && (
        <ConfirmDialog
          title="Reset password?"
          body={`${name} gets a new password and is logged out everywhere. You'll see the new password once, so note it down for them. They'll be asked to choose their own password when they next log in.`}
          confirmLabel="Reset password"
          onClose={() => setConfirmReset(false)}
          onConfirm={async () => {
            const r = asSuperadmin ? await superadminResetPassword(userId) : await resetMemberPassword(userId);
            if (r.ok) setShown(r.password);
            return r.ok ? { ok: true } : r;
          }}
        />
      )}
      {shown && (
        <Modal title="New password" onClose={() => setShown(null)}>
          <p className="text-sm">Give this password to {name}. It won&apos;t be shown again.</p>
          <p className="my-4 rounded-lg bg-card p-3 text-center font-mono text-lg font-bold">{shown}</p>
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(shown)}>Copy</button>
            <button className="btn-primary" onClick={() => setShown(null)}>Done</button>
          </div>
        </Modal>
      )}
      {removing && studentId && (
        <ConfirmDialog title="Remove student?" body={`${name}'s account will be deleted.`} onClose={() => setRemoving(false)} onConfirm={() => removeStudent(studentId)} confirmLabel="Remove" />
      )}
    </div>
  );
}

/** Edit a student's name, roll no and email, or move them to another section of the same grade. */
export function EditStudentButton({ student, sections, readOnly }: {
  student: { id: string; name: string; rollNo: string; email: string; sectionId: string };
  sections: { id: string; name: string }[];
  readOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button className="btn-ghost px-2.5 py-1" onClick={() => { setError(null); setOpen(true); }}>Edit</button>
      {open && (
        <Modal title={`Edit ${student.name}`} onClose={() => setOpen(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              start(async () => {
                const r = await updateStudent(student.id, {
                  name: String(f.get("name")), rollNo: String(f.get("rollNo")), email: String(f.get("email")), sectionId: String(f.get("sectionId")),
                });
                if (r.ok) setOpen(false);
                else setError(r.error);
              });
            }}
          >
            <div><label className="label" htmlFor="s-name">Name</label><input id="s-name" name="name" className="input" defaultValue={student.name} required maxLength={120} /></div>
            <div className="flex gap-3">
              <div className="w-28"><label className="label" htmlFor="s-roll">Roll no</label><input id="s-roll" name="rollNo" className="input" defaultValue={student.rollNo} required maxLength={20} /></div>
              <div className="flex-1">
                <label className="label" htmlFor="s-section">Section</label>
                <select id="s-section" name="sectionId" className="input" defaultValue={student.sectionId} disabled={readOnly}>
                  {sections.map((s) => <option key={s.id} value={s.id}>Section {s.name}</option>)}
                </select>
                {readOnly && <input type="hidden" name="sectionId" value={student.sectionId} />}
              </div>
            </div>
            <div><label className="label" htmlFor="s-email">Email (used to log in)</label><input id="s-email" name="email" type="email" className="input" defaultValue={student.email} required /></div>
            <p className="text-xs text-mut">Moving a student keeps all their past exams and reports.</p>
            {error && <p role="alert" className="text-sm text-acc">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
              <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
