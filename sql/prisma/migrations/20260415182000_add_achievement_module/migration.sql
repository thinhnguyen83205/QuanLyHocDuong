-- CreateEnum
CREATE TYPE "AchievementType" AS ENUM ('ACADEMIC', 'COMPETITION', 'SPORT', 'BEHAVIOR');

-- CreateEnum
CREATE TYPE "AchievementLevel" AS ENUM ('SCHOOL', 'DISTRICT', 'PROVINCE', 'NATIONAL');

-- CreateTable
CREATE TABLE "Achievement" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "type" "AchievementType" NOT NULL,
    "level" "AchievementLevel" NOT NULL,
    "reward" TEXT,
    "year" INTEGER NOT NULL,
    "description" TEXT,
    "organization" TEXT,
    "issuedDate" DATE,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedById" INTEGER,

    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Achievement_studentId_year_idx" ON "Achievement"("studentId", "year");
CREATE INDEX "Achievement_year_type_level_idx" ON "Achievement"("year", "type", "level");
CREATE INDEX "Achievement_createdById_idx" ON "Achievement"("createdById");
CREATE INDEX "Achievement_deletedAt_idx" ON "Achievement"("deletedAt");

-- AddForeignKey
ALTER TABLE "Achievement" ADD CONSTRAINT "Achievement_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Achievement" ADD CONSTRAINT "Achievement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
