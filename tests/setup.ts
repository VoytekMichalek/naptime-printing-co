import { readFileSync, existsSync } from "node:fs";
if (existsSync(".local/test-env.json"))
  Object.assign(
    process.env,
    JSON.parse(readFileSync(".local/test-env.json", "utf8")),
  );
if (!process.env.DATABASE_URL?.endsWith("/naptime_test"))
  throw new Error(
    "Start the isolated test services first; tests refuse other database names.",
  );
