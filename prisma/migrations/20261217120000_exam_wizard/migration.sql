-- AlterTable
ALTER TABLE "Exam" DROP COLUMN "paperFileKey",
ADD COLUMN     "paperSize" INTEGER;

-- AlterTable
ALTER TABLE "Question" ALTER COLUMN "fullMarks" DROP NOT NULL,
ALTER COLUMN "chapterId" DROP NOT NULL,
ALTER COLUMN "bloom" DROP NOT NULL;

-- CreateTable
CREATE TABLE "ExamFile" (
    "examId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamFile_pkey" PRIMARY KEY ("examId")
);

-- AddForeignKey
ALTER TABLE "ExamFile" ADD CONSTRAINT "ExamFile_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

