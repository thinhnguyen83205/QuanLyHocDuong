-- Theo dõi đăng nhập & khóa tài khoản (học sinh / user)
ALTER TABLE "User" ADD COLUMN "lastLoginAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "User_isActive_idx" ON "User"("isActive");
