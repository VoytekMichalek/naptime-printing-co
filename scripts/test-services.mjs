import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
const name = "naptime-tests";
const docker = (args) =>
  execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
if (process.argv[2] === "stop") {
  docker(["rm", "-f", name]);
  process.exit(0);
}
try {
  docker(["inspect", name]);
} catch {
  docker([
    "run",
    "-d",
    "--name",
    name,
    "-e",
    "POSTGRES_USER=naptime",
    "-e",
    "POSTGRES_PASSWORD=naptime_test_only",
    "-e",
    "POSTGRES_DB=naptime_test",
    "-p",
    "127.0.0.1::5432",
    "postgres:17.7",
  ]);
}
const start = Date.now();
while (true) {
  try {
    docker(["exec", name, "pg_isready", "-U", "naptime", "-d", "naptime_test"]);
    break;
  } catch {
    if (Date.now() - start > 30000)
      throw new Error("Test PostgreSQL did not become ready");
    await new Promise((r) => setTimeout(r, 200));
  }
}
const secret = () => randomBytes(32).toString("hex");
const address = docker(["port", name, "5432/tcp"]);
if (!/^127\.0\.0\.1:\d+$/.test(address))
  throw new Error("Expected private test Postgres on loopback");
const env = {
  STOREFRONT_ENABLED: "true",
  NODE_ENV: "test",
  DATABASE_URL: `postgresql://naptime:naptime_test_only@${address}/naptime_test`,
  BETTER_AUTH_URL: "http://localhost:3019",
  SITE_URL: "http://localhost:3019",
  BETTER_AUTH_SECRET: secret(),
  FIRST_USER_TOKEN: secret(),
  REVALIDATION_SECRET: secret(),
  SITE_INTERNAL_URL: "http://127.0.0.1:3019",
  INTERNAL_API_URL: "http://127.0.0.1:4019",
  ADMIN_DEV_URL: "http://127.0.0.1:5179",
  S3_ENDPOINT: "http://127.0.0.1:9017",
  S3_REGION: "us-east-1",
  S3_BUCKET: "naptime-tests",
  S3_ACCESS_KEY_ID: "naptime_local",
  S3_SECRET_ACCESS_KEY: "naptime_local_storage_only",
  PORT: "4019",
};
mkdirSync(".local", { recursive: true });
writeFileSync(".local/test-env.json", JSON.stringify(env), { mode: 0o600 });
execFileSync("pnpm", ["db:migrate:deploy"], {
  stdio: "inherit",
  env: { ...process.env, ...env },
});
console.log(
  "Isolated test database and environment ready. No development records were changed.",
);
