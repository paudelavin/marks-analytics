"use server";

import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth/session";

/** Records a report PDF made in the browser (single report or all students at once). */
export async function recordPdf(fileName: string, reports: number, ok: boolean, error?: string) {
  const user = await getCurrentUser();
  if (!user) return;
  await audit(user.id, reports > 1 ? "REPORT_PDF_ALL" : "REPORT_PDF", "Report", String(fileName).slice(0, 200),
    { reports: Number(reports) || 1, ...(error && { error: String(error).slice(0, 300) }) }, { outcome: ok ? "SUCCESS" : "FAILED" });
}

/** Records a page visit (every page, logged in or not), sent by the browser on each navigation. */
export async function recordView(path: string) {
  const p = String(path).slice(0, 300);
  if (!p.startsWith("/")) return;
  const user = await getCurrentUser();
  await audit(user?.id ?? null, "PAGE_VIEW", "Page", p.split("?")[0], undefined, { path: p });
}
