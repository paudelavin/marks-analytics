import { runLicenceReminders } from "@/lib/licence-reminders";
import { appUrl } from "@/lib/email";

// Called once a day by Vercel Cron (see vercel.json). When CRON_SECRET is set in
// Vercel, Vercel sends it and other callers are refused. Running it twice sends nothing new.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Not allowed" }, { status: 401 });
  }
  const sent = await runLicenceReminders(await appUrl());
  return Response.json({ ok: true, sent });
}
