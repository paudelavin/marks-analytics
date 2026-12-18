import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

/** A profile photo, for the person themselves, people in the same school or account, and the superadmin. */
export async function GET(_req: Request, ctx: RouteContext<"/api/photos/user/[userId]">) {
  const { userId } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Please log in.", { status: 401 });
  const photo = await db.userPhoto.findUnique({ where: { userId }, include: { user: { select: { organisationId: true } } } });
  if (!photo) return new Response("Not found", { status: 404 });
  const allowed = me.id === userId || me.role === "SUPERADMIN" || (!!me.organisationId && me.organisationId === photo.user.organisationId);
  if (!allowed) return new Response("Forbidden", { status: 403 });
  return new Response(Buffer.from(photo.data), { headers: { "Content-Type": photo.mimeType, "Cache-Control": "private, max-age=31536000, immutable" } });
}
