import { choose } from "./fixtures";
import { test, expect, session, testImage } from "./fixtures";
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
  await expect(
    page.locator("table").getByText("Charlie Example"),
  ).toBeVisible();
  await expect(page.getByLabel("2 notes")).toBeVisible();
  await expect(page.getByLabel("2 photos")).toBeVisible();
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
  await page.locator("table").getByText("Charlie Example").click();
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
    page.locator("header").getByText("Shipped / Picked Up", { exact: true }),
  ).toBeVisible();
});
