-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('fake', 'not_delivered', 'forbidden', 'copied', 'other');

-- CreateTable
CREATE TABLE "reports" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "text" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "answer" TEXT,
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "switches" (
    "key" TEXT NOT NULL,
    "off" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "switches_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "reports_closedAt_createdAt_idx" ON "reports"("closedAt", "createdAt");

-- CreateIndex
CREATE INDEX "reports_shopId_createdAt_idx" ON "reports"("shopId", "createdAt");

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;


SELECT protect_shop_tables();
