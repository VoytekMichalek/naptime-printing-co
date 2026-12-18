import { execFileSync } from "node:child_process";
// Full gate: GitHub by default. Local execution requires an explicit human full-local request.
const run = (command, args) =>
  execFileSync(command, args, { stdio: "inherit" });
run("pnpm", ["ci:prepare"]);
run("pnpm", ["guardrails"]);
run("pnpm", ["lint"]);
run("pnpm", ["typecheck"]);
run("pnpm", ["audit", "--audit-level", "high"]);
run("pnpm", ["exec", "vitest", "run", "--coverage"]);
run("pnpm", ["build"]);
run("pnpm", ["exec", "playwright", "test"]);
run("pnpm", [
  "exec",
  "playwright",
  "test",
  "e2e/public.spec.ts",
  "--project=mobile",
  "--grep",
  "published product",
  "--repeat-each=10",
]);
let sourceCommit = process.env.GITHUB_SHA ?? "uncommitted";
try {
  if (sourceCommit === "uncommitted")
    sourceCommit = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
} catch {}
for (const service of ["api", "site"])
  run("docker", [
    "build",
    "-f",
    "Dockerfile." + service,
    "-t",
    "naptime-" + service + ":verification",
    "--build-arg",
    "GIT_SHA=" + sourceCommit,
    ".",
  ]);
run("pnpm", ["smoke:api"]);
run("pnpm", ["smoke:site"]);
