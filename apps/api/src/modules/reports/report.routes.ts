import { Router } from "express";
import { totals, upfrontPurchase, type ReportData } from "@naptime/shared";
import { prisma } from "../../lib/db.js";
import { orderReference } from "../orders/order.service.js";
import { stageOf } from "../orders/stages.js";
import { printWork } from "../orders/printing.js";

const brisbane = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Australia/Brisbane",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const reportRouter = Router();
reportRouter.get("/", async (_req, res) => {
  // Keep order balances, receipts and purchases on the same database snapshot.
  const [orders, supplies] = await prisma.$transaction(
    [
      prisma.order.findMany({
        orderBy: { number: "desc" },
        select: {
          id: true,
          number: true,
          source: true,
          createdAt: true,
          dueDate: true,
          fulfilment: true,
          fulfilmentDate: true,
          stage: true,
          approvedAssetId: true,
          postageCents: true,
          customer: { select: { name: true } },
          items: {
            orderBy: { position: "asc" },
            select: {
              productId: true,
              product: { select: { name: true, printMinutes: true } },
              printed: true,
              partialQuantity: true,
              partialPercent: true,
              description: true,
              quantity: true,
              unitPriceCents: true,
              requiresVinyl: true,
            },
          },
          payments: { select: { kind: true, amountCents: true, date: true } },
        },
      }),
      prisma.supplyOrder.findMany({
        where: { status: { in: ["Ordered", "Paid"] } },
        orderBy: { orderedOn: "desc" },
        select: {
          id: true,
          postageOrderId: true,
          supplier: true,
          orderedOn: true,
          paidOn: true,
          totalCents: true,
          status: true,
        },
      }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  const snapshot: ReportData = {
    orders: orders.map((o) => {
      const { totalCents, balanceCents } = totals(
        o.items,
        o.postageCents,
        o.payments,
      );
      const stage = stageOf(o);
      return {
        id: o.id,
        reference: orderReference(o.number),
        customer: o.customer.name,
        source: o.source,
        opened: brisbane.format(o.createdAt),
        dueDate: o.dueDate,
        fulfilment: o.fulfilment === "postage" ? "postage" : "pickup",
        fulfilmentDate: o.fulfilmentDate,
        stage,
        printWork: printWork(stage, o.items),
        payments: o.payments,
        totalCents,
        balanceCents,
        items: o.items.map((i) => ({
          productId: i.productId,
          name: i.product?.name ?? i.description,
          quantity: i.quantity,
          value: i.unitPriceCents * i.quantity,
          requiresVinyl: i.requiresVinyl,
        })),
      };
    }),
    supplies: supplies.map((s) => ({
      ...upfrontPurchase(s),
      status: "Paid",
    })),
  };
  res.json(snapshot);
});
