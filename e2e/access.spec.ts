import { choose } from "./fixtures";
import { test, expect, environment, database } from "./fixtures";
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
  await context.clearCookies();
  await cdp.send("WebAuthn.removeVirtualAuthenticator", spare);
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options });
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
});
