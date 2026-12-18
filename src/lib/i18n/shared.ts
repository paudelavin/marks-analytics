// Nepali / English interface. English text is the key: t("Log in") gives the Nepali
// from ne.ts when the user picked Nepali, and the English otherwise (or when no
// translation exists yet). Placeholders like {n} are filled from vars.
import { NE } from "./ne";

/** English wording where the key differs from what English readers should see. */
const EN: Record<string, string> = { "Letter grade": "Grade" };

export type Lang = "en" | "ne";
export const LANG_COOKIE = "lang";
/** Off for now (Avin, 2026-12-18): everyone sees English and the EN | नेपाली switch is hidden. Set true to bring Nepali back. */
export const NEPALI_ENABLED = false;
export type Vars = Record<string, string | number>;
export type T = (text: string, vars?: Vars) => string;

export function makeT(lang: Lang): T {
  return (text, vars) => {
    let out = lang === "ne" ? (NE[text] ?? text) : (EN[text] ?? text);
    if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
    return out;
  };
}
