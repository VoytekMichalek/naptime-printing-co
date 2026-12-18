import type { OrderSummary } from "@naptime/shared";

export const openOrder = (o: OrderSummary) =>
  !["Shipped / Picked Up", "Cancelled"].includes(o.stage);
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
  const field = (o: OrderSummary) =>
    key === "customer" ? o.customer.name : o[key];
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
