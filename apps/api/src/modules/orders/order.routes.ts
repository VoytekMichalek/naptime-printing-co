import {
  productionLabel,
  stageOf,
  approvedStage,
  stageChange,
} from "./stages.js";
import { Router } from "express";
import { z } from "zod";
import {
  totals,
  orderSchema,
  newOrderSchema,
  orderNoteSchema,
  stageSchema,
  approvalSchema,
  paymentSchema,
} from "@naptime/shared";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import {
  activity,
  createOrder,
  updateOrder,
  loadOrder,
  lockOrder,
  orderReference,
} from "./order.service.js";
export const orderRouter = Router();
orderRouter.get("/", async (req, res) => {
  const search = z
    .string()
    .max(200)
    .parse(req.query.q ?? "");
  const rows = await prisma.order.findMany({
    where: search
      ? {
          OR: [
            { customer: { name: { contains: search, mode: "insensitive" } } },
            {
              items: {
                some: {
                  description: { contains: search, mode: "insensitive" },
                },
              },
            },
            ...(/^NP-\d{1,9}$/i.test(search)
              ? [{ number: Number(search.slice(3)) }]
              : []),
          ],
        }
      : {},
    orderBy: { number: "desc" },
    select: {
      id: true,
      number: true,
      createdAt: true,
      source: true,
      stage: true,
      approvedAssetId: true,
      vinylCut: true,
      dueDate: true,
      fulfilment: true,
      postageCents: true,
      notes: true,
      customer: { select: { name: true } },
      items: {
        orderBy: { position: "asc" },
        select: { description: true, quantity: true, unitPriceCents: true },
      },
      payments: { select: { amountCents: true } },
      assets: {
        where: { previewKey: { not: null } },
        select: { id: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      _count: {
        select: {
          activities: { where: { action: "Note" } },
          assets: { where: { previewKey: { not: null } } },
        },
      },
    },
  });
  res.json(
    rows.map(
      ({
        number,
        items,
        payments,
        postageCents,
        assets,
        notes,
        _count,
        approvedAssetId,
        ...row
      }) => ({
        ...row,
        stage: stageOf({ stage: row.stage, approvedAssetId }),
        reference: orderReference(number),
        items: items.map(({ description, quantity }) => ({
          description,
          quantity,
        })),
        ...totals(items, postageCents, payments),
        noteCount: _count.activities + Number(Boolean(notes)),
        photoCount: _count.assets,
        thumbnailId: assets[0]?.id ?? null,
      }),
    ),
  );
});
orderRouter.post("/", async (req, res) =>
  res
    .status(201)
    .json(
      await loadOrder(
        await createOrder(newOrderSchema.parse(req.body), res.locals.user.id),
      ),
    ),
);
orderRouter.get("/:id", async (req, res) =>
  res.json(await loadOrder(z.uuid().parse(req.params.id))),
);
orderRouter.put("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  await updateOrder(id, orderSchema.parse(req.body), res.locals.user.id);
  res.json(await loadOrder(id));
});
orderRouter.post("/:id/notes", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const { note, version } = orderNoteSchema.parse(req.body);
  await prisma.$transaction(async (tx) => {
    await lockOrder(tx, id, version);
    await activity(tx, id, res.locals.user.id, "Note", note);
    await tx.order.update({
      where: { id },
      data: { version: { increment: 1 } },
    });
  });
  res.status(201).json(await loadOrder(id));
});
orderRouter.post("/:id/stage", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const input = stageSchema.parse(req.body);
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, id, input.version);
    const changes = stageChange(order, input);
    await tx.order.update({
      where: { id },
      data: { ...changes, version: { increment: 1 } },
    });
    await activity(
      tx,
      id,
      res.locals.user.id,
      "Status",
      `${productionLabel(stageOf(order), order.vinylCut)} → ${productionLabel(changes.stage, "vinylCut" in changes ? Boolean(changes.vinylCut) : order.vinylCut)}${input.stage === "Approved" && input.noDraftRequired ? " (no draft required)" : ""}${input.note ? " — " + input.note : ""}`,
    );
  });
  res.json(await loadOrder(id));
});
orderRouter.post("/:id/approval", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const input = approvalSchema.parse(req.body);
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, id, input.version);
    const assets = [input.assetId, ...input.additionalAssetIds].map((id) => {
      const asset = order.assets.find(
        (a) => a.id === id && a.category === "draft",
      );
      if (
        !asset ||
        order.assets.some(
          (a) => a.groupId === asset.groupId && a.version > asset.version,
        )
      )
        throw new HttpError(
          400,
          "Choose the latest version of a draft from this order.",
        );
      return asset;
    });
    await tx.order.update({
      where: { id },
      data: {
        ...approvedStage(order, input.assetId, input.additionalAssetIds),
        approvedAt: input.approvedAt,
        approvalNote: input.note,
        version: { increment: 1 },
      },
    });
    await activity(
      tx,
      id,
      res.locals.user.id,
      "Approval",
      `${assets.map((a) => a.originalName + " v" + a.version).join(", ")} approved ${input.approvedAt}. ${input.note}`,
    );
  });
  res.json(await loadOrder(id));
});
orderRouter.post("/:id/payments", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const input = paymentSchema.parse(req.body);
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, id);
    const existing = await tx.payment.findUnique({
      where: { submissionId: input.submissionId },
    });
    if (existing) {
      if (
        existing.orderId !== id ||
        existing.kind !== input.kind ||
        Math.abs(existing.amountCents) !== input.amountCents ||
        existing.date !== input.date ||
        existing.note !== input.note ||
        (existing.reversesId ?? undefined) !== input.reversesId
      )
        throw new HttpError(
          409,
          "This submission was already used with different details.",
        );
      return;
    }
    if (order.version !== input.version)
      throw new HttpError(
        409,
        "This order changed. Reload before recording payment.",
      );
    let amount =
      input.kind === "refund" ? -input.amountCents : input.amountCents;
    if (input.kind === "reversal") {
      const original = order.payments.find((p) => p.id === input.reversesId);
      if (
        !original ||
        original.kind === "reversal" ||
        input.amountCents !== Math.abs(original.amountCents)
      )
        throw new HttpError(
          400,
          "Select the original payment/refund to reverse.",
        );
      if (order.payments.some((p) => p.reversesId === original.id))
        throw new HttpError(409, "This entry was already reversed.");
      amount = -original.amountCents;
    } else if (input.reversesId)
      throw new HttpError(400, "Only reversals may reference another entry.");
    if (order.payments.reduce((sum, p) => sum + p.amountCents, 0) + amount < 0)
      throw new HttpError(
        409,
        "This would refund more than has been received.",
      );
    const { version: _version, ...data } = input;
    await tx.payment.create({
      data: {
        ...data,
        amountCents: amount,
        orderId: id,
        actorId: res.locals.user.id,
      },
    });
    await tx.order.update({
      where: { id },
      data: { version: { increment: 1 } },
    });
    await activity(
      tx,
      id,
      res.locals.user.id,
      "Payment",
      `${input.kind}: ${(amount / 100).toFixed(2)} AUD — ${input.note}`,
    );
  });
  res.json(await loadOrder(id));
});
