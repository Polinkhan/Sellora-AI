-- CreateTable
CREATE TABLE "shop_invites" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL,
    "invitedById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_invites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "shop_invites_phone_idx" ON "shop_invites"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "shop_invites_shopId_phone_key" ON "shop_invites"("shopId", "phone");

-- AddForeignKey
ALTER TABLE "shop_invites" ADD CONSTRAINT "shop_invites_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

