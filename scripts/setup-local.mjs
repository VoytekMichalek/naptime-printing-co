import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const target = new URL("../.env", import.meta.url);
if (existsSync(target)) console.log("Existing .env preserved.");
else {
  const template = readFileSync(
    new URL("../.env.local.example", import.meta.url),
    "utf8",
  );
  writeFileSync(
    target,
    template.replaceAll("GENERATE_RANDOM_SECRET", () =>
      randomBytes(32).toString("hex"),
    ),
    { mode: 0o600 },
  );
  console.log("Created ignored .env with independent random local secrets.");
}
