import { test, expect, session, database } from "./fixtures";

test("makers can record, correct and remove the actual cost after shipping", async ({
  page,
}, info) => {
  await session(page);
  await page.clock.setFixedTime(new Date("2026-12-20T02:00:00Z"));
  const db = database();
  const create = async (shipping: boolean) =>
    db.order.create({
      data: {
        customer: { create: { name: "Jordan Lee" } },
        source: "Other",
        stage: "Shipped / Picked Up",
        fulfilment: shipping ? "postage" : "pickup",
        fulfilmentDate: "2026-12-15",
        postageCents: shipping ? 1200 : 0,
        items: {
          create: {
            position: 0,
            quantity: 1,
            description: "Name sign",
            unitPriceCents: 4000,
            printed: true,
          },
        },
      },
    });
  const shipped = await create(true);
  const pickup = await create(false);
  await db.$disconnect();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/admin/orders/" + pickup.id);
  await expect(page.getByText(/Picked up 15\/12\/2026/)).toBeVisible();
  await expect(button("Add postage expense")).toHaveCount(0);
  await page.goto("/admin/orders/" + shipped.id);
  const total = page.getByText("Total: $52.00 · Balance: $52.00");
  await expect(total).toBeVisible();
  await button("Add postage expense").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Postage charged to customer · $12.00");
  const cost = dialog.getByLabel("Actual postage cost (AUD)");
  await expect(dialog.getByLabel("Paid on")).toHaveText("15/12/2026");
  await cost.fill("8.75");
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await page.screenshot({
    path: info.outputPath("postage.png"),
    scale: "css",
    animations: "disabled",
  });
  await button("Save expense").click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Postage expense · $8.75")).toBeVisible();
  await page.reload();
  await expect(total).toBeVisible();
  await button("Edit postage expense").click();
  await expect(cost).toHaveValue("8.75");
  await cost.fill("10.25");
  await dialog.getByLabel("Paid on").click();
  await button("14 December 2026").click();
  await expect(dialog.getByLabel("Paid on")).toHaveText("14/12/2026");
  await button("Save expense").click();
  await expect(page.getByText("Postage expense · $10.25")).toBeVisible();
  await expect(total).toBeVisible();
  await page.goto("/admin/finances");
  const expenses = page.getByRole("button", { name: /^Expenses/ });
  await expect(expenses).toContainText("$10.25");
  await expenses.click();
  const entry = page.getByRole("link", { name: /Postage/ });
  await expect(entry).toContainText("NP-00001");
  await entry.click();
  await expect(page).toHaveURL("/admin/orders/" + shipped.id);
  await page.goto(
    "/admin/reports?range=Custom+dates&from=2026-12-14&to=2026-12-14",
  );
  await page.getByRole("button", { name: /^Postage/ }).click();
  const purchase = dialog.getByRole("link", { name: /Postage · NP-00001/ });
  await expect(purchase).toContainText("$10.25");
  await purchase.click();
  await expect(page).toHaveURL("/admin/orders/" + shipped.id);
  await button("Edit postage expense").click();
  await button("Remove expense").click();
  await button("Keep expense").click();
  await expect(cost).toHaveValue("10.25");
  await button("Remove expense").click();
  await button("Confirm removal").click();
  await expect(button("Add postage expense")).toBeVisible();
  await expect(total).toBeVisible();
  await button("History").click();
  await expect(
    page.getByText("Updated to $10.25 paid on 14/12/2026"),
  ).toBeVisible();
  await page.goto("/admin/finances");
  await expect(expenses).toContainText("$0.00");
  await expect(entry).toHaveCount(0);
});
