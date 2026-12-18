import { vinyl, orderMilestones, type Order } from "@naptime/shared";

export type StepState = "done" | "current" | "future";

// Stages record completed milestones. Design stays active until a draft is
// available for approval. The last handover leaves no outstanding step.
export function progressState(order: Order) {
  const milestones = orderMilestones(order.items);
  const index = milestones.findIndex((s) => s === order.stage);
  const completed =
    index === 0
      ? Number(order.assets.some((a) => a.category === "draft"))
      : index + 1;
  function state(i: number): StepState {
    if (milestones[i] === vinyl && order.vinylCut && index >= 1) return "done";
    if (i < completed) return "done";
    if (i === completed && order.stage !== "Cancelled") return "current";
    return "future";
  }
  return { milestones, index, state };
}
