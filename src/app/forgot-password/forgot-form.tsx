"use client";

import { useActionState } from "react";
import { requestReset, type ForgotState } from "./actions";
import { useT } from "@/lib/i18n/client";

export function ForgotForm() {
  const t = useT();
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestReset, {});
  if (state.sent) {
    return (
      <p role="status" className="rounded-lg bg-b4/10 px-3 py-3 text-sm">
        {t("If that email has an account, a reset link is on its way. Check your inbox (and spam folder). The link works for 60 minutes.")}
      </p>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="email">{t("Email of your account")}</label>
        <input className="input" id="email" name="email" type="email" autoComplete="username" required />
      </div>
      {state.error && <p role="alert" className="rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{t(state.error)}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? t("Sending…") : t("Email me a reset link")}</button>
    </form>
  );
}
