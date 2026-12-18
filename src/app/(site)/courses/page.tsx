import Link from "next/link";
import { CtaBand, GRADES, PageHero, SUBJECTS, Section } from "@/components/site/parts";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Courses · Ankada" };

export default async function Page() {
  const t = await getT();
  return (
    <>
      <PageHero
        title={t("Our courses")}
        intro={t("Ankada is available for Grades 8, 9 and 10, covering all five compulsory subjects of the CDC Nepal curriculum.")}
      />
      <Section title={t("Grades and subjects")} intro={t("Each grade comes with its own subject lists, set up from the curriculum, so teachers only pick and never start from a blank page.")}>
        <div className="grid gap-6 lg:grid-cols-3">
          {GRADES.map((g) => (
            <div key={g} className="overflow-hidden rounded-2xl border border-line">
              <div className="bg-hd px-5 py-4 text-white">
                <p className="text-sm text-white/70">{t("Grade")}</p>
                <p className="text-3xl font-bold">{g}</p>
              </div>
              <ul className="divide-y divide-line">
                {SUBJECTS.map((s) => (
                  <li key={s.en} className="flex items-center gap-3 px-5 py-3">
                    <span className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-pri/10 font-bold text-pri">{s.icon}</span>
                    <span><b>{t(s.en)}</b></span>
                    <span className="ml-auto rounded-full bg-b4/15 px-2 py-0.5 text-xs font-semibold text-b4">{t("Available")}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <Section tint title={t("What's analysed in each subject")}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SUBJECTS.map((s) => (
            <div key={s.en} className="rounded-2xl border border-line bg-bg p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-pri/10 text-lg font-bold text-pri">{s.icon}</span>
                <h3 className="font-bold">{t(s.en)}</h3>
              </div>
              <p className="mt-3 text-sm text-mut">{t(s.what)}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-mut">
          {t("Need another grade or subject, such as Optional Maths?")} <Link href="/contact" className="font-semibold text-pri hover:underline">{t("Tell us")}</Link> {t("and we'll let you know when it's ready.")}
        </p>
      </Section>
      <CtaBand />
    </>
  );
}
