-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "offersAt" TIMESTAMP(3),
ADD COLUMN     "offersStoppedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "campaignId" TEXT;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "campaignId" TEXT;

-- CreateTable
CREATE TABLE "campaigns" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "productId" TEXT,
    "text" TEXT NOT NULL DEFAULT '',
    "audience" JSONB NOT NULL,
    "sendAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "problem" TEXT,
    "recipients" INTEGER NOT NULL DEFAULT 0,
    "visits" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "campaigns_code_key" ON "campaigns"("code");

-- CreateIndex
CREATE INDEX "campaigns_shopId_createdAt_idx" ON "campaigns"("shopId", "createdAt");

-- CreateIndex
CREATE INDEX "campaigns_status_sendAt_idx" ON "campaigns"("status", "sendAt");

-- CreateIndex
CREATE UNIQUE INDEX "campaigns_shopId_requestId_key" ON "campaigns"("shopId", "requestId");

-- CreateIndex
CREATE INDEX "messages_campaignId_status_idx" ON "messages"("campaignId", "status");

-- CreateIndex
CREATE INDEX "orders_campaignId_idx" ON "orders"("campaignId");

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;


SELECT protect_shop_tables();
