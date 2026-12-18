import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, makeT, type Lang } from "./shared";

export async function getLang(): Promise<Lang> {
  return (await cookies()).get(LANG_COOKIE)?.value === "ne" ? "ne" : "en";
}

export async function getT() {
  return makeT(await getLang());
}
