"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { logged } from "@/lib/audit";

async function markAllRead__run() {
  const user = await requireUser();
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/", "layout");
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function markAllRead(...args: Parameters<typeof markAllRead__run>) {
  return logged("markAllRead", args, () => markAllRead__run(...args));
}
