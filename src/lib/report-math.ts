// Report maths, shared by every report screen. No database access here.
//
// Rules (Avin, 2026-12-18): CDC/NEB letter grading (Letter Grading Directive 2078) everywhere.
// - Every score gets a letter grade: A+ 90+, A 80+, B+ 70+, B 60+, C+ 50+, C 40+, D 35+, NG below 35.
// - Colours group the grades: A+/A green, B+/B blue, C+/C/D amber, NG red; grey is kept for N/A and absent.
// - Demands and question types: answered well = A+ to B (60%+), partial = C+ to D (35% to <60%), missed = NG (<35%).
// - A group's score is total obtained ÷ total full marks (an average per student).
// - N/A and blank cells count as 0 obtained (shown separately); absent students are left out of group averages.

export type Band = { k: 0 | 1 | 2 | 3 | 4; g: string; min: number; gpa: number | null; en: string; np: string; range: string; meaning: string };
export const BANDS: Band[] = [
  { k: 4, g: "A+", min: 90, gpa: 4.0, en: "Outstanding", np: "उत्कृष्ट", range: "90% – 100%", meaning: "Complete mastery and accurate work throughout." },
  { k: 4, g: "A", min: 80, gpa: 3.6, en: "Excellent", np: "अति उत्तम", range: "80% – <90%", meaning: "Strong mastery with very small slips." },
  { k: 3, g: "B+", min: 70, gpa: 3.2, en: "Very good", np: "उत्तम", range: "70% – <80%", meaning: "Solid understanding with minor omissions." },
  { k: 3, g: "B", min: 60, gpa: 2.8, en: "Good", np: "राम्रो", range: "60% – <70%", meaning: "Good understanding with some errors." },
  { k: 2, g: "C+", min: 50, gpa: 2.4, en: "Satisfactory", np: "सन्तोषजनक", range: "50% – <60%", meaning: "Partial grasp; needs more practice." },
  { k: 2, g: "C", min: 40, gpa: 2.0, en: "Acceptable", np: "स्वीकार्य", range: "40% – <50%", meaning: "Basic grasp of the key ideas only." },
  { k: 2, g: "D", min: 35, gpa: 1.6, en: "Basic", np: "आधारभूत", range: "35% – <40%", meaning: "Just meets the CDC 35% pass mark." },
  { k: 1, g: "NG", min: 0, gpa: null, en: "Not graded", np: "ग्रेड नदिइएको", range: "below 35%", meaning: "Below the 35% pass mark; needs re-teaching." },
];
/** Shown in place of a grade for a student marked absent. */
export const ABSENT_BAND: Band = { k: 0, g: "Abs", min: 0, gpa: null, en: "Absent", np: "अनुपस्थित", range: "", meaning: "Did not sit the exam." };

/** The CDC letter grade for a percentage. */
export const band = (p: number): Band => BANDS.find((b) => p >= b.min) ?? BANDS[BANDS.length - 1];
export const grade = band;

export type Level = "well" | "partial" | "missed";
/** The grade range of each level, for labels. */
export const LEVEL_GRADES: Record<Level, string> = { well: "A+ to B", partial: "C+ to D", missed: "NG" };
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
export type RStudent = { id: string; name: string; rollNo: string; code: string; sectionId: string; section: string; /** Profile photo URL, if the student uploaded one. */ photo?: string | null };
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
