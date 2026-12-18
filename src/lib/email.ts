import "server-only";
import { headers } from "next/headers";
import { resolve4, resolveMx } from "node:dns/promises";
import { audit } from "@/lib/audit";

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

// Made-up addresses are skipped, so bounces don't hurt the sending reputation.
const FAKE_DOMAINS = /^(example\.(com|org|net)|test\.com|abc\.com|xyz\.com|demo\.np|.*\.(test|invalid|local|localhost|example))$/i;
const FAKE_LOCAL = /^(test\d*|dummy.*|fake.*|none|noemail|no-?reply|abc|xyz|asdf.*)$/i;
const mxCache = new Map<string, Promise<boolean>>();

/** True if the domain can receive mail, checked once per domain. */
function canReceive(domain: string) {
  let p = mxCache.get(domain);
  if (!p) {
    p = Promise.race([
      resolveMx(domain).then(
        (r) => r.length > 0,
        // No such domain: skip. No MX: mail can still go to the domain's own address. Any other DNS trouble: try sending.
        (e: { code?: string }) => e.code === "ENOTFOUND" ? false : e.code === "ENODATA" ? resolve4(domain).then((a) => a.length > 0, () => false) : true,
      ),
      new Promise<boolean>((ok) => setTimeout(() => ok(true), 3000)), // slow DNS: don't block, try sending
    ]);
    mxCache.set(domain, p);
  }
  return p;
}

/** Whether an address looks real enough to email. */
export async function deliverable(address: string) {
  const m = /^([^@\s]+)@([^@\s]+\.[^@\s]+)$/.exec(address.trim());
  if (!m) return false;
  const [, local, domain] = m;
  if (FAKE_DOMAINS.test(domain) || FAKE_LOCAL.test(local)) return false;
  return canReceive(domain.toLowerCase());
}

/** Sends emails in batches of up to 100. Never throws: a failed email must not break the action that sent it. */
export async function sendEmails(all: Email[]): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || all.length === 0) return false;
  const ok = await Promise.all(all.map((e) => deliverable(e.to)));
  const emails = all.filter((_, i) => ok[i]);
  const skipped = all.length - emails.length;
  if (skipped) console.log(`Email: skipped ${skipped} made-up or undeliverable address(es)`);
  if (emails.length === 0) return false;
  const from = process.env.EMAIL_FROM || "Ankada Marks Insights <onboarding@resend.dev>";
  let sent = true;
  for (let i = 0; i < emails.length; i += 100) {
    const batch = emails.slice(i, i + 100).map((e) => ({ from, to: [e.to], subject: e.subject, ...render(e) }));
    try {
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(batch),
      });
      if (!res.ok) {
        sent = false;
        console.error("Email send failed", res.status, await res.text());
      }
    } catch (err) {
      sent = false;
      console.error("Email send failed", err);
    }
  }
  await audit(null, "EMAILS_SENT", "System", "email",
    { sent: emails.length, skipped, subjects: [...new Set(emails.map((e) => e.subject))].slice(0, 5) },
    { outcome: sent ? "SUCCESS" : "FAILED" });
  return sent;
}

export const sendEmail = (e: Email) => sendEmails([e]);
