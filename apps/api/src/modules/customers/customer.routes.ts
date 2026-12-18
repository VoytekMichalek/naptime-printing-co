import { stageOf } from "../orders/stages.js";
import { Router } from "express";
import { z } from "zod";
import { orderReference } from "../orders/order.service.js";
import { customerSchema, totals, type CustomerProfile } from "@naptime/shared";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
export const customerRouter = Router();
customerRouter.get("/", async (_req, res) =>
  res.json(
    await prisma.customer.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { orders: true } } },
    }),
  ),
);
customerRouter.get("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      orders: {
        orderBy: { number: "desc" },
        select: {
          id: true,
          number: true,
          stage: true,
          fulfilment: true,
          vinylCut: true,
          approvedAssetId: true,
          createdAt: true,
          dueDate: true,
          postageCents: true,
          items: {
            orderBy: { position: "asc" },
            select: {
              description: true,
              quantity: true,
              unitPriceCents: true,
              requiresVinyl: true,
            },
          },
          payments: { select: { amountCents: true } },
          activities: {
            orderBy: { createdAt: "desc" },
            take: 25,
            select: {
              id: true,
              action: true,
              detail: true,
              actorId: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });
  if (!customer) throw new HttpError(404, "Customer not found.");
  const { orders, ...contact } = customer;
  const recent = orders
    .flatMap((o) =>
      o.activities.map((a) => ({
        ...a,
        orderId: o.id,
        reference: orderReference(o.number),
      })),
    )
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 25);
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(recent.map((a) => a.actorId))] } },
    select: { id: true, name: true },
  });
  const authors = new Map(users.map((u) => [u.id, u.name]));
  res.json({
    ...contact,
    orders: orders.map(
      ({
        id,
        number,
        items,
        postageCents,
        payments,
        createdAt,
        dueDate,
        stage,
        fulfilment,
        vinylCut,
        approvedAssetId,
      }) => ({
        id,
        reference: orderReference(number),
        createdAt: createdAt.toISOString(),
        dueDate,
        stage: stageOf({ stage, approvedAssetId }),
        fulfilment: fulfilment === "postage" ? "postage" : "pickup",
        vinylCut,
        needsVinyl: items.some((item) => item.requiresVinyl),
        items: items.map(({ description, quantity }) => ({
          description,
          quantity,
        })),
        ...totals(items, postageCents, payments),
      }),
    ),
    recent: recent.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
      actorName: authors.get(a.actorId) ?? "Former staff member",
    })),
  } satisfies CustomerProfile);
});
customerRouter.post("/", async (req, res) => {
  const { version: _version, ...input } = customerSchema.parse(req.body);
  res.status(201).json(
    await prisma.customer.create({
      data: { ...input, email: input.email.toLowerCase() || null },
    }),
  );
});
customerRouter.put("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const { version, ...input } = customerSchema.parse(req.body);
  if (!version) throw new HttpError(400, "A record version is required.");
  const result = await prisma.customer.updateMany({
    where: { id, version },
    data: {
      ...input,
      email: input.email.toLowerCase() || null,
      version: { increment: 1 },
    },
  });
  if (result.count !== 1)
    throw new HttpError(409, "This customer changed. Reload before saving.");
  res.json(await prisma.customer.findUniqueOrThrow({ where: { id } }));
});
