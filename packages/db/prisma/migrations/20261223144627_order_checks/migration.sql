-- CreateEnum
CREATE TYPE "VerifyMode" AS ENUM ('off', 'risky', 'all');

-- CreateEnum
CREATE TYPE "BlockAction" AS ENUM ('refuse', 'hold');

-- CreateEnum
CREATE TYPE "CodePurpose" AS ENUM ('login', 'order');

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('low', 'medium', 'high');

-- CreateEnum
CREATE TYPE "BlockKind" AS ENUM ('phone', 'district', 'area');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "phoneVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "riskLevel" "RiskLevel" NOT NULL DEFAULT 'low';

-- AlterTable
ALTER TABLE "otp_codes" ADD COLUMN     "purpose" "CodePurpose" NOT NULL DEFAULT 'login',
ADD COLUMN     "shopId" TEXT;

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "blockAction" "BlockAction" NOT NULL DEFAULT 'refuse',
ADD COLUMN     "maxPerOrder" INTEGER,
ADD COLUMN     "saveIncomplete" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "verifyAbove" INTEGER,
ADD COLUMN     "verifyMode" "VerifyMode" NOT NULL DEFAULT 'off';

-- CreateTable
CREATE TABLE "blocklist" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "kind" "BlockKind" NOT NULL,
    "value" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blocklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incomplete_orders" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "items" JSONB NOT NULL,
    "calledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "incomplete_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_history" (
    "phoneHash" TEXT NOT NULL,
    "delivered" INTEGER NOT NULL DEFAULT 0,
    "returned" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delivery_history_pkey" PRIMARY KEY ("phoneHash")
);

-- CreateIndex
CREATE UNIQUE INDEX "blocklist_shopId_kind_value_key" ON "blocklist"("shopId", "kind", "value");

-- CreateIndex
CREATE INDEX "incomplete_orders_shopId_updatedAt_idx" ON "incomplete_orders"("shopId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "incomplete_orders_shopId_phone_key" ON "incomplete_orders"("shopId", "phone");

-- CreateIndex
CREATE INDEX "otp_codes_shopId_createdAt_idx" ON "otp_codes"("shopId", "createdAt");

-- AddForeignKey
ALTER TABLE "blocklist" ADD CONSTRAINT "blocklist_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incomplete_orders" ADD CONSTRAINT "incomplete_orders_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

