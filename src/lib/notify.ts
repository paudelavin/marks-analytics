import "server-only";
import { db } from "@/lib/db";

export async function notifyUsers(userIds: string[], title: string, link?: string, body?: string) {
  if (userIds.length === 0) return;
  await db.notification.createMany({ data: userIds.map((userId) => ({ userId, title, link, body })) });
}

export async function notifySuperadmins(title: string, link?: string) {
  const admins = await db.user.findMany({ where: { role: "SUPERADMIN", isActive: true }, select: { id: true } });
  await notifyUsers(admins.map((a) => a.id), title, link);
}
