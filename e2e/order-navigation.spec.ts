import { database, expect, session, test } from "./fixtures";

test("order navigation stays within reach below the header on long orders", async ({
  page,
}, info) => {
  await session(page);
  const db = database();
  try {
    await db.order.create({
      data: {
        customer: { create: { name: "Casey Lee" } },
        source: "Other",
        fulfilment: "pickup",
        items: {
          create: Array.from({ length: 14 }, (_, position) => ({
            position,
            description: "Name sign " + (position + 1),
            quantity: 1,
            unitPriceCents: 1500,
          })),
        },
      },
    });
  } finally {
    await db.$disconnect();
  }
  const nav = page.getByRole("navigation", { name: "Order navigation" });
  const orders = nav.getByRole("link", { name: "Orders", exact: true });
  const save = page.getByRole("button", { name: "Save order" });
  async function checkReturn(screen: "detail" | "form") {
    await expect(orders).toBeVisible();
    await expect(nav.getByRole("link")).toHaveCount(1);
    await expect(nav.getByRole("button")).toHaveCount(0);
    if (screen === "form") {
      await expect(save).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(save).not.toBeInViewport();
    }
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100);
    if (screen === "form") {
      await expect(save).toBeInViewport({ ratio: 1 });
    }
    await expect(orders).toBeInViewport({ ratio: 1 });
    expect(
      await nav.evaluate((el) => {
        const header = document.querySelector("header")!;
        return (
          el.getBoundingClientRect().top >=
          header.getBoundingClientRect().bottom
        );
      }),
    ).toBe(true);
    await orders.click();
    await expect(page).toHaveURL(/\/admin\/orders$/);
    await expect(
      page.getByRole("region", { name: "Order board" }),
    ).toContainText("Casey Lee");
  }

  await page.goto("/admin/orders?view=kanban");
  await page.getByRole("link", { name: /Casey Lee/ }).click();
  await expect(orders).toHaveAttribute("href", "/admin/orders");
  await page
    .getByRole("navigation", { name: "Order progress" })
    .getByRole("button")
    .first()
    .click();
  await expect(page.locator("#step-1")).toBeFocused();
  const top = await nav.evaluate((el) => el.getBoundingClientRect().bottom);
  expect(
    await page
      .locator("#step-1")
      .evaluate((el) => el.getBoundingClientRect().top),
  ).toBeGreaterThanOrEqual(top);
  await page.screenshot({
    path: info.outputPath("order-navigation.png"),
    scale: "css",
  });
  if (info.project.name !== "desktop") {
    await page.getByRole("button", { name: "Notes", exact: true }).click();
    await expect(page.locator("#order-notes")).toBeFocused();
    await expect(page.getByLabel("New note")).toBeInViewport();
  }
  await checkReturn("detail");
  await page.getByRole("link", { name: /Casey Lee/ }).click();
  await page.getByRole("button", { name: "Edit order" }).click();
  await checkReturn("form");
  await page.getByRole("link", { name: "New order" }).click();
  await checkReturn("form");
});
