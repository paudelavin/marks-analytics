"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

type Option = { id: string; name: string };

/**
 * A drop-down with a search box and a scrollable list. Pass `multiple` to pick several
 * (the picks show as chips above, each with a remove button).
 */
export function SearchSelect({
  options, value, onChange, multiple, placeholder, noun, emptyText, disabled,
}: {
  options: Option[];
  /** Selected ids. For single select, at most one. */
  value: string[];
  onChange: (ids: string[]) => void;
  multiple?: boolean;
  placeholder: string;
  /** For "3 demands selected". */
  noun?: [string, string];
  emptyText?: string;
  disabled?: boolean;
}) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  const shown = useMemo(() => {
    const t = q.trim().toLocaleLowerCase();
    return t ? options.filter((o) => o.name.toLocaleLowerCase().includes(t)) : options;
  }, [options, q]);
  const picked = value.map((v) => options.find((o) => o.id === v)).filter((o): o is Option => !!o);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  useEffect(() => { list.current?.children[hi]?.scrollIntoView({ block: "nearest" }); }, [hi]);

  const choose = (o: Option) => {
    if (multiple) onChange(value.includes(o.id) ? value.filter((v) => v !== o.id) : [...value, o.id]);
    else { onChange([o.id]); setOpen(false); setQ(""); }
  };

  const label = picked.length === 0
    ? placeholder
    : multiple
      ? `${picked.length} ${picked.length === 1 ? (noun?.[0] ?? tr("item")) : (noun?.[1] ?? tr("items"))} ${tr("selected")}`
      : picked[0].name;

  return (
    <div ref={box} className="relative">
      {multiple && picked.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {picked.map((o) => (
            <span key={o.id} className="inline-flex items-center gap-1 rounded-full bg-pri/10 py-1 pl-3 pr-1 text-sm font-semibold text-pri">
              {o.name}
              <button type="button" disabled={disabled} aria-label={`${tr("Remove")} ${o.name}`} onClick={() => onChange(value.filter((v) => v !== o.id))}
                className="grid h-5 w-5 place-items-center rounded-full hover:bg-pri/20">×</button>
            </span>
          ))}
        </div>
      )}
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => { setOpen(!open); setQ(""); setHi(0); }}
        className="input flex items-center justify-between text-left"
      >
        <span className={`truncate ${picked.length ? "" : "text-mut"}`}>{label}</span>
        <span aria-hidden className="ml-2 text-mut">▾</span>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-line bg-bg shadow-lg">
          <div className="border-b border-line p-2">
            <input
              autoFocus
              className="input"
              placeholder={tr("Search…")}
              aria-label={tr("Search")}
              value={q}
              onChange={(e) => { setQ(e.target.value); setHi(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, shown.length - 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
                else if (e.key === "Enter") { e.preventDefault(); if (shown[hi]) choose(shown[hi]); }
                else if (e.key === "Escape") setOpen(false);
              }}
            />
          </div>
          <ul ref={list} id={id} role="listbox" aria-multiselectable={multiple} className="max-h-72 overflow-y-auto p-1">
            {shown.map((o, i) => {
              const on = value.includes(o.id);
              return (
                <li key={o.id} role="option" aria-selected={on}
                  onMouseEnter={() => setHi(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(o)}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ${i === hi ? "bg-card" : ""}`}>
                  <span className={`grid h-4 w-4 flex-none place-items-center rounded ${multiple ? "border" : ""} ${on ? "border-pri bg-pri text-white" : "border-line"} text-[10px]`}>{on ? "✓" : ""}</span>
                  <span className={on ? "font-semibold" : ""}>{o.name}</span>
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-3 py-2 text-sm text-mut">{options.length ? tr("Nothing matches.") : (emptyText ?? tr("Nothing to choose yet."))}</li>}
          </ul>
          {multiple && (
            <div className="flex items-center justify-between border-t border-line px-3 py-2 text-xs text-mut">
              <span>{picked.length} {tr("selected")}</span>
              <button type="button" className="font-semibold text-pri" onClick={() => setOpen(false)}>{tr("Done")}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
