"use client";

import { useState, useTransition } from "react";
import { setUsesChapters } from "../../actions";

/** "Tag questions by chapter" on/off for one subject. */
export function ChaptersSwitch({ subjectId, on }: { subjectId: string; on: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mb-5 rounded-xl border border-line p-3 text-sm">
      <label className="flex cursor-pointer items-center gap-2 font-semibold">
        <input
          type="checkbox"
          className="h-4 w-4"
          checked={on}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            start(async () => {
              const r = await setUsesChapters(subjectId, next);
              setError(r.ok ? null : r.error);
            });
          }}
        />
        Teachers tag questions by chapter and subchapter
      </label>
      <p className="mt-1 text-mut">
        {on
          ? "Chapter is required when setting up each question, and reports show chapter-wise results."
          : "Skill-based subject: teachers don't see chapter or subchapter, and reports leave chapters out. Question types act as the skills."}
      </p>
      {error && <p role="alert" className="mt-1 text-acc">{error}</p>}
    </div>
  );
}
