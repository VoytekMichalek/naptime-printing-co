import { existsSync, readFileSync } from "node:fs";
import { choose, test, expect, environment, database } from "./fixtures";
import { timestamp } from "../apps/web/src/lib/dates";
test("passkey bootstrap, invitation, spare key, last-key protection and sign-in", async ({
  page,
  context,
}) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const options = {
    protocol: "ctap2" as const,
    transport: "internal" as const,
    hasResidentKey: true,
    hasUserVerification: true,
    isUserVerified: true,
    automaticPresenceSimulation: true,
  };
  const first = await cdp.send("WebAuthn.addVirtualAuthenticator", { options });
  const bootstrap = () =>
    page.request.post("/api/access/bootstrap", {
      headers: { Origin: "http://localhost:3019" },
      data: {
        name: "Test Maker",
        email: "maker@example.test",
        token: environment().FIRST_USER_TOKEN,
      },
    });
  // Leave the first passkey request unfinished, then retry through the UI.
  expect((await bootstrap()).status()).toBe(200);
  await page.goto("/admin/");
  await page
    .getByRole("button", { name: "Set up the first administrator" })
    .click();
  await page.getByLabel("Your name").fill("Test Maker");
  await page.getByLabel("Email", { exact: true }).fill("maker@example.test");
  await page.getByLabel("Setup token").fill(environment().FIRST_USER_TOKEN);
  await page.route(
    "**/api/auth/passkey/verify-registration",
    async (route) => {
      const responses = await Promise.all([route.fetch(), route.fetch()]);
      expect(responses.filter((r) => r.ok())).toHaveLength(1);
      await route.fulfill({ response: responses.find((r) => r.ok())! });
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Continue with a passkey" }).click();
  await expect(
    page.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
  expect((await bootstrap()).status()).toBe(409);
  if (existsSync("build-info.json")) {
    const info = JSON.parse(readFileSync("build-info.json", "utf8"));
    await page.goto("/admin/system");
    for (const [label, value] of [
      ["Version", info.version],
      ["Release Tag", info.tag],
      ["Build Commit", info.commit],
      ["Build Time", timestamp(info.builtAt)],
    ]) {
      const field = page
        .locator(".system-details > div")
        .filter({ hasText: label });
      await expect(field.locator("dd")).toHaveText(value);
    }
  }
  await page.goto("/admin/account");
  await cdp.send("WebAuthn.removeVirtualAuthenticator", first);
  const spare = await cdp.send("WebAuthn.addVirtualAuthenticator", { options });
  await page.getByLabel("Name your new passkey").fill("Spare device");
  await page.getByRole("button", { name: "Add passkey", exact: true }).click();
  await expect(page.getByText("Spare device", { exact: true })).toBeVisible();
  const row = page.locator("li").filter({ hasText: "Spare device" });
  await row.getByRole("button", { name: "Remove", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove passkey", exact: true })
    .click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove passkey", exact: true })
    .click();
  await expect(
    page.getByText("Add a replacement passkey before removing your last one."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.goto("/admin/users");
  await page.getByRole("button", { name: "Invite someone" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Second Maker");
  await page.getByLabel("Email", { exact: true }).fill("second@example.test");
  await choose(page, "Role", "Administrator — studio and users");
  await page.getByRole("button", { name: "Create invitation" }).click();
  const link = page.getByLabel("Private invitation link");
  await expect(link).toBeVisible();
  const url = await link.inputValue();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy invitation" }).click();
  await expect(
    page.getByText("Invitation copied", { exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  await context.clearCookies();
  await cdp.send("WebAuthn.removeVirtualAuthenticator", spare);
  const second = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options,
  });
  await page.goto(url);
  await page
    .getByRole("button", { name: "Create passkey", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
  const used = await page.request.post("/api/access/exchange", {
    headers: { Origin: "http://localhost:3019" },
    data: { token: url.split("#")[1] },
  });
  expect(used.status()).toBe(401);
  await page.goto("/admin/users");
  const person = page
    .getByRole("row")
    .filter({ hasText: "maker@example.test" });
  await expect(person).toContainText("Test Maker");
  await expect(person).toContainText("admin");
  await expect(person).toContainText("active");
  for (const action of ["Remove", "Reset access"]) {
    await person.getByRole("button", { name: action, exact: true }).click();
    await expect(page.getByRole("dialog")).toContainText("revoked");
    await page.getByRole("button", { name: "Close dialog" }).click();
  }
  const db = database();
  expect(
    await db.user.count({ where: { state: "active", role: "admin" } }),
  ).toBe(2);
  await person
    .getByRole("button", { name: "Reset access", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm" })
    .click();
  await expect(link).toBeVisible();
  const replacement = await link.inputValue();
  expect(replacement).not.toBe(url);
  const original = await db.user.findUniqueOrThrow({
    where: { email: "maker@example.test" },
  });
  expect(original.state).toBe("recovering");
  expect(await db.passkey.count({ where: { userId: original.id } })).toBe(0);
  expect(await db.session.count({ where: { userId: original.id } })).toBe(0);
  await page.getByRole("button", { name: "Close dialog" }).click();
  await db.$disconnect();
  if (await page.getByRole("button", { name: "Toggle menu" }).isVisible())
    await page.getByRole("button", { name: "Toggle menu" }).click();
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign in with a passkey" }),
  ).toBeVisible();
  expect((await page.request.get("/api/admin/orders")).status()).toBe(401);
  await page.getByRole("button", { name: "Sign in with a passkey" }).click();
  await expect(
    page.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
  await context.clearCookies();
  await cdp.send("WebAuthn.removeVirtualAuthenticator", second);
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options });
  await page.goto(replacement);
  await page
    .getByRole("button", { name: "Create passkey", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
});
