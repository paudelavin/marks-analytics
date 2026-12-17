"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { deleteItem, saveItem } from "./actions";

type Kind = "grade" | "subject" | "chapter" | "subchapter" | "demand" | "questionType";

export type CardItem = { id: string; name: string; href?: string; meta?: string };

/** Cards with View / Rename / Delete, plus an Add button. Used on every master-data level. */
export function ItemCards({
  kind,
  label,
  parentId,
  items,
  emptyText,
}: {
  kind: Kind;
  label: string; // "grade", "subject", ...
  parentId?: string;
  items: CardItem[];
  emptyText: string;
}) {
  const [editing, setEditing] = useState<CardItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<CardItem | null>(null);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-mut">
          {items.length} {items.length === 1 ? label : `${label}s`}
        </p>
        <button className="btn-primary" onClick={() => setEditing("new")}>+ Add {label}</button>
      </div>

      {items.length === 0 ? (
        <div className="card p-8 text-center text-mut">{emptyText}</div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.id} className="card flex flex-col bg-bg p-4">
              <p className="font-semibold">{item.name}</p>
              {item.meta && <p className="mt-0.5 text-sm text-mut">{item.meta}</p>}
              <div className="mt-4 flex gap-2">
                {item.href && <Link href={item.href} className="btn-primary px-3 py-1.5">View</Link>}
                <button className="btn-ghost px-3 py-1.5" onClick={() => setEditing(item)}>Rename</button>
                <button className="btn-ghost px-3 py-1.5 text-acc" onClick={() => setDeleting(item)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <NameDialog
          title={editing === "new" ? `Add ${label}` : `Rename ${label}`}
          initial={editing === "new" ? "" : editing.name}
          onClose={() => setEditing(null)}
          onSave={(name) =>
            saveItem({ kind, name, parentId, id: editing === "new" ? undefined : editing.id })
          }
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${label}?`}
          body={`"${deleting.name}" will be removed. This can't be undone.`}
          onClose={() => setDeleting(null)}
          onConfirm={() => deleteItem(kind, deleting.id)}
        />
      )}
    </div>
  );
}

type Result = { ok: true } | { ok: false; error: string };

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <dialog
      ref={(el) => {
        ref.current = el;
        if (el && !el.open) el.showModal();
      }}
      onClose={onClose}
      className="m-auto w-full max-w-md rounded-xl border border-line bg-bg p-0 text-ink backdrop:bg-black/40"
    >
      <div className="p-5">
        <h2 className="mb-4 text-lg font-bold">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

function NameDialog({
  title,
  initial,
  onClose,
  onSave,
}: {
  title: string;
  initial: string;
  onClose: () => void;
  onSave: (name: string) => Promise<Result>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Modal title={title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name") ?? "");
          start(async () => {
            const res = await onSave(name);
            if (res.ok) onClose();
            else setError(res.error);
          });
        }}
      >
        <label className="label" htmlFor="name">Name</label>
        <input className="input" id="name" name="name" defaultValue={initial} autoFocus required maxLength={120} />
        {error && <p role="alert" className="mt-2 text-sm text-acc">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}

function ConfirmDialog({
  title,
  body,
  onClose,
  onConfirm,
}: {
  title: string;
  body: string;
  onClose: () => void;
  onConfirm: () => Promise<Result>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm">{body}</p>
      {error && <p role="alert" className="mt-3 rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>{error ? "Close" : "Cancel"}</button>
        {!error && (
          <button
            className="btn-danger"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await onConfirm();
                if (res.ok) onClose();
                else setError(res.error);
              })
            }
          >
            {pending ? "Deleting…" : "Delete"}
          </button>
        )}
      </div>
    </Modal>
  );
}
