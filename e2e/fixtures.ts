import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";
const require = createRequire(
  new URL("../apps/api/package.json", import.meta.url),
);
export const environment = () =>
  JSON.parse(readFileSync(".local/test-env.json", "utf8"));
export function database() {
  const env = environment();
  if (!env.DATABASE_URL.endsWith("/naptime_test"))
    throw new Error("Unsafe test database");
  const { PrismaClient } = require("@prisma/client");
  return new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
}
export const test = base.extend({
  page: async ({ page }, use) => {
    const db = database();
    await db.$executeRawUnsafe(
      'TRUNCATE "OrderSource", "SupplyOrder", "Activity", "Payment", "Asset", "OrderItem", "Order", "Enquiry", "Customer", "Product", "Publication", "AuditEvent", "RegistrationGrant", "Passkey", "Session", "AuthAccount", "Verification", "User", "Setup" RESTART IDENTITY CASCADE',
    );
    await db.$disconnect();
    if (process.env.CRM_ONLY !== "1")
      await page.request.post("/internal/revalidate", {
        headers: {
          Authorization: "Bearer " + environment().REVALIDATION_SECRET,
        },
        data: { revision: 1 },
      });
    await use(page);
  },
});
export { expect };
export function receipt(actorId: string, amountCents: number, date: string) {
  return {
    create: {
      actorId,
      date,
      amountCents,
      kind: "payment",
      submissionId: randomUUID(),
    },
  };
}
export async function session(page: Page) {
  const db = database();
  const id = randomUUID(),
    token = randomUUID();
  await db.user.create({
    data: {
      id,
      name: "Test Maker",
      email: randomUUID() + "@example.test",
      role: "admin",
      state: "active",
    },
  });
  await db.setup.create({ data: { id: 1, completedAt: new Date() } });
  await db.session.create({
    data: {
      id: randomUUID(),
      userId: id,
      token,
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  await db.$disconnect();
  const { makeSignature } = await import(
    "../apps/api/node_modules/better-auth/dist/crypto/index.mjs"
  );
  await page.context().addCookies([
    {
      name: "naptime.session_token",
      value: encodeURIComponent(
        token +
          "." +
          (await makeSignature(token, environment().BETTER_AUTH_SECRET)),
      ),
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  return id;
}
export async function testImage(width = 600, height = 450) {
  return require("sharp")({
    create: { width, height, channels: 3, background: "#d6b3ca" },
  })
    .png()
    .toBuffer();
}

export async function choose(page: Page, field: string, label: string) {
  const toggle = page.getByRole("button", { name: "Filters and sort" });
  if (
    [
      "Production status",
      "Payment status",
      "Due date filter",
      "Completed date filter",
      "Fulfilment",
      "Sort orders",
    ].includes(field) &&
    (await toggle.isVisible()) &&
    (await toggle.getAttribute("aria-expanded")) === "false"
  )
    await toggle.click();
  await page.getByLabel(field, { exact: true }).click();
  await page.getByRole("menuitemradio", { name: label, exact: true }).click();
}
