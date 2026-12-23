-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "visits" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "visits" (
    "shopId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "productId" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "visitors" INTEGER NOT NULL DEFAULT 0,
    "starts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "visits_pkey" PRIMARY KEY ("shopId","day","productId","source")
);

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;


SELECT protect_shop_tables();
