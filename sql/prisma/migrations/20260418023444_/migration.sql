-- DropIndex
DROP INDEX "Student_name_idx";

-- DropIndex
DROP INDEX "Subject_code_idx";

-- DropIndex
DROP INDEX "Teacher_name_idx";

-- DropIndex
DROP INDEX "Timetable_academicYear_dayOfWeek_period_idx";

-- AlterTable
ALTER TABLE "ScoreEntry" ALTER COLUMN "evaluatedAt" SET DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "updatedAt" DROP DEFAULT;
