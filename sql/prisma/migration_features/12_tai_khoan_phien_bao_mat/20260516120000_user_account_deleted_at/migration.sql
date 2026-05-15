-- Thời điểm vào thùng rác (xóa mềm) — tự xóa vĩnh viễn sau 30 ngày
ALTER TABLE "User" ADD COLUMN "accountDeletedAt" TIMESTAMP(3);

CREATE INDEX "User_accountStatus_accountDeletedAt_idx" ON "User"("accountStatus", "accountDeletedAt");

UPDATE "User"
SET "accountDeletedAt" = COALESCE("lastLoginAt", CURRENT_TIMESTAMP)
WHERE "accountStatus" = 'DELETED' AND "accountDeletedAt" IS NULL;
