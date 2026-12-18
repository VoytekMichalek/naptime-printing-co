import { execFileSync } from "node:child_process";
import browserConfig from "../playwright.config.ts";
// Full gate: GitHub by default. Local execution requires an explicit human full-local request.
const run = (command, args, env = process.env) =>
  execFileSync(command, args, { stdio: "inherit", env });
run("pnpm", ["ci:prepare"]);
run("pnpm", ["guardrails"]);
run("node", ["--test", "scripts/deploy-dokploy.test.mjs"]);
run("pnpm", ["lint"]);
run("pnpm", ["typecheck"]);
run("pnpm", ["audit", "--audit-level", "high"]);
run("pnpm", ["exec", "vitest", "run", "--coverage"]);
run("pnpm", ["build"]);
// Each invocation gets a fresh server and its own report. Otherwise every
// browser on the runner shares one IP's access quota for the entire suite.
function browserRun(group, args) {
  run(
    "pnpm",
    ["exec", "playwright", "test", "--output=test-results/" + group, ...args],
    {
      ...process.env,
      PLAYWRIGHT_HTML_OUTPUT_DIR: "playwright-report/" + group,
    },
  );
}
if (!browserConfig.projects?.length)
  throw new Error("No browser projects configured");
for (const { name } of browserConfig.projects) {
  if (!name) throw new Error("A browser project is missing its name");
  browserRun(name, ["--project=" + name]);
}
browserRun("publication-timing", [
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
