import Link from "next/link";
import type { ReactNode } from "react";
import { getT } from "@/lib/i18n/server";
import { LangSwitch } from "@/components/lang-switch";

/** The two-column frame shared by the login and signup pages. */
export async function AuthFrame({ tab, children }: { tab: "login" | "signup"; children: ReactNode }) {
  const t = await getT();
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-center bg-hd p-12 text-white lg:flex">
        <Link href="/" title="Go to the home page" className="mb-8 w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-full.png" alt="Ankada home" className="h-40 w-fit rounded-2xl bg-white object-contain p-4 shadow-lg" />
        </Link>
        <h1 className="text-3xl font-bold">{t("Marks that explain themselves.")}</h1>
        <p className="mt-3 max-w-md text-white/80">
          {t("Teachers enter marks question by question. Ankada turns them into CDC-aligned reports for every student, section and class.")}
        </p>
        <ul className="mt-6 space-y-2 text-white/90">
          <li>✓ {t("Bloom-level, chapter and demand analysis")}</li>
          <li>✓ {t("Reports published to each student with a personal note")}</li>
          <li>✓ {t("School-wide view for admins")}</li>
        </ul>
        <p className="mt-8 text-white/70">अङ्कमा आधारित विश्लेषण</p>
      </section>
      <section className="grid place-items-center bg-card px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-4 flex items-center justify-between gap-2"><Link href="/" className="inline-flex items-center gap-1 text-sm font-semibold text-pri hover:underline">← {t("Back to home page")}</Link><LangSwitch /></div>
          <div className="mb-6 flex flex-col items-center text-center lg:hidden">
            <Link href="/" title="Go to the home page">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-full.png" alt="Ankada home" className="h-28 w-auto object-contain lg:h-20" />
            </Link>
            <p className="mt-1 text-sm text-mut">अङ्कमा आधारित विश्लेषण</p>
          </div>
          <div className="card bg-bg p-6 shadow-sm">
            <div className="mb-5 grid grid-cols-2 rounded-lg bg-card p-1 text-sm font-semibold">
              <Link href="/login" className={`rounded-md py-2 text-center ${tab === "login" ? "bg-bg shadow-sm" : "text-mut"}`}>{t("Log in")}</Link>
              <Link href="/signup" className={`rounded-md py-2 text-center ${tab === "signup" ? "bg-bg shadow-sm" : "text-mut"}`}>{t("Sign up")}</Link>
            </div>
            {children}
          </div>
        </div>
      </section>
    </main>
  );
}
