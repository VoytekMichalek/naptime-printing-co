import { expect, session, test } from "./fixtures";

test("the home-screen app launches Orders and keeps sign-in required", async ({
  page,
  browserName,
}) => {
  await page.goto("/admin/orders/new?view=kanban");
  const manifestUrl = await page
    .locator('link[rel="manifest"]')
    .evaluate((el: HTMLLinkElement) => el.href);
  const response = await page.request.get(manifestUrl);
  await expect(response).toBeOK();
  expect(response.headers()["content-type"]).toContain(
    "application/manifest+json",
  );
  const manifest = await response.json();
  expect(manifest).toMatchObject({
    name: "Naptime Studio",
    short_name: "Naptime",
    id: "/admin/",
    scope: "/admin/",
    start_url: "/admin/orders",
    display: "standalone",
  });
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: "192x192" }),
      expect.objectContaining({ sizes: "512x512" }),
      expect.objectContaining({ purpose: "maskable" }),
    ]),
  );
  const apple = page.locator('link[rel="apple-touch-icon"]');
  await expect(apple).toHaveAttribute("sizes", "180x180");
  for (const icon of [
    ...manifest.icons,
    { src: await apple.getAttribute("href"), sizes: "180x180" },
  ]) {
    const src = new URL(icon.src, manifestUrl);
    expect(src.pathname).toMatch(/^\/admin\/branding\//);
    expect(
      await page.evaluate(async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return image.naturalWidth + "x" + image.naturalHeight;
      }, src.href),
    ).toBe(icon.sizes);
  }
  if (browserName === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    const parsed = await cdp.send("Page.getAppManifest");
    expect(parsed.errors).toEqual([]);
    await cdp.detach();
  }
  await page.goto(manifest.start_url);
  await expect(
    page.getByRole("button", { name: "Sign in with a passkey" }),
  ).toBeVisible();
  expect((await page.request.get("/api/admin/orders")).status()).toBe(401);
  await session(page);
  await page.goto(manifest.start_url);
  await expect(
    page.getByRole("heading", { name: "Orders", exact: true }),
  ).toBeVisible();
});

test("the mobile menu explains installation and uses the native prompt when available", async ({
  page,
}, info) => {
  await session(page);
  await page.goto("/admin/orders");
  const install = page.getByRole("button", { name: "Add to Home Screen" });
  if (info.project.name === "desktop") {
    await expect(
      page.getByRole("link", { name: "Documentation" }),
    ).toBeVisible();
    await expect(install).toBeHidden();
    return;
  }
  await page.getByRole("button", { name: "Toggle menu" }).click();
  await install.click();
  const dialog = page.getByRole("dialog", { name: "Add to Home Screen" });
  await expect(dialog).toContainText("Safari");
  await expect(dialog).toContainText("Chrome");
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(dialog).toBeHidden();
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    window.dispatchEvent(
      Object.assign(event, { prompt: async () => ({ outcome: "accepted" }) }),
    );
  });
  await install.click();
  await expect(install).toBeHidden();
  await expect(page.getByRole("link", { name: "Documentation" })).toBeVisible();
});
