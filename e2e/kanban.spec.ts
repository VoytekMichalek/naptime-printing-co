import { test, expect, choose, session, database, receipt } from "./fixtures";

test("Kanban keeps dragged priorities across reload, supports keyboard moves and confirms stage changes", async ({
  page,
}, info) => {
  const actor = await session(page);
  const db = database();
  const orders = [
    ["Jules Smith", "Enquiry", "Name sign"],
    ["Alex Green", "Enquiry", "Santa Board"],
    ["Casey Lee", "Design", "First / Last Day Board"],
    ["Robin Jones", "Approved", "Cake topper"],
    ["Sam Nolan", "Printed", "Gift tags"],
    ["Charlie Bell", "Printed", "Vinyl sign"],
    ["Dylan Hill", "Shipped / Picked Up", "Delivered"],
    ["Kim Grey", "Cancelled", "Cancelled item"],
  ] as const;
  try {
    for (const [name, stage, description] of orders) {
      await db.order.create({
        data: {
          source: "Community fair",
          fulfilment: "pickup",
          stage,
          customer: { create: { name } },
          dueDate: "2026-12-23",
          payments:
            stage === "Shipped / Picked Up"
              ? receipt(actor, 1250, "2026-12-22")
              : undefined,
          items: {
            create: (stage === "Design"
              ? [description, "Matching bag tag", "Gift box"]
              : [description]
            ).map((label, i) => ({
              description: label,
              position: i,
              quantity: i + 1,
              unitPriceCents: 1250,
              printed: stage === "Printed" || stage === "Shipped / Picked Up",
              requiresVinyl: label === "Vinyl sign",
            })),
          },
        },
      });
    }
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/orders");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });

  const board = page.getByRole("region", { name: "Order board" });
  const lane = (name: string) =>
    board.getByRole("region", { name, exact: true });
  const enquiries = lane("Enquiry").getByRole("article");
  await expect(enquiries).toHaveCount(2);
  await expect(enquiries.first()).toContainText("Jules Smith");
  await page.getByLabel("Sort Kanban").selectOption("manual");
  await expect(lane("Design").getByRole("listitem")).toHaveCount(3);
  await expect(enquiries.first()).toContainText("Alex Green");
  await expect(enquiries.first()).not.toContainText("NP-00002");
  await expect(enquiries.first()).toContainText("$12.50 est.");
  await expect(enquiries.first().locator("time")).toHaveAttribute(
    "datetime",
    "2026-12-23",
  );
  await expect(board.getByRole("region")).toHaveCount(5);
  await expect(lane("Cancelled")).toHaveCount(0);
  await expect(lane("Shipped / Picked Up")).toHaveCount(0);
  await expect(board.getByRole("article")).toHaveCount(6);
  await expect(lane("Awaiting Vinyl")).toContainText("Charlie Bell");
  await expect(lane("Ready")).toContainText("Sam Nolan");
  await expect(board).not.toContainText("Dylan Hill");
  await expect(board).not.toContainText("Kim Grey");
  await expect(button("Next column")).toHaveCount(0);
  await expect(button("Previous column")).toHaveCount(0);
  expect(await board.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  if (info.project.name === "desktop") {
    const tops = await board
      .getByRole("region")
      .evaluateAll((lanes) =>
        lanes.map((el) => el.getBoundingClientRect().top),
      );
    expect(new Set(tops).size).toBe(1);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("kanban.png"),
    scale: "css",
    fullPage: true,
  });
  await lane("Enquiry").scrollIntoViewIfNeeded();
  const handle = button("Move NP-00001");
  const from = await handle.boundingBox();
  const to = await enquiries.first().boundingBox();
  if (!from || !to) throw new Error("Missing cards");
  const x = from.x + from.width / 2,
    start = from.y + from.height / 2,
    end = to.y + 20;
  if (info.project.name === "mobile") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y: start }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: end }],
    });
    await expect(enquiries.last()).toHaveAttribute("data-dragging", "true");
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await cdp.detach();
  } else {
    await page.mouse.move(x, start);
    await page.mouse.down();
    await page.mouse.move(x, end, { steps: 6 });
    await expect(enquiries.last()).toHaveAttribute("data-dragging", "true");
    await page.mouse.up();
  }
  await expect(enquiries.first()).toContainText("Jules Smith");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(enquiries.first()).toHaveAccessibleName("NP-00001");
  await expect(enquiries.first()).toContainText("$12.50 est.");
  await expect(lane("Design")).toContainText("$75.00 owing");
  await page.reload();
  await expect(enquiries.first()).toContainText("Jules Smith");
  await expect(enquiries.first()).toContainText("$12.50 est.");
  await expect(board).not.toContainText("NP-");
  await handle.press("ArrowDown");
  await expect(enquiries.first()).toContainText("Alex Green");
  await handle.click();
  await button("Move up").click();
  await expect(enquiries.first()).toContainText("Jules Smith");
  await expect(board).toHaveAttribute("aria-busy", "false");
  if (info.project.name === "desktop") {
    const target = await enquiries.last().boundingBox();
    if (!target) throw new Error("Missing drop target");
    await enquiries
      .first()
      .getByRole("link")
      .dragTo(enquiries.last(), {
        targetPosition: { x: 80, y: target.height * 0.75 },
      });
    await expect(enquiries.first()).toContainText("Alex Green");
    await handle.press("ArrowUp");
    await expect(enquiries.first()).toContainText("Jules Smith");
    await expect(board).toHaveAttribute("aria-busy", "false");
    await handle.dragTo(lane("Design").getByRole("article"));
  } else {
    await handle.tap();
    await choose(page, "Stage", "Design");
  }
  await expect(page.getByRole("dialog")).toContainText("Enquiry → Design");
  await button("Confirm move").click();
  await expect(lane("Design")).toContainText("Jules Smith");
  await expect(enquiries).toHaveCount(1);
  await page.getByRole("button", { name: "Show search" }).click();
  await page.getByLabel("Search orders").fill("Matching bag tag");
  await expect(board.getByRole("article")).toHaveCount(1);
  await board.getByRole("link", { name: /Casey Lee/ }).click();
  await expect(page.getByRole("heading", { name: /Casey Lee/ })).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Orders", exact: true })
    .click();
  await expect(board).toBeVisible();
  const table = page.getByRole("table", { name: "Orders" });
  if (info.project.name === "desktop") {
    await button("List").click();
    await expect(table).toBeVisible();
    await expect(table).toContainText("Kim Grey");
    await expect(table).not.toContainText("Dylan Hill");
    await button("Kanban").click();
    await expect(board).toBeVisible();
  } else {
    await page.goto("/admin/orders?view=list");
    await expect(board).toBeVisible();
    await expect(table).toHaveCount(0);
    await expect(button("List")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Order list/ })).toHaveCount(
      0,
    );
    await expect(board).not.toContainText("Kim Grey");
  }
  await page.goto("/admin/completed");
  const completed = page.getByRole("region", { name: "Completed orders" });
  await expect(completed).toContainText("Dylan Hill");
  await expect(completed).toContainText("Date unknown");
  await expect(completed.getByRole("article")).toHaveCount(1);
});

test("dragging down a long column scrolls the page to the last order", async ({
  page,
}) => {
  await session(page);
  const db = database();
  try {
    await db.customer.create({
      data: {
        name: "Morgan Bell",
        orders: {
          create: Array.from({ length: 7 }, (_, index) => ({
            source: "Other",
            fulfilment: "pickup",
            items: {
              create: {
                description: "Name sign " + index,
                quantity: 1,
                position: 0,
                unitPriceCents: 500,
              },
            },
          })),
        },
      },
    });
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/orders?view=kanban");
  await page.getByLabel("Sort Kanban").selectOption("manual");
  const column = page.getByRole("region", { name: "Design", exact: true });
  const cards = column.getByRole("article");
  await expect(cards).toHaveCount(7);
  // The URL changes before React finishes reordering the same seven cards.
  // Centre the first card only once manual priority has taken effect.
  await expect(cards.first()).toHaveAccessibleName("NP-00007");
  await expect(cards.last()).toHaveAccessibleName("NP-00001");
  await cards
    .first()
    .evaluate((card) => card.scrollIntoView({ block: "center" }));
  await expect(cards.last()).not.toBeInViewport();
  expect(
    await column
      .locator(".lane-cards")
      .evaluate((list) => list.scrollHeight <= list.clientHeight),
  ).toBe(true);
  const handle = cards.first().getByRole("button");
  const start = await handle.boundingBox();
  if (!start) throw new Error("Missing design queue");
  const x = start.x + start.width / 2;
  await page.mouse.move(x, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, page.viewportSize()!.height - 10, { steps: 5 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollHeight - scrollY - innerHeight,
      ),
    )
    .toBeLessThanOrEqual(1);
  await expect(cards.last()).toBeInViewport({ ratio: 1 });
  const end = await cards.last().boundingBox();
  if (!end) throw new Error("Missing last order");
  await page.mouse.move(x, end.y + end.height - 10);
  await expect(cards.last()).toHaveAttribute("data-drop", "after");
  await page.mouse.up();
  await expect(cards.last()).toHaveAccessibleName("NP-00007");
  await expect(cards.last()).not.toContainText("NP-00007");
  await expect(cards.last()).toContainText("$5.00 owing");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
