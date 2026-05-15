-- RBAC: BGH, ACCOUNTANT, STAFF
INSERT INTO "Role" ("name") VALUES ('BGH'), ('ACCOUNTANT'), ('STAFF') ON CONFLICT ("name") DO NOTHING;

-- Điểm danh: nghỉ có phép (tách khỏi ABSENT không phép)
ALTER TYPE "AttendanceStatus" ADD VALUE 'ABSENT_PERMIT';

-- Phúc khảo điểm
CREATE TYPE "AppealStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "GradeAppeal" (
    "id" SERIAL NOT NULL,
    "scoreEntryId" INTEGER NOT NULL,
    "requesterUserId" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "AppealStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedByUserId" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "adjustedScore" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GradeAppeal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "GradeAppeal_scoreEntryId_status_idx" ON "GradeAppeal"("scoreEntryId", "status");
CREATE INDEX "GradeAppeal_requesterUserId_status_idx" ON "GradeAppeal"("requesterUserId", "status");

ALTER TABLE "GradeAppeal" ADD CONSTRAINT "GradeAppeal_scoreEntryId_fkey" FOREIGN KEY ("scoreEntryId") REFERENCES "ScoreEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GradeAppeal" ADD CONSTRAINT "GradeAppeal_requesterUserId_fkey" FOREIGN KEY ("requesterUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GradeAppeal" ADD CONSTRAINT "GradeAppeal_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
