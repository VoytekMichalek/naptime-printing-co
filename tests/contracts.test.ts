import { describe, it, expect } from "vitest";
import {
  totals,
  toCents,
  dateSchema,
  enquirySchema,
  productSchema,
} from "../packages/shared/src/index.js";
describe("AUD and input contracts", () => {
  it("keeps exact cents and distinguishes production from payment", () => {
    expect(toCents("0.29")).toBe(29);
    expect(() => toCents("1.999")).toThrow();
    const result = totals([{ quantity: 3, unitPriceCents: 1299 }], 800, [
      { amountCents: 2000 },
      { amountCents: 3000 },
      { amountCents: -303 },
    ]);
    expect(result).toMatchObject({
      totalCents: 4697,
      paidCents: 4697,
      balanceCents: 0,
      paymentStatus: "Paid",
    });
  });
  it("rejects invalid dates and ambiguous prices", () => {
    expect(dateSchema.safeParse("2026-02-30").success).toBe(false);
    expect(dateSchema.safeParse("2028-02-29").success).toBe(true);
    expect(
      productSchema.safeParse({
        name: "Board",
        slug: "board",
        category: "Boards",
        priceMode: "fixed",
      }).success,
    ).toBe(false);
  });
  it("rejects invalid enquiry contacts and quantities", () => {
    expect(
      enquirySchema.safeParse({
        name: "A",
        email: "bad",
        quantity: 0,
        message: "A gift",
        fulfilment: "pickup",
      }).success,
    ).toBe(false);
  });
});
