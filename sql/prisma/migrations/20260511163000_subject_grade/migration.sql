-- Add grade field to subjects so each block can have different subjects.
ALTER TABLE "Subject"
ADD COLUMN "grade" INTEGER;

-- Grade applies for upper secondary blocks only.
ALTER TABLE "Subject"
ADD CONSTRAINT "Subject_grade_check"
CHECK ("grade" IS NULL OR "grade" IN (10, 11, 12));

CREATE INDEX "Subject_grade_idx" ON "Subject"("grade");
