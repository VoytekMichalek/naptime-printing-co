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

it("persists private notes, protects concurrent edits, and keeps order images out of public responses", async () => {
  const { cookie, user } = await staff("member");
  const c = client(cookie);
  const customer = (
    await c.post("/admin/customers", { name: "Test Maker Client" })
  ).body;
  const newOrder = await c.post("/admin/orders", {
    customerId: customer.id,
    source: "Instagram",
    fulfilment: "pickup",
    notes: "Initial note",
    items: [{ description: "Test order", quantity: 2, unitPriceCents: 1200 }],
  });
  expect(newOrder.status).toBe(201);
  const id = newOrder.body.id;
  const base = "/admin/orders/" + id;
  const note = { version: 1, note: "  Spelling confirmed  " };
  expect(
    (
      await request(app)
        .post("/api" + base + "/notes")
        .set("Origin", origin)
        .send(note)
    ).status,
  ).toBe(401);
  expect((await c.post(base + "/notes", { ...note, note: "  " })).status).toBe(
    400,
  );
  const results = await Promise.all([
    c.post(base + "/notes", note),
    c.post(base + "/notes", note),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  const saved = (await c.get(base)).body;
  expect(saved.version).toBe(2);
  expect(saved.notes).toBe("Initial note");
  expect(saved.activities[0]).toMatchObject({
    action: "Note",
    detail: "Spelling confirmed",
    actorId: user.id,
    actorName: user.name,
  });
  const file = await readFile("content/instagram/christmas-bauble.jpg");
  const photo = await request(app)
    .post("/api" + base + "/files?version=2&category=reference")
    .set("Cookie", cookie)
    .set("Origin", origin)
    .attach("file", file, "photo.jpg");
  expect(photo.status).toBe(201);
  expect(photo.body.orderVersion).toBe(3);
  expect(
    (await c.get("/admin/media/" + photo.body.id)).headers["content-type"],
  ).toMatch(/image\/webp/);
  expect(
    (await request(app).get("/api/admin/media/" + photo.body.id)).status,
  ).toBe(401);
  expect(
    (await request(app).get("/api/public/media/" + photo.body.id)).status,
  ).toBe(404);
  const summary = (await c.get("/admin/orders")).body[0];
  expect(summary).toMatchObject({
    id,
    photoCount: 1,
    noteCount: 2,
    thumbnailId: photo.body.id,
    totalCents: 2400,
    balanceCents: 2400,
    paymentStatus: "Unpaid",
  });
  for (const field of ["assets", "activities", "notes", "address", "payments"])
    expect(summary).not.toHaveProperty(field);
  expect(
    (await c.post(base + "/stage", { version: 3, stage: "Printed" })).status,
  ).toBe(409);
  expect(
    (
      await c.post(base + "/stage", {
        version: 3,
        stage: "Approved",
        noDraftRequired: true,
      })
    ).status,
  ).toBe(200);
  const draft = await request(app)
    .post("/api" + base + "/files?version=4&category=draft")
    .set("Cookie", cookie)
    .set("Origin", origin)
    .attach("file", file, "draft.jpg");
  expect(draft.status).toBe(201);
  expect((await c.get(base)).body.stage).toBe("Design");
  expect(
    (
      await c.post(base + "/stage", {
        version: 5,
        stage: "Approved",
        noDraftRequired: true,
      })
    ).status,
  ).toBe(409);
});

it("creates enquiries in Orders, scopes activity to a customer and versions confirmed drafts atomically", async () => {
  const { cookie } = await staff("member");
  const c = client(cookie);
  const profile = async (name: string) =>
    (await c.post("/admin/customers", { name })).body.id;
  const id = await profile("Second Client"),
    other = await profile("Unrelated Client");
  const input = {
    customerId: id,
    source: "Facebook",
    fulfilment: "pickup",
    initialStage: "Enquiry",
    items: [{ description: "Free text item", quantity: 1, unitPriceCents: 0 }],
  };
  expect(
    (await c.post("/admin/orders", { ...input, initialStage: "Completed" }))
      .status,
  ).toBe(400);
  const created = (await c.post("/admin/orders", input)).body;
  expect(created.stage).toBe("Enquiry");
  const path = "/admin/orders/" + created.id;
  const file = await readFile("content/instagram/christmas-bauble.jpg");
  const upload = (
    version: number,
    category: string,
    previousId = "",
    date = "2026-12-17",
  ) =>
    request(app)
      .post(
        "/api" +
          path +
          "/files?version=" +
          version +
          "&category=" +
          category +
          "&previousId=" +
          previousId,
      )
      .set("Cookie", cookie)
      .set("Origin", origin)
      .field("confirmed", "yes")
      .field("approvedAt", date)
      .field("approvalNote", "Approved by phone")
      .attach("file", file, "design.jpg");
  expect((await upload(1, "finished")).status).toBe(400);
  expect((await upload(1, "draft", "", "2026-02-31")).status).toBe(400);
  const first = await upload(1, "draft");
  expect(first.status).toBe(201);
  expect((await upload(1, "draft")).status).toBe(409);
  const latest = await upload(2, "draft", first.body.id);
  expect(latest.status).toBe(201);
  const updated = (await c.get(path)).body;
  expect(updated).toMatchObject({
    approvedAssetId: latest.body.id,
    approvedAt: "2026-12-17",
    approvalNote: "Approved by phone",
    version: 3,
    stage: "Approved",
  });
  expect(updated.assets).toHaveLength(2);
  expect(updated.assets[0]).toMatchObject({
    groupId: first.body.id,
    version: 2,
  });
  const profilePath = "/admin/customers/" + id;
  const customer = (await c.get(profilePath)).body;
  expect(customer.orders).toHaveLength(1);
  expect(
    customer.recent.filter((a: { action: string }) => a.action === "Approval"),
  ).toHaveLength(2);
  expect(JSON.stringify(customer)).not.toContain("storageKey");
  expect((await c.get("/admin/customers/" + other)).body).toMatchObject({
    orders: [],
    recent: [],
  });
  expect((await request(app).get("/api" + profilePath)).status).toBe(401);
});

it("requires the vinyl milestone only for marked orders and saves the handover date", async () => {
  const { cookie } = await staff("member");
  const c = client(cookie);
  const customerId = (await c.post("/admin/customers", { name: "Mixed order" }))
    .body.id;
  const item = { description: "Key fob", quantity: 1, unitPriceCents: 1999 };
  for (const requiresVinyl of [false, true]) {
    const order = (
      await c.post("/admin/orders", {
        customerId,
        source: "Other",
        fulfilment: "postage",
        items: [item, { ...item, description: "Cake topper", requiresVinyl }],
      })
    ).body;
    expect(order.stage).toBe("Design");
    expect(
      order.items.map((i: { requiresVinyl: boolean }) => i.requiresVinyl),
    ).toEqual([false, requiresVinyl]);
    const path = "/admin/orders/" + order.id;
    let version = 1;
    const stage = async (stage: string, status = 200, fields = {}) => {
      const result = await c.post(path + "/stage", {
        stage,
        version,
        ...fields,
      });
      expect(result.status).toBe(status);
      if (status === 200) {
        version++;
        expect(result.body.stage).toBe(stage);
      }
      return result.body;
    };
    await stage("Vinyl cut", 409);
    await stage("Approved", 200, { noDraftRequired: true });
    if (!requiresVinyl) await stage("Vinyl cut", 409);
    await stage("Printed", 409);
    for (const [index, line] of order.items.entries()) {
      const result = await c
        .put(path + "/items/" + line.id + "/print", {
          version,
          printed: true,
        })
        .expect(200);
      version++;
      expect(result.body.stage).toBe(index === 0 ? "Approved" : "Printed");
    }
    const date = { fulfilmentDate: "2026-12-19" };
    if (requiresVinyl) await stage("Shipped / Picked Up", 409, date);
    await stage("Vinyl cut", requiresVinyl ? 200 : 409);
    await stage("Shipped / Picked Up", 400);
    const completed = await stage("Shipped / Picked Up", 200, date);
    expect(completed.fulfilmentDate).toBe(date.fulfilmentDate);
    const summary = async () =>
      (await c.get("/admin/orders?q=" + order.reference).expect(200)).body[0];
    expect(await summary()).toMatchObject({
      id: order.id,
      stage: "Shipped / Picked Up",
      fulfilment: "postage",
      fulfilmentDate: date.fulfilmentDate,
    });
    expect(
      (await stage(requiresVinyl ? "Vinyl cut" : "Printed")).fulfilmentDate,
    ).toBeNull();
    expect((await summary()).fulfilmentDate).toBeNull();
  }
});

it("keeps product galleries private and limits item photos to their product on a mixed order", async () => {
  const { cookie } = await staff("member");
  const c = client(cookie);
  const product = async (name: string) =>
    (await c.post("/admin/library", { name })).body.id;
  const santa = await product("Santa Board"),
    letters = await product("Letters");
  const customerId = (await c.post("/admin/customers", { name: "Photo test" }))
    .body.id;
  const item = {
    description: "Personalised",
    quantity: 1,
    unitPriceCents: 100,
  };
  const order = (
    await c.post("/admin/orders", {
      customerId,
      source: "Other",
      fulfilment: "pickup",
      items: [
        { ...item, productId: santa },
        { ...item, productId: letters },
      ],
    })
  ).body;
  const file = await readFile("content/instagram/christmas-bauble.jpg");
  const upload = (path: string, name: string) =>
    request(app)
      .post("/api/admin/" + path)
      .set("Cookie", cookie)
      .set("Origin", origin)
      .attach("file", file, name + ".jpg")
      .expect(201);
  await upload(
    "orders/" +
      order.id +
      "/files?version=1&category=finished&itemId=" +
      order.items[0].id,
    "santa",
  );
  await upload(
    "orders/" + order.id + "/files?version=2&category=finished",
    "shared",
  );
  const photo = await upload(
    "library/" + santa + "/files?version=1",
    "earlier",
  );
  expect(photo.body.productVersion).toBe(2);
  const index = (await c.get("/admin/library")).body;
  expect(
    index.find((p: { id: string }) => p.id === letters).coverId,
  ).toBeTruthy();
  const board = (await c.get("/admin/library/" + santa)).body;
  expect(board.photos).toHaveLength(3);
  expect(board.orders).toHaveLength(1);
  const other = (await c.get("/admin/library/" + letters)).body;
  expect(other.photos).toMatchObject([
    { originalName: "shared.jpg", shared: true },
  ]);
  expect(JSON.stringify(board)).not.toContain("storageKey");
  expect((await request(app).get("/api/admin/library/" + santa)).status).toBe(
    401,
  );
  expect(
    (await request(app).get("/api/public/media/" + photo.body.id)).status,
  ).toBe(404);
});
