-- AlterTable
ALTER TABLE "students" ADD COLUMN "residentialStatus" TEXT;

-- AlterTable
ALTER TABLE "student_enrollments" ADD COLUMN "hostelOptedIn" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "student_enrollments_tenantId_hostelOptedIn_status_idx" ON "student_enrollments"("tenantId", "hostelOptedIn", "status");

-- Backfill: anyone with an active hostel allocation is a hosteler
UPDATE "students" AS s
SET "residentialStatus" = 'Hosteler'
FROM "student_enrollments" AS e
INNER JOIN "student_hostel_allocations" AS a
  ON a."enrollmentId" = e."id" AND a."tenantId" = e."tenantId"
WHERE e."studentId" = s."id"
  AND e."tenantId" = s."tenantId"
  AND a."status" = 'active'
  AND (s."residentialStatus" IS NULL OR s."residentialStatus" = '');

UPDATE "student_enrollments" AS e
SET "hostelOptedIn" = true
FROM "student_hostel_allocations" AS a
WHERE a."enrollmentId" = e."id"
  AND a."tenantId" = e."tenantId"
  AND a."status" = 'active';

UPDATE "student_enrollments" AS e
SET "hostelOptedIn" = true
FROM "students" AS s
WHERE e."studentId" = s."id"
  AND e."tenantId" = s."tenantId"
  AND e."status" = 'active'
  AND lower(trim(coalesce(s."residentialStatus", ''))) IN ('hosteler', 'hostel');
