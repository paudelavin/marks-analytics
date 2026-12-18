import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { activityWhere, categoryOf, deviceOf, labelOf, npTime, readFilter } from "@/lib/activity";
import { audit } from "@/lib/audit";

/** The activity log as a CSV file, with the same filters as the page (newest 20,000 records). */
export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (me?.role !== "SUPERADMIN") return new Response("Forbidden", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const rows = await db.auditLog.findMany({
    where: await activityWhere(readFilter(sp)), orderBy: { createdAt: "desc" }, take: 20000,
    include: { actor: { select: { name: true, email: true } } },
  });
  const orgs = new Map((await db.organisation.findMany({ select: { id: true, name: true } })).map((o) => [o.id, o.name]));
  const cell = (v: unknown) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [["Time (Nepal)", "Name", "Email", "Role", "Account", "Category", "Action", "Code", "Target", "Result", "Error", "IP", "Device", "Page", "Details"].join(",")];
  for (const r of rows) {
    const d = r.details as Record<string, unknown> | null;
    lines.push([npTime(r.createdAt), r.actor?.name, r.actor?.email, r.role, r.organisationId && orgs.get(r.organisationId), categoryOf(r.action), labelOf(r.action), r.action,
      `${r.entityType} ${r.entityId}`, r.outcome, d?.error, r.ip, deviceOf(r.userAgent), r.path, d ? JSON.stringify(d) : ""].map(cell).join(","));
  }
  await audit(me.id, "ACTIVITY_EXPORT", "System", "activity", { rows: rows.length });
  return new Response("\uFEFF" + lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="ankada-activity-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
