-- AlterTable
ALTER TABLE "fee_heads" ADD COLUMN "code" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "uniqueFeeHeadCodePerTenant" ON "fee_heads"("tenantId", "code");
