-- CreateEnum
CREATE TYPE "BillingInstallmentPlan" AS ENUM ('upfront', 'two', 'quarterly', 'monthly');

-- CreateEnum
CREATE TYPE "BillingOveragePolicy" AS ENUM ('block', 'allow');

-- CreateEnum
CREATE TYPE "BillingInstallmentStatus" AS ENUM ('pending', 'paid', 'overdue');

-- CreateEnum
CREATE TYPE "BillingPaymentMethod" AS ENUM ('upi', 'neft', 'cash', 'cheque', 'other');

-- CreateTable
CREATE TABLE "tenant_billing_profiles" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "annualAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "installmentPlan" "BillingInstallmentPlan" NOT NULL DEFAULT 'two',
    "smsMonthlyLimit" INTEGER NOT NULL DEFAULT 500,
    "whatsappMonthlyLimit" INTEGER NOT NULL DEFAULT 500,
    "overagePolicy" "BillingOveragePolicy" NOT NULL DEFAULT 'block',
    "smsOverageRate" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "whatsappOverageRate" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_billing_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_billing_installments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "BillingInstallmentStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_billing_installments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_billing_payments" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "installmentId" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "method" "BillingPaymentMethod" NOT NULL DEFAULT 'upi',
    "reference" TEXT,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_billing_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_messaging_usage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "channel" "CommunicationChannel" NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_messaging_usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenant_billing_profiles_tenantId_key" ON "tenant_billing_profiles"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_billing_installments_profileId_sequence_key" ON "tenant_billing_installments"("profileId", "sequence");

-- CreateIndex
CREATE INDEX "tenant_billing_installments_tenantId_status_idx" ON "tenant_billing_installments"("tenantId", "status");

-- CreateIndex
CREATE INDEX "tenant_billing_payments_tenantId_paidAt_idx" ON "tenant_billing_payments"("tenantId", "paidAt");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_messaging_usage_period" ON "tenant_messaging_usage"("tenantId", "channel", "year", "month");

-- AddForeignKey
ALTER TABLE "tenant_billing_profiles" ADD CONSTRAINT "tenant_billing_profiles_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_billing_installments" ADD CONSTRAINT "tenant_billing_installments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_billing_installments" ADD CONSTRAINT "tenant_billing_installments_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "tenant_billing_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_billing_payments" ADD CONSTRAINT "tenant_billing_payments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_billing_payments" ADD CONSTRAINT "tenant_billing_payments_installmentId_fkey" FOREIGN KEY ("installmentId") REFERENCES "tenant_billing_installments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_messaging_usage" ADD CONSTRAINT "tenant_messaging_usage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
