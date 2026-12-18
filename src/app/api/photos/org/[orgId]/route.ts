import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

/** An account's logo, for its own members and the superadmin. */
export async function GET(_req: Request, ctx: RouteContext<"/api/photos/org/[orgId]">) {
  const { orgId } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Please log in.", { status: 401 });
  if (me.role !== "SUPERADMIN" && me.organisationId !== orgId) return new Response("Forbidden", { status: 403 });
  const logo = await db.orgLogo.findUnique({ where: { organisationId: orgId } });
  if (!logo) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(logo.data), { headers: { "Content-Type": logo.mimeType, "Cache-Control": "private, max-age=31536000, immutable" } });
}
