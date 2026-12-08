-- CreateEnum
CREATE TYPE "PocketMoneyEntryType" AS ENUM ('deposit', 'disbursement');

-- CreateTable
CREATE TABLE "pocket_money_entries" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "type" "PocketMoneyEntryType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" TEXT NOT NULL,
    "entryDate" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "partyName" TEXT,
    "slipNumber" TEXT,
    "isVoided" BOOLEAN NOT NULL DEFAULT false,
    "voidReason" TEXT,
    "voidedAt" TIMESTAMP(3),
    "voidedById" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pocket_money_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pocket_money_entry_tenant_identity" ON "pocket_money_entries"("id", "tenantId");

-- CreateIndex
CREATE INDEX "pocket_money_entries_tenantId_enrollmentId_idx" ON "pocket_money_entries"("tenantId", "enrollmentId");

-- CreateIndex
CREATE INDEX "pocket_money_entries_tenantId_academicYearId_idx" ON "pocket_money_entries"("tenantId", "academicYearId");

-- CreateIndex
CREATE INDEX "pocket_money_entries_tenantId_entryDate_idx" ON "pocket_money_entries"("tenantId", "entryDate");

-- CreateIndex
CREATE INDEX "pocket_money_entries_tenantId_type_isVoided_idx" ON "pocket_money_entries"("tenantId", "type", "isVoided");

-- AddForeignKey
ALTER TABLE "pocket_money_entries" ADD CONSTRAINT "pocket_money_entries_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pocket_money_entries" ADD CONSTRAINT "pocket_money_entries_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pocket_money_entries" ADD CONSTRAINT "pocket_money_entries_academicYearId_tenantId_fkey" FOREIGN KEY ("academicYearId", "tenantId") REFERENCES "academic_years"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pocket_money_entries" ADD CONSTRAINT "pocket_money_entries_createdById_tenantId_fkey" FOREIGN KEY ("createdById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pocket_money_entries" ADD CONSTRAINT "pocket_money_entries_voidedById_tenantId_fkey" FOREIGN KEY ("voidedById", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;
