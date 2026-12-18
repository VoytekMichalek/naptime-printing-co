import { config } from "dotenv";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
config({ path: new URL("../.env", import.meta.url), quiet: true });
const args = process.argv.slice(2);
const root = fileURLToPath(new URL("../", import.meta.url));
const result = spawnSync(
  process.execPath,
  [
    root + "apps/api/node_modules/prisma/build/index.js",
    ...args,
    "--schema",
    root + "apps/api/prisma/schema.prisma",
  ],
  { stdio: "inherit", env: process.env, cwd: root },
);
process.exit(result.status ?? 1);
