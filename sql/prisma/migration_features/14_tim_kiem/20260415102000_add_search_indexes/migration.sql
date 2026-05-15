-- Improve lookup performance for large lists and timetable APIs
CREATE INDEX IF NOT EXISTS "Teacher_name_idx" ON "Teacher"("name");
CREATE INDEX IF NOT EXISTS "Student_name_idx" ON "Student"("name");
CREATE INDEX IF NOT EXISTS "Subject_code_idx" ON "Subject"("code");
CREATE INDEX IF NOT EXISTS "Timetable_academicYear_dayOfWeek_period_idx"
ON "Timetable"("academicYear", "dayOfWeek", "period");
