import { test, expect, session, database } from "./fixtures";

test("product estimates track partial batches and single pieces across both views", async ({
  page,
}, info) => {
  await session(page);
  const db = database();
  const { id: productId } = await db.product.create({
    data: { name: "Desk sign", category: "Studio", slug: "sign" },
  });
  const item = { productId, unitPriceCents: 2200 };
  await db.order.create({
    data: {
      source: "Other",
      fulfilment: "pickup",
      stage: "Approved",
      approvedAt: "2026-12-18",
      customer: { create: { name: "Progress fixture" } },
      items: {
        create: [
          { ...item, description: "Green signs", quantity: 4, position: 0 },
          { ...item, description: "Blue sign", quantity: 1, position: 1 },
        ],
      },
    },
  });
  await db.$disconnect();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const total = page.getByRole("button", { name: /Print time left/ });
  const fits = async () =>
    expect(
      await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll('[role="dialog"]'),
        ].every((el) => el.scrollWidth <= el.clientWidth + 1),
      ),
    ).toBe(true);
  await page.goto("/admin/orders");
  await expect(total).toContainText("No estimate");
  await expect(total).toContainText("5 units without a time");
  await total.click();
  await dialog.getByRole("link", { name: "Manage product times" }).click();
  await page.getByRole("link", { name: /Desk sign/ }).click();
  await button("Edit product").click();
  await page.getByLabel("Hours").fill("1");
  await page.getByLabel("Minutes").fill("15");
  await fits();
  await button("Save changes").click();
  await expect(page.getByText("1h 15m print time each")).toBeVisible();
  await page.goto("/admin/orders");
  await expect(total).toContainText("6h 15m");
  await page.getByLabel("Search orders").fill("absent");
  await button("Kanban").click();
  await expect(total).toContainText("6h 15m");
  await total.click();
  await expect(dialog).toContainText("5 units remaining");
  await fits();
  await dialog.getByRole("link", { name: /Progress fixture/ }).click();
  await button("Mark partially printed for item 1").click();
  await page.getByLabel("Units fully printed").fill("2");
  await page.getByLabel("Progress on next unit (%)").fill("50");
  await fits();
  await button("Save progress").click();
  await expect(dialog).toBeHidden();
  const step = page.locator("#step-3");
  await expect(step).toContainText("2 of 4 units printed · Next unit 50%");
  await expect(step).toContainText("3h 8m");
  await button("Mark partially printed for item 2").click();
  await page.getByLabel("Printed (%)").fill("50");
  await button("Save progress").click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(step).toContainText("50% printed");
  await expect(step).toContainText("2h 30m");
  await expect(button("Mark picked up")).toHaveCount(0);
  await fits();
  await step.screenshot({ path: info.outputPath("printing.png") });
  await page.goto("/admin/orders?view=kanban");
  await expect(total).toContainText("2h 30m");
  const card = page.getByRole("link", { name: /Progress fixture/ });
  await expect(card).toContainText("Partially printed");
  await expect(card).toContainText("2h 30m printing left");
  await fits();
  await page.screenshot({
    path: info.outputPath("print-board.png"),
    fullPage: true,
  });
  await card.click();
  await button("Edit progress for item 1").click();
  await expect(page.getByLabel("Units fully printed")).toHaveValue("2");
  await expect(page.getByLabel("Progress on next unit (%)")).toHaveValue("50");
  await page.getByLabel("Units fully printed").fill("4");
  await button("Save progress").click();
  await expect(dialog).toBeHidden();
  await expect(step).toContainText("38m");
  await button("Mark printed for item 2").click();
  await expect(button("Mark picked up")).toBeVisible();
  await page.goto("/admin/orders");
  await expect(total).toContainText("0h");
  await total.click();
  await expect(dialog).toContainText("All confirmed printing is complete");
});
