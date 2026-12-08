-- Allow student records without a last name
ALTER TABLE "students" ALTER COLUMN "lastName" DROP NOT NULL;
