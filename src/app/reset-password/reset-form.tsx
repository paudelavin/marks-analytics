"use client";

import { useActionState } from "react";
import { resetWithToken, type ResetState } from "@/app/forgot-password/actions";
import { useT } from "@/lib/i18n/client";

export function ResetForm({ token }: { token: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<ResetState, FormData>(resetWithToken, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label className="label" htmlFor="password">{t("New password (8+ characters)")}</label>
        <input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <div>
        <label className="label" htmlFor="confirm">{t("Type it again")}</label>
        <input className="input" id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      {state.error && <p role="alert" className="rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{t(state.error)}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? t("Saving…") : t("Save new password")}</button>
    </form>
  );
}
