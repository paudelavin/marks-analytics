// "How to read this report": a short, collapsed help note at the end of a report.
// It is web only: it sits outside the data-pdf-block sections, so it never goes into the PDF.

function Guide({ items }: { items: React.ReactNode[] }) {
  return (
    <details className="group mt-6 text-sm">
      <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-full border border-line px-3 py-1.5 font-semibold text-pri hover:bg-pri/5">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>
        How to read this report
        <span className="text-xs font-normal text-mut group-open:hidden">View more</span>
        <span className="hidden text-xs font-normal text-mut group-open:inline">View less</span>
      </summary>
      <ul className="mt-2 list-disc space-y-1 rounded-xl bg-pri/5 py-3 pl-8 pr-4">
        {items.map((x, i) => <li key={i}>{x}</li>)}
      </ul>
    </details>
  );
}

const GRADE_LINE = <>Each % gets its CDC grade: A+ 90+, A 80+, B+ 70+, B 60+, C+ 50+, C 40+, D 35+, <b>NG</b> below 35 (not yet passing).</>;

export function StudentGuide() {
  return (
    <Guide items={[
      <>The score is marks obtained ÷ full marks. {GRADE_LINE}</>,
      <>Question boxes: a grey dashed <b>N/A</b> was not attempted; <b>0</b> was attempted but wrong. Both count as 0.</>,
      <>Bloom, chapter, demand and type rows use the same maths, on those questions only.</>,
      <>Answered well = A+ to B, partially = C+ to D, missed = NG.</>,
      <>Start revising with whatever is at NG (red).</>,
    ]} />
  );
}

export function GroupGuide() {
  return (
    <Guide items={[
      <>The average is all marks of the students present ÷ all their full marks. Absent students are left out. {GRADE_LINE}</>,
      <>The coloured strips count how many students got each grade, overall and for each question. &ldquo;N/A&rdquo; under a question = students who didn&apos;t attempt it.</>,
      <>The rows below are class averages by Bloom level, chapter, demand and type.</>,
      <>Re-teach what is mostly NG (red). Click a student&apos;s name to see their own report.</>,
    ]} />
  );
}
