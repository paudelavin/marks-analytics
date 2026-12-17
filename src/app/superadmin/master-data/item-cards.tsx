"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog, NameDialog } from "@/components/dialogs";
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

