import "server-only";
import { headers } from "next/headers";

// Emails go out through Resend (https://resend.com) when RESEND_API_KEY is set.
// Without the key nothing is sent and the app works exactly as before: the bell
// notifications inside the app are always created.

export type Email = { to: string; subject: string; lines: string[]; action?: { label: string; url: string } };

export function emailEnabled() {
  return !!process.env.RESEND_API_KEY;
}

/** The site's own address, for links in emails: APP_URL if set, otherwise the address of this request. */
export async function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function render(e: Email) {
  const body = e.lines.map((l) => `<p style="margin:0 0 12px">${esc(l)}</p>`).join("");
  const button = e.action
    ? `<p style="margin:20px 0"><a href="${esc(e.action.url)}" style="background:#1d4ed8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">${esc(e.action.label)}</a></p>`
    : "";
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:560px;margin:auto;padding:16px">
<p style="font-size:18px;font-weight:700;margin:0 0 16px">Ankada <span style="font-size:12px;font-weight:600;color:#2f5bd8">MARKS INSIGHTS</span></p>${body}${button}
<p style="margin-top:24px;font-size:12px;color:#666">You get this email because you have an account on Ankada.</p></div>`;
  const text = [...e.lines, ...(e.action ? [`${e.action.label}: ${e.action.url}`] : [])].join("\n\n");
  return { html, text };
}

/** Sends emails in batches of up to 100. Never throws: a failed email must not break the action that sent it. */
export async function sendEmails(emails: Email[]): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || emails.length === 0) return false;
  const from = process.env.EMAIL_FROM || "Ankada Marks Insights <onboarding@resend.dev>";
  let ok = true;
  for (let i = 0; i < emails.length; i += 100) {
    const batch = emails.slice(i, i + 100).map((e) => ({ from, to: [e.to], subject: e.subject, ...render(e) }));
    try {
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(batch),
      });
      if (!res.ok) {
        ok = false;
        console.error("Email send failed", res.status, await res.text());
      }
    } catch (err) {
      ok = false;
      console.error("Email send failed", err);
    }
  }
  return ok;
}

export const sendEmail = (e: Email) => sendEmails([e]);
