-- Allow student import without a date of birth
ALTER TABLE "students" ALTER COLUMN "dateOfBirth" DROP NOT NULL;
