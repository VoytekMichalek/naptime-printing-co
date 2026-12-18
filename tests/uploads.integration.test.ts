import { beforeAll, afterAll, it, expect } from "vitest";
import { mkdtemp, writeFile, truncate, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import request from "supertest";
import { clear, staff, client, prisma, app, origin } from "./helpers";
import {
  initialiseStorage,
  deleteStored,
} from "../apps/api/src/modules/files/storage.js";
const sharp = createRequire(
  new URL("../apps/api/package.json", import.meta.url),
)("sharp");
let folder: string;
beforeAll(async () => {
  await clear();
  await initialiseStorage();
  folder = await mkdtemp(join(tmpdir(), "naptime-upload-limit-"));
});
afterAll(async () => {
  for (const asset of await prisma.asset.findMany())
    for (const key of [asset.storageKey, asset.previewKey])
      if (key) await deleteStored(key);
  await rm(folder, { recursive: true, force: true });
  await prisma.$disconnect();
});
it("accepts print files, signs private downloads, rejects oversized uploads and stale retries", async () => {
  const { cookie } = await staff(),
    c = client(cookie);
  const customer = (
    await c.post("/admin/customers", { name: "Upload fixture" })
  ).body;
  const order = (
    await c.post("/admin/orders", {
      customerId: customer.id,
      source: "Other",
      fulfilment: "pickup",
      items: [{ description: "Test print", quantity: 1, unitPriceCents: 0 }],
    })
  ).body;
  const valid = Buffer.alloc(134);
  valid.writeUInt32LE(1, 80);
  const upload = () =>
    request(app)
      .post(`/api/admin/orders/${order.id}/files?version=1&category=print`)
      .set("Cookie", cookie)
      .set("Origin", origin)
      .attach("file", valid, "valid.stl");
  const first = await upload();
  expect(first.status).toBe(201);
  expect((await upload()).status).toBe(409);
  const link = (await c.get("/admin/files/" + first.body.id + "/download")).body
    .url;
  expect(new URL(link).searchParams.get("X-Amz-Expires")).toBe("300");
  expect((await fetch(link)).status).toBe(200);
  const oversized = join(folder, "oversized.stl");
  await writeFile(oversized, valid);
  await truncate(oversized, 250 * 1024 * 1024 + 1);
  const response = await request(app)
    .post(`/api/admin/orders/${order.id}/files?version=2&category=print`)
    .set("Cookie", cookie)
    .set("Origin", origin)
    .attach("file", oversized);
  expect(response.status).toBe(400);
  expect(await prisma.asset.count({ where: { orderId: order.id } })).toBe(1);
  const png = await sharp({
    create: { width: 10, height: 10, channels: 3, background: "#fff" },
  })
    .png()
    .toBuffer();
  const tooBigPhoto = join(folder, "too-large.png");
  await writeFile(tooBigPhoto, png);
  await truncate(tooBigPhoto, 20 * 1024 * 1024 + 1);
  const photo = await request(app)
    .post(`/api/admin/orders/${order.id}/files?version=2&category=reference`)
    .set("Cookie", cookie)
    .set("Origin", origin)
    .attach("file", tooBigPhoto);
  expect(photo.status).toBe(400);
  expect(photo.body.error).toContain("20 MB");
}, 30000);
