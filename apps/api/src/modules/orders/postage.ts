import { randomUUID } from "node:crypto";
import { money, type postageExpenseSchema } from "@naptime/shared";
import type { z } from "zod";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { activity, lockOrder, orderReference } from "./order.service.js";

export async function savePostageExpense(
  id: string,
  { version, expense }: z.output<typeof postageExpenseSchema>,
  actorId: string,
) {
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, id, version);
    const previous =
      order.postageExpense?.status === "Paid" ? order.postageExpense : null;
    if (!previous && order.fulfilment !== "postage")
      throw new HttpError(
        400,
        "Choose Postage on the order before adding an expense.",
      );

    // One linked purchase feeds the existing cash ledger and reports. Corrections
    // reuse the same row, even after removing a mistakenly entered expense.
    const where = { postageOrderId: id };
    let detail: string;
    if (expense) {
      const data = {
        status: "Paid",
        totalCents: expense.amountCents,
        orderedOn: expense.paidOn,
        paidOn: expense.paidOn,
      };
      await tx.supplyOrder.upsert({
        where,
        create: {
          ...where,
          ...data,
          submissionId: randomUUID(),
          supplier: "Postage",
          reference: orderReference(order.number),
          description: "Outbound postage",
        },
        update: { ...data, version: { increment: 1 } },
      });
      detail =
        (previous ? "Updated to " : "Recorded ") +
        money(expense.amountCents) +
        " paid on " +
        expense.paidOn;
    } else {
      if (!previous)
        throw new HttpError(400, "There is no postage expense to remove.");
      await tx.supplyOrder.update({
        where,
        data: { status: "Cancelled", paidOn: null, version: { increment: 1 } },
      });
      detail = "Removed " + money(previous.totalCents);
    }
    await tx.order.update({
      where: { id },
      data: { version: { increment: 1 } },
    });
    await activity(tx, id, actorId, "Postage expense", detail);
  });
}
