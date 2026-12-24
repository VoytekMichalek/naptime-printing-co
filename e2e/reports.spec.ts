import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test, expect, session, choose, database } from "./fixtures";

const period =
  "/admin/reports?range=Custom+dates&from=2024-01-01&to=2024-06-30";
async function seed(actorId: string) {
  const db = database();
  try {
    const client = await db.customer.create({
      data: { name: "Penny Roberts" },
    });
    const received = [28000, 41500, 31000, 49500, 58000, 76500];
    const costs = [19500, 12900, 35000, 22800, 17500, 21700];
    const jobs = [3, 5, 4, 6, 8, 9];
    for (let i = 0; i < 6; i++) {
      const date = "2024-0" + (i + 1);
      for (let j = 0; j < jobs[i]!; j++) {
        const open = i === 5 && j < 3;
        const amount =
          Math.floor(received[i]! / jobs[i]!) +
          (j === 0 ? received[i]! % jobs[i]! : 0);
        await db.order.create({
          data: {
            createdAt: new Date(date + "-01T03:00:00Z"),
            customerId: client.id,
            source: j % 2 ? "Instagram" : "Facebook",
            dueDate: date + "-06",
            stage: open
              ? ["Design", "Approved", "Printed"][j]
              : "Shipped / Picked Up",
            fulfilment: "pickup",
            fulfilmentDate: open ? null : date + (j === 3 ? "-08" : "-05"),
            items: {
              create: {
                description:
                  j % 3 === 0
                    ? "Santa board"
                    : j % 3 === 1
                      ? "Name sign"
                      : "Cake topper",
                quantity: 1,
                unitPriceCents: amount + (open ? 2500 : 0),
                position: 0,
                requiresVinyl: open,
              },
            },
            payments: {
              create: {
                kind: "payment",
                amountCents: amount,
                actorId,
                date: date + "-02",
                submissionId: randomUUID(),
              },
            },
          },
        });
      }
      await db.supplyOrder.create({
        data: {
          status: "Paid",
          orderedOn: date + "-01",
          paidOn: date + "-06",
          supplier: i % 2 ? "Maker Materials" : "Vinyl Warehouse",
          description: "Vinyl rolls",
          totalCents: costs[i],
          submissionId: randomUUID(),
        },
      });
    }
    await db.supplyOrder.create({
      data: {
        status: "Ordered",
        supplier: "Happy Printing",
        orderedOn: "2024-06-15",
        description: "Samples",
        totalCents: 3700,
        submissionId: randomUUID(),
      },
    });
  } finally {
    await db.$disconnect();
  }
}

test("trace cash, compare periods, export and open production orders", async ({
  page,
}, info) => {
  const actor = await session(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/admin/finances?view=expenses");
  await expect(page).toHaveURL(/\/admin\/transactions\?view=expenses$/);
  await expect(page.getByLabel("Transaction view")).toHaveText("Expenses");
  await expect(
    page.getByRole("heading", { name: "Transactions" }),
  ).toBeVisible();
  if (await button("Toggle menu").isVisible())
    await button("Toggle menu").click();
  await page.getByRole("link", { name: "Reports" }).click();
  await expect(page.getByText("No cash activity in this period")).toBeVisible();
  await seed(actor);
  await page.goto(period);
  const stats = page.locator(".stat-grid");
  await expect(stats).toContainText("$1,514.00");
  await expect(stats).toContainText("$2,845.00");
  await expect(stats).toContainText("$1,331.00");
  await expect(page.locator(".balance-total")).toContainText("$75.00");
  await expect(
    page.getByText(/Corrections|You owe suppliers|Net if settled/),
  ).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  const shot = async (label: string) => {
    for (const name of ["Cash flow", "Operations"]) {
      expect(
        await button(name).evaluate((el) => {
          const words = document.createRange();
          words.selectNodeContents(el.lastChild!);
          return words.getClientRects().length;
        }),
      ).toBe(1);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
    await page.screenshot({
      path: ".local/" + label + "-" + info.project.name + ".png",
      fullPage: true,
      scale: "css",
    });
  };
  await shot("cash");
  await button("Table").click();
  const cashTable = page.getByRole("table", { name: "Cash flow by interval" });
  await expect(cashTable).toContainText("$1,514.00");
  await cashTable
    .getByRole("button", { name: "01/06/2024 – 30/06/2024" })
    .click();
  await expect(page.locator(".plot-values")).toContainText("$511.00");
  await stats.getByRole("link", { name: /Expenses/ }).click();
  await expect(page.getByLabel("Transaction view")).toHaveText("Expenses");
  await expect(page.getByLabel("From", { exact: true })).toHaveText(
    "01/01/2024",
  );
  await expect(page.locator(".finance-entries")).toContainText(
    "Maker Materials",
  );
  await page.goBack();
  await button("Compare periods").click();
  await choose(page, "Compare with", "Same dates last year");
  await expect(page.getByRole("dialog")).toContainText(
    "01/01/2023 – 30/06/2023",
  );
  await expect(page.getByRole("table")).toContainText("$1,514.00");
  await expect(page.getByRole("dialog")).not.toContainText("Corrections");
  await button("Close dialog").click();
  await button("Running net").click();
  await button("Previous interval").click();
  await expect(page.locator(".trend")).toContainText("$1,003.00");
  await page.getByRole("link", { name: "View transactions" }).click();
  await expect(page.getByLabel("To", { exact: true })).toHaveText("31/05/2024");
  await expect(
    page.getByRole("button", { name: /Net cash flow/ }),
  ).toContainText("$1,003.00");
  await page.goBack();
  const followUp = page.getByRole("region", { name: "Payment follow-up" });
  await followUp.getByRole("button", { name: /Unpaid/ }).click();
  await expect(followUp).toContainText("No unpaid orders.");
  await followUp.getByRole("button", { name: /Part paid/ }).click();
  await expect(followUp.getByRole("link")).toHaveCount(3);
  await page.getByRole("button", { name: /Happy Printing/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /Happy Printing/ })
    .click();
  await expect(page.getByLabel("Supplier", { exact: true })).toHaveValue(
    "Happy Printing",
  );
  await page.goBack();
  const download = page.waitForEvent("download");
  await button("Export CSV").click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain(
    "01/06/2024,30/06/2024,765.00,0.00,765.00,254.00,511.00,1514.00",
  );
  expect(csv).toContain("Supplies AUD,Postage AUD");
  expect(csv).not.toContain("Corrections");
  await button("Operations").click();
  await expect(stats).toContainText("35");
  await expect(stats).toContainText("32");
  await expect(
    page.getByText("3 orders in progress", { exact: false }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("operations");
  const queue = page.getByRole("region", { name: "Production deadlines" });
  await queue.getByRole("button", { name: /Overdue/ }).click();
  await expect(queue.getByRole("link")).toHaveCount(3);
  await button("Value").click();
  await expect(button("Value")).toHaveAttribute("aria-pressed", "true");
  await button("Table").click();
  await expect(
    page.getByRole("table", { name: "Order activity by interval" }),
  ).toContainText("01/03/2024");
  await button("Chart").click();
  await page.getByRole("button", { name: /Awaiting Vinyl/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /Penny Roberts/ })
    .click();
  await expect(
    page.getByRole("navigation", { name: "Order progress" }),
  ).toContainText("Vinyl cut");
  await page.goBack();
  await choose(page, "Report period", "This month");
  await expect(
    page.getByText("No orders opened or completed in this period"),
  ).toBeVisible();
  await page.goto(period.replace("2024-01-01", "2024-07-01"));
  await expect(page.getByRole("alert")).toContainText("Choose an end date");
});

test("settle a handed-over order from the live report while reviewing an earlier period", async ({
  page,
}) => {
  await session(page);
  const db = database();
  try {
    await db.order.create({
      data: {
        customer: { create: { name: "Erin Cove" } },
        source: "Other",
        stage: "Shipped / Picked Up",
        fulfilment: "pickup",
        createdAt: new Date("2024-05-03T02:00:00Z"),
        dueDate: "2024-05-10",
        fulfilmentDate: "2024-05-08",
        items: {
          create: {
            position: 0,
            quantity: 1,
            description: "Custom sign",
            unitPriceCents: 4950,
            printed: true,
          },
        },
      },
    });
  } finally {
    await db.$disconnect();
  }
  await page.goto(period + "&view=operations");
  const stats = page.locator(".stat-grid");
  const completed = stats.getByRole("button", { name: /Completed/ });
  await expect(completed).toContainText("0");
  await expect(stats).toContainText("100%");
  await expect(
    page.getByRole("region", { name: "Production deadlines" }),
  ).toContainText("Awaiting payment (1)");
  await page.getByRole("button", { name: "Cash flow", exact: true }).click();
  await page
    .getByRole("button", { name: /Record payment for Erin Cove/ })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Use balance $49.50" }).click();
  await dialog.getByRole("button", { name: "Save payment" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText("No customer balances to collect."),
  ).toBeVisible();
  await expect(page.getByText("No cash activity in this period")).toBeVisible();
  await page.getByRole("button", { name: "Operations", exact: true }).click();
  await expect(completed).toBeEnabled();
  await completed.click();
  await expect(dialog).toContainText("Erin Cove");
  await expect(dialog).toContainText("Picked up 08/05/2024");
  await page.goto("/admin/completed");
  await expect(
    page.getByRole("region", { name: "Completed orders" }),
  ).toContainText("Erin Cove");
});
