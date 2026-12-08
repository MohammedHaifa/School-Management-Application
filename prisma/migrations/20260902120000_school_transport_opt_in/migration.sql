-- AlterTable
ALTER TABLE "student_enrollments" ADD COLUMN "schoolTransportOptedIn" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "student_enrollments_tenantId_schoolTransportOptedIn_status_idx" ON "student_enrollments"("tenantId", "schoolTransportOptedIn", "status");

-- Backfill: students already marked School Bus / School Transport
UPDATE "student_enrollments" AS e
SET "schoolTransportOptedIn" = true
FROM "students" AS s
WHERE e."studentId" = s."id"
  AND e."tenantId" = s."tenantId"
  AND e."status" = 'active'
  AND lower(trim(coalesce(s."modeOfTransport", ''))) IN ('school bus', 'school transport');

-- Backfill: anyone who already has a transport assignment
UPDATE "student_enrollments" AS e
SET "schoolTransportOptedIn" = true
FROM "student_transport_assignments" AS a
WHERE a."enrollmentId" = e."id"
  AND a."tenantId" = e."tenantId";
