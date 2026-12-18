"use client";

import { useActionState, useState } from "react";
import { changeOwnPassword, updateOrgDetails, type FormState } from "./account-actions";

export function PasswordForm({ first: firstProp }: { first: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changeOwnPassword, {});
  // Remember the first-login mode: saving refreshes the page, which turns the prop off.
  const [first] = useState(firstProp);
  if (state.ok && first) {
    return (
      <div className="rounded-lg bg-b4/10 p-4 text-sm">
        <b className="text-b4">Your new password is saved.</b>
        <p className="mt-1">You can now use the app.</p>
        {/* A full page load, so the menu (hidden until now) comes back. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/login" className="btn-primary mt-3 inline-block">Continue</a>
      </div>
    );
  }
  return (
    <form action={action} key={state.ok ? "saved" : "form"} className="space-y-3">
      <div>
        <label className="label" htmlFor="current">{first ? "Password you were given" : "Current password"}</label>
        <input className="input" id="current" name="current" type="password" autoComplete="current-password" required />
      </div>
      <div>
        <label className="label" htmlFor="password">New password (8+ characters)</label>
        <input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <div>
        <label className="label" htmlFor="confirm">Type the new password again</label>
        <input className="input" id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      {state.error && <p role="alert" className="text-sm text-acc">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm font-semibold text-b4">Password changed. Other devices were logged out.</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Change password"}</button>
    </form>
  );
}

export function OrgForm({ isSchool, initial }: { isSchool: boolean; initial: { name: string; place: string; phone: string; contactPerson: string } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateOrgDetails, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="name">{isSchool ? "School name" : "Your full name"}</label>
        <input className="input" id="name" name="name" defaultValue={initial.name} required maxLength={160} />
      </div>
      <div>
        <label className="label" htmlFor="place">Address (city or district)</label>
        <input className="input" id="place" name="place" defaultValue={initial.place} maxLength={160} />
      </div>
      <div>
        <label className="label" htmlFor="phone">Phone</label>
        <input className="input" id="phone" name="phone" defaultValue={initial.phone} maxLength={30} />
      </div>
      {isSchool ? (
        <div className="sm:col-span-2">
          <label className="label" htmlFor="contactPerson">Contact person</label>
          <input className="input" id="contactPerson" name="contactPerson" defaultValue={initial.contactPerson} maxLength={120} />
        </div>
      ) : (
        <input type="hidden" name="contactPerson" value="" />
      )}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save details"}</button>
        {state.error && <p role="alert" className="text-sm text-acc">{state.error}</p>}
        {state.ok && <p role="status" className="text-sm font-semibold text-b4">Saved.</p>}
      </div>
    </form>
  );
}
