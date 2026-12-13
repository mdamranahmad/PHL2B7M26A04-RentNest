/*
  Warnings:

  - You are about to drop the column `thumbnail` on the `properties` table. All the data in the column will be lost.
  - The `images` column on the `properties` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "properties" DROP COLUMN "thumbnail",
ADD COLUMN     "thumbnailPublicId" TEXT,
ADD COLUMN     "thumbnailUrl" TEXT,
DROP COLUMN "images",
ADD COLUMN     "images" JSONB;
