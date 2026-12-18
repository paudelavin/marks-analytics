"use client";

import { useActionState } from "react";
import { signup, type SignupState } from "./actions";
import { useT } from "@/lib/i18n/client";
import Link from "next/link";

function Field({ name, label, type = "text", placeholder, autoComplete, required = true, defaultValue }: {
  name: string; label: string; type?: string; placeholder?: string; autoComplete?: string; required?: boolean; defaultValue?: string;
}) {
  const t = useT();
  return (
    <div>
      <label className="label" htmlFor={name}>{t(label)}{!required && <span className="font-normal text-mut"> ({t("optional")})</span>}</label>
      <input className="input" id={name} name={name} type={type} placeholder={placeholder && t(placeholder)} autoComplete={autoComplete} required={required} defaultValue={defaultValue} />
    </div>
  );
}

export function SignupForm({ as }: { as: "school" | "teacher" }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(signup, {});
  const v = state.values ?? {};
  const t = useT();
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="as" value={as} />
      {as === "school" ? (
        <>
          <Field name="name" label="School name" placeholder="e.g. Shree Saraswati Secondary School" autoComplete="organization" defaultValue={v.name} />
          <Field name="place" label="Address" placeholder="City or district" autoComplete="address-level2" defaultValue={v.place} />
          <Field name="contactPerson" label="Contact person" placeholder="Principal or coordinator" autoComplete="name" defaultValue={v.contactPerson} />
        </>
      ) : (
        <>
          <Field name="name" label="Full name" autoComplete="name" defaultValue={v.name} />
          <Field name="place" label="City or district" required={false} autoComplete="address-level2" defaultValue={v.place} />
        </>
      )}
      <Field name="phone" label="Phone" type="tel" autoComplete="tel" required={false} defaultValue={v.phone} />
      <Field name="email" label="Email" type="email" autoComplete="email" defaultValue={v.email} />
      <Field name="password" label="Password" type="password" placeholder="At least 8 characters" autoComplete="new-password" />
      <Field name="confirm" label="Confirm password" type="password" autoComplete="new-password" />
      {state.error && <p role="alert" className="rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{t(state.error)}</p>}
      <p className="text-xs text-mut">{t("By creating an account, you agree to our")} <Link href="/terms" target="_blank" className="font-semibold text-pri hover:underline">{t("Terms of use")}</Link> {t("and")} <Link href="/privacy" target="_blank" className="font-semibold text-pri hover:underline">{t("Privacy policy")}</Link>.</p>
      <button className="btn-primary w-full" disabled={pending}>{pending ? t("Creating account…") : t("Create account")}</button>
    </form>
  );
}
