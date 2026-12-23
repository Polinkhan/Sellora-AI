-- CreateEnum
CREATE TYPE "Courier" AS ENUM ('steadfast', 'pathao', 'redx', 'manual', 'mock');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('queued', 'sending', 'failed', 'booked', 'in_transit', 'held', 'delivered', 'partial', 'returned', 'cancelled');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "advancePaid" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "courier_accounts" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "provider" "Courier" NOT NULL,
    "credentials" TEXT NOT NULL,
    "stores" JSONB NOT NULL DEFAULT '[]',
    "storeId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "webhookKey" TEXT NOT NULL,
    "problem" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "courier_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipments" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "provider" "Courier" NOT NULL,
    "accountId" TEXT,
    "status" "ShipmentStatus" NOT NULL,
    "courierName" TEXT,
    "consignmentId" TEXT,
    "trackingCode" TEXT,
    "trackingUrl" TEXT,
    "cod" INTEGER NOT NULL,
    "weight" INTEGER NOT NULL,
    "areaId" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "charge" INTEGER,
    "courierStatus" TEXT,
    "problem" TEXT,
    "bookedById" TEXT,
    "nextCheckAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "courier_accounts_webhookKey_key" ON "courier_accounts"("webhookKey");

-- CreateIndex
CREATE UNIQUE INDEX "courier_accounts_shopId_provider_key" ON "courier_accounts"("shopId", "provider");

-- CreateIndex
CREATE INDEX "shipments_orderId_createdAt_idx" ON "shipments"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "shipments_shopId_status_idx" ON "shipments"("shopId", "status");

-- CreateIndex
CREATE INDEX "shipments_nextCheckAt_idx" ON "shipments"("nextCheckAt");

-- CreateIndex
CREATE UNIQUE INDEX "shipments_accountId_consignmentId_key" ON "shipments"("accountId", "consignmentId");

-- AddForeignKey
ALTER TABLE "courier_accounts" ADD CONSTRAINT "courier_accounts_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "courier_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

