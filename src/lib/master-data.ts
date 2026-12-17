import "server-only";
import { db } from "@/lib/db";

// The six kinds of master data the superadmin manages, and what each one hangs off.
export const KINDS = ["grade", "subject", "chapter", "subchapter", "demand", "questionType"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABEL: Record<Kind, string> = {
  grade: "grade",
  subject: "subject",
  chapter: "chapter",
  subchapter: "subchapter",
  demand: "demand",
  questionType: "question type",
};

/** Why an item can't be deleted, or null when it can. Nothing in use is ever deleted. */
export async function deleteBlocker(kind: Kind, id: string): Promise<string | null> {
  const parts: string[] = [];
  const add = (n: number, one: string, many = `${one}s`) => n > 0 && parts.push(`${n} ${n === 1 ? one : many}`);
  switch (kind) {
    case "grade": {
      const [subjects, licences, requests, sections] = await Promise.all([
        db.subject.count({ where: { gradeId: id } }),
        db.licence.count({ where: { gradeId: id } }),
        db.licenceRequestGrade.count({ where: { gradeId: id } }),
        db.section.count({ where: { gradeId: id } }),
      ]);
      add(subjects, "subject");
      add(licences + requests, "licence or request", "licences or requests");
      add(sections, "section");
      break;
    }
    case "subject": {
      const [chapters, demands, types, exams, assignments] = await Promise.all([
        db.chapter.count({ where: { subjectId: id } }),
        db.demand.count({ where: { subjectId: id } }),
        db.questionType.count({ where: { subjectId: id } }),
        db.exam.count({ where: { subjectId: id } }),
        db.teacherAssignment.count({ where: { subjectId: id } }),
      ]);
      add(chapters, "chapter");
      add(demands, "demand");
      add(types, "question type");
      add(exams, "exam");
      add(assignments, "teacher assignment");
      break;
    }
    case "chapter": {
      const [subs, questions] = await Promise.all([
        db.subchapter.count({ where: { chapterId: id } }),
        db.question.count({ where: { chapterId: id } }),
      ]);
      add(subs, "subchapter");
      add(questions, "exam question");
      break;
    }
    case "subchapter":
      add(await db.question.count({ where: { subchapterId: id } }), "exam question");
      break;
    case "demand":
      add(await db.questionDemand.count({ where: { demandId: id } }), "exam question");
      break;
    case "questionType":
      add(await db.question.count({ where: { questionTypeId: id } }), "exam question");
      break;
  }
  return parts.length ? `It still has ${parts.join(", ")}. Remove those first.` : null;
}
