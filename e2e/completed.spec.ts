import { choose, database, expect, session, test, receipt } from "./fixtures";

test("shipping keeps a partial balance in Orders and correcting a paid handover brings it back", async ({
  page,
}) => {
  const actor = await session(page);
  const db = database();
  try {
    await db.order.create({
      data: {
        customer: { create: { name: "Casey Green" } },
        source: "Other",
        fulfilment: "postage",
        stage: "Printed",
        payments: receipt(actor, 500, "2026-12-01"),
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
  const navigate = async (name: "Orders" | "Completed") => {
    const toggle = page.getByRole("button", { name: "Toggle menu" });
    if (await toggle.isVisible()) await toggle.click();
    await page
      .getByRole("navigation", { name: "Studio" })
      .getByRole("link", { name, exact: true })
      .click();
  };
  await page.goto("/admin/completed");
  await expect(page.getByText("No completed orders yet")).toBeVisible();
  const main = page.getByRole("main");
  const link = (name: string) => main.getByRole("link", { name, exact: true });
  await navigate("Orders");
  await expect(
    main
      .getByRole("region", { name: "Ready", exact: true })
      .getByText("Shipping"),
  ).toBeVisible();
  await main.getByRole("link", { name: /Casey Green/ }).click();
  await page.getByRole("button", { name: "Mark shipped" }).click();
  await expect(main.getByText(/^Shipped \d{2}\/\d{2}\/\d{4}$/)).toBeVisible();
  await expect(main.getByRole("status")).toContainText("$7.50 owing");
  await link("Orders").click();
  const waiting = main.getByRole("region", { name: "Awaiting payment" });
  await expect(waiting).toContainText("Casey Green");
  await expect(waiting).toContainText("$7.50 owing");
  await navigate("Completed");
  await expect(main.getByText("No completed orders yet")).toBeVisible();
  await navigate("Orders");
  await waiting.getByText("Casey Green").click();
  await page.getByRole("button", { name: "Go to payment" }).click();
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.getByRole("button", { name: "Use balance $7.50" }).click();
  await page.getByRole("button", { name: "Save payment" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(link("Completed")).toBeVisible();
  await link("Orders").click();
  await expect(main.getByText("All orders completed")).toBeVisible();
  await expect(main.getByRole("link", { name: /Casey Green/ })).toHaveCount(0);
  await link("View completed orders").click();
  const completed = page.getByRole("region", { name: "Completed orders" });
  await expect(completed).toContainText("School sign");
  await expect(completed).toContainText("Shipped");
  await expect(completed).toContainText("$12.50 paid");
  await page.reload();
  await completed.getByText("Casey Green").click();
  await page.getByRole("button", { name: "Edit order" }).click();
  await page.getByLabel("Tracking details").fill("TEST-PARCEL");
  await page.getByRole("button", { name: "Save order" }).click();
  await expect(main.getByText("TEST-PARCEL")).toBeVisible();
  await page.getByRole("button", { name: "Payments", exact: true }).click();
  await page
    .getByRole("button", { name: "Reverse", exact: true })
    .last()
    .click();
  await page.getByRole("button", { name: "Reverse $7.50" }).click();
  await expect(main.getByRole("status")).toContainText("$7.50 owing");
  await expect(link("Completed")).toHaveCount(0);
  await page.reload();
  await expect(main.getByText(/^Shipped \d{2}\/\d{2}\/\d{4}$/)).toBeVisible();
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.getByRole("button", { name: "Use balance $7.50" }).click();
  await page.getByRole("button", { name: "Save payment" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await link("Completed").click();
  await expect(page).toHaveURL(/\/admin\/completed$/);
  await expect(completed).toContainText("$12.50 paid");
  const paid = page.getByRole("button", { name: /^Paid 1$/ });
  await paid.click();
  await expect(paid).toHaveAttribute("aria-pressed", "true");
  await completed.getByText("Casey Green").click();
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
  await navigate("Completed");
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
  await page.clock.setFixedTime(new Date("2026-12-19T15:00:00Z")); // 20 December in Brisbane
  const actor = await session(page);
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
            payments: receipt(actor, index === 0 ? 1500 : 1600, "2026-12-01"),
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
  const board = page.getByRole("region", { name: "Completed orders" });
  const shipped = board
    .getByRole("region", { name: "Shipped" })
    .getByRole("article");
  const pickup = board
    .getByRole("region", { name: "Picked up" })
    .getByRole("article");
  const shortcut = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(shipped).toHaveCount(20);
  await expect(shipped.first()).toContainText("20/12/2026");
  await expect(shipped.last()).toContainText("01/12/2026");
  await expect(pickup).toContainText("Date unknown");
  await expect(board.getByRole("button", { name: /Move/ })).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("handover-board.png"),
    scale: "css",
    animations: "disabled",
  });
  const table = page.getByRole("table", { name: "Completed orders" });
  if (info.project.name === "desktop") {
    await shortcut("List").click();
    const rows = table.locator("tbody tr");
    await expect(rows).toHaveCount(20);
    await expect(rows.first()).toContainText("20/12/2026");
    await expect(rows.last()).toContainText("01/12/2026");
    await shortcut("Next page").click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("Date unknown");
    await shortcut("Show search").click();
    await page.getByLabel("Search orders").fill("Gift box");
    await expect(rows).toHaveCount(20);
    await shortcut("Close search").click();
    await shortcut("Kanban").click();
  } else {
    await page.goto("/admin/completed?view=list");
    await expect(board).toBeVisible();
    await expect(table).toHaveCount(0);
    await expect(shortcut("List")).toHaveCount(0);
  }
  await page.getByRole("button", { name: /^Last 7 days/ }).click();
  await expect(shipped).toHaveCount(7);
  await expect(shipped.last()).toContainText("14/12/2026");
  await expect(pickup).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Credit/ })).toContainText(
    "$7.00",
  );
  await page.getByRole("button", { name: /^All completed/ }).click();
  await expect(pickup).toHaveCount(1);
  await shortcut("Shipped").click();
  await expect(pickup).toHaveCount(0);
  await expect(shipped).toHaveCount(20);
  await expect(page.getByRole("button", { name: /^Credit/ })).toContainText(
    "$20.00",
  );
  await shortcut("Shipped").click();
  await shortcut("Show search").click();
  await page.getByLabel("Search orders").fill("Gift box");
  await expect(pickup).toHaveCount(0);
  await expect(shipped).toHaveCount(20);
  await shortcut("Clear search").click();
  await choose(page, "Fulfilment", "Picked up");
  await expect(shortcut("Picked up")).toHaveAttribute("aria-pressed", "true");
  await expect(pickup).toContainText("Keepsake");
  await choose(page, "Payment status", "Credit");
  await expect(page.getByText("No matching orders")).toBeVisible();
  await choose(page, "Payment status", "Paid");
  await expect(pickup).toContainText("$15.00 paid");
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
