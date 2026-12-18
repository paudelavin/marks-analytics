"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";
import { useT } from "@/lib/i18n/client";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const t = useT();
  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      <div>
        <label className="label" htmlFor="email">{t("Email")}</label>
        <input className="input" id="email" name="email" type="email" autoComplete="username" required defaultValue={state.email} />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label className="label" htmlFor="password">{t("Password")}</label>
          <a href="/forgot-password" className="text-sm font-semibold text-pri hover:underline">{t("Forgot password?")}</a>
        </div>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{t(state.error)}</p>
      )}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? t("Logging in…") : t("Log in")}
      </button>
    </form>
  );
}
