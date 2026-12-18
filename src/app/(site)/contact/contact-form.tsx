"use client";

import { useActionState } from "react";
import { sendContact, type ContactState } from "./actions";
import { useT } from "@/lib/i18n/client";

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContact, {});
  const t = useT();
  if (state.ok) {
    return (
      <div role="status" className="rounded-2xl border border-b4/30 bg-b4/10 p-6">
        <h3 className="text-lg font-bold text-b4">{t("Thank you, your message is sent.")}</h3>
        <p className="mt-1 text-sm">{t("We usually reply within one working day, by email or phone.")}</p>
      </div>
    );
  }
  const v = state.values ?? {};
  return (
    <form action={action} className="grid gap-4 rounded-2xl border border-line bg-bg p-6 sm:grid-cols-2">
      <div><label className="label" htmlFor="c-name">{t("Your name")} *</label><input id="c-name" name="name" className="input" required maxLength={120} defaultValue={v.name} /></div>
      <div><label className="label" htmlFor="c-email">{t("Email")} *</label><input id="c-email" name="email" type="email" className="input" required defaultValue={v.email} /></div>
      <div><label className="label" htmlFor="c-phone">{t("Phone")}</label><input id="c-phone" name="phone" className="input" maxLength={30} defaultValue={v.phone} /></div>
      <div>
        <label className="label" htmlFor="c-role">{t("I am a")}</label>
        <select id="c-role" name="role" className="input" defaultValue={v.role ?? ""}>
          <option value="">{t("Choose…")}</option>
          <option value="school">{t("School / principal")}</option>
          <option value="teacher">{t("Teacher or tutor")}</option>
          <option value="parent">{t("Parent")}</option>
          <option value="student">{t("Student")}</option>
          <option value="other">{t("Other")}</option>
        </select>
      </div>
      <div className="sm:col-span-2"><label className="label" htmlFor="c-org">{t("School or organisation")}</label><input id="c-org" name="organisation" className="input" maxLength={160} defaultValue={v.organisation} /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="c-msg">{t("Message")} *</label><textarea id="c-msg" name="message" rows={5} className="input" required minLength={10} maxLength={4000} defaultValue={v.message} placeholder={t("Tell us about your school, the grades you teach, or what you'd like to know.")} /></div>
      {/* Hidden from people; bots that fill it in are ignored. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {state.error && <p role="alert" className="text-sm text-acc sm:col-span-2">{t(state.error)}</p>}
      <div className="sm:col-span-2"><button className="btn-primary px-6 py-2.5" disabled={pending}>{pending ? t("Sending…") : t("Send message")}</button></div>
    </form>
  );
}
