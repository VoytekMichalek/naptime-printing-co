import { test, expect, choose, session } from "./fixtures";

test("customer receipts and supplies reconcile once, and a payment links back to its order", async ({
  page,
}, info) => {
  await session(page);
  const post = async (endpoint: string, data: Record<string, unknown>) => {
    const result = await page.request.post("/api/admin/" + endpoint, {
      headers: { Origin: "http://localhost:3019" },
      data,
    });
    expect(result.ok()).toBeTruthy();
    return result.json();
  };
  const customer = await post("customers", { name: "Sophie Matthews" });
  await post("orders", {
    customerId: customer.id,
    source: "Instagram",
    items: [{ description: "Santa Board", quantity: 2, unitPriceCents: 4200 }],
    fulfilment: "pickup",
  });
  await page.goto("/admin/orders");
  await expect(
    page.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
  const toggle = page.getByRole("button", { name: "Toggle menu" });
  if (await toggle.isVisible()) await toggle.click();
  await page.getByRole("link", { name: "Finances", exact: true }).click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Record payment").click();
  await page.getByRole("button", { name: /Sophie Matthews/ }).click();
  await button("Use balance $84.00").click();
  await page.getByLabel("Payment reference (optional)").fill("Bank transfer");
  await button("Save payment").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const profit = page.getByRole("button", { name: /Cash profit/ });
  await expect(profit).toContainText("$84.00");
  await button("Supply order").click();
  await page.getByLabel("Supplier", { exact: true }).fill("Maker Materials");
  await page.getByLabel("Supplies", { exact: true }).fill("Two rolls of vinyl");
  await page.getByLabel("Order total (AUD)").fill("25.25");
  await button("Save supply order").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    page.getByRole("button", { name: /Unpaid supplies/ }),
  ).toContainText("$25.25");
  await expect(profit).toContainText("$84.00");
  await page.getByRole("button", { name: /Maker Materials/ }).click();
  await choose(page, "Supply status", "Paid");
  await expect(page.getByLabel("Paid on", { exact: true })).toHaveText(
    /^\d{2}\/\d{2}\/\d{4}$/,
  );
  await button("Save supply order").click();
  await expect(profit).toContainText("$58.75");
  await page.reload();
  await expect(profit).toContainText("$58.75");
  await expect(
    page.getByRole("link", { name: /Sophie Matthews/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Maker Materials/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: ".local/finances-" + info.project.name + ".png",
    scale: "css",
    fullPage: true,
  });
  await button("Supply order").click();
  await button("Close dialog").click();
  await expect(profit).toHaveAttribute("aria-pressed", "true");
  await choose(page, "Finance period", "Last month");
  await expect(profit).toContainText("$0.00");
  await expect(page.getByText("Maker Materials")).toHaveCount(0);
  await choose(page, "Finance period", "Custom dates");
  await page.getByLabel("From", { exact: true }).click();
  await button("Today").click();
  await expect(profit).toContainText("$58.75");
  await page.getByRole("link", { name: /Sophie Matthews/ }).click();
  await expect(
    page.getByRole("heading", { name: "Payments & balance" }),
  ).toBeVisible();
  await expect(page.getByText("Bank transfer", { exact: true })).toBeVisible();
});
