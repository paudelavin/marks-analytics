"use server";

import { cookies } from "next/headers";
import { LANG_COOKIE } from "./shared";
import { logged } from "@/lib/audit";

async function setLang__run(lang: "en" | "ne") {
  (await cookies()).set(LANG_COOKIE, lang === "ne" ? "ne" : "en", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function setLang(...args: Parameters<typeof setLang__run>) {
  return logged("setLang", args, () => setLang__run(...args));
}
