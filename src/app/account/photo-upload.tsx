"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { removeMyPhoto, removeOrgLogo, saveReportName, setEmailStudents, uploadMyPhoto, uploadOrgLogo, type PhotoResult } from "./photo-actions";

/** Shrinks an image in the browser so the stored copy is small (longest side `max` px). */
async function shrink(file: File, max: number, keepAlpha: boolean): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d")!;
  if (!keepAlpha) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const type = keepAlpha ? "image/png" : "image/jpeg";
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("resize failed"))), type, 0.88));
}

/** Upload, change or remove a profile photo (`user`) or the account's report logo (`org`). */
export function PhotoUpload({ kind, current, fallback }: { kind: "user" | "org"; current: string | null; fallback: string }) {
  const t = useT();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const round = kind === "user";

  function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) { setError(t("Use a JPG, PNG or WebP image.")); return; }
    start(async () => {
      try {
        const blob = await shrink(file, round ? 400 : 600, !round);
        const fd = new FormData();
        fd.set("file", new File([blob], round ? "photo.jpg" : "logo.png", { type: blob.type }));
        const res = await (round ? uploadMyPhoto(fd) : uploadOrgLogo(fd));
        if (!res.ok) setError(t(res.error ?? "Something went wrong. Please try again."));
        router.refresh();
      } catch {
        setError(t("That image couldn't be read. Try a JPG or PNG."));
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  function remove() {
    setError(null);
    start(async () => {
      const res = await (round ? removeMyPhoto() : removeOrgLogo());
      if (!res.ok) setError(t(res.error ?? "Something went wrong. Please try again."));
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className={`flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden border border-line bg-card text-2xl font-bold text-mut ${round ? "rounded-full" : "rounded-xl"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {current ? <img src={current} alt="" className={`h-full w-full ${round ? "object-cover" : "object-contain p-1"}`} /> : fallback}
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={pending} onClick={() => input.current?.click()}>
            {pending ? t("Saving…") : current ? (round ? t("Change photo") : t("Change logo")) : (round ? t("Upload photo") : t("Upload logo"))}
          </button>
          {current && <button type="button" className="btn-ghost" disabled={pending} onClick={remove}>{t("Remove")}</button>}
        </div>
        <p className="text-xs text-mut">{t("JPG, PNG or WebP. It is resized automatically.")}</p>
        {error && <p role="alert" className="text-sm text-acc">{error}</p>}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

/** The name printed at the top of the account's reports (blank = the account name). */
export function ReportNameForm({ initial, placeholder }: { initial: string; placeholder: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<PhotoResult | null, FormData>(saveReportName, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <div className="min-w-64 flex-1">
        <label className="label" htmlFor="reportName">{t("Name on reports")}</label>
        <input id="reportName" name="reportName" defaultValue={initial} placeholder={placeholder} maxLength={120} className="input" />
      </div>
      <button className="btn-primary" disabled={pending}>{pending ? t("Saving…") : t("Save")}</button>
      {state?.ok && <p role="status" className="w-full text-sm text-b4">{t("Saved.")}</p>}
      {state?.error && <p role="alert" className="w-full text-sm text-acc">{t(state.error)}</p>}
    </form>
  );
}

/** "Email students when their reports are published" switch for the account owner. */
export function EmailStudentsSwitch({ initial }: { initial: boolean }) {
  const t = useT();
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" className="mt-1 h-4 w-4" checked={on} disabled={pending}
        onChange={(e) => { const v = e.target.checked; setOn(v); start(async () => { const r = await setEmailStudents(v); if (!r.ok) setOn(!v); }); }} />
      <span>
        <b>{t("Email students when their reports are published")}</b>
        <span className="block text-mut">{t("Turn this off if your students' email addresses are made up. They still see the report and a notification in Ankada.")}</span>
      </span>
    </label>
  );
}
