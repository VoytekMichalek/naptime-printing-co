ALTER TABLE "Product" ADD COLUMN "printMinutes" INTEGER
  CHECK ("printMinutes" >= 0);

-- Existing completed lines still represent the full ordered quantity.
ALTER TABLE "OrderItem" ADD COLUMN "partialQuantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "partialPercent" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "OrderItem_partial_print_range" CHECK (
    ("partialQuantity" = 0 AND "partialPercent" = 0) OR
    (NOT printed AND "partialQuantity" >= 0 AND "partialQuantity" < quantity
      AND "partialPercent" BETWEEN 0 AND 99)
  );
