"use client";

import { useMemo, useState, useTransition } from "react";
import type { TeachingScope } from "@/lib/exams";
import { MAX_PAPER_BYTES } from "@/lib/exam-format";
import { saveDetails } from "./actions";

const LICENCE_ENDED =
  "Your licence for this grade has expired or been cancelled. Please contact your admin for renewal or activation.";

type Initial = {
  examId: string;
  title: string;
  examDate: string;
  gradeId: string;
  subjectId: string;
  sectionIds: string[];
  mode: "section" | "students";
  studentIds: string[];
  paperName: string | null;
};

export function DetailsForm({ scope, initial }: { scope: TeachingScope; initial?: Initial }) {
  const firstActive = scope.find((g) => g.active) ?? scope[0];
  const [gradeId, setGradeId] = useState(initial?.gradeId ?? firstActive?.id ?? "");
  const grade = scope.find((g) => g.id === gradeId);
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? grade?.subjects[0]?.id ?? "");
  const [sectionIds, setSectionIds] = useState<string[]>(initial?.sectionIds ?? (grade?.sections.length === 1 ? [grade.sections[0].id] : []));
  const [mode, setMode] = useState<"section" | "students">(initial?.mode ?? "section");
  const [picked, setPicked] = useState<string[]>(initial?.studentIds ?? []);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const chosen = useMemo(() => grade?.sections.filter((s) => sectionIds.includes(s.id)) ?? [], [grade, sectionIds]);
  const count = mode === "section" ? chosen.reduce((n, s) => n + s.students.length, 0) : chosen.flatMap((s) => s.students).filter((s) => picked.includes(s.id)).length;

  if (!scope.length) {
    return (
      <div className="card p-6 text-sm">
        <p className="font-semibold">You have no classes to set an exam for yet.</p>
        <p className="mt-1 text-mut">A licensed grade with at least one section and a subject you teach is needed. School teachers get these from their school&apos;s Teachers page; independent teachers create sections under Classes &amp; students.</p>
      </div>
    );
  }

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        const f = new FormData(e.currentTarget);
        const file = f.get("paper");
        if (file instanceof File && file.size > MAX_PAPER_BYTES) {
          setError("The paper is larger than 4 MB. Please upload a smaller file or a compressed PDF.");
          return;
        }
        start(async () => {
          const r = await saveDetails(initial?.examId ?? null, f);
          if (r && !r.ok) setError(r.error);
        });
      }}
    >
      {grade && !grade.active && (
        <p role="alert" className="rounded-lg border border-b2/40 bg-b2/10 px-4 py-3 text-sm font-medium">{LICENCE_ENDED}</p>
      )}
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="card grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="gradeId">Grade *</label>
            <select
              id="gradeId" name="gradeId" className="input" value={gradeId}
              onChange={(e) => {
                const g = scope.find((x) => x.id === e.target.value);
                setGradeId(e.target.value);
                setSubjectId(g?.subjects[0]?.id ?? "");
                setSectionIds(g?.sections.length === 1 ? [g.sections[0].id] : []);
                setPicked([]);
              }}
            >
              {scope.map((g) => <option key={g.id} value={g.id}>{g.name}{g.active ? "" : " (licence ended)"}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="subjectId">Subject *</label>
            <select id="subjectId" name="subjectId" className="input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {grade?.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="label">Sections * <span className="font-normal text-mut">only the sections you teach</span></legend>
            <div className="flex flex-wrap gap-2">
              {grade?.sections.map((s) => (
                <label key={s.id} className={`flex min-w-36 flex-1 cursor-pointer flex-col rounded-lg border px-3 py-2 ${sectionIds.includes(s.id) ? "border-pri bg-pri/5" : "border-line bg-bg"}`}>
                  <span className="flex items-center gap-2 font-semibold">
                    <input type="checkbox" name="sectionIds" value={s.id} checked={sectionIds.includes(s.id)} onChange={() => setSectionIds(toggle(sectionIds, s.id))} />
                    Section {s.name}
                  </span>
                  <small className="text-mut">{s.students.length} student{s.students.length === 1 ? "" : "s"}</small>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="sm:col-span-2">
            <legend className="label">Assign to *</legend>
            <div className="flex flex-wrap gap-2">
              {(["section", "students"] as const).map((m) => (
                <label key={m} className={`flex min-w-36 flex-1 cursor-pointer flex-col rounded-lg border px-3 py-2 ${mode === m ? "border-pri bg-pri/5" : "border-line bg-bg"}`}>
                  <span className="flex items-center gap-2 font-semibold">
                    <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
                    {m === "section" ? `Whole section${sectionIds.length > 1 ? "s" : ""}` : "Chosen students"}
                  </span>
                  <small className="text-mut">{m === "section" ? "Every student" : "Pick names"}</small>
                </label>
              ))}
            </div>
            {mode === "students" && chosen.map((s) => (
              <div key={s.id} className="mt-3">
                <p className="text-sm font-semibold">Section {s.name}</p>
                <div className="mt-1 grid max-h-56 gap-1 overflow-y-auto rounded-lg border border-line bg-bg p-2 sm:grid-cols-2">
                  {s.students.map((st) => (
                    <label key={st.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="studentIds" value={st.id} checked={picked.includes(st.id)} onChange={() => setPicked(toggle(picked, st.id))} />
                      {st.name} <small className="text-mut">Roll {st.rollNo}</small>
                    </label>
                  ))}
                  {!s.students.length && <p className="text-sm text-mut">No students in this section yet.</p>}
                </div>
              </div>
            ))}
            <p className="mt-2 text-sm text-mut">
              Assigned to <b className="text-ink">{count}</b> student{count === 1 ? "" : "s"} in {chosen.length ? chosen.map((s) => `Section ${s.name}`).join(" and ") : "no section yet"}.
            </p>
          </fieldset>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="title">Exam name *</label>
            <input id="title" name="title" className="input" required maxLength={120} defaultValue={initial?.title} placeholder="e.g. First terminal examination" />
          </div>
          <div>
            <label className="label" htmlFor="examDate">Exam date</label>
            <input id="examDate" name="examDate" type="date" className="input" defaultValue={initial?.examDate} />
          </div>
        </div>
        <label className="card flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 border-dashed p-5 text-center hover:border-pri" htmlFor="paper">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-pri" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M12 18v-6M9 15l3-3 3 3" /></svg>
          <input id="paper" name="paper" type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
          {fileName ? (
            <span><b>{fileName}</b><br /><small className="text-mut">Click to choose another file</small></span>
          ) : initial?.paperName ? (
            <span><b>{initial.paperName}</b><br /><small className="text-mut">Uploaded · click to replace</small></span>
          ) : (
            <span><b>Question paper *</b><br /><small className="text-mut">Click to choose a PDF or photo (JPG, PNG), up to 4 MB. Students see it in their profile, view only.</small></span>
          )}
        </label>
      </div>
      {error && <p role="alert" className="rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{error}</p>}
      <div className="flex justify-end">
        <button className="btn-primary" disabled={pending || (grade && !grade.active)}>{pending ? "Saving…" : "Save and continue to numbering"}</button>
      </div>
    </form>
  );
}
