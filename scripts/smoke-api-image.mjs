import { mkdirSync, cpSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import {
  harness,
  infrastructure,
  docker,
  waitFor,
  assert,
  secret,
  requireApi,
} from "./smoke-support.mjs";
const h = harness("api-smoke");
try {
  const infra = await infrastructure(h);
  const env = {
    DATABASE_URL: `postgresql://naptime:${infra.password}@${infra.db}:5432/naptime_image`,
    BETTER_AUTH_URL: "https://smoke.example.test",
    BETTER_AUTH_SECRET: secret(),
    FIRST_USER_TOKEN: secret(),

    S3_ENDPOINT: `http://${infra.storage}:9000`,
    S3_REGION: "us-east-1",
    S3_BUCKET: "smoke-bucket",
    S3_ACCESS_KEY_ID: "smoke",
    S3_SECRET_ACCESS_KEY: infra.s3key,
  };
  const image = process.env.API_IMAGE ?? "naptime-api:verification";
  const app = h.run(image, env, ["-p", "127.0.0.1::4017"], "fresh");
  const url = h.url(app, 4017);
  await waitFor(
    async () => (await fetch(url + "/readyz")).ok,
    "fresh image readiness",
  );
  assert(
    (await fetch(url + "/api/admin/orders")).status === 401,
    "Private orders must reject anonymous requests",
  );
  assert(
    (await fetch(url + "/api/public/products")).status === 404,
    "CRM must not serve the public catalogue",
  );
  assert(
    (await fetch(url + "/", { redirect: "manual" })).headers.get("Location") ===
      "/admin/orders",
    "CRM entry missing",
  );
  for (const path of ["/admin", "/admin/orders/deep-link"]) {
    const response = await fetch(url + path);
    assert(
      response.ok && (await response.text()).includes("Naptime Studio"),
      "Admin deep link failed",
    );
  }
  const sql = (statement) =>
    docker([
      "exec",
      infra.db,
      "psql",
      "-U",
      "naptime",
      "-d",
      "naptime_image",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      statement,
    ]);
  const user = randomUUID(),
    token = randomUUID();
  assert(
    sql('SELECT count(*) FROM "Product";').match(/\n\s*6\n/) &&
      sql('SELECT count(*) FROM "Order";').match(/\n\s*0\n/) &&
      sql('SELECT count(*) FROM "Customer";').match(/\n\s*0\n/),
    "Expected the six product drafts and an empty CRM on first startup",
  );
  sql('INSERT INTO "Setup" (id, "completedAt") VALUES (1, now());');
  sql(
    `INSERT INTO "User" (id,name,email,role,state,"createdAt","updatedAt") VALUES ('${user}','Smoke Maker','smoke@example.test','admin','active',now(),now()); INSERT INTO "Session" (id,token,"userId","expiresAt","createdAt","updatedAt") VALUES ('${randomUUID()}','${token}','${user}',now()+interval '1 hour',now(),now());`,
  );
  const { makeSignature } = await import(
    requireApi.resolve("better-auth/crypto")
  );
  const cookie =
    "__Secure-naptime.session_token=" +
    encodeURIComponent(
      token + "." + (await makeSignature(token, env.BETTER_AUTH_SECRET)),
    );
  const system = await fetch(url + "/api/admin/system", {
    headers: { Cookie: cookie },
  });
  assert(system.ok, "Authenticated System failed");
  const info = await system.json();
  const baked = JSON.parse(
    docker(["exec", app, "cat", "/app/build-info.json"]),
  );
  assert(
    ["version", "tag", "commit", "builtAt"].every(
      (k) => info[k] && info[k] === baked[k],
    ),
    "System must match the image build identity",
  );
  const before = docker(["logs", app]);
  const ready = await fetch(url + "/readyz");
  assert(
    ready.ok &&
      ready.headers.get("cache-control") === "no-store" &&
      ready.headers.get("x-release-tag") === baked.tag &&
      ready.headers.get("x-build-commit") === baked.commit,
    "Readiness must identify the deployed image without caching",
  );
  await fetch(url + "/api/admin/orders");
  await fetch(url + "/api/public/products/no-such-product");
  assert(
    docker(["logs", app]) === before,
    "Routine readiness/denials must be quiet",
  );
  for (const value of [
    env.BETTER_AUTH_SECRET,
    env.FIRST_USER_TOKEN,
    env.S3_SECRET_ACCESS_KEY,
    token,
  ])
    assert(!before.includes(value), "Secret appeared in logs");
  h.stop(app);
  sql(`UPDATE "User" SET state='deleted' WHERE id='${user}';`);
  const { FIRST_USER_TOKEN: _setup, ...configured } = env;
  const current = h.run(
    image,
    configured,
    ["-p", "127.0.0.1::4017"],
    "current",
  );
  await waitFor(
    async () => (await fetch(h.url(current, 4017) + "/readyz")).ok,
    "current database restart",
  );
  assert(
    sql('SELECT count(*) FROM "User";').includes("1"),
    "Restart lost existing user",
  );
  const status = await (
    await fetch(h.url(current, 4017) + "/api/access/status")
  ).json();
  assert(
    status.bootstrapAvailable === false && status.bootstrapConfigured === false,
    "Completed setup reopened after user deletion or restart without a token",
  );
  h.stop(current);
  const migrations = join(h.folder, "migrations");
  cpSync("apps/api/prisma/migrations", migrations, { recursive: true });
  mkdirSync(join(migrations, "209901010001_smoke"));
  writeFileSync(
    join(migrations, "209901010001_smoke/migration.sql"),
    'CREATE TABLE "ImageSmokeMarker" (id integer PRIMARY KEY);',
  );
  const pending = h.run(
    image,
    env,
    [
      "-p",
      "127.0.0.1::4017",
      "-v",
      migrations + ":/app/apps/api/prisma/migrations:ro",
    ],
    "pending",
  );
  await waitFor(
    async () => (await fetch(h.url(pending, 4017) + "/readyz")).ok,
    "pending migration",
  );
  assert(
    sql('SELECT count(*) FROM "ImageSmokeMarker";').includes("0"),
    "Pending migration was not applied",
  );
  assert(
    (await (await fetch(h.url(pending, 4017) + "/api/access/status")).json())
      .bootstrapAvailable === false,
    "Restoring the setup token reopened completed setup",
  );
  h.stop(pending);
  sql(
    `UPDATE "_prisma_migrations" SET finished_at=NULL, logs='isolated fixture failure' WHERE migration_name='209901010001_smoke';`,
  );
  const failed = h.run(image, env, [], "failed");
  await waitFor(
    () => docker(["inspect", "-f", "{{.State.Status}}", failed]) === "exited",
    "failed migration exit",
  );
  assert(
    docker(["inspect", "-f", "{{.State.ExitCode}}", failed]) !== "0",
    "Failed migration exited successfully",
  );
  const failureLogs = docker(["logs", failed]);
  assert(
    failureLogs.includes("migration_failed") &&
      !failureLogs.includes("server_started"),
    "Failure accepted traffic or hid the failure",
  );
  const { BETTER_AUTH_SECRET: _omitted, ...missingEnv } = env;
  const missing = h.run(image, missingEnv, [], "missing-config");
  await waitFor(
    () => docker(["inspect", "-f", "{{.State.Status}}", missing]) === "exited",
    "missing-config exit",
  );
  assert(
    docker(["inspect", "-f", "{{.State.ExitCode}}", missing]) !== "0",
    "Missing auth secret was accepted",
  );
  console.log(
    "API image: fresh/current/pending/failed migrations, private access, admin routing, System metadata and quiet/redacted logs passed.",
  );
} finally {
  h.cleanup();
}
