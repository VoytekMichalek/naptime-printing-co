import { beforeAll, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { clear, staff, client, prisma, app, origin } from "./helpers";
import { disconnectAfterPublication } from "./publication-teardown";
import { initialiseStorage } from "../apps/api/src/modules/files/storage.js";
import { createRequire } from "node:module";
const sharp = createRequire(
  new URL("../apps/api/package.json", import.meta.url),
)("sharp");
beforeAll(async () => {
  await clear();
  await initialiseStorage();
});
disconnectAfterPublication();
it("converts once, reuses customers, preserves snapshots, requires approval, versions drafts and records refunds", async () => {
  const { cookie } = await staff();
  const c = client(cookie);
  const product = (
    await c.post("/admin/products", {
      name: "Test board",
      slug: "test-board",
      category: "Boards",
      description: "A representative board for isolated tests.",
    })
  ).body;
  const png = await sharp({
    create: { width: 100, height: 100, channels: 3, background: "#dab4ca" },
  })
    .png()
    .toBuffer();
  const photo = await request(app)
    .post(`/api/admin/products/${product.id}/files?version=1&alt=Test%20board`)
    .set("Cookie", cookie)
    .set("Origin", origin)
    .attach("file", png, "board.png");
  expect(photo.status).toBe(201);
  expect(
    (
      await c.put("/admin/products/" + product.id, {
        ...product,
        version: 2,
        status: "published",
        priceMode: "fixed",
        priceCents: 2500,
      })
    ).status,
  ).toBe(200);
  const publicResult = await request(app).get(
    "/api/public/products/test-board",
  );
  expect(publicResult.status).toBe(200);
  expect(publicResult.body).not.toHaveProperty("version");
  expect(publicResult.body).not.toHaveProperty("assets");
  const enquiry = {
    submissionId: randomUUID(),
    name: "Test Customer",
    email: "repeat@example.test",
    productId: product.id,
    quantity: 2,
    message: "Please print a name in pink",
    fulfilment: "postage",
    preferredDate: "2026-12-01",
  };
  const first = await request(app)
    .post("/api/public/enquiries")
    .set("Origin", origin)
    .send(enquiry);
  expect(first.status).toBe(201);
  expect(
    (
      await request(app)
        .post("/api/public/enquiries")
        .set("Origin", origin)
        .send(enquiry)
    ).body,
  ).toEqual(first.body);
  const inbox = (await c.get("/admin/enquiries")).body;
  const converted = await Promise.all([
    c.post("/admin/enquiries/" + inbox[0].id + "/convert", {}),
    c.post("/admin/enquiries/" + inbox[0].id + "/convert", {}),
  ]);
  expect(converted[0].body.id).toBe(converted[1].body.id);
  let order = (await c.get("/admin/orders/" + converted[0].body.id)).body;
  expect(order.totalCents).toBe(5000);
  expect(order.items[0].description).toBe("Test board");
  expect(
    (
      await c.post("/admin/orders/" + order.id + "/stage", {
        stage: "Printed",
        version: order.version,
      })
    ).status,
  ).toBe(409);
  const uploaded = await request(app)
    .post(
      `/api/admin/orders/${order.id}/files?version=${order.version}&category=draft`,
    )
    .set("Cookie", cookie)
    .set("Origin", origin)
    .attach("file", png, "draft.png");
  expect(uploaded.status).toBe(201);
  order = (await c.get("/admin/orders/" + order.id)).body;
  const approval = await c.post("/admin/orders/" + order.id + "/approval", {
    version: order.version,
    assetId: uploaded.body.id,
    approvedAt: "2026-11-15",
    note: "Approved in test conversation",
  });
  expect(approval.status).toBe(200);
  order = approval.body;
  const ready = await c.post("/admin/orders/" + order.id + "/stage", {
    stage: "Printed",
    version: order.version,
  });
  expect(ready.status).toBe(200);
  order = ready.body;
  const pay = {
    submissionId: randomUUID(),
    kind: "payment",
    amountCents: 3000,
    date: "2026-11-15",
    note: "Deposit",
    version: order.version,
  };
  order = (await c.post("/admin/orders/" + order.id + "/payments", pay)).body;
  expect(order.balanceCents).toBe(2000);
  expect(
    (await c.post("/admin/orders/" + order.id + "/payments", pay)).body
      .payments,
  ).toHaveLength(1);
  const refund = await c.post("/admin/orders/" + order.id + "/payments", {
    submissionId: randomUUID(),
    kind: "refund",
    amountCents: 500,
    date: "2026-11-15",
    note: "Adjustment",
    version: order.version,
  });
  expect(refund.status).toBe(200);
  order = refund.body;
  expect(order.balanceCents).toBe(2500);
  const newDraft = await request(app)
    .post(
      `/api/admin/orders/${order.id}/files?version=${order.version}&category=draft&previousId=${uploaded.body.id}`,
    )
    .set("Cookie", cookie)
    .set("Origin", origin)
    .attach("file", png, "draft-revised.png");
  expect(newDraft.status).toBe(201);
  order = (await c.get("/admin/orders/" + order.id)).body;
  expect(order.assets).toHaveLength(2);
  expect(order.approvedAssetId).toBeNull();
  expect(order.stage).toBe("Design");
  expect(
    (await request(app).get("/api/public/media/" + newDraft.body.id)).status,
  ).toBe(404);
  expect(
    (
      await request(app).get(
        "/api/admin/files/" + newDraft.body.id + "/download",
      )
    ).status,
  ).toBe(401);
  const next = await request(app)
    .post("/api/public/enquiries")
    .set("Origin", origin)
    .send({ ...enquiry, submissionId: randomUUID() });
  expect(next.status).toBe(201);
  const second = await prisma.enquiry.findFirstOrThrow({
    where: { number: 2 },
  });
  await c.post("/admin/enquiries/" + second.id + "/convert", {});
  expect(await prisma.customer.count()).toBe(1);
  const current = (await c.get("/admin/products/" + product.id)).body;
  await c.put("/admin/products/" + product.id, {
    ...current,
    name: "Renamed board",
    priceCents: 9900,
  });
  expect(
    (await c.get("/admin/orders/" + order.id)).body.items[0],
  ).toMatchObject({ description: "Test board", unitPriceCents: 2500 });
  const a = await c.put("/admin/orders/" + order.id, {
    ...order,
    notes: "First window",
    postageCents: 900,
    address: "Isolated test address",
    items: [
      ...order.items,
      {
        productId: null,
        description: "Extra item",
        personalisation: "",
        quantity: 1,
        unitPriceCents: 1000,
      },
    ],
  });
  expect(a.status).toBe(200);
  expect(a.body.totalCents).toBe(6900);
  expect(
    (
      await c.put("/admin/orders/" + order.id, {
        ...order,
        notes: "Stale window",
      })
    ).status,
  ).toBe(409);
});
