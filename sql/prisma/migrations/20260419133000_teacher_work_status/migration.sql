DO $$ BEGIN
  CREATE TYPE "TeacherWorkStatus" AS ENUM ('TEACHING', 'ON_LEAVE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "workStatus" "TeacherWorkStatus" NOT NULL DEFAULT 'TEACHING';
