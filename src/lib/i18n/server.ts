import "server-only";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { LANG_COOKIE, NEPALI_ENABLED, makeT, type Lang } from "./shared";

/** The interface language. The superadmin screens always stay in English. */
export async function getLang(): Promise<Lang> {
  if (!NEPALI_ENABLED) return "en";
  if ((await cookies()).get(LANG_COOKIE)?.value !== "ne") return "en";
  return (await getCurrentUser())?.role === "SUPERADMIN" ? "en" : "ne";
}

export async function getT() {
  return makeT(await getLang());
}
