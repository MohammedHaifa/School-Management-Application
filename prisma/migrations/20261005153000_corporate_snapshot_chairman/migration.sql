-- Chairman reading on the daily campus snapshot.
-- Existing rows stay at readingVersion 1 so the next dashboard request measures them once.
ALTER TABLE "corporate_campus_snapshots"
  ADD COLUMN "feeDemand" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "feeOutstanding" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "feeOverdueAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "feeOverdueCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "collectionRate" DECIMAL(5,1),
  ADD COLUMN "feesPreviousPeriod" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "newStudentCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "leavePending" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "examPaperCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "examMarksEntered" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "examPassCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "examPassRate" DECIMAL(5,1),
  ADD COLUMN "feeHistory" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "readingVersion" INTEGER NOT NULL DEFAULT 1;
