-- Enums for detailed grading system
CREATE TYPE "ScoreType" AS ENUM (
  'ORAL',
  'QUIZ_15M',
  'ASSIGNMENT',
  'DISCUSSION',
  'PRESENTATION',
  'MIDTERM',
  'FINAL',
  'RESEARCH',
  'EXPERIMENT',
  'REPORT',
  'PRODUCT',
  'FINAL_EXAM',
  'ATTITUDE',
  'TEAMWORK',
  'PROBLEM_SOLVING'
);

CREATE TYPE "ScoreCategory" AS ENUM (
  'REGULAR',
  'PERIODIC',
  'PROJECT',
  'FINAL_EXAM',
  'BEHAVIORAL'
);

-- Detailed score record table (one record per evaluation)
CREATE TABLE "ScoreEntry" (
  "id" SERIAL NOT NULL,
  "studentId" INTEGER NOT NULL,
  "subjectId" INTEGER,
  "academicYear" TEXT NOT NULL,
  "scoreType" "ScoreType" NOT NULL,
  "category" "ScoreCategory" NOT NULL,
  "scoreValue" DOUBLE PRECISION NOT NULL,
  "evaluatedAt" DATE NOT NULL DEFAULT CURRENT_DATE,
  "evaluatorTeacherId" INTEGER,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ScoreEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ScoreEntry_studentId_academicYear_idx"
ON "ScoreEntry"("studentId", "academicYear");

CREATE INDEX "ScoreEntry_subjectId_academicYear_idx"
ON "ScoreEntry"("subjectId", "academicYear");

CREATE INDEX "ScoreEntry_scoreType_academicYear_idx"
ON "ScoreEntry"("scoreType", "academicYear");

CREATE INDEX "ScoreEntry_evaluatorTeacherId_idx"
ON "ScoreEntry"("evaluatorTeacherId");

ALTER TABLE "ScoreEntry"
ADD CONSTRAINT "ScoreEntry_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "Student"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ScoreEntry"
ADD CONSTRAINT "ScoreEntry_subjectId_fkey"
FOREIGN KEY ("subjectId") REFERENCES "Subject"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ScoreEntry"
ADD CONSTRAINT "ScoreEntry_evaluatorTeacherId_fkey"
FOREIGN KEY ("evaluatorTeacherId") REFERENCES "Teacher"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
