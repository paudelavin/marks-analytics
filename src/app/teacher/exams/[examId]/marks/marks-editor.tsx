"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/dialogs";
import { fmt, parseCell } from "@/lib/exam-format";
import { readMarksFile, saveMarks } from "../../actions";

type Student = { id: string; name: string; rollNo: string; code: string; section: string };
type Question = { id: string; label: string; fullMarks: number };

export function MarksEditor({ examId, students, questions, initial, disabled }: {
  examId: string;
  students: Student[];
  questions: Question[];
  initial: Record<string, string>;
  disabled: boolean;
}) {
  const [cells, setCells] = useState(initial);
  const [tab, setTab] = useState<"upload" | "manual">(Object.keys(initial).length ? "manual" : "upload");
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; notes?: string[] } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const [check, setCheck] = useState<null | "list" | "confirm">(null);

  const k = (s: string, q: string) => `${s}:${q}`;
  const raw = (s: string, q: string) => cells[k(s, q)] ?? "";
  const absent = (s: string) => questions.some((q) => raw(s, q.id).trim() === "*");
  const totalFm = questions.reduce((a, q) => a + q.fullMarks, 0);
  const filled = students.reduce((a, s) => a + (absent(s.id) ? questions.length : questions.filter((q) => raw(s.id, q.id).trim()).length), 0);
  const cellsTotal = students.length * questions.length;
  const errors = students.reduce((a, s) => a + questions.filter((q) => parseCell(raw(s.id, q.id), q.fullMarks).kind === "ERROR").length, 0);

  const setCell = (s: string, q: string, v: string) => {
    setDirty(true);
    setMsg(null);
    setCells((c) => {
      const next = { ...c };
      if (v.trim() === "*") for (const x of questions) next[k(s, x.id)] = "*"; // * fills the whole row
      else if ((c[k(s, q)] ?? "").trim() === "*") { for (const x of questions) next[k(s, x.id)] = ""; next[k(s, q)] = v; } // leaving absent clears the row
      else next[k(s, q)] = v;
      return next;
    });
  };

  const obtained = (s: string) =>
    questions.reduce((a, q) => { const c = parseCell(raw(s, q.id), q.fullMarks); return a + (c.kind === "SCORE" ? c.value : 0); }, 0);

  // Blank cells per student (absent students have none: their whole row is *).
  const missing = students
    .filter((s) => !absent(s.id))
    .map((s) => ({ s, qs: questions.filter((q) => !raw(s.id, q.id).trim()) }))
    .filter((x) => x.qs.length);
  const reportsUrl = `/teacher/exams/${examId}/report`;

  const save = (source = cells, after?: () => void) =>
    start(async () => {
      const r = await saveMarks(examId, students.flatMap((s) => questions.map((q) => ({ studentId: s.id, questionId: q.id, raw: source[k(s.id, q.id)] ?? "" }))));
      if (r.ok && after) { setDirty(false); after(); return; }
      if (r.ok) {
        setDirty(false);
        setMsg({ ok: true, text: r.filled === r.total ? "Marks saved. Every cell is filled, so the exam is ready for reports." : `Marks saved. ${r.total - r.filled} cell${r.total - r.filled === 1 ? " is" : "s are"} still blank.` });
      } else { setCheck(null); setMsg({ ok: false, text: r.error }); }
    });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        <div className="rounded-xl bg-pri p-3 text-white"><small className="block text-white/80">Total full marks</small><b className="text-2xl">{fmt(totalFm)}</b></div>
        <div className="card p-3"><small className="block text-mut">Questions</small><b className="text-2xl">{questions.length}</b></div>
        <div className="card p-3"><small className="block text-mut">Students</small><b className="text-2xl">{students.length}</b></div>
        <div className="card p-3"><small className="block text-mut">Absent</small><b className="text-2xl">{students.filter((s) => absent(s.id)).length}</b></div>
      </div>
      <div className="rounded-xl border border-b2/40 bg-b2/10 p-4 text-sm">
        <b>Please follow these instructions when entering marks:</b>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          <li><b>N/A</b> if the student did not attempt or missed a question.</li>
          <li><b>*</b> in every question if the student did not sit the exam or was absent. Typing * in one cell fills the whole row.</li>
          <li><b>0</b> for a question that was attempted but scored zero.</li>
        </ul>
      </div>
      <div className="flex gap-1 border-b border-line" role="tablist">
        {(["upload", "manual"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === t ? "border-pri text-pri" : "border-transparent text-mut"}`}>
            {t === "upload" ? "Upload marks" : "Manual entry"}
          </button>
        ))}
      </div>

      {tab === "upload" ? (
        <div className="card space-y-4 p-5">
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Download the marks sheet. It lists these {students.length} students, one column per question{Object.keys(cells).length ? ", with the marks saved so far" : ""}.</li>
            <li>Fill it in Excel or Google Sheets using a mark, N/A, * or 0. Don&apos;t change the Student ID column.</li>
            <li>Upload it here (.xlsx or .csv). The marks appear in the grid so you can check them, then press Save marks.</li>
          </ol>
          <div className="flex flex-wrap items-center gap-3">
            <a className="btn-ghost" href={`/api/exams/${examId}/marks-template`}>Download marks sheet (.xlsx)</a>
            <label className={`btn-primary cursor-pointer ${disabled ? "pointer-events-none opacity-50" : ""}`}>
              {pending ? "Reading…" : "Upload filled sheet"}
              <input type="file" accept=".xlsx,.csv" className="sr-only" disabled={disabled} onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                const f = new FormData();
                f.set("file", file);
                start(async () => {
                  const r = await readMarksFile(examId, f);
                  if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
                  // A * anywhere in a row means absent for the whole exam: fill the row with *.
                  const absentRows = new Set(r.cells.filter((x) => String(x.raw).trim() === "*").map((x) => x.studentId));
                  const mixed = students.filter((s) => absentRows.has(s.id) && r.cells.some((x) => x.studentId === s.id && String(x.raw).trim() && String(x.raw).trim() !== "*"));
                  setCells((c) => {
                    const next = { ...c };
                    for (const x of r.cells) next[k(x.studentId, x.questionId)] = x.raw;
                    for (const sid of absentRows) for (const q of questions) next[k(sid, q.id)] = "*";
                    return next;
                  });
                  setDirty(true);
                  setTab("manual");
                  const n = new Set(r.cells.map((x) => x.studentId)).size;
                  const notes = [...(r.notes ?? []), ...mixed.map((s) => `${s.name} had * in some questions and marks in others, so the whole row is now * (absent). If they sat the exam, remove the * and enter their marks.`)];
                  setMsg({ ok: true, text: `Loaded marks for ${n} student${n === 1 ? "" : "s"} from ${file.name}. Check them below, then press Save marks.`, notes });
                });
              }} />
            </label>
          </div>
        </div>
      ) : (
        <div className="overflow-auto rounded-xl border border-line" style={{ maxHeight: "70vh" }}>
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10 bg-card">
              <tr>
                <th className="sticky left-0 z-20 bg-card px-3 py-2 text-left">Question number</th>
                {questions.map((q) => <th key={q.id} className="px-1 py-2 text-center whitespace-nowrap">Q ({q.label})</th>)}
                <th className="px-3 py-2">Total</th>
              </tr>
              <tr className="border-b border-line">
                <th className="sticky left-0 z-20 bg-card px-3 py-1 text-left font-normal text-mut">Full marks</th>
                {questions.map((q) => <th key={q.id} className="px-1 py-1 text-center font-normal text-mut">{fmt(q.fullMarks)}</th>)}
                <th className="px-3 py-1 font-normal text-mut">{fmt(totalFm)}</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const ab = absent(s.id);
                return (
                  <tr key={s.id} className={`border-t border-line ${ab ? "bg-b0/10" : ""}`}>
                    <td className="sticky left-0 z-10 min-w-52 bg-bg px-3 py-1.5">
                      <b className="block">{s.name}</b>
                      <small className="text-mut">ID: {s.code} | Roll: {s.rollNo} | Sec {s.section}</small>
                    </td>
                    {questions.map((q) => {
                      const v = raw(s.id, q.id);
                      const c = parseCell(v, q.fullMarks);
                      return (
                        <td key={q.id} className="px-1 py-1">
                          <input
                            value={v}
                            disabled={disabled}
                            onChange={(e) => setCell(s.id, q.id, e.target.value)}
                            placeholder="-"
                            inputMode="decimal"
                            autoComplete="off"
                            title={c.kind === "ERROR" ? c.error : undefined}
                            aria-invalid={c.kind === "ERROR"}
                            aria-label={`${s.name}, question ${q.label}, out of ${fmt(q.fullMarks)}`}
                            className={`w-14 rounded-md border px-1 py-1 text-center outline-none focus:ring-2 focus:ring-pri/30 ${
                              c.kind === "ERROR" ? "border-acc bg-acc/10 text-acc" : c.kind === "NA" || c.kind === "ABSENT" ? "border-line bg-card text-mut" : "border-line bg-bg"}`}
                          />
                        </td>
                      );
                    })}
                    <td className="px-3 py-1.5 text-center font-semibold whitespace-nowrap">{ab ? "Absent" : `${fmt(obtained(s.id))} / ${fmt(totalFm)}`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {msg && (
        <div role={msg.ok ? "status" : "alert"} className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-b4/10 text-b4" : "bg-acc/10 text-acc"}`}>
          {msg.text}
          {msg.notes?.length ? <ul className="mt-1 list-disc pl-5 text-mut">{msg.notes.map((n) => <li key={n}>{n}</li>)}</ul> : null}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          <b>{filled}</b> of {cellsTotal} cells filled
          {errors > 0 && <span className="text-acc"> · {errors} not allowed</span>}
          {filled < cellsTotal ? <span className="text-b2"> · {cellsTotal - filled} blank</span> : <span className="text-b4"> · ready for reports</span>}
          {dirty && <span className="text-mut"> · unsaved changes</span>}
        </p>
        <span className="flex gap-2">
          <button className="btn-ghost" disabled={disabled || pending || errors > 0} onClick={() => save()}>{pending ? "Saving…" : "Save marks"}</button>
          <button className="btn-primary" disabled={pending || errors > 0 || (disabled && dirty)} onClick={() => {
            if (missing.length && !disabled) setCheck("list");
            else if (dirty) save(cells, () => router.push(reportsUrl));
            else router.push(reportsUrl);
          }}>Continue to reports →</button>
        </span>
      </div>

      {check === "list" && (
        <Modal title="Some marks are missing" onClose={() => setCheck(null)}>
          <p className="text-sm text-mut">These students have no mark for some questions:</p>
          <ul className="mt-2 max-h-72 space-y-1 overflow-auto rounded-lg border border-line p-3 text-sm">
            {missing.map(({ s, qs }) => (
              <li key={s.id}><b>{s.name}</b> <span className="text-mut">(Roll {s.rollNo})</span> has missing marks for {qs.map((q) => `Q${q.label}`).join(", ")}</li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => { setCheck(null); setTab("manual"); }}>Go back and fill them</button>
            <button className="btn-primary" onClick={() => setCheck("confirm")}>Proceed</button>
          </div>
        </Modal>
      )}
      {check === "confirm" && (
        <Modal title="Count missing marks as 0?" onClose={() => setCheck(null)}>
          <p className="text-sm">Missing marks will be counted as <b>0</b>. {missing.reduce((a, x) => a + x.qs.length, 0)} blank cell(s) will be filled with 0 and saved. Do you still want to proceed?</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setCheck(null)}>No, go back</button>
            <button className="btn-primary" disabled={pending} onClick={() => {
              const next = { ...cells };
              for (const { s, qs } of missing) for (const q of qs) next[k(s.id, q.id)] = "0";
              setCells(next);
              save(next, () => { setCheck(null); router.push(reportsUrl); });
            }}>{pending ? "Saving…" : "Yes, fill with 0 and continue"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
