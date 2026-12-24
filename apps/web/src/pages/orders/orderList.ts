import {
  handover,
  workStages,
  stageLabel,
  workStage,
  type OrderSummary,
} from "@naptime/shared";

const activeStage = (stage: string) =>
  stage !== handover && stage !== "Cancelled";
export const stageChoice = (stage: string) =>
  [stage, stageLabel(stage)] as const;
export const boardStages = workStages.filter(activeStage);
export const productionChoices = [
  ...boardStages.map(stageChoice),
  [handover, "Awaiting payment"] as const,
];
export function byDueDate(a: OrderSummary, b: OrderSummary) {
  return (
    sortOrders(a, b, "dueDate", true) ||
    a.createdAt.localeCompare(b.createdAt) ||
    a.reference.localeCompare(b.reference, "en", { numeric: true })
  );
}
export const openOrder = (o: OrderSummary) => activeStage(o.stage);
export const overdue = (o: OrderSummary, today: string) =>
  Boolean(openOrder(o) && o.dueDate && o.dueDate < today);
export const outstanding = (o: Pick<OrderSummary, "stage" | "balanceCents">) =>
  !["Enquiry", "Cancelled"].includes(o.stage) && o.balanceCents > 0;
export function dueSoon(o: OrderSummary, today: string) {
  if (!o.dueDate || !openOrder(o)) return false;
  const distance = Date.parse(o.dueDate) - Date.parse(today);
  return distance >= 0 && distance < 7 * 86400000;
}
export const sortLabels = {
  reference: "Order",
  customer: "Customer",
  dueDate: "Due date",
  stage: "Stage",
  fulfilmentDate: "Completed",
  fulfilment: "Method",
  totalCents: "Total",
  balanceCents: "Balance",
};
export type SortKey = keyof typeof sortLabels;
export function sortOrders(
  a: OrderSummary,
  b: OrderSummary,
  key: SortKey,
  ascending: boolean,
) {
  const field = (o: OrderSummary) => {
    if (key === "customer") return o.customer.name;
    if (key === "stage") {
      const rank = workStages.findIndex((stage) => stage === workStage(o));
      // Group cut-first jobs just after other approvals, before cutting and handover.
      return rank * 2 + Number(o.stage === "Approved" && o.vinylCut);
    }
    return o[key];
  };
  const left = field(a);
  const right = field(b);
  if (left === null || right === null)
    return Number(left === null) - Number(right === null);
  const delta =
    typeof left === "number" && typeof right === "number"
      ? left - right
      : String(left).localeCompare(String(right), "en-AU", {
          numeric: true,
          sensitivity: "base",
        });
  return ascending ? delta : -delta;
}

export const handoverMethods = [
  ["pickup", "Picked up"],
  ["postage", "Shipped"],
] as const;
