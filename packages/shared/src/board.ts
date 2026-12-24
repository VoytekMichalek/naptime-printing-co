import { awaitingVinyl, handover, readyForHandover, vinyl } from "./schemas.js";

type Balance = { stage: string; balanceCents: number };

// Handover is a production milestone. Settlement can change with any ledger or price edit.
export const isCompleted = (order: Balance) =>
  order.stage === handover && order.balanceCents <= 0;
export const awaitingPayment = (order: Balance) =>
  order.stage === handover && order.balanceCents > 0;

type Job = { stage: string; fulfilment?: string } & (
  | { needsVinyl: boolean }
  | { items: readonly { requiresVinyl: boolean }[] }
);

// The stored milestone records what happened. The queue tells the maker what to do next.
export function workStage(order: Job) {
  if (order.stage === vinyl) return readyForHandover;
  if (order.stage !== "Printed") return order.stage;
  const needsVinyl =
    "needsVinyl" in order
      ? order.needsVinyl
      : order.items.some((i) => i.requiresVinyl);
  return needsVinyl ? awaitingVinyl : readyForHandover;
}

// Keep the board API value stable for clients already open during a release.
export function stageLabel(stage: string) {
  if (stage === "Approved") return "Awaiting Printing";
  if (stage === awaitingVinyl) return "Awaiting Vinyl";
  return stage === readyForHandover ? "Ready" : stage;
}

export function statusLabel(order: Job & Balance) {
  if (awaitingPayment(order)) return "Awaiting payment";
  return stageLabel(workStage(order));
}

export function boardMoveBlock(
  order: {
    stage: string;
    vinylCut: boolean;
    needsVinyl: boolean;
    items: readonly unknown[];
  },
  stage: string,
) {
  const current = workStage(order);
  if (stage === current || stage === "Cancelled") return;
  if (stage === awaitingVinyl && !order.needsVinyl)
    return "This order doesn't need vinyl. Move it to Ready once printed.";
  if (
    stage === "Design" &&
    ["Cancelled", "Enquiry", "Approved"].includes(current)
  )
    return;
  if (current === "Design" && ["Approved", "Enquiry"].includes(stage)) return;
  if (
    current === "Approved" &&
    [awaitingVinyl, readyForHandover].includes(stage)
  ) {
    if (order.items.length > 1)
      return "Open the order and mark each item printed separately.";
    if (stage === readyForHandover && order.needsVinyl && !order.vinylCut)
      return "Finish printing and vinyl cutting first. If only printing is done, move to Awaiting Vinyl.";
    if (stage === awaitingVinyl && order.vinylCut)
      return "Vinyl is already cut. Move to Ready once printed.";
    return;
  }
  if (
    current === awaitingVinyl &&
    ["Approved", readyForHandover].includes(stage)
  )
    return;
  if (
    current === readyForHandover &&
    [awaitingVinyl, "Approved", handover].includes(stage)
  )
    return;
  if (current === handover && stage === readyForHandover) return;
  return "Complete the preceding steps on the order before moving it here.";
}
