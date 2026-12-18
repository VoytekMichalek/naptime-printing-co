import { beforeAll, afterAll, it, expect } from "vitest";
import request from "supertest";
import { clear, staff, client, prisma, app } from "./helpers";
import {
  handover,
  vinyl,
  type LibraryProduct,
} from "../packages/shared/src/index.js";

beforeAll(clear);
afterAll(() => prisma.$disconnect());

async function fixture(name: string) {
  const c = client((await staff("member")).cookie);
  const customerId = (await c.post("/admin/customers", { name })).body.id;
  return { c, details: { customerId, source: "Other", fulfilment: "pickup" } };
}

it("remembers named sources on successful saves, including edits, without duplicating spelling variants", async () => {
  const { c, details } = await fixture("Source test");
  const sources = "/admin/orders/sources";
  await request(app)
    .get("/api" + sources)
    .expect(401);
  const data = {
    ...details,
    items: [{ description: "Card", unitPriceCents: 10, quantity: 1 }],
  };
  for (const source of [" ", "a".repeat(61)]) {
    await c.post("/admin/orders", { ...data, source }).expect(400);
  }
  const create = (source: string) =>
    c.post("/admin/orders", { ...data, source }).expect(201);
  const [first, second] = await Promise.all([
    create(" School  fair "),
    create("School fair"),
  ]);
  expect(first.body.source).toBe("School fair");
  expect(second.body.source).toBe("School fair");
  expect((await create("SCHOOL FAIR")).body.source).toBe("School fair");
  expect((await create("instagram")).body.source).toBe("Instagram");
  const path = "/admin/orders/" + first.body.id;
  const saved = await c
    .put(path, { ...first.body, source: "Referral" })
    .expect(200);
  expect(saved.body.source).toBe("Referral");
  await c.put(path, { ...first.body, source: "Unsaved" }).expect(409);
  await c.put(path, { ...saved.body, source: "Other" }).expect(200);
  expect((await c.get(sources)).body).toEqual(["Referral", "School fair"]);
});

it("copies editable library defaults only onto new lines and keeps zero and false overrides", async () => {
  const { c, details } = await fixture("Pricing test");
  const library = "/admin/library";
  const defaults = {
    name: "School board",
    defaultPriceCents: 2445,
    requiresVinyl: true,
  };
  await c.post(library, { ...defaults, defaultPriceCents: -1 }).expect(400);
  await c.post(library, { ...defaults, defaultPriceCents: 0.5 }).expect(400);
  const product = (await c.post(library, defaults).expect(201)).body;
  const path = library + "/" + product.id;
  expect(product).toMatchObject(defaults);
  expect((await c.get(library)).body).toContainEqual(
    expect.objectContaining(defaults),
  );
  const line = {
    description: "Class of 2026",
    quantity: 2,
    productId: product.id,
  };
  const order = (
    await c
      .post("/admin/orders", {
        ...details,
        items: [line, { ...line, unitPriceCents: 0, requiresVinyl: false }],
      })
      .expect(201)
  ).body;
  expect(order).toMatchObject({
    totalCents: 4890,
    items: [
      { requiresVinyl: true, unitPriceCents: 2445 },
      { requiresVinyl: false, unitPriceCents: 0 },
    ],
  });
  await c.put(path, { version: 1, name: "Renamed board" }).expect(200);
  expect((await c.get(path)).body).toMatchObject({
    ...defaults,
    name: "Renamed board",
  });
  const changed = { ...defaults, defaultPriceCents: 500, requiresVinyl: false };
  await c.put(path, { ...changed, version: 1 }).expect(409);
  await c.put(path, { ...changed, version: 2 }).expect(200);
  const edited = (
    await c
      .put("/admin/orders/" + order.id, {
        ...order,
        items: [{ ...line, id: order.items[0].id }, order.items[1], line],
      })
      .expect(200)
  ).body;
  expect(edited).toMatchObject({
    totalCents: 5890,
    items: [
      { requiresVinyl: true, unitPriceCents: 2445 },
      { requiresVinyl: false, unitPriceCents: 0 },
      { requiresVinyl: false, unitPriceCents: 500 },
    ],
  });
  await c
    .put(path, { ...changed, defaultPriceCents: null, version: 3 })
    .expect(200);
  expect((await c.get(path)).body.defaultPriceCents).toBeNull();
});

it("locks printing by item, gates handover, counts only printed quantities and preserves cutting on undo", async () => {
  const { c, details } = await fixture("Batch printing");
  const productId = (await c.post("/admin/library", { name: "Mixed batch" }))
    .body.id;
  const line = {
    description: "Name sign",
    quantity: 2,
    unitPriceCents: 1900,
    productId,
    printed: true,
  };
  const data = {
    ...details,
    items: [line, { ...line, quantity: 1, requiresVinyl: true }],
  };
  const order = (await c.post("/admin/orders", data).expect(201)).body;
  const foreign = (await c.post("/admin/orders", data)).body.items[0].id;
  const [one, two] = order.items;
  const path = "/admin/orders/" + order.id;
  const stage = (version: number, stage: string, extra = {}) =>
    c.post(path + "/stage", { version, stage, ...extra });
  const print = (version: number, id: string, printed = true) =>
    c.put(path + "/items/" + id + "/print", { version, printed });
  const made = async (quantity: number) => {
    const list: LibraryProduct[] = (await c.get("/admin/library")).body;
    expect(list.find((p) => p.id === productId)?.made).toBe(quantity);
    expect((await c.get("/admin/library/" + productId)).body.made).toBe(
      quantity,
    );
  };
  expect(one.printed).toBe(false);
  await print(1, one.id).expect(409);
  await stage(1, "Approved", { noDraftRequired: true }).expect(200);
  await print(2, foreign).expect(400);
  const concurrent = await Promise.all([print(2, one.id), print(2, one.id)]);
  expect(concurrent.map((r) => r.status).sort()).toEqual([200, 409]);
  await print(3, one.id).expect(409);
  await made(2);
  const cut = (await stage(3, vinyl).expect(200)).body;
  expect(cut).toMatchObject({
    stage: "Approved",
    vinylCut: true,
    items: [{ printed: true }, { printed: false }],
  });
  const date = { fulfilmentDate: "2026-12-18" };
  await stage(4, handover, date).expect(409);
  await stage(4, "Printed").expect(409);
  const edited = await c
    .put(path, {
      ...cut,
      items: [
        { ...one, unitPriceCents: 1999 },
        { ...two, printed: true },
      ],
    })
    .expect(200);
  expect(edited.body.items).toMatchObject([
    { printed: true },
    { printed: false },
  ]);
  expect((await print(5, two.id)).body.stage).toBe(vinyl);
  await made(3);
  const undone = (await print(6, one.id, false).expect(200)).body;
  expect(undone).toMatchObject({
    stage: "Approved",
    vinylCut: true,
    items: [{ printed: false }, { printed: true }],
  });
  expect(undone.activities[0].detail).toContain("item 1");
  await made(1);
  await stage(7, handover, date).expect(409);
  await print(7, one.id).expect(200);
  const complete = (await stage(8, handover, date).expect(200)).body;
  await print(9, two.id, false).expect(409);
  const changed = await c
    .put(path, {
      ...complete,
      items: [{ ...one, quantity: 3 }, two],
    })
    .expect(200);
  expect(changed.body).toMatchObject({
    stage: "Design",
    approvedAt: null,
    vinylCut: false,
    fulfilmentDate: null,
    items: [{ printed: false }, { printed: false }],
  });
  await made(0);
});
