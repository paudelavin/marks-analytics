"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { logged } from "@/lib/audit";

async function setMessageRead__run(id: string, read: boolean) {
  await requireRole("SUPERADMIN");
  await db.contactMessage.update({ where: { id }, data: { readAt: read ? new Date() : null } });
  revalidatePath("/superadmin", "layout");
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function setMessageRead(...args: Parameters<typeof setMessageRead__run>) {
  return logged("setMessageRead", args, () => setMessageRead__run(...args));
}
