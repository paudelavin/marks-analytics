"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";

export async function setMessageRead(id: string, read: boolean) {
  await requireRole("SUPERADMIN");
  await db.contactMessage.update({ where: { id }, data: { readAt: read ? new Date() : null } });
  revalidatePath("/superadmin", "layout");
}
