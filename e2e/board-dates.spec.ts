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
  await choose(page, "Stage", "Approved");
  await dialog.getByLabel("No design draft required").check();
  await dialog.getByRole("button", { name: "Confirm move" }).click();
  await expect(
    page.getByRole("region", { name: "Approved", exact: true }),
  ).toContainText("Urgent");
  await expect(customers).toHaveText(dates.slice(1));
});
