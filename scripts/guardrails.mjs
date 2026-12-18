import { readdirSync, readFileSync, statSync } from "node:fs";
const failures = [];
const ignored = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  ".local",
  "coverage",
  "playwright-report",
  "test-results",
]);
function scan(dir) {
  for (const f of readdirSync(dir)) {
    if (ignored.has(f)) continue;
    const path = dir + "/" + f;
    if (statSync(path).isDirectory()) {
      scan(path);
      continue;
    }
    if (!/\.(tsx?|mjs|css)$/.test(path)) continue;
    const text = readFileSync(path, "utf8");
    if (text.split("\n").length > 450)
      failures.push(path + " exceeds 450 lines");
    if (Buffer.byteLength(text) > 600000)
      failures.push(path + " exceeds 600 KB");
    if (
      /(?:VITE_|NEXT_PUBLIC_)(?:DATABASE|AUTH_SECRET|S3_SECRET|FIRST_USER)/.test(
        text,
      )
    )
      failures.push(path + " exposes private configuration");
  }
}
scan("apps");
scan("packages");
scan("scripts");
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Source size and public configuration guardrails passed.");
