import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeAll, afterAll, it, expect } from "vitest";
import { cashSummary } from "../packages/shared/src/finances.js";
import { app, clear, client, prisma, staff } from "./helpers";
beforeAll(clear);
afterAll(async () => {
  await prisma.$disconnect();
});

it("reconciles signed payments, refunds, reversals and upfront purchases", async () => {
  const { cookie } = await staff("member");
  const c = client(cookie);
  const path = "/admin/finances";
  const supplies = path + "/supplies";
  expect((await request(app).get("/api" + path)).status).toBe(401);
  const customerId = (
    await c.post("/admin/customers", { name: "Studio customer" })
  ).body.id;
  const order = (
    await c.post("/admin/orders", {
      customerId,
      source: "Instagram",
      fulfilment: "postage",
      items: [
        { description: "Test board", quantity: 1, unitPriceCents: 12500 },
      ],
    })
  ).body;
  const pay = async (
    version: number,
    kind: string,
    amountCents: number,
    reversesId?: string,
  ) => {
    const r = await c.post("/admin/orders/" + order.id + "/payments", {
      submissionId: randomUUID(),
      kind,
      amountCents,
      version,
      date: "2026-11-15",
      reversesId,
    });
    expect(r.status).toBe(200);
    return r.body.payments.at(-1).id;
  };
  await pay(1, "payment", 10500);
  await pay(2, "refund", 1550);
  const correction = await pay(3, "payment", 750);
  await pay(4, "reversal", 750, correction);
  const input = {
    supplier: "Test Supplier",
    description: "PLA rolls",
    reference: "A-42",
    totalCents: 3015,
    orderedOn: "2026-11-28",
    status: "Ordered",
    paidOn: null,
    submissionId: randomUUID(),
  };
  expect((await c.post(supplies, { ...input, totalCents: -1 })).status).toBe(
    400,
  );
  expect((await c.post(supplies, { ...input, status: "Paid" })).status).toBe(
    400,
  );
  const [first, retry] = await Promise.all([
    c.post(supplies, input),
    c.post(supplies, input),
  ]);
  expect(first.status).toBe(201);
  expect(retry.body.id).toBe(first.body.id);
  expect(first.body).toMatchObject({ status: "Paid", paidOn: input.orderedOn });
  expect((await c.post(supplies, { ...input, totalCents: 4200 })).status).toBe(
    409,
  );
  const totals = async (from = "", to = "") =>
    cashSummary((await c.get(path)).body, { from, to });
  expect(await totals()).toMatchObject({
    received: 8950,
    spent: 3015,
    profit: 5935,
  });
  expect((await totals("2026-11-28", "2026-11-28")).spent).toBe(3015);
  expect((await totals("2026-11-29", "2026-11-29")).spent).toBe(0);
  const paid = { ...input, version: 1, status: "Paid", paidOn: "2026-12-01" };
  const url = supplies + "/" + first.body.id;
  expect((await c.put(url, { ...paid, paidOn: "2026-11-27" })).status).toBe(
    400,
  );
  expect((await c.put(url, paid)).status).toBe(200);
  expect((await c.put(url, paid)).status).toBe(409);
  expect(await totals("2026-11-01", "2026-11-30")).toMatchObject({
    received: 8950,
    spent: 0,
    profit: 8950,
  });
  expect(await totals("2026-12-01", "2026-12-31")).toMatchObject({
    received: 0,
    spent: 3015,
    profit: -3015,
  });
  expect(await totals()).toMatchObject({
    received: 8950,
    spent: 3015,
    profit: 5935,
  });
  expect(
    (await c.put(url, { ...input, version: 2, status: "Cancelled" })).status,
  ).toBe(200);
  expect(await totals()).toMatchObject({
    received: 8950,
    spent: 0,
    profit: 8950,
  });
});
