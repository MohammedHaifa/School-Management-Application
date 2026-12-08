-- CreateEnum
CREATE TYPE "AccountGroup" AS ENUM ('asset', 'liability', 'income', 'expense');

-- AlterTable
ALTER TABLE "account_categories" ADD COLUMN "book_group" "AccountGroup";
