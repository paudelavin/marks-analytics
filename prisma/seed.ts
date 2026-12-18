// Fills a fresh database with the prototype's master data and a few demo logins.
// Run with: pnpm db:seed   (safe to run twice; existing rows are kept).
// On Vercel it runs on every deploy, so it only ever adds what is missing.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { directDatabaseUrl } from "../src/lib/db-url";
import { importCurriculum, importQuestionTypes, restoreLanguageChapters, removeGrade10ExtraSubjects } from "./curriculum";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: directDatabaseUrl() }) });

type Ch = { n: string; s: string[] };
const SCI10: Ch[] = [
  { n: "Force", s: ["Gravitation", "Free fall", "Mass and weight"] },
  { n: "Pressure", s: ["Archimedes' principle", "Flotation"] },
  { n: "Heat", s: ["Specific heat capacity", "Thermal equilibrium"] },
  { n: "Electricity and magnetism", s: ["AC and DC", "Electric motor"] },
  { n: "Chemical reaction", s: ["Types of reaction", "Factors affecting reaction rate"] },
  { n: "Cell division", s: ["Mitosis", "Meiosis"] },
  { n: "Heredity", s: ["Mendel's law", "Sex determination", "Nucleic acid"] },
  { n: "Life cycle of insects", s: ["Honey bee", "Silkworm"] },
];
const MATH: Ch[] = [
  { n: "Sets", s: ["Venn diagrams"] },
  { n: "Arithmetic", s: ["Compound interest", "Population growth"] },
  { n: "Algebra", s: ["HCF and LCM", "Equations"] },
  { n: "Geometry", s: ["Area", "Circles"] },
  { n: "Statistics", s: ["Mean", "Median"] },
  { n: "Probability", s: [] },
];
const SCI9: Ch[] = [
  { n: "Measurement", s: ["Units", "Errors"] },
  { n: "Force and motion", s: ["Velocity", "Acceleration"] },
  { n: "Cell biology", s: ["Cell structure"] },
];
const DEMANDS: Record<string, string[]> = {
  "Compulsory Science": ["Define", "List", "Explain", "Give reason", "Give example", "Calculate", "Draw diagram", "Write equation", "Compare", "Analyze", "Justify"],
  "Compulsory Mathematics": ["Calculate", "Prove", "Construct", "Solve", "Draw graph", "Explain"],
  Nepali: ["Explain", "Define", "Summarise", "Write essay", "Give example"],
  English: ["Read and answer", "Write", "Fill in the gaps", "Summarise"],
  "Social Studies": ["Explain", "List", "Compare", "Locate on map"],
};
const TYPES = ["MCQ", "Very short", "Short", "Long"];

const MASTER: { grade: string; subjects: { name: string; chapters: Ch[] }[] }[] = [
  {
    grade: "Grade 9",
    subjects: [
      { name: "Compulsory Science", chapters: SCI9 },
      { name: "Compulsory Mathematics", chapters: MATH.slice(0, 4) },
      { name: "English", chapters: [] },
      { name: "Nepali", chapters: [] },
    ],
  },
  {
    grade: "Grade 10",
    subjects: [
      { name: "Compulsory Science", chapters: SCI10 },
      { name: "Compulsory Mathematics", chapters: MATH },
      { name: "Nepali", chapters: [] },
      { name: "English", chapters: [] },
      { name: "Social Studies", chapters: [] },
    ],
  },
];

async function seedMasterData() {
  // Only fill an empty database. After that, master data belongs to the superadmin's screens,
  // and skipping it keeps every deploy fast.
  if ((await db.grade.count()) > 0) {
    console.log("Master data already present; skipping.");
    return;
  }
  for (const [gi, g] of MASTER.entries()) {
    const grade = await db.grade.upsert({ where: { name: g.grade }, update: {}, create: { name: g.grade, sortOrder: gi + 1 } });
    for (const [si, s] of g.subjects.entries()) {
      const subject = await db.subject.upsert({
        where: { gradeId_name: { gradeId: grade.id, name: s.name } },
        update: {},
        create: { gradeId: grade.id, name: s.name, sortOrder: si + 1 },
      });
      for (const [ci, c] of s.chapters.entries()) {
        const chapter = await db.chapter.upsert({
          where: { subjectId_name: { subjectId: subject.id, name: c.n } },
          update: {},
          create: { subjectId: subject.id, name: c.n, sortOrder: ci + 1 },
        });
        for (const [xi, x] of c.s.entries()) {
          await db.subchapter.upsert({
            where: { chapterId_name: { chapterId: chapter.id, name: x } },
            update: {},
            create: { chapterId: chapter.id, name: x, sortOrder: xi + 1 },
          });
        }
      }
      for (const [di, d] of (DEMANDS[s.name] ?? []).entries()) {
        await db.demand.upsert({
          where: { subjectId_name: { subjectId: subject.id, name: d } },
          update: {},
          create: { subjectId: subject.id, name: d, sortOrder: di + 1 },
        });
      }
      for (const [ti, t] of TYPES.entries()) {
        await db.questionType.upsert({
          where: { subjectId_name: { subjectId: subject.id, name: t } },
          update: {},
          create: { subjectId: subject.id, name: t, sortOrder: ti + 1 },
        });
      }
    }
  }
}

async function upsertUser(email: string, name: string, role: "SUPERADMIN" | "SCHOOL" | "TEACHER" | "STUDENT", password: string, organisationId?: string) {
  console.log(`Ensuring ${role.toLowerCase()} account`);
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return existing;
  return db.user.create({ data: { email, name, role, organisationId, passwordHash: await bcrypt.hash(password, 12) } });
}

async function seedSuperadmin() {
  const email = process.env.SEED_SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_SUPERADMIN_PASSWORD;
  if (!email || !password) {
    console.log("No SEED_SUPERADMIN_EMAIL / SEED_SUPERADMIN_PASSWORD set; skipping superadmin.");
    return;
  }
  if (password.length < 10) throw new Error("SEED_SUPERADMIN_PASSWORD must be at least 10 characters.");
  await upsertUser(email, "Platform Superadmin", "SUPERADMIN", password);
}

async function seedDemoAccounts() {
  const demoPassword = process.env.SEED_DEMO_PASSWORD ?? "demo1234";

  // One demo school with a section, a teacher and a student, to try each role's login.
  const owner = await upsertUser("school@demo.np", "Janajyoti Secondary School", "SCHOOL", demoPassword);
  let org = await db.organisation.findUnique({ where: { ownerId: owner.id } });
  if (!org) {
    org = await db.organisation.create({ data: { type: "SCHOOL", name: "Janajyoti Secondary School", place: "Lalitpur", ownerId: owner.id } });
    await db.user.update({ where: { id: owner.id }, data: { organisationId: org.id } });
  }
  const grade10 = await db.grade.findUniqueOrThrow({ where: { name: "Grade 10" } });
  const section = await db.section.upsert({
    where: { organisationId_gradeId_name: { organisationId: org.id, gradeId: grade10.id, name: "A" } },
    update: {},
    create: { organisationId: org.id, gradeId: grade10.id, name: "A" },
  });
  const teacher = await upsertUser("teacher@demo.np", "Sarita Koirala", "TEACHER", demoPassword, org.id);
  const science = await db.subject.findUniqueOrThrow({ where: { gradeId_name: { gradeId: grade10.id, name: "Compulsory Science" } } });
  await db.teacherSection.upsert({
    where: { teacherId_sectionId: { teacherId: teacher.id, sectionId: section.id } },
    update: {},
    create: { teacherId: teacher.id, sectionId: section.id },
  });
  await db.teacherSubject.upsert({
    where: { teacherId_subjectId: { teacherId: teacher.id, subjectId: science.id } },
    update: {},
    create: { teacherId: teacher.id, subjectId: science.id },
  });
  const studentUser = await upsertUser("student@demo.np", "Ram Thapa", "STUDENT", demoPassword, org.id);
  await db.student.upsert({
    where: { userId: studentUser.id },
    update: {},
    create: { userId: studentUser.id, sectionId: section.id, rollNo: "2", studentCode: "JSS-10A-02" },
  });
}

async function main() {
  await seedMasterData();
  await importCurriculum(db);
  await importQuestionTypes(db);
  await restoreLanguageChapters(db);
  await removeGrade10ExtraSubjects(db);
  await seedSuperadmin();
  // Demo school, teacher and student: only when asked for (never on the live site).
  if (process.env.SEED_DEMO_ACCOUNTS === "true") await seedDemoAccounts();
  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
