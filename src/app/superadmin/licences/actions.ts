"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { audit } from "@/lib/audit";
import { addMonths } from "@/lib/licences";
import { notifyUsers } from "@/lib/notify";

type Result = { ok: true } | { ok: false; error: string };

/** Approves a waiting request: one licence per grade, starting today (or when a still-running licence for that grade ends). */
export async function approveRequest(requestId: string): Promise<Result> {
  const admin = await requireRole("SUPERADMIN");
  const req = await db.licenceRequest.findUnique({
    where: { id: requestId },
    include: { grades: { include: { grade: true } }, organisation: true },
  });
  if (!req || req.status !== "PENDING") return { ok: false, error: "This request was already decided." };

  const now = new Date();
  await db.$transaction(async (tx) => {
    for (const { gradeId } of req.grades) {
      const running = await tx.licence.findFirst({
        where: { organisationId: req.organisationId, gradeId, status: "ACTIVE", endsAt: { gt: now } },
        orderBy: { endsAt: "desc" },
      });
      const startsAt = running ? running.endsAt : now; // a renewal continues without a gap
      await tx.licence.create({
        data: { organisationId: req.organisationId, gradeId, requestId: req.id, startsAt, endsAt: addMonths(startsAt, req.durationMonths) },
      });
    }
    await tx.licenceRequest.update({ where: { id: req.id }, data: { status: "APPROVED", decidedById: admin.id, decidedAt: now } });
  });
  const names = req.grades.map((g) => g.grade.name).join(", ");
  await notifyUsers([req.organisation.ownerId], `Your licence for ${names} was approved.`, "/");
  await audit(admin.id, "LICENCE_APPROVE", "LicenceRequest", req.id);
  revalidatePath("/superadmin/licences");
  return { ok: true };
}

export async function rejectRequest(requestId: string, reason: string): Promise<Result> {
  const admin = await requireRole("SUPERADMIN");
  const clean = z.string().trim().max(500).parse(reason ?? "");
  const req = await db.licenceRequest.findUnique({ where: { id: requestId }, include: { grades: { include: { grade: true } }, organisation: true } });
  if (!req || req.status !== "PENDING") return { ok: false, error: "This request was already decided." };
  await db.licenceRequest.update({
    where: { id: req.id },
    data: { status: "REJECTED", reason: clean || null, decidedById: admin.id, decidedAt: new Date() },
  });
  const names = req.grades.map((g) => g.grade.name).join(", ");
  await notifyUsers([req.organisation.ownerId], `Your licence request for ${names} was rejected.${clean ? ` Reason: ${clean}` : ""}`, "/");
  await audit(admin.id, "LICENCE_REJECT", "LicenceRequest", req.id, { reason: clean });
  revalidatePath("/superadmin/licences");
  return { ok: true };
}

/** Cancels one or more active licences of an account. A reason is required. Nothing is deleted. */
export async function cancelLicences(licenceIds: string[], reason: string): Promise<Result> {
  const admin = await requireRole("SUPERADMIN");
  const clean = (reason ?? "").trim();
  if (clean.length < 3) return { ok: false, error: "Enter a reason for cancelling." };
  if (licenceIds.length === 0) return { ok: false, error: "Pick a licence to cancel." };
  const licences = await db.licence.findMany({
    where: { id: { in: licenceIds }, status: "ACTIVE" },
    include: { grade: true, organisation: true },
  });
  if (licences.length === 0) return { ok: false, error: "Those licences are no longer active." };
  const orgIds = new Set(licences.map((l) => l.organisationId));
  if (orgIds.size > 1) return { ok: false, error: "Cancel one account's licences at a time." };

  await db.licence.updateMany({
    where: { id: { in: licences.map((l) => l.id) } },
    data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: clean, cancelledById: admin.id },
  });
  const names = licences.map((l) => l.grade.name).join(", ");
  await notifyUsers([licences[0].organisation.ownerId], `Your licence for ${names} was cancelled. Reason: ${clean}`, "/");
  await audit(admin.id, "LICENCE_CANCEL", "Licence", licences.map((l) => l.id).join(","), { reason: clean });
  revalidatePath("/superadmin/licences");
  return { ok: true };
}
