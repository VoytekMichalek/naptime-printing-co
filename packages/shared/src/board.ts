import { awaitingVinyl, handover, readyForHandover, vinyl } from "./schemas.js";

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

export function statusLabel(order: Job) {
  const stage = workStage(order);
  if (stage === readyForHandover && order.fulfilment)
    return order.fulfilment === "pickup" ? "Ready for pickup" : "Ready to ship";
  return stage;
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
    return "This order doesn't need vinyl. Move it to Ready for pickup or shipping once printed.";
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
      return "Finish printing and vinyl cutting first. If only printing is done, move to Awaiting vinyl cutting.";
    if (stage === awaitingVinyl && order.vinylCut)
      return "Vinyl is already cut. Move to Ready for pickup or shipping once printed.";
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
