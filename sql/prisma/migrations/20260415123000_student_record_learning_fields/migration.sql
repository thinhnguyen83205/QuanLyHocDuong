-- AlterTable
ALTER TABLE "StudentRecord"
ADD COLUMN "subjectScores" JSONB,
ADD COLUMN "achievement8Week" TEXT,
ADD COLUMN "achievementMidterm" TEXT,
ADD COLUMN "achievementFinal" TEXT;
