import { beforeEach, afterAll, it, expect } from "vitest";
import { clear, staff, client, prisma } from "./helpers";
import { handover, vinyl } from "../packages/shared/src/index.js";

beforeEach(clear);
afterAll(() => prisma.$disconnect());

const empty = { remainingUnits: 0, unknownUnits: 0, minutes: 0 };
async function fixture(quantity: number, custom = false) {
  const c = client((await staff("member")).cookie);
  const customerId = (await c.post("/admin/customers", { name: "Test Maker" }))
    .body.id;
  const product = { name: "Name board", printMinutes: 60 };
  const productId = (await c.post("/admin/library", product).expect(201)).body
    .id;
  const line = {
    description: "Board",
    productId,
    quantity,
    unitPriceCents: 1200,
    requiresVinyl: true,
    printedQuantity: 1,
    partialPercent: 60,
  };
  const items = custom
    ? [line, { description: "Tag", quantity: 2, unitPriceCents: 20 }]
    : [line];
  const data = { customerId, source: "Other", fulfilment: "pickup", items };
  const order = (await c.post("/admin/orders", data).expect(201)).body;
  const path = "/admin/orders/" + order.id;
  const library = "/admin/library/" + productId;
  const stage = (version: number, stage: string, extra = {}) =>
    c.post(path + "/stage", { version, stage, ...extra });
  const print = (
    version: number,
    printedQuantity: number,
    partialPercent?: number,
  ) =>
    c.put(path + "/items/" + order.items[0].id + "/print", {
      version,
      printedQuantity,
      partialPercent,
    });
  return { c, order, data, path, library, product, stage, print };
}

it("uses current per-unit times and distinguishes unset, custom and zero-time work", async () => {
  const { c, order, data, path, library, product, stage } = await fixture(
    3,
    true,
  );
  expect(order.printWork).toEqual({
    remainingUnits: 5,
    unknownUnits: 2,
    minutes: 180,
  });
  expect(order.items[0]).toMatchObject({
    printed: false,
    printedQuantity: 0,
    partialPercent: 0,
  });
  const enquiry = await c
    .post("/admin/orders", { ...data, initialStage: "Enquiry" })
    .expect(201);
  expect(enquiry.body.printWork).toEqual(empty);
  const set = (version: number, printMinutes: number | null) =>
    c.put(library, { ...product, version, printMinutes });
  await set(1, -1).expect(400);
  await set(1, 0.5).expect(400);
  await set(1, 75).expect(200);
  const work = { remainingUnits: 5, unknownUnits: 2, minutes: 225 };
  expect((await c.get(path)).body.printWork).toEqual(work);
  const expected = expect.objectContaining({ id: order.id, printWork: work });
  expect((await c.get("/admin/orders")).body).toContainEqual(expected);
  expect((await c.get("/admin/reports")).body.orders).toContainEqual(expected);
  await set(2, 0).expect(200);
  expect((await c.get(path)).body.printWork).toEqual({ ...work, minutes: 0 });
  await set(3, null).expect(200);
  expect((await c.get(path)).body.printWork).toEqual({
    ...work,
    minutes: 0,
    unknownUnits: 5,
  });
  expect((await stage(1, "Cancelled")).body.printWork).toEqual(empty);
});

it("counts completed pieces and discounts progress on the next piece without skipping stages", async () => {
  const { c, library, stage, print } = await fixture(5);
  await print(1, 1).expect(409);
  await stage(1, "Approved", { noDraftRequired: true }).expect(200);
  await stage(2, vinyl).expect(200);
  for (const [qty, pct] of [
    [-1, 0],
    [1.1, 0],
    [6, 0],
    [5, 1],
    [5, 100],
    [0, 101],
    [0, -1],
    [1, 0.5],
  ] as const) {
    await print(3, qty, pct).expect(400);
  }
  const partial = (await print(3, 2, 50).expect(200)).body;
  expect(partial).toMatchObject({
    stage: "Approved",
    vinylCut: true,
    printWork: { remainingUnits: 3, unknownUnits: 0, minutes: 150 },
    items: [{ printed: false, printedQuantity: 2, partialPercent: 50 }],
  });
  expect(partial.activities[0].detail).toContain("2 of 5 + 50%");
  expect((await c.get(library)).body.made).toBe(2);
  expect((await c.get("/admin/orders")).body[0]).toMatchObject({
    printedCount: 2,
    partialPrints: 1,
    printWork: partial.printWork,
  });
  await print(3, 3).expect(409);
  await print(4, 2, 50).expect(409);
  await stage(4, handover, { fulfilmentDate: "2026-12-18" }).expect(409);
  expect((await print(4, 2, 100)).body.items[0]).toMatchObject({
    printedQuantity: 3,
    partialPercent: 0,
  });
  expect((await print(5, 5)).body).toMatchObject({
    stage: vinyl,
    printWork: empty,
  });
  expect((await c.get(library)).body.made).toBe(5);
  const corrected = (await print(6, 4, 10)).body;
  expect(corrected).toMatchObject({
    stage: "Approved",
    vinylCut: true,
    printWork: { minutes: 54 },
  });
  expect((await c.get(library)).body.made).toBe(4);
  expect((await stage(7, "Cancelled")).body.printWork).toEqual(empty);
  expect((await c.get(library)).body.made).toBe(0);
});

it("clears progress on a smaller redesign and supports partial printing of a single piece", async () => {
  const { c, path, stage, print, library } = await fixture(4);
  await stage(1, "Approved", { noDraftRequired: true }).expect(200);
  const partial = (await print(2, 3, 25)).body;
  const smaller = await c
    .put(path, { ...partial, items: [{ ...partial.items[0], quantity: 1 }] })
    .expect(200);
  expect(smaller.body).toMatchObject({
    stage: "Design",
    items: [{ printedQuantity: 0, partialPercent: 0 }],
    printWork: { minutes: 60 },
  });
  await stage(4, "Approved", { noDraftRequired: true }).expect(200);
  expect((await print(5, 0, 33)).body.printWork).toEqual({
    minutes: 40.2,
    remainingUnits: 1,
    unknownUnits: 0,
  });
  expect((await c.get(library)).body.made).toBe(0);
  expect((await print(6, 0, 100)).body).toMatchObject({
    stage: "Printed",
    printWork: empty,
    items: [{ printed: true, printedQuantity: 1, partialPercent: 0 }],
  });
  expect((await c.get(library)).body.made).toBe(1);
});
