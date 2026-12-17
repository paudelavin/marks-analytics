import "server-only";
import { forbidden } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { licenceState } from "@/lib/licences";

/** The logged-in school admin or independent teacher, with the organisation they own. */
export async function requireOrgOwner() {
  const user = await requireRole("SCHOOL", "TEACHER");
  const org = user.organisationId ? await db.organisation.findUnique({ where: { id: user.organisationId } }) : null;
  if (!org || org.ownerId !== user.id) forbidden();
  return { user, org };
}

/**
 * Grades this organisation has ever been licensed for, each marked active or not.
 * Inactive grades stay visible (read-only): data is never removed when a licence ends.
 */
export async function orgGrades(organisationId: string) {
  const licences = await db.licence.findMany({
    where: { organisationId },
    include: { grade: true },
    orderBy: { endsAt: "desc" },
  });
  const byGrade = new Map<string, { id: string; name: string; sortOrder: number; active: boolean }>();
  const now = new Date();
  for (const l of licences) {
    const s = licenceState(l, now);
    const active = (s === "ACTIVE" || s === "EXPIRING") && l.startsAt <= now;
    const cur = byGrade.get(l.gradeId);
    if (!cur) byGrade.set(l.gradeId, { id: l.grade.id, name: l.grade.name, sortOrder: l.grade.sortOrder, active });
    else if (active) cur.active = true;
  }
  return [...byGrade.values()].sort((a, b) => a.sortOrder - b.sortOrder);
}

export const LICENCE_ENDED_MESSAGE =
  "Your licence for this grade has expired or been cancelled. Please contact your admin for renewal or activation.";

/** Loads a section that belongs to this organisation, and whether its grade is licensed today. */
export async function ownedSection(organisationId: string, sectionId: string) {
  const section = await db.section.findFirst({ where: { id: sectionId, organisationId }, include: { grade: true } });
  if (!section) return null;
  const grades = await orgGrades(organisationId);
  return { section, active: grades.some((g) => g.id === section.gradeId && g.active) };
}

/** Next student ID for this organisation, e.g. S1001, S1002 ... */
export async function nextStudentCodes(organisationId: string, count: number) {
  const n = await db.student.count({ where: { section: { organisationId } } });
  return Array.from({ length: count }, (_, i) => `S${1001 + n + i}`);
}
