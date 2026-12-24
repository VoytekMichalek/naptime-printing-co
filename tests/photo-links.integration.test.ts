import { beforeAll, afterAll, it, expect } from "vitest";
import request from "supertest";
import { readFile } from "node:fs/promises";
import { clear, staff, client, prisma, app, origin } from "./helpers";
import {
  initialiseStorage,
  deleteStored,
} from "../apps/api/src/modules/files/storage.js";
beforeAll(async () => {
  await clear();
  await initialiseStorage();
});
afterAll(async () => {
  for (const asset of await prisma.asset.findMany()) {
    await deleteStored(asset.storageKey);
    if (asset.previewKey) await deleteStored(asset.previewKey);
  }
  await prisma.$disconnect();
});

it("reassigns whole photo histories atomically on a settled order without touching production", async () => {
  const { cookie } = await staff("member");
  const c = client(cookie);
  const customerId = (await c.post("/admin/customers", { name: "Archive" }))
    .body.id;
  const data = {
    customerId,
    source: "Other",
    fulfilment: "pickup",
    items: ["Frame", "Sign"].map((description) => ({
      description,
      quantity: 1,
      unitPriceCents: 0,
    })),
  };
  const order = (await c.post("/admin/orders", data)).body;
  const other = (await c.post("/admin/orders", data)).body;
  const path = "/admin/orders/" + order.id;
  const file = await readFile("content/instagram/christmas-bauble.jpg");
  const upload = (target: string, version: number, query: string) =>
    request(app)
      .post(
        "/api/admin/orders/" +
          target +
          "/files?version=" +
          version +
          "&category=" +
          query,
      )
      .set("Cookie", cookie)
      .set("Origin", origin)
      .attach("file", file, "past.jpg")
      .expect(201);
  const draft = (await upload(order.id, 1, "draft")).body.id;
  await c
    .post(path + "/approval", {
      version: 2,
      assetId: draft,
      approvedAt: "2026-11-01",
      note: "Yes",
    })
    .expect(200);
  for (const [i, item] of order.items.entries())
    await c
      .put(path + "/items/" + item.id + "/print", {
        version: 3 + i,
        printed: true,
      })
      .expect(200);
  await c
    .post(path + "/stage", {
      version: 5,
      stage: "Shipped / Picked Up",
      fulfilmentDate: "2026-11-05",
    })
    .expect(200);
  const first = (await upload(order.id, 6, "finished")).body.id;
  const second = (await upload(order.id, 7, "finished&previousId=" + first))
    .body.id;
  const foreign = (await upload(other.id, 1, "finished")).body.id;
  const route = path + "/photo-links";
  const link = { assetId: second, orderItemId: order.items[0].id };
  const assign = (links: unknown[], version = 8) =>
    c.put(route, { version, links });
  await request(app)
    .put("/api" + route)
    .set("Origin", origin)
    .send({ version: 8, links: [link] })
    .expect(401);
  await assign([link], 7).expect(409);
  await assign([link, { ...link, assetId: foreign }]).expect(400);
  await assign([link, { ...link, assetId: first }]).expect(400);
  await assign([
    link,
    { assetId: draft, orderItemId: other.items[1].id },
  ]).expect(400);
  const before = (await c.get(path)).body;
  expect(before.version).toBe(8);
  expect(
    before.assets.every((a: { orderItemId: string | null }) => !a.orderItemId),
  ).toBe(true);
  await assign([
    link,
    { assetId: draft, orderItemId: order.items[1].id },
  ]).expect(200);
  const saved = (await c.get(path)).body;
  expect(saved).toMatchObject({
    version: 9,
    stage: "Shipped / Picked Up",
    fulfilmentDate: "2026-11-05",
    approvedAssetId: draft,
    approvedAt: "2026-11-01",
    items: before.items,
    balanceCents: 0,
  });
  expect(saved.activities[0]).toMatchObject({
    action: "Photo links",
    detail: expect.stringContaining("Whole order → 1 · Frame"),
  });
  expect(saved.assets).toHaveLength(3);
  for (const asset of saved.assets)
    expect(asset.orderItemId).toBe(order.items[Number(asset.id === draft)].id);
  await assign([{ ...link, orderItemId: null }], 9).expect(200);
  expect(
    (await c.get(path)).body.assets.filter(
      (a: { orderItemId: string | null }) => !a.orderItemId,
    ),
  ).toHaveLength(2);
});
