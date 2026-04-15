-- account status + study status
DO $$ BEGIN
  CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'BANNED', 'DELETED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "StudyStatus" AS ENUM ('STUDYING', 'ON_LEAVE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "studyStatus" "StudyStatus" NOT NULL DEFAULT 'STUDYING';

-- sync existing data
UPDATE "User"
SET "accountStatus" = CASE WHEN "isActive" = false THEN 'BANNED'::"AccountStatus" ELSE 'ACTIVE'::"AccountStatus" END
WHERE "accountStatus" IS NULL OR "accountStatus" = 'ACTIVE';
