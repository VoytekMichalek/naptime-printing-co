import { Router } from "express";
import { createHash } from "node:crypto";
import { z } from "zod";
import { enquirySchema } from "@naptime/shared";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { activity } from "../orders/order.service.js";
const reference = (number: number) => `EN-${String(number).padStart(5, "0")}`;
export const publicEnquiries = Router();
publicEnquiries.post("/", async (req, res) => {
  const { website, ...input } = enquirySchema.parse(req.body);
  if (website)
    throw new HttpError(
      400,
      "Unable to submit this enquiry. Please contact us on Instagram.",
    );
  input.email = input.email.toLowerCase();
  const payloadHash = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  const saved = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.submissionId}))`;
    const existing = await tx.enquiry.findUnique({
      where: { submissionId: input.submissionId },
    });
    if (existing) {
      if (existing.payloadHash !== payloadHash)
        throw new HttpError(
          409,
          "This request was already submitted with different details. Start a new enquiry.",
        );
      return existing;
    }
    if (
      input.productId &&
      !(await tx.product.findFirst({
        where: {
          id: input.productId,
          status: "published",
          availability: { not: "Temporarily unavailable" },
        },
      }))
    )
      throw new HttpError(
        409,
        "This product is unavailable. Please send a general enquiry instead.",
      );
    return tx.enquiry.create({ data: { ...input, payloadHash } });
  });
  res.status(201).json({ reference: reference(saved.number) });
});
export const enquiryRouter = Router();
enquiryRouter.get("/", async (_req, res) => {
  const rows = await prisma.enquiry.findMany({
    include: {
      product: { select: { name: true } },
      order: { select: { id: true, number: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });
  res.json(
    rows.map(({ submissionId: _submission, payloadHash: _hash, ...row }) => ({
      ...row,
      reference: reference(row.number),
      order: row.order
        ? {
            id: row.order.id,
            reference: `NP-${String(row.order.number).padStart(5, "0")}`,
          }
        : null,
    })),
  );
});
enquiryRouter.patch("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const input = z
    .object({
      version: z.number().int().positive(),
      status: z.enum(["New", "Contacted", "Closed"]).optional(),
      read: z.boolean().optional(),
      notes: z.string().max(8000).optional(),
    })
    .parse(req.body);
  const result = await prisma.enquiry.updateMany({
    where: {
      id,
      version: input.version,
      ...(input.status ? { status: { not: "Converted" } } : {}),
    },
    data: {
      status: input.status,
      notes: input.notes,
      ...(input.read !== undefined
        ? { readAt: input.read ? new Date() : null }
        : {}),
      version: { increment: 1 },
    },
  });
  if (!result.count)
    throw new HttpError(
      409,
      "Enquiry changed or was converted. Reload before saving.",
    );
  res.json({ ok: true });
});
enquiryRouter.post("/:id/convert", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const input = z
    .object({
      version: z.number().int().positive().optional(),
      notes: z.string().max(8000).optional(),
    })
    .parse(req.body);
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Enquiry" WHERE id=${id} FOR UPDATE`;
    const enquiry = await tx.enquiry.findUniqueOrThrow({
      where: { id },
      include: { order: true, product: true },
    });
    if (enquiry.order) return enquiry.order;
    if (input.notes !== undefined && input.version !== enquiry.version)
      throw new HttpError(409, "Enquiry changed. Reload before converting.");
    const customer = await tx.customer.upsert({
      where: { email: enquiry.email },
      create: {
        name: enquiry.name,
        email: enquiry.email,
        socialContact: enquiry.socialContact,
      },
      update: {},
    });
    const order = await tx.order.create({
      data: {
        customerId: customer.id,
        enquiryId: id,
        source: "Website",
        dueDate: enquiry.preferredDate,
        fulfilment: enquiry.fulfilment,
        notes: input.notes ?? enquiry.notes,
        items: {
          create: {
            productId: enquiry.productId,
            description: enquiry.product?.name ?? "Custom print",
            personalisation: enquiry.message,
            quantity: enquiry.quantity,
            unitPriceCents:
              enquiry.product?.priceMode === "fixed"
                ? (enquiry.product.priceCents ?? 0)
                : 0,
            position: 0,
          },
        },
      },
    });
    await tx.enquiry.update({
      where: { id },
      data: {
        status: "Converted",
        notes: input.notes,
        readAt: new Date(),
        version: { increment: 1 },
      },
    });
    await activity(
      tx,
      order.id,
      res.locals.user.id,
      "Created",
      `Converted from ${reference(enquiry.number)}. Review the agreed price and due date.`,
    );
    return order;
  });
  res.json({
    id: result.id,
    reference: `NP-${String(result.number).padStart(5, "0")}`,
  });
});
