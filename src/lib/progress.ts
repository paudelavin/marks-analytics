import "server-only";
import { db } from "@/lib/db";
import { BLOOM } from "@/lib/exam-format";

// Progress over time: the same rules as the reports (lib/report-math.ts), applied exam by exam
// in date order. A score is total obtained ÷ total full marks; N/A and blank count as 0;
// absent students are left out of that exam. Only exams past the draft stage count.

export type PExam = { id: string; title: string; date: Date; teacher: string };
/** Obtained and full marks. */
export type OF = { o: number; f: number };
export type PRow = { id: string; label: string; parent?: string; cells: (OF | null)[] };

export type ProgressData = {
  exams: PExam[];
  /** The group's (or one student's) score in each exam; null when nobody sat it. */
  overall: (OF | null)[];
  present: number[];
  bloom: PRow[];
  chapters: PRow[];
  /** Subchapters, each with `parent` = its chapter id. */
  subchapters: PRow[];
  students: { id: string; name: string; rollNo: string; section: string; cells: (OF | null)[] }[];
  usesChapters: boolean;
};

export type ProgressScope = {
  organisationId: string;
  subjectId: string;
  /** Only exams set by this teacher. */
  createdById?: string;
  /** Only these students (a section, a grade, or one student). */
  studentIds?: string[];
  /** A student's own view: only exams whose report was published to them. */
  publishedFor?: string;
};

const add = (a: OF | null | undefined, o: number, f: number): OF => ({ o: (a?.o ?? 0) + o, f: (a?.f ?? 0) + f });

export async function loadProgress(s: ProgressScope): Promise<ProgressData> {
  const subject = await db.subject.findUnique({ where: { id: s.subjectId }, select: { usesChapters: true } });
  const examRows = await db.exam.findMany({
    where: {
      organisationId: s.organisationId,
      subjectId: s.subjectId,
      status: { not: "DRAFT" },
      ...(s.createdById && { createdById: s.createdById }),
      ...(s.publishedFor && { publications: { some: { studentId: s.publishedFor } } }),
      ...(s.studentIds && { students: { some: { studentId: { in: s.studentIds } } } }),
    },
    select: { id: true, title: true, examDate: true, createdAt: true, createdBy: { select: { name: true } } },
  });
  const exams: PExam[] = examRows
    .map((e) => ({ id: e.id, title: e.title, date: e.examDate ?? e.createdAt, teacher: e.createdBy.name }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const empty: ProgressData = { exams: [], overall: [], present: [], bloom: [], chapters: [], subchapters: [], students: [], usesChapters: !!subject?.usesChapters };
  if (!exams.length) return empty;
  const ids = exams.map((e) => e.id);
  const col = new Map(ids.map((id, i) => [id, i]));
  const only = s.publishedFor ? [s.publishedFor] : s.studentIds;

  const rows = await db.$queryRaw<{ examId: string; studentId: string; chapterId: string | null; subchapterId: string | null; bloom: string | null; o: number; f: number }[]>`
    SELECT m."examId", m."studentId", q."chapterId", q."subchapterId", q."bloom"::text AS bloom,
           COALESCE(SUM(CASE WHEN m.status = 'SCORED' THEN m.value ELSE 0 END), 0)::float8 AS o,
           COALESCE(SUM(q."fullMarks"), 0)::float8 AS f
    FROM "Mark" m JOIN "Question" q ON q.id = m."questionId"
    WHERE m."examId" = ANY(${ids}::text[]) AND m.status <> 'ABSENT'
      AND (${only ?? null}::text[] IS NULL OR m."studentId" = ANY(${only ?? []}::text[]))
    GROUP BY 1, 2, 3, 4, 5`;

  const n = exams.length;
  const blank = () => Array<OF | null>(n).fill(null);
  const overall = blank();
  const presentSets = exams.map(() => new Set<string>());
  const per = new Map<string, (OF | null)[]>();
  const bloom = new Map<string, (OF | null)[]>();
  const ch = new Map<string, (OF | null)[]>();
  const sub = new Map<string, (OF | null)[]>();
  const bump = (m: Map<string, (OF | null)[]>, k: string, i: number, o: number, f: number) => {
    if (!m.has(k)) m.set(k, blank());
    const arr = m.get(k)!;
    arr[i] = add(arr[i], o, f);
  };
  for (const r of rows) {
    const i = col.get(r.examId)!;
    overall[i] = add(overall[i], r.o, r.f);
    presentSets[i].add(r.studentId);
    bump(per, r.studentId, i, r.o, r.f);
    bump(bloom, r.bloom ?? "KNOWLEDGE", i, r.o, r.f);
    if (r.chapterId) bump(ch, r.chapterId, i, r.o, r.f);
    if (r.subchapterId) bump(sub, r.subchapterId, i, r.o, r.f);
  }

  const [chapters, subchapters, students] = await Promise.all([
    db.chapter.findMany({ where: { id: { in: [...ch.keys()] } }, select: { id: true, name: true, sortOrder: true } }),
    db.subchapter.findMany({ where: { id: { in: [...sub.keys()] } }, select: { id: true, name: true, sortOrder: true, chapterId: true } }),
    db.student.findMany({ where: { id: { in: [...per.keys()] } }, select: { id: true, rollNo: true, user: { select: { name: true } }, section: { select: { name: true } } } }),
  ]);

  return {
    exams,
    overall,
    present: presentSets.map((x) => x.size),
    bloom: BLOOM.filter((b) => bloom.has(b.key)).map((b) => ({ id: b.key, label: b.en, cells: bloom.get(b.key)! })),
    chapters: chapters.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)).map((c) => ({ id: c.id, label: c.name, cells: ch.get(c.id)! })),
    subchapters: subchapters.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)).map((c) => ({ id: c.id, label: c.name, parent: c.chapterId, cells: sub.get(c.id)! })),
    students: students
      .map((st) => ({ id: st.id, name: st.user.name, rollNo: st.rollNo, section: st.section.name, cells: per.get(st.id)! }))
      .sort((a, b) => a.section.localeCompare(b.section) || a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true })),
    usesChapters: !!subject?.usesChapters,
  };
}
