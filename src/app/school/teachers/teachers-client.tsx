"use client";

import { useState, useTransition } from "react";
import { ConfirmDialog, Modal } from "@/components/dialogs";
import { addTeacher, removeTeacher, updateTeacher, toggleTeacherSection, toggleTeacherSubject } from "./actions";

export function AddTeacherForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="card bg-bg p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        start(async () => {
          const r = await addTeacher({ name: String(f.get("name")), email: String(f.get("email")), password: String(f.get("password")) });
          if (r.ok) { form.reset(); setError(null); } else setError(r.error);
        });
      }}
    >
      <b className="mb-2 block">Onboard a teacher</b>
      <div className="flex flex-wrap gap-2">
        <input name="name" className="input min-w-44 flex-[2]" placeholder="Teacher name" aria-label="Teacher name" required />
        <input name="email" type="email" className="input min-w-48 flex-[2]" placeholder="Email" aria-label="Email" required />
        <input name="password" className="input min-w-36 flex-1" placeholder="Password (8+)" aria-label="Password" required minLength={8} />
        <button className="btn-primary" disabled={pending}>{pending ? "Adding…" : "Add teacher"}</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-acc">{error}</p>}
    </form>
  );
}

type Group = { grade: string; items: { id: string; label: string; on: boolean }[] };

/** "Assign section" / "Assign subject/s" drop-down with checkboxes, saved on every tick. */
export function AssignDropdown({ teacherId, kind, groups, count }: { teacherId: string; kind: "section" | "subject"; groups: Group[]; count: number }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <details className="relative">
      <summary className="btn-ghost cursor-pointer list-none">
        {kind === "section" ? "Assign section" : "Assign subject/s"}
        {count > 0 && <span className="rounded-full bg-pri px-1.5 text-xs text-white">{count}</span>}
        <span aria-hidden>▾</span>
      </summary>
      <div className="absolute z-10 mt-1 max-h-80 w-64 overflow-auto rounded-xl border border-line bg-bg p-3 shadow-lg">
        {groups.length === 0 && <p className="text-sm text-mut">{kind === "section" ? "Create sections first in Classes & students." : "No licensed grades."}</p>}
        {groups.map((g) => (
          <div key={g.grade} className="mb-2">
            <p className="text-xs font-semibold uppercase text-mut">{g.grade}</p>
            {g.items.length === 0 && <p className="text-sm text-mut">None yet</p>}
            {g.items.map((it) => (
              <label key={it.id} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                <input
                  type="checkbox"
                  defaultChecked={it.on}
                  disabled={pending}
                  onChange={(e) => {
                    const on = e.target.checked;
                    start(async () => {
                      const r = kind === "section" ? await toggleTeacherSection(teacherId, it.id, on) : await toggleTeacherSubject(teacherId, it.id, on);
                      setError(r.ok ? null : r.error);
                    });
                  }}
                />
                {it.label}
              </label>
            ))}
          </div>
        ))}
        {error && <p className="text-sm text-acc">{error}</p>}
      </div>
    </details>
  );
}

export function RemoveTeacher({ teacherId, name }: { teacherId: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-ghost px-2.5 py-1 text-acc" onClick={() => setOpen(true)}>Remove</button>
      {open && <ConfirmDialog title="Remove teacher?" body={`${name}'s account will be deleted.`} confirmLabel="Remove" onClose={() => setOpen(false)} onConfirm={() => removeTeacher(teacherId)} />}
    </>
  );
}

export function EditTeacherButton({ teacherId, name, email }: { teacherId: string; name: string; email: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button className="btn-ghost px-2.5 py-1" onClick={() => { setError(null); setOpen(true); }}>Edit</button>
      {open && (
        <Modal title={`Edit ${name}`} onClose={() => setOpen(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              start(async () => {
                const r = await updateTeacher(teacherId, { name: String(f.get("name")), email: String(f.get("email")) });
                if (r.ok) setOpen(false);
                else setError(r.error);
              });
            }}
          >
            <div><label className="label" htmlFor="t-name">Name</label><input id="t-name" name="name" className="input" defaultValue={name} required maxLength={120} /></div>
            <div><label className="label" htmlFor="t-email">Email (used to log in)</label><input id="t-email" name="email" type="email" className="input" defaultValue={email} required /></div>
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
