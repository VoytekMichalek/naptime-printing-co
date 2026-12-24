import { choose } from "./fixtures";
import { test, expect, session, testImage, database } from "./fixtures";
test("new customer, notes and two photos stay with an order after reopening", async ({
  page,
}, info) => {
  await session(page);
  await page.goto(process.env.CRM_ONLY === "1" ? "/" : "/admin/");
  await expect(
    page.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "New order" }).click();
  await page.getByRole("button", { name: "Add customer" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Charlie Example");
  await page.getByRole("button", { name: "Save customer" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByLabel("Customer", { exact: true })).toHaveText(
    "Charlie Example",
  );
  await page
    .getByLabel("Description", { exact: true })
    .fill("Birthday name sign");
  await page.getByLabel("Agreed unit price (AUD)").fill("43.50");
  await page.getByLabel("Internal notes").fill("Make a pair of stars");
  await page.getByRole("button", { name: "Save order" }).click();
  await expect(page.getByText("Make a pair of stars")).toBeVisible();
  await page.getByLabel("New note").fill("Use the lavender filament");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Use the lavender filament")).toBeVisible();
  const buffer = await testImage();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add photos" }).click();
  await (
    await chooser
  ).setFiles(
    ["star", "moon"].map((name) => ({
      name: name + ".png",
      mimeType: "image/png",
      buffer,
    })),
  );
  await expect(
    page.getByRole("heading", { name: "Reference photos (2)" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "star.png" }).click();
  await expect(page.getByRole("dialog").getByRole("img")).toHaveJSProperty(
    "naturalWidth",
    600,
  );
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Orders", exact: true })
    .click();
  const board = page.getByRole("region", { name: "Order board" });
  await expect(board).toContainText("Charlie Example");
  await expect(board).toContainText("$43.50 owing");
  if (info.project.name === "desktop") {
    await page.getByRole("button", { name: "List", exact: true }).click();
    await expect(
      page.locator("table").getByText("Charlie Example"),
    ).toBeVisible();
    await expect(page.getByLabel("2 notes")).toBeVisible();
    await expect(page.getByLabel("2 photos")).toBeVisible();
  }
  await page.getByRole("button", { name: "Show search" }).click();
  await page.getByLabel("Search orders").fill("Missing");
  await expect(page.getByText("No matching orders")).toBeVisible();
  await page.getByLabel("Search orders").fill("Birthday");
  await choose(page, "Payment status", "Paid");
  await expect(page.getByText("No matching orders")).toBeVisible();
  await choose(page, "Payment status", "Unpaid");
  await expect(
    page.getByText("Birthday name sign", { exact: false }),
  ).toBeVisible();
  expect(
    await page.locator("body").evaluate((el) => el.scrollWidth <= innerWidth),
  ).toBe(true);
  await page.screenshot({
    path: ".local/crm-" + info.project.name + ".png",
    fullPage: true,
  });
  await page.getByText("Charlie Example", { exact: true }).click();
  await page.reload();
  await expect(page.getByText("Use the lavender filament")).toBeVisible();
  await expect(page.getByRole("img", { name: "moon.png" })).toHaveJSProperty(
    "naturalWidth",
    600,
  );
  await expect(
    page
      .getByRole("navigation", { name: "Order progress" })
      .getByRole("button"),
  ).toHaveCount(4);
  await page.getByLabel("No design draft required").check();
  await page.getByRole("button", { name: "Mark approved" }).click();
  await page.getByRole("button", { name: "Mark printed" }).click();
  const tracker = page.getByRole("navigation", { name: "Order progress" });
  await expect(tracker.locator('[aria-current="step"]')).toHaveText(
    "Shipped / Picked Up",
  );
  await expect(tracker.locator('[data-state="done"]')).toHaveCount(3);
  await page.getByRole("button", { name: "Mark picked up" }).click();
  await expect(tracker.locator('[data-state="done"]')).toHaveCount(4);
  await expect(
    page.locator("header").getByText("Awaiting payment", { exact: true }),
  ).toBeVisible();
});

test("Orders lists every line and sorts stages in both workflow directions", async ({
  page,
}, info) => {
  await session(page);
  const db = database();
  const stages = [
    "Printed",
    "Design",
    "Cancelled",
    "Approved",
    "Shipped / Picked Up",
    "Enquiry",
    "Vinyl cut",
    "Approved",
  ];
  const lines = [
    "Name sign for a birthday party",
    "School board",
    "Matching bag tag",
  ];
  try {
    for (const [index, stage] of stages.entries()) {
      const cutFirst = index === stages.length - 1;
      const printed = ["Printed", "Vinyl cut", "Shipped / Picked Up"].includes(
        stage,
      );
      await db.order.create({
        data: {
          customer: { create: { name: "Customer " + (index + 1) } },
          stage,
          vinylCut: cutFirst || stage === "Vinyl cut",
          source: "Community fair",
          fulfilment: "pickup",
          items: {
            create: (stage === "Design" ? lines : ["Gift box"]).map(
              (description, position) => ({
                description,
                position,
                quantity: position + 1,
                unitPriceCents: 1200,
                printed,
                requiresVinyl:
                  cutFirst || stage === "Vinyl cut" || stage === "Printed",
              }),
            ),
          },
        },
      });
    }
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/orders?view=list");
  const table = page.getByRole("table", { name: "Orders" });
  if (info.project.name !== "desktop") {
    const board = page.getByRole("region", { name: "Order board" });
    await expect(board).toBeVisible();
    await expect(table).toHaveCount(0);
    const design = board.getByRole("region", { name: "Design", exact: true });
    await expect(design.getByRole("listitem")).toHaveText(
      lines.map((name, i) => i + 1 + "× " + name),
    );
    await page.getByRole("button", { name: "Show search" }).click();
    await page.getByLabel("Search orders").fill("Matching bag tag");
    await expect(board.getByRole("article")).toHaveCount(1);
    await expect(design.getByRole("listitem")).toHaveCount(3);
    await page.getByRole("button", { name: "Clear search" }).click();
    await page.setViewportSize({ width: 1280, height: 900 });
  }
  const items = table
    .getByRole("listitem")
    .filter({ hasText: /Name sign|School board|Matching bag tag/ });
  await expect(items).toHaveText(lines.map((name, i) => i + 1 + " × " + name));
  for (const item of await items.all()) {
    await expect(item).toBeVisible();
    expect(
      await item.evaluate(
        (el) =>
          el.scrollHeight <= el.clientHeight + 1 &&
          el.scrollWidth <= el.clientWidth + 1,
      ),
    ).toBe(true);
  }
  const sort = async (ascending: boolean) => {
    const header = table.getByRole("columnheader", { name: "Stage" });
    if (await header.isVisible()) {
      await header.getByRole("button").click();
      await expect(header).toHaveAttribute(
        "aria-sort",
        ascending ? "ascending" : "descending",
      );
    } else {
      await choose(page, "Sort orders", ascending ? "Stage ↑" : "Stage ↓");
    }
  };
  const order = [
    "Enquiry",
    "Design",
    "Awaiting Printing",
    "Cut · Print pending",
    "Awaiting Vinyl",
    "Ready",
    "Awaiting payment",
    "Cancelled",
  ];
  const displayed = table.locator("tbody .stage");
  await sort(true);
  await expect(displayed).toHaveText(order);
  await expect(
    page.locator("body").evaluate((el) => el.scrollWidth <= innerWidth),
  ).resolves.toBe(true);
  await page.screenshot({
    path: info.outputPath("stage-sort.png"),
    fullPage: true,
    scale: "css",
  });
  await sort(false);
  await expect(displayed).toHaveText([...order].reverse());
  if (info.project.name === "desktop")
    await page.getByRole("button", { name: "Show search" }).click();
  await page.getByLabel("Search orders").fill("Matching bag tag");
  await expect(displayed).toHaveText(["Design"]);
  await expect(items).toHaveCount(3);
});

test("one ready queue covers pickup and postage while vinyl work stays separate", async ({
  page,
}, info) => {
  await session(page);
  const db = database();
  const ready = "Ready";
  const waiting = "Awaiting Vinyl";
  try {
    for (const [name, fulfilment, needsVinyl, cut] of [
      ["Jordan Hill", "pickup", true, true],
      ["Taylor Bell", "postage", false, false],
      ["Alex Lee", "postage", true, false],
    ] as const) {
      await db.order.create({
        data: {
          source: "Other",
          customer: { create: { name } },
          fulfilment,
          vinylCut: cut,
          stage: cut ? "Vinyl cut" : "Printed",
          items: {
            create: {
              position: 0,
              quantity: 1,
              printed: true,
              description: "Gift box",
              unitPriceCents: 2000,
              requiresVinyl: needsVinyl,
            },
          },
        },
      });
    }
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/orders?view=kanban");
  const lane = (name: string) =>
    page.getByRole("region", { name, exact: true });
  const cards = lane(ready).getByRole("article");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("Pickup");
  await page.getByLabel("Sort Kanban").selectOption("manual");
  await expect(cards.first()).toContainText("Shipping");
  await expect(cards.last()).toContainText("Pickup");
  await expect(lane(waiting)).toContainText("Alex Lee");
  await expect(lane("Vinyl cut")).toHaveCount(0);
  for (const name of [waiting, ready]) {
    const heading = lane(name).getByRole("heading");
    if (info.project.name !== "desktop") await heading.scrollIntoViewIfNeeded();
    await expect(heading).toBeInViewport({ ratio: 0.99 });
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: info.outputPath("ready.png"),
    fullPage: true,
    scale: "css",
  });
  await cards.last().getByRole("button").press("ArrowUp");
  await expect(cards.first()).toContainText("Jordan Hill");
  await page.reload();
  await expect(cards.first()).toContainText("Jordan Hill");
  if (info.project.name === "desktop") {
    await page.getByRole("button", { name: "List", exact: true }).click();
    await choose(page, "Production status", ready);
    await expect(page.locator("tbody .stage")).toHaveText(["Ready", "Ready"]);
    await expect(page.locator("tbody .due small")).toHaveText([
      "Postage",
      "Pickup",
    ]);
    await page.getByRole("link", { name: "NP-00002" }).click();
  } else {
    await choose(page, "Production status", ready);
    await expect(cards).toHaveCount(2);
    await expect(lane(waiting)).toHaveCount(0);
    await cards.getByText("Taylor Bell").click();
  }
  await expect(
    page.getByRole("button", {
      name: "Change status, currently Ready",
    }),
  ).toBeVisible();
});

test("Kanban keeps unpaid pickups in Orders until settled", async ({
  page,
}, info) => {
  await session(page);
  const db = database();
  try {
    await db.customer.create({
      data: {
        name: "Riley King",
        orders: {
          create: ["Printed", "Cancelled"].map((stage) => ({
            stage,
            source: "Other",
            fulfilment: "pickup",
            items: {
              create: {
                description:
                  stage === "Printed" ? "Ready sign" : "Cancelled sign",
                quantity: 1,
                unitPriceCents: 500,
                position: 0,
                printed: stage === "Printed",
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
  const list = page.getByRole("table", { name: "Orders" });
  const orderList = page.getByRole("button", { name: /^Order list/ });
  const outstanding = page.getByRole("button", { name: /^Outstanding/ });
  await expect(outstanding).toContainText("$5.00");
  if (info.project.name === "desktop") {
    await expect(orderList).toContainText("2");
    await orderList.click();
    await expect(list).toContainText("Ready sign");
    await choose(page, "Production status", "Cancelled");
    await expect(list).toContainText("Cancelled sign");
    await expect(list).not.toContainText("Ready sign");
    await expect(outstanding).toContainText("$0.00");
    await page.getByRole("button", { name: "Kanban" }).click();
  } else {
    await expect(orderList).toHaveCount(0);
    await page.getByRole("button", { name: "Filters and sort" }).click();
  }
  const board = page.getByRole("region", { name: "Order board" });
  await expect(board.getByRole("region")).toHaveCount(5);
  await expect(board.getByRole("article")).toHaveCount(1);
  await expect(board).toContainText("Ready sign");
  await expect(page.getByLabel("Production status")).toHaveText(
    "All active stages",
  );
  await page.getByLabel("Production status").click();
  await expect(
    page.getByRole("menuitemradio", { name: "Awaiting Printing" }),
  ).toBeVisible();
  for (const name of ["Shipped / Picked Up", "Cancelled"])
    await expect(page.getByRole("menuitemradio", { name })).toHaveCount(0);
  await page.keyboard.press("Escape");
  if (info.project.name === "desktop") {
    for (const width of [320, 600, 768, 1024, 1170, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      const layout = await board.evaluate((el) => ({
        fits:
          el.scrollWidth <= el.clientWidth &&
          document.documentElement.scrollWidth <= innerWidth,
        rows: new Set(
          Array.from(el.children, (lane) => lane.getBoundingClientRect().top),
        ).size,
      }));
      expect(layout.fits, String(width)).toBe(true);
      if (width >= 1024) expect(layout.rows, String(width)).toBe(1);
      if (width === 1024)
        await page.screenshot({
          path: info.outputPath("compact.png"),
          fullPage: true,
          scale: "css",
        });
    }
  }
  await board.getByRole("button", { name: /Move NP-/ }).click();
  await choose(page, "Stage", "Shipped / Picked Up");
  await expect(page.getByRole("dialog")).toContainText("Awaiting payment");
  await page.getByRole("button", { name: "Confirm move" }).click();
  await expect(board.getByRole("article")).toHaveCount(0);
  await expect(board.getByRole("region")).toHaveCount(5);
  const waiting = page.getByRole("region", { name: "Awaiting payment" });
  await expect(waiting).toContainText("Ready sign");
  await expect(waiting).toContainText("Picked up");
  await expect(outstanding).toContainText("$5.00");
  await choose(page, "Production status", "Awaiting payment");
  await expect(waiting.getByRole("article")).toHaveCount(1);
  await waiting.getByRole("link").click();
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.getByRole("button", { name: "Use balance $5.00" }).click();
  await page.getByRole("button", { name: "Save payment" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Orders", exact: true })
    .click();
  await expect(board).toBeVisible();
  await expect(waiting).toHaveCount(0);
  if (info.project.name === "desktop") {
    await orderList.click();
    await expect(list).toContainText("Cancelled sign");
    await expect(list).not.toContainText("Ready sign");
    await expect(orderList).toContainText("1");
  } else {
    await expect(list).toHaveCount(0);
    await expect(board).not.toContainText("Cancelled sign");
  }
  await expect(outstanding).toContainText("$0.00");
  const menu = page.getByRole("button", { name: "Toggle menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Completed", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/completed$/);
  const completed = page.getByRole("region", { name: "Completed orders" });
  await expect(completed).toContainText("Ready sign");
  await expect(completed).toContainText("Picked up");
  await expect(completed).toContainText("$5.00");
  await expect(completed).not.toContainText("Cancelled sign");
});
