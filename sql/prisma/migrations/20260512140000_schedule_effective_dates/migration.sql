-- Khoảng ngày hiệu lực cho từng tiết TKB
ALTER TABLE "Schedule" ADD COLUMN "effectiveFrom" DATE;
ALTER TABLE "Schedule" ADD COLUMN "effectiveTo" DATE;

UPDATE "Schedule" SET "effectiveFrom" = DATE '2020-01-01' WHERE "effectiveFrom" IS NULL;
ALTER TABLE "Schedule" ALTER COLUMN "effectiveFrom" SET NOT NULL;
ALTER TABLE "Schedule" ALTER COLUMN "effectiveFrom" SET DEFAULT DATE '2020-01-01';

DROP INDEX IF EXISTS "Schedule_classId_dayOfWeek_startTime_key";

CREATE UNIQUE INDEX "Schedule_classId_dayOfWeek_period_effectiveFrom_key" ON "Schedule" ("classId", "dayOfWeek", "period", "effectiveFrom");
CREATE UNIQUE INDEX "Schedule_teacherId_dayOfWeek_period_effectiveFrom_key" ON "Schedule" ("teacherId", "dayOfWeek", "period", "effectiveFrom");

CREATE INDEX "Schedule_effectiveFrom_effectiveTo_idx" ON "Schedule" ("effectiveFrom", "effectiveTo");
