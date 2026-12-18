import {
  productionStages,
  approvedIds,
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
  additionalApprovedAssetIds: [],
  vinylCut: false,
  approvalNote: "",
};
export function approvedStage(
  order: StoredOrder,
  assetId: string,
  additionalAssetIds: string[] = [],
) {
  const stage = stageOf(order);
  if (stage === "Cancelled")
    throw new HttpError(409, "Reopen this order before recording approval.");
  const ids = new Set([assetId, ...additionalAssetIds]);
  if (ids.size !== additionalAssetIds.length + 1 || ids.size > 100)
    throw new HttpError(400, "Choose up to 100 different draft photos.");
  const existing = approvedIds(order);
  const same =
    existing.length === ids.size && existing.every((id) => ids.has(id));
  return {
    approvedAssetId: assetId,
    additionalApprovedAssetIds: additionalAssetIds,
    ...(same
      ? { stage }
      : { stage: "Approved", fulfilmentDate: null, vinylCut: false }),
  };
}

export function productionLabel(stage: string, cut: boolean) {
  if (stage === "Approved" && cut) return "Vinyl cut, printing pending";
  if (stage === vinyl) return "Printed and vinyl cut";
  return stage;
}
export function stageChange(
  order: StoredOrder,
  input: z.output<typeof stageSchema>,
) {
  const current = stageOf(order),
    next = input.stage;
  const changes = { stage: next, fulfilmentDate: null };
  if (input.undoVinyl) {
    if (next === "Approved" && current === "Approved" && order.vinylCut)
      return { ...changes, vinylCut: false };
    throw new HttpError(409, "Check the current vinyl status.");
  }
  if (next === "Cancelled") return { stage: next };
  if (next === "Design" || next === "Enquiry")
    return { ...changes, ...clearApproval };
  if (next === "Approved") {
    if (current === "Printed" || current === vinyl) return changes;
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
  // Keep the existing reporting stages. Cut-first orders are still awaiting
  // printing, and reach the combined milestone only when both jobs are done.
  if (next === "Printed") {
    if (current === "Approved")
      return { ...changes, stage: order.vinylCut ? vinyl : "Printed" };
    if (current === vinyl || (current === handover && previous === "Printed"))
      return { ...changes, vinylCut: false };
  }
  if (next === vinyl && previous === vinyl) {
    if (current === "Approved" && !order.vinylCut)
      return { ...changes, stage: current, vinylCut: true };
    if (current === "Printed" || current === handover)
      return { ...changes, vinylCut: true };
  }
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
