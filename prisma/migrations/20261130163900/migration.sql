-- AlterTable
ALTER TABLE "landlords" ADD COLUMN     "drivingLicense" TEXT,
ADD COLUMN     "idBackImagePublicId" TEXT,
ADD COLUMN     "idBackImageUrl" TEXT,
ADD COLUMN     "idFrontImagePublicId" TEXT,
ADD COLUMN     "idFrontImageUrl" TEXT,
ADD COLUMN     "isIdVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nidNo" TEXT,
ADD COLUMN     "passportNo" TEXT,
ADD COLUMN     "titleDeedsUrl" TEXT[];

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "address" TEXT;
