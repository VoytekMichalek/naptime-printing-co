ALTER TABLE "Product" ADD COLUMN "removedFromLibraryAt" TIMESTAMP(3);
ALTER TABLE "Order"
  ADD COLUMN "additionalApprovedAssetIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "vinylCut" BOOLEAN NOT NULL DEFAULT false;

-- All vinyl jobs at these milestones already passed the cutting step.
UPDATE "Order" o SET "vinylCut" = true
WHERE o."stage" = 'Vinyl cut' OR (
  o."stage" IN ('Shipped / Picked Up', 'Completed') AND
  EXISTS (SELECT 1 FROM "OrderItem" i WHERE i."orderId" = o.id AND i."requiresVinyl")
);
