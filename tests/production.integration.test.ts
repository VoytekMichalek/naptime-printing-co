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

it("can cut first and undo either job without skipping printing or counting items early", async () => {
  const { cookie } = await staff("member");
  const c = client(cookie);
  const customerId = (await c.post("/admin/customers", { name: "Cut first" }))
    .body.id;
  const productId = (await c.post("/admin/library", { name: "Vinyl sign" }))
    .body.id;
  const order = (
    await c.post("/admin/orders", {
      customerId,
      source: "Other",
      fulfilment: "pickup",
      items: [
        {
          description: "Sign",
          quantity: 2,
          unitPriceCents: 200,
          productId,
          requiresVinyl: true,
        },
      ],
    })
  ).body;
  const path = "/admin/orders/" + order.id;
  const stage = (stage: string, version: number, fields = {}) =>
    c.post(path + "/stage", { version, stage, ...fields });
  const date = { fulfilmentDate: "2026-12-18" };
  await stage("Approved", 1, { noDraftRequired: true }).expect(200);
  expect((await stage("Vinyl cut", 2)).body).toMatchObject({
    stage: "Approved",
    vinylCut: true,
  });
  expect((await c.get("/admin/library/" + productId)).body.made).toBe(0);
  await stage("Shipped / Picked Up", 3, date).expect(409);
  await stage("Vinyl cut", 3).expect(409);
  expect((await stage("Approved", 3, { undoVinyl: true })).body.vinylCut).toBe(
    false,
  );
  await stage("Vinyl cut", 4).expect(200);
  expect((await stage("Printed", 5)).body).toMatchObject({
    stage: "Vinyl cut",
    vinylCut: true,
  });
  expect((await c.get("/admin/library/" + productId)).body.made).toBe(2);
  expect((await stage("Approved", 6)).body.vinylCut).toBe(true);
  await stage("Printed", 7).expect(200);
  expect((await stage("Printed", 8)).body.vinylCut).toBe(false);
  await stage("Shipped / Picked Up", 9, date).expect(409);
  await stage("Vinyl cut", 9).expect(200);
  await stage("Shipped / Picked Up", 10, date).expect(200);
  expect((await stage("Design", 11)).body).toMatchObject({
    vinylCut: false,
    approvedAt: null,
    fulfilmentDate: null,
  });
});

it("keeps batch approvals on their order and out of product galleries and covers", async () => {
  const { cookie } = await staff("member");
  const c = client(cookie);
  const customerId = (await c.post("/admin/customers", { name: "Designs" }))
    .body.id;
  const library = "/admin/library";
  const a = (await c.post(library, { name: "Small sign" })).body.id;
  const b = (await c.post(library, { name: "Large sign" })).body.id;
  const data = {
    customerId,
    source: "Instagram",
    fulfilment: "pickup",
    items: [a, b].map((productId, i) => ({
      productId,
      description: "Design " + i,
      quantity: 1,
      unitPriceCents: 250,
      requiresVinyl: true,
    })),
  };
  const order = (await c.post("/admin/orders", data)).body;
  const path = "/admin/orders/" + order.id;
  const file = await readFile("content/instagram/christmas-bauble.jpg");
  const batch = (
    version: number,
    item: string,
    mode = "replace",
    second = file,
  ) =>
    request(app)
      .post("/api" + path + "/approved-photos?version=" + version)
      .set("Cookie", cookie)
      .set("Origin", origin)
      .field("confirmed", "yes")
      .field("approvedAt", "2026-12-18")
      .field("mode", mode)
      .field("approvalNote", "By phone")
      .field("itemIds[]", order.items[0].id)
      .field("itemIds[]", item)
      .attach("file", file, "first.jpg")
      .attach("file", second, "second.jpg");
  const second = order.items[1].id;
  await batch(1, second).expect(201);
  const first = (await c.get(path)).body;
  expect(first.assets).toHaveLength(2);
  expect(first.additionalApprovedAssetIds).toHaveLength(1);
  expect(first.assets).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        category: "draft",
        originalName: "first.jpg",
        orderItemId: order.items[0].id,
      }),
      expect.objectContaining({
        category: "draft",
        originalName: "second.jpg",
        orderItemId: second,
      }),
    ]),
  );
  const checkGalleries = async () => {
    for (const id of [a, b]) {
      const detail = await c.get(library + "/" + id).expect(200);
      expect(detail.body).toMatchObject({
        photos: [],
        coverId: null,
        orderCount: 1,
      });
      expect(detail.text).not.toMatch(/first\.jpg|second\.jpg/);
    }
    const list = (await c.get(library)).body;
    for (const id of [a, b])
      expect(list).toContainEqual(
        expect.objectContaining({ id, coverId: null }),
      );
  };
  await checkGalleries();
  await batch(1, second).expect(409);
  await batch(2, customerId).expect(400);
  await batch(2, second, "replace", Buffer.from("bad image")).expect(400);
  expect((await c.get(path)).body).toMatchObject({
    version: 2,
    assets: first.assets,
    additionalApprovedAssetIds: first.additionalApprovedAssetIds,
  });
  await batch(2, "order", "append").expect(201);
  await checkGalleries();
  expect((await c.get(path)).body.additionalApprovedAssetIds).toHaveLength(3);
  await c.post(path + "/stage", { version: 3, stage: "Vinyl cut" }).expect(200);
  const current = (await c.get(path)).body;
  const approval = {
    version: 4,
    assetId: current.approvedAssetId,
    approvedAt: "2026-12-18",
    note: "Updated",
    additionalAssetIds: current.additionalApprovedAssetIds,
  };
  await c
    .post(path + "/approval", { ...approval, additionalAssetIds: [customerId] })
    .expect(400);
  await c
    .post(path + "/approval", {
      ...approval,
      additionalAssetIds: [approval.assetId],
    })
    .expect(400);
  expect((await c.post(path + "/approval", approval)).body.vinylCut).toBe(true);
  const print = path + "/items/" + second + "/print";
  await c.put(print, { version: 5, printed: true }).expect(200);
  const edited = (await c.post(path + "/approval", { ...approval, version: 6 }))
    .body;
  expect(edited.items[1].printed).toBe(true);
  await batch(7, second).expect(201);
  await checkGalleries();
  expect((await c.get(path)).body.additionalApprovedAssetIds).toHaveLength(1);
  expect((await c.get(path)).body).toMatchObject({
    vinylCut: false,
    items: [{ printed: false }, { printed: false }],
  });
  const product = library + "/" + a;
  await c.put(product, { version: 1, name: "LARGE SIGN" }).expect(409);
  await c.put(product, { version: 1, name: "New name" }).expect(200);
  await c.put(product, { version: 1, name: "Old change" }).expect(409);
  const remove = (version: number) =>
    request(app)
      .delete("/api" + product)
      .set("Cookie", cookie)
      .set("Origin", origin)
      .send({ version });
  await remove(1).expect(409);
  await remove(2).expect(200);
  await c.get(product).expect(404);
  expect(
    (await c.get(library)).body.map((p: { id: string }) => p.id),
  ).not.toContain(a);
  await c.post("/admin/orders", data).expect(409);
  const saved = (await c.get(path)).body;
  expect(saved.items[0]).toMatchObject({
    description: "Design 0",
    product: null,
  });
  expect(saved.assets).toHaveLength(6);
  expect(saved.stage).toBe("Approved");
  await c.put(path, { ...saved, notes: "Still editable" }).expect(200);
  await c.post(library, { name: "New name" }).expect(201);
});
