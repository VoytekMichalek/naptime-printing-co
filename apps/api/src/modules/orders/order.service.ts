import { stageOf, resetDesign, unprinted } from "./stages.js";
import { printWork, printedQuantity } from "./printing.js";
import { Prisma } from "@prisma/client";
import {
  handover,
  standardSources,
  totals,
  type OrderInput,
  type startingStages,
} from "@naptime/shared";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
export const orderInclude = {
  customer: true,
  postageExpense: {
    select: { totalCents: true, paidOn: true, status: true },
  },
  items: {
    orderBy: { position: "asc" as const },
    include: {
      product: {
        select: { name: true, printMinutes: true, removedFromLibraryAt: true },
      },
    },
  },
  payments: { orderBy: { createdAt: "asc" as const } },
  assets: { orderBy: { createdAt: "desc" as const } },
  activities: { orderBy: { createdAt: "desc" as const } },
};
export type StoredOrder = Prisma.OrderGetPayload<{
  include: typeof orderInclude;
}>;
export const orderReference = (number: number) =>
  `NP-${String(number).padStart(5, "0")}`;
export function orderView(order: StoredOrder) {
  const stage = stageOf(order);
  return {
    ...order,
    stage,
    postageExpense:
      order.postageExpense?.status === "Paid"
        ? {
            totalCents: order.postageExpense.totalCents,
            paidOn: order.postageExpense.paidOn,
          }
        : null,
    printWork: printWork(stage, order.items),
    items: order.items.map(({ product, partialQuantity, ...item }) => ({
      ...item,
      printedQuantity: printedQuantity({ ...item, partialQuantity }),
      product:
        product && !product.removedFromLibraryAt
          ? { name: product.name }
          : null,
    })),
    reference: orderReference(order.number),
    ...totals(order.items, order.postageCents, order.payments),
    assets: order.assets.map(
      ({ storageKey: _key, previewKey: _preview, ...safe }) => safe,
    ),
  };
}
export async function loadOrder(id: string) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: orderInclude,
  });
  if (!order) throw new HttpError(404, "Order not found.");
  const authors = await prisma.user.findMany({
    where: { id: { in: [...new Set(order.activities.map((a) => a.actorId))] } },
    select: { id: true, name: true },
  });
  return {
    ...orderView(order),
    activities: order.activities.map((a) => ({
      ...a,
      actorName:
        authors.find((u) => u.id === a.actorId)?.name ?? "Former staff member",
    })),
  };
}
export async function lockOrder(
  tx: Prisma.TransactionClient,
  id: string,
  version?: number,
) {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id=${id} FOR UPDATE`;
  const order = await tx.order.findUnique({
    where: { id },
    include: orderInclude,
  });
  if (!order) throw new HttpError(404, "Order not found.");
  if (version !== undefined && order.version !== version)
    throw new HttpError(
      409,
      "This order changed in another window. Reload before saving.",
    );
  return order;
}
export async function activity(
  tx: Prisma.TransactionClient,
  orderId: string,
  actorId: string,
  action: string,
  detail: string,
) {
  await tx.activity.create({ data: { orderId, actorId, action, detail } });
}
async function saveSource(tx: Prisma.TransactionClient, name: string) {
  const key = name.toLowerCase();
  const standard = standardSources.find((s) => s.toLowerCase() === key);
  if (standard) return standard;
  const source = await tx.orderSource.upsert({
    where: { key },
    create: { key, name },
    update: { key },
  });
  return source.name;
}

async function resolveItems(
  tx: Prisma.TransactionClient,
  items: OrderInput["items"],
  existing: StoredOrder["items"] = [],
) {
  const ids = [
    ...new Set(
      items.flatMap((item) =>
        item.productId &&
        !existing.some(
          (i) => i.id === item.id && i.productId === item.productId,
        )
          ? [item.productId]
          : [],
      ),
    ),
  ];
  const products = ids.length
    ? await tx.$queryRaw<
        {
          id: string;
          defaultPriceCents: number | null;
          requiresVinyl: boolean;
        }[]
      >`SELECT id, "defaultPriceCents", "requiresVinyl" FROM "Product"
    WHERE id IN (${Prisma.join(ids)}) AND "removedFromLibraryAt" IS NULL ORDER BY id FOR SHARE`
    : [];
  if (products.length !== ids.length)
    throw new HttpError(
      409,
      "A selected product is no longer available. Choose another product or a custom item.",
    );
  return items.map((item) => {
    const original = existing.find((i) => i.id === item.id);
    const product = products.find((p) => p.id === item.productId);
    return {
      ...item,
      unitPriceCents:
        item.unitPriceCents ??
        original?.unitPriceCents ??
        product?.defaultPriceCents ??
        0,
      requiresVinyl:
        item.requiresVinyl ??
        original?.requiresVinyl ??
        product?.requiresVinyl ??
        false,
    };
  });
}
export async function createOrder(
  input: OrderInput & { initialStage: (typeof startingStages)[number] },
  actorId: string,
) {
  return prisma.$transaction(async (tx) => {
    const {
      items: requested,
      version: _version,
      initialStage,
      ...data
    } = input;
    const items = await resolveItems(tx, requested);
    const order = await tx.order.create({
      data: {
        ...data,
        source: await saveSource(tx, data.source),
        stage: initialStage,
        fulfilmentDate: null,
        items: {
          create: items.map(({ id: _id, ...item }, position) => ({
            ...item,
            position,
          })),
        },
      },
    });
    await activity(
      tx,
      order.id,
      actorId,
      "Created",
      initialStage === "Design"
        ? "Order created"
        : "Order created as " + initialStage,
    );
    return order.id;
  });
}
export async function updateOrder(
  id: string,
  input: OrderInput,
  actorId: string,
) {
  if (!input.version) throw new HttpError(400, "A record version is required.");
  return prisma.$transaction(async (tx) => {
    const before = await lockOrder(tx, id, input.version);
    const { items: requested, version: _version, ...data } = input;
    const items = await resolveItems(tx, requested, before.items);
    if (
      new Set(items.filter((i) => i.id).map((i) => i.id)).size !==
      items.filter((i) => i.id).length
    )
      throw new HttpError(400, "Duplicate order items.");
    for (const item of items)
      if (item.id && !before.items.some((i) => i.id === item.id))
        throw new HttpError(400, "An item does not belong to this order.");
    const removed = before.items.filter(
      (i) => !items.some((next) => next.id === i.id),
    );
    if (before.assets.some((a) => removed.some((i) => i.id === a.orderItemId)))
      throw new HttpError(
        409,
        "Keep items that have attached files; change their details instead.",
      );
    // Filing an item in the library does not alter the approved design.
    const signature = (
      rows: {
        description: string;
        personalisation: string;
        quantity: number;
        requiresVinyl: boolean;
      }[],
    ) =>
      JSON.stringify(
        rows.map(
          ({ description, personalisation, quantity, requiresVinyl }) => ({
            description,
            personalisation,
            quantity,
            requiresVinyl,
          }),
        ),
      );
    const relinked = items.some(
      (i) =>
        i.id &&
        before.items.find((b) => b.id === i.id)?.productId !== i.productId,
    );
    const designChanged =
      items.some((item, i) => item.id !== before.items[i]?.id) ||
      signature(before.items) !== signature(items);
    await tx.orderItem.deleteMany({
      where: { id: { in: removed.map((i) => i.id) } },
    });
    for (const [position, item] of items.entries()) {
      const { id: itemId, ...fields } = item;
      if (itemId)
        await tx.orderItem.update({
          where: { id: itemId },
          data: { ...fields, position, ...(designChanged ? unprinted : {}) },
        });
      else
        await tx.orderItem.create({
          data: { ...fields, position, orderId: id },
        });
    }
    await tx.order.update({
      where: { id },
      data: {
        ...data,
        source: await saveSource(tx, data.source),
        version: { increment: 1 },
        fulfilmentDate:
          stageOf(before) === handover
            ? (data.fulfilmentDate ?? before.fulfilmentDate)
            : null,
        ...(designChanged ? resetDesign(before, "items") : {}),
      },
    });
    await activity(
      tx,
      id,
      actorId,
      "Updated",
      designChanged && before.approvedAt
        ? "Order details updated; design approval cleared"
        : relinked
          ? "Product links updated"
          : "Order details updated",
    );
  });
}
