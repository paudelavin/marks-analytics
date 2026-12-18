// "How to read this report": plain-language help shown above every report.
// It sits outside the data-pdf-block sections, so it never goes into the PDF.
import { BAND_TEXT, BANDS } from "@/lib/report-math";

type Flags = { usesChapters: boolean; usesDemands: boolean; usesTypes: boolean };

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group mt-4 rounded-xl border border-pri/30 bg-pri/5 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold text-pri">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-pri text-xs text-white">?</span>
        {title}
        <span className="ml-auto text-xs font-normal text-mut group-open:hidden">Show</span>
        <span className="ml-auto hidden text-xs font-normal text-mut group-open:inline">Hide</span>
      </summary>
      <div className="grid gap-4 border-t border-pri/20 px-4 py-4 md:grid-cols-2">{children}</div>
    </details>
  );
}

function Part({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="font-bold">{t}</h4>
      <div className="mt-1 space-y-1 text-ink/90">{children}</div>
    </div>
  );
}

function Grades() {
  return (
    <Part t="Letter grades (CDC)">
      <p>Every percentage gets the CDC letter grade, the same one used on school mark sheets:</p>
      <p className="flex flex-wrap gap-x-3 gap-y-0.5">
        {BANDS.map((b) => (
          <span key={b.g} className="whitespace-nowrap"><b className={BAND_TEXT[b.k]}>{b.g}</b> {b.range.replace(" – ", "–")}</span>
        ))}
      </p>
      <p>Below 35% is <b>NG</b> (not graded): it hasn&apos;t reached the CDC pass mark yet. Colours group the grades: green A+/A, blue B+/B, amber C+/C/D, red NG.</p>
    </Part>
  );
}

function Marks() {
  return (
    <Part t="N/A, 0 and absent">
      <p><b>0</b> means the question was attempted but earned no marks. <b>N/A</b> means it was not attempted at all (grey dashed box). Both count as 0 in the score, but N/A is listed separately because it usually points to time running out or a topic skipped, not a wrong answer.</p>
      <p><b>Absent (*)</b> students did not sit the exam. They get no report and are left out of every average.</p>
    </Part>
  );
}

/** For one student's report. */
export function StudentGuide({ who, flags }: { who: "teacher" | "readonly" | "student"; flags: Flags }) {
  const you = who === "student";
  return (
    <Box title="How to read this report">
      <Part t="The score">
        <p>The big percentage is {you ? "your" : "the student's"} total marks ÷ the exam&apos;s full marks. For example, 42 out of 60 is 70%, grade <b>B+</b>, GPA 3.2.</p>
        <p>Every other percentage in the report works the same way, using only the questions in that row.</p>
      </Part>
      <Grades />
      <Part t="Question by question">
        <p>One box per question: marks obtained / full marks, with the grade underneath. The colour shows at a glance which questions went well and which didn&apos;t.</p>
      </Part>
      <Marks />
      <Part t="Bloom level (thinking skills)">
        <p><b>Knowledge</b> = remembering facts, <b>Understanding</b> = explaining in own words, <b>Application</b> = using it in a new problem, <b>Higher ability</b> = analysing, evaluating or creating.</p>
        <p>A drop from Knowledge to Application usually means {you ? "you know" : "the student knows"} the facts but {you ? "need" : "needs"} more practice using them.</p>
      </Part>
      {flags.usesChapters && (
        <Part t="Chapters">
          <p>The score on the questions from each chapter. Any chapter at <b>NG</b> is listed under &ldquo;Chapters to revise&rdquo; at the top.</p>
        </Part>
      )}
      {flags.usesDemands && (
        <Part t="Question demands">
          <p>What the questions asked {you ? "you" : "the student"} to do (define, explain, calculate…). Each demand is placed in a box by its score: <b>Answered well</b> = A+ to B (60%+), <b>Partially answered</b> = C+ to D (35% to under 60%), <b>Missed most</b> = NG (under 35%).</p>
          <p>A question with two demands counts fully in both.</p>
        </Part>
      )}
      {flags.usesTypes && (
        <Part t="Question types">
          <p>Each row counts how many questions of that type were answered well, partially or missed, and gives the overall score and grade for that type.</p>
        </Part>
      )}
      <Part t={you ? "What to do next" : "How to use it"}>
        {you ? (
          <ul className="list-disc space-y-0.5 pl-5">
            <li>Start with anything at NG: chapters to revise, demands under &ldquo;Missed most&rdquo;.</li>
            <li>Look at N/A questions: were they skipped for lack of time, or not understood?</li>
            <li>Read your teacher&apos;s note, then ask about one weak area at a time.</li>
          </ul>
        ) : (
          <ul className="list-disc space-y-0.5 pl-5">
            <li>Use NG chapters and &ldquo;Missed most&rdquo; demands as the student&apos;s revision list.</li>
            <li>Many N/A answers suggest time management or confidence, not knowledge.</li>
            <li>Write the next step in the note when publishing; the student sees it on the report.</li>
          </ul>
        )}
      </Part>
    </Box>
  );
}

/** For a section or whole-class report. */
export function GroupGuide({ flags }: { flags: Flags }) {
  return (
    <Box title="How to read this report">
      <Part t="The average">
        <p>The big percentage is all marks obtained by the students present ÷ all the full marks they could have scored. Example: three students with 30, 50 and 70 out of 100 make 150 ÷ 300 = 50%, grade <b>C+</b>.</p>
        <p>Absent students are left out and named under the title.</p>
      </Part>
      <Grades />
      <Part t="Students in each grade">
        <p>The coloured strip counts how many students got each grade. A wide red <b>NG</b> part means many students are below the pass mark.</p>
        <p>The Students table ranks everyone by score, with their grade, GPA and number of N/A answers. Click a name to open that student&apos;s report.</p>
      </Part>
      <Part t="Each question">
        <p>One strip per question showing how many students got each grade on it, and the class score on the right. Questions with a lot of red are the ones to re-teach. &ldquo;N/A&rdquo; under a question number counts students who didn&apos;t attempt it.</p>
      </Part>
      <Marks />
      <Part t="Bloom level, chapters, demands, types">
        <p>Class averages for each group of questions{flags.usesChapters ? ", each chapter" : ""}{flags.usesDemands ? ", each demand" : ""}{flags.usesTypes ? ", each question type" : ""}. They show what the class as a whole needs, rather than one student.</p>
        {flags.usesDemands && <p>Demands are also marked well (A+ to B), partial (C+ to D) or missed (NG).</p>}
      </Part>
      <Part t="How to use it">
        <ul className="list-disc space-y-0.5 pl-5">
          <li>Re-teach questions and chapters where most students are at NG.</li>
          <li>A low Application or Higher ability score means the class needs more practice problems, not more notes.</li>
          <li>Many N/A answers on the last questions usually means the paper was too long for the time.</li>
          <li>When there are several sections, compare them to share what worked.</li>
        </ul>
      </Part>
    </Box>
  );
}
