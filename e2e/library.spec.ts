import type { Locator } from "@playwright/test";
import { test, expect, session, choose, testImage } from "./fixtures";

test("product cards and gallery previews centre the whole photo without zooming", async ({
  page,
}, info) => {
  await session(page);
  const headers = { Origin: "http://localhost:3019" };
  const products = [
    { name: "Tall sign", width: 300, height: 600 },
    { name: "Wide sign", width: 600, height: 300 },
  ];
  for (const { name, width, height } of products) {
    const created = await page.request.post("/api/admin/library", {
      headers,
      data: { name },
    });
    await expect(created).toBeOK();
    const { id, version } = await created.json();
    const uploaded = await page.request.post(
      `/api/admin/library/${id}/files?version=${version}`,
      {
        headers,
        multipart: {
          file: {
            name: "sign.png",
            mimeType: "image/png",
            buffer: await testImage(width, height),
          },
        },
      },
    );
    await expect(uploaded).toBeOK();
  }
  async function checkPreview(photo: Locator, frameRatio: number) {
    if (info.project.name === "desktop") await photo.hover();
    await expect(photo).toHaveCSS("object-fit", "contain");
    await expect(photo).toHaveCSS("object-position", "50% 50%");
    await expect(photo).toHaveCSS("scale", "none");
    const ratio = await photo.evaluate((image) => {
      const { width, height } = image.getBoundingClientRect();
      return width / height;
    });
    expect(ratio).toBeCloseTo(frameRatio, 2);
  }
  await page.goto("/admin/products");
  for (const { name, width, height } of products) {
    const cover = page.getByRole("link", { name }).locator("img");
    await expect(cover).toHaveJSProperty("naturalWidth", width);
    await expect(cover).toHaveJSProperty("naturalHeight", height);
    await checkPreview(cover, 5 / 4);
  }
  await page.getByRole("link", { name: /Tall sign/ }).click();
  await checkPreview(page.getByRole("img", { name: "sign.png" }), 1);
});

test("product history groups past work without losing approval, with a compact phone layout", async ({
  page,
}) => {
  await session(page);
  await page.setViewportSize({ width: 320, height: 710 });
  const fits = async () => {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  };
  await page.goto("/admin/products");
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByLabel("Product name").fill("Santa Board");
  await page.getByRole("button", { name: "Save product" }).click();
  await page.getByRole("link", { name: /Santa Board/ }).click();
  const gallery = page.url();
  await expect(
    page.getByRole("heading", { name: "Santa Board" }),
  ).toBeVisible();
  const image = {
    name: "last-year.png",
    mimeType: "image/png",
    buffer: await testImage(),
  };
  await page.getByLabel("Select product photos").setInputFiles(image);
  await expect(
    page.getByRole("img", { name: "last-year.png" }),
  ).toHaveJSProperty("naturalWidth", 600);
  await fits();
  await page.getByRole("link", { name: "New order" }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Santa Board",
  );
  await choose(page, "Product (optional)", "Custom item");
  await page
    .getByLabel("Description", { exact: true })
    .fill("Christmas board, red");
  await page.getByLabel("Requires vinyl cutting").check();
  await fits();
  await page.getByRole("button", { name: "Add customer" }).click();
  await page
    .getByLabel("Name", { exact: true })
    .fill("Test Christmas Customer");
  await page.getByRole("button", { name: "Save customer" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Save order" }).click();
  await page
    .locator('input[aria-label="Upload approved draft"]')
    .setInputFiles({ ...image, name: "proof.png" });
  await page.getByRole("button", { name: "Save approved draft" }).click();
  await page.getByRole("button", { name: "Mark printed" }).click();
  await page
    .locator('input[aria-label="Add post-print photos"]')
    .setInputFiles({ ...image, name: "board.png" });
  await expect(page.getByRole("img", { name: "board.png" })).toHaveJSProperty(
    "naturalWidth",
    600,
  );
  await fits();
  await page.getByRole("button", { name: "Edit order", exact: true }).click();
  await choose(page, "Product (optional)", "Santa Board");
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Christmas board, red",
  );
  await page.getByRole("button", { name: "Save order", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Mark vinyl cut" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Santa Board", exact: true }).click();
  await expect(page).toHaveURL(gallery);
  await expect(
    page.getByText("1 made · 1 order", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Photos (2)" })).toBeVisible();
  await expect(page.getByRole("img", { name: "proof.png" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Approved", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("img", { name: "last-year.png" })).toBeVisible();
  await page.getByRole("button", { name: "Printed", exact: true }).click();
  await expect(page.getByRole("img", { name: "board.png" })).toBeVisible();
  await expect(page.getByRole("img", { name: "proof.png" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "last-year.png" })).toHaveCount(0);
  await page.getByRole("img", { name: "board.png" }).click();
  await page.getByRole("link", { name: /Open NP-/ }).click();
  await expect(
    page.locator("#step-2").getByRole("img", { name: "proof.png" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mark vinyl cut" }),
  ).toBeVisible();
  for (const tab of ["Overview", "Payments", "Files", "History"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await fits();
  }
});
