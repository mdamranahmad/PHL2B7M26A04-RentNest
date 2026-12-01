/*
  Warnings:

  - Added the required column `registrationStatus` to the `landlords` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "LandLordVerificationStatus" AS ENUM ('PENDING_VERIFICATION', 'APPROVED', 'REJECTED', 'REVOKED');

-- AlterTable
ALTER TABLE "landlords" ADD COLUMN     "registrationStatus" "LandLordVerificationStatus" NOT NULL;
