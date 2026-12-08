-- CreateTable
CREATE TABLE "corporate_campus_snapshots" (
    "id" TEXT NOT NULL,
    "corporateId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "capturedOn" DATE NOT NULL,
    "studentCount" INTEGER NOT NULL,
    "staffCount" INTEGER NOT NULL,
    "growthCount" INTEGER,
    "accountCredit" DECIMAL(12,2) NOT NULL,
    "accountDebit" DECIMAL(12,2) NOT NULL,
    "accountBalance" DECIMAL(12,2) NOT NULL,
    "feesCollected" DECIMAL(12,2) NOT NULL,
    "feePaymentCount" INTEGER NOT NULL,
    "examId" TEXT,
    "examName" TEXT,
    "examStatus" TEXT,
    "examUpdatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corporate_campus_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "corporate_snapshot_day" ON "corporate_campus_snapshots"("corporateId", "tenantId", "capturedOn");

-- CreateIndex
CREATE INDEX "corporate_campus_snapshots_corporateId_capturedOn_idx" ON "corporate_campus_snapshots"("corporateId", "capturedOn");

-- AddForeignKey
ALTER TABLE "corporate_campus_snapshots" ADD CONSTRAINT "corporate_campus_snapshots_corporateId_fkey" FOREIGN KEY ("corporateId") REFERENCES "corporates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_campus_snapshots" ADD CONSTRAINT "corporate_campus_snapshots_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
