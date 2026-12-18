import {
  productionStages,
  type stageSchema,
  handover,
  vinyl,
  orderMilestones,
} from "@naptime/shared";
import type { z } from "zod";
import { HttpError } from "../../lib/errors.js";
import type { StoredOrder } from "./order.service.js";

// Map previous records on read so their original audit entries remain intact.
export function stageOf({
  stage,
  approvedAssetId,
}: {
  stage: string;
  approvedAssetId: string | null;
}) {
  if (stage === "Completed") return handover;
  if (stage === "Ready for pickup/post") return "Printed";
  if (stage === "Quoted") return "Enquiry";
  if (stage === "Ready to print" || stage === "Printing") return "Approved";
  return (
    productionStages.find((s) => stage === s) ??
    (approvedAssetId ? "Approved" : "Design")
  );
}
export const clearApproval = {
  approvedAt: null,
  approvedAssetId: null,
  approvalNote: "",
};
export function approvedStage(order: StoredOrder, assetId: string) {
  const stage = stageOf(order);
  if (stage === "Cancelled")
    throw new HttpError(409, "Reopen this order before recording approval.");
  if (
    assetId === order.approvedAssetId &&
    (stage === "Printed" || stage === vinyl || stage === handover)
  )
    return { stage };
  return { stage: "Approved", fulfilmentDate: null };
}
export function stageChange(
  order: StoredOrder,
  input: z.output<typeof stageSchema>,
) {
  const current = stageOf(order),
    next = input.stage;
  const changes = { stage: next, fulfilmentDate: null };
  if (next === "Cancelled") return { stage: next };
  if (next === "Design" || next === "Enquiry")
    return { ...changes, ...clearApproval };
  if (next === "Approved") {
    if (current === "Printed") return changes;
    if (
      current !== "Design" ||
      !input.noDraftRequired ||
      order.assets.some((a) => a.category === "draft")
    )
      throw new HttpError(
        409,
        "Approve the current draft or confirm that no draft is needed.",
      );
    return {
      ...changes,
      ...clearApproval,
      approvedAt: new Date().toLocaleDateString("en-CA", {
        timeZone: "Australia/Brisbane",
      }),
      approvalNote: "No design draft required",
    };
  }
  const steps = orderMilestones(order.items);
  const previous = steps.at(-2);
  if (
    next === "Printed" &&
    (current === "Approved" ||
      current === vinyl ||
      (current === handover && previous === "Printed"))
  )
    return changes;
  if (
    next === vinyl &&
    previous === vinyl &&
    (current === "Printed" || current === handover)
  )
    return changes;
  if (next === handover && current === previous) {
    if (!input.fulfilmentDate)
      throw new HttpError(400, "Choose the shipping or pickup date.");
    return { stage: next, fulfilmentDate: input.fulfilmentDate };
  }
  throw new HttpError(
    409,
    "Complete the preceding step before moving this order forward.",
  );
}
