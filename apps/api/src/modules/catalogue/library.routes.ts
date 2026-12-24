import { Router } from "express";
import { z } from "zod";
import {
  libraryProductSchema,
  totals,
  libraryVersionSchema,
  editLibraryProductSchema,
  type LibraryPhoto,
  type ProductHistory,
} from "@naptime/shared";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { stageOf } from "../orders/stages.js";
import { printedQuantity } from "../orders/printing.js";
import { orderReference } from "../orders/order.service.js";

export const libraryRouter = Router();
const basic = {
  id: true,
  name: true,
  version: true,
  defaultPriceCents: true,
  printMinutes: true,
  requiresVinyl: true,
};
const image = { id: true, originalName: true, createdAt: true };
const productPhotos = {
  previewKey: { not: null },
  category: { in: ["product", "library"] },
};
function made(
  item: { printed: boolean; quantity: number; partialQuantity: number },
  stage: string,
) {
  return stage === "Cancelled" ? 0 : printedQuantity(item);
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
        where: productPhotos,
        orderBy: { createdAt: "desc" },
        select: { id: true },
        take: 1,
      },
      items: {
        select: {
          orderId: true,
          quantity: true,
          printed: true,
          partialQuantity: true,
          assets: latestPhoto,
          order: {
            select: {
              stage: true,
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
      made: items.reduce((sum, i) => sum + made(i, i.order.stage), 0),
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
  const input = libraryProductSchema.parse(req.body);
  const product = await prisma.$transaction(async (tx) => {
    await checkName(tx, input.name);
    return tx.product.create({
      data: {
        ...input,
        slug: "studio-" + crypto.randomUUID(),
        category: "Studio",
      },
      select: basic,
    });
  });
  res.status(201).json({ ...product, made: 0, orderCount: 0, coverId: null });
});
async function changeProduct(
  id: string,
  version: number,
  input?: z.output<typeof libraryProductSchema>,
) {
  return prisma.$transaction(async (tx) => {
    if (input) await checkName(tx, input.name, id);
    const result = await tx.product.updateMany({
      where: { id, version, removedFromLibraryAt: null },
      data: {
        version: { increment: 1 },
        ...(input ?? { removedFromLibraryAt: new Date() }),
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
  const { version, ...input } = editLibraryProductSchema.parse(req.body);
  res.json(await changeProduct(z.uuid().parse(req.params.id), version, input));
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
        where: productPhotos,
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
      fulfilment: true,
      vinylCut: true,
      approvedAssetId: true,
      postageCents: true,
      payments: { select: { amountCents: true } },
      items: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          productId: true,
          quantity: true,
          unitPriceCents: true,
          printed: true,
          partialQuantity: true,
          requiresVinyl: true,
          description: true,
          personalisation: true,
        },
      },
      assets: {
        where: {
          previewKey: { not: null },
          category: "finished",
        },
        orderBy: { createdAt: "desc" },
        select: { ...image, orderItemId: true },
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
    for (const a of row.assets) {
      if (a.orderItemId && !matching.some((i) => i.id === a.orderItemId))
        continue;
      photos.push({
        id: a.id,
        originalName: a.originalName,
        createdAt: a.createdAt.toISOString(),
        kind: "Printed",
        reference,
        orderId: row.id,
        shared: !a.orderItemId && matching.length !== row.items.length,
      });
    }
    return {
      id: row.id,
      reference,
      stage: stageOf(row),
      balanceCents: totals(row.items, row.postageCents, row.payments)
        .balanceCents,
      fulfilment: row.fulfilment,
      vinylCut: row.vinylCut,
      needsVinyl: row.items.some((item) => item.requiresVinyl),
      customer: row.customer.name,
      createdAt: row.createdAt.toISOString(),
      items: matching.map(
        ({
          description,
          personalisation,
          quantity,
          printed,
          partialQuantity,
        }) => ({
          description,
          personalisation,
          quantity,
          printed,
          printedQuantity: printed ? quantity : partialQuantity,
        }),
      ),
    };
  });
  photos.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({
    id,
    name: product.name,
    version: product.version,
    defaultPriceCents: product.defaultPriceCents,
    printMinutes: product.printMinutes,
    requiresVinyl: product.requiresVinyl,
    orders,
    photos,
    coverId: photos[0]?.id ?? null,
    orderCount: orders.length,
    made: orders.reduce(
      (sum, o) =>
        o.stage === "Cancelled"
          ? sum
          : sum + o.items.reduce((n, i) => n + i.printedQuantity, 0),
      0,
    ),
  } satisfies ProductHistory);
});
