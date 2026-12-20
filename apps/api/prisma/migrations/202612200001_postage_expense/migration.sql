-- AlterTable
ALTER TABLE "SupplyOrder" ADD COLUMN     "postageOrderId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "SupplyOrder_postageOrderId_key" ON "SupplyOrder"("postageOrderId");

-- AddForeignKey
ALTER TABLE "SupplyOrder" ADD CONSTRAINT "SupplyOrder_postageOrderId_fkey" FOREIGN KEY ("postageOrderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

