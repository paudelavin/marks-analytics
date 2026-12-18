"use client";

import { useRef, useState, useTransition } from "react";
import { useT } from "@/lib/i18n/client";

export type Result = { ok: true } | { ok: false; error: string };

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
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

export function NameDialog({
  title,
  initial,
  onClose,
  onSave,
  label = "Name",
}: {
  title: string;
  initial: string;
  onClose: () => void;
  onSave: (name: string) => Promise<Result>;
  label?: string;
}) {
  const t = useT();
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
        <label className="label" htmlFor="name">{label}</label>
        <input className="input" id="name" name="name" defaultValue={initial} autoFocus required maxLength={200} />
        {error && <p role="alert" className="mt-2 text-sm text-acc">{t(error)}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>{t("Cancel")}</button>
          <button className="btn-primary" disabled={pending}>{pending ? t("Saving…") : t("Save")}</button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmDialog({
  title,
  body,
  onClose,
  onConfirm,
  confirmLabel = "Delete",
}: {
  title: string;
  body: string;
  onClose: () => void;
  onConfirm: () => Promise<Result>;
  confirmLabel?: string;
}) {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm">{body}</p>
      {error && <p role="alert" className="mt-3 rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{t(error)}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>{error ? t("Close") : t("Cancel")}</button>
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
            {pending ? t("Working…") : confirmLabel}
          </button>
        )}
      </div>
    </Modal>
  );
}
