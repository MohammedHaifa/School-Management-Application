-- AlterTable
ALTER TABLE "courses" ADD COLUMN "platformSyllabusId" TEXT;

-- CreateIndex
CREATE INDEX "courses_platformSyllabusId_idx" ON "courses"("platformSyllabusId");

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_platformSyllabusId_fkey" FOREIGN KEY ("platformSyllabusId") REFERENCES "platform_syllabi"("id") ON DELETE SET NULL ON UPDATE CASCADE;
