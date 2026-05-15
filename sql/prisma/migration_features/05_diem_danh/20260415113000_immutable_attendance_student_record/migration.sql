-- CreateTable
CREATE TABLE "StudentRecord" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "academicYear" TEXT NOT NULL,
    "classId" INTEGER NOT NULL,
    "conduct" TEXT,
    "gpa" DOUBLE PRECISION,
    "absenceCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentRecord_studentId_academicYear_key" ON "StudentRecord"("studentId", "academicYear");

-- CreateIndex
CREATE INDEX "StudentRecord_classId_academicYear_idx" ON "StudentRecord"("classId", "academicYear");

-- AddForeignKey
ALTER TABLE "StudentRecord" ADD CONSTRAINT "StudentRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentRecord" ADD CONSTRAINT "StudentRecord_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "Attendance"
ADD COLUMN "classId" INTEGER,
ADD COLUMN "createdByTeacherId" INTEGER,
ADD COLUMN "reason" TEXT,
ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Backfill class from current student assignment
UPDATE "Attendance" AS a
SET "classId" = s."classId"
FROM "Student" AS s
WHERE s."id" = a."studentId";

-- Backfill createdBy teacher from historical markedByUserId
UPDATE "Attendance" AS a
SET "createdByTeacherId" = t."id"
FROM "Teacher" AS t
WHERE t."userId" = a."markedByUserId";

-- Backfill createdAt from historical markedAt
UPDATE "Attendance"
SET "createdAt" = COALESCE("markedAt", "createdAt");

-- Enforce new constraints
ALTER TABLE "Attendance"
ALTER COLUMN "classId" SET NOT NULL;

-- Replace old FK/index
DROP INDEX IF EXISTS "Attendance_markedByUserId_idx";
ALTER TABLE "Attendance" DROP CONSTRAINT IF EXISTS "Attendance_markedByUserId_fkey";

-- Drop legacy mutable columns
ALTER TABLE "Attendance"
DROP COLUMN IF EXISTS "markedByUserId",
DROP COLUMN IF EXISTS "markedAt";

-- CreateIndex
CREATE INDEX "Attendance_classId_date_idx" ON "Attendance"("classId", "date");

-- CreateIndex
CREATE INDEX "Attendance_createdByTeacherId_idx" ON "Attendance"("createdByTeacherId");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_createdByTeacherId_fkey" FOREIGN KEY ("createdByTeacherId") REFERENCES "Teacher"("id") ON DELETE SET NULL ON UPDATE CASCADE;
