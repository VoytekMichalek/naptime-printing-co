import { randomUUID } from "node:crypto";
import { test, expect, choose, session, database } from "./fixtures";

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
  await page.getByRole("link", { name: "Transactions", exact: true }).click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Record payment").click();
  await page.getByRole("button", { name: /Sophie Matthews/ }).click();
  await button("Use balance $84.00").click();
  await page.getByLabel("Payment reference (optional)").fill("Bank transfer");
  await button("Save payment").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const profit = page.getByRole("button", { name: /Net cash flow/ });
  await expect(profit).toContainText("$84.00");
  const search = page.getByRole("searchbox", { name: "Search transactions" });
  await search.fill("no results");
  await expect(page.getByText("No matching entries.")).toBeVisible();
  await button("Add purchase").click();
  await page.getByLabel("Supplier", { exact: true }).fill("Maker Materials");
  await page.getByLabel("Supplies", { exact: true }).fill("Two rolls of vinyl");
  await page.getByLabel("Amount paid (AUD)").fill("25.25");
  await expect(page.getByLabel("Supply status")).toHaveCount(0);
  await expect(page.getByLabel("Purchase date", { exact: true })).toHaveText(
    /^\d{2}\/\d{2}\/\d{4}$/,
  );
  await button("Save purchase").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(profit).toContainText("$58.75");
  await expect(page.getByRole("button", { name: /Expenses/ })).toContainText(
    "$25.25",
  );
  await expect(page.getByText("Unpaid supplies")).toHaveCount(0);
  await expect(search).toHaveValue("");
  await page.getByRole("button", { name: /Maker Materials/ }).click();
  await page.getByLabel(/Cancelled purchase/).check();
  await button("Save purchase").click();
  await expect(profit).toContainText("$84.00");
  await page.getByRole("button", { name: /Maker Materials/ }).click();
  await page.getByLabel(/Cancelled purchase/).uncheck();
  await button("Save purchase").click();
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
  await button("Add purchase").click();
  await button("Close dialog").click();
  await expect(page.locator(".finance-entries h3")).toContainText("Net $58.75");
  await search.fill("vinyl");
  await expect(page.getByText("1 match · Net -$25.25")).toBeVisible();
  await expect(page.getByRole("link", { name: /Sophie Matthews/ })).toHaveCount(
    0,
  );
  await button("Clear search").click();
  await expect(profit).toHaveAttribute("aria-pressed", "true");
  await choose(page, "Transaction period", "Last month");
  await expect(profit).toContainText("$0.00");
  await expect(page.getByText("Maker Materials")).toHaveCount(0);
  await choose(page, "Transaction period", "Custom dates");
  await page.getByLabel("From", { exact: true }).click();
  await button("Today").click();
  await expect(profit).toContainText("$58.75");
  await page.getByRole("link", { name: /Sophie Matthews/ }).click();
  await expect(
    page.getByRole("heading", { name: "Payments & balance" }),
  ).toBeVisible();
  await expect(page.getByText("Bank transfer", { exact: true })).toBeVisible();
});

test("cash search includes activity older than the most recent fourteen dates", async ({
  page,
}) => {
  await session(page);
  const db = database();
  try {
    await db.supplyOrder.createMany({
      data: Array.from({ length: 15 }, (_, index) => {
        const date = "2024-02-" + String(index + 1).padStart(2, "0");
        return {
          supplier: index ? "Recent supplier" : "Old supplier",
          description: "Materials",
          orderedOn: date,
          paidOn: date,
          status: "Paid",
          totalCents: 1275,
          submissionId: randomUUID(),
        };
      }),
    });
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/transactions");
  const older = page.getByRole("button", { name: "Show older entries" });
  const first = page.getByRole("button", { name: /Old supplier/ });
  await expect(older).toBeVisible();
  await expect(first).toHaveCount(0);
  await page
    .getByRole("searchbox", { name: "Search transactions" })
    .fill("01/02/2024");
  await expect(first).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await older.click();
  await expect(first).toBeVisible();
  await expect(older).toHaveCount(0);
});
