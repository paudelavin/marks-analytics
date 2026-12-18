"use client";

import { useEffect, useRef, useState } from "react";

export type DepOption = {
  v: string;
  t: string;
  /** Shorter text used once every parent field has a value (e.g. the subject without its grade). */
  short?: string;
  /** For each parent field, the values this option belongs to. */
  p: Record<string, string[]>;
};

/**
 * A filter drop-down whose options follow other fields of the same form as soon as they change,
 * e.g. Subject shows only Grade 10's subjects once Grade 10 is picked, before pressing Apply.
 */
export function DependentSelect({ id, name, on, value, options, all, className = "input" }: {
  id: string; name: string; on: string[]; value: string; options: DepOption[]; all: string; className?: string;
}) {
  const ref = useRef<HTMLSelectElement>(null);
  const [parents, setParents] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const read = () => setParents(Object.fromEntries(on.map((k) => {
      const el = form.elements.namedItem(k);
      return [k, el instanceof HTMLSelectElement || el instanceof HTMLInputElement ? el.value : ""];
    })));
    read();
    const onChange = (e: Event) => { const n = (e.target as HTMLSelectElement | null)?.name; if (n && on.includes(n)) read(); };
    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, [on]);

  // Before hydration, keep the server's list so the page renders the same.
  const fits = (o: DepOption) => !parents || on.every((k) => !parents[k] || (o.p[k] ?? []).includes(parents[k]));
  const shown = options.filter(fits);
  const allSet = !!parents && on.every((k) => parents[k]);

  useEffect(() => {
    const el = ref.current;
    if (el && el.value && !shown.some((o) => o.v === el.value)) el.value = "";
  });

  return (
    <select ref={ref} id={id} name={name} defaultValue={value} className={className}>
      <option value="">{all}</option>
      {shown.map((o) => <option key={o.v} value={o.v}>{allSet && o.short ? o.short : o.t}</option>)}
    </select>
  );
}
