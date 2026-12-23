-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "idea" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "plannedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "posts_shopId_plannedAt_idx" ON "posts"("shopId", "plannedAt");


SELECT protect_shop_tables();
