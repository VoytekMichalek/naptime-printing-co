import { test, expect, session, database, choose, testImage } from "./fixtures";

test("a maker assigns new photos and sorts an old whole-order photo after handover", async ({
  page,
}, info) => {
  await session(page);
  const db = database();
  const products = await Promise.all(
    ["Sign", "Frame"].map((name) =>
      db.product.create({
        data: { name, slug: name.toLowerCase(), category: "Studio" },
      }),
    ),
  );
  const order = await db.order.create({
    data: {
      customer: { create: { name: "River Banks" } },
      source: "Other",
      fulfilment: "pickup",
      fulfilmentDate: "2026-10-07",
      stage: "Shipped / Picked Up",
      items: {
        create: products.map((p, i) => ({
          position: i,
          productId: p.id,
          printed: true,
          description: p.name,
          quantity: 1,
          unitPriceCents: 0,
        })),
      },
    },
  });
  await db.$disconnect();
  const image = { mimeType: "image/png", buffer: await testImage() };
  const old = await page.request.post(
    "/api/admin/orders/" + order.id + "/files?category=finished&version=1",
    {
      headers: { Origin: "http://localhost:3019" },
      multipart: { file: { ...image, name: "old.png" } },
    },
  );
  await expect(old).toBeOK();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const productLink = (name: string) =>
    page.getByRole("main").getByRole("link", { name, exact: true });
  await page.goto("/admin/products/" + products[1].id);
  await expect(page.getByText(/Whole order/)).toBeVisible();
  await page.getByRole("link", { name: /River Banks/ }).click();
  await page
    .locator('input[aria-label="Add post-print photos"]')
    .setInputFiles(
      ["sign.png", "frame.png"].map((name) => ({ ...image, name })),
    );
  await expect(button("Save photos")).toBeDisabled();
  await choose(page, "Set all photos to", "1 · Sign");
  await expect(page.getByLabel("Photo 1 for")).toHaveText("1 · Sign");
  await expect(page.getByLabel("Photo 2 for")).toHaveText("1 · Sign");
  await choose(page, "Photo 2 for", "2 · Frame");
  await button("Save photos").click();
  await expect(page.locator("#step-3 img")).toHaveCount(3);
  await page.reload();
  await productLink("Frame").click();
  await page.getByRole("img", { name: "old.png" }).click();
  await page.getByRole("link", { name: /Organise photos on NP-/ }).click();
  await expect(
    page.getByRole("button", { name: "Files", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await button("Organise photos").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Photo 3 for")).toHaveText("Whole order");
  await choose(page, "Photo 3 for", "1 · Sign");
  await expect(dialog.getByLabel("Photo 1 for")).toHaveText("2 · Frame");
  expect(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("photo-editor.png"),
    scale: "css",
  });
  await button("Save photo links").click();
  await expect(dialog).toBeHidden();
  await button("Overview").click();
  await expect(page.getByText("Picked up 07/10/2026")).toBeVisible();
  await productLink("Sign").click();
  await expect(page.getByRole("heading", { name: "Photos (2)" })).toBeVisible();
  await expect(page.getByRole("img", { name: "old.png" })).toBeVisible();
  await expect(page.getByRole("img", { name: "sign.png" })).toBeVisible();
  await productLink("Products").click();
  await page.getByRole("link", { name: /Frame/ }).click();
  await expect(page.getByRole("heading", { name: "Photos (1)" })).toBeVisible();
  await expect(page.getByRole("img", { name: "frame.png" })).toBeVisible();
  await expect(page.getByRole("img", { name: "old.png" })).toHaveCount(0);
  await productLink("Products").click();
  const frame = page.getByRole("link", { name: /Frame/ }).locator("img");
  await expect(frame).toHaveJSProperty("naturalWidth", 600);
  await expect(frame).not.toHaveAttribute(
    "src",
    "/api/admin/media/" + (await old.json()).id,
  );
});
