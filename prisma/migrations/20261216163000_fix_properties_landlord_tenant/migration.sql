-- Update landlordId
UPDATE "properties"
SET "landLordId" = 'd1bf002a-6051-4571-bb06-425c60dfa256'
WHERE "id" IN (
    'b714c58e-1532-4ecf-bedb-3d5947914530',
    'ebd57380-2866-482b-af6d-e33174471a0a'
);

-- DropForeignKey (if still present)
ALTER TABLE "properties" DROP CONSTRAINT IF EXISTS "properties_landLordId_fkey";

-- AlterTable (if not already present)
ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "tenantId" TEXT;

-- AddForeignKey
ALTER TABLE "properties" DROP CONSTRAINT IF EXISTS "properties_landLordId_fkey";
ALTER TABLE "properties" ADD CONSTRAINT "properties_landLordId_fkey" FOREIGN KEY ("landLordId") REFERENCES "landlords"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "properties" DROP CONSTRAINT IF EXISTS "properties_tenantId_fkey";
ALTER TABLE "properties" ADD CONSTRAINT "properties_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("userId") ON DELETE CASCADE ON UPDATE CASCADE;