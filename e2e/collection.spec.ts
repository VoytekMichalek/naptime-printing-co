import { test, expect, session, testImage } from "./fixtures";
test("six product cards, category filters and photo placeholders work on every screen", async ({
  page,
}, testInfo) => {
  await session(page);
  const headers = { Origin: "http://localhost:3019" };
  const entries = [
    ["Bubble letters (small)", "bubble-letters-small", "Bubble letters"],
    ["Bubble letters (large)", "bubble-letters-large", "Bubble letters"],
    ["Santa Board", "santa-board", "Boards"],
    ["First / Last Day Board", "first-last-day-board", "Boards"],
    ["Christmas baubles", "christmas-baubles", "Christmas"],
    ["Christmas Dog Baubles", "christmas-dog-baubles", "Christmas"],
  ];
  const photo = await testImage();
  for (const [sortOrder, [name, slug, category]] of entries.entries()) {
    const draft = await (
      await page.request.post("/api/admin/products", {
        headers,
        data: {
          name,
          slug,
          category,
          sortOrder,
          description: "An isolated example for the catalogue browser test.",
        },
      })
    ).json();
    if (sortOrder < 4)
      expect(
        (
          await page.request.post(
            `/api/admin/products/${draft.id}/files?version=1&alt=Catalogue%20test%20fixture`,
            {
              headers,
              multipart: {
                file: {
                  name: "fixture.png",
                  mimeType: "image/png",
                  buffer: photo,
                },
              },
            },
          )
        ).status(),
      ).toBe(201);
    expect(
      (
        await page.request.put(`/api/admin/products/${draft.id}`, {
          headers,
          data: {
            ...draft,
            version: sortOrder < 4 ? 2 : 1,
            status: "published",
          },
        })
      ).status(),
    ).toBe(200);
  }
  let copiedMessage = "";
  await page.exposeFunction("captureEnquiryMessage", (text: string) => {
    copiedMessage = text;
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) =>
          (
            window as unknown as {
              captureEnquiryMessage: (value: string) => Promise<void>;
            }
          ).captureEnquiryMessage(text),
      },
    });
  });
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Message on Instagram", exact: true }),
  ).toHaveAttribute("href", "https://ig.me/m/naptimeprintingco");
  await expect(
    page.getByRole("link", { name: "Message on Facebook", exact: true }),
  ).toHaveAttribute("href", "https://m.me/nicola.arratoon");
  await expect(page.locator(".product-card h3")).toHaveText(
    entries.map((x) => x[0]!),
  );
  await expect(page.locator(".product-photo .placeholder-note")).toHaveCount(2);
  await expect(page.locator(".brand-mark img").first()).toHaveAttribute(
    "src",
    "/images/naptime-instagram-logo.jpg",
  );
  await page.getByRole("button", { name: "Christmas", exact: true }).click();
  await expect(page.locator(".product-card h3")).toHaveText([
    "Christmas baubles",
    "Christmas Dog Baubles",
  ]);
  await page.getByRole("button", { name: "All prints", exact: true }).click();
  await expect(page.locator(".product-card")).toHaveCount(6);
  expect(
    await page.locator("body").evaluate((el) => el.scrollWidth <= innerWidth),
  ).toBe(true);
  await page
    .locator('.product-card[href="/products/christmas-dog-baubles"]')
    .click();
  await expect(
    page.getByRole("heading", { name: "Christmas Dog Baubles", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Photos coming soon")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Message on Instagram", exact: true }),
  ).toHaveAttribute("href", "https://ig.me/m/naptimeprintingco");
  await expect(
    page.getByRole("link", { name: "Message on Facebook", exact: true }),
  ).toHaveAttribute("href", "https://m.me/nicola.arratoon");
  await page
    .getByRole("button", { name: "Copy enquiry message", exact: true })
    .click();
  await expect(page.getByRole("status")).toHaveText(
    "Enquiry copied. Paste it into your Instagram or Facebook chat.",
  );
  expect(copiedMessage).toBe(
    "Hi! I’m interested in Christmas Dog Baubles. http://localhost:3019/products/christmas-dog-baubles",
  );
  await page.screenshot({
    path: testInfo.outputPath("placeholder-product.png"),
    fullPage: true,
  });
});
