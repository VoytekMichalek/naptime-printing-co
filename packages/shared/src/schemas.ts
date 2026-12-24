import { z } from "zod";
const text = (max: number) => z.string().trim().max(max);
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(value + "T00:00:00Z");
    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "Enter a valid date");
const date = dateSchema.nullable().default(null);
const cents = z.number().int().min(0).max(100_000_000);
export const handover = "Shipped / Picked Up";
export const vinyl = "Vinyl cut";
const baseSteps = ["Design", "Approved", "Printed"] as const;
export const milestones = [...baseSteps, vinyl, handover] as const;
export function orderMilestones(items: readonly { requiresVinyl: boolean }[]) {
  return milestones.filter(
    (s) => s !== vinyl || items.some((i) => i.requiresVinyl),
  );
}
export const startingStages = ["Design", "Enquiry"] as const;
export const standardSources = [
  "Instagram",
  "Facebook",
  "Marketplace",
  "Website",
  "Other",
];
export const productionStages = [
  "Enquiry",
  ...milestones,
  "Cancelled",
] as const;
export const awaitingVinyl = "Awaiting vinyl cutting";
export const readyForHandover = "Ready for pickup or shipping";
export const workStages = [
  "Enquiry",
  "Design",
  "Approved",
  awaitingVinyl,
  readyForHandover,
  handover,
  "Cancelled",
] as const;
export const productStatuses = ["draft", "published", "archived"] as const;
export const productSchema = z
  .object({
    name: text(120).min(1),
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(140),
    category: text(60).min(1),
    description: text(8000).default(""),
    personalisation: text(3000).default(""),
    turnaround: text(500).default(""),
    priceMode: z.enum(["fixed", "from", "quote"]).default("quote"),
    priceCents: cents.nullable().default(null),
    availability: z
      .enum(["Made to order", "Available", "Temporarily unavailable"])
      .default("Made to order"),
    status: z.enum(productStatuses).default("draft"),
    sortOrder: z.number().int().min(0).max(10000).default(0),
    version: z.number().int().positive().optional(),
  })
  .refine((p) => p.priceMode === "quote" || p.priceCents !== null, {
    path: ["priceCents"],
    message: "Enter a price",
  });
export const customerSchema = z.object({
  name: text(120).min(1),
  email: z.union([z.email().max(254), z.literal("")]).default(""),
  socialContact: text(500).default(""),
  phone: text(60).default(""),
  notes: text(4000).default(""),
  version: z.number().int().positive().optional(),
});
export const enquirySchema = z.object({
  submissionId: z.uuid(),
  name: text(120).min(1),
  email: z.email().max(254),
  socialContact: text(500).default(""),
  productId: z.uuid().nullable().default(null),
  quantity: z.number().int().min(1).max(10000),
  message: text(6000).min(5),
  preferredDate: date,
  fulfilment: z.enum(["pickup", "postage"]),
  website: z.string().max(300).default(""),
});
export const itemSchema = z
  .object({
    id: z.uuid().optional(),
    productId: z.uuid().nullable().default(null),
    description: text(300).min(1),
    personalisation: text(4000).default(""),
    quantity: z.number().int().min(1).max(10000),
    unitPriceCents: cents.optional(),
    requiresVinyl: z.boolean().optional(),
  })
  .refine((item) => item.productId || item.unitPriceCents !== undefined, {
    path: ["unitPriceCents"],
    message: "Enter a unit price or use zero for an unpriced item.",
  });
export const orderSchema = z.object({
  customerId: z.uuid(),
  source: text(60)
    .min(1, "Enter a source.")
    .transform((name) => name.replace(/\s+/g, " ")),
  conversationUrl: z
    .union([
      z
        .url()
        .refine((v) => /^https?:\/\//.test(v), "Use an HTTP or HTTPS link"),
      z.literal(""),
    ])
    .default(""),
  dueDate: date,
  notes: text(8000).default(""),
  items: z.array(itemSchema).min(1).max(100),
  postageCents: cents.default(0),
  fulfilment: z.enum(["pickup", "postage"]),
  address: text(2000).default(""),
  tracking: text(1000).default(""),
  fulfilmentDate: date,
  version: z.number().int().positive().optional(),
});
export const newOrderSchema = orderSchema.extend({
  initialStage: z.enum(startingStages).default("Design"),
});
export const approvedUploadSchema = z.strictObject({
  confirmed: z.literal("yes"),
  approvedAt: dateSchema,
  approvalNote: text(1000).default(""),
});
export const photoLinksSchema = z.strictObject({
  version: z.number().int().positive(),
  links: z
    .array(
      z.strictObject({
        assetId: z.uuid(),
        orderItemId: z.uuid().nullable(),
      }),
    )
    .min(1),
});
export const orderNoteSchema = z.object({
  version: z.number().int().positive(),
  note: text(4000).min(1, "Write a note first."),
});
const printVersion = z.number().int().positive();
export const itemPrintSchema = z.union([
  z.strictObject({ version: printVersion, printed: z.boolean() }),
  z.strictObject({
    version: printVersion,
    printedQuantity: z.number().int().min(0).max(10000),
    partialPercent: z.number().int().min(0).max(100).default(0),
  }),
]);
export const stageSchema = z.object({
  undoVinyl: z.boolean().optional(),
  fulfilmentDate: date,
  noDraftRequired: z.boolean().default(false),
  stage: z.enum(productionStages),
  version: z.number().int().positive(),
  note: text(2000).default(""),
});
export const boardMoveSchema = z.strictObject({
  version: stageSchema.shape.version,
  stage: z.enum(workStages),
  anchorId: z.uuid().optional(),
  placement: z.enum(["before", "after"]).default("after"),
  noDraftRequired: z.boolean().default(false),
  fulfilmentDate: date,
});
export const postageExpenseSchema = z.strictObject({
  version: z.number().int().positive(),
  expense: z
    .strictObject({
      amountCents: cents.positive(),
      paidOn: dateSchema,
    })
    .nullable(),
});
export const paymentSchema = z.object({
  submissionId: z.uuid(),
  kind: z.enum(["payment", "refund", "reversal"]),
  amountCents: cents.refine((v) => v > 0),
  date: dateSchema,
  note: text(1000).default(""),
  reversesId: z.uuid().optional(),
  version: z.number().int().positive(),
});
export const approvalSchema = z.object({
  additionalAssetIds: z.array(z.uuid()).max(99).default([]),
  assetId: z.uuid(),
  approvedAt: dateSchema,
  note: text(1000).min(1),
  version: z.number().int().positive(),
});
export const bootstrapSchema = z.object({
  name: text(120).min(1),
  email: z.email(),
  token: z.string().min(32).max(256),
});
export const userInviteSchema = z.object({
  name: text(120).min(1),
  email: z.email(),
  role: z.enum(["admin", "member"]).default("member"),
});
export type ProductInput = z.infer<typeof productSchema>;
export type OrderInput = z.infer<typeof orderSchema>;
export type EnquiryInput = z.infer<typeof enquirySchema>;

export const libraryProductSchema = z.object({
  name: text(120).min(1, "Enter a product name."),
  defaultPriceCents: cents.nullable().optional(),
  printMinutes: z.number().int().min(0).max(2147483647).nullable().optional(),
  requiresVinyl: z.boolean().optional(),
});

export const libraryVersionSchema = z.strictObject({
  version: z.number().int().positive(),
});
export const editLibraryProductSchema = libraryVersionSchema.extend(
  libraryProductSchema.shape,
);
export const approvedPhotosSchema = approvedUploadSchema.extend({
  mode: z.enum(["append", "replace"]),
  itemIds: z
    .array(z.union([z.uuid(), z.literal("order").transform(() => null)]))
    .min(1)
    .max(10),
});
