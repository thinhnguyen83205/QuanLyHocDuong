-- TeacherCounter + Teacher account fields (GV+YY+MAJOR+4, CCCD, QR path)

CREATE TABLE "TeacherCounter" (
    "id" SERIAL NOT NULL,
    "intakeYear" INTEGER NOT NULL,
    "majorCode" CHAR(4) NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TeacherCounter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TeacherCounter_intakeYear_majorCode_key" ON "TeacherCounter"("intakeYear", "majorCode");

ALTER TABLE "Teacher" ADD COLUMN "intakeYear" INTEGER;
ALTER TABLE "Teacher" ADD COLUMN "majorCode" VARCHAR(4);
ALTER TABLE "Teacher" ADD COLUMN "cccd" TEXT;
ALTER TABLE "Teacher" ADD COLUMN "qrCodePath" TEXT;

CREATE UNIQUE INDEX "Teacher_cccd_key" ON "Teacher"("cccd");

CREATE INDEX "Teacher_intakeYear_majorCode_idx" ON "Teacher"("intakeYear", "majorCode");
