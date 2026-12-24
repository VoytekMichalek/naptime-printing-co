import { test, expect, session, choose, testImage, database } from "./fixtures";

test("approves multiple designs, cuts before printing and manages linked products", async ({
  page,
}, testInfo) => {
  await session(page);
  const db = database();
  const first = await db.product.create({
    data: { name: "Stocking", slug: "stocking", category: "Studio" },
  });
  const second = await db.product.create({
    data: { name: "Board", slug: "board", category: "Studio" },
  });
  const order = await db.order.create({
    data: {
      source: "Other",
      fulfilment: "pickup",
      customer: { create: { name: "Multi-item test" } },
      items: {
        create: [
          {
            description: "Red stocking",
            quantity: 1,
            unitPriceCents: 100,
            requiresVinyl: true,
            position: 0,
            productId: first.id,
          },
          {
            description: "Blue board",
            quantity: 1,
            unitPriceCents: 200,
            position: 1,
            productId: second.id,
          },
        ],
      },
    },
  });
  await db.$disconnect();
  const url = "/admin/orders/" + order.id;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const fits = async () =>
    expect(
      await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll('[role="dialog"]'),
        ].every((el) => el.scrollWidth <= el.clientWidth + 1),
      ),
    ).toBe(true);
  const photo = { mimeType: "image/png", buffer: await testImage() };
  await page.goto(url);
  await page.locator('input[aria-label="Upload approved draft"]').setInputFiles(
    ["stocking.png", "board.png", "unwanted.png"].map((name) => ({
      ...photo,
      name,
    })),
  );
  await button("Remove unwanted.png").click();
  await button("Preview board.png").click();
  await expect(
    page.getByRole("dialog", { name: "Photo preview" }),
  ).toBeVisible();
  await page
    .getByRole("dialog", { name: "Photo preview" })
    .getByRole("button", { name: "Close dialog" })
    .click();
  await choose(page, "Photo 1 for", "1 · Red stocking · Stocking");
  await choose(page, "Photo 2 for", "2 · Blue board · Board");
  await fits();
  await page.screenshot({
    path: testInfo.outputPath("design-confirmation.png"),
  });
  await button("Save 2 approved photos").click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("#step-2 img")).toHaveCount(2);
  const progress = page.getByRole("navigation", { name: "Order progress" });
  await button("Mark vinyl cut").click();
  await expect(
    progress.getByRole("button", { name: "Vinyl cut" }),
  ).toHaveAttribute("data-state", "done");
  await page.reload();
  await expect(progress.locator('[aria-current="step"]')).toHaveText("Printed");
  await expect(progress.locator('[data-state="done"]')).toHaveCount(3);
  await expect(button("Mark picked up")).toHaveCount(0);
  await expect(button("Mark vinyl cut")).toHaveCount(0);
  await fits();
  await page.screenshot({
    path: testInfo.outputPath("cut-first.png"),
    fullPage: true,
  });
  await button("Mark printed for item 1").click();
  await expect(page.getByText("1 of 2 items printed")).toBeVisible();
  await page.reload();
  await expect(button("Undo printing for item 1")).toBeVisible();
  await expect(progress.locator('[aria-current="step"]')).toHaveText("Printed");
  await expect(button("Mark picked up")).toHaveCount(0);
  await fits();
  await button("Mark printed for item 2").click();
  await expect(button("Mark picked up")).toBeVisible();
  await button("Undo printing for item 1").click();
  await expect(page.getByText("1 of 2 items printed")).toBeVisible();
  await expect(button("Mark picked up")).toHaveCount(0);
  await expect(button("Undo printing for item 2")).toBeVisible();
  await button("Mark printed for item 1").click();
  await expect(button("Mark picked up")).toBeVisible();
  await expect(progress.locator('[data-state="done"]')).toHaveCount(4);
  await button("Edit approval").click();
  await page
    .getByLabel("Approval note / conversation reference")
    .fill("Both designs approved");
  await button("Record approval").click();
  await expect(page.getByText("Both designs approved")).toBeVisible();
  await expect(button("Mark picked up")).toBeVisible();
  await page
    .locator('input[aria-label="Add approved photos"]')
    .setInputFiles({ ...photo, name: "shared.png" });
  await expect(button("Save approved draft")).toBeDisabled();
  await choose(page, "Photo 1 for", "Whole order");
  await button("Save approved draft").click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("#step-2 img")).toHaveCount(3);
  await expect(button("Mark vinyl cut")).toBeVisible();
  await expect(button("Mark printed for item 1")).toBeVisible();
  await expect(button("Mark printed for item 2")).toBeVisible();
  await button("Files").click();
  await expect(
    page
      .getByText("Approved", { exact: true })
      .filter({ visible: true })
      .and(page.locator("section span")),
  ).toHaveCount(3);
  await button("Overview").click();
  await page.getByRole("link", { name: "Stocking", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Photos (0)" })).toBeVisible();
  await expect(page.getByRole("img", { name: "stocking.png" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "board.png" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "shared.png" })).toHaveCount(0);
  await button("Edit product").click();
  await page.getByLabel("Product name").fill("Christmas stockings");
  await button("Save changes").click();
  await expect(
    page.getByRole("heading", { name: "Christmas stockings" }),
  ).toBeVisible();
  await button("Delete product").click();
  await fits();
  await button("Cancel").click();
  await button("Delete product").click();
  await dialog.getByRole("button", { name: "Delete product" }).click();
  await expect(page).toHaveURL(/\/admin\/products$/);
  await expect(page.getByText("Christmas stockings")).toHaveCount(0);
  await page.goto(url);
  await expect(
    page.getByRole("heading", { name: "1 × Red stocking", exact: true }),
  ).toBeVisible();
  await expect(page.locator("#step-2 img")).toHaveCount(3);
  await expect(
    page.getByRole("link", { name: "Christmas stockings" }),
  ).toHaveCount(0);
  await fits();
});
