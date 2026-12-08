-- CreateTable
CREATE TABLE "referral_users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "referral_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_referrals" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "referralUserId" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_referrals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "referral_users_phone_key" ON "referral_users"("phone");

-- CreateIndex
CREATE INDEX "referral_users_name_idx" ON "referral_users"("name");

-- CreateIndex
CREATE INDEX "tenant_referrals_referralUserId_idx" ON "tenant_referrals"("referralUserId");

-- CreateIndex
CREATE INDEX "tenant_referrals_tenantId_idx" ON "tenant_referrals"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_referrals_tenantId_referralUserId_key" ON "tenant_referrals"("tenantId", "referralUserId");

-- AddForeignKey
ALTER TABLE "tenant_referrals" ADD CONSTRAINT "tenant_referrals_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_referrals" ADD CONSTRAINT "tenant_referrals_referralUserId_fkey" FOREIGN KEY ("referralUserId") REFERENCES "referral_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
