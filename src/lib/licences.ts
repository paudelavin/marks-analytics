import "server-only";
import { db } from "@/lib/db";

export const DURATIONS = [1, 3, 6, 12] as const;
/** Renewal can be requested this many days before a licence ends. */
export const RENEWAL_WINDOW_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export type LicenceState = "ACTIVE" | "EXPIRING" | "EXPIRED" | "CANCELLED";

export function licenceState(l: { status: "ACTIVE" | "CANCELLED"; endsAt: Date }, now = new Date()): LicenceState {
  if (l.status === "CANCELLED") return "CANCELLED";
  if (l.endsAt <= now) return "EXPIRED";
  if (l.endsAt.getTime() - now.getTime() <= RENEWAL_WINDOW_DAYS * DAY) return "EXPIRING";
  return "ACTIVE";
}

export function addMonths(date: Date, months: number) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

export function daysLeft(endsAt: Date, now = new Date()) {
  return Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY));
}

/** True when the organisation may do new exam work in this grade today. */
export async function hasActiveLicence(organisationId: string, gradeId: string) {
  const n = await db.licence.count({
    where: { organisationId, gradeId, status: "ACTIVE", startsAt: { lte: new Date() }, endsAt: { gt: new Date() } },
  });
  return n > 0;
}

/** Every grade with this organisation's newest licence and any waiting request for it. */
export async function gradeLicenceOverview(organisationId: string) {
  const [grades, licences, pending] = await Promise.all([
    db.grade.findMany({ orderBy: { sortOrder: "asc" } }),
    db.licence.findMany({ where: { organisationId }, orderBy: { endsAt: "desc" } }),
    db.licenceRequestGrade.findMany({ where: { request: { organisationId, status: "PENDING" } }, select: { gradeId: true } }),
  ]);
  const pendingIds = new Set(pending.map((p) => p.gradeId));
  return grades.map((g) => {
    const latest = licences.find((l) => l.gradeId === g.id) ?? null;
    const state = latest ? licenceState(latest) : null;
    const canRequest = !pendingIds.has(g.id) && (state === null || state === "EXPIRING" || state === "EXPIRED" || state === "CANCELLED");
    return { grade: g, latest, state, pending: pendingIds.has(g.id), canRequest };
  });
}

export function formatDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });
}

/** Date and time in Nepal, e.g. "17 Dec 2026, 3:45 pm". */
export function formatDateTime(d: Date) {
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kathmandu" });
}
