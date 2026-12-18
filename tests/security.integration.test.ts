import { beforeEach, afterAll, it, expect } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { clear, staff, client, prisma, app, origin } from "./helpers";
beforeEach(clear);
afterAll(() => prisma.$disconnect());
it("denies unauthenticated and cross-origin writes, members cannot administer users", async () => {
  expect((await request(app).get("/api/admin/orders")).status).toBe(401);
  const { cookie } = await staff("member");
  expect((await client(cookie).get("/access/users")).status).toBe(403);
  expect(
    (
      await request(app)
        .post("/api/admin/customers")
        .set("Cookie", cookie)
        .set("Origin", "https://hostile.example")
        .send({ name: "Wrong origin" })
    ).status,
  ).toBe(403);
  expect(
    (
      await request(app)
        .post("/api/auth/sign-up/email")
        .set("Origin", origin)
        .send({})
    ).status,
  ).toBe(404);
});
it("keeps last admin active and revokes sessions on role/delete/reset", async () => {
  const a = await staff(),
    c = client(a.cookie);
  expect(
    (await c.post("/access/users/" + a.user.id + "/delete", {})).status,
  ).toBe(409);
  expect(
    (await c.post("/access/users/" + a.user.id + "/role", { role: "member" }))
      .status,
  ).toBe(409);
  const b = await staff();
  expect(
    (await c.post("/access/users/" + b.user.id + "/role", { role: "member" }))
      .status,
  ).toBe(200);
  expect((await client(b.cookie).get("/access/me")).status).toBe(401);
  const d = await staff();
  expect(
    (await c.post("/access/users/" + d.user.id + "/reset", {})).status,
  ).toBe(200);
  expect((await client(d.cookie).get("/access/me")).status).toBe(401);
  expect(
    await prisma.user.findUnique({ where: { id: d.user.id } }),
  ).toMatchObject({ state: "recovering" });
});
it("invalidates superseded/expired invites and does not activate on token exchange", async () => {
  const a = await staff(),
    c = client(a.cookie);
  const invite = await c.post("/access/users", {
    name: "Invited",
    email: "invited@example.test",
    role: "admin",
  });
  expect(invite.status).toBe(201);
  const token = invite.body.inviteUrl.split("#")[1];
  const exchange = await request(app)
    .post("/api/access/exchange")
    .set("Origin", origin)
    .send({ token });
  expect(exchange.status).toBe(200);
  expect(
    await prisma.user.findUnique({ where: { id: invite.body.user.id } }),
  ).toMatchObject({ state: "invited" });
  await c.post("/access/users/" + invite.body.user.id + "/reinvite", {});
  expect(
    (
      await request(app)
        .post("/api/access/exchange")
        .set("Origin", origin)
        .send({ token })
    ).status,
  ).toBe(401);
  await prisma.registrationGrant.updateMany({
    data: { expiresAt: new Date(0) },
  });
  const registration = await request(app)
    .get("/api/auth/passkey/generate-register-options")
    .query({ context: exchange.body.context });
  expect(registration.status).toBeGreaterThanOrEqual(400);
});
it("returns genuine missing/draft 404s and rejects malformed uploads/enquiries", async () => {
  const a = await staff(),
    c = client(a.cookie);
  const p = (
    await c.post("/admin/products", {
      name: "Private",
      slug: "private-test",
      category: "Test",
    })
  ).body;
  expect(
    (await request(app).get("/api/public/products/private-test")).status,
  ).toBe(404);
  expect((await request(app).get("/api/public/products")).body).toEqual([]);
  expect(
    (
      await request(app)
        .post(`/api/admin/products/${p.id}/files?version=1&alt=Example`)
        .set("Cookie", a.cookie)
        .set("Origin", origin)
        .attach("file", Buffer.from("<script>bad</script>"), "not-a-photo.png")
    ).status,
  ).toBe(400);
  expect(
    (
      await request(app)
        .post("/api/public/enquiries")
        .set("Origin", origin)
        .send({
          submissionId: randomUUID(),
          name: "Bot",
          email: "bot@example.test",
          quantity: 1,
          message: "Hello world",
          fulfilment: "pickup",
          website: "spam",
        })
    ).status,
  ).toBe(400);
});

it("removes access without erasing past work and rejects expired invitations", async () => {
  const owner = await staff();
  const member = await staff("member");
  const c = client(owner.cookie);
  const maker = client(member.cookie);
  const contact = (
    await maker.post("/admin/customers", { name: "Sample customer" })
  ).body;
  const order = await maker.post("/admin/orders", {
    customerId: contact.id,
    source: "Other",
    fulfilment: "pickup",
    items: [{ description: "Sample job", quantity: 1, unitPriceCents: 1500 }],
  });
  expect(order.status).toBe(201);
  expect(
    (await c.post("/access/users/" + member.user.id + "/delete", {})).status,
  ).toBe(200);
  expect((await maker.get("/admin/orders")).status).toBe(401);
  const kept = await c.get("/admin/orders/" + order.body.id);
  expect(kept.body.activities[0].actorId).toBe(member.user.id);
  const invite = await c.post("/access/users", {
    name: "Invited",
    email: "invite2@example.test",
    role: "member",
  });
  const token = invite.body.inviteUrl.split("#")[1];
  await prisma.registrationGrant.updateMany({
    where: { userId: invite.body.user.id },
    data: { expiresAt: new Date(0) },
  });
  expect(
    (
      await request(app)
        .post("/api/access/exchange")
        .set("Origin", origin)
        .send({ token })
    ).status,
  ).toBe(401);
});
