import Link from "next/link";
import type { ReactNode } from "react";
import { getT } from "@/lib/i18n/server";

/** Public contact details (Avin, 2026-12-18). */
export const CONTACT = {
  phone: "+977 9843547777",
  phoneHref: "tel:+9779843547777",
  email: "avinpaudel07@gmail.com",
  address: "Budhanilkantha-13, Kathmandu, Nepal",
};

export const SUBJECTS = [
  { en: "English", np: "अङ्ग्रेजी", icon: "Aa", what: "Reading, writing and grammar skills, tracked by question type such as comprehension, guided writing and free writing." },
  { en: "Nepali", np: "नेपाली", icon: "क", what: "शब्दार्थ, व्याकरण, बोध र लेखन: each skill is tracked so students know exactly what to practise." },
  { en: "Mathematics", np: "गणित", icon: "∑", what: "Chapter by chapter, from sets and arithmetic to geometry, statistics and trigonometry." },
  { en: "Science", np: "विज्ञान", icon: "⚛", what: "Physics, chemistry and biology chapters, with demands such as explain, calculate and draw diagrams." },
  { en: "Social Studies", np: "सामाजिक अध्ययन", icon: "◍", what: "Society, history, geography and civic units, plus map work and long answers." },
] as const;

export const GRADES = [8, 9, 10] as const;

export function Section({ id, eyebrow, title, intro, children, tint }: { id?: string; eyebrow?: string; title: string; intro?: ReactNode; children: ReactNode; tint?: boolean }) {
  return (
    <section id={id} className={tint ? "bg-card" : ""}>
      <div className="mx-auto max-w-6xl px-4 py-16">
        {eyebrow && <p className="text-sm font-bold uppercase tracking-wide text-acc">{eyebrow}</p>}
        <h2 className="mt-1 text-3xl font-bold">{title}</h2>
        {intro && <p className="mt-3 max-w-3xl text-mut">{intro}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

export function PageHero({ title, np, intro }: { title: string; np?: string; intro: ReactNode }) {
  return (
    <section className="bg-hd text-white">
      <div className="mx-auto max-w-6xl px-4 py-14">
        <h1 className="text-4xl font-bold">{title}</h1>
        {np && <p className="mt-1 text-white/70">{np}</p>}
        <p className="mt-4 max-w-3xl text-lg text-white/85">{intro}</p>
      </div>
    </section>
  );
}

export async function CtaBand() {
  const t = await getT();
  return (
    <section className="bg-hd text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 py-12">
        <div>
          <h2 className="text-2xl font-bold">{t("Turn your next exam into a clear action plan")}</h2>
          <p className="mt-1 text-white/80">{t("Sign up free, request a licence for your grades, and start with your next test.")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/signup?as=school" className="btn bg-white px-5 py-2.5 text-hd hover:opacity-90">{t("Sign up as a school")}</Link>
          <Link href="/signup?as=teacher" className="btn border border-white/40 px-5 py-2.5 text-white hover:bg-white/10">{t("I'm a teacher")}</Link>
        </div>
      </div>
    </section>
  );
}
