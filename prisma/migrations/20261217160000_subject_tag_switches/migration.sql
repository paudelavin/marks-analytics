-- Per-subject switches for chapters, demands and question types (Avin, 2026-12-17).
-- Everything starts switched on, which also undoes the earlier English/Nepali chapter switch-off.
ALTER TABLE "Subject" ADD COLUMN "usesDemands" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Subject" ADD COLUMN "usesTypes" BOOLEAN NOT NULL DEFAULT true;
UPDATE "Subject" SET "usesChapters" = true;
