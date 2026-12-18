"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { audit, logged } from "@/lib/audit";
import { DURATIONS, gradeLicenceOverview } from "@/lib/licences";
import { after } from "next/server";
import { appUrl, sendEmails } from "@/lib/email";
import { notifySuperadmins } from "@/lib/notify";

const RequestSchema = z.object({
  gradeIds: z.array(z.string()).min(1, "Pick at least one grade."),
  durationMonths: z.coerce.number().refine((n) => (DURATIONS as readonly number[]).includes(n), "Pick a duration."),
});

/** A school or an independent teacher asks the superadmin for grade licences. */
async function requestLicence__run(input: { gradeIds: string[]; durationMonths: number }) {
  const user = await requireRole("SCHOOL", "TEACHER");
  const org = user.organisationId
    ? await db.organisation.findUnique({ where: { id: user.organisationId } })
    : null;
  if (!org || org.ownerId !== user.id) return { ok: false as const, error: "Only the account owner can request licences." };

  const parsed = RequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0].message };

  const overview = await gradeLicenceOverview(org.id);
  const allowed = new Set(overview.filter((o) => o.canRequest).map((o) => o.grade.id));
  const bad = parsed.data.gradeIds.filter((id) => !allowed.has(id));
  if (bad.length) return { ok: false as const, error: "One of those grades is already licensed or waiting for approval." };

  const request = await db.licenceRequest.create({
    data: {
      organisationId: org.id,
      requestedById: user.id,
      durationMonths: parsed.data.durationMonths,
      grades: { create: parsed.data.gradeIds.map((gradeId) => ({ gradeId })) },
    },
    include: { grades: { include: { grade: true } } },
  });
  const gradeNames = request.grades.map((g) => g.grade.name).join(", ");
  await notifySuperadmins(`${org.name} requested ${gradeNames} for ${parsed.data.durationMonths} month(s).`, "/superadmin/licences");
  const [admins, base] = await Promise.all([db.user.findMany({ where: { role: "SUPERADMIN", isActive: true } }), appUrl()]);
  after(() =>
    sendEmails(
      admins.map((a) => ({
        to: a.email,
        subject: `New licence request: ${org.name}`,
        lines: [`${org.name} (${org.type === "SCHOOL" ? "school" : "independent teacher"}) requested ${gradeNames} for ${parsed.data.durationMonths} month(s).`],
        action: { label: "Review the request", url: `${base}/superadmin/licences` },
      })),
    ),
  );
  await audit(user.id, "LICENCE_REQUEST", "LicenceRequest", request.id, { gradeIds: parsed.data.gradeIds, durationMonths: parsed.data.durationMonths });
  revalidatePath("/", "layout");
  return { ok: true as const };
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function requestLicence(...args: Parameters<typeof requestLicence__run>) {
  return logged("requestLicence", args, () => requestLicence__run(...args));
}
