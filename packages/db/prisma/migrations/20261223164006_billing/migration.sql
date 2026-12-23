-- CreateEnum
CREATE TYPE "BillingCycle" AS ENUM ('monthly', 'yearly');

-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('subscription', 'credits', 'sms');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'paid', 'failed', 'cancelled', 'review', 'refunded');

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "smsExtra" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "creditsUntil" TIMESTAMP(3),
ADD COLUMN     "cycle" "BillingCycle" NOT NULL DEFAULT 'monthly',
ADD COLUMN     "nextPlan" "Plan",
ADD COLUMN     "paid" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "parentId" TEXT,
ADD COLUMN     "reminded" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "shopId" TEXT NOT NULL,
    "kind" "PaymentKind" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "amount" INTEGER NOT NULL,
    "plan" "Plan",
    "cycle" "BillingCycle",
    "quantity" INTEGER,
    "discount" INTEGER NOT NULL DEFAULT 0,
    "quotedEnd" TIMESTAMP(3),
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "method" TEXT,
    "reference" TEXT,
    "problem" TEXT,
    "createdById" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_usage" (
    "shopId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sms_usage_pkey" PRIMARY KEY ("shopId","month")
);

-- CreateIndex
CREATE UNIQUE INDEX "payments_number_key" ON "payments"("number");

-- CreateIndex
CREATE UNIQUE INDEX "payments_reference_key" ON "payments"("reference");

-- CreateIndex
CREATE INDEX "payments_shopId_createdAt_idx" ON "payments"("shopId", "createdAt");

-- CreateIndex
CREATE INDEX "payments_status_checkedAt_idx" ON "payments"("status", "checkedAt");

-- CreateIndex
CREATE INDEX "subscriptions_parentId_idx" ON "subscriptions"("parentId");

-- CreateIndex
CREATE INDEX "subscriptions_status_periodEnd_idx" ON "subscriptions"("status", "periodEnd");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_usage" ADD CONSTRAINT "sms_usage_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;


SELECT protect_shop_tables();
