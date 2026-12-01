/*
  Warnings:

  - You are about to drop the column `titleDeeds` on the `landlords` table. All the data in the column will be lost.
  - Changed the type of `registrationStatus` on the `landlords` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "LlRegiStatus" AS ENUM ('PENDING_VERIFICATION', 'APPROVED', 'REJECTED', 'REVOKED');

-- CreateEnum
CREATE TYPE "LlRegiAppStatus" AS ENUM ('PENDING_VERIFICATION', 'APPROVED', 'REJECTED', 'REVOKED');

-- AlterTable
ALTER TABLE "landlords" DROP COLUMN "titleDeeds",
DROP COLUMN "registrationStatus",
ADD COLUMN     "registrationStatus" "LlRegiStatus" NOT NULL;

-- DropEnum
DROP TYPE "LandLordVerificationStatus";

-- CreateTable
CREATE TABLE "landlord-applications" (
    "id" TEXT NOT NULL,
    "trackingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "titleDeeds" JSONB,
    "regiAppStatus" "LlRegiAppStatus" NOT NULL,
    "reviewedBy" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "landlordId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "landlord-applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "landlord-applications_trackingId_key" ON "landlord-applications"("trackingId");

-- CreateIndex
CREATE INDEX "landlord-applications_email_name_reviewedBy_reviewerId_idx" ON "landlord-applications"("email", "name", "reviewedBy", "reviewerId");

-- AddForeignKey
ALTER TABLE "landlord-applications" ADD CONSTRAINT "landlord-applications_landlordId_fkey" FOREIGN KEY ("landlordId") REFERENCES "landlords"("id") ON DELETE CASCADE ON UPDATE CASCADE;
