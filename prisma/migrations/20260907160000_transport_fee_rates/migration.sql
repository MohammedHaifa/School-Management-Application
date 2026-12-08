-- AlterTable
ALTER TABLE "pickup_areas" ADD COLUMN "distanceLabel" TEXT;

-- CreateTable
CREATE TABLE "transport_fee_rates" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "areaId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "annualAmount" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transport_fee_rates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "transport_fee_rates_tenantId_idx" ON "transport_fee_rates"("tenantId");

-- CreateIndex
CREATE INDEX "transport_fee_rates_tenantId_areaId_idx" ON "transport_fee_rates"("tenantId", "areaId");

-- CreateIndex
CREATE INDEX "transport_fee_rates_tenantId_categoryId_idx" ON "transport_fee_rates"("tenantId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "uniqueTransportFeeRatePerAreaCategory" ON "transport_fee_rates"("tenantId", "areaId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "transport_fee_rate_tenant_identity" ON "transport_fee_rates"("id", "tenantId");

-- AddForeignKey
ALTER TABLE "transport_fee_rates" ADD CONSTRAINT "transport_fee_rates_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_fee_rates" ADD CONSTRAINT "transport_fee_rates_areaId_tenantId_fkey" FOREIGN KEY ("areaId", "tenantId") REFERENCES "pickup_areas"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_fee_rates" ADD CONSTRAINT "transport_fee_rates_categoryId_tenantId_fkey" FOREIGN KEY ("categoryId", "tenantId") REFERENCES "vehicle_categories"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;
