"use server";

import { cookies } from "next/headers";
import { LANG_COOKIE } from "./shared";

export async function setLang(lang: "en" | "ne") {
  (await cookies()).set(LANG_COOKIE, lang === "ne" ? "ne" : "en", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
