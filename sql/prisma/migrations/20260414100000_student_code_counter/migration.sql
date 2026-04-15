-- StudentCounter: atomic sequence per (intake year, major) for HS + YY + MAJOR + 4 digits
CREATE TABLE "StudentCounter" (
    "intakeYear" INTEGER NOT NULL,
    "majorCode" VARCHAR(4) NOT NULL,
    "seq" INTEGER NOT NULL,
    CONSTRAINT "StudentCounter_pkey" PRIMARY KEY ("intakeYear","majorCode")
);

-- Optional metadata on Student (legacy rows may stay NULL)
ALTER TABLE "Student" ADD COLUMN "intakeYear" INTEGER;
ALTER TABLE "Student" ADD COLUMN "majorCode" VARCHAR(4);

CREATE INDEX "Student_intakeYear_majorCode_idx" ON "Student"("intakeYear", "majorCode");
