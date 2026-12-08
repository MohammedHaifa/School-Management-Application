-- Allow the same government plate on more than one school duty
-- (e.g. Bus 1 at 7:00 and Bus 1A at 9:10 are one metal, two names).
DROP INDEX IF EXISTS "vehicles_tenantId_registrationNumber_key";
DROP INDEX IF EXISTS "uniqueVehicleRegPerTenant";

CREATE INDEX IF NOT EXISTS "vehicles_tenantId_registrationNumber_idx"
  ON "vehicles"("tenantId", "registrationNumber");
