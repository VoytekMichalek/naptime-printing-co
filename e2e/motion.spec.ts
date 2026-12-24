import { test, expect, database, session } from "./fixtures";

test("transitions follow screen changes, respect reduced motion and leave filters in place", async ({
  page,
}) => {
  await session(page);
  const db = database();
  try {
    await db.order.create({
      data: {
        customer: { create: { name: "Casey Lee" } },
        source: "Other",
        fulfilment: "postage",
        items: {
          create: {
            position: 0,
            quantity: 1,
            description: "Print",
            unitPriceCents: 1000,
          },
        },
      },
    });
  } finally {
    await db.$disconnect();
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/admin/orders");
  const screen = page.locator(".studio-content");
  const card = page.getByRole("link", { name: /Casey Lee/ });
  await expect(card).toBeVisible();
  await expect(screen).toHaveCSS("animation-name", "studio-arrive");
  await page.getByRole("button", { name: "Show search" }).click();
  const search = page.getByPlaceholder(/Search orders/);
  await search.fill("Casey");
  await page.getByLabel("Sort Kanban").selectOption("manual");
  await expect(search).toHaveValue("Casey");
  await card.click();
  await expect(page.getByRole("heading", { name: /Casey Lee/ })).toBeVisible();
  await expect(screen).toHaveCSS("animation-name", "studio-arrive");
  const history = page.getByRole("button", { name: "History", exact: true });
  const section = page.locator(".order-sections + *");
  await history.click();
  await expect(section).toContainText("Order history");
  await expect(section).toHaveCSS("animation-name", "studio-fade");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(section).toHaveCSS("animation-name", "none");
  await page.getByRole("button", { name: "Add postage expense" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("animation-name", "none");
  await page.keyboard.press("Escape");
  await page
    .getByRole("navigation", { name: "Order navigation" })
    .getByRole("link")
    .click();
  await expect(card).toBeVisible();
  await expect(screen).toHaveCSS("animation-name", "none");
});
