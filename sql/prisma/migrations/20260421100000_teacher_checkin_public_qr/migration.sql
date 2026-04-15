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
