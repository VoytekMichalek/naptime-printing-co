import { choose } from "./fixtures";
import { test, expect, session, testImage } from "./fixtures";
test("maker creates a multi-item order, approves a draft, records money and fulfilment", async ({
  page,
}, testInfo) => {
  await session(page);
  await page.goto("/admin/customers");
  await page.getByRole("button", { name: "Add customer", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Studio Test Customer");
  await page
    .getByLabel("Email (optional)")
    .fill("studio-customer@example.test");
  await page.getByRole("button", { name: "Save customer" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.goto("/admin/orders/new");
  await choose(
    page,
    "Customer",
    "Studio Test Customer · studio-customer@example.test",
  );
  await page
    .getByLabel("Description", { exact: true })
    .fill("Bubble letters test item");
  await page.getByLabel("Quantity", { exact: true }).fill("2");
  await page.getByLabel("Agreed unit price (AUD)").fill("12.50");
  await page
    .getByLabel("Personalisation", { exact: true })
    .fill("Sam, pastel pink");
  await page.getByLabel("Requires vinyl cutting").check();
  await page.getByRole("button", { name: "Add another item" }).click();
  await page
    .getByLabel("Description", { exact: true })
    .nth(1)
    .fill("Custom test keyring");
  await page.getByLabel("Agreed unit price (AUD)").nth(1).fill("5");
  await page.getByRole("button", { name: "Save order", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /NP-\d+ · Studio Test Customer/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await choose(page, "File category", "Draft designs");
  await expect(page.getByLabel("Add an order file")).toHaveCount(0);
  await choose(page, "Belongs to", "Whole order");
  await page.getByLabel("Add an order file").setInputFiles({
    name: "draft.png",
    mimeType: "image/png",
    buffer: await testImage(),
  });
  await page.getByRole("button", { name: "Upload draft.png" }).click();
  await expect(page.getByText("Version 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  const progress = page.getByRole("navigation", { name: "Order progress" });
  async function checkSteps(count: number, active: string) {
    await expect(
      progress.locator('button[data-state="done"] svg.lucide-check'),
    ).toHaveCount(count);
    await expect(page.locator('.order-step[data-state="done"]')).toHaveCount(
      count,
    );
    const current = progress.locator('[aria-current="step"]');
    if (!active) {
      await expect(current).toHaveCount(0);
      return;
    }
    await expect(current).toHaveText(active);
    await expect(current.locator("span")).toHaveCSS(
      "background-color",
      "rgb(116, 80, 184)",
    );
    await expect(page.locator('.order-step[data-state="current"]')).toHaveCount(
      1,
    );
  }
  await checkSteps(1, "Approved");
  await choose(page, "Approved draft", "draft.png · v1");
  await page.getByLabel("Approval date").click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await page
    .getByLabel("Approval note / conversation reference")
    .fill("Approved in isolated test chat");
  await page.getByRole("button", { name: "Record approval" }).click();
  await expect(progress.getByRole("button")).toHaveCount(5);
  await checkSteps(2, "Printed");
  await page.getByRole("button", { name: "Mark printed for item 2" }).click();
  await expect(page.getByText("1 of 2 items printed")).toBeVisible();
  await checkSteps(2, "Printed");
  await page.getByRole("button", { name: "Mark printed for item 1" }).click();
  await expect(
    page.getByRole("button", { name: "Mark vinyl cut" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mark picked up" }),
  ).toHaveCount(0);
  await expect(page.locator("#step-4")).toContainText(
    "Bubble letters test item",
  );
  await expect(page.locator("#step-4")).not.toContainText(
    "Custom test keyring",
  );
  await checkSteps(3, "Vinyl cut");
  await page.getByRole("button", { name: "Mark vinyl cut" }).click();
  await checkSteps(4, "Shipped / Picked Up");
  await page.getByRole("button", { name: "Payments", exact: true }).click();
  await page.getByLabel("Amount (AUD)").fill("10");
  await page.getByLabel("Reference / note").fill("Test deposit");
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Test deposit", { exact: true })).toBeVisible();
  await expect(page.getByText("$20.00", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit order", exact: true }).click();
  await choose(page, "Fulfilment", "Postage");
  await page.getByLabel("Postage charge (AUD)").fill("8");
  await page
    .getByLabel("Private delivery address")
    .fill("Isolated test address");
  await page.getByLabel("Tracking details").fill("TEST-TRACKING");
  await page.getByRole("button", { name: "Save order", exact: true }).click();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page.getByLabel("Shipping date").click();
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: /^16 [A-Z]/ }).click();
  await page.getByRole("button", { name: "Mark shipped" }).click();
  await expect(page.getByText(/^Shipped 16\/\d{2}\/\d{4}$/)).toBeVisible();
  await checkSteps(5, "");
  await expect(page.getByText("TEST-TRACKING", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Total: $38.00 · Balance: $28.00", { exact: true }),
  ).toBeVisible();
  expect(
    await page.locator("body").evaluate((el) => el.scrollWidth <= innerWidth),
  ).toBe(true);
  await page.screenshot({
    path: ".local/studio-" + testInfo.project.name + ".png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(
    page.getByText("Test Maker", { exact: true }).last(),
  ).toBeVisible();
});
