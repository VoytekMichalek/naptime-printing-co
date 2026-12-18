-- Private studio defaults are independent of storefront pricing and agreed prices.
ALTER TABLE "Product"
  ADD COLUMN "defaultPriceCents" INTEGER,
  ADD COLUMN "requiresVinyl" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Product" SET "requiresVinyl" = true WHERE slug = 'first-last-day-board';

CREATE TABLE "OrderSource" (
  "key" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL
);

ALTER TABLE "OrderItem" ADD COLUMN "printed" BOOLEAN NOT NULL DEFAULT false;

-- These orders already passed printing, including the two legacy stage names.
UPDATE "OrderItem" i SET "printed" = true
FROM "Order" o WHERE i."orderId" = o.id AND o.stage IN
  ('Printed', 'Vinyl cut', 'Shipped / Picked Up', 'Ready for pickup/post', 'Completed');
