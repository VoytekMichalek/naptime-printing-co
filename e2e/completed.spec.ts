import { choose, database, expect, session, test } from "./fixtures";

test("shipping moves an order out of Orders and correcting the handover brings it back", async ({
  page,
}) => {
  await session(page);
  const db = database();
  try {
    await db.order.create({
      data: {
        customer: { create: { name: "Casey Green" } },
        source: "Other",
        fulfilment: "postage",
        stage: "Printed",
        items: {
          create: {
            position: 0,
            description: "School sign",
            quantity: 1,
            unitPriceCents: 1250,
            printed: true,
          },
        },
      },
    });
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/completed");
  await expect(page.getByText("No completed orders yet")).toBeVisible();
  const main = page.getByRole("main");
  const link = (name: string) => main.getByRole("link", { name, exact: true });
  await page.goto("/admin/orders");
  await expect(
    main
      .getByRole("region", { name: "Ready", exact: true })
      .getByText("Shipping"),
  ).toBeVisible();
  await main.getByRole("link", { name: /Casey Green/ }).click();
  await page.getByRole("button", { name: "Mark shipped" }).click();
  await expect(main.getByText(/^Shipped \d{2}\/\d{2}\/\d{4}$/)).toBeVisible();
  await link("Orders").click();
  await expect(main.getByText("All orders completed")).toBeVisible();
  await expect(main.getByRole("link", { name: /Casey Green/ })).toHaveCount(0);
  await link("View completed orders").click();
  const completed = page.getByRole("table", { name: "Completed orders" });
  await expect(completed).toContainText("School sign");
  await expect(completed).toContainText("Shipped");
  await expect(completed).toContainText("Unpaid");
  await page.reload();
  await completed.getByText("Casey Green").click();
  await page.getByRole("button", { name: "Edit order" }).click();
  await page.getByLabel("Tracking details").fill("TEST-PARCEL");
  await page.getByRole("button", { name: "Save order" }).click();
  await expect(main.getByText("TEST-PARCEL")).toBeVisible();
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.getByRole("button", { name: "Use balance $12.50" }).click();
  await page.getByRole("button", { name: "Save payment" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await link("Completed").click();
  await expect(page).toHaveURL(/\/admin\/completed$/);
  await expect(completed.getByText("Paid", { exact: true })).toBeVisible();
  await link("NP-00001").click();
  await page
    .getByRole("button", { name: /Change status, currently Shipped/ })
    .click();
  await choose(page, "Change order status", "Return to Ready");
  await page.getByRole("button", { name: "Confirm change" }).click();
  await expect(
    page.getByRole("button", { name: "Mark shipped" }),
  ).toBeVisible();
  await link("Orders").click();
  await expect(
    main
      .getByRole("region", { name: "Ready", exact: true })
      .getByText("Shipping"),
  ).toBeVisible();
  await expect(main.getByText("$12.50 paid")).toBeVisible();
  await page.goto("/admin/completed");
  await expect(main.getByText("No completed orders yet")).toBeVisible();
  const menu = page.getByRole("button", { name: "Toggle menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Documentation" }).click();
  await expect(
    main.getByRole("heading", { name: "Find a completed order" }),
  ).toBeVisible();
});

test("Completed searches and filters handovers before paging, including older records", async ({
  page,
}, info) => {
  await session(page);
  const db = database();
  try {
    await db.customer.create({
      data: {
        name: "Jordan Lee",
        orders: {
          create: Array.from({ length: 21 }, (_, index) => ({
            source: "Community fair",
            fulfilment: index === 0 ? "pickup" : "postage",
            stage: index === 0 ? "Completed" : "Shipped / Picked Up",
            fulfilmentDate:
              index === 0
                ? null
                : "2026-12-" + String(21 - index).padStart(2, "0"),
            items: {
              create: {
                position: 0,
                description: index === 0 ? "Keepsake" : "Gift box " + index,
                unitPriceCents: 1500,
                quantity: 1,
                printed: true,
              },
            },
          })),
        },
      },
    });
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/orders");
  await expect(page.getByText("All orders completed")).toBeVisible();
  await page.getByRole("link", { name: "View completed orders" }).click();
  const table = page.getByRole("table", { name: "Completed orders" });
  const rows = table.locator("tbody tr");
  await expect(rows).toHaveCount(20);
  await expect(rows.first()).toContainText("20/12/2026");
  await expect(rows.last()).toContainText("01/12/2026");
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Date unknown");
  await page.getByLabel("Search orders").fill("Gift box");
  await expect(rows).toHaveCount(20);
  await page.getByRole("button", { name: "Clear search" }).click();
  await choose(page, "Fulfilment", "Picked up");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Keepsake");
  await choose(page, "Payment status", "Paid");
  await expect(page.getByText("No matching orders")).toBeVisible();
  await choose(page, "Payment status", "Outstanding");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Unpaid");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("completed.png"),
    scale: "css",
    fullPage: true,
  });
});
