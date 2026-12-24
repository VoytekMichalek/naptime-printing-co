import type { Period, Supply } from "./finances.js";
import type { Order, Payment } from "./types.js";
import { handover } from "./schemas.js";
import { isCompleted } from "./board.js";

export type ReportOrder = Pick<
  Order,
  | "printWork"
  | "id"
  | "reference"
  | "stage"
  | "dueDate"
  | "fulfilment"
  | "fulfilmentDate"
  | "totalCents"
  | "balanceCents"
> & {
  source: string;
  opened: string;
  customer: string;
  items: {
    productId: string | null;
    name: string;
    quantity: number;
    value: number;
    requiresVinyl: boolean;
  }[];
  payments: Pick<Payment, "kind" | "amountCents" | "date">[];
};
export type ReportSupply = Pick<
  Supply,
  | "id"
  | "supplier"
  | "totalCents"
  | "orderedOn"
  | "paidOn"
  | "status"
  | "postageOrderId"
>;
export type ReportData = { orders: ReportOrder[]; supplies: ReportSupply[] };

const day = 86_400_000;
const days = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / day;
export const handoverDays = (order: ReportOrder) =>
  order.fulfilmentDate && order.fulfilmentDate >= order.opened
    ? days(order.opened, order.fulfilmentDate)
    : null;
export const offsetDate = (date: string, n: number) =>
  new Date(Date.parse(date) + n * day).toISOString().slice(0, 10);

export const ranges = [
  "This month",
  "Last month",
  "Last 7 days",
  "Last 30 days",
  "Last 90 days",
  "Last 6 months",
  "Last 12 months",
  "Financial year to date",
  "Custom dates",
] as const;
export type Range = (typeof ranges)[number];

function monthStart(date: string, offset: number) {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + offset, 1);
  return d.toISOString().slice(0, 10);
}
export function reportPeriod(
  range: Range,
  today: string,
  custom: Period,
): Period {
  switch (range) {
    case "Custom dates":
      return custom;
    case "This month":
      return { from: monthStart(today, 0), to: today };
    case "Last month":
      return {
        from: monthStart(today, -1),
        to: offsetDate(monthStart(today, 0), -1),
      };
    case "Last 7 days":
      return { from: offsetDate(today, -6), to: today };
    case "Last 30 days":
      return { from: offsetDate(today, -29), to: today };
    case "Last 90 days":
      return { from: offsetDate(today, -89), to: today };
    case "Last 6 months":
      return { from: monthStart(today, -5), to: today };
    case "Last 12 months":
      return { from: monthStart(today, -11), to: today };
    case "Financial year to date": {
      const july = today.slice(0, 4) + "-07-01";
      return { from: today < july ? monthStart(july, -12) : july, to: today };
    }
  }
}

export const previousPeriod = ({ from, to }: Period) => ({
  from: offsetDate(from, -days(from, to) - 1),
  to: offsetDate(from, -1),
});

function yearAgo(date: string) {
  const prior = String(Number(date.slice(0, 4)) - 1) + date.slice(4);
  // Keep a leap day in February when there is no 29th in the comparison year.
  return date.endsWith("-02-29") ? prior.slice(0, 8) + "28" : prior;
}

export const previousYear = ({ from, to }: Period) => ({
  from: yearAgo(from),
  to: yearAgo(to),
});

export function intervals(period: Period) {
  const length = days(period.from, period.to) + 1;
  const unit =
    length <= 14
      ? "Day"
      : length <= 98
        ? "Week"
        : length <= 550
          ? "Month"
          : length <= 1461
            ? "Quarter"
            : "Year";
  const periods: Period[] = [];
  for (let from = period.from; from <= period.to; ) {
    const month = Number(from.slice(5, 7)) - 1;
    const next =
      unit === "Day"
        ? offsetDate(from, 1)
        : unit === "Week"
          ? offsetDate(from, 7)
          : unit === "Month"
            ? monthStart(from, 1)
            : unit === "Quarter"
              ? monthStart(from, 3 - (month % 3))
              : monthStart(from, 12 - month);
    periods.push({
      from,
      to: next > period.to ? period.to : offsetDate(next, -1),
    });
    from = next;
  }
  return { unit, periods };
}

export function confirmed(order: ReportOrder) {
  return order.stage !== "Enquiry" && order.stage !== "Cancelled";
}
export const sum = <T>(rows: T[], amount: (row: T) => number) =>
  rows.reduce((total, row) => total + amount(row), 0);

// A reversal has the opposite sign to its original entry. Keep its own ledger date.
export function receiptGroup(entry: Pick<Payment, "kind" | "amountCents">) {
  if (entry.kind === "reversal")
    return entry.amountCents > 0 ? "refund" : "payment";
  return entry.kind;
}

export function summarise(data: ReportData, period: Period) {
  const within = (date: string) => date >= period.from && date <= period.to;
  const placed: ReportOrder[] = [];
  const handedOver: ReportOrder[] = [];
  const completed: ReportOrder[] = [];
  const timed: number[] = [];
  const entries: {
    order: ReportOrder;
    entry: ReportOrder["payments"][number];
  }[] = [];
  let onTime = 0,
    due = 0,
    payments = 0,
    refunds = 0;
  for (const order of data.orders) {
    // Cash stays in the ledger even if the order has since been cancelled.
    for (const entry of order.payments) {
      if (!within(entry.date)) continue;
      entries.push({ order, entry });
      if (receiptGroup(entry) === "refund") refunds += entry.amountCents;
      else payments += entry.amountCents;
    }
    if (!confirmed(order)) continue;
    if (within(order.opened)) placed.push(order);
    const end = order.fulfilmentDate;
    if (order.stage !== handover || !end || !within(end)) continue;
    // Delivery performance tracks the physical handover even when money is still owed.
    handedOver.push(order);
    if (isCompleted(order)) completed.push(order);
    const elapsed = handoverDays(order);
    if (elapsed !== null) timed.push(elapsed);
    if (order.dueDate) {
      due++;
      if (end <= order.dueDate) onTime++;
    }
  }
  const paid = data.supplies.filter(
    (s) => s.status === "Paid" && s.paidOn && within(s.paidOn),
  );
  const spent = sum(paid, (s) => s.totalCents);
  const postage = sum(paid, (s) => (s.postageOrderId ? s.totalCents : 0));
  const received = payments + refunds;
  const booked = sum(placed, (o) => o.totalCents);
  const units = sum(placed, (o) => sum(o.items, (i) => i.quantity));
  return {
    ...period,
    entries,
    payments,
    refunds,
    received,
    spent,
    postage,
    net: received - spent,
    paid,
    placed,
    handedOver,
    completed,
    booked,
    units,
    avgOrder: placed.length ? Math.round(booked / placed.length) : null,
    onTime,
    due,
    rate: due ? Math.round((100 * onTime) / due) : null,
    turnaround: timed.length
      ? Math.round((10 * sum(timed, (v) => v)) / timed.length) / 10
      : null,
  };
}
export type Summary = ReturnType<typeof summarise>;

export function buildReport(data: ReportData, period: Period, yearly = false) {
  const { unit, periods } = intervals(period);
  let running = 0;
  const series = periods.map((range) => {
    const row = summarise(data, range);
    running += row.net;
    return { ...row, running };
  });
  return {
    current: summarise(data, period),
    prior: summarise(
      data,
      yearly ? previousYear(period) : previousPeriod(period),
    ),
    series,
    unit,
  };
}
export type Report = ReturnType<typeof buildReport>;
