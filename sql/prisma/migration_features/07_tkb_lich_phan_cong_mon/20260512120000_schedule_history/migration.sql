-- Lịch sử chỉnh sửa TKB (thêm / sửa tiết)
CREATE TABLE "ScheduleHistory" (
    "id" SERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "action" VARCHAR(16) NOT NULL,
    "scheduleId" INTEGER NOT NULL,
    "actorUserId" INTEGER,
    "actorEmail" TEXT NOT NULL DEFAULT '',
    "className" TEXT NOT NULL,
    "subjectName" TEXT NOT NULL,
    "teacherName" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "period" INTEGER NOT NULL,
    "room" TEXT NOT NULL DEFAULT '',
    "detail" JSONB,

    CONSTRAINT "ScheduleHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ScheduleHistory_createdAt_idx" ON "ScheduleHistory"("createdAt" DESC);
CREATE INDEX "ScheduleHistory_className_idx" ON "ScheduleHistory"("className");
CREATE INDEX "ScheduleHistory_teacherName_idx" ON "ScheduleHistory"("teacherName");

ALTER TABLE "ScheduleHistory" ADD CONSTRAINT "ScheduleHistory_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
