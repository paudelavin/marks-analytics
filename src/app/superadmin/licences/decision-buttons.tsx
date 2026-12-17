"use client";

import { useState, useTransition } from "react";
import { approveRequest, cancelLicences, rejectRequest } from "./actions";

export function RequestDecision({ requestId }: { requestId: string }) {
  const [mode, setMode] = useState<"idle" | "reject">("idle");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Something went wrong.");
    });

  if (mode === "reject")
    return (
      <div className="w-full space-y-2">
        <input className="input" placeholder="Reason (optional, shown to the account)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setMode("idle")}>Back</button>
          <button className="btn-danger" disabled={pending} onClick={() => run(() => rejectRequest(requestId, reason))}>Confirm reject</button>
        </div>
        {error && <p className="text-sm text-acc">{error}</p>}
      </div>
    );
  return (
    <div className="flex items-center gap-2">
      <button className="btn-primary" disabled={pending} onClick={() => run(() => approveRequest(requestId))}>{pending ? "Saving…" : "Approve"}</button>
      <button className="btn-ghost text-acc" disabled={pending} onClick={() => setMode("reject")}>Reject</button>
      {error && <p className="text-sm text-acc">{error}</p>}
    </div>
  );
}

/** Cancel flow: pick a grade (or all) when there are several, confirm, then a required reason. */
export function CancelLicence({ accountName, licences }: { accountName: string; licences: { id: string; grade: string }[] }) {
  const [step, setStep] = useState<"idle" | "pick" | "confirm" | "reason">("idle");
  const [ids, setIds] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const begin = () => {
    setError(null);
    if (licences.length > 1) setStep("pick");
    else { setIds([licences[0].id]); setStep("confirm"); }
  };
  if (step === "idle") return <button className="btn-ghost text-acc" onClick={begin}>Cancel licence</button>;

  return (
    <div className="w-full rounded-lg border border-acc/40 bg-acc/5 p-3 text-sm">
      {step === "pick" && (
        <div className="space-y-2">
          <p className="font-semibold">Which licence do you want to cancel?</p>
          <div className="flex flex-wrap gap-2">
            {licences.map((l) => (
              <button key={l.id} className="btn-ghost bg-bg" onClick={() => { setIds([l.id]); setStep("confirm"); }}>Cancel {l.grade} only</button>
            ))}
            <button className="btn-ghost bg-bg" onClick={() => { setIds(licences.map((l) => l.id)); setStep("confirm"); }}>Cancel all active licences</button>
          </div>
          <button className="text-mut underline" onClick={() => setStep("idle")}>Back</button>
        </div>
      )}
      {step === "confirm" && (
        <div className="space-y-2">
          <p className="font-semibold">Are you sure you want to cancel {accountName}&apos;s licence ({licences.filter((l) => ids.includes(l.id)).map((l) => l.grade).join(", ")})?</p>
          <p className="text-mut">Their data and past reports stay. They won&apos;t be able to run new exams in that grade.</p>
          <div className="flex gap-2">
            <button className="btn-ghost bg-bg" onClick={() => setStep("idle")}>No</button>
            <button className="btn-danger" onClick={() => setStep("reason")}>Yes, continue</button>
          </div>
        </div>
      )}
      {step === "reason" && (
        <div className="space-y-2">
          <label className="label" htmlFor="reason">Reason (required, shown to the account)</label>
          <input id="reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
          {error && <p className="text-acc">{error}</p>}
          <div className="flex gap-2">
            <button className="btn-ghost bg-bg" onClick={() => setStep("idle")}>Back</button>
            <button
              className="btn-danger"
              disabled={pending}
              onClick={() => start(async () => {
                const r = await cancelLicences(ids, reason);
                if (r.ok) setStep("idle"); else setError(r.error);
              })}
            >
              {pending ? "Cancelling…" : "Cancel licence"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
