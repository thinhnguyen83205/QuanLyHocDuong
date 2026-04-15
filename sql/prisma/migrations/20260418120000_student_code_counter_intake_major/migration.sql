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
