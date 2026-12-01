/*
  Warnings:

  - You are about to drop the column `titleDeedsUrl` on the `landlords` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "landlords" DROP COLUMN "titleDeedsUrl",
ADD COLUMN     "titleDeeds" TEXT[];
