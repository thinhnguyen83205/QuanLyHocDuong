-- Consolidated migration reference (safe, read-only)
-- Generated automatically from migration history


-- ===== 20260411120000_init =====
-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "DayOfWeek" AS ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY');

-- CreateTable
CREATE TABLE "Role" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "roleId" INTEGER NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Student" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "dob" DATE NOT NULL,
    "gender" "Gender" NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "parentName" TEXT,
    "parentPhone" TEXT,
    "classId" INTEGER,

    CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Teacher" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "dateOfBirth" DATE,
    "gender" "Gender",
    "address" TEXT,
    "qualifications" TEXT,

    CONSTRAINT "Teacher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Class" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "grade" INTEGER NOT NULL,
    "room" TEXT,
    "capacity" INTEGER NOT NULL DEFAULT 40,
    "teacherId" INTEGER NOT NULL,

    CONSTRAINT "Class_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subject" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "credits" INTEGER NOT NULL DEFAULT 2,
    "color" TEXT NOT NULL DEFAULT 'blue',
    "teacherId" INTEGER NOT NULL,

    CONSTRAINT "Subject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Schedule" (
    "id" SERIAL NOT NULL,
    "classId" INTEGER NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "teacherId" INTEGER NOT NULL,
    "dayOfWeek" "DayOfWeek" NOT NULL,
    "period" INTEGER NOT NULL DEFAULT 1,
    "room" TEXT,
    "startTime" TIME(6) NOT NULL,
    "endTime" TIME(6) NOT NULL,

    CONSTRAINT "Schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Score" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "score15" DOUBLE PRECISION,
    "scoreMid" DOUBLE PRECISION,
    "scoreFinal" DOUBLE PRECISION,
    "average" DOUBLE PRECISION,

    CONSTRAINT "Score_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_categories" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "menu_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_items" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "image" TEXT NOT NULL,
    "categoryId" INTEGER NOT NULL,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_roleId_idx" ON "User"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "Student_userId_key" ON "Student"("userId");

-- CreateIndex
CREATE INDEX "Student_classId_idx" ON "Student"("classId");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_userId_key" ON "Teacher"("userId");

-- CreateIndex
CREATE INDEX "Teacher_email_idx" ON "Teacher"("email");

-- CreateIndex
CREATE INDEX "Class_teacherId_idx" ON "Class"("teacherId");

-- CreateIndex
CREATE INDEX "Class_grade_idx" ON "Class"("grade");

-- CreateIndex
CREATE INDEX "Subject_teacherId_idx" ON "Subject"("teacherId");

-- CreateIndex
CREATE INDEX "Schedule_teacherId_dayOfWeek_idx" ON "Schedule"("teacherId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "Schedule_classId_dayOfWeek_idx" ON "Schedule"("classId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "Schedule_classId_dayOfWeek_period_idx" ON "Schedule"("classId", "dayOfWeek", "period");

-- CreateIndex
CREATE UNIQUE INDEX "Schedule_classId_dayOfWeek_startTime_key" ON "Schedule"("classId", "dayOfWeek", "startTime");

-- CreateIndex
CREATE INDEX "Score_subjectId_idx" ON "Score"("subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "Score_studentId_subjectId_key" ON "Score"("studentId", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "menu_categories_name_key" ON "menu_categories"("name");

-- CreateIndex
CREATE INDEX "menu_items_categoryId_idx" ON "menu_items"("categoryId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Teacher" ADD CONSTRAINT "Teacher_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Class" ADD CONSTRAINT "Class_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subject" ADD CONSTRAINT "Subject_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Score" ADD CONSTRAINT "Score_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Score" ADD CONSTRAINT "Score_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "menu_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ===== 20260411180000_student_teacher_codes =====
-- Mã học sinh / giáo viên (QR điểm danh)
ALTER TABLE "Student" ADD COLUMN "studentCode" TEXT;
ALTER TABLE "Teacher" ADD COLUMN "teacherCode" TEXT;

UPDATE "Student" SET "studentCode" = 'HS' || LPAD(id::text, 8, '0') WHERE "studentCode" IS NULL;
UPDATE "Teacher" SET "teacherCode" = 'GV' || LPAD(id::text, 8, '0') WHERE "teacherCode" IS NULL;

CREATE UNIQUE INDEX "Student_studentCode_key" ON "Student"("studentCode");
CREATE UNIQUE INDEX "Teacher_teacherCode_key" ON "Teacher"("teacherCode");

ALTER TABLE "Student" ALTER COLUMN "studentCode" SET NOT NULL;
ALTER TABLE "Teacher" ALTER COLUMN "teacherCode" SET NOT NULL;

-- ===== 20260412120000_add_attendance =====
-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT');

-- CreateTable
CREATE TABLE "Attendance" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "status" "AttendanceStatus" NOT NULL,

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_studentId_date_key" ON "Attendance"("studentId", "date");

-- CreateIndex
CREATE INDEX "Attendance_date_idx" ON "Attendance"("date");

-- CreateIndex
CREATE INDEX "Attendance_studentId_date_idx" ON "Attendance"("studentId", "date");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ===== 20260412180000_class_module_teacher_optional =====
-- Class module: GVCN optional (nullable teacherId)
ALTER TABLE "Class" ALTER COLUMN "teacherId" DROP NOT NULL;

-- ===== 20260414100000_student_code_counter =====
-- StudentCounter: atomic sequence per (intake year, major) for HS + YY + MAJOR + 4 digits
CREATE TABLE "StudentCounter" (
    "intakeYear" INTEGER NOT NULL,
    "majorCode" VARCHAR(4) NOT NULL,
    "seq" INTEGER NOT NULL,
    CONSTRAINT "StudentCounter_pkey" PRIMARY KEY ("intakeYear","majorCode")
);

-- Optional metadata on Student (legacy rows may stay NULL)
ALTER TABLE "Student" ADD COLUMN "intakeYear" INTEGER;
ALTER TABLE "Student" ADD COLUMN "majorCode" VARCHAR(4);

CREATE INDEX "Student_intakeYear_majorCode_idx" ON "Student"("intakeYear", "majorCode");

-- ===== 20260415090000_add_timetable_table =====
-- CreateTable
CREATE TABLE "Timetable" (
    "id" SERIAL NOT NULL,
    "classId" INTEGER NOT NULL,
    "teacherId" INTEGER NOT NULL,
    "subjectCode" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "period" INTEGER NOT NULL,

    CONSTRAINT "Timetable_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Timetable_classId_academicYear_dayOfWeek_period_key"
ON "Timetable"("classId", "academicYear", "dayOfWeek", "period");

-- CreateIndex
CREATE UNIQUE INDEX "Timetable_teacherId_academicYear_dayOfWeek_period_key"
ON "Timetable"("teacherId", "academicYear", "dayOfWeek", "period");

-- CreateIndex
CREATE INDEX "Timetable_classId_academicYear_idx"
ON "Timetable"("classId", "academicYear");

-- CreateIndex
CREATE INDEX "Timetable_teacherId_academicYear_idx"
ON "Timetable"("teacherId", "academicYear");

-- AddForeignKey
ALTER TABLE "Timetable"
ADD CONSTRAINT "Timetable_classId_fkey"
FOREIGN KEY ("classId") REFERENCES "Class"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Timetable"
ADD CONSTRAINT "Timetable_teacherId_fkey"
FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== 20260415102000_add_search_indexes =====
-- Improve lookup performance for large lists and timetable APIs
CREATE INDEX IF NOT EXISTS "Teacher_name_idx" ON "Teacher"("name");
CREATE INDEX IF NOT EXISTS "Student_name_idx" ON "Student"("name");
CREATE INDEX IF NOT EXISTS "Subject_code_idx" ON "Subject"("code");
CREATE INDEX IF NOT EXISTS "Timetable_academicYear_dayOfWeek_period_idx"
ON "Timetable"("academicYear", "dayOfWeek", "period");

-- ===== 20260415103000_attendance_marked_by =====
-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN     "markedByUserId" INTEGER,
ADD COLUMN     "markedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Attendance_markedByUserId_idx" ON "Attendance"("markedByUserId");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_markedByUserId_fkey" FOREIGN KEY ("markedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ===== 20260415113000_immutable_attendance_student_record =====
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

-- ===== 20260415123000_student_record_learning_fields =====
-- AlterTable
ALTER TABLE "StudentRecord"
ADD COLUMN "subjectScores" JSONB,
ADD COLUMN "achievement8Week" TEXT,
ADD COLUMN "achievementMidterm" TEXT,
ADD COLUMN "achievementFinal" TEXT;

-- ===== 20260415140000_semester_results_snapshot =====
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

-- ===== 20260415150000_timetable_fixed_period_slots =====
-- Add fixed timetable time columns
ALTER TABLE "Timetable"
ADD COLUMN "startTime" TIME(6),
ADD COLUMN "endTime" TIME(6);

-- Backfill from fixed period map
UPDATE "Timetable"
SET
  "startTime" = CASE "period"
    WHEN 1 THEN TIME '07:00:00'
    WHEN 2 THEN TIME '07:50:00'
    WHEN 3 THEN TIME '08:45:00'
    WHEN 4 THEN TIME '09:35:00'
    WHEN 5 THEN TIME '10:25:00'
    WHEN 6 THEN TIME '14:00:00'
    WHEN 7 THEN TIME '14:50:00'
    WHEN 8 THEN TIME '15:45:00'
    WHEN 9 THEN TIME '16:35:00'
    ELSE TIME '07:00:00'
  END,
  "endTime" = CASE "period"
    WHEN 1 THEN TIME '07:45:00'
    WHEN 2 THEN TIME '08:35:00'
    WHEN 3 THEN TIME '09:30:00'
    WHEN 4 THEN TIME '10:20:00'
    WHEN 5 THEN TIME '11:10:00'
    WHEN 6 THEN TIME '14:45:00'
    WHEN 7 THEN TIME '15:35:00'
    WHEN 8 THEN TIME '16:30:00'
    WHEN 9 THEN TIME '17:20:00'
    ELSE TIME '07:45:00'
  END;

-- Enforce not null for new data model
ALTER TABLE "Timetable"
ALTER COLUMN "startTime" SET NOT NULL,
ALTER COLUMN "endTime" SET NOT NULL;

-- ===== 20260415151000_schedule_backfill_fixed_period_times =====
-- Backfill fixed start/end time by period for existing Schedule rows
UPDATE "Schedule"
SET
  "startTime" = CASE "period"
    WHEN 1 THEN TIME '07:00:00'
    WHEN 2 THEN TIME '07:50:00'
    WHEN 3 THEN TIME '08:45:00'
    WHEN 4 THEN TIME '09:35:00'
    WHEN 5 THEN TIME '10:25:00'
    WHEN 6 THEN TIME '14:00:00'
    WHEN 7 THEN TIME '14:50:00'
    WHEN 8 THEN TIME '15:45:00'
    WHEN 9 THEN TIME '16:35:00'
    ELSE "startTime"
  END,
  "endTime" = CASE "period"
    WHEN 1 THEN TIME '07:45:00'
    WHEN 2 THEN TIME '08:35:00'
    WHEN 3 THEN TIME '09:30:00'
    WHEN 4 THEN TIME '10:20:00'
    WHEN 5 THEN TIME '11:10:00'
    WHEN 6 THEN TIME '14:45:00'
    WHEN 7 THEN TIME '15:35:00'
    WHEN 8 THEN TIME '16:30:00'
    WHEN 9 THEN TIME '17:20:00'
    ELSE "endTime"
  END;

-- ===== 20260415162000_add_score_entry_system =====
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

-- ===== 20260415170000_scoreentry_add_semester_fk =====
-- Ensure semester dimension exists for ScoreEntry.
ALTER TABLE "ScoreEntry"
ADD COLUMN IF NOT EXISTS "semesterId" INTEGER;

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

ALTER TABLE "ScoreEntry"
ALTER COLUMN "semesterId" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "ScoreEntry_semesterId_studentId_idx" ON "ScoreEntry"("semesterId", "studentId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ScoreEntry_semesterId_fkey'
  ) THEN
    ALTER TABLE "ScoreEntry"
    ADD CONSTRAINT "ScoreEntry_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- ===== 20260415182000_add_achievement_module =====
-- CreateEnum
CREATE TYPE "AchievementType" AS ENUM ('ACADEMIC', 'COMPETITION', 'SPORT', 'BEHAVIOR');

-- CreateEnum
CREATE TYPE "AchievementLevel" AS ENUM ('SCHOOL', 'DISTRICT', 'PROVINCE', 'NATIONAL');

-- CreateTable
CREATE TABLE "Achievement" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "type" "AchievementType" NOT NULL,
    "level" "AchievementLevel" NOT NULL,
    "reward" TEXT,
    "year" INTEGER NOT NULL,
    "description" TEXT,
    "organization" TEXT,
    "issuedDate" DATE,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedById" INTEGER,

    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Achievement_studentId_year_idx" ON "Achievement"("studentId", "year");
CREATE INDEX "Achievement_year_type_level_idx" ON "Achievement"("year", "type", "level");
CREATE INDEX "Achievement_createdById_idx" ON "Achievement"("createdById");
CREATE INDEX "Achievement_deletedAt_idx" ON "Achievement"("deletedAt");

-- AddForeignKey
ALTER TABLE "Achievement" ADD CONSTRAINT "Achievement_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Achievement" ADD CONSTRAINT "Achievement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== 20260415190000_student_year_result_achievements_snapshot =====
-- AlterTable
ALTER TABLE "StudentYearResult"
ADD COLUMN "achievementsSnapshot" JSONB;

-- ===== 20260416120000_class_notifications =====
-- Thông báo theo lớp + đã đọc
CREATE TABLE "ClassNotification" (
    "id" SERIAL NOT NULL,
    "classId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "senderUserId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassNotification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "NotificationRead" (
    "id" SERIAL NOT NULL,
    "notificationId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationRead_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NotificationRead_notificationId_userId_key" ON "NotificationRead"("notificationId", "userId");
CREATE INDEX "NotificationRead_userId_idx" ON "NotificationRead"("userId");
CREATE INDEX "ClassNotification_classId_createdAt_idx" ON "ClassNotification"("classId", "createdAt");

ALTER TABLE "ClassNotification" ADD CONSTRAINT "ClassNotification_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassNotification" ADD CONSTRAINT "ClassNotification_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "NotificationRead" ADD CONSTRAINT "NotificationRead_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "ClassNotification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationRead" ADD CONSTRAINT "NotificationRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ===== 20260417100000_user_account_security =====
-- Theo dõi đăng nhập & khóa tài khoản (học sinh / user)
ALTER TABLE "User" ADD COLUMN "lastLoginAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "User_isActive_idx" ON "User"("isActive");

-- ===== 20260418023444_ =====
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

-- ===== 20260418030149_ =====
-- AlterTable
ALTER TABLE "GradeAppeal" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "LeaveRequest" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Parent" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "Parent_userId_idx" ON "Parent"("userId");

-- CreateIndex
CREATE INDEX "ParentStudent_studentId_idx" ON "ParentStudent"("studentId");

-- ===== 20260418120000_student_code_counter_intake_major =====
-- Xóa bảng prototype cũ (nếu có) — có thể khác tên cột (vd. seq thay vì lastNumber)
DROP TABLE IF EXISTS "StudentCounter" CASCADE;

CREATE TABLE "StudentCounter" (
    "id" SERIAL NOT NULL,
    "intakeYear" INTEGER NOT NULL,
    "majorCode" CHAR(4) NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "StudentCounter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentCounter_intakeYear_majorCode_key" ON "StudentCounter"("intakeYear", "majorCode");

ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "intakeYear" INTEGER;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "majorCode" VARCHAR(4);

UPDATE "Student" SET "intakeYear" = 2026, "majorCode" = 'CNTT' WHERE "intakeYear" IS NULL OR "majorCode" IS NULL;

ALTER TABLE "Student" ALTER COLUMN "intakeYear" SET NOT NULL;
ALTER TABLE "Student" ALTER COLUMN "majorCode" SET NOT NULL;

WITH seqs AS (
  SELECT CAST(SUBSTRING("studentCode" FROM 9 FOR 4) AS INTEGER) AS n
  FROM "Student"
  WHERE "studentCode" ~ '^HS[0-9]{2}[A-Z]{4}[0-9]{4}$'
),
mx AS (SELECT COALESCE(MAX(n), 0) AS v FROM seqs)
INSERT INTO "StudentCounter" ("intakeYear", "majorCode", "lastNumber")
SELECT 2026, 'CNTT', (SELECT v FROM mx)
ON CONFLICT ("intakeYear", "majorCode")
DO UPDATE SET "lastNumber" = GREATEST("StudentCounter"."lastNumber", EXCLUDED."lastNumber");

-- ===== 20260419100000_student_profile_documents_password =====
-- Hồ sơ đầy đủ: CCCD, đường dẫn giấy tờ, bắt buộc đổi mật khẩu khi tạo bằng CCCD
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "cccd" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "graduationCertPath" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "birthCertPath" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "idCardFrontPath" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "idCardBackPath" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "avatarPath" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Student_cccd_key" ON "Student"("cccd");

-- ===== 20260419123000_student_account_study_status =====
-- account status + study status
DO $$ BEGIN
  CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'BANNED', 'DELETED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "StudyStatus" AS ENUM ('STUDYING', 'ON_LEAVE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "studyStatus" "StudyStatus" NOT NULL DEFAULT 'STUDYING';

-- sync existing data
UPDATE "User"
SET "accountStatus" = CASE WHEN "isActive" = false THEN 'BANNED'::"AccountStatus" ELSE 'ACTIVE'::"AccountStatus" END
WHERE "accountStatus" IS NULL OR "accountStatus" = 'ACTIVE';

-- ===== 20260419133000_teacher_work_status =====
DO $$ BEGIN
  CREATE TYPE "TeacherWorkStatus" AS ENUM ('TEACHING', 'ON_LEAVE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "workStatus" "TeacherWorkStatus" NOT NULL DEFAULT 'TEACHING';

-- ===== 20260419143000_teacher_documents =====
ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "bachelorCertPath" TEXT;
ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "masterCertPath" TEXT;
ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "phdCertPath" TEXT;
ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "idCardFrontPath" TEXT;
ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "idCardBackPath" TEXT;
ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "avatarPath" TEXT;

-- ===== 20260419150000_teacher_department_head =====
ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "isDepartmentHead" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "departmentSubject" TEXT;

-- ===== 20260420120000_teacher_account_system =====
-- TeacherCounter + Teacher account fields (GV+YY+MAJOR+4, CCCD, QR path)

CREATE TABLE "TeacherCounter" (
    "id" SERIAL NOT NULL,
    "intakeYear" INTEGER NOT NULL,
    "majorCode" CHAR(4) NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TeacherCounter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TeacherCounter_intakeYear_majorCode_key" ON "TeacherCounter"("intakeYear", "majorCode");

ALTER TABLE "Teacher" ADD COLUMN "intakeYear" INTEGER;
ALTER TABLE "Teacher" ADD COLUMN "majorCode" VARCHAR(4);
ALTER TABLE "Teacher" ADD COLUMN "cccd" TEXT;
ALTER TABLE "Teacher" ADD COLUMN "qrCodePath" TEXT;

CREATE UNIQUE INDEX "Teacher_cccd_key" ON "Teacher"("cccd");

CREATE INDEX "Teacher_intakeYear_majorCode_idx" ON "Teacher"("intakeYear", "majorCode");

-- ===== 20260421100000_teacher_checkin_public_qr =====
-- Điểm danh giáo viên theo ngày (ghi qua API sau khi quét QR)

CREATE TABLE "TeacherCheckIn" (
    "id" SERIAL NOT NULL,
    "teacherId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedByUserId" INTEGER,

    CONSTRAINT "TeacherCheckIn_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TeacherCheckIn_teacherId_date_key" ON "TeacherCheckIn"("teacherId", "date");
CREATE INDEX "TeacherCheckIn_date_idx" ON "TeacherCheckIn"("date");
CREATE INDEX "TeacherCheckIn_teacherId_date_idx" ON "TeacherCheckIn"("teacherId", "date");

ALTER TABLE "TeacherCheckIn" ADD CONSTRAINT "TeacherCheckIn_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeacherCheckIn" ADD CONSTRAINT "TeacherCheckIn_recordedByUserId_fkey" FOREIGN KEY ("recordedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ===== 20260422100000_refresh_token_audit_log =====
-- RefreshToken + AuditLog (đặc tả auth + audit)

CREATE TABLE "RefreshToken" (
    "id" SERIAL NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revoked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");

ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AuditLog" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" INTEGER NOT NULL,
    "oldValue" JSONB,
    "newValue" JSONB,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ===== 20260422120000_semester_status_active =====
-- Chỉ thêm giá trị enum (PG yêu cầu commit trước khi dùng ACTIVE ở migration khác)
ALTER TYPE "SemesterStatus" ADD VALUE 'ACTIVE';

-- ===== 20260422120100_semester_status_active_backfill =====
-- Migration riêng: sau khi ACTIVE đã tồn tại trong enum (transaction trước đã commit)
UPDATE "Semester" SET status = 'ACTIVE' WHERE status = 'DRAFT';

-- ===== 20260422140000_parent_leave_request =====
-- Enum + bảng phụ huynh / liên kết HS / đơn xin nghỉ + role PARENT

CREATE TYPE "LeaveStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "Parent" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "cccd" TEXT,
    "job" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Parent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Parent_userId_key" ON "Parent"("userId");

CREATE TABLE "ParentStudent" (
    "id" SERIAL NOT NULL,
    "parentId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "relation" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParentStudent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ParentStudent_parentId_studentId_key" ON "ParentStudent"("parentId", "studentId");

CREATE TABLE "LeaveRequest" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "parentId" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "session" TEXT,
    "reason" TEXT NOT NULL,
    "status" "LeaveStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedByUserId" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "rejectNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaveRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LeaveRequest_studentId_status_idx" ON "LeaveRequest"("studentId", "status");
CREATE INDEX "LeaveRequest_parentId_status_idx" ON "LeaveRequest"("parentId", "status");
CREATE INDEX "LeaveRequest_status_createdAt_idx" ON "LeaveRequest"("status", "createdAt");

ALTER TABLE "Parent" ADD CONSTRAINT "Parent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ParentStudent" ADD CONSTRAINT "ParentStudent_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentStudent" ADD CONSTRAINT "ParentStudent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "Role" ("name") VALUES ('PARENT') ON CONFLICT ("name") DO NOTHING;

-- ===== 20260422180000_rbac_appeals_absent_permit =====
-- RBAC: BGH, ACCOUNTANT, STAFF
INSERT INTO "Role" ("name") VALUES ('BGH'), ('ACCOUNTANT'), ('STAFF') ON CONFLICT ("name") DO NOTHING;

-- Điểm danh: nghỉ có phép (tách khỏi ABSENT không phép)
ALTER TYPE "AttendanceStatus" ADD VALUE 'ABSENT_PERMIT';

-- Phúc khảo điểm
CREATE TYPE "AppealStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "GradeAppeal" (
    "id" SERIAL NOT NULL,
    "scoreEntryId" INTEGER NOT NULL,
    "requesterUserId" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "AppealStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedByUserId" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "adjustedScore" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GradeAppeal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "GradeAppeal_scoreEntryId_status_idx" ON "GradeAppeal"("scoreEntryId", "status");
CREATE INDEX "GradeAppeal_requesterUserId_status_idx" ON "GradeAppeal"("requesterUserId", "status");

ALTER TABLE "GradeAppeal" ADD CONSTRAINT "GradeAppeal_scoreEntryId_fkey" FOREIGN KEY ("scoreEntryId") REFERENCES "ScoreEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GradeAppeal" ADD CONSTRAINT "GradeAppeal_requesterUserId_fkey" FOREIGN KEY ("requesterUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GradeAppeal" ADD CONSTRAINT "GradeAppeal_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

