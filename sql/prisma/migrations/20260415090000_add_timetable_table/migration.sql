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
