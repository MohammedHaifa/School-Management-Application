-- CreateEnum
CREATE TYPE "LibraryCopyStatus" AS ENUM ('available', 'issued', 'lost', 'withdrawn', 'damaged');

-- CreateEnum
CREATE TYPE "LibraryIssueStatus" AS ENUM ('issued', 'returned', 'lost');

-- CreateTable
CREATE TABLE "tenant_library_settings" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "defaultLoanDays" INTEGER NOT NULL DEFAULT 14,
    "maxOpenIssuesPerStudent" INTEGER NOT NULL DEFAULT 2,
    "maxOpenIssuesPerStaff" INTEGER NOT NULL DEFAULT 5,
    "maxRenewals" INTEGER NOT NULL DEFAULT 1,
    "renewalDays" INTEGER NOT NULL DEFAULT 14,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_library_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_categories" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "library_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_titles" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "publisher" TEXT,
    "year" INTEGER,
    "isbn" TEXT,
    "language" TEXT,
    "callNumber" TEXT,
    "categoryId" TEXT,
    "notes" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "library_titles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_copies" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleId" TEXT NOT NULL,
    "accessionNumber" TEXT NOT NULL,
    "status" "LibraryCopyStatus" NOT NULL DEFAULT 'available',
    "price" DECIMAL(10,2),
    "source" TEXT,
    "acquiredOn" DATE,
    "notes" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "library_copies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_issues" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "copyId" TEXT NOT NULL,
    "status" "LibraryIssueStatus" NOT NULL DEFAULT 'issued',
    "borrowerStudentId" TEXT,
    "enrollmentId" TEXT,
    "borrowerTeacherId" TEXT,
    "borrowerName" TEXT NOT NULL,
    "admissionNumber" TEXT,
    "employeeCode" TEXT,
    "gradeName" TEXT,
    "sectionName" TEXT,
    "academicYearName" TEXT,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" DATE NOT NULL,
    "returnedAt" TIMESTAMP(3),
    "renewCount" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "library_issues_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenant_library_settings_tenantId_key" ON "tenant_library_settings"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_library_settings_tenant_identity" ON "tenant_library_settings"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "library_category_tenant_identity" ON "library_categories"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "uniqueLibraryCategoryPerTenant" ON "library_categories"("tenantId", "name");

-- CreateIndex
CREATE INDEX "library_categories_tenantId_idx" ON "library_categories"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "library_title_tenant_identity" ON "library_titles"("id", "tenantId");

-- CreateIndex
CREATE INDEX "library_titles_tenantId_title_idx" ON "library_titles"("tenantId", "title");

-- CreateIndex
CREATE INDEX "library_titles_tenantId_author_idx" ON "library_titles"("tenantId", "author");

-- CreateIndex
CREATE INDEX "library_titles_tenantId_isbn_idx" ON "library_titles"("tenantId", "isbn");

-- CreateIndex
CREATE INDEX "library_titles_tenantId_categoryId_idx" ON "library_titles"("tenantId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "library_copy_tenant_identity" ON "library_copies"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "uniqueAccessionPerTenant" ON "library_copies"("tenantId", "accessionNumber");

-- CreateIndex
CREATE INDEX "library_copies_tenantId_titleId_idx" ON "library_copies"("tenantId", "titleId");

-- CreateIndex
CREATE INDEX "library_copies_tenantId_status_idx" ON "library_copies"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "library_issue_tenant_identity" ON "library_issues"("id", "tenantId");

-- CreateIndex
CREATE INDEX "library_issues_tenantId_copyId_idx" ON "library_issues"("tenantId", "copyId");

-- CreateIndex
CREATE INDEX "library_issues_tenantId_status_dueAt_idx" ON "library_issues"("tenantId", "status", "dueAt");

-- CreateIndex
CREATE INDEX "library_issues_tenantId_borrowerStudentId_status_idx" ON "library_issues"("tenantId", "borrowerStudentId", "status");

-- CreateIndex
CREATE INDEX "library_issues_tenantId_borrowerTeacherId_status_idx" ON "library_issues"("tenantId", "borrowerTeacherId", "status");

-- CreateIndex
CREATE INDEX "library_issues_tenantId_enrollmentId_idx" ON "library_issues"("tenantId", "enrollmentId");

-- One open issue per copy (first partial unique index in this repo)
CREATE UNIQUE INDEX "library_issues_one_open_per_copy"
  ON "library_issues" ("tenantId", "copyId")
  WHERE "status" = 'issued';

-- AddForeignKey
ALTER TABLE "tenant_library_settings" ADD CONSTRAINT "tenant_library_settings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_categories" ADD CONSTRAINT "library_categories_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_titles" ADD CONSTRAINT "library_titles_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_titles" ADD CONSTRAINT "library_titles_categoryId_tenantId_fkey" FOREIGN KEY ("categoryId", "tenantId") REFERENCES "library_categories"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_copies" ADD CONSTRAINT "library_copies_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_copies" ADD CONSTRAINT "library_copies_titleId_tenantId_fkey" FOREIGN KEY ("titleId", "tenantId") REFERENCES "library_titles"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_issues" ADD CONSTRAINT "library_issues_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_issues" ADD CONSTRAINT "library_issues_copyId_tenantId_fkey" FOREIGN KEY ("copyId", "tenantId") REFERENCES "library_copies"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_issues" ADD CONSTRAINT "library_issues_borrowerStudentId_tenantId_fkey" FOREIGN KEY ("borrowerStudentId", "tenantId") REFERENCES "students"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_issues" ADD CONSTRAINT "library_issues_enrollmentId_tenantId_fkey" FOREIGN KEY ("enrollmentId", "tenantId") REFERENCES "student_enrollments"("id", "tenantId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_issues" ADD CONSTRAINT "library_issues_borrowerTeacherId_tenantId_fkey" FOREIGN KEY ("borrowerTeacherId", "tenantId") REFERENCES "teachers"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;
