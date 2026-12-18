CREATE TABLE "SupplyOrder" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "supplier" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reference" TEXT NOT NULL DEFAULT '',
    "totalCents" INTEGER NOT NULL,
    "orderedOn" TEXT NOT NULL,
    "paidOn" TEXT,
    "status" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SupplyOrder_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SupplyOrder_positive" CHECK ("totalCents" > 0),
    CONSTRAINT "SupplyOrder_state" CHECK (
       ("status" = 'Paid' AND "paidOn" IS NOT NULL AND "paidOn" >= "orderedOn") OR
       ("status" IN ('Ordered','Cancelled') AND "paidOn" IS NULL)
    )
);
CREATE UNIQUE INDEX "SupplyOrder_submissionId_key" ON "SupplyOrder"("submissionId");
CREATE INDEX "SupplyOrder_orderedOn_idx" ON "SupplyOrder"("orderedOn");
