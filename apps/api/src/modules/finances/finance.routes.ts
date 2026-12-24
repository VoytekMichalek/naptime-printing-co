import { Router } from "express";
import { z } from "zod";
import {
  newSupplySchema,
  editSupplySchema,
  upfrontPurchase,
} from "@naptime/shared";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { orderReference } from "../orders/order.service.js";

export const financeRouter = Router();
const select = {
  id: true,
  postageOrderId: true,
  supplier: true,
  description: true,
  reference: true,
  orderedOn: true,
  paidOn: true,
  status: true,
  totalCents: true,
  version: true,
};
financeRouter.get("/", async (_req, res) => {
  const [entries, supplies] = await prisma.$transaction([
    prisma.payment.findMany({
      select: {
        id: true,
        kind: true,
        amountCents: true,
        note: true,
        date: true,
        orderId: true,
        order: {
          select: { number: true, customer: { select: { name: true } } },
        },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.supplyOrder.findMany({
      where: { OR: [{ postageOrderId: null }, { status: "Paid" }] },
      select,
      orderBy: [{ orderedOn: "desc" }, { createdAt: "desc" }],
    }),
  ]);
  res.json({
    supplies: supplies.map(upfrontPurchase),
    receipts: entries.map(({ order, ...entry }) => ({
      ...entry,
      customer: order.customer.name,
      reference: orderReference(order.number),
    })),
  });
});
financeRouter.post("/supplies", async (req, res) => {
  const input = newSupplySchema.parse(req.body);
  const result = await prisma.$transaction(async (tx) => {
    // A repeated request after a dropped response must not record another purchase.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${input.submissionId}))::text`;
    const previous = await tx.supplyOrder.findUnique({
      where: { submissionId: input.submissionId },
      select,
    });
    if (previous) {
      const { submissionId: _id, ...data } = input;
      const purchase = upfrontPurchase(previous);
      if (
        Object.entries(data).some(
          ([key, value]) => purchase[key as keyof typeof data] !== value,
        )
      )
        throw new HttpError(
          409,
          "This entry was already saved with different details. Refresh Transactions.",
        );
      return purchase;
    }
    const saved = await tx.supplyOrder.create({ data: input, select });
    await tx.auditEvent.create({
      data: {
        actorId: res.locals.user.id,
        subjectId: saved.id,
        action: "supply.created",
      },
    });
    return saved;
  });
  res.status(201).json(result);
});
financeRouter.put("/supplies/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const { version, ...data } = editSupplySchema.parse(req.body);
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.supplyOrder.updateMany({
      where: { id, version, postageOrderId: null },
      data: { ...data, version: { increment: 1 } },
    });
    if (updated.count !== 1)
      throw new HttpError(
        409,
        "This purchase changed. Reload Transactions before saving.",
      );
    await tx.auditEvent.create({
      data: {
        actorId: res.locals.user.id,
        subjectId: id,
        action: "supply.updated",
      },
    });
    return tx.supplyOrder.findUniqueOrThrow({ where: { id }, select });
  });
  res.json(result);
});
