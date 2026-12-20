import { z } from "zod";
import { dateSchema } from "./schemas.js";

export const supplyStatuses = ["Ordered", "Paid", "Cancelled"] as const;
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
export const newSupplySchema = fields
  .extend({ submissionId: z.uuid() })
  .superRefine(validate);
export const editSupplySchema = fields
  .extend({ version: z.number().int().positive() })
  .superRefine(validate);
export type Supply = z.infer<typeof editSupplySchema> & {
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
  const pending = supplies.filter((s) => s.status === "Ordered");
  const received = payments.reduce((sum, r) => sum + r.amountCents, 0);
  const spent = paid.reduce((sum, s) => sum + s.totalCents, 0);
  const committed = pending.reduce((sum, s) => sum + s.totalCents, 0);
  return {
    received,
    spent,
    profit: received - spent,
    committed,
    payments,
    paid,
    pending,
    purchases: supplies.filter(
      (s) => within(s.orderedOn) || (!!s.paidOn && within(s.paidOn)),
    ),
  };
}
