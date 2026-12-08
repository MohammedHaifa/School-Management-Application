-- Six-month strength and exam pass rate on the daily campus snapshot.
-- Existing rows stay below reading version 3 so the next dashboard request measures them once.
ALTER TABLE "corporate_campus_snapshots"
  ADD COLUMN "strengthHistory" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "performanceHistory" JSONB NOT NULL DEFAULT '[]';
