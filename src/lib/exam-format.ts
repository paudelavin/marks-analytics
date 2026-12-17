// Exam helpers that run on both the server and the browser (no database access here).

export type ExamStep = "details" | "numbering" | "questions" | "preview" | "marks" | "report";
export const STEPS: { key: ExamStep; label: string; np: string }[] = [
  { key: "details", label: "Upload and assign", np: "प्रश्नपत्र" },
  { key: "numbering", label: "Numbering", np: "प्रश्न क्रम" },
  { key: "questions", label: "Set up questions", np: "प्रश्न विवरण" },
  { key: "preview", label: "Preview", np: "पूर्वावलोकन" },
  { key: "marks", label: "Enter marks", np: "प्राप्ताङ्क" },
  { key: "report", label: "Reports", np: "प्रतिवेदन" },
];

export const BLOOM = [
  { key: "KNOWLEDGE", en: "Knowledge", np: "ज्ञान", hint: "Recall facts, terms and definitions" },
  { key: "UNDERSTANDING", en: "Understanding", np: "बोध", hint: "Explain ideas in their own words" },
  { key: "APPLICATION", en: "Application", np: "प्रयोग", hint: "Use knowledge in a new situation" },
  { key: "HIGHER_ABILITY", en: "Higher ability", np: "उच्च दक्षता", hint: "Analyse, evaluate or create" },
] as const;
export type BloomKey = (typeof BLOOM)[number]["key"];

export type Style = "NUMERIC" | "ALPHA" | "ROMAN" | "NEPALI" | "MANUAL";
export const MAX_QUESTIONS = 60;
export const MAX_PAPER_BYTES = 4 * 1024 * 1024;

const NEPALI = "क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह".split(" ");

function roman(n: number) {
  const map: [number, string][] = [[50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
  let out = "";
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}
function alpha(i: number): string {
  return i < 26 ? String.fromCharCode(97 + i) : alpha(Math.floor(i / 26) - 1) + alpha(i % 26);
}
function nepali(i: number): string {
  return i < NEPALI.length ? NEPALI[i] : nepali(Math.floor(i / NEPALI.length) - 1) + NEPALI[i % NEPALI.length];
}

/** The label of question i (0-based) in a numbering style. Manual labels are typed by the teacher. */
export function autoLabel(style: Exclude<Style, "MANUAL">, i: number) {
  if (style === "ALPHA") return alpha(i);
  if (style === "ROMAN") return roman(i + 1);
  if (style === "NEPALI") return nepali(i);
  return String(i + 1);
}

export const STYLES: { key: Style; label: string }[] = [
  { key: "NUMERIC", label: "1, 2, 3" },
  { key: "ALPHA", label: "a, b, c" },
  { key: "ROMAN", label: "i, ii, iii" },
  { key: "NEPALI", label: "क, ख, ग" },
  { key: "MANUAL", label: "Manual" },
];

/** Which tags a subject uses; the superadmin switches each one per subject. */
export type TagFlags = { usesChapters: boolean; usesDemands: boolean; usesTypes: boolean };
export const ALL_TAGS: TagFlags = { usesChapters: true, usesDemands: true, usesTypes: true };

/** A question is complete when it has a full mark, a Bloom level and every tag its subject uses. */
export function isQuestionComplete(q: {
  fullMarks: unknown;
  chapterId: string | null;
  questionTypeId: string | null;
  bloom: string | null;
  demands: unknown[];
}, f: TagFlags = ALL_TAGS) {
  return q.fullMarks != null && Number(q.fullMarks) > 0 && !!q.bloom
    && (!f.usesChapters || !!q.chapterId)
    && (!f.usesTypes || !!q.questionTypeId)
    && (!f.usesDemands || q.demands.length > 0);
}

export const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/**
 * Reads one marks cell as typed by a teacher.
 * "" = blank, "N/A" (or NA) = not attempted, "*" = absent, a number in 0.5 steps from 0 to full marks.
 */
export type Cell = { kind: "BLANK" } | { kind: "NA" } | { kind: "ABSENT" } | { kind: "SCORE"; value: number } | { kind: "ERROR"; error: string };
export function parseCell(raw: string, fullMarks: number): Cell {
  const v = raw.trim().toUpperCase();
  if (!v || v === "-") return { kind: "BLANK" };
  if (v === "N/A" || v === "NA" || v === "N.A.") return { kind: "NA" };
  if (v === "*") return { kind: "ABSENT" };
  const n = Number(v);
  if (!Number.isFinite(n)) return { kind: "ERROR", error: `"${raw.trim()}" isn't a mark. Use a number, N/A or *.` };
  if (n < 0) return { kind: "ERROR", error: "A mark can't be negative." };
  if (n > fullMarks) return { kind: "ERROR", error: `${fmt(n)} is more than the full mark of ${fmt(fullMarks)}.` };
  if (Math.round(n * 2) !== n * 2) return { kind: "ERROR", error: "Use whole or half marks, like 2 or 2.5." };
  return { kind: "SCORE", value: n };
}
