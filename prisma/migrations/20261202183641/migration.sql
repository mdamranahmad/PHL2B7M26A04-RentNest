/*
  Warnings:

  - You are about to drop the column `drivingLicense` on the `landlords` table. All the data in the column will be lost.
  - You are about to drop the column `idBackImagePublicId` on the `landlords` table. All the data in the column will be lost.
  - You are about to drop the column `idBackImageUrl` on the `landlords` table. All the data in the column will be lost.
  - You are about to drop the column `idFrontImagePublicId` on the `landlords` table. All the data in the column will be lost.
  - You are about to drop the column `idFrontImageUrl` on the `landlords` table. All the data in the column will be lost.
  - You are about to drop the column `isIdVerified` on the `landlords` table. All the data in the column will be lost.
  - You are about to drop the column `nidNo` on the `landlords` table. All the data in the column will be lost.
  - You are about to drop the column `passportNo` on the `landlords` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "landlords" DROP COLUMN "drivingLicense",
DROP COLUMN "idBackImagePublicId",
DROP COLUMN "idBackImageUrl",
DROP COLUMN "idFrontImagePublicId",
DROP COLUMN "idFrontImageUrl",
DROP COLUMN "isIdVerified",
DROP COLUMN "nidNo",
DROP COLUMN "passportNo";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "drivingLicense" TEXT,
ADD COLUMN     "idBackImagePublicId" TEXT,
ADD COLUMN     "idBackImageUrl" TEXT,
ADD COLUMN     "idFrontImagePublicId" TEXT,
ADD COLUMN     "idFrontImageUrl" TEXT,
ADD COLUMN     "isIdVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nidNo" TEXT,
ADD COLUMN     "passportNo" TEXT;
