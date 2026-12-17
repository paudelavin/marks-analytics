"use client";

import { useState, useTransition } from "react";
import { setSubjectTag, type SubjectTag } from "../../actions";

const ITEMS: { tag: SubjectTag; label: string }[] = [
  { tag: "usesChapters", label: "Chapters & subchapters" },
  { tag: "usesDemands", label: "Question demands" },
  { tag: "usesTypes", label: "Question types" },
];

/** Per-subject on/off switches for the tags teachers use. Off = hidden in exam set-up and left out of reports. */
export function TagSwitches({ subjectId, flags: initial }: { subjectId: string; flags: Record<SubjectTag, boolean> }) {
  const [flags, setFlags] = useState(initial);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mb-5 rounded-xl border border-line p-4 text-sm">
      <b className="block">Used in exams and reports</b>
      <p className="mb-3 text-mut">Switch off what this subject doesn&apos;t use. Switched-off parts are hidden when teachers set up questions and left out of reports. Nothing is deleted here.</p>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {ITEMS.map(({ tag, label }) => (
          <label key={tag} className="flex cursor-pointer items-center gap-2 font-semibold">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={flags[tag]}
              disabled={pending}
              onChange={(e) => {
                const on = e.target.checked;
                setFlags((f) => ({ ...f, [tag]: on }));
                start(async () => {
                  const r = await setSubjectTag(subjectId, tag, on);
                  setError(r.ok ? null : r.error);
                  if (!r.ok) setFlags((f) => ({ ...f, [tag]: !on }));
                });
              }}
            />
            {label}
            <span className={`rounded-full px-2 py-0.5 text-xs ${flags[tag] ? "bg-b4/15 text-b4" : "bg-b0/15 text-b0"}`}>{flags[tag] ? "On" : "Off"}</span>
          </label>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-acc">{error}</p>}
    </div>
  );
}
