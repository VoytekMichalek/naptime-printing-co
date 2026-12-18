import { spawnSync } from "node:child_process";
// Validate secrets before invoking Prisma; never forward Prisma diagnostic text containing connection data.
await import("../apps/api/dist/lib/config.js");
const result = spawnSync(
  process.execPath,
  [
    "apps/api/node_modules/prisma/build/index.js",
    "migrate",
    "deploy",
    "--schema",
    "apps/api/prisma/schema.prisma",
  ],
  { encoding: "utf8" },
);
if (result.status !== 0) {
  console.error(
    JSON.stringify({
      event: "migration_failed",
      level: "error",
      message:
        "Committed migrations failed. Inspect the database migration state with the operator guide.",
    }),
  );
  process.exit(1);
}
console.info(JSON.stringify({ event: "migrations_ready" }));
try {
  await import("../apps/api/dist/server.js");
} catch (error) {
  console.error(
    JSON.stringify({
      event: "startup_failed",
      level: "error",
      type: error instanceof Error ? error.name : "unknown",
    }),
  );
  process.exit(1);
}
