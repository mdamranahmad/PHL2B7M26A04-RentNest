/*
  Warnings:

  - The `reviewedAt` column on the `user-applications` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "user-applications" DROP COLUMN "reviewedAt",
ADD COLUMN     "reviewedAt" TIMESTAMP(3);
