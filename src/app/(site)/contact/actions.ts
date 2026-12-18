"use server";

import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { notifySuperadmins } from "@/lib/notify";
import { appUrl, sendEmails } from "@/lib/email";
import { logged } from "@/lib/audit";

export type ContactState = { ok?: boolean; error?: string; values?: Record<string, string> };

const Schema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  phone: z.string().trim().max(30).optional(),
  organisation: z.string().trim().max(160).optional(),
  role: z.enum(["school", "teacher", "parent", "student", "other"]).optional(),
  message: z.string().trim().min(10, "Write a little more (at least 10 characters).").max(4000, "Keep the message under 4,000 characters."),
});

/** Saves a message from the public Contact page and tells the superadmins. */
async function sendContact__run(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  if (raw.website) return { ok: true }; // hidden field: only bots fill it in
  const values = { ...raw };
  delete values.website;
  const parsed = Schema.safeParse({ ...raw, role: raw.role || undefined, phone: raw.phone || undefined, organisation: raw.organisation || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;

  // At most 5 messages an hour from one email.
  const recent = await db.contactMessage.count({ where: { email: d.email, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
  if (recent >= 5) return { error: "You've sent several messages already. We'll get back to you soon.", values };

  const m = await db.contactMessage.create({ data: { ...d, phone: d.phone ?? null, organisation: d.organisation ?? null, role: d.role ?? null } });
  await notifySuperadmins(`New message from ${d.name}${d.organisation ? ` (${d.organisation})` : ""}`, "/superadmin/messages");
  const [admins, base] = await Promise.all([db.user.findMany({ where: { role: "SUPERADMIN", isActive: true } }), appUrl()]);
  after(() =>
    sendEmails(admins.map((a) => ({
      to: a.email,
      subject: `New contact message from ${d.name}`,
      lines: [`${d.name} <${d.email}>${d.phone ? `, ${d.phone}` : ""}${d.organisation ? `, ${d.organisation}` : ""}${d.role ? ` (${d.role})` : ""} wrote:`, d.message],
      action: { label: "Open messages", url: `${base}/superadmin/messages#${m.id}` },
    }))),
  );
  return { ok: true };
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function sendContact(...args: Parameters<typeof sendContact__run>) {
  return logged("sendContact", args, () => sendContact__run(...args));
}
