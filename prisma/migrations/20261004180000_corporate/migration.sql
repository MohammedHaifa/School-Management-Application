-- AlterEnum
ALTER TYPE "UserType" ADD VALUE 'corporate';

-- CreateTable
CREATE TABLE "corporates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'active',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "corporates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corporate_campuses" (
    "id" TEXT NOT NULL,
    "corporateId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corporate_campuses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corporate_admins" (
    "id" TEXT NOT NULL,
    "corporateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "corporate_admins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corporate_last_campuses" (
    "adminId" TEXT NOT NULL,
    "corporateId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "corporate_last_campuses_pkey" PRIMARY KEY ("adminId")
);

-- CreateTable
CREATE TABLE "corporate_acting_users" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "corporateId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "corporate_acting_users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "corporates_name_idx" ON "corporates"("name");

-- CreateIndex
CREATE INDEX "corporates_status_idx" ON "corporates"("status");

-- CreateIndex
CREATE UNIQUE INDEX "corporate_campuses_tenantId_key" ON "corporate_campuses"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "corporate_campus_pair" ON "corporate_campuses"("corporateId", "tenantId");

-- CreateIndex
CREATE INDEX "corporate_campuses_corporateId_idx" ON "corporate_campuses"("corporateId");

-- CreateIndex
CREATE UNIQUE INDEX "corporate_admins_userId_key" ON "corporate_admins"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "corporate_admin_identity" ON "corporate_admins"("id", "corporateId");

-- CreateIndex
CREATE INDEX "corporate_admins_corporateId_idx" ON "corporate_admins"("corporateId");

-- CreateIndex
CREATE UNIQUE INDEX "corporate_last_campus_admin" ON "corporate_last_campuses"("adminId", "corporateId");

-- CreateIndex
CREATE INDEX "corporate_last_campuses_corporateId_tenantId_idx" ON "corporate_last_campuses"("corporateId", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "corporate_acting_users_userId_key" ON "corporate_acting_users"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "corporate_acting_admin_school" ON "corporate_acting_users"("adminId", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "corporate_acting_user_school" ON "corporate_acting_users"("userId", "tenantId");

-- CreateIndex
CREATE INDEX "corporate_acting_users_corporateId_tenantId_idx" ON "corporate_acting_users"("corporateId", "tenantId");

-- AddForeignKey
ALTER TABLE "corporate_campuses" ADD CONSTRAINT "corporate_campuses_corporateId_fkey" FOREIGN KEY ("corporateId") REFERENCES "corporates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_campuses" ADD CONSTRAINT "corporate_campuses_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_admins" ADD CONSTRAINT "corporate_admins_corporateId_fkey" FOREIGN KEY ("corporateId") REFERENCES "corporates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_admins" ADD CONSTRAINT "corporate_admins_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_last_campuses" ADD CONSTRAINT "corporate_last_campuses_adminId_corporateId_fkey" FOREIGN KEY ("adminId", "corporateId") REFERENCES "corporate_admins"("id", "corporateId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_last_campuses" ADD CONSTRAINT "corporate_last_campuses_corporateId_tenantId_fkey" FOREIGN KEY ("corporateId", "tenantId") REFERENCES "corporate_campuses"("corporateId", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_acting_users" ADD CONSTRAINT "corporate_acting_users_adminId_corporateId_fkey" FOREIGN KEY ("adminId", "corporateId") REFERENCES "corporate_admins"("id", "corporateId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_acting_users" ADD CONSTRAINT "corporate_acting_users_corporateId_tenantId_fkey" FOREIGN KEY ("corporateId", "tenantId") REFERENCES "corporate_campuses"("corporateId", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corporate_acting_users" ADD CONSTRAINT "corporate_acting_users_userId_tenantId_fkey" FOREIGN KEY ("userId", "tenantId") REFERENCES "users"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;
