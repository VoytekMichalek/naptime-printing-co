import { randomUUID } from "node:crypto";
import request from "supertest";
import { makeSignature } from "../apps/api/node_modules/better-auth/dist/crypto/index.mjs";
import { prisma } from "../apps/api/src/lib/db.js";
import { app } from "../apps/api/src/app.js";
export { prisma, app };
export const origin = "http://localhost:3019";
export async function staff(role = "admin") {
  const user = await prisma.user.create({
    data: {
      id: randomUUID(),
      name: "Test Maker",
      email: randomUUID() + "@example.test",
      role,
      state: "active",
    },
  });
  const token = randomUUID();
  await prisma.session.create({
    data: {
      id: randomUUID(),
      token,
      userId: user.id,
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  return {
    user,
    cookie:
      "naptime.session_token=" +
      encodeURIComponent(
        token +
          "." +
          (await makeSignature(token, process.env.BETTER_AUTH_SECRET!)),
      ),
  };
}
export function client(cookie: string) {
  return {
    get: (url: string) =>
      request(app)
        .get("/api" + url)
        .set("Cookie", cookie),
    post: (url: string, body: string | object | undefined) =>
      request(app)
        .post("/api" + url)
        .set("Cookie", cookie)
        .set("Origin", origin)
        .send(body),
    put: (url: string, body: string | object | undefined) =>
      request(app)
        .put("/api" + url)
        .set("Cookie", cookie)
        .set("Origin", origin)
        .send(body),
  };
}
export async function clear() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "OrderSource", "SupplyOrder", "Activity", "Payment", "Asset", "OrderItem", "Order", "Enquiry", "Customer", "Product", "Publication", "AuditEvent", "RegistrationGrant", "Passkey", "Session", "AuthAccount", "Verification", "User", "Setup" RESTART IDENTITY CASCADE',
  );
}
