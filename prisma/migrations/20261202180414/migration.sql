/*
  Warnings:

  - You are about to drop the `landlord-applications` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "landlord-applications" DROP CONSTRAINT "landlord-applications_landlordId_fkey";

-- DropTable
DROP TABLE "landlord-applications";

-- CreateTable
CREATE TABLE "user-applications" (
    "id" TEXT NOT NULL,
    "trackingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "titleDeeds" JSONB,
    "regiAppStatus" "LlRegiAppStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "reviewedBy" TEXT,
    "reviewerId" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user-applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user-applications_trackingId_key" ON "user-applications"("trackingId");

-- CreateIndex
CREATE INDEX "user-applications_email_name_reviewedBy_reviewerId_idx" ON "user-applications"("email", "name", "reviewedBy", "reviewerId");

-- AddForeignKey
ALTER TABLE "user-applications" ADD CONSTRAINT "user-applications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
