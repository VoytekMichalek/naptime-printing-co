import { test, expect, session, testImage } from "./fixtures";
test("published product renders, enquires, refreshes and genuinely disappears when unpublished", async ({
  page,
}) => {
  await session(page);
  const headers = { Origin: "http://localhost:3019" };
  const product = await (
    await page.request.post("/api/admin/products", {
      headers,
      data: {
        name: "Fixture bubble letters",
        slug: "fixture-bubble-letters",
        category: "Letters",
        description:
          "A clearly labelled isolated test fixture for personalised letters.",
      },
    })
  ).json();
  const image = await testImage();
  expect(
    (
      await page.request.post(
        `/api/admin/products/${product.id}/files?version=1&alt=Pink%20test%20fixture`,
        {
          headers,
          multipart: {
            file: { name: "fixture.png", mimeType: "image/png", buffer: image },
          },
        },
      )
    ).status(),
  ).toBe(201);
  expect(
    (
      await page.request.put("/api/admin/products/" + product.id, {
        headers,
        data: { ...product, version: 2, status: "published" },
      })
    ).status(),
  ).toBe(200);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Fixture bubble letters" }),
  ).toBeVisible();
  expect(
    await page.locator("body").evaluate((el) => el.scrollWidth <= innerWidth),
  ).toBe(true);
  await page
    .getByRole("link")
    .filter({
      has: page.getByRole("heading", { name: "Fixture bubble letters" }),
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Fixture bubble letters" }),
  ).toBeVisible();
  const response = await page.request.get("/products/fixture-bubble-letters");
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain(
    "A clearly labelled isolated test fixture",
  );
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    "http://localhost:3019/products/fixture-bubble-letters",
  );
  expect((await page.request.get("/sitemap.xml")).status()).toBe(200);
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain(
    "/products/fixture-bubble-letters",
  );
  expect((await page.request.get("/products/never-existed")).status()).toBe(
    404,
  );
  await page
    .getByRole("link", { name: "Send an enquiry", exact: true })
    .click();
  await page.getByLabel("Your name").fill("Test Visitor");
  await page.getByLabel("Email address").fill("visitor@example.test");
  await page
    .getByLabel("Personalisation details")
    .fill("Please personalise the letters with the name Sam.");
  await page.getByRole("button", { name: "Send enquiry", exact: true }).click();
  await expect(page.getByText(/EN-\d+/)).toBeVisible();
  const current = await (
    await page.request.get("/api/admin/products/" + product.id)
  ).json();
  expect(
    (
      await page.request.put("/api/admin/products/" + product.id, {
        headers,
        data: { ...current, status: "draft" },
      })
    ).status(),
  ).toBe(200);
  await expect
    .poll(async () => {
      const response = await page.request.get("/");
      return (await response.text()).includes("Fixture bubble letters");
    })
    .toBe(false);
  expect(
    (await page.request.get("/products/fixture-bubble-letters")).status(),
  ).toBe(404);
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain(
    "/products/fixture-bubble-letters",
  );
});
test("public links, enquiry validation, keyboard navigation and private routing", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  for (const path of [
    "/",
    "/who-am-i",
    "/enquire",
    "/robots.txt",
    "/sitemap.xml",
  ])
    expect((await page.request.get(path)).status()).toBe(200);
  await page.goto("/enquire");
  await page.getByRole("button", { name: "Send enquiry", exact: true }).click();
  await expect(page.getByLabel("Your name")).toBeFocused();
  expect((await page.request.get("/api/admin/orders")).status()).toBe(401);
  await page.goto("/admin/orders");
  await expect(
    page.getByRole("button", { name: "Sign in with a passkey" }),
  ).toBeVisible();
});
