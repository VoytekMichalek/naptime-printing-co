import { describe, it, expect } from "vitest";
import {
  awaitingVinyl,
  awaitingPayment,
  isCompleted,
  handover,
  statusLabel,
  workStage,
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

it("shows the next task while preserving stored production and board values", () => {
  const order = { stage: "Approved", needsVinyl: true, balanceCents: 0 };
  expect(workStage(order)).toBe("Approved");
  expect(statusLabel(order)).toBe("Awaiting Printing");
  const printed = { ...order, stage: "Printed" };
  expect(workStage(printed)).toBe(awaitingVinyl);
  expect(statusLabel(printed)).toBe("Awaiting Vinyl");
  expect(statusLabel({ ...printed, needsVinyl: false })).toBe("Ready");
  expect(isCompleted(printed)).toBe(false);
  for (const balanceCents of [100, 1, 0, -1]) {
    const delivered = { ...order, stage: handover, balanceCents };
    expect(isCompleted(delivered)).toBe(balanceCents <= 0);
    expect(awaitingPayment(delivered)).toBe(balanceCents > 0);
    expect(statusLabel(delivered)).toBe(
      balanceCents > 0 ? "Awaiting payment" : handover,
    );
  }
});
