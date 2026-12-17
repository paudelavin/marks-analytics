"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ConfirmDialog, NameDialog } from "@/components/dialogs";
import { deleteItem, saveItem } from "./actions";

type Kind = "chapter" | "subchapter" | "demand" | "questionType";
export type ListItem = { id: string; name: string; meta?: string; href?: string; active?: boolean };

const Pencil = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
);
const Trash = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
);
const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m9 18 6-6-6-6" /></svg>
);

/**
 * A compact, searchable list of master-data items: quick add at the top, rename and delete
 * as icon buttons (names show on hover). Rows with an href are selectable, like chapters.
 */
export function ItemList({ kind, label, plural, parentId, items, emptyText, title, subtitle }: {
  kind: Kind;
  label: string;
  plural: string;
  parentId: string;
  items: ListItem[];
  emptyText: string;
  title?: string;
  subtitle?: string;
}) {
  const [q, setQ] = useState("");
  const [newName, setNewName] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ListItem | null>(null);
  const [deleting, setDeleting] = useState<ListItem | null>(null);
  const [pending, start] = useTransition();

  const shown = useMemo(() => {
    const t = q.trim().toLocaleLowerCase();
    return t ? items.filter((i) => i.name.toLocaleLowerCase().includes(t)) : items;
  }, [items, q]);

  const add = () => {
    const name = newName.trim();
    if (!name) return;
    start(async () => {
      const r = await saveItem({ kind, name, parentId });
      if (r.ok) { setNewName(""); setAddError(null); } else setAddError(r.error);
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-bg">
      <div className="space-y-2 border-b border-line bg-card p-3">
        <div className="flex items-baseline justify-between gap-2">
          <b className="truncate">{title ?? plural[0].toUpperCase() + plural.slice(1)}</b>
          <span className="whitespace-nowrap text-xs text-mut">{q ? `${shown.length} of ${items.length}` : items.length} {items.length === 1 ? label : plural}</span>
        </div>
        {subtitle && <p className="-mt-1 truncate text-xs text-mut">{subtitle}</p>}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input className="input py-1.5" placeholder={`Add a ${label}…`} aria-label={`New ${label} name`} value={newName} maxLength={200}
            onChange={(e) => { setNewName(e.target.value); setAddError(null); }} />
          <button className="btn-primary whitespace-nowrap px-3 py-1.5" disabled={pending || !newName.trim()}>{pending ? "Adding…" : "+ Add"}</button>
        </form>
        {addError && <p role="alert" className="text-xs text-acc">{addError}</p>}
        {items.length > 8 && (
          <input className="input py-1.5" type="search" placeholder={`Search ${plural}…`} aria-label={`Search ${plural}`} value={q} onChange={(e) => setQ(e.target.value)} />
        )}
      </div>
      <ul className="max-h-[65vh] flex-1 divide-y divide-line overflow-y-auto">
        {shown.map((item) => {
          const body = (
            <>
              <span className="min-w-0 flex-1">
                <span className={`block truncate ${item.active ? "font-bold text-pri" : "font-medium"}`} title={item.name}>{item.name}</span>
                {item.meta && <span className="block truncate text-xs text-mut">{item.meta}</span>}
              </span>
            </>
          );
          return (
            <li key={item.id} className={`group flex items-center gap-1 pl-3 pr-1.5 ${item.active ? "border-l-4 border-pri bg-pri/5 pl-2" : "hover:bg-card"}`}>
              {item.href ? (
                <Link href={item.href} scroll={false} className="flex min-w-0 flex-1 items-center gap-2 py-2.5">{body}</Link>
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-2 py-2.5">{body}</div>
              )}
              <button type="button" title={`Rename ${label}`} aria-label={`Rename ${item.name}`} onClick={() => setEditing(item)}
                className="rounded-md p-1.5 text-mut opacity-60 hover:bg-line/60 hover:text-ink group-hover:opacity-100 focus:opacity-100"><Pencil /></button>
              <button type="button" title={`Delete ${label}`} aria-label={`Delete ${item.name}`} onClick={() => setDeleting(item)}
                className="rounded-md p-1.5 text-mut opacity-60 hover:bg-acc/10 hover:text-acc group-hover:opacity-100 focus:opacity-100"><Trash /></button>
              {item.href && <Link href={item.href} scroll={false} title="Open" aria-hidden tabIndex={-1} className={`p-1 ${item.active ? "text-pri" : "text-mut"}`}><Chevron /></Link>}
            </li>
          );
        })}
        {shown.length === 0 && <li className="p-4 text-sm text-mut">{items.length ? "Nothing matches your search." : emptyText}</li>}
      </ul>

      {editing && (
        <NameDialog title={`Rename ${label}`} initial={editing.name} onClose={() => setEditing(null)}
          onSave={(name) => saveItem({ kind, name, parentId, id: editing.id })} />
      )}
      {deleting && (
        <ConfirmDialog title={`Delete ${label}?`} body={`"${deleting.name}" will be removed. This can't be undone.`}
          onClose={() => setDeleting(null)} onConfirm={() => deleteItem(kind, deleting.id)} />
      )}
    </div>
  );
}
