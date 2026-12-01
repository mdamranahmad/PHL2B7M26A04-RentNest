/*
  Warnings:

  - The `titleDeeds` column on the `landlords` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "landlords" DROP COLUMN "titleDeeds",
ADD COLUMN     "titleDeeds" JSONB;
