"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { audit, logged } from "@/lib/audit";
import { KINDS, KIND_LABEL, deleteBlocker, type Kind } from "@/lib/master-data";

export type ActionResult = { ok: true } | { ok: false; error: string };

const SaveSchema = z.object({
  kind: z.enum(KINDS),
  id: z.string().optional(), // present = rename
  parentId: z.string().optional(), // required when creating anything but a grade
  name: z.string().trim().min(1, "Enter a name.").max(200, "Keep the name under 200 characters."),
});

async function nextOrder(kind: Kind, parentId?: string) {
  const agg = (where: object) => ({ where, _max: { sortOrder: true } }) as const;
  let max: number | null = null;
  switch (kind) {
    case "grade": max = (await db.grade.aggregate(agg({})))._max.sortOrder; break;
    case "subject": max = (await db.subject.aggregate(agg({ gradeId: parentId })))._max.sortOrder; break;
    case "chapter": max = (await db.chapter.aggregate(agg({ subjectId: parentId })))._max.sortOrder; break;
    case "subchapter": max = (await db.subchapter.aggregate(agg({ chapterId: parentId })))._max.sortOrder; break;
    case "demand": max = (await db.demand.aggregate(agg({ subjectId: parentId })))._max.sortOrder; break;
    case "questionType": max = (await db.questionType.aggregate(agg({ subjectId: parentId })))._max.sortOrder; break;
  }
  return (max ?? 0) + 1;
}

/** Creates or renames one master-data item. */
async function saveItem__run(input: z.input<typeof SaveSchema>): Promise<ActionResult> {
  const user = await requireRole("SUPERADMIN");
  const parsed = SaveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { kind, id, parentId, name } = parsed.data;
  if (!id && kind !== "grade" && !parentId) return { ok: false, error: "Missing parent." };

  try {
    let savedId: string;
    if (id) {
      const data = { name };
      switch (kind) {
        case "grade": await db.grade.update({ where: { id }, data }); break;
        case "subject": await db.subject.update({ where: { id }, data }); break;
        case "chapter": await db.chapter.update({ where: { id }, data }); break;
        case "subchapter": await db.subchapter.update({ where: { id }, data }); break;
        case "demand": await db.demand.update({ where: { id }, data }); break;
        case "questionType": await db.questionType.update({ where: { id }, data }); break;
      }
      savedId = id;
    } else {
      const sortOrder = await nextOrder(kind, parentId);
      const p = parentId!;
      switch (kind) {
        case "grade": savedId = (await db.grade.create({ data: { name, sortOrder } })).id; break;
        case "subject": savedId = (await db.subject.create({ data: { name, sortOrder, gradeId: p } })).id; break;
        case "chapter": savedId = (await db.chapter.create({ data: { name, sortOrder, subjectId: p } })).id; break;
        case "subchapter": savedId = (await db.subchapter.create({ data: { name, sortOrder, chapterId: p } })).id; break;
        case "demand": savedId = (await db.demand.create({ data: { name, sortOrder, subjectId: p } })).id; break;
        case "questionType": savedId = (await db.questionType.create({ data: { name, sortOrder, subjectId: p } })).id; break;
      }
    }
    await audit(user.id, id ? "MASTER_RENAME" : "MASTER_CREATE", kind, savedId, { name });
  } catch (e) {
    if (isUniqueError(e)) return { ok: false, error: `A ${KIND_LABEL[kind]} called "${name}" already exists here.` };
    throw e;
  }
  revalidatePath("/superadmin/master-data", "layout");
  return { ok: true };
}

/** Deletes one master-data item, but only when nothing uses it. */
async function deleteItem__run(kind: Kind, id: string): Promise<ActionResult> {
  const user = await requireRole("SUPERADMIN");
  if (!KINDS.includes(kind)) return { ok: false, error: "Unknown item." };
  const blocker = await deleteBlocker(kind, id);
  if (blocker) return { ok: false, error: `This ${KIND_LABEL[kind]} can't be deleted. ${blocker}` };

  const where = { where: { id } };
  switch (kind) {
    case "grade": await db.grade.delete(where); break;
    case "subject": await db.subject.delete(where); break;
    case "chapter": await db.chapter.delete(where); break;
    case "subchapter": await db.subchapter.delete(where); break;
    case "demand": await db.demand.delete(where); break;
    case "questionType": await db.questionType.delete(where); break;
  }
  await audit(user.id, "MASTER_DELETE", kind, id);
  revalidatePath("/superadmin/master-data", "layout");
  return { ok: true };
}

function isUniqueError(e: unknown) {
  return typeof e === "object" && e !== null && "code" in e && (e as { code: string }).code === "P2002";
}

const TAGS = ["usesChapters", "usesDemands", "usesTypes"] as const;
export type SubjectTag = (typeof TAGS)[number];

/** Switches one tag (chapters, demands or question types) on or off for a subject. Its master data is kept. */
async function setSubjectTag__run(subjectId: string, tag: SubjectTag, on: boolean): Promise<ActionResult> {
  const admin = await requireRole("SUPERADMIN");
  if (!TAGS.includes(tag)) return { ok: false, error: "Unknown setting." };
  const subject = await db.subject.findUnique({ where: { id: subjectId } });
  if (!subject) return { ok: false, error: "Subject not found." };
  await db.subject.update({ where: { id: subjectId }, data: { [tag]: on } });
  await audit(admin.id, "SUBJECT_TAG_SWITCH", "Subject", subjectId, { [tag]: on });
  revalidatePath("/", "layout");
  return { ok: true };
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function saveItem(...args: Parameters<typeof saveItem__run>) {
  return logged("saveItem", args, () => saveItem__run(...args));
}
export async function deleteItem(...args: Parameters<typeof deleteItem__run>) {
  return logged("deleteItem", args, () => deleteItem__run(...args));
}
export async function setSubjectTag(...args: Parameters<typeof setSubjectTag__run>) {
  return logged("setSubjectTag", args, () => setSubjectTag__run(...args));
}
