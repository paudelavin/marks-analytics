"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setLang } from "@/lib/i18n/actions";
import { useLang } from "@/lib/i18n/client";
import { NEPALI_ENABLED } from "@/lib/i18n/shared";

/** EN | नेपाली switch. `dark` is for the blue app header. */
export function LangSwitch({ dark = false }: { dark?: boolean }) {
  if (!NEPALI_ENABLED) return null;
  return <Switch dark={dark} />;
}

function Switch({ dark }: { dark: boolean }) {
  const lang = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const pick = (l: "en" | "ne") => start(async () => { await setLang(l); router.refresh(); });
  const base = dark ? "border-white/30" : "border-line";
  return (
    <div className={`inline-flex overflow-hidden rounded-lg border text-xs font-semibold ${base} ${pending ? "opacity-60" : ""}`} role="group" aria-label="Language / भाषा">
      {([["en", "EN"], ["ne", "नेपाली"]] as const).map(([l, label]) => (
        <button key={l} type="button" onClick={() => pick(l)} aria-pressed={lang === l}
          className={`px-2 py-1 ${lang === l ? (dark ? "bg-white text-hd" : "bg-pri text-white") : dark ? "text-white/80 hover:bg-white/10" : "text-mut hover:bg-card"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}
