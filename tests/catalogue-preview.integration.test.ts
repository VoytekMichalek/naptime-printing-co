import { beforeAll, expect, it } from "vitest";
import request from "supertest";
import { app, clear, client, staff, origin } from "./helpers";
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
it("publishes a reviewed quote-only listing before photos, keeps drafts private and removes the last photo safely", async () => {
  const { cookie } = await staff();
  const c = client(cookie);
  const draft = (
    await c.post("/admin/products", {
      name: "Christmas baubles",
      slug: "preview-baubles",
      category: "Christmas",
    })
  ).body;
  expect(
    (await request(app).get("/api/public/products/preview-baubles")).status,
  ).toBe(404);
  expect(
    (
      await c.put(`/admin/products/${draft.id}`, {
        ...draft,
        status: "published",
      })
    ).status,
  ).toBe(400);
  const published = await c.put(`/admin/products/${draft.id}`, {
    ...draft,
    status: "published",
    description:
      "Personalised Christmas baubles. Message to discuss your design.",
  });
  expect(published.status).toBe(200);
  const visible = (
    await request(app).get("/api/public/products/preview-baubles")
  ).body;
  expect(visible.images).toEqual([]);
  expect(visible.priceMode).toBe("quote");
  expect(visible).not.toHaveProperty("version");
  const png = await sharp({
    create: { width: 64, height: 64, channels: 3, background: "#eadceb" },
  })
    .png()
    .toBuffer();
  const photo = await request(app)
    .post(
      `/api/admin/products/${draft.id}/files?version=2&alt=Pastel%20bauble%20fixture`,
    )
    .set("Cookie", cookie)
    .set("Origin", origin)
    .attach("file", png, "bauble.png");
  expect(photo.status).toBe(201);
  expect(
    (await request(app).get(`/api/public/media/${photo.body.id}`)).status,
  ).toBe(200);
  expect(
    (
      await request(app)
        .delete(
          `/api/admin/products/${draft.id}/images/${photo.body.id}?version=3`,
        )
        .set("Cookie", cookie)
        .set("Origin", origin)
    ).status,
  ).toBe(200);
  expect(
    (await request(app).get(`/api/public/media/${photo.body.id}`)).status,
  ).toBe(404);
  expect(
    (await request(app).get("/api/public/products/preview-baubles")).body
      .images,
  ).toEqual([]);
  const current = (await c.get(`/admin/products/${draft.id}`)).body;
  expect(
    (
      await c.put(`/admin/products/${draft.id}`, {
        ...current,
        status: "draft",
      })
    ).status,
  ).toBe(200);
  expect(
    (await request(app).get("/api/public/products/preview-baubles")).status,
  ).toBe(404);
});
