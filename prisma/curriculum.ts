// One-time import of Avin's curriculum list (Grades 8–10, 2026-12-17) into master data.
// Runs from the seed on deploy, exactly once: a marker in AuditLog stops it running again,
// so later edits and deletions on the superadmin's Master data screens are never undone.
import type { PrismaClient } from "../src/generated/prisma/client";
import data from "./data/curriculum-2026-12-17.json";

const IMPORT_ID = "curriculum-grade08-10-2026-12-17";
type Entry = { grade: number; subject: string; chapters: { name: string; subs: string[] }[]; demands: string[] };

// The made-up sample subjects from the first seed, matched to the real names in the list.
const SUBJECT_ALIASES: Record<string, string> = {
  "Compulsory Maths": "Compulsory Mathematics",
  "Compulsory English": "English",
  "अनिवार्य नेपाली": "Nepali",
  "सामाजिक अध्ययन": "Social Studies",
};
// The made-up sample chapters and demands from the first seed; removed when nothing uses them.
const SAMPLE_CHAPTERS = ["Force", "Pressure", "Heat", "Electricity and magnetism", "Chemical reaction", "Cell division", "Heredity",
  "Life cycle of insects", "Sets", "Arithmetic", "Algebra", "Geometry", "Statistics", "Probability", "Measurement", "Force and motion", "Cell biology"];
const SAMPLE_DEMANDS = ["Define", "List", "Explain", "Give reason", "Give example", "Calculate", "Draw diagram", "Write equation", "Compare", "Analyze",
  "Justify", "Prove", "Construct", "Solve", "Draw graph", "Summarise", "Write essay", "Read and answer", "Write", "Fill in the gaps", "Locate on map"];
const DEFAULT_TYPES = ["MCQ", "Very short", "Short", "Long"];

const k = (s: string) => s.trim().toLocaleLowerCase();

export async function importCurriculum(db: PrismaClient) {
  if (await db.auditLog.findFirst({ where: { action: "CURRICULUM_IMPORT", entityId: IMPORT_ID } })) {
    console.log("Curriculum list already imported; skipping.");
    return;
  }
  console.log("Importing the Grade 8–10 curriculum list…");
  const grades = await db.grade.findMany();
  const counts = { subjects: 0, chapters: 0, subchapters: 0, demands: 0, removedSamples: 0 };

  for (const e of data as Entry[]) {
    // Grade: match "Grade 8", "Grade 08", "8" … by its number.
    let grade = grades.find((g) => Number(g.name.match(/\d+/)?.[0]) === e.grade);
    if (!grade) {
      grade = await db.grade.create({ data: { name: `Grade ${e.grade}`, sortOrder: e.grade } });
      grades.push(grade);
    } else if (grade.sortOrder !== e.grade) {
      grade = await db.grade.update({ where: { id: grade.id }, data: { sortOrder: e.grade } });
    }

    // Subject: same name, or the sample subject it replaces (renamed to the real name).
    const subjects = await db.subject.findMany({ where: { gradeId: grade.id } });
    let subject = subjects.find((s) => k(s.name) === k(e.subject));
    if (!subject && SUBJECT_ALIASES[e.subject]) {
      const old = subjects.find((s) => k(s.name) === k(SUBJECT_ALIASES[e.subject]));
      if (old) subject = await db.subject.update({ where: { id: old.id }, data: { name: e.subject } });
    }
    if (!subject) {
      subject = await db.subject.create({ data: { gradeId: grade.id, name: e.subject, sortOrder: subjects.length + 1 } });
      counts.subjects++;
    }
    const subjectId = subject.id;

    // Remove unused sample chapters and demands that the real list doesn't have.
    const wantedCh = new Set(e.chapters.map((c) => k(c.name)));
    const samples = await db.chapter.findMany({
      where: { subjectId, name: { in: SAMPLE_CHAPTERS } },
      include: { _count: { select: { questions: true } }, subchapters: { include: { _count: { select: { questions: true } } } } },
    });
    for (const c of samples) {
      if (wantedCh.has(k(c.name)) || c._count.questions || c.subchapters.some((s) => s._count.questions)) continue;
      await db.subchapter.deleteMany({ where: { chapterId: c.id } });
      await db.chapter.delete({ where: { id: c.id } });
      counts.removedSamples++;
    }
    const wantedDm = new Set(e.demands.map(k));
    const sampleDemands = await db.demand.findMany({ where: { subjectId, name: { in: SAMPLE_DEMANDS } }, include: { _count: { select: { questions: true } } } });
    for (const d of sampleDemands) {
      if (wantedDm.has(k(d.name)) || d._count.questions) continue;
      await db.demand.delete({ where: { id: d.id } });
      counts.removedSamples++;
    }

    // Chapters (in the list's order), then their subchapters.
    const haveCh = await db.chapter.findMany({ where: { subjectId } });
    const newCh = e.chapters.filter((c) => !haveCh.some((h) => k(h.name) === k(c.name)));
    if (newCh.length) {
      await db.chapter.createMany({ data: newCh.map((c) => ({ subjectId, name: c.name, sortOrder: e.chapters.indexOf(c) + 1 })), skipDuplicates: true });
      counts.chapters += newCh.length;
    }
    const chapters = await db.chapter.findMany({ where: { subjectId }, include: { subchapters: true } });
    for (const c of e.chapters) {
      const ch = chapters.find((h) => k(h.name) === k(c.name));
      if (!ch || c.subs.length === 0) continue;
      const add = c.subs.filter((s) => !ch.subchapters.some((h) => k(h.name) === k(s)));
      if (!add.length) continue;
      await db.subchapter.createMany({ data: add.map((s) => ({ chapterId: ch.id, name: s, sortOrder: c.subs.indexOf(s) + 1 })), skipDuplicates: true });
      counts.subchapters += add.length;
    }

    // Demands.
    const haveDm = await db.demand.findMany({ where: { subjectId } });
    const addDm = e.demands.filter((d) => !haveDm.some((h) => k(h.name) === k(d)));
    if (addDm.length) {
      await db.demand.createMany({ data: addDm.map((d) => ({ subjectId, name: d, sortOrder: e.demands.indexOf(d) + 1 })), skipDuplicates: true });
      counts.demands += addDm.length;
    }

    // Question types aren't in the list; give new subjects the usual four so exams can be tagged.
    if ((await db.questionType.count({ where: { subjectId } })) === 0) {
      await db.questionType.createMany({ data: DEFAULT_TYPES.map((name, i) => ({ subjectId, name, sortOrder: i + 1 })) });
    }
  }

  await db.auditLog.create({ data: { action: "CURRICULUM_IMPORT", entityType: "MasterData", entityId: IMPORT_ID, details: counts } });
  console.log("Curriculum imported:", counts);
}

const TYPES_IMPORT_ID = "question-types-checklists-2026-12-17";
type TypesEntry = { grade: number; subject: string; types: string[] };

/**
 * One-time import (Avin, 2026-12-17): the checklist names from the curriculum sheet become each
 * subject's question types, once each. The four placeholder types are removed where nothing uses them.
 * Subjects are matched by grade number and name; a subject that no longer exists is skipped.
 */
export async function importQuestionTypes(db: PrismaClient) {
  if (await db.auditLog.findFirst({ where: { action: "QTYPES_IMPORT", entityId: TYPES_IMPORT_ID } })) {
    console.log("Question types already imported; skipping.");
    return;
  }
  const { default: list } = await import("./data/question-types-2026-12-17.json");
  const grades = await db.grade.findMany({ include: { subjects: true } });
  const counts = { added: 0, removedPlaceholders: 0, skippedSubjects: [] as string[] };
  for (const e of list as TypesEntry[]) {
    const grade = grades.find((g) => Number(g.name.match(/\d+/)?.[0]) === e.grade);
    const subject = grade?.subjects.find((s) => k(s.name) === k(e.subject));
    if (!subject) {
      counts.skippedSubjects.push(`Grade ${e.grade} ${e.subject}`);
      continue;
    }
    const wanted = new Set(e.types.map(k));
    const have = await db.questionType.findMany({ where: { subjectId: subject.id }, include: { _count: { select: { questions: true } } } });
    for (const t of have) {
      if (DEFAULT_TYPES.includes(t.name) && !wanted.has(k(t.name)) && t._count.questions === 0) {
        await db.questionType.delete({ where: { id: t.id } });
        counts.removedPlaceholders++;
      }
    }
    const add = e.types.filter((t) => !have.some((h) => k(h.name) === k(t)));
    if (add.length) {
      await db.questionType.createMany({ data: add.map((name) => ({ subjectId: subject.id, name, sortOrder: e.types.indexOf(name) + 1 })), skipDuplicates: true });
      counts.added += add.length;
    }
  }
  await db.auditLog.create({ data: { action: "QTYPES_IMPORT", entityType: "MasterData", entityId: TYPES_IMPORT_ID, details: counts } });
  console.log("Question types imported:", counts);
}

const RESTORE_ID = "restore-english-nepali-chapters-2026-12-17";

/**
 * One-time (Avin, 2026-12-17): English and Nepali chapters were deleted, then Avin chose per-subject
 * switches instead. This puts their chapters and subchapters back from the same sheet, only for
 * English/Nepali subjects that now have no chapters at all.
 */
export async function restoreLanguageChapters(db: PrismaClient) {
  if (await db.auditLog.findFirst({ where: { action: "CHAPTERS_RESTORE", entityId: RESTORE_ID } })) return;
  const grades = await db.grade.findMany({ include: { subjects: { include: { _count: { select: { chapters: true } } } } } });
  let restored = 0;
  for (const e of data as Entry[]) {
    if (!/english|nepali|नेपाली/i.test(e.subject)) continue;
    const grade = grades.find((g) => Number(g.name.match(/\d+/)?.[0]) === e.grade);
    const subject = grade?.subjects.find((s) => k(s.name) === k(e.subject));
    if (!subject || subject._count.chapters > 0) continue;
    for (const [i, c] of e.chapters.entries()) {
      const ch = await db.chapter.create({ data: { subjectId: subject.id, name: c.name, sortOrder: i + 1 } });
      if (c.subs.length) await db.subchapter.createMany({ data: c.subs.map((s, j) => ({ chapterId: ch.id, name: s, sortOrder: j + 1 })), skipDuplicates: true });
      restored++;
    }
  }
  await db.auditLog.create({ data: { action: "CHAPTERS_RESTORE", entityType: "MasterData", entityId: RESTORE_ID, details: { restored } } });
  console.log("English/Nepali chapters restored:", restored);
}

const REMOVE_ID = "g10-extra-subjects-2026-12-18";
/**
 * Avin (2026-12-18): Grade 10 keeps only Compulsory Science, Compulsory Maths, Nepali, English and Social.
 * Runs once and removes "अनिवार्य गणित" and "अनिवार्य विज्ञान" with their chapters, subchapters, demands,
 * question types and teacher assignments. A subject that already has an exam is left alone.
 */
export async function removeGrade10ExtraSubjects(db: PrismaClient) {
  if (await db.auditLog.findFirst({ where: { action: "SUBJECTS_REMOVE", entityId: REMOVE_ID } })) return;
  const grade = (await db.grade.findMany()).find((g) => Number(g.name.match(/\d+/)?.[0]) === 10);
  const subjects = grade ? await db.subject.findMany({ where: { gradeId: grade.id, name: { in: ["अनिवार्य गणित", "अनिवार्य विज्ञान"] } } }) : [];
  const removed: string[] = [], kept: string[] = [];
  for (const s of subjects) {
    if (await db.exam.count({ where: { subjectId: s.id } })) { kept.push(s.name); continue; }
    await db.$transaction([
      db.teacherSubject.deleteMany({ where: { subjectId: s.id } }),
      db.subchapter.deleteMany({ where: { chapter: { subjectId: s.id } } }),
      db.chapter.deleteMany({ where: { subjectId: s.id } }),
      db.demand.deleteMany({ where: { subjectId: s.id } }),
      db.questionType.deleteMany({ where: { subjectId: s.id } }),
      db.subject.delete({ where: { id: s.id } }),
    ]);
    removed.push(s.name);
  }
  await db.auditLog.create({ data: { action: "SUBJECTS_REMOVE", entityType: "MasterData", entityId: REMOVE_ID, details: { removed, kept } } });
  console.log("Grade 10 subjects removed:", removed, "kept (has exams):", kept);
}
