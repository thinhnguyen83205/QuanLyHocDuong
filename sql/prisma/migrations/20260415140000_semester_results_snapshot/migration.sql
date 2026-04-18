-- CreateEnum
CREATE TYPE "SemesterStatus" AS ENUM ('DRAFT', 'LOCKED', 'FINALIZED');

-- CreateTable
CREATE TABLE "Semester" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "status" "SemesterStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Semester_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentSemesterResult" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "semesterId" INTEGER NOT NULL,
    "avgScore" DOUBLE PRECISION NOT NULL,
    "rankInClass" INTEGER NOT NULL,
    "classification" TEXT NOT NULL,
    "conduct" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentSemesterResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentYearResult" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "avgYearScore" DOUBLE PRECISION NOT NULL,
    "classification" TEXT NOT NULL,
    "conduct" TEXT,
    "rankInGrade" INTEGER NOT NULL,
    "rankInSchool" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentYearResult_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF to_regclass('"ScoreEntry"') IS NOT NULL THEN
    ALTER TABLE "ScoreEntry" ADD COLUMN IF NOT EXISTS "semesterId" INTEGER;

    WITH years AS (
      SELECT DISTINCT COALESCE(
        NULLIF(SUBSTRING("academicYear" FROM '^([0-9]{4})'), '')::INT,
        EXTRACT(YEAR FROM CURRENT_DATE)::INT
      ) AS y
      FROM "ScoreEntry"
    )
    INSERT INTO "Semester" ("name", "year", "status", "createdAt", "updatedAt")
    SELECT s.name, y.y, 'DRAFT', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    FROM years y
    CROSS JOIN (VALUES ('HK1'), ('HK2')) AS s(name)
    WHERE NOT EXISTS (
      SELECT 1 FROM "Semester" x WHERE x."name" = s.name AND x."year" = y.y
    );

    UPDATE "ScoreEntry" se
    SET "semesterId" = sm."id"
    FROM "Semester" sm
    WHERE sm."year" = COALESCE(
      NULLIF(SUBSTRING(se."academicYear" FROM '^([0-9]{4})'), '')::INT,
      EXTRACT(YEAR FROM CURRENT_DATE)::INT
    )
    AND sm."name" = CASE
      WHEN EXTRACT(MONTH FROM se."evaluatedAt") >= 8 THEN 'HK1'
      ELSE 'HK2'
    END
    AND se."semesterId" IS NULL;

    UPDATE "ScoreEntry" se
    SET "semesterId" = sm."id"
    FROM "Semester" sm
    WHERE sm."year" = EXTRACT(YEAR FROM CURRENT_DATE)::INT
      AND sm."name" = 'HK1'
      AND se."semesterId" IS NULL;

    ALTER TABLE "ScoreEntry" ALTER COLUMN "semesterId" SET NOT NULL;
  END IF;
END $$;

-- CreateIndex
CREATE UNIQUE INDEX "Semester_name_year_key" ON "Semester"("name", "year");
CREATE INDEX "Semester_year_status_idx" ON "Semester"("year", "status");
CREATE INDEX "StudentSemesterResult_semesterId_rankInClass_idx" ON "StudentSemesterResult"("semesterId", "rankInClass");
CREATE INDEX "StudentSemesterResult_studentId_semesterId_createdAt_idx" ON "StudentSemesterResult"("studentId", "semesterId", "createdAt");
CREATE INDEX "StudentYearResult_year_rankInSchool_idx" ON "StudentYearResult"("year", "rankInSchool");
CREATE INDEX "StudentYearResult_studentId_year_createdAt_idx" ON "StudentYearResult"("studentId", "year", "createdAt");

DO $$
BEGIN
  IF to_regclass('"ScoreEntry"') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS "ScoreEntry_semesterId_studentId_idx" ON "ScoreEntry"("semesterId", "studentId");
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conname = 'ScoreEntry_semesterId_fkey'
    ) THEN
      ALTER TABLE "ScoreEntry"
      ADD CONSTRAINT "ScoreEntry_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
  END IF;
END $$;

ALTER TABLE "StudentSemesterResult"
ADD CONSTRAINT "StudentSemesterResult_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StudentSemesterResult"
ADD CONSTRAINT "StudentSemesterResult_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StudentYearResult"
ADD CONSTRAINT "StudentYearResult_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
