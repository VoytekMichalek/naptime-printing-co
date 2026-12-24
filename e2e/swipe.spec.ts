import type { Page } from "@playwright/test";
import { test, expect, session, database } from "./fixtures";

// Chromium exposes native touch sequences via CDP. WebKit only offers taps,
// so dispatch the same touch lifecycle to test the studio's gesture handler.
async function swipe(
  page: Page,
  project: string,
  mode: "back" | "vertical" | "short" | "cancel" | "reverse" = "back",
) {
  const start = { x: 12, y: 330 };
  const end =
    mode === "vertical"
      ? { x: 128, y: 155 }
      : mode === "short"
        ? { x: 49, y: 330 }
        : { x: 224, y: 335 };
  const points = mode === "reverse" ? [start, end, start] : [start, end];
  if (project === "mobile") {
    const cdp = await page.context().newCDPSession(page);
    try {
      for (const [i, point] of points.entries()) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: i ? "touchMove" : "touchStart",
          touchPoints: [point],
        });
      }
      if (mode === "back")
        await expect(page.locator(".swipe-back")).toHaveAttribute(
          "data-swipe",
          "ready",
        );
      await cdp.send("Input.dispatchTouchEvent", {
        type: mode === "cancel" ? "touchCancel" : "touchEnd",
        touchPoints: [],
      });
    } finally {
      await cdp.detach();
    }
  } else {
    await page.evaluate(
      ({ points, mode }) => {
        const target = document.elementFromPoint(points[0]!.x, points[0]!.y)!;
        function dispatch(
          type: string,
          point: { x: number; y: number },
          end = false,
        ) {
          const touch = { identifier: 1, clientX: point.x, clientY: point.y };
          const event = new Event(type, { bubbles: true });
          Object.assign(event, {
            touches: end ? [] : [touch],
            changedTouches: [touch],
          });
          target.dispatchEvent(event);
        }
        points.forEach((point, i) =>
          dispatch(i ? "touchmove" : "touchstart", point),
        );
        dispatch(
          mode === "cancel" ? "touchcancel" : "touchend",
          points.at(-1)!,
          true,
        );
      },
      { points, mode },
    );
  }
}

test("swipe returns through customer and order details to the filtered board at the same position", async ({
  page,
}, info) => {
  const project = info.project.name;
  await session(page);
  const db = database();
  try {
    await db.customer.create({
      data: {
        name: "Jordan Lee",
        orders: {
          create: Array.from({ length: 13 }, (_, position) => ({
            source: "Other",
            fulfilment: "postage",
            items: {
              create: {
                description: "Print number " + position,
                position: 0,
                unitPriceCents: 3000,
                quantity: 1,
              },
            },
          })),
        },
      },
    });
  } finally {
    await db.$disconnect();
  }
  await page.goto("/admin/orders");
  await page.getByRole("button", { name: "Show search" }).click();
  const search = page.getByLabel("Search orders");
  await search.fill("Print number");
  await page.getByLabel("Sort Kanban").selectOption("manual");
  await expect(page.getByRole("article").first()).toContainText(
    "Print number 12",
  );
  // Measure the same layout before and after navigation, including the font swap.
  async function settledBoard() {
    await page.locator(".studio-content").evaluate(async (screen) => {
      await document.fonts.ready;
      await Promise.all(
        screen.getAnimations().map((animation) => animation.finished),
      );
    });
  }
  await settledBoard();
  const card = page.getByRole("link", { name: /Print number 3/ });
  await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(card).toBeInViewport({ ratio: 1 });
  const scroll = await page.evaluate(() => window.scrollY);
  expect(scroll).toBeGreaterThan(300);
  await card.click();
  const order = page.getByRole("heading", { name: /NP-.*Jordan Lee/ });
  await expect(order).toBeVisible();
  const orderPath = page.url();
  await page.getByRole("link", { name: /^Jordan Lee/ }).click();
  await expect(
    page.getByRole("heading", { name: "Jordan Lee", exact: true }),
  ).toBeVisible();
  if (project === "desktop") {
    await swipe(page, project);
    await expect(page).toHaveURL(/\/customers\//);
    await page.goBack();
  } else {
    await swipe(page, project);
  }
  await expect(page).toHaveURL(orderPath);
  await expect(order).toBeVisible();
  if (project === "desktop") await page.goBack();
  else await swipe(page, project);
  await expect(search).toHaveValue("Print number");
  await expect(page.getByLabel("Sort Kanban")).toHaveValue("manual");
  await settledBoard();
  await expect(card).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - scroll),
    )
    .toBeLessThan(3);
});

test("order swipes ignore scrolling, cancellation, dialogs and edits, then fall back safely for a direct link", async ({
  page,
}, info) => {
  const project = info.project.name;
  await session(page);
  const db = database();
  const order = await db.order.create({
    data: {
      customer: { create: { name: "Taylor Bell" } },
      source: "Other",
      fulfilment: "postage",
      items: {
        create: {
          position: 0,
          description: "Gift set",
          quantity: 1,
          unitPriceCents: 1200,
        },
      },
    },
  });
  await db.$disconnect();
  const url = "/admin/orders/" + order.id;
  await page.goto(url);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Edit order")).toBeVisible();
  for (const mode of ["vertical", "short", "cancel", "reverse"] as const) {
    await swipe(page, project, mode);
    await expect(page).toHaveURL(url);
  }
  await button("Edit order").click();
  await expect(button("Back to order")).toBeVisible();
  await swipe(page, "synthetic");
  await expect(button("Back to order")).toBeVisible();
  await button("Back to order").click();
  await button("Add postage expense").click();
  await swipe(page, "synthetic");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  const note = page.getByLabel("New note");
  await note.fill("Draft");
  await note.blur();
  await swipe(page, "synthetic");
  await expect(note).toHaveValue("Draft");
  await note.clear();
  await note.blur();
  await page.evaluate(() => window.scrollTo(0, 0));
  await swipe(page, project);
  if (project === "desktop") await expect(page).toHaveURL(url);
  else
    await expect(
      page.getByRole("region", { name: "Order board" }),
    ).toBeVisible();
});
