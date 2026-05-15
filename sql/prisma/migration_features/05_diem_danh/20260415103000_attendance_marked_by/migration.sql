-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN     "markedByUserId" INTEGER,
ADD COLUMN     "markedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Attendance_markedByUserId_idx" ON "Attendance"("markedByUserId");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_markedByUserId_fkey" FOREIGN KEY ("markedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
