-- CreateEnum
CREATE TYPE "DomainStatus" AS ENUM ('waiting', 'securing', 'active');

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "host" TEXT;

-- CreateTable
CREATE TABLE "domains" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "host" TEXT NOT NULL,
    "status" "DomainStatus" NOT NULL DEFAULT 'waiting',
    "providerId" TEXT,
    "misses" INTEGER NOT NULL DEFAULT 0,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "domains_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "domains_shopId_key" ON "domains"("shopId");

-- CreateIndex
CREATE INDEX "domains_status_checkedAt_idx" ON "domains"("status", "checkedAt");

-- CreateIndex
CREATE UNIQUE INDEX "shops_host_key" ON "shops"("host");

-- AddForeignKey
ALTER TABLE "domains" ADD CONSTRAINT "domains_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;


SELECT protect_shop_tables();
