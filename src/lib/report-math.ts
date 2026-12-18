// Report maths, shared by every report screen. No database access here.
//
// Rules (from the brief, CDC Nepal aligned; still to be confirmed by Avin):
// - Bands: 80–100 Advanced, 60–<80 Proficient, 35–<60 Developing, >0–<35 Weak, 0 No marks. Each score also gets its CDC letter grade (A+ … NG).
// - Demands and question types: well ≥ 60%, partial 35–<60%, missed < 35%.
// - A group's score is total obtained ÷ total full marks (an average per student).
// - N/A and blank cells count as 0 obtained; absent students are left out of group averages.

export const BANDS = [
  { k: 4, en: "Advanced", np: "उत्कृष्ट / उच्च", range: "80% – 100%", cdc: "A / A+", meaning: "Complete conceptual mastery and accurate execution." },
  { k: 3, en: "Proficient", np: "उत्तम", range: "60% – <80%", cdc: "B / B+", meaning: "Solid understanding with only minor omissions or small errors." },
  { k: 2, en: "Developing", np: "सन्तोषजनक / आधारभूत", range: "35% – <60%", cdc: "D, C, C+", meaning: "Meets the CDC 35% pass mark; partial or basic grasp." },
  { k: 1, en: "Weak", np: "सुधार गर्नु पर्ने", range: ">0% – <35%", cdc: "NG (with attempt)", meaning: "Conceptual gaps; did not reach the 35% benchmark." },
  { k: 0, en: "No marks", np: "शून्य", range: "0%", cdc: "NG (no score)", meaning: "Scored 0: wrong or irrelevant answers, or nothing attempted." },
] as const;
export type Band = (typeof BANDS)[number];

export const band = (p: number): Band => (p >= 80 ? BANDS[0] : p >= 60 ? BANDS[1] : p >= 35 ? BANDS[2] : p > 0 ? BANDS[3] : BANDS[4]);
/** CDC/NEB letter grade (Letter Grading Directive 2078). Below 35% is NG. */
export const GRADES = [
  { min: 90, g: "A+", gpa: 4.0, en: "Outstanding" },
  { min: 80, g: "A", gpa: 3.6, en: "Excellent" },
  { min: 70, g: "B+", gpa: 3.2, en: "Very good" },
  { min: 60, g: "B", gpa: 2.8, en: "Good" },
  { min: 50, g: "C+", gpa: 2.4, en: "Satisfactory" },
  { min: 40, g: "C", gpa: 2.0, en: "Acceptable" },
  { min: 35, g: "D", gpa: 1.6, en: "Basic" },
  { min: 0, g: "NG", gpa: null, en: "Not graded" },
] as const;
export const grade = (p: number) => GRADES.find((x) => p >= x.min) ?? GRADES[GRADES.length - 1];

export type Level = "well" | "partial" | "missed";
export const level = (p: number): Level => (p >= 60 ? "well" : p >= 35 ? "partial" : "missed");

/** Tailwind classes for each band's colour. */
export const BAND_TEXT = ["text-b0", "text-b1", "text-b2", "text-b3", "text-b4"] as const;
export const BAND_BG = ["bg-b0", "bg-b1", "bg-b2", "bg-b3", "bg-b4"] as const;
export const BAND_SOFT = ["bg-b0/15", "bg-b1/15", "bg-b2/15", "bg-b3/15", "bg-b4/15"] as const;
export const BAND_BORDER = ["border-b0", "border-b1", "border-b2", "border-b3", "border-b4"] as const;

export type RQuestion = {
  id: string;
  label: string;
  fullMarks: number;
  chapter: string;
  subchapter: string | null;
  type: string;
  bloom: string;
  demands: string[];
};
export type RStudent = { id: string; name: string; rollNo: string; code: string; sectionId: string; section: string };
/** marks[studentId][questionId] = obtained marks, or null for N/A or blank. */
export type MarkTable = Record<string, Record<string, number | null>>;

export type Agg = { o: number; f: number; p: number; band: Band; n: number };

/** Average obtained / full over some students and questions. */
export function agg(marks: MarkTable, studentIds: string[], questions: RQuestion[]): Agg {
  let o = 0, f = 0;
  for (const s of studentIds) for (const q of questions) { o += marks[s]?.[q.id] ?? 0; f += q.fullMarks; }
  const p = f ? (o * 100) / f : 0;
  const n = studentIds.length || 1;
  return { o: o / n, f: f / n, p, band: band(p), n: questions.length };
}

/** Groups questions by a key, in the order of `order` (master-data order), dropping empty groups. */
export function groupBy(questions: RQuestion[], key: (q: RQuestion) => string | string[], order: string[]): [string, RQuestion[]][] {
  const map = new Map<string, RQuestion[]>();
  for (const q of questions) {
    const ks = key(q);
    for (const k of Array.isArray(ks) ? ks : [ks]) map.set(k, [...(map.get(k) ?? []), q]);
  }
  const keys = [...order.filter((k) => map.has(k)), ...[...map.keys()].filter((k) => !order.includes(k))];
  return keys.map((k) => [k, map.get(k)!]);
}

export const pct = (p: number) => `${Math.round(p)}%`;
