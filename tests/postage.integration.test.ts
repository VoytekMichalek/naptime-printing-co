import { afterAll, beforeEach, expect, it } from "vitest";
import { buildReport, cashSummary } from "../packages/shared/src/index.js";
import { clear, client, prisma, staff } from "./helpers";

beforeEach(clear);
afterAll(async () => {
  await prisma.$disconnect();
});

const expense = { amountCents: 875, paidOn: "2026-11-30" };

async function setup(fulfilment = "postage") {
  const { cookie, user } = await staff("member");
  const c = client(cookie);
  const customer = await prisma.customer.create({
    data: { name: "Test customer" },
  });
  const order = await c.post("/admin/orders", {
    customerId: customer.id,
    source: "Instagram",
    fulfilment,
    postageCents: fulfilment === "postage" ? 1200 : 0,
    items: [{ description: "Name sign", quantity: 1, unitPriceCents: 4000 }],
  });
  expect(order.status).toBe(201);
  const id = order.body.id;
  return { c, user, id, path: "/admin/orders/" + id + "/postage-expense" };
}

it("requires staff, valid amounts and dates, and a postage order", async () => {
  const { c, path } = await setup();
  expect((await client("").put(path, { version: 1, expense })).status).toBe(
    401,
  );
  for (const invalid of [
    null,
    { ...expense, paidOn: "2026-02-29" },
    { ...expense, amountCents: 0 },
    { ...expense, amountCents: -100 },
    { ...expense, amountCents: 8.75 },
    { ...expense, amountCents: 100_000_001 },
    { ...expense, status: "Ordered" },
  ]) {
    expect((await c.put(path, { version: 1, expense: invalid })).status).toBe(
      400,
    );
  }
  const pickup = await setup("pickup");
  expect((await c.put(pickup.path, { version: 1, expense })).status).toBe(400);
  expect(await prisma.supplyOrder.count()).toBe(0);
});

it("reconciles a single correctable cost by payment date without changing customer totals", async () => {
  const { c, path, id, user } = await setup();
  const record = () => c.put(path, { version: 1, expense });
  const attempts = await Promise.all([record(), record()]);
  expect(attempts.map((r) => r.status).sort()).toEqual([200, 409]);
  const customerTotals = {
    postageCents: 1200,
    totalCents: 5200,
    balanceCents: 5200,
    payments: [],
  };
  expect(attempts.find((r) => r.status === 200)?.body).toMatchObject({
    ...customerTotals,
    version: 2,
    postageExpense: { totalCents: 875, paidOn: expense.paidOn },
  });
  const check = async (date: string, spent: number) => {
    const period = { from: date, to: date };
    const ledger = (await c.get("/admin/finances")).body;
    expect(cashSummary(ledger, period)).toMatchObject({
      received: 0,
      spent,
      profit: 0 - spent,
      purchases: [],
    });
    const data = (await c.get("/admin/reports")).body;
    expect(buildReport(data, period).current).toMatchObject({
      received: 0,
      spent,
      net: 0 - spent,
    });
    return ledger.supplies;
  };
  const supplies = await check(expense.paidOn, 875);
  expect(supplies).toHaveLength(1);
  const saved = supplies[0];
  expect(saved).toMatchObject({
    postageOrderId: id,
    status: "Paid",
    reference: "NP-00001",
  });
  expect(
    (
      await c.put("/admin/finances/supplies/" + saved.id, {
        ...saved,
        totalCents: 999,
      })
    ).status,
  ).toBe(409);
  const corrected = { amountCents: 1025, paidOn: "2026-12-01" };
  const edit = await c.put(path, { version: 2, expense: corrected });
  expect(edit.status).toBe(200);
  expect(edit.body).toMatchObject({ ...customerTotals, version: 3 });
  await check(expense.paidOn, 0);
  expect(await check(corrected.paidOn, 1025)).toHaveLength(1);
  const remove = await c.put(path, { version: 3, expense: null });
  expect(remove.body).toMatchObject({
    ...customerTotals,
    version: 4,
    postageExpense: null,
  });
  expect(await check(corrected.paidOn, 0)).toHaveLength(0);
  const restored = await c.put(path, { version: 4, expense });
  expect(restored.body).toMatchObject({ ...customerTotals, version: 5 });
  expect(await check(expense.paidOn, 875)).toMatchObject([{ id: saved.id }]);
  expect(await prisma.supplyOrder.count()).toBe(1);
  expect(
    await prisma.activity.count({
      where: { orderId: id, actorId: user.id, action: "Postage expense" },
    }),
  ).toBe(4);
});

it("keeps actual costs for free shipping and lets staff correct them after a switch to pickup", async () => {
  const { c, path, id } = await setup();
  const url = "/admin/orders/" + id;
  const current = (await c.get(url)).body;
  const free = await c.put(url, { ...current, postageCents: 0 });
  expect(free.status).toBe(200);
  const paid = await c.put(path, { version: free.body.version, expense });
  expect(paid.body).toMatchObject({
    postageCents: 0,
    balanceCents: 4000,
    postageExpense: { totalCents: 875 },
  });
  const pickup = await c.put(url, {
    ...paid.body,
    fulfilment: "pickup",
    postageExpense: null,
  });
  expect(pickup.body).toMatchObject({
    fulfilment: "pickup",
    postageExpense: { totalCents: 875 },
  });
  const cleared = await c.put(path, {
    version: pickup.body.version,
    expense: null,
  });
  expect(cleared.body).toMatchObject({
    postageExpense: null,
    balanceCents: 4000,
  });
  expect(
    (await c.put(path, { version: cleared.body.version, expense })).status,
  ).toBe(400);
});
