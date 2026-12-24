import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeAll, afterAll, it, expect } from "vitest";
import {
  cashSummary,
  buildReport,
  reportPeriod,
  intervals,
  offsetDate,
  previousPeriod,
  previousYear,
} from "../packages/shared/src/index.js";
import { app, client, clear, prisma, staff } from "./helpers";

beforeAll(clear);
afterAll(async () => {
  await prisma.$disconnect();
});

it("keeps calendar boundaries inclusive, gaps explicit and comparisons non-overlapping", () => {
  const feb = { from: "2024-02-01", to: "2024-02-29" };
  expect(reportPeriod("Last month", "2024-03-31", feb)).toEqual(feb);
  expect(reportPeriod("Last 7 days", "2024-03-03", feb)).toEqual({
    from: "2024-02-26",
    to: "2024-03-03",
  });
  expect(previousPeriod(feb)).toEqual({ from: "2024-01-03", to: "2024-01-31" });
  expect(previousYear(feb)).toEqual({ from: "2023-02-01", to: "2023-02-28" });
  expect(reportPeriod("Financial year to date", "2024-06-30", feb).from).toBe(
    "2023-07-01",
  );
  expect(reportPeriod("Financial year to date", "2024-07-01", feb).from).toBe(
    "2024-07-01",
  );
  expect(reportPeriod("Last 6 months", "2026-01-31", feb).from).toBe(
    "2025-08-01",
  );
  for (const n of [0, 1, 13, 14, 29, 89, 97, 98, 178, 365, 680, 2000]) {
    const to = offsetDate(feb.from, n);
    const { periods } = intervals({ from: feb.from, to });
    expect(periods[0]!.from).toBe(feb.from);
    expect(periods.at(-1)!.to).toBe(to);
    for (const [i, p] of periods.entries()) {
      expect(p.to >= p.from).toBe(true);
      if (i > 0) expect(offsetDate(periods[i - 1]!.to, 1)).toBe(p.from);
    }
  }
  const empty = buildReport({ orders: [], supplies: [] }, feb);
  expect(empty.series.map((s) => s.running)).toEqual([0, 0, 0, 0, 0]);
  expect(empty.current).toMatchObject({
    avgOrder: null,
    rate: null,
    turnaround: null,
  });
});

it("reconciles the report with the ledger and uses actual Brisbane entry and handover dates", async () => {
  expect((await request(app).get("/api/admin/reports")).status).toBe(401);
  const { cookie, user } = await staff("member");
  const c = client(cookie);
  const customer = await prisma.customer.create({
    data: {
      name: "Test buyer",
      notes: "private",
      email: "do-not-send@example.test",
    },
  });
  const order = async (
    stage: string,
    createdAt: string,
    fulfilmentDate: string | null,
    dueDate: string | null,
  ) =>
    prisma.order.create({
      data: {
        customerId: customer.id,
        stage,
        createdAt: new Date(createdAt),
        source: "Instagram",
        fulfilment: "pickup",
        dueDate,
        fulfilmentDate,
        notes: "private",
        address: "private",
        postageCents: 150,
        items: {
          create: {
            position: 0,
            description: "Santa board",
            quantity: 2,
            unitPriceCents: 2000,
            personalisation: "private",
            requiresVinyl: true,
          },
        },
      },
    });
  const completed = "Shipped / Picked Up";
  const first = await order(
    completed,
    "2026-06-30T14:00:00Z",
    "2026-07-03",
    "2026-07-03",
  );
  await order(completed, "2026-06-30T13:59:59Z", "2026-07-02", "2026-07-01");
  await order(completed, "2026-07-04T02:00:00Z", "2026-07-04", null);
  await order("Design", "2026-12-31T02:00:00Z", null, null);
  const cancelled = await order(
    "Cancelled",
    "2026-08-01T00:00:00Z",
    "2026-08-02",
    null,
  );
  await order("Enquiry", "2026-10-01T00:00:00Z", null, null);
  const payment = async (
    orderId: string,
    kind: string,
    amountCents: number,
    date: string,
    reversesId?: string,
  ) =>
    prisma.payment.create({
      data: {
        actorId: user.id,
        submissionId: randomUUID(),
        orderId,
        kind,
        amountCents,
        date,
        reversesId,
        note: "private",
      },
    });
  await payment(first.id, "payment", 4150, "2026-07-01");
  const extra = await payment(first.id, "payment", 700, "2026-07-02");
  await payment(first.id, "reversal", -700, "2026-07-03", extra.id);
  await payment(cancelled.id, "payment", 500, "2026-08-31");
  await payment(cancelled.id, "refund", -500, "2026-12-31");
  const refund = await payment(first.id, "refund", -100, "2027-01-01");
  for (const status of ["Ordered", "Paid", "Cancelled"]) {
    await prisma.supplyOrder.create({
      data: {
        supplier: "Paper",
        description: "private",
        status,
        totalCents: 2100,
        orderedOn: "2026-07-15",
        paidOn: status === "Paid" ? "2026-10-01" : null,
        submissionId: randomUUID(),
      },
    });
  }
  const snapshot = await c.get("/admin/reports");
  expect(snapshot.status).toBe(200);
  expect(snapshot.headers["cache-control"]).toContain("no-store");
  expect(snapshot.text).not.toMatch(/private|do-not-send|storageKey|actorId/);
  expect(snapshot.body.supplies).toHaveLength(2);
  expect(snapshot.body.supplies).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ status: "Paid", paidOn: "2026-07-15" }),
      expect.objectContaining({ status: "Paid", paidOn: "2026-10-01" }),
    ]),
  );
  expect(
    await prisma.supplyOrder.count({
      where: { status: "Ordered", paidOn: null },
    }),
  ).toBe(1);
  const period = { from: "2026-07-01", to: "2026-12-31" };
  const { current, prior, series } = buildReport(snapshot.body, period);
  expect(current.placed).toHaveLength(3);
  expect(current.handedOver).toHaveLength(3);
  expect(current.completed).toHaveLength(0);
  expect(prior.placed).toHaveLength(1);
  expect(current).toMatchObject({
    onTime: 1,
    due: 2,
    rate: 50,
    turnaround: 1.3,
    booked: 12450,
    units: 6,
    avgOrder: 4150,
  });
  expect(current).toMatchObject({
    payments: 4650,
    refunds: -500,
    received: 4150,
    spent: 4200,
    net: -50,
  });
  expect(series.map((s) => s.running)).toEqual([
    2050, 2550, 2550, 450, 450, -50,
  ]);
  expect(series.map((s) => s.net)).toEqual([2050, 500, 0, -2100, 0, -500]);
  const ledger = (await c.get("/admin/finances")).body;
  for (const s of [current, ...series]) {
    const cash = cashSummary(ledger, s);
    expect(s).toMatchObject({
      received: cash.received,
      spent: cash.spent,
      net: cash.profit,
    });
  }
  // Current settlement controls completion. It cannot move the physical handover date.
  await payment(first.id, "reversal", 100, "2027-01-02", refund.id);
  const after = (await c.get("/admin/reports")).body;
  const refunds = buildReport(after, { from: "2027-01-01", to: "2027-01-02" });
  expect(refunds.series.map((s) => s.refunds)).toEqual([-100, 100]);
  expect(refunds.current).toMatchObject({
    payments: 0,
    refunds: 0,
    received: 0,
  });
  expect(
    buildReport(after, { from: "2026-07-03", to: "2026-07-03" }).current,
  ).toMatchObject({ payments: -700, refunds: 0, received: -700 });
  const settled = buildReport(after, period);
  expect(settled.current.completed.map((o) => o.id)).toEqual([first.id]);
  expect(settled.series[0]!.completed).toHaveLength(1);
  expect(settled.current).toMatchObject({
    rate: 50,
    turnaround: 1.3,
    net: -50,
  });
});
