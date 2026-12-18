import { test, expect, session, choose, testImage } from "./fixtures";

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
  await expect(page.getByRole("heading", { name: "Photos (3)" })).toBeVisible();
  await page.getByRole("button", { name: "Printed", exact: true }).click();
  await expect(page.getByRole("img", { name: "board.png" })).toBeVisible();
  await expect(page.getByRole("img", { name: "proof.png" })).toHaveCount(0);
  await page.getByRole("button", { name: "Approved", exact: true }).click();
  await page.getByRole("img", { name: "proof.png" }).click();
  await page.getByRole("link", { name: /Open NP-/ }).click();
  await expect(
    page.getByRole("button", { name: "Mark vinyl cut" }),
  ).toBeVisible();
  for (const tab of ["Overview", "Payments", "Files", "History"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await fits();
  }
});
