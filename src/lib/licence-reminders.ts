import "server-only";
import { db } from "@/lib/db";
import { daysLeft, formatDate } from "@/lib/licences";
import { notifySuperadmins, notifyUsers } from "@/lib/notify";
import { sendEmails, type Email } from "@/lib/email";

const DAY = 24 * 60 * 60 * 1000;

/** The reminder due for a licence today, if any: 30, 7 and 1 day before it ends, and once it has ended. */
function dueKind(endsAt: Date, now: Date) {
  if (endsAt <= now) return "ENDED";
  const d = daysLeft(endsAt, now);
  if (d <= 1) return "D1";
  if (d <= 7) return "D7";
  if (d <= 30) return "D30";
  return null;
}

/**
 * Sends licence reminders that are due and not yet sent: a bell notification to the
 * account owner, plus an email when email is set up. Safe to run any number of times:
 * each reminder is recorded and goes out once. Licences already renewed are skipped.
 * Runs daily from the cron route, and for one account whenever its overview opens.
 */
export async function runLicenceReminders(baseUrl: string, organisationId?: string) {
  const now = new Date();
  const licences = await db.licence.findMany({
    where: {
      status: "ACTIVE",
      ...(organisationId && { organisationId }),
      // Ended in the last 7 days, or ending within 30 days.
      endsAt: { gt: new Date(now.getTime() - 7 * DAY), lte: new Date(now.getTime() + 30 * DAY) },
      startsAt: { lte: now },
    },
    include: { grade: true, organisation: { include: { owner: true } }, reminders: true },
  });
  if (licences.length === 0) return 0;

  // A licence is "renewed" when a later licence for the same account and grade runs past it.
  const later = await db.licence.findMany({
    where: { status: "ACTIVE", OR: licences.map((l) => ({ organisationId: l.organisationId, gradeId: l.gradeId, endsAt: { gt: l.endsAt } })) },
    select: { organisationId: true, gradeId: true },
  });
  const renewed = new Set(later.map((l) => `${l.organisationId}:${l.gradeId}`));

  const emails: Email[] = [];
  let sent = 0;
  for (const l of licences) {
    if (renewed.has(`${l.organisationId}:${l.gradeId}`)) continue;
    const kind = dueKind(l.endsAt, now);
    if (!kind || l.reminders.some((r) => r.kind === kind)) continue;
    try {
      await db.licenceReminder.create({ data: { licenceId: l.id, kind } }); // fails if another run got here first
    } catch {
      continue;
    }
    const owner = l.organisation.owner;
    const home = owner.role === "SCHOOL" ? "/school" : "/teacher";
    const left = daysLeft(l.endsAt, now);
    const title =
      kind === "ENDED"
        ? `Your ${l.grade.name} licence ended on ${formatDate(l.endsAt)}. Your data is safe; request a renewal to create new exams.`
        : `Your ${l.grade.name} licence ends in ${left} day${left === 1 ? "" : "s"} (${formatDate(l.endsAt)}). Request a renewal to keep creating exams.`;
    await notifyUsers([owner.id], title, home);
    if (kind === "ENDED") await notifySuperadmins(`${l.organisation.name}'s ${l.grade.name} licence has ended.`, "/superadmin/licences");
    emails.push({
      to: owner.email,
      subject: kind === "ENDED" ? `Your ${l.grade.name} licence has ended` : `Your ${l.grade.name} licence ends in ${left} day${left === 1 ? "" : "s"}`,
      lines: [
        `Hello ${owner.name},`,
        title,
        "Nothing is deleted when a licence ends: students and teachers can still log in and see past reports. Only new exams are paused until it is renewed.",
      ],
      action: { label: "Request a renewal", url: `${baseUrl}${home}` },
    });
    sent++;
  }
  await sendEmails(emails);
  return sent;
}
