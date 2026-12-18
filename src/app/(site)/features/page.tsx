import { CtaBand, PageHero, Section } from "@/components/site/parts";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Features · Ankada" };

const GROUPS: { t: string; np: string; items: [string, string][] }[] = [
  {
    t: "For teachers", np: "शिक्षकका लागि",
    items: [
      ["Guided exam set-up", "Upload the question paper, number the questions (1, 2, 3 · a, b, c · i, ii, iii · क, ख, ग or your own), and see the paper beside you while you work."],
      ["Ready-made tagging lists", "Chapters, subchapters, question demands and question types for each subject come pre-loaded from the curriculum. Pick, don't type."],
      ["Fast marks entry", "Type marks in a grid or download an Excel template and upload it back. N/A for not attempted, * for absent, half marks allowed, never above the full mark."],
      ["Publish with a personal note", "Publish reports one by one or all at once, add a note for a student, and unpublish if you need to fix something."],
      ["Section and whole-class reports", "Compare sections side by side and see how many students reached each level on every question."],
    ],
  },
  {
    t: "For schools", np: "विद्यालयका लागि",
    items: [
      ["Onboard in minutes", "Create sections, add students one by one or by Excel upload, and add teachers with the grades, sections and subjects they teach."],
      ["Every exam, one view", "See all exams and reports across teachers, with filters for grade, section, subject, teacher, status and date."],
      ["School analytics", "Average scores by grade, section, subject and teacher, the chapters that need attention, and each student's results across subjects."],
      ["Accounts under control", "Edit students and teachers, move a student to another section, and reset passwords. Every change is logged."],
    ],
  },
  {
    t: "For students", np: "विद्यार्थीका लागि",
    items: [
      ["Your own report", "A clear breakdown of your score by thinking level, chapter, skill and question type, with the questions to revisit."],
      ["Notes from your teacher", "Personal advice right on the report, plus a notification as soon as it's published."],
      ["Download as PDF", "Every report downloads as a clean A4 PDF to keep or share with family."],
    ],
  },
];

export default async function Page() {
  const t = await getT();
  return (
    <>
      <PageHero title={t("Features")} intro={t("Everything a school needs to turn exam marks into teaching decisions, without spreadsheets.")} />
      {GROUPS.map((g, i) => (
        <Section key={g.t} tint={i % 2 === 1} title={t(g.t)}>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {g.items.map(([k, d]) => (
              <div key={k} className="rounded-2xl border border-line bg-bg p-5">
                <h3 className="font-bold">{t(k)}</h3>
                <p className="mt-1 text-sm text-mut">{t(d)}</p>
              </div>
            ))}
          </div>
        </Section>
      ))}
      <Section title={t("Safe and reliable")} eyebrow={t("Trust")}>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Private by design", "Each school's data is kept separate. Teachers see only their own classes and students see only their own reports."],
            ["Secure passwords", "Passwords are stored encrypted and can't be read by anyone, including us. Admins can reset them; users then choose their own."],
            ["Nothing is lost", "When a licence ends, every exam and report stays. Renew and carry on where you left off."],
          ].map(([k, d]) => (
            <div key={k} className="rounded-2xl border border-line p-5">
              <h3 className="font-bold">{t(k)}</h3>
              <p className="mt-1 text-sm text-mut">{t(d)}</p>
            </div>
          ))}
        </div>
      </Section>
      <CtaBand />
    </>
  );
}
