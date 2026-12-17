-- Skill-based subjects are tagged without chapters (Avin, 2026-12-17): English and Nepali.
ALTER TABLE "Subject" ADD COLUMN "usesChapters" BOOLEAN NOT NULL DEFAULT true;
UPDATE "Subject" SET "usesChapters" = false
WHERE "name" ILIKE '%english%' OR "name" ILIKE '%nepali%' OR "name" LIKE '%नेपाली%';

-- Avin, 2026-12-17: delete the chapters and subchapters of these skill-based subjects.
-- Questions that were tagged with one keep everything else; only the chapter tag is cleared.
UPDATE "Question" q SET "chapterId" = NULL, "subchapterId" = NULL
FROM "Exam" e JOIN "Subject" s ON s.id = e."subjectId"
WHERE q."examId" = e.id AND NOT s."usesChapters";
DELETE FROM "Subchapter" sc USING "Chapter" c, "Subject" s
WHERE sc."chapterId" = c.id AND c."subjectId" = s.id AND NOT s."usesChapters";
DELETE FROM "Chapter" c USING "Subject" s
WHERE c."subjectId" = s.id AND NOT s."usesChapters";
