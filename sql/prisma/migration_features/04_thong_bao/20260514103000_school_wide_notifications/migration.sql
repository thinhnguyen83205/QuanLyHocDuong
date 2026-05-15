-- Thông báo toàn trường + đã đọc (học sinh)
CREATE TABLE "SchoolWideNotification" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "senderUserId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchoolWideNotification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SchoolWideNotificationRead" (
    "id" SERIAL NOT NULL,
    "notificationId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchoolWideNotificationRead_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SchoolWideNotification_createdAt_idx" ON "SchoolWideNotification"("createdAt");
CREATE UNIQUE INDEX "SchoolWideNotificationRead_notificationId_userId_key" ON "SchoolWideNotificationRead"("notificationId", "userId");
CREATE INDEX "SchoolWideNotificationRead_userId_idx" ON "SchoolWideNotificationRead"("userId");

ALTER TABLE "SchoolWideNotification" ADD CONSTRAINT "SchoolWideNotification_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SchoolWideNotificationRead" ADD CONSTRAINT "SchoolWideNotificationRead_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "SchoolWideNotification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SchoolWideNotificationRead" ADD CONSTRAINT "SchoolWideNotificationRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
