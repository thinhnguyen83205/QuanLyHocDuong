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
