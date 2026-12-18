import "server-only";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { LANG_COOKIE, makeT, type Lang } from "./shared";

/** The interface language. The superadmin screens always stay in English. */
export async function getLang(): Promise<Lang> {
  if ((await cookies()).get(LANG_COOKIE)?.value !== "ne") return "en";
  return (await getCurrentUser())?.role === "SUPERADMIN" ? "en" : "ne";
}

export async function getT() {
  return makeT(await getLang());
}
