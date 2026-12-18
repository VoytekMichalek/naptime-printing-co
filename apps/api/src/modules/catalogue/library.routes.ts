import { Router } from "express";
import { z } from "zod";
import {
  libraryProductSchema,
  approvedIds,
  libraryVersionSchema,
  renameProductSchema,
  handover,
  vinyl,
  type LibraryPhoto,
  type ProductHistory,
} from "@naptime/shared";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { stageOf } from "../orders/stages.js";
import { orderReference } from "../orders/order.service.js";

export const libraryRouter = Router();
const basic = { id: true, name: true, version: true };
const image = { id: true, originalName: true, createdAt: true };
function made(stage: string) {
  return ["Printed", vinyl, handover].includes(stage);
}
libraryRouter.get("/", async (_req, res) => {
  const latestPhoto = {
    where: { category: "finished", previewKey: { not: null } },
    orderBy: { createdAt: "desc" as const },
    select: { id: true, createdAt: true },
    take: 1,
  };
  const products = await prisma.product.findMany({
    where: { removedFromLibraryAt: null },
    orderBy: { name: "asc" },
    select: {
      ...basic,
      assets: {
        where: { previewKey: { not: null } },
        orderBy: { createdAt: "desc" },
        select: { id: true },
        take: 1,
      },
      items: {
        select: {
          orderId: true,
          quantity: true,
          assets: latestPhoto,
          order: {
            select: {
              stage: true,
              approvedAssetId: true,
              assets: {
                ...latestPhoto,
                where: { ...latestPhoto.where, orderItemId: null },
              },
            },
          },
        },
      },
    },
  });
  res.json(
    products.map(({ items, assets, ...p }) => ({
      ...p,
      coverId:
        assets[0]?.id ??
        items
          .flatMap((i) => [...i.assets, ...i.order.assets])
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
          ?.id ??
        null,
      orderCount: new Set(items.map((i) => i.orderId)).size,
      made: items.reduce(
        (sum, i) => sum + (made(stageOf(i.order)) ? i.quantity : 0),
        0,
      ),
    })),
  );
});
async function checkName(
  tx: Prisma.TransactionClient,
  name: string,
  id?: string,
) {
  // Serialise creates and renames so simultaneous edits cannot create duplicates.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('studio-library-names'))`;
  const existing = await tx.product.findFirst({
    where: {
      removedFromLibraryAt: null,
      name: { equals: name, mode: "insensitive" },
      ...(id ? { id: { not: id } } : {}),
    },
    select: { id: true },
  });
  if (existing)
    throw new HttpError(
      409,
      "This product already exists. Choose it from the library.",
    );
}
libraryRouter.post("/", async (req, res) => {
  const { name } = libraryProductSchema.parse(req.body);
  const product = await prisma.$transaction(async (tx) => {
    await checkName(tx, name);
    return tx.product.create({
      data: { name, slug: "studio-" + crypto.randomUUID(), category: "Studio" },
      select: basic,
    });
  });
  res.status(201).json({ ...product, made: 0, orderCount: 0, coverId: null });
});
async function changeProduct(id: string, version: number, name?: string) {
  return prisma.$transaction(async (tx) => {
    if (name) await checkName(tx, name, id);
    const result = await tx.product.updateMany({
      where: { id, version, removedFromLibraryAt: null },
      data: {
        version: { increment: 1 },
        ...(name ? { name } : { removedFromLibraryAt: new Date() }),
      },
    });
    if (!result.count)
      throw new HttpError(
        409,
        "This product changed or was deleted. Reload the library before trying again.",
      );
    return { ok: true };
  });
}
libraryRouter.put("/:id", async (req, res) => {
  const { name, version } = renameProductSchema.parse(req.body);
  res.json(await changeProduct(z.uuid().parse(req.params.id), version, name));
});
libraryRouter.delete("/:id", async (req, res) => {
  const { version } = libraryVersionSchema.parse(req.body);
  res.json(await changeProduct(z.uuid().parse(req.params.id), version));
});
libraryRouter.get("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const product = await prisma.product.findUnique({
    where: { id, removedFromLibraryAt: null },
    select: {
      ...basic,
      assets: {
        select: image,
        where: { previewKey: { not: null } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!product) throw new HttpError(404, "Product not found.");
  const rows = await prisma.order.findMany({
    where: { items: { some: { productId: id } } },
    orderBy: { number: "desc" },
    select: {
      id: true,
      number: true,
      createdAt: true,
      customer: { select: { name: true } },
      stage: true,
      approvedAssetId: true,
      additionalApprovedAssetIds: true,
      items: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          productId: true,
          quantity: true,
          description: true,
          personalisation: true,
        },
      },
      assets: {
        where: {
          previewKey: { not: null },
          category: { in: ["finished", "draft"] },
        },
        orderBy: { createdAt: "desc" },
        select: { ...image, orderItemId: true, category: true },
      },
    },
  });
  const photos: LibraryPhoto[] = product.assets.map((a) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
    kind: "Product",
  }));
  const orders = rows.map((row) => {
    const reference = orderReference(row.number);
    const matching = row.items.filter((i) => i.productId === id);
    const approvals = new Set(approvedIds(row));
    for (const a of row.assets) {
      if (a.category === "draft" && !approvals.has(a.id)) continue;
      if (a.orderItemId && !matching.some((i) => i.id === a.orderItemId))
        continue;
      photos.push({
        id: a.id,
        originalName: a.originalName,
        createdAt: a.createdAt.toISOString(),
        kind: a.category === "draft" ? "Approved" : "Printed",
        reference,
        orderId: row.id,
        shared: !a.orderItemId && matching.length !== row.items.length,
      });
    }
    return {
      id: row.id,
      reference,
      stage: stageOf(row),
      customer: row.customer.name,
      createdAt: row.createdAt.toISOString(),
      items: matching.map(({ description, personalisation, quantity }) => ({
        description,
        personalisation,
        quantity,
      })),
    };
  });
  photos.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({
    id,
    name: product.name,
    version: product.version,
    orders,
    photos,
    coverId: photos[0]?.id ?? null,
    orderCount: orders.length,
    made: orders.reduce(
      (sum, o) =>
        sum + (made(o.stage) ? o.items.reduce((n, i) => n + i.quantity, 0) : 0),
      0,
    ),
  } satisfies ProductHistory);
});
