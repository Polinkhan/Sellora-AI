-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_shopId_fkey";

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "shopName" TEXT,
ALTER COLUMN "shopId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "deleteAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "shops_deleteAt_idx" ON "shops"("deleteAt");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;


SELECT protect_shop_tables();
