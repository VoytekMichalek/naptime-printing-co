import { test, expect, session, choose, testImage } from "./fixtures";

test("an enquiry, approved design and printed photos stay with one customer and order", async ({
  page,
}) => {
  await session(page);
  await page.goto("/admin/customers");
  await page.getByRole("button", { name: "Add customer" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Enquiry Fixture");
  await page.getByLabel("Phone").fill("0400 000 123");
  await page.getByRole("button", { name: "Save customer" }).click();
  await page.getByRole("link", { name: /Enquiry Fixture/ }).click();
  await expect(page.getByRole("link", { name: "0400 000 123" })).toBeVisible();
  await page.getByRole("link", { name: "New order" }).click();
  await expect(page.getByLabel("Customer", { exact: true })).toContainText(
    "Enquiry Fixture",
  );
  await choose(page, "Order status", "Enquiry");
  await page
    .getByLabel("Description", { exact: true })
    .fill("A personalised gift please");
  await page.getByLabel("Due date", { exact: true }).click();
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: /^15 [A-Z]/ }).click();
  await expect(page.getByLabel("Due date", { exact: true })).toHaveText(
    /^15\/\d{2}\/\d{4}$/,
  );
  await page
    .getByLabel("Internal notes")
    .fill("Customer prefers a sage green finish");
  await page.getByRole("button", { name: "Save order" }).click();
  await expect(
    page.locator("header").getByText("Enquiry", { exact: true }),
  ).toBeVisible();
  const path = page.url();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Orders", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Show search" })).toBeVisible();
  await choose(page, "Production status", "Enquiry");
  await expect(page.getByText("1 matching order")).toBeVisible();
  await page.getByText("Enquiry Fixture").click();
  await expect(page).toHaveURL(path);
  await page.getByRole("button", { name: "Start design" }).click();
  const file = {
    name: "approved.png",
    mimeType: "image/png",
    buffer: await testImage(),
  };
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Upload approved draft" }).click();
  await (await chooser).setFiles(file);
  await expect(page.getByRole("dialog").getByRole("img")).toHaveJSProperty(
    "naturalWidth",
    600,
  );
  await page.getByRole("button", { name: "Save approved draft" }).click();
  await expect(
    page.getByRole("button", { name: "Replace approved draft" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Mark printed" }).click();
  await page.getByRole("button", { name: "Mark picked up" }).click();
  await expect(
    page.locator("header").getByText("Shipped / Picked Up", { exact: true }),
  ).toBeVisible();
  const finished = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add post-print photos" }).click();
  await (
    await finished
  ).setFiles([
    { ...file, name: "one.png" },
    { ...file, name: "two.png" },
  ]);
  await expect(page.locator("#step-3 img")).toHaveCount(2);
  await page.reload();
  await expect(
    page.locator("#step-3").getByText("Printed", { exact: true }),
  ).toHaveCount(2);
  await expect(
    page.locator("#step-2").getByText("Approved", { exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByText("Customer prefers a sage green finish"),
  ).toBeVisible();
  await page.getByRole("link", { name: /Enquiry Fixture/ }).click();
  await expect(
    page.getByRole("heading", { name: "Order history (1)" }),
  ).toBeVisible();
  await expect(page.getByText("Printed → Shipped / Picked Up")).toBeVisible();
  await expect(page.getByText(/Customer approval confirmed/)).toBeVisible();
  await page.getByRole("link", { name: /A personalised gift/ }).click();
  await expect(page).toHaveURL(path);
});
