"use client";

import { useState, useTransition } from "react";
import { requestLicence } from "./licence-actions";
import { useT } from "@/lib/i18n/client";

type GradeOption = { id: string; name: string; canRequest: boolean; note?: string };

export function RequestLicence({ grades, highlight }: { grades: GradeOption[]; highlight?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [months, setMonths] = useState(12);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <div>
        <button className={highlight ? "btn-danger px-5 py-3 text-base" : "btn-primary"} onClick={() => { setOpen(true); setDone(false); }}>
          {t("Request licence")}
        </button>
        {done && <p className="mt-2 text-sm font-semibold text-b4">{t("Request sent. You'll get a notification when the superadmin decides.")}</p>}
      </div>
    );
  }
  return (
    <div className="card bg-bg p-5">
      <h3 className="text-lg font-bold">{t("Request a licence")}</h3>
      <p className="mb-4 text-sm text-mut">{t("Pick the grades you want to use. The licence starts on the day it's approved.")}</p>
      <fieldset className="mb-4">
        <legend className="label">{t("Grades")}</legend>
        <div className="flex flex-wrap gap-2">
          {grades.map((g) => (
            <label key={g.id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${g.canRequest ? "cursor-pointer border-line" : "border-line opacity-50"}`}>
              <input
                type="checkbox"
                disabled={!g.canRequest}
                checked={picked.includes(g.id)}
                onChange={(e) => setPicked((p) => (e.target.checked ? [...p, g.id] : p.filter((x) => x !== g.id)))}
              />
              {g.name}
              {g.note && <span className="text-xs text-mut">({t(g.note)})</span>}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="label" htmlFor="months">{t("Duration")}</label>
      <select id="months" className="input mb-4 max-w-48" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
        <option value={1}>{t("{n} months", { n: 1 })}</option>
        <option value={3}>{t("{n} months", { n: 3 })}</option>
        <option value={6}>{t("{n} months", { n: 6 })}</option>
        <option value={12}>{t("{n} months", { n: 12 })}</option>
      </select>
      {error && <p role="alert" className="mb-3 text-sm text-acc">{t(error)}</p>}
      <div className="flex gap-2">
        <button className="btn-ghost" onClick={() => setOpen(false)}>{t("Cancel")}</button>
        <button
          className="btn-primary"
          disabled={pending || picked.length === 0}
          onClick={() =>
            start(async () => {
              const res = await requestLicence({ gradeIds: picked, durationMonths: months });
              if (res.ok) { setOpen(false); setPicked([]); setError(null); setDone(true); }
              else setError(res.error);
            })
          }
        >
          {pending ? t("Sending…") : t("Send request")}
        </button>
      </div>
    </div>
  );
}
