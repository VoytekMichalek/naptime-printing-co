import { z } from "zod";
import { dateSchema } from "./schemas.js";

const supplyStatuses = ["Ordered", "Paid", "Cancelled"] as const;
const fields = z.object({
  supplier: z.string().trim().min(1, "Enter the supplier").max(160),
  description: z.string().trim().min(1, "Enter the supplies").max(2000),
  reference: z.string().trim().max(200),
  totalCents: z
    .number()
    .int()
    .positive("Enter a positive amount")
    .max(100_000_000),
  orderedOn: dateSchema,
  paidOn: dateSchema.nullable(),
  status: z.enum(supplyStatuses),
});
function validate(data: z.infer<typeof fields>, ctx: z.RefinementCtx) {
  if ((data.status === "Paid") !== !!data.paidOn)
    ctx.addIssue({
      code: "custom",
      path: ["paidOn"],
      message: "Only paid supplies should have a payment date.",
    });
  if (data.paidOn && data.paidOn < data.orderedOn)
    ctx.addIssue({
      code: "custom",
      path: ["paidOn"],
      message: "Payment date must be on or after the order date.",
    });
}
// Older clients sent Ordered with no payment date. Supplies are bought upfront.
export function upfrontPurchase<
  T extends { status: string; orderedOn: string; paidOn: string | null },
>(purchase: T) {
  return purchase.status === "Ordered"
    ? { ...purchase, status: "Paid" as const, paidOn: purchase.orderedOn }
    : purchase;
}
export const newSupplySchema = fields
  .extend({ submissionId: z.uuid() })
  .superRefine(validate)
  .transform(upfrontPurchase);
export const editSupplySchema = fields
  .extend({ version: z.number().int().positive() })
  .superRefine(validate)
  .transform(upfrontPurchase);
export type Supply = z.input<typeof editSupplySchema> & {
  id: string;
  postageOrderId?: string | null;
};
export type Receipt = {
  id: string;
  date: string;
  orderId: string;
  reference: string;
  customer: string;
  kind: string;
  amountCents: number;
  note: string;
};
export type Finances = { receipts: Receipt[]; supplies: Supply[] };
export type Period = { from: string; to: string };
export function cashSummary(
  { receipts, supplies }: Finances,
  { from, to }: Period,
) {
  const within = (date: string) =>
    (!from || date >= from) && (!to || date <= to);
  const payments = receipts.filter((r) => within(r.date));
  const paid = supplies.filter(
    (s) => s.status === "Paid" && s.paidOn && within(s.paidOn),
  );
  const received = payments.reduce((sum, r) => sum + r.amountCents, 0);
  const spent = paid.reduce((sum, s) => sum + s.totalCents, 0);
  return {
    received,
    spent,
    profit: received - spent,
    payments,
    paid,
    purchases: supplies.filter(
      (s) => !s.postageOrderId && within(s.paidOn ?? s.orderedOn),
    ),
  };
}
