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
  await page.getByRole("button", { name: "Show search" }).click();
  await page.getByLabel("Search orders").fill("absent");
  if (info.project.name === "desktop") {
    await button("List").click();
    await expect(total).toContainText("6h 15m");
    await button("Kanban").click();
  } else {
    await expect(button("List")).toHaveCount(0);
  }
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

test("the selected orders determine the outstanding balance and print breakdown", async ({
  page,
}, info) => {
  await page.clock.setFixedTime(new Date("2026-12-19T15:00:00Z")); // 20 December in Brisbane
  await session(page);
  const db = database();
  try {
    const product = await db.product.create({
      data: {
        name: "Sign",
        category: "Studio",
        slug: "sign",
        printMinutes: 30,
      },
    });
    for (const [name, dueDate, stage, quantity] of [
      ["Due today", "2026-12-20", "Design", 1],
      ["Six days away", "2026-12-26", "Approved", 2],
      ["Later job", "2026-12-27", "Design", 3],
      ["Quote only", "2026-12-21", "Enquiry", 4],
      ["Cancelled job", "2026-12-20", "Cancelled", 5],
    ] as const) {
      await db.order.create({
        data: {
          customer: { create: { name } },
          source: "Other",
          fulfilment: "pickup",
          stage,
          dueDate,
          items: {
            create: {
              productId: product.id,
              description: "Door sign",
              position: 0,
              quantity,
              unitPriceCents: 1000,
            },
          },
        },
      });
    }
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/orders");
  const card = (name: RegExp) => page.getByRole("button", { name });
  const board = page.getByRole("region", { name: "Order board" });
  const week = card(/^Next 7 days/);
  const owing = card(/^Outstanding/);
  const printing = card(/^Print time left/);
  async function totals(balance: string, duration: string) {
    await expect(owing).toContainText(balance);
    await expect(printing).toContainText(duration);
  }
  await expect(board.getByRole("article")).toHaveCount(4);
  await totals("$60.00", "3h");
  await week.click();
  await expect(board.getByRole("article")).toHaveCount(3);
  await totals("$30.00", "1h 30m");
  await card(/^Awaiting Printing$/).click();
  await expect(week).toHaveAttribute("aria-pressed", "true");
  await expect(board.getByRole("article")).toHaveCount(1);
  await totals("$20.00", "1h");
  await card(/^Ready$/).click();
  await totals("$0.00", "0h");
  await card(/^Ready$/).click();
  await totals("$30.00", "1h 30m");
  await printing.click();
  const breakdown = page.getByRole("dialog");
  await expect(breakdown).toContainText("3 units remaining");
  await expect(breakdown).toContainText("Due today");
  await expect(breakdown).toContainText("Six days away");
  await expect(breakdown).not.toContainText("Later job");
  await breakdown.getByRole("button", { name: "Close dialog" }).click();
  await owing.click();
  await expect(week).toHaveAttribute("aria-pressed", "true");
  await expect(board.getByRole("article")).toHaveCount(2);
  await expect(board).not.toContainText("Later job");
  await expect(board).not.toContainText("Quote only");
  await totals("$30.00", "1h 30m");
  await card(/^In progress/).click();
  await expect(board.getByRole("article")).toHaveCount(4);
  await totals("$60.00", "3h");
  if (info.project.name === "desktop") {
    await week.click();
    await card(/^Order list/).click();
    const table = page.getByRole("table", { name: "Orders" });
    await expect(table).toContainText("Cancelled job");
    await totals("$60.00", "3h");
    await week.click();
    await totals("$30.00", "1h 30m");
    await expect(table).not.toContainText("Later job");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(table).toHaveCount(0);
    await expect(board.getByRole("article")).toHaveCount(3);
    await totals("$30.00", "1h 30m");
  }
});
