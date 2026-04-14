-- Mã học sinh / giáo viên (QR điểm danh)
ALTER TABLE "Student" ADD COLUMN "studentCode" TEXT;
ALTER TABLE "Teacher" ADD COLUMN "teacherCode" TEXT;

UPDATE "Student" SET "studentCode" = 'HS' || LPAD(id::text, 8, '0') WHERE "studentCode" IS NULL;
UPDATE "Teacher" SET "teacherCode" = 'GV' || LPAD(id::text, 8, '0') WHERE "teacherCode" IS NULL;

CREATE UNIQUE INDEX "Student_studentCode_key" ON "Student"("studentCode");
CREATE UNIQUE INDEX "Teacher_teacherCode_key" ON "Teacher"("teacherCode");

ALTER TABLE "Student" ALTER COLUMN "studentCode" SET NOT NULL;
ALTER TABLE "Teacher" ALTER COLUMN "teacherCode" SET NOT NULL;
