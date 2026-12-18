import Link from "next/link";
import { BANDS, BAND_BG, BAND_BORDER, BAND_SOFT, BAND_TEXT, band as gradeOf } from "@/lib/report-math";
import { CtaBand, GRADES, SUBJECTS, Section } from "@/components/site/parts";

export const metadata = { title: "Ankada Marks Insights: question-level exam analysis for schools in Nepal" };

/** A made-up sample, drawn in HTML, to show what a report looks like. */
function SampleReport() {
  const rows = [
    { l: "Knowledge", p: 86, b: 0 },
    { l: "Understanding", p: 71, b: 1 },
    { l: "Application", p: 52, b: 2 },
    { l: "Higher ability", p: 28, b: 3 },
  ];
  return (
    <div className="rounded-2xl border border-line bg-bg p-5 text-ink shadow-2xl" aria-label="Sample student report">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-mut">Sample student report</p>
          <p className="text-lg font-bold">Science · First terminal</p>
          <p className="text-xs text-mut">Grade 9 · Section A</p>
        </div>
        <div className="text-right">
          <p className={`text-3xl font-bold ${BAND_TEXT[3]}`}>64%</p>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${BAND_SOFT[3]} ${BAND_TEXT[3]}`}>B · Good</span>
        </div>
      </div>
      <p className="mt-4 text-xs font-bold text-mut">BLOOM LEVEL</p>
      <div className="mt-1 space-y-2">
        {rows.map((r) => {
          const band = gradeOf(r.p);
          return (
            <div key={r.l} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-2 text-sm">
              <span>{r.l}</span>
              <span className="h-2 rounded-full bg-line"><span className={`block h-2 rounded-full ${BAND_BG[band.k]}`} style={{ width: `${r.p}%` }} /></span>
              <b className={`text-right ${BAND_TEXT[band.k]}`}>{r.p}%</b>
            </div>
          );
        })}
      </div>
      <div className="mt-4 rounded-lg bg-card p-3 text-sm">
        <b>Chapters to revise:</b> Force, Heat
        <p className="mt-1 text-xs text-mut">Note from your teacher: Good work on definitions. Practise the numericals in chapter 3.</p>
      </div>
    </div>
  );
}

const STEPS = [
  { t: "Upload the question paper", d: "PDF or photo. Pick the grade, subject and sections that sat the exam." },
  { t: "Tag each question", d: "Full marks, chapter, demand, question type and Bloom level, from ready-made curriculum lists." },
  { t: "Enter marks", d: "Per student, per question: type them in or upload an Excel sheet. N/A and absent are handled." },
  { t: "Publish the reports", d: "Every student gets their own diagnostic report, with an optional personal note from you." },
];

const AUDIENCE = [
  { t: "Schools", np: "विद्यालय", d: "Onboard teachers and students, see every exam and report, and track each grade, section, subject and teacher on one analytics page." },
  { t: "Teachers", np: "शिक्षक", d: "Find out which chapters, skills and thinking levels a class missed, and plan the next lesson around it. Independent tutors can sign up too." },
  { t: "Students", np: "विद्यार्थी", d: "See more than a number: a clear report of strengths, weak chapters and what to practise next, in English and Nepali." },
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-hd text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div>
            <p className="inline-block rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">For Grades 8, 9 and 10 · CDC Nepal aligned</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight sm:text-5xl">Marks that explain themselves.</h1>
            <p className="mt-2 text-xl text-white/80">अङ्कमा आधारित विश्लेषण</p>
            <p className="mt-5 max-w-xl text-lg text-white/85">
              A total of 64 out of 100 doesn&apos;t tell anyone what to do next. Ankada looks at every question and shows each student,
              section and class exactly which chapters, skills and thinking levels need work.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup?as=school" className="btn bg-white px-5 py-3 text-base text-hd hover:opacity-90">Sign up as a school</Link>
              <Link href="/signup?as=teacher" className="btn border border-white/40 px-5 py-3 text-base text-white hover:bg-white/10">Sign up as a teacher</Link>
            </div>
            <p className="mt-4 text-sm text-white/70">Already have an account? <Link href="/login" className="font-semibold text-white underline">Log in</Link></p>
          </div>
          <SampleReport />
        </div>
      </section>

      <Section eyebrow="How it works" title="From question paper to report in four steps">
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.t} className="rounded-2xl border border-line bg-bg p-5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-pri text-sm font-bold text-white">{i + 1}</span>
              <h3 className="mt-3 font-bold">{s.t}</h3>
              <p className="mt-1 text-sm text-mut">{s.d}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section tint eyebrow="Who it's for" title="One platform for the whole school">
        <div className="grid gap-4 md:grid-cols-3">
          {AUDIENCE.map((a) => (
            <div key={a.t} className="rounded-2xl border border-line bg-bg p-6">
              <h3 className="text-xl font-bold">{a.t} <span className="text-base font-normal text-mut">{a.np}</span></h3>
              <p className="mt-2 text-mut">{a.d}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section eyebrow="Every report" title="What each report shows" intro="Reports are built for one student, one section, or the whole class, and can be downloaded as an A4 PDF.">
        <div className="grid gap-8 lg:grid-cols-2">
          <ul className="space-y-3">
            {[
              ["Bloom level", "Knowledge, understanding, application and higher ability: how deep the learning goes."],
              ["Chapters and subchapters", "Which parts of the syllabus are secure and which need revision."],
              ["Question demands", "Skills like explain, calculate, compare or draw, sorted into answered well, partly and missed."],
              ["Question types", "Very short, short and long answers, or the skills of a language paper."],
              ["Question by question", "Every mark at a glance, coloured by performance level."],
            ].map(([t, d]) => (
              <li key={t} className="flex gap-3">
                <span className="mt-1 grid h-6 w-6 flex-none place-items-center rounded-full bg-b4/15 text-sm font-bold text-b4">✓</span>
                <span><b>{t}</b><span className="block text-sm text-mut">{d}</span></span>
              </li>
            ))}
          </ul>
          <div className="rounded-2xl border border-line p-5">
            <h3 className="font-bold">CDC letter grades, used in every report</h3>
            <ul className="mt-3 space-y-2">
              {BANDS.map((b) => (
                <li key={b.g} className={`flex items-center justify-between rounded-lg border-l-4 px-3 py-1.5 ${BAND_SOFT[b.k]} ${BAND_BORDER[b.k]}`}>
                  <span className={`font-bold ${BAND_TEXT[b.k]}`}>{b.g} {b.en} <small className="font-medium">{b.np}</small></span>
                  <span className="text-sm">{b.range}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section tint eyebrow="Courses" title="Available now: Grades 8, 9 and 10" intro="All five compulsory subjects, with the chapters, demands and question types already set up from the curriculum.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SUBJECTS.map((s) => (
            <div key={s.en} className="rounded-2xl border border-line bg-bg p-4 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-pri/10 text-xl font-bold text-pri">{s.icon}</span>
              <p className="mt-2 font-bold">{s.en}</p>
              <p className="text-sm text-mut">{s.np}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-mut">Grades {GRADES.join(", ")} · <Link href="/courses" className="font-semibold text-pri hover:underline">See what&apos;s covered →</Link></p>
      </Section>

      <Section eyebrow="Simple licensing" title="Pay only for the grades you use">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Sign up free", "Create a school or teacher account in a minute."],
            ["Request a licence", "Pick your grades and a duration of 1, 3, 6 or 12 months. We approve it and you're ready."],
            ["Your data stays", "If a licence ends, nothing is deleted. Past reports stay available; renew any time to keep going."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-line p-5">
              <h3 className="font-bold">{t}</h3>
              <p className="mt-1 text-sm text-mut">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-mut">Questions about pricing? <Link href="/contact" className="font-semibold text-pri hover:underline">Contact us</Link>.</p>
      </Section>

      <CtaBand />
    </>
  );
}
