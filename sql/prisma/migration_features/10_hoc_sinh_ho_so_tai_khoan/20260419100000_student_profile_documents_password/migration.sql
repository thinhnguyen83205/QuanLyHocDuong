-- Hồ sơ đầy đủ: CCCD, đường dẫn giấy tờ, bắt buộc đổi mật khẩu khi tạo bằng CCCD
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "cccd" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "graduationCertPath" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "birthCertPath" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "idCardFrontPath" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "idCardBackPath" TEXT;
ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "avatarPath" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Student_cccd_key" ON "Student"("cccd");
