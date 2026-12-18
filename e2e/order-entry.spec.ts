import { test, expect, choose, session, database } from "./fixtures";

test("saved sources and product defaults carry into new orders, and Overview records a deposit", async ({
  page,
}, info) => {
  await session(page);
  const db = database();
  await db.customer.create({ data: { name: "Order entry fixture" } });
  await db.$disconnect();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const price = page.getByLabel("Agreed unit price (AUD)");
  const vinyl = page.getByLabel("Requires vinyl cutting", { exact: true });
  const defaultPrice = page.getByLabel("Default unit price (AUD)");
  const board = "First / Last Day Board";
  const fits = async () =>
    expect(
      await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll('[role="dialog"]'),
        ].every((el) => el.scrollWidth <= el.clientWidth + 1),
      ),
    ).toBe(true);
  await page.goto("/admin/products");
  await button("Add product").click();
  await page.getByLabel("Product name").fill(board);
  await defaultPrice.fill("39.95");
  await page.getByLabel("Minutes").fill("45");
  await page.getByLabel("Requires vinyl cutting by default").check();
  await fits();
  await button("Save product").click();
  const product = page.getByRole("link", { name: /First \/ Last Day Board/ });
  await expect(product).toContainText(
    "$39.95 each · Vinyl cutting · 45m print time each",
  );
  await product.click();
  await page.getByRole("link", { name: "New order" }).click();
  await expect(price).toHaveValue("39.95");
  await expect(vinyl).toBeChecked();
  await choose(page, "Customer", "Order entry fixture");
  await choose(page, "Source", "Other");
  await page.getByLabel("New source").fill("Community fair");
  await price.fill("35.25");
  await vinyl.uncheck();
  await button("Save order").click();
  await expect(page.getByText("Community fair", { exact: true })).toBeVisible();
  await expect(page.getByText("Total: $35.25 · Balance: $35.25")).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Order progress" })
      .getByRole("button"),
  ).toHaveCount(4);
  await button("Record payment").click();
  await button("Use balance $35.25").click();
  const amount = page.getByLabel("Amount received (AUD)");
  await expect(amount).toHaveValue("35.25");
  await amount.fill("10.25");
  await page.getByLabel("Payment reference (optional)").fill("Market deposit");
  await fits();
  await button("Save payment").click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Total: $35.25 · Balance: $25.00")).toBeVisible();
  await expect(
    page.locator("aside").getByText("$10.25", { exact: true }),
  ).toBeVisible();
  await fits();
  await page.screenshot({
    path: info.outputPath("overview.png"),
    fullPage: true,
  });
  await button("Payments").click();
  await expect(page.getByText("Market deposit", { exact: true })).toHaveCount(
    1,
  );
  await button("Edit order").click();
  await expect(page.getByLabel("Source", { exact: true })).toHaveText(
    "Community fair",
  );
  await expect(price).toHaveValue("35.25");
  await expect(vinyl).not.toBeChecked();
  await page.goto("/admin/orders/new");
  await choose(page, "Source", "Community fair");
  await choose(page, "Product (optional)", board);
  await expect(price).toHaveValue("39.95");
  await expect(vinyl).toBeChecked();
  await page.getByLabel("Quantity").fill("2");
  await expect(page.getByText("$79.90")).toBeVisible();
  await button("Add another item").click();
  await page.getByRole("button", { name: "Add product" }).nth(1).click();
  await page.getByLabel("Product name").fill("Gift tag");
  await defaultPrice.fill("2.50");
  await button("Save product").click();
  await expect(dialog).toBeHidden();
  await expect(price.nth(1)).toHaveValue("2.50");
  await expect(vinyl.nth(1)).not.toBeChecked();
  await expect(vinyl.first()).toBeChecked();
  await expect(page.getByText("$82.40")).toBeVisible();
  await fits();
});

test("new order waits for current defaults after a product edit", async ({
  page,
}) => {
  await session(page);
  const db = database();
  await db.product.create({
    data: {
      name: "School board",
      slug: "school-board",
      category: "Studio",
      defaultPriceCents: 4250,
      requiresVinyl: true,
    },
  });
  await db.$disconnect();
  await page.goto("/admin/products");
  await page.getByRole("link", { name: /School board/ }).click();
  await page.getByRole("button", { name: "Edit product" }).click();
  const price = page.getByLabel("Default unit price (AUD)");
  const vinyl = page.getByLabel("Requires vinyl cutting by default");
  await expect(price).toHaveValue("42.50");
  await expect(vinyl).toBeChecked();
  await price.fill("39.95");
  await vinyl.uncheck();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/\$39\.95 each/)).toBeVisible();

  // Hold the library refresh while the previous list is still cached.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/admin/library", async (route) => {
    await gate;
    await route.continue();
  });
  const agreed = page.getByLabel("Agreed unit price (AUD)");
  try {
    await page.getByRole("link", { name: "New order" }).click();
    await expect(page.getByText("Loading…", { exact: true })).toBeVisible();
    await expect(agreed).toHaveCount(0);
  } finally {
    release();
    await page.unrouteAll({ behavior: "wait" });
  }
  await expect(agreed).toHaveValue("39.95");
  await expect(page.getByLabel("Requires vinyl cutting")).not.toBeChecked();
});
