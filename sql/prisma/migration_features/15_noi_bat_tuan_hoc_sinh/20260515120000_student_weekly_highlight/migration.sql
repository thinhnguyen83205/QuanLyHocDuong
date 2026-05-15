-- Điểm & thành tích tuần (GVCN cập nhật), hiển thị Tổng quan
CREATE TABLE "StudentWeeklyHighlight" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "yearWeek" VARCHAR(12) NOT NULL,
    "scoreSummary" TEXT,
    "achievementSummary" TEXT,
    "updatedByUserId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentWeeklyHighlight_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentWeeklyHighlight_studentId_yearWeek_key" ON "StudentWeeklyHighlight"("studentId", "yearWeek");

CREATE INDEX "StudentWeeklyHighlight_yearWeek_updatedAt_idx" ON "StudentWeeklyHighlight"("yearWeek", "updatedAt");

ALTER TABLE "StudentWeeklyHighlight" ADD CONSTRAINT "StudentWeeklyHighlight_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StudentWeeklyHighlight" ADD CONSTRAINT "StudentWeeklyHighlight_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
