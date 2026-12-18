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
  await page.goto("/admin/finances");
  await expect(page.getByRole("heading", { name: "Finances" })).toBeVisible();
  if (await button("Toggle menu").isVisible())
    await button("Toggle menu").click();
  await page.getByRole("link", { name: "Reports" }).click();
  await expect(page.getByText("No cash activity in this period")).toBeVisible();
  await seed(actor);
  await page.goto(period);
  const stats = page.locator(".stat-grid");
  await expect(stats).toContainText("$1,551.00");
  await expect(stats).toContainText("$2,845.00");
  await expect(stats).toContainText("$1,294.00");
  await expect(page.getByText("$38.00", { exact: true })).toBeVisible();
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
  await button("Compare periods").click();
  await choose(page, "Compare with", "Same dates last year");
  await expect(page.getByRole("dialog")).toContainText(
    "01/01/2023 – 30/06/2023",
  );
  await expect(page.getByRole("table")).toContainText("$1,551.00");
  await button("Close dialog").click();
  await button("Running net").click();
  await button("Previous interval").click();
  await expect(page.locator(".trend")).toContainText("$1,003.00");
  await page.getByRole("link", { name: "View transactions" }).click();
  await expect(page.getByLabel("To", { exact: true })).toHaveText("31/05/2024");
  await expect(page.getByRole("button", { name: /Cash profit/ })).toContainText(
    "$1,003.00",
  );
  await page.goBack();
  await page.getByRole("button", { name: /You owe suppliers/ }).click();
  await page.getByRole("link", { name: /Happy Printing/ }).click();
  await expect(page.getByLabel("Supplier", { exact: true })).toHaveValue(
    "Happy Printing",
  );
  await page.goBack();
  const download = page.waitForEvent("download");
  await button("Export CSV").click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain(
    "01/06/2024,30/06/2024,765.00,0.00,0.00,765.00,217.00,548.00,1551.00",
  );
  await button("Operations").click();
  await expect(stats).toContainText("35");
  await expect(stats).toContainText("32");
  await expect(
    page.getByText("3 orders in progress", { exact: false }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("operations");
  await page.getByRole("button", { name: /Printed, awaiting vinyl/ }).click();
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
