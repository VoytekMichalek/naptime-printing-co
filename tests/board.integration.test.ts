import { beforeEach, afterAll, it, expect } from "vitest";
import request from "supertest";
import {
  awaitingVinyl,
  readyForHandover,
  handover,
  vinyl,
  type OrderSummary,
} from "../packages/shared/src/index.js";
import { app, clear, staff, client, prisma, origin } from "./helpers";

beforeEach(clear);
afterAll(() => prisma.$disconnect());

async function fixture(name: string) {
  const c = client((await staff("member")).cookie);
  const customerId = (await c.post("/admin/customers", { name })).body.id;
  const create = async (
    description: string,
    initialStage = "Design",
    count = 1,
    requiresVinyl = false,
  ) =>
    (
      await c
        .post("/admin/orders", {
          customerId,
          source: "Instagram",
          fulfilment: "pickup",
          initialStage,
          items: Array.from({ length: count }, () => ({
            description,
            quantity: 1,
            unitPriceCents: 100,
            requiresVinyl,
          })),
        })
        .expect(201)
    ).body.id as string;
  const path = (id: string) => "/admin/orders/" + id;
  const move = (id: string, version: number, stage: string, options = {}) =>
    c.put(path(id) + "/board", { version, stage, ...options });
  const get = async (id: string) => (await c.get(path(id))).body;
  return { c, create, move, get, path };
}

it("saves shared relative priority without losing hidden cards or changing neighbouring order versions", async () => {
  const { c, create, move, get, path } = await fixture("Board ordering");
  const a = await create("Top");
  const b = await create("Unrelated");
  const d = await create("Bottom");
  const enquiry = await create("Enquiry", "Enquiry");
  const target = { anchorId: d, placement: "before" };
  await request(app)
    .put("/api" + path(a) + "/board")
    .set("Origin", origin)
    .send({ stage: "Design", version: 1, ...target })
    .expect(401);
  await move(a, 1, "Design", { anchorId: enquiry }).expect(409);
  await move(a, 1, "Design", { anchorId: a }).expect(409);
  const result = await Promise.all([
    move(a, 1, "Design", target),
    move(a, 1, "Design", target),
  ]);
  expect(result.map((r) => r.status).sort()).toEqual([200, 409]);
  const other = client((await staff("member")).cookie);
  async function ordered() {
    const rows: OrderSummary[] = (await other.get("/admin/orders")).body;
    return rows
      .filter((row) => row.stage === "Design")
      .sort((a, b) => a.boardPosition! - b.boardPosition!)
      .map((row) => row.id);
  }
  expect(await ordered()).toEqual([a, d, b]);
  expect(await get(d)).toMatchObject({ version: 1, stage: "Design" });
  expect((await get(a)).activities[0].action).toBe("Priority");
  await move(a, 2, "Design", { anchorId: b, placement: "after" }).expect(200);
  expect(await ordered()).toEqual([d, b, a]);
  await move(enquiry, 1, "Design", { anchorId: b, placement: "before" }).expect(
    200,
  );
  expect(await ordered()).toEqual([d, enquiry, b, a]);
  await c
    .post(path(b) + "/stage", {
      version: 1,
      stage: "Approved",
      noDraftRequired: true,
    })
    .expect(200);
  expect((await get(b)).boardPosition).toBeNull();
  await move(a, 3, "Design", { anchorId: b }).expect(409);
  expect((await get(a)).version).toBe(3);
  const job = await get(d);
  const edited = await c
    .put(path(d), {
      ...job,
      items: [{ ...job.items[0], description: "New lettering" }],
    })
    .expect(200);
  expect(edited.body).toMatchObject({ stage: "Design", boardPosition: 1 });
});

it("requires production steps, rolls back invalid drops, and preserves vinyl and dates on board moves", async () => {
  const { create, move, get } = await fixture("Board stages");
  const a = await create("Cut and print", "Design", 1, true);
  const b = await create("Print separately", "Design", 2);
  await move(a, 1, awaitingVinyl).expect(409);
  await move(a, 1, "Approved").expect(409);
  await move(a, 1, "Approved", { noDraftRequired: true, anchorId: b }).expect(
    409,
  );
  expect(await get(a)).toMatchObject({
    stage: "Design",
    version: 1,
    approvedAt: null,
  });
  await move(a, 1, "Approved", { noDraftRequired: true }).expect(200);
  await move(b, 1, "Approved", { noDraftRequired: true }).expect(200);
  await move(b, 2, readyForHandover).expect(409);
  await move(a, 2, readyForHandover).expect(409);
  await move(a, 2, awaitingVinyl).expect(200);
  expect((await get(a)).items[0].printed).toBe(true);
  const date = { fulfilmentDate: "2026-12-18" };
  await move(a, 3, handover, date).expect(409);
  await move(a, 3, readyForHandover).expect(200);
  await move(a, 4, handover).expect(400);
  await move(a, 4, handover, date).expect(200);
  expect(await get(a)).toMatchObject({
    ...date,
    stage: handover,
    vinylCut: true,
  });
  await move(a, 5, readyForHandover).expect(200);
  await move(a, 6, "Approved").expect(200);
  expect(await get(a)).toMatchObject({
    stage: "Approved",
    vinylCut: true,
    items: [{ printed: false }],
  });
  await move(a, 7, readyForHandover).expect(200);
  expect(await get(a)).toMatchObject({
    stage: vinyl,
    vinylCut: true,
    items: [{ printed: true }],
  });
});

it("prioritises all ready orders together while keeping jobs awaiting cutting separate", async () => {
  const { create, move, get } = await fixture("Ready queue");
  const plain = await create("Plain");
  const cut = await create("With vinyl", "Design", 1, true);
  const waiting = await create("Needs cutting", "Design", 1, true);
  for (const id of [plain, cut, waiting])
    await move(id, 1, "Approved", { noDraftRequired: true }).expect(200);
  await move(plain, 2, awaitingVinyl).expect(409);
  await move(plain, 2, readyForHandover).expect(200);
  await move(waiting, 2, awaitingVinyl).expect(200);
  await move(cut, 2, awaitingVinyl).expect(200);
  await move(cut, 3, readyForHandover, {
    anchorId: plain,
    placement: "before",
  }).expect(200);
  expect(await get(cut)).toMatchObject({ boardPosition: 1, stage: vinyl });
  expect(await get(plain)).toMatchObject({
    boardPosition: 2,
    stage: "Printed",
  });
  await move(plain, 3, readyForHandover, { anchorId: waiting }).expect(409);
  await move(plain, 3, readyForHandover, {
    anchorId: cut,
    placement: "before",
  }).expect(200);
  expect(await get(plain)).toMatchObject({
    boardPosition: 1,
    stage: "Printed",
    vinylCut: false,
  });
  expect(await get(cut)).toMatchObject({ boardPosition: 2, stage: vinyl });
  expect(await get(waiting)).toMatchObject({
    boardPosition: 1,
    stage: "Printed",
  });
  await move(plain, 4, handover, { fulfilmentDate: "2026-12-18" }).expect(200);
  await move(plain, 5, readyForHandover).expect(200);
  expect(await get(plain)).toMatchObject({
    stage: "Printed",
    fulfilmentDate: null,
    vinylCut: false,
  });
});
