import { test, expect, choose, session, database } from "./fixtures";

test("each lane defaults to earliest due, then earliest created, with undated orders last", async ({
  page,
}, info) => {
  await session(page);
  const db = database();
  const due = "2026-12-22";
  try {
    for (const [name, dueDate, day, boardPosition] of [
      ["Later order", due, 12, 2],
      ["Undated", null, 6, 1],
      ["Urgent", "2026-12-20", 16, 5],
      ["First order", due, 8, 4],
      ["Same timestamp", due, 8, 3],
      ["Undated second", null, 9, 6],
    ] as const) {
      await db.order.create({
        data: {
          customer: { create: { name } },
          source: "Other",
          fulfilment: "pickup",
          stage: "Design",
          dueDate,
          boardPosition,
          createdAt: new Date(Date.UTC(2026, 11, day)),
          items: {
            create: {
              description: "Gift set",
              quantity: 1,
              position: 0,
              unitPriceCents: 2350,
            },
          },
        },
      });
    }
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/orders");
  const design = page.getByRole("region", { name: "Design", exact: true });
  const customers = design.locator(".board-details > strong");
  const sort = page.getByLabel("Sort Kanban");
  await expect(sort).toHaveValue("due");
  const dates = [
    "Urgent",
    "First order",
    "Same timestamp",
    "Later order",
    "Undated",
    "Undated second",
  ];
  await expect(customers).toHaveText(dates);
  await sort.selectOption("manual");
  await expect(customers.first()).toHaveText("Undated");
  await sort.selectOption("due");
  await page.reload();
  await expect(customers).toHaveText(dates);
  await page.screenshot({
    path: info.outputPath("dates.png"),
    scale: "css",
    animations: "disabled",
  });
  await design.getByRole("button", { name: "Move NP-00003" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Move down" })).toHaveCount(
    0,
  );
  await choose(page, "Stage", "Awaiting Printing");
  await dialog.getByLabel("No design draft required").check();
  await dialog.getByRole("button", { name: "Confirm move" }).click();
  await expect(
    page.getByRole("region", { name: "Awaiting Printing", exact: true }),
  ).toContainText("Urgent");
  await expect(customers).toHaveText(dates.slice(1));

  const shortcut = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const printing = shortcut("Awaiting Printing");
  const ready = shortcut("Ready");
  const search = page.getByLabel("Search orders");
  await expect(search).toBeHidden();
  await expect(page.getByLabel("Production status")).toBeHidden();
  await printing.click();
  await expect(printing).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: /^Outstanding/ }),
  ).toContainText("$23.50");
  await shortcut("Show search").click();
  await expect(search).toBeFocused();
  await search.fill("Urgent");
  await ready.click();
  await expect(printing).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(search).toHaveValue("Urgent");
  await shortcut("Filters and sort").click();
  await expect(page.getByLabel("Production status")).toHaveText("Ready");
  await ready.click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await search.press("Escape");
  await expect(search).toBeHidden();
  await expect(shortcut("Show search")).toBeFocused();
  await expect(page.getByRole("article")).toHaveCount(6);
  await choose(page, "Production status", "Awaiting Printing");
  await expect(printing).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("article")).toHaveCount(1);
});
