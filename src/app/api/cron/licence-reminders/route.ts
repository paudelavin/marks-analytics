import { runLicenceReminders } from "@/lib/licence-reminders";
import { appUrl } from "@/lib/email";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";

// Called once a day by Vercel Cron (see vercel.json). When CRON_SECRET is set in
// Vercel, Vercel sends it and other callers are refused. Running it twice sends nothing new.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    await audit(null, "LICENCE_REMINDERS_RUN", "System", "cron", { error: "Wrong or missing cron secret" }, { outcome: "FAILED" });
    return Response.json({ error: "Not allowed" }, { status: 401 });
  }
  const sent = await runLicenceReminders(await appUrl());
  // Page visits are the bulk of the activity log: keep them for 180 days. Everything else is kept.
  await db.auditLog.deleteMany({ where: { action: "PAGE_VIEW", createdAt: { lt: new Date(Date.now() - 180 * 864e5) } } });
  await audit(null, "LICENCE_REMINDERS_RUN", "System", "cron", { sent } as never);
  return Response.json({ ok: true, sent });
}
